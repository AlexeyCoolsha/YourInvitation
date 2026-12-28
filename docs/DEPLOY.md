# Локальный запуск без облачных сервисов

Установите Node.js 24 LTS и Docker Desktop с Linux-контейнерами и Compose v2. Запустите Docker Desktop. В корне репозитория выполните:

```powershell
npm run local
```

Первый запуск скачивает зависимости и PostgreSQL 16, применяет схему и регистрирует свадебный шаблон. Откройте http://127.0.0.1:5173. Vite обновляет интерфейс при сохранении. После изменения API перезапустите команду. Если изменился package-lock.json, предварительно выполните npm ci.

- Для первого администратора в соседнем терминале выполните `npm run local:admin`. Введите пароль дважды (минимум 15 символов). Логин admin. Создавать его повторно не нужно.
- Ctrl+C останавливает сайт и API. Затем `npm run local:stop` останавливает контейнер без удаления данных. Для проверки остановленного приложения запустите `npm run local:check`, после проверки БД останется запущенной.
- Нужны свободные порты 5173 (сайт), 3001 (API), 3002 (предпросмотр) и 55432 (PostgreSQL). При ошибке подключения проверьте docker info и docker compose version. Не удаляйте том для устранения ошибки.
- Локальная БД живёт в томе your-invitation-local_data. Сохраните .env.local-postgres и storage/local при переносе компьютера. Пароль создаётся автоматически, не коммитьте его. Не отправляйте его вместе с dist.
- `npm run dev` оставлен для ручной настройки PostgreSQL через DATABASE_URL. Для обычной работы достаточно `npm run local`. Данные прежней SQLite автоматически не меняются.

# Установка на свой сервер

Node.js 24 LTS и npm. В корне исходников выполните npm ci и npm run build.
Сборка также устанавливает зависимости свадебного шаблона, проверяет его и не требует подключения к базе. Отдельная задача GitHub Actions проверяет архив с PostgreSQL 16.
Перенесите весь dist в /srv/invitation/dist. Публикуйте только dist/client/public.
Для полностью статической версии установите VITE_TEMPLATE_CATALOG=legacy и VITE_STATIC_ONLY=true перед сборкой.
Для API нужна отдельная PostgreSQL 16+ с правами создания таблиц в выделенной пустой базе. Храните DATABASE_URL вне dist, в закрытом файле /etc/invitation.env с правами 0600. Не передавайте пароль в командной строке.

## Подготовка Ubuntu с PostgreSQL 16 и Caddy

Подготовьте Ubuntu 24.04, Node.js 24 и npm. Скачайте invitation-server из GitHub Actions, распакуйте ZIP, затем перенесите invitation.tar.gz в домашнюю папку. Ниже команды для нового сервера. Для существующей базы пропустите создание пользователя и базы.

```sh
sudo apt update
sudo apt install postgresql caddy
sudo systemctl enable --now postgresql
sudo adduser --system --group --home /var/lib/invitation invitation
sudo install -d -m 700 -o invitation -g invitation /var/lib/invitation
sudo install -d -m 755 /srv/invitation
sudo tar --no-same-owner -xzf invitation.tar.gz -C /srv/invitation
sudo chown -R invitation:invitation /srv/invitation/dist
sudo -u postgres createuser --pwprompt invitation
sudo -u postgres createdb -O invitation invitation
sudo install -m 600 -o invitation -g invitation /dev/null /etc/invitation.env
sudoedit /etc/invitation.env
```

Укажите одну строку `DATABASE_URL='postgresql://invitation:ПАРОЛЬ@127.0.0.1:5432/invitation'`. Замените ПАРОЛЬ выбранным длинным случайным паролем, спецсимволы закодируйте для URL. Не открывайте порт PostgreSQL в интернет. Проверьте `node -v`, `command -v node` и `sudo -u invitation -H npm -v`. Для следующих команд перейдите в оболочку приложения через `sudo -u invitation -H bash`, затем `cd /srv/invitation/dist`.

## Первый запуск на Linux

