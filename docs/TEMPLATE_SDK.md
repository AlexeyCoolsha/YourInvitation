# Template SDK

Локальный JS/React SDK [`@your-invitation/template-sdk`](../packages/template-sdk/) не зависит от сайта, сервера или категории. React — `peerDependency`; каждый шаблон устанавливает свою пару React/React DOM. Формат пакета и опубликованного снимка — в [стандарте](TEMPLATE_STANDARD.md).

## Подключение и режимы

- Vite выбирает один entry модуля runtime при конфигурации сборки, как в [каркасе](../scaffolds/template/vite.config.js). Визуальный компонент использует `useInvitation()` → `{ mode, data }`; значения `mode`: `preview`, `editor`, `published`. Это режим рендера, не роль пользователя.
- Preview/dev импортируют только в своём entry `PreviewTemplateProvider` из `@your-invitation/template-sdk/preview` и передают `manifest`, `defaults`, `validate`, `editorOrigin`. Провайдер проверяет defaults, показывает общий watermark и без успешного `INIT` рендерит только демо. Невалидные defaults или неподдерживаемый протокол дают сообщение о недоступности.
- Published entry импортирует `createInvitationValidator(schema)`, `loadPublishedInvitation({ manifest, validate })` и `TemplateProvider` из основного entry SDK. После загрузки валидированного снимка он монтирует `TemplateProvider` с `mode="published"`. Ошибку загрузки/формата нужно перехватить на входе и показать нейтральное сообщение, без перехода на defaults. Нет обработчика сообщений, кода watermark и импорта defaults.
- Валидатор Ajv Draft 2020-12 проверяет JSON без приведения типов, подстановки defaults, удаления свойств и сетевых `$ref`. Схемы синхронные, доверенные, из пакета. Runtime-компиляция схемы Ajv использует `Function`; при будущей поставке под CSP без `unsafe-eval` сначала потребуется предкомпиляция валидаторов (не ослабляйте CSP основного сайта). JSON-проверка входного значения ограничивает глубину 64 и число узлов 20 000; ограничения текста, URL и коллекций описывает схема шаблона.

## Как включить Editor

Обычная сборка preview и её публичный URL ничего не принимают. Для отдельной редакторской поставки preview/dev процесс сборки явно задаёт `TEMPLATE_EDITOR_ORIGIN` — **публичный**, канонический HTTPS origin редактора без пути, завершающего `/`, query или hash; HTTP только для `localhost`, `127.0.0.1`, `[::1]`. Пустое/невалидное значение выключает канал. Публичный каталог не задаёт эту переменную и не использует редакторский fragment.

Приложение администратора после серверной проверки роли и доступа встраивает именно редакторский preview URL с `#template-editor` в iframe, на отдельном origin. Разрешения iframe должны позволять выполнение JS и не превращать origin шаблона в `null` (`sandbox="allow-scripts allow-same-origin"` допустим для отдельного origin). Родитель регистрирует слушатель **до** назначения `iframe.src`. Одного fragment, iframe или `postMessage` недостаточно: шаблон проверяет источник и origin каждого сообщения. Это не авторизация — SDK не имеет доступа к роли, сессии или данным сервера. По возможности держите административный UI на выделенном origin без недоверенного JS; доступ к хосту/iframe ограничивается на стороне хостинга. В репозитории нет реализации UI администратора, сессий или сервера публикации.

## Протокол postMessage v1

Все сообщения имеют ровно поля `{ type, protocolVersion: 1, templateId, templateVersion, channelId, payload }`. `templateId` и `templateVersion` берутся из manifest. `channelId` — случайная 32-символьная hex-метка текущего handshake; это не секрет и не токен доступа.

| Тип | Направление | `payload` | Семантика |
| --- | --- | --- | --- |
| `TEMPLATE_READY` | iframe → редактор | `{}` | Слушатель активен. После перезагрузки/переподключения используется новый `channelId`. |
| `INIT` | редактор → iframe | `{ data }` | Полный снимок по схеме; активирует `editor`. Повторный `INIT` тем же каналом целиком заменяет состояние. |
| `UPDATE` | редактор → iframe | `{ data }` | Полная замена после успешного `INIT`, не patch/merge. |
| `ERROR` | iframe → редактор | `{ code }` | `PROTOCOL_MISMATCH`, `MESSAGE_INVALID`, `INIT_REQUIRED`, `CONFIG_INVALID`. Состояние не меняется. Детали схемы и содержимое запроса не возвращаются. |

Родитель принимает `TEMPLATE_READY`/`ERROR` только от `iframe.contentWindow` и с точным origin шаблона; проверяет тип, протокол, идентификатор, версию, форму сообщений и актуальность `channelId`. В ответ на последний `TEMPLATE_READY` отправляет полный `INIT` с той же меткой; `INIT`/`UPDATE` идут с точным `targetOrigin` iframe. SDK симметрично требует `event.source === window.parent`, точный `event.origin`, поддерживаемые тип/версию, совпадение канала и шаблона и валидный payload. Чужой источник/origin, тип или устаревший канал игнорируются. При размонтировании слушатель снимается. Не используйте `'*'`, не передавайте cookie, токены, закрытые поля или данные, недопустимые в итоговом приглашении.

## Проверки

Из корня проекта: `npm --prefix packages/template-sdk ci`, `npm --prefix packages/template-sdk test`, `npm --prefix scaffolds/template ci`, `npm --prefix scaffolds/template run build`. Тесты SDK покрывают published-снимок, отказ при некорректном вводе, handshake, обновление, повторный `INIT`, изоляцию origin/source и очистку слушателя. Тесты каркаса проверяют наличие watermark/протокола в preview и отсутствие их в published.
