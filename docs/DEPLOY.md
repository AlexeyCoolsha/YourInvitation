# Установка на свой сервер

Node.js 24 LTS и npm. В корне исходников выполните npm ci и npm run build.
Сборка также устанавливает зависимости свадебного шаблона, проверяет его и не требует подключения к базе. Отдельная задача GitHub Actions проверяет архив с PostgreSQL 16.
Перенесите весь dist в /srv/invitation/dist. Публикуйте только dist/client/public.
Для полностью статической версии установите VITE_TEMPLATE_CATALOG=legacy и VITE_STATIC_ONLY=true перед сборкой.
Для API нужна отдельная PostgreSQL 16+ с правами создания таблиц в выделенной пустой базе. Храните DATABASE_URL вне dist, в закрытом файле /etc/invitation.env с правами 0600. Не передавайте пароль в командной строке.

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

Замените оба домена своими. Первые три команды node предназначены для пустой базы.
Вводите пароль в приватном терминале. Локальные аккаунты и пароли в сборку не входят.
Направьте DNS обоих доменов на сервер. Установите Caddy, адаптируйте Caddyfile.example и загрузите конфигурацию.
Откройте снаружи только необходимые порты HTTPS/HTTP и администрирования. Настройте ограничения частоты входа и регистрации на внешнем прокси.
Не включайте журналирование тел запросов и cookie. Один процесс API обслуживает оба локальных порта.
Проверьте /api/health, /api/templates, /admin, вход и отдельный адрес предпросмотра.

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
