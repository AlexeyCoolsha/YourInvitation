# Контекст проекта для нейросети

> Краткая карта фактического состояния на 03.12.2026. Сначала читай этот файл, затем нужные исходники. Это описание проекта, а не повод переписывать его архитектуру.

## 1. Что это за проект

«Твоё приглашение» — сайт сервиса электронных приглашений на свадьбы и другие события. Пользователь знакомится с сервисом, смотрит каталог и оставляет заявку на создание приглашения.

**Сейчас реализован клиентский сайт, а не законченная full-stack платформа.** Есть главная, каталог, страница о проекте, контакты с формой и юридические страницы. Backend, база данных, авторизация, админка и редактор приглашений не реализованы. В каталоге есть первый React-шаблон с интерактивным предпросмотром и три оставшихся демонстрационных слота. Приём реальных заявок намеренно заблокирован до готовности сервера и документов.

## 2. Где что находится

Корень Git-проекта — каталог `your-invitation` внутри рабочей области `Invitation-GPT`. Команды ниже выполняются относительно корня Git-проекта.

```text
your-invitation/
├── client/                 # Рабочее React/Vite-приложение
│   ├── src/
│   │   ├── app/            # Запуск, маршрутизация, layout, глобальные стили
│   │   ├── pages/          # Страницы: композиция виджетов
│   │   ├── widgets/        # Секции основного сайта и их локальные компоненты
│   │   ├── templates/      # Самостоятельные визуальные страницы приглашений + lazy-реестр
│   │   ├── features/       # Форма заявки и общая логика анкеты гостей
│   │   ├── entities/       # Каталог шаблонов, модель приглашения, юридические документы
│   │   └── shared/         # Общий UI, конфигурация, библиотеки, ассеты
│   └── public/             # Статические публичные ресурсы
├── server/src/             # Пока пусто
├── prisma/                 # Пока пусто, схемы БД нет
└── docs/                   # Архитектурные ориентиры
```

Вне Git-проекта в рабочей области также находятся материалы дизайна и шаблонов. Это не точка запуска приложения.

## 3. Стек и запуск

- React 19, React DOM, React Router 8, Vite 8.
- JavaScript + JSX, ES modules. Не TypeScript, не Next.js и не SSR.
- CSS Modules для компонентных стилей; в существующем shared UI есть и обычные CSS-файлы.
- Зависимости и команды: [client/package.json](<client/package.json>). Корневой [package.json](<package.json>) пустой: запускать приложение нужно из клиентского каталога.

```sh
cd client
npm ci                 # Если зависимости ещё не установлены
npm run dev            # Разработка; точный URL смотри в выводе Vite
npm run lint
npm run build          # Production-артефакты: client/dist
npm run preview        # Локальный просмотр production-сборки
node --test src/features/order-form/model/*.test.js
```

На production-хостинге для BrowserRouter нужен SPA fallback на `index.html`, чтобы прямое открытие внутренних URL работало.

Алиасы в [vite.config.js](<client/vite.config.js>): `@` → `src`, `@s` → `src/shared`, `@su` → `src/shared/ui`, `@sas` → `src/shared/assets`, `@sa` → `src/shared/api`. Наличие алиаса API не означает существование готового общего HTTP-слоя.

## 4. Как устроено приложение

Поток рендера:

```text
app/main.jsx → StrictMode + BrowserRouter → App
  ├─ SiteLayout → PageTitle + RouteViewport → страница → виджеты основного сайта
  └─ /templates/:slug → TemplatePreviewPage → lazy-реестр templates
       → WeddingInvite (данные и адаптеры через props, собственные секции и ресурсы)
```

