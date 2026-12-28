# Установка на свой сервер

Node.js 24 LTS и npm. В корне исходников выполните npm ci и npm run build.
Сборка также устанавливает зависимости свадебного шаблона, проверяет его и запускает API с временной БД.
Перенесите весь dist в /srv/invitation/dist. Публикуйте только dist/client/public.
Для полностью статической версии установите VITE_TEMPLATE_CATALOG=legacy и VITE_STATIC_ONLY=true перед сборкой.
Vercel использует этот режим. Для работы аккаунтов нужен постоянный сервер.

## Первый запуск на Linux

Создайте отдельного непривилегированного пользователя invitation. Выдайте ему доступ на чтение к сборке и на запись к /var/lib/invitation (0700).
Выполните из /srv/invitation/dist от имени пользователя приложения:

```sh
npm ci --prefix server --omit=dev --ignore-scripts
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
Перед обновлением остановите службу, сохраните копию всего каталога данных и старой сборки.
Установите зависимости в новой копии dist, замените каталог и запустите службу.
Миграции применяются автоматически. Для отката восстановите вместе прежние данные и код при остановленной службе.
Не запускайте bootstrap повторно. Новую версию шаблона регистрируйте отдельно с тем же INVITATION_DATA.
