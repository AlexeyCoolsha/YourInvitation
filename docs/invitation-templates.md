# WeddingInvite: независимый пакет и временная интеграция

Карточка открывает Preview из [реестра](DEVELOPMENT.md#реестр-и-http-api). Адрес `/templates/wedding-invite/` сохранён для [прежней реализации](../client/src/templates/WeddingInvite/) и отката.

- WeddingInvite — независимый React/Vite-проект со своим `package.json`, lockfile и HTML entry. У него локальные секции/CSS Modules, ресурсы, модель даты, таймер, анкета и адаптер для демо; импорта из сайта нет. `main.jsx` передаёт `demoData.js` и адаптер в `WeddingInvite({ invitation, attendanceAdapter })`; визуал не импортирует demo.
- Резервные метаданные карточки хранятся в [каталоге](../client/src/entities/template/model/templates.js). Обычная ссылка `/templates/wedding-invite/` открывает статический документ. Маршрут React Router `/templates/:slug` — совместимый редирект при наличии соответствующего demo URL, а не загрузчик дизайна. Lazy-реестр и общий site scrollport больше не используются в приглашении.
- Текущий `templates:publish` вручную копирует `dist` в игнорируемый `client/public/templates/wedding-invite/`. Это прежний способ публикации; новый каркас его не вызывает. Нужно собрать и опубликовать WeddingInvite **до** сборки сайта, если требуется локально проверять демо или включить его в `client/dist`. Корневой `build` не перезаписывает приглашение.

## Новый независимый пакет

[`templates/wedding/wedding-invite`](../templates/wedding/wedding-invite/) — тот же дизайн в отдельном React/Vite/FSD-приложении, использующем [Template SDK](TEMPLATE_SDK.md); сайт его исходники не импортирует. Внешний [HTML/SCSS/JS-оригинал](../../templates/WeddingInvite/index.html) находится вне Git-проекта. Базой для переноса был действующий React-вариант: он уже отличается от HTML-оригинала демо-датой и адаптацией ресурсов/разметки. Неактивные закомментированные секции оригинала не добавлялись.

Из корня Git-проекта:

```sh
npm --prefix templates/wedding/wedding-invite ci
npm --prefix templates/wedding/wedding-invite run dev
npm --prefix templates/wedding/wedding-invite run lint
npm --prefix templates/wedding/wedding-invite run build
npm --prefix templates/wedding/wedding-invite run preview
```

[Manifest](../templates/wedding/wedding-invite/manifest.json) сохраняет ID `wedding-invite`. [Defaults](../templates/wedding/wedding-invite/defaults.json) и [схема](../templates/wedding/wedding-invite/schema.json) описывают имена, дату с явным смещением и зону, порядок и видимость секций, тексты, цвета и ключи встроенных фото и музыки. Внешняя ссылка на карту допускает HTTPS; произвольные URL для фото и аудио не принимаются. Заставка, музыка по действию гостя, календарь и таймер используют одну конфигурацию; музыка не запускается до пользовательского действия.

Релиз `wedding-invite@1.1.1` зарегистрирован в локальной БД с ценой 2 500 ₽; запись и сборки не хранятся в Git. Чтобы воспроизвести на чистой установке, после установки серверных и шаблонных зависимостей выполни:

```sh
npm run category:create -- wedding --name "Свадьба"
npm run template:register -- wedding/wedding-invite --price-minor 250000
npm run template:list -- --category wedding
```

См. [формат регистрации](TEMPLATE_STANDARD.md#cli-и-регистрация). Это не меняет действующий публичный URL: новый API выдаёт метаданные, но не публикует сборки.

Обе цели рендерят одни и те же виджеты. `dist-preview` использует defaults и watermark, `dist-published` требует валидный `invitation.json` рядом с `index.html`, без watermark и канала редактора. Для локальной проверки published помести публичный тестовый снимок в отдельно обслуживаемую копию артефакта по [формату снимка](TEMPLATE_STANDARD.md#preview-published-и-поставка); сборка сама его не генерирует. Поля RSVP доступны для ввода и локальной проверки. Без обработчика onAttendanceSubmit форма показывает ошибку отправки, не передаёт данные и не имитирует успех. В публичном демо PreviewRoot назначает событие через 45 календарных дней в 15:00 по Москве. Заставка, календарь и таймер используют эту дату, срок ответа наступает за две недели до неё. Редактор и опубликованные приглашения получают свои данные.

## Временный прежний запуск

Из корня Git-проекта:

```sh
npm --prefix client/src/templates/WeddingInvite ci
npm --prefix client/src/templates/WeddingInvite run dev
npm --prefix client/src/templates/WeddingInvite run build
npm --prefix client run templates:publish -- WeddingInvite wedding-invite
```

Последняя команда перезаписывает только управляемое ранее опубликованное демо. Для проверки: `npm --prefix client/src/templates/WeddingInvite run lint` и `npm --prefix client/src/templates/WeddingInvite test`.

## Контракт данных прежней реализации

- [`demoData.js`](../client/src/templates/WeddingInvite/config/demoData.js) показывает `version`, `id`, `templateId`, `event`, `sections`, `theme` и ресурсы. `event.startsAt` — абсолютная дата с явным UTC offset; `event.timeZone` — IANA-зона для отображения. Обложка, календарь и таймер используют одну дату. При её изменении согласуй отдельно тексты сроков анкеты и расписание.
- `sections[]` содержит стабильные `id`, `type`, `enabled`, `variant`, `data`; порядок определяет рендер, неизвестные или отключённые секции пропускаются. Секции: cover, introduction, calendar, location, timeline, dress-code, attendance, wishes, countdown. Этот формат относится только к WeddingInvite, а не ко всем категориям.
- Поля RSVP: `text`, `radio`, `checkbox`; `options` — `{ value, label }`. Preview-адаптер не отправляет данные на сервер и не означает реальную доставку. Runtime RSVP не реализован. Цветовые токены ограничены `#rrggbb`, `theme.font` — `default`/`system`.
- Исходный внешний HTML/SCSS WeddingInvite — справочный дизайн, не часть Git-проекта. При переносе сравнивай прямую загрузку и возвращение в каталог, длинные данные и скрытые секции, изображения/шрифты, клавиатуру, размеры 1440/390/320 px и reduced motion. HTTP-проверка сама по себе не доказывает визуальный паритет.