- [main.jsx](<client/src/app/main.jsx>) монтирует React и подключает глобальные стили.
- [App.jsx](<client/src/app/App.jsx>) связывает маршруты с компонентами страниц.
- [siteRoutes.js](<client/src/shared/config/siteRoutes.js>) — общий список маршрутов и порядок для направления переходов.
- [SiteLayout.jsx](<client/src/app/layouts/SiteLayout/SiteLayout.jsx>) управляет общим каркасом. На mobile навигация вынесена за scrollport; на страницах «О проекте» и «Контакты» мобильная шапка скрывается.
- [RouteViewport.jsx](<client/src/app/router/RouteViewport/RouteViewport.jsx>) координирует входящую, активную и уходящую сцены. Это не просто декоративная обёртка: здесь переходы, фиксация сцены и взаимодействие с восстановлением прокрутки.
- [useRouteScroll.js](<client/src/app/router/useRouteScroll.js>) и [scrollport.js](<client/src/shared/lib/site-scroll/scrollport.js>) — логика прокрутки. Не предполагай, что сайт всегда прокручивается через `window`.

Страницы и содержимое:

| URL | Что отображает |
| --- | --- |
| `/` | HeroSection + HowItWorks |
| `/templates` | TemplatesIntro + TemplateCatalog |
| `/templates/:slug` | Изолированный lazy-предпросмотр приглашения без шапки и навигации сайта |
| `/about` | Информация о проекте |
| `/contacts` | ContactOverview + OrderGuide + OrderRequest с формой |
| `/personal-data-consent` | Согласие на обработку персональных данных |
| `/privacy-policy` | Политика обработки персональных данных |

Юридические пути централизованы в [legalRoutes.js](<client/src/shared/config/legalRoutes.js>). Отдельных рабочих маршрутов входа, личного кабинета или админки сейчас нет.

## 5. Данные и сценарии

### Каталог

Данные локальные: [templates.js](<client/src/entities/template/model/templates.js>) и [categories.js](<client/src/entities/template/model/categories.js>). Первый слот — «Тёплая история» (`wedding-invite`) с реальным `/templates/wedding-invite`; три остальных — демонстрационные позиции «Нежность». Цена 2500 ₽ сохранена. Метаданные не импортируют реализацию и полные demo-данные. Единственный lazy-реестр реализаций — [templates/registry.js](<client/src/templates/registry.js>); первый дизайн целиком находится в [templates/WeddingInvite](<client/src/templates/WeddingInvite/>), а не в `widgets`. Раздельные Public API `index.js` и `demo.js` загружают компонент и demo-конфигурацию независимо. App-level `previewRegistry.js` только добавляет preview-адаптер действий, не перечисляет дизайны. `/templates/:slug` отображается вне SiteLayout и направленных переходов. Preview имеет отдельный scrollport, а позиции основного сайта сохраняются в памяти по history key. Общие модели даты/календаря/таймера — `entities/invitation`, состояние и безопасный preview-адаптер анкеты — `features/attendance`. Подробный контракт и порядок добавления дизайнов: [invitation-templates.md](<docs/invitation-templates.md>). Backend RSVP отсутствует, данные гостей не отправляются и не сохраняются.

### Заявка

Виджет OrderRequest использует [OrderForm.jsx](<client/src/features/order-form/ui/OrderForm.jsx>). Логика разделена:

- [validation.js](<client/src/features/order-form/model/validation.js>) — проверка и нормализация полей;
- [submission.js](<client/src/features/order-form/model/submission.js>) — подготовка отправки и идентификатора запроса;
- [createOrder.js](<client/src/features/order-form/api/createOrder.js>) — HTTP-интеграция;
- [README формы](<client/src/features/order-form/README.md>) — точный API-контракт, настройки, ограничения и требования к будущему серверу.

Поток: ввод → валидация и согласие → проверка готовности интеграции → POST → проверка серверной квитанции → подтверждение пользователю. Обычный HTTP 200 не считается успехом: нужны `accepted: true`, совпадающий `clientRequestId`, `applicationId` и корректный `consentReceipt`.

