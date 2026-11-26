# Target Frontend Architecture

src/
├── app/
│   ├── App.tsx                  # Корневой компонент приложения    
│   ├── main.tsx                 # Точка входа React
│   ├── providers/
│   │   └── QueryProvider.tsx    # Настройка TanStack Query
│   ├── router/
│   │   └── index.tsx            # Маршруты страниц
│   └── styles/
│       ├── globals.css          # Глобальные стили
│       └── variables.css        # Цвета, шрифты, размеры
│
├── pages/
│   ├── home/
│   │   ├── ui/HomePage.tsx      # Главная страница
│   │   └── index.ts             # Публичный экспорт страницы
│   ├── templates/
│   │   ├── ui/TemplatesPage.tsx # Каталог приглашений
│   │   └── index.ts
│   ├── template-details/
│   │   └── ui/TemplateDetailsPage.tsx # Страница шаблона
│   ├── about/
│   │   └── ui/AboutPage.tsx     # О проекте
│   ├── contacts/
│   │   └── ui/ContactsPage.tsx  # Контакты
│   ├── order/
│   │   └── ui/OrderPage.tsx     # Оформление заявки
│   ├── login/
│   │   └── ui/LoginPage.tsx     # Вход
│   ├── profile/
│   │   └── ui/ProfilePage.tsx   # Личный кабинет
│   └── admin/
│       └── ui/AdminPage.tsx     # Панель администратора
│
├── widgets/
│   ├── header/
│   │   └── ui/Header.tsx        # Шапка сайта
│   ├── footer/
│   │   └── ui/Footer.tsx        # Подвал
│   └── site-layout/
│       └── ui/SiteLayout.tsx    # Общий каркас сайта
│
├── features/
│   ├── order-form/
│   │   ├── ui/OrderForm.tsx     # Форма отправки заявки
│   │   ├── model/schema.ts      # Схема валидации формы
│   │   └── api/createOrder.ts   # Отправка заявки на сервер
│   ├── authentication/
│   │   ├── ui/LoginForm.tsx     # Форма авторизации
│   │   └── api/login.ts         # Запрос авторизации
│   ├── template-filter/
│   │   └── ui/TemplateFilter.tsx # Фильтры каталога
│   └── order-management/
│       └── ui/OrderStatusSelect.tsx # Изменение статуса заказа
│
├── entities/
│   ├── template/
│   │   ├── ui/TemplateCard.tsx  # Карточка приглашения
│   │   ├── model/types.ts       # Типы шаблона
│   │   └── api/getTemplates.ts  # Получение шаблонов
│   ├── category/
│   │   └── model/types.ts       # Типы категории
│   ├── order/
│   │   └── model/types.ts       # Типы заказа
│   └── user/
│       └── model/types.ts       # Типы пользователя
│
└── shared/
    ├── api/
    │   ├── client.ts            # Общий HTTP-клиент
    │   └── types.ts             # Общие типы API
    ├── ui/
    │   ├── Button/
    │   │   ├── Button.tsx       # Универсальная кнопка
    │   │   ├── Button.module.css
    │   │   └── index.ts
    │   ├── Input/
    │   ├── Modal/
    │   └── Loader/
    ├── assets/                  # Изображения, SVG, шрифты
    ├── config/
    │   └── env.ts               # Настройки frontend
    └── lib/
        └── formatDate.ts        # Общие функции

# Target Backend Architecture

src/
├── app.ts                       # Создание Express-приложения
├── server.ts                    # Запуск HTTP-сервера
│
├── config/
│   └── env.ts                   # Проверка переменных окружения
│
├── routes/
│   └── index.ts                 # Подключение API-маршрутов
│
├── modules/
│   ├── auth/
│   │   ├── auth.routes.ts       # Маршруты входа и выхода
│   │   ├── auth.controller.ts   # Обработка HTTP-запросов
│   │   ├── auth.service.ts      # Логика авторизации
│   │   └── auth.schemas.ts      # Проверка входных данных
│   │
│   ├── users/
│   │   ├── users.routes.ts
│   │   ├── users.controller.ts
│   │   ├── users.service.ts
│   │   └── users.repository.ts
│   │
│   ├── templates/
│   │   ├── templates.routes.ts
│   │   ├── templates.controller.ts
│   │   ├── templates.service.ts
│   │   └── templates.repository.ts
│   │
│   ├── categories/
│   │   ├── categories.routes.ts
│   │   ├── categories.controller.ts
│   │   └── categories.service.ts
│   │
│   ├── orders/
│   │   ├── orders.routes.ts
│   │   ├── orders.controller.ts
│   │   ├── orders.service.ts
│   │   ├── orders.repository.ts
│   │   └── orders.schemas.ts
│   │
│   ├── uploads/
│   │   └── uploads.service.ts   # Загрузка изображений и файлов
│   │
│   └── audit/
│       └── audit.service.ts     # Журналирование действий
│
├── middleware/
│   ├── authenticate.ts          # Проверка авторизации
│   ├── authorize.ts             # Проверка прав доступа
│   ├── errorHandler.ts          # Обработка ошибок
│   └── notFound.ts              # Обработка неизвестных маршрутов
│
└── lib/
    └── prisma.ts                # Экземпляр Prisma Client