Создайте отдельного непривилегированного пользователя invitation. Выдайте ему доступ на чтение к сборке и на запись к /var/lib/invitation (0700).
Выполните из /srv/invitation/dist от имени пользователя приложения:

```sh
npm ci --prefix server --omit=dev --ignore-scripts
set -a
. /etc/invitation.env
set +a
export INVITATION_DATA=/var/lib/invitation
export APP_ORIGIN=https://invite.example.com
export PREVIEW_ORIGIN=https://preview.example.com
node start.mjs template category:create wedding --name Свадьба
node start.mjs template template:register --package wedding
node start.mjs account bootstrap admin
node start.mjs
```

Перед запуском замените оба домена своими. Первые три команды node предназначены для пустой базы.
Вводите пароль в приватном терминале. Локальные аккаунты и пароли в сборку не входят.
Направьте DNS обоих доменов на сервер. Установите Caddy, адаптируйте Caddyfile.example и загрузите конфигурацию.
Откройте снаружи только необходимые порты HTTPS/HTTP и администрирования. Настройте ограничения частоты входа и регистрации на внешнем прокси.
Не включайте журналирование тел запросов и cookie. Один процесс API обслуживает оба локальных порта.
Проверьте /api/health, /api/templates, /admin, вход и отдельный адрес предпросмотра.

После проверки завершите ручной запуск через Ctrl+C и выйдите из оболочки приложения через exit. Для нового сервера перенесите оба блока из Caddyfile.example в /etc/caddy/Caddyfile, заменив домены. При наличии других сайтов сохраните их блоки. Выполните `sudo caddy validate --config /etc/caddy/Caddyfile` и `sudo systemctl reload caddy`. Убедитесь, что пользователь caddy может читать dist/client/public/index.html.

## Постоянный запуск

Пример /etc/systemd/system/invitation.service:

```ini
[Unit]
Description=Your Invitation
After=network.target
[Service]
User=invitation
WorkingDirectory=/srv/invitation/dist
EnvironmentFile=/etc/invitation.env
Environment=INVITATION_DATA=/var/lib/invitation
Environment=APP_ORIGIN=https://invite.example.com
Environment=PREVIEW_ORIGIN=https://preview.example.com
ExecStart=/usr/bin/node start.mjs
Restart=on-failure
UMask=0077
[Install]
WantedBy=multi-user.target
```

Уточните путь к Node через command -v node. Остановите ручной запуск, выполните systemctl daemon-reload и systemctl enable --now invitation.
Перед обновлением остановите службу, выполните pg_dump и сохраните копию всего каталога данных и старой сборки.
Установите зависимости в новой копии dist, замените каталог и запустите службу.
Миграции применяются автоматически. Для отката восстановите вместе прежние данные и код при остановленной службе.
Не запускайте bootstrap повторно. Новую версию шаблона регистрируйте отдельно с тем же INVITATION_DATA.

## Перенос со старой SQLite

Остановите запись. Сохраните резервную копию базы версии 006 и соответствующие artifacts. В пустой PostgreSQL с настроенным DATABASE_URL вместо трёх команд инициализации выполните node scripts/import-sqlite.mjs /absolute/path/backup.sqlite. Скопируйте artifacts в INVITATION_DATA/artifacts. Сессии и счётчики попыток не переносятся. Сверьте каталог, вход и черновики до переключения. Не удаляйте исходную БД.

## Vercel

Без DATABASE_URL и APP_ORIGIN публикуются статический каталог и демо, API отвечает 503 и формы входа скрыты. Для подключения задайте в Production DATABASE_URL с проверкой TLS и APP_ORIGIN (точный HTTPS origin без завершающего слеша), затем пересоберите main. Не передавайте строку подключения в VITE_* и не подключайте Preview к боевой базе. Создайте первого администратора командой из dist в приватном терминале с тем же DATABASE_URL. Для файловых поставок и динамических предпросмотров нужен постоянный сервер с отдельным PREVIEW_ORIGIN. На Vercel /api/admin/releases отключён, публичный каталог остаётся статическим. Проверьте /api/health и вход до открытия регистрации.