Настройка `VITE_CONTACT_API_PATH` задаёт same-origin путь будущего API; `/api/contact-orders` в документации — пример, не существующий endpoint. Переменные `VITE_CONTACT_TELEGRAM_URL`, `VITE_CONTACT_VK_URL`, `VITE_CONTACT_INSTAGRAM_URL` задают реальные социальные аккаунты. `VITE_*` публичны: никаких секретов. После изменения нужна пересборка.

Персональные данные не нужно переносить в URL, localStorage, sessionStorage, аналитику или логи. Не имитируй успешную отправку и не снимай блокировку только ради работающей кнопки.

### Юридические документы

[documents.js](<client/src/entities/legal-document/model/documents.js>) выбирает редакцию; отдельные снимки лежат в [редакции 2026-11-30.1](<client/src/entities/legal-document/model/versions/2026-11-30.1.js>). Сейчас документы проектные: реквизиты и процессы не утверждены. После публикации снимки неизменяемы; изменения оформляются новой редакцией. Нельзя просто выставить `approved: true` без заполнения документов и готовности инфраструктуры.

## 6. Принципы изменений

- Для основного сайта страница собирает виджеты, виджет отвечает за смысловую секцию. Полноценное приглашение — самостоятельный модуль `templates/<Design>`, не виджет сайта. Его секции, компоненты, стили/токены, ассеты, demo-конфигурация и специфичная логика находятся внутри одной директории дизайна; каждый компонент — в своей папке. Не создавай компоненты ради пустой обёртки.
- `templates` может использовать Public API `features`, `entities`, `shared`, но не `app`, `pages`, `widgets` или другой шаблон. Нижние слои не импортируют конкретные дизайны. App/pages используют только Public API и `templates/registry.js`. Для нового дизайна нужны новая директория, регистрация и метаданные существующего каталога, не новый маршрут или сборка.
- Общая типографика: Heading, Paragraph, SectionHeading. Глобальные стили — токены, шрифты, reset и документ; новые компонентные стили — CSS Modules.
- Desktop и mobile по возможности используют одну разметку и данные. Отступ под фиксированную мобильную навигацию резервируется в layout, а не повторяется на страницах.
- Первый экран должен быть видим сразу, без lazy-барьеров и скрытия reveal-анимацией. Резервируй размеры изображений, не добавляй зависимости и мемоизацию без реальной пользы.
- Motion централизован: [библиотека motion](<client/src/shared/lib/motion/motionController.js>), компоненты [MotionReveal](<client/src/shared/ui/MotionReveal/MotionReveal.jsx>), [MotionGroup](<client/src/shared/ui/MotionGroup/MotionGroup.jsx>), [MotionInteraction](<client/src/shared/ui/MotionInteraction/MotionInteraction.jsx>). Не создавай параллельные observer/scroll-системы. Учитывай reduced motion, клавиатуру и видимость контента при отказе observer.
- Footer пока отсутствует. При его реализации нужна видимая ссылка на политику из общей конфигурации.
- Не редактируй зависимости, сборочные артефакты и несвязанные файлы ради локальной задачи.

## 7. Что читать дальше и как проверять

[AGENTS.md](<AGENTS.md>) содержит рабочие инструкции, [architecture.md](<docs/architecture.md>) — целевые деревья и подробные правила. **Деревья с TypeScript, Express, Prisma и TanStack Query там являются планом, а не описанием уже реализованного стека.** Не добавляй эти технологии и не мигрируй проект без задачи.

После изменений кода запускай lint и build из клиентского каталога; для формы — также Node-тесты выше. Для UI проверяй основные маршруты на ширинах 1440/390/320 px, мобильный breakpoint, клавиатуру, переходы и прокрутку. Для motion — также reduced motion и отсутствие observer. Отмечай только реально выполненные проверки.

Этот файл — стартовый контекст. При расхождении с актуальным кодом проверяй исходники и обновляй описание, не подгоняй код под устаревшую памятку.