## Правила для ИИ-агентов

Деревья выше описывают целевую архитектуру, а не требование переписать существующий React/Vite-клиент. Развивай фактические слои в `client/src` без побочных миграций.

### Компоненты и адаптивность

- Страница определяет порядок виджетов и маршрутизацию, виджет — предметную композицию. Локальные части остаются рядом с виджетом; универсальные элементы (`Heading`, `Paragraph`, `Button` и поля) — в `shared/ui`. Декомпозируй до содержательных элементов и абзацев, но не создавай отдельную папку для технической Grid/Flex-обёртки или единственной кнопки, уже представленной общим компонентом.
- Стили компонентов — CSS Modules. Соседние компоненты взаимодействуют через props, классы или документированные CSS-переменные, не через внутренние селекторы. Desktop и mobile используют одну разметку и один источник данных там, где меняется только раскладка.
- Мобильная навигация фиксирована. На уровне общего `SiteLayout` резервируется её полная высота (53 px + `safe-area-inset-bottom`); не дублируй этот отступ в страницах. Проверяй `aria-current`, клавиатурный фокус и области касания от 44 px.

### Загрузка и производительность

- Первый экран, шапка, логотип, основной текст и LCP-изображение отрисовываются сразу. Не оборачивай их в lazy-границу и не скрывай через viewport-анимацию. Для главного фото на нужном маршруте используй адаптивный `picture` и высокий приоритет только для одного критичного ресурса.
- Для некритичных растров ниже первого экрана — адекватный размер, WebP/AVIF при выигрыше, `loading="lazy"`, `decoding="async"`; резервируй геометрию атрибутами размеров, контейнером или `aspect-ratio`. Учитывай прозрачные поля и `viewBox` SVG; на малых размерах избегай маски поверх антиалиасной обводки и проверь пиксельную сетку.
- Используй локальные WOFF2, `font-display: swap` и реальные `unicode-range`. Не предзагружай все начертания или ресурсы маршрутов, где они не используются.
- `React.lazy` / динамический `import()` применяй на границах реально тяжёлых маршрутов, редакторов, больших предпросмотров и функций по запросу. Не дроби текущие страницы-заглушки и критический путь ради формального code splitting. Для lazy-границы предусмотрены корректный fallback и резервирование места, если меняется геометрия.
- Избегай лишних перерисовок, тотальной мемоизации, заметных задержек на слабых устройствах и зависимостей без доказанной необходимости. Измеряй сетевые запросы, размеры сборки и скачки макета до/после оптимизации.

### Motion

- Центр системы: [motionTokens.css](../client/src/shared/lib/motion/motionTokens.css) и [motion.module.css](../client/src/shared/lib/motion/motion.module.css). Основная кривая `cubic-bezier(0.22, 1, 0.36, 1)`. Анимируй преимущественно `opacity` и `transform` (`translate`/`scale`), не свойства геометрии.
- `MotionReveal` — `fade-in-up` для текста (700 ms, 20 px) и `soft-blur-reveal` для отдельных небольших медиа (800 ms, 4 px). Не используй blur на больших поверхностях, группах или поверх интерактивных элементов. По умолчанию наблюдение через `IntersectionObserver`, один запуск на элемент. Контент, уже видимый при запуске, не скрывается; Hero и навигация остаются видимыми всегда.
- `MotionGroup` — `stagger-reveal` (100 ms между элементами, 600 ms) и `stagger-grid-reveal` для каталога (80 ms, 600 ms, масштаб `0.98 → 1`). Применяй к непосредственным дочерним элементам списка/сетки; отсчёт заново для каждого набора входящих в viewport элементов, задержка ограничена 320 ms по умолчанию. Не накладывай второй reveal на тот же контент.
- `MotionInteraction` и токены переходов — деликатные состояния (150–300 ms), `soft-lift` до 4 px при наведении на точных указателях, варианты `modal`/`dropdown` для короткого появления. Используй variant и поддерживаемые переопределения компонента или CSS-токены; не добавляй параллельную систему.
- Не задавай `opacity: 0` как постоянное стартовое состояние. При отсутствии observer, ошибке или reduced motion контент должен остаться видимым и доступным. Фокус отменяет визуальное скрытие. Обратная прокрутка не сбрасывает состояние; повторное воспроизведение — только осознанное исключение через `once={false}`. Учитывай `prefers-reduced-motion` и не делай hover единственным способом получить состояние.

### Проверка изменений

Запускай `npm run lint` и production `npm run build` из `client/`. Для изменений UI проверяй основные маршруты, viewport 1440/390/320 px и переход через мобильный breakpoint; для motion — прокрутку в обе стороны, reduced motion, режим без observer и видимость первого экрана. Сравнивай скриншоты с исходными PNG, но не называй совпадение попиксельным без соответствующего измерения.