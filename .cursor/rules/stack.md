---
description: Loomixx studio site — architecture, stack, patterns and agent rules
alwaysApply: true
---

# Loomixx — Stack (Studio Website)

## Product

Loomixx — публичный сайт продуктовой студии: лендинг, услуги, портфолио (рабочие продукты + концепты), «О студии», контакт.
Язык UI — **русский**. Позиционирование: под задачу клиента, сайты / веб-приложения / мини-приложения (мессенджеры) / Android / AI / сопровождение.

Это **не** Beauty+ mini-app/CRM. Beauty+ описан отдельно в `stack_app.md` и живёт в другом контуре/репо-плане.

На старте сайт — маркетинговый SPA с локальными данными. Кнопка «Обсудить проект» открывает модалку `.discuss-dialog` (не уводит на `/contact`). Форма `/contact`, модалка обсуждения, lead-формы Люмика и финал `/podbor` отправляют заявку на `POST /api/lead` (письмо на почту студии + история сессии: страницы с названиями и временем, ссылки, переписка с Люмиком в читаемом виде: markdown и виджеты, без сырого JSON `loomixx-ui`). Успех и ошибка отправки — кастомное модальное окно `.lead-success-dialog` поверх экрана сайта (не `window.alert`). Остальные CTA на заявку (`Начать разговор`, footer «Обсудить задачу») ведут на `/contact#form` со скроллом к форме. БД-схема пустая — задел под будущие сущности (лиды, проекты и т.п.).

## Architecture

- **Монорепо:** `pnpm` workspaces (`artifacts/*`, `lib/*`, `scripts`). Каталог версий — `pnpm-workspace.yaml` → `catalog:`.
- **Contract-first API:** `lib/api-spec/openapi.yaml` → Orval → `@workspace/api-zod` + `@workspace/api-client-react`.
- **Frontend SPA** обслуживается Vite; API — отдельный Express-процесс, префикс `/api`.
- **БД:** PostgreSQL + Drizzle (`@workspace/db`); пока без таблиц — подключать только когда появляется реальная модель.

### Apps / packages

| Path | Package | Role |
| ---- | ------- | ---- |
| `artifacts/loomixx` | `@workspace/loomixx` | Публичный сайт студии (основной продукт этого репо) |
| `artifacts/resume` | `@workspace/resume` | Интерактивное резюме Николая → `resume.loomixx.ru` |
| `artifacts/api-server` | `@workspace/api-server` | Express API (`/api/*`) |
| `artifacts/mockup-sandbox` | `@workspace/mockup-sandbox` | Песочница мокапов (dev); **не билдить и не отдавать на прод** |
| `lib/api-spec` | `@workspace/api-spec` | OpenAPI + Orval codegen (задел под API) |
| `lib/api-zod` | `@workspace/api-zod` | Zod-схемы/типы с сервера (generated) |
| `lib/api-client-react` | `@workspace/api-client-react` | TanStack Query hooks + `customFetch` (generated) |
| `lib/db` | `@workspace/db` | Drizzle schema + `db` pool (пока пустая схема) |
| `scripts` | — | Утилиты воркспейса (не runtime прода) |
| `deploy.sh` | — | Прод-деплой на VPS (см. Infra) |

### Routing (frontend)

| Path | Page |
| ---- | ---- |
| `/` | Главная |
| `/podbor` | Онбординг подбора IT-решения (5 вопросов → рекомендации → заявка) |
| `/services` | Услуги |
| `/services/sajt` | Посадочная: сайты и лендинги |
| `/services/mini-app` | Посадочная: мини-приложения Telegram и MAX |
| `/services/android` | Посадочная: Android |
| `/services/veb-prilozheniya` | Посадочная: веб-приложения и CRM |
| `/services/ai-assistant` | Посадочная: AI-ассистенты и чат-боты |
| `/services/soprovozhdenie` | Посадочная: сопровождение (поддержка серверов + SEO) |
| `/kemerovo` | Посадочная: разработка в Кемерово |
| `/projects` | Список проектов (+ фильтр категорий) |
| `/projects/:slug` | Карточка проекта (кейс / концепт) |
| `/about` | Студия |
| `/contact` | Контакт (hero без eyebrow и без лида; в колонке контактов «Можно написать или позвонить напрямую» + почта и кликабельный `+7 (996) 333-39-78`; инвертированный блок формы: светлая тема — чёрный без контура, тёмная — белый без контура; каналы звонок/MAX/Telegram/почта; направление — кастомный `BrandSelect`; успех/ошибка — модалка `.lead-success-dialog`) |
| `/rassrochka` | Условия рассрочки Т-Банка: клиентский текст, обязательный дисклеймер 353-ФЗ, официальные PDF банка |
| меню «Резюме» | внешняя ссылка → `https://resume.loomixx.ru` (отдельный SPA `@workspace/resume`) |
| `/404` и любой неизвестный путь | 404 (`NotFoundPage`) по введённому адресу, без редиректа на `/404` |
| неизвестный `/projects/:slug` | та же 404 по адресу `/projects/:slug` |

Роутер: **wouter** (`WouterRouter` + `base` из `import.meta.env.BASE_URL` + `hook={useViewTransitionLocation}`). Layout: **один** `Shell` над `Switch` = Header + outlet (`main` страницы) + Footer (+ `AiDock` всегда); страницы рендерят только `<main>`, без собственного `Shell`. На `/` — `Shell home={true}` без Footer. На `/podbor` исходная страница остаётся в `Switch` (последний не-podbor путь; прямой заход — `/`), поверх неё оверлей `PodborPage`; фон `inert`. `Shell podbor={true}` не снимает Footer у не-home страниц. На мобилке бургер морфится в крестик и закрывает подбор на сохранённый внутренний путь (`sessionStorage` `loomixx-podbor-return`, только same-origin path). На ПК (≥851) крестик — кнопка `.podbor-close` в правом верхнем углу окна подбора, бургер в шапке скрыт; клик по фону вне окна открывает кастомное подтверждение закрытия. `ThemeToggle` в шапке. После intro рядом с `ThemeToggle` — компактная кнопка Люмика (`.lumik-toggle`, `openLumik()`); шаг пишет `html[data-podbor-step]`, без второго `Shell`.

**Page transitions:** View Transitions API (`document.startViewTransition` + `flushSync`) через [`src/hooks/use-view-transition-location.ts`](artifacts/loomixx/src/hooks/use-view-transition-location.ts). Soft cross-fade контента (~240ms); chrome изолирован `view-transition-name` на `.topbar` / `.footer` / `.ai-dock`. Нет API или `prefers-reduced-motion` → мгновенная смена (chrome всё равно без remount). Переход на `/podbor` и обратно — без View Transition, чтобы не кроссфейдить страницу под окном. Не подключать React canary `<ViewTransition>`. Не вешать `transform`/`filter` на `.site-shell` ради анимации роута (ломает sticky). Scroll-to-top на смене `location` в `Router`, кроме открытия/закрытия `/podbor`.

**Sticky header (все страницы):** `Header` рендерится из `Shell` → sticky на всём сайте.
- Разметка: `.topbar` (full-bleed, `position:sticky; top:0`) + `.topbar-inner.container-wide` (flex-ряд brand / nav / actions). Слева от `ThemeToggle` — кликабельный телефон `.top-phone` (`tel:+79963333978`): жирный `+7 (996) 333-39-78` и подпись «круглосуточно». На мобилке тоже виден.
- Фон: `hsl(var(--background) / .88)` + `backdrop-filter: blur(14px)` — контент читаем при прокрутке под шапкой.
- Высота in-flow: **82px** desktop / **70px** ≤620px — `home-main` считает `calc(100dvh - …)`; `.podbor-page` — `position:fixed` под шапкой (`top:82px` / `70px`). Не переводить шапку на `position:fixed` без пересчёта.
- Бургер `.menu-toggle`: три линии `.menu-toggle__icon`; открытое меню — морф в крестик. На `/podbor` на мобилке бургер сразу морфится в крестик и закрывает подбор (исходная страница, Escape, `data-testid="button-podbor-close"`), меню не открывает. На ПК (≥851) этот крестик в шапке скрыт. `prefers-reduced-motion` — без анимации линий.
- Критично: у `.site-shell` только `overflow-x:clip` (не `overflow:hidden`) — иначе sticky отвязывается от viewport. У `.site-shell--home` и `.site-shell--podbor` `overflow:hidden` остаётся (страница без скролла).
- z-index: `.topbar` = 30 (ниже `AiDock` = 40); `.podbor-page` = 28 (ниже шапки, выше контента); мобильное меню — absolute внутри `.topbar-inner`.

### API

| Method | Path | Notes |
| ------ | ---- | ----- |
| GET | `/api/healthz` | Health; ответ валидируется Zod (`HealthCheckResponse`) |
| POST | `/api/ai/chat` | DeepSeek chat; body `AiChatRequest` (`question`, `path`, опц. `history` до 20 реплик `user`/`assistant`); ответ `AiChatAnswer`; rate limit; история санитизируется на сервере и уходит в модель как предыдущие turns; без ключа → soft fallback |
| POST | `/api/ai/podbor-goals` | Доп. задачи под выбранный бизнес; body `AiPodborGoalsRequest`, ответ `AiPodborGoalsAnswer`; rate limit; текст посетителя только как данные; без ключа / таймаут / битый JSON → `{ suggestedGoals: [], source: "fallback" }` |
| POST | `/api/ai/podbor` | Подбор продуктов по анкете `/podbor`; body `AiPodborRequest` (+ `suggestedGoals`, `wishes`), ответ `AiPodborAnswer` (`why` для карточки, `details` для превью); алгоритм всегда считает кандидатов, затем DeepSeek ранжирует каждый завершённый подбор; цены/сроки только из каталога; rate limit; таймаут / невалидный JSON / пустой `why` / нет ключа → algorithm, `buildWhy` и `buildPodborDetails` |
| POST | `/api/lead` | Заявка с `/contact`, модалки «Обсудить проект», виджетов Люмика и `/podbor`; honeypot + rate limit + consent; письмо на почту студии вместе с историей визита. Для `source: "podbor"` сервер сам собирает `message` из анкеты, `suggestedGoals`, `wishes` и whitelist `productId`. Для `discuss`/`contact` обязателен `channel` (`call`/`max`/`telegram`/`email`); телефон проверяется по стране из списка `RU`/`BY`/`KZ`/`UZ`, Telegram — username, почта — email. Заявка Люмика (`source: "lumik"`) тоже шлёт `journey` и при телефоне — `channel: "call"` + `country` для серверной проверки номера. Поле `journey` санитизируется на сервере: названия страниц из whitelist, пути только внутренние, чат Люмика — текст с лимитами |

Новые эндпоинты: сначала OpenAPI → `pnpm --filter @workspace/api-spec run codegen` → реализация в `artifacts/api-server/src/routes/*` + подключение в `routes/index.ts`.

**AI (DeepSeek):**
- Контракт: `lib/api-spec/openapi.yaml` → schemas `AiChatRequest` / `AiChatTurn` / `AiChatAnswer` / `AiPodborRequest` / `AiPodborAnswer` / `AiPodborGoalsRequest` / `AiPodborGoalsAnswer` / `ApiErrorBody`.
- Сервер: `artifacts/api-server/src/routes/ai.ts` + `routes/podbor.ts` + `routes/podbor-goals.ts` + `src/podbor/{catalog,match,ai-rank,ai-goals}.ts` + `src/ai/{system-prompt,knowledge}.ts` + `src/lib/{deepseek,rate-limit}.ts`. Подбор не ходит в `/api/ai/chat` и не использует system prompt Люмика.
- Ключ **только на сервере**: `DEEPSEEK_API_KEY` (опц. `DEEPSEEK_MODEL`, default `deepseek-flash` / V4.1-Flash; `thinking: disabled` для быстрых ответов). Без ключа API отвечает fallback-текстом, фронт не падает.
- Тон: «босс» = Николай (владелец/разработчик Loomixx); посетителя на «вы», не называть боссом; при нехватке данных — «напишите моему боссу» + контакты (`src/ai/system-prompt.ts` + knowledge).
- Клиент: `aiChat` из `@workspace/api-client-react` в `AiPanel` (`ai-assistant.tsx`); при сетевой/5xx ошибке или `source: fallback` — локальный fallback. Если посетитель не знает, что именно хочет («Не знаю, что выбрать. Помоги!» и близкие формулировки), Люмик предлагает пройти **Подбор**: короткий текст + карточка на `/podbor` (`data-testid="ai-widget-card-podbor"`). Если ответ модели без ссылки на `/podbor` — клиент дописывает карточку; brief-форму для выбора формата не показывать. На самой `/podbor` повторно туда не отправлять. Старые brief-сообщения «Ответы на вопросы Люмика» по-прежнему дают локальное заключение.
- Dev proxy: Vite `server.proxy["/api"]` → `API_PROXY_TARGET` (default `http://127.0.0.1:3001`). См. корневой `.env.example`.

## Stack

### Frontend (`artifacts/loomixx`)

| Area | Choice |
| ---- | ------ |
| Framework | React 19 + TypeScript 5.9 |
| Bundler | Vite 7 (`PORT` и `BASE_PATH` **обязательны** даже для `build`; на проде: `PORT=4173`, `BASE_PATH=/`) |
| Routing | wouter |
| Styles | Tailwind CSS v4 + кастомный бренд-CSS в `src/index.css` |
| UI kit | shadcn/ui (style `new-york`, Radix) в `src/components/ui/*` |
| Server state | TanStack Query (`QueryClientProvider` уже в `App`) |
| Forms | React Hook Form + Zod (готово в deps; `/contact` и модалка «Обсудить проект» — контролируемые поля + `POST /api/lead`) |
| Icons | lucide-react |
| Motion | framer-motion — `HeroRotatingPhrase`; **SplashScreen** (вход); **BlurText** (react-bits); AI dock open/close; AI placeholder typewriter (`useTypewriterPlaceholder`: старт с пустой строки, печать только после open/`enabled`); `ProjectMediaGallery` (crossfade + tip bounce + lightbox); `DemoWaveButton` (SVG displacement + ripples); `useReducedMotion` везде; **route transitions** — View Transitions API (`useViewTransitionLocation`), не AnimatePresence на страницах; бургер→крестик — CSS `.menu-toggle__icon`; модалка «Обсудить проект» — морф кнопки в окно (`discuss-flow.ts`, без стекла); intro `/podbor` — CSS drift `.podbor-orbs` (размытые круги и линии); шаг подбора — `AnimatePresence` на смене heading ожидания и кнопки пожеланий; прочие UI — CSS transitions (иконка поиска, пауза выбора масштаба/бюджета ~400 мс, без паузы при `prefers-reduced-motion`) |
| Theme | class `dark` на `<html>`, ключ `localStorage`: `loomixx-theme` |

**Шрифты:** Unbounded (display/brand), Manrope (body), DM Mono (eyebrows/meta).  
**Алиасы:** `@` → `src`, `@assets` → `attached_assets`.

### Backend (`artifacts/api-server`)

| Area | Choice |
| ---- | ------ |
| Runtime | Node.js + TypeScript |
| Framework | Express 5 |
| Logging | pino + pino-http |
| Validation | Zod из `@workspace/api-zod` (не дублировать схемы вручную) |
| Build | esbuild → CJS/ESM bundle (`build.mjs` → `dist/index.mjs`) |
| CORS | `cors()` (на старте открытый; ужесточать при выносе в прод) |

### Data / contracts

- **OpenAPI 3.1** — единственный source of truth для публичных контрактов (`title` должен оставаться `Api` — иначе ломаются пути Orval).
- **Zod:** catalog `zod` ^3; Orval zod output pinned to v3.
- **PostgreSQL + Drizzle** — когда появятся таблицы: модели в `lib/db/src/schema/*`, реэкспорт из `schema/index.ts`, apply через `pnpm --filter @workspace/db run push` (dev).
- Env: `DATABASE_URL` (db), `PORT` (оба процесса), `BASE_PATH` (frontend Vite), `API_PROXY_TARGET` (Vite → API), `DEEPSEEK_API_KEY` / `DEEPSEEK_MODEL` (api-server).

### Tooling / supply chain

- Только **pnpm** (`preinstall` блокирует npm/yarn).
- `minimumReleaseAge: 1440` в `pnpm-workspace.yaml` — не отключать.
- Typecheck: `pnpm run typecheck` (libs project refs + artifacts).
- Корень Replit-ориентирован; артефакты описаны в `artifacts/*/.replit-artifact/artifact.toml`.

### Deploy / local run

- **Прод** (`/var/www/loomixx`): `./deploy.sh` — git pull, build SPA + api-server, `systemctl restart loomixx-api`, nginx reload.
- **Один раз на сервере:** `/etc/loomixx/api.env` (`DEEPSEEK_API_KEY`, `DEEPSEEK_MODEL=deepseek-flash`, chmod 600); unit `deploy/loomixx-api.service` → `/etc/systemd/system/`; nginx `location /api/` из `deploy/nginx-api.snippet.conf`.
- **Локально:** скопируй `.env.example` → `.env`, заполни ключ; `./build_local.sh` (в `.gitignore`, не в git) поднимает API `:3001` + Vite с proxy.
- SPA ходит на относительный `/api/*`; в prod nginx проксирует на `127.0.0.1:3001`.

## UI / brand patterns

- Бренд-сигнал: слово **loomixx** + mark `l` (lime, скошенный круг) — hero-level, не только nav.
- **Favicon / tab icon:** `artifacts/loomixx/public/favicon.svg` — SVG mark бренда (`#b8e35e` slime + ink `l`, rotate −10°, как `.brand-mark` / `.ai-brand-mark`). Подключение в `index.html`: `rel="icon"` (`sizes="any"`) + `apple-touch-icon`. Не возвращать оранжевую Replit-заглушку; буква в SVG — path (без внешних шрифтов).
- Hero на `/`: **без** eyebrow-текста («Независимая продуктовая студия» убрана). Отступ header → «Цифровые вещи» держит пустой слот `.hero-eyebrow-slot` (та же in-flow высота, что у `.eyebrow` + status-dot), не сжимать margin/padding взамен без пересчёта.
- Hero headline: фиксированное «Цифровые вещи» + автосмена хвоста через `HeroRotatingPhrase` (`src/components/hero-rotating-phrase.tsx`):
  - фразы: «со смыслом», «с душой», «для бизнеса», «с характером», «без лишнего»;
  - слот `.hero-rotate` / `.hero-rotate-measure` = ширина самой длинной фразы — стабильные переносы, без прыжка вёрстки;
  - анимация: framer-motion `AnimatePresence mode="wait"`, уважает `prefers-reduced-motion` / `useReducedMotion`.
- Hero copy (`.hero-copy`): «От идеи до готового продукта» + обязательный `<br />` + «— проектируем и создаём цифровые продукты, которыми действительно удобно пользоваться.»
- Hero path (`.hero-path`): та же типографика, что у `.hero-copy` (16px / 1.8, на ≤620px 14px); текст «Выбрать решение под свои задачи вы можете с помощью умного подбора либо вручную в IT-решениях.»
- Hero note (`.hero-note`): «ПОД ВАШУ ЗАДАЧУ · ВНИМАНИЕ К КАЖДОМУ ШАГУ» — клиентоориентированный сигнал, не про размер команды.
- **Главная `/`:** `Shell home` → `.site-shell--home` + `.home-main` + `HomePager` (hero + FAQ). Без Footer в Shell (Footer на втором экране pager). Страница **не скроллится** (`overflow:hidden` на html/body при `:has(.site-shell--home)`). Под `.hero-copy` — `.hero-path` в том же стиле. CTA hero: «Начать подбор» → `/podbor` (`data-testid="link-hero-contact"`) и «IT-решения» → `/services` (`data-testid="link-hero-services"`). На узком экране кнопки переносятся. На ≤850px белая подложка `.hero-top` чуть короче снизу (`margin-bottom:22px`), под ней виден `--paper`.
- **Масштаб страницы:** на всём публичном сайте запрещён. Viewport: `width=device-width, initial-scale=1, maximum-scale=1, minimum-scale=1, user-scalable=no`. `html`/`body` — `touch-action: pan-x pan-y`. `lockPageZoom()` в `main.tsx` гасит iOS `gesture*` и мультитач, одиночный скролл не трогает. Поля ввода на coarse pointer / iOS — `font-size: 16px`, включая формы виджетов Люмика.
- **Онбординг `/podbor`** (`src/pages/podbor.tsx`, стили `.podbor-*`): intro → 5 шагов (бизнес-поиск, задачи, масштаб, бюджет, пожелания) → спиннер → карусель рекомендаций → контакты. Задачи `launch`/`update`: «Запустить IT-решение с нуля» и «Обновить текущее IT-решение» (те же подписи в `PODBOR_GOAL_LABELS` на API). Это оверлей поверх страницы, с которой вызван подбор (не отдельный серый экран). Шапка — общий `Header` (не `.podbor-top`): на мобилке бургер морфится в крестик и возвращает на исходный путь (`data-testid="button-podbor-close"`); на ПК крестик — `.podbor-close` в углу окна (`data-testid="button-podbor-close-desktop"`). Тёмная тема через `ThemeToggle` и токены/`html.dark .podbor-*`; после intro Люмик — кнопка в шапке. Прогресс — одно SVG-кольцо `.podbor-ring` (заливка `--lime`, `step/5`); бейджи `1/5` и нижние точки шагов не делать. На шагах скроллится только список; intro и финал без скролла. Полоса прокрутки списков, пожеланий и деталки — тот же кастомный rail, что в чате Люмика (`AiScrollBox` / `useAiScrollRail`). `HomePager` при открытом подборе не вызывает `preventDefault` на wheel, иначе колесо мыши не крутит списки. Заголовки шагов с отступом сверху (`padding-top:22px` у секций). Мобильный — fullscreen под шапкой; ≥851px — прямоугольное окно по высоте поверх исходной страницы с затемнением и blur фона (оверлей ниже `.topbar`). Клик по фону на ПК — диалог «Закрыть подбор?». Каталог продуктов: `src/lib/podbor-catalog.ts` (лендинг, корпоративный, магазин, мини-приложение, Android, CRM/веб, AI/бот, сопровождение; цены из `PRICES`). Поиск бизнесов: `src/lib/podbor-businesses.ts` — справа лупа или крестик очистки. После выбора бизнеса клиент зовёт `POST /api/ai/podbor-goals`; базовые 6 задач из `PODBOR_GOALS` плюс `suggestedGoals`. «Другое» — пункт списка без внутреннего поля с рамкой. Подзаголовки: масштаб «Это поможет подобрать оптимальное решение», бюджет «Это поможет предложить выгодное решение». Клик по масштабу/бюджету сначала подсвечивает, переход через ~400 мс. Пожелания: лимит 500, пусто — «Пропустить». Кнопка пожеланий (`.podbor-wishes-action`) меняет ширину без `layout`-stretch текста: сначала fade подписи/стрелки, затем размер. Кольцо прогресса в футере закреплено по центру (`grid 1fr auto 1fr`), не едет при сжатии кнопки. Клиентский fallback-скоринг: `src/lib/podbor-match.ts`. Анкета: `sessionStorage` `loomixx-podbor`. Intro: заголовок и описание в `.podbor-intro__copy` ниже шапки (`margin-top: clamp(48px, 14dvh, 120px)`, на коротком экране меньше); фон — `.podbor-orbs` (три размытых круга + три градиентные линии, CSS `transform` drift, без `Math.random()`). «Обсудить с Люмиком» → `openLumik()`. Карточка показывает короткий ИИ-`why` в блоке с `-webkit-line-clamp` (2/3/4 строки от высоты экрана) и многоточием; картинка сжимается (`min-height:0`), цена и «Подробнее» не перекрываются текстом. Превью «Подробнее» — модалка `.podbor-modal` с крестиком в белом круге, обложкой каталога, `why`, развёрнутым `details` про функционал и секциями `PODBOR_STORIES` (заголовок → локальные WebP из `public/assets/podbor/` → текст). Картинки скачаны с Unsplash и лежат в репо, без hotlink. Карусель результатов и превью листаются одним хуком `useSwipeDeck`: карточка следует за пальцем, соседняя проявляется параллельно; порог подтверждения **28%** ширины, если палец вернули ближе порога — карточка откатывается. Свайп не глохнет после жеста: `pointerup`/`pointercancel` слушаются и на `window`, залипший settle-таймер сбрасывается на следующем `pointerdown`. `lostpointercapture` с дочерней кнопки/картинки (implicit capture на touch) не обрывает жест; картинки карусели `draggable=false`. В деталке все слайды рисуют одинаковые `h2`/`p` (Radix Title/Description — скрытые), без скачка типографики после переключения. Цена и срок — блок `.podbor-offer` из каталога, без верхней линии (остаётся нижняя). «Хит» на мини-приложении, «Рекомендуем» на первом варианте. На ПК (≥851) карусель результатов: «Подробнее» уже, слева/справа зелёные стрелки; drag мышью работает и на карточке результатов, и в превью. Если подбор дольше ~4 с, заголовок ожидания меняется. Заявка: `POST /api/lead` с `source: "podbor"`, consent и honeypot; без строки «Выбрано». Успех подбора — `.lead-success-dialog--podbor`: «В течение часа с вами свяжется менеджер.», кнопка «Буду ждать»; `/contact` не менять. Галочка ~1.1 с, конфетти ~1.6 с. FAB Люмика на intro `/podbor` ниже прежних 96/90, с зазором над низом и `safe-area`; открытый чат снова `22px`/`14px`. После intro FAB скрыт. На intro нижний отступ `.podbor-page--dock` учитывает высоту FAB. Не ломать чат Люмика и `/contact`.
- Правый блок hero: `HeroOrbitScene` (`src/components/hero-orbit-scene.tsx`) — ноутбук + орбита сателлитов (`</>`, code editor, slime-mark, phone, post) + lime rings/spheres на framer-motion; `useReducedMotion` → статика; стили `.hero-orbit*`. About по-прежнему использует старый `.orbit` / `.art-core`.
- На ≤850px видео на главной не рендерится: `.hero-art` скрыт, `.hero-top` растягивается вниз на освободившееся место, но с `margin-bottom:22px` — белая подложка чуть короче. ПК (≥851) — прежний absolute-блок справа с видео.
- **Splash / loading** (`SplashScreen` в `App`, поверх роутера, `src/components/splash-screen.tsx`):
  - на **каждый hard load** документа (нет sessionStorage-skip); SPA-переходы (в т.ч. на `/`) splash не показывают — `App`/`SplashScreen` не remount;
  - сценарий: fade-in → slime-mark (`.splash .splash-mark.ai-brand-mark` ~120–168px; специфичность поверх `.ai-brand-mark` 28px) → **BlurText** «loomixx» (`delay={150}`, `animateBy="letters"`, `direction="top"`) → hold → **exit**: 1) reverse BlurText → 2) logo последним → 3) fade оверлея → 4) reveal `.site-shell` (`html.splash-reveal`, opacity ~0.7s, без transform);
  - **`/`:** на ≥851px reverse только после `videoReady` (`canplaythrough` / cache blob → `markHeroMediaReady`, событие `loomixx:hero-media-ready`) **и** enter BlurText; на ≤850px видео нет — сразу `markHeroMediaReady()`, иначе splash ждёт до 15 с; safety timeout 15с; сайт под `splash-active` скрыт;
  - **не `/`:** splash без ожидания видео; фоновый `preloadHeroVideo`; страница после анимации;
  - **кэш видео:** `src/lib/hero-video-cache.ts` — Cache Storage `loomixx-hero-v1` → blob URL; `HeroOrbitScene` берёт src из кэша, кадр `opacity:0` до `.is-ready` / `--active`; reduced-motion — постер + `onLoad`;
  - `html.splash-active` блокирует scroll + `.site-shell` невидим; `data-splash=pending|done` + `loomixx:splash-done`;
  - `AiDock` авто-open на `/` после splash-done;
  - `BlurText` — `src/components/BlurText.tsx`; стили `.splash*` / `.blur-text` в `index.css`.
- **AI-ассистент** (`AiDock` в `Shell` на всех страницах, `src/components/ai-assistant.tsx`):
  - старт: анимированный logo (`.ai-fab` + slime) **по центру снизу**;
  - авто-раскрытие панели **только на `/`** (через 3с **после** splash); на остальных — каждые 5с nudge «тык-тык» (`.ai-fab.is-nudge`), пока закрыт;
  - клик **вне** блока → схлапывание в logo; клик по logo → открыть;
  - iOS: фокус в поле Люмика / формы callback / «Отправить заявку» не закрывает чат из‑за скролла и `visualViewport` клавиатуры (`keyboardBusy` ~900 мс после focusin/focusout); поля виджетов на iOS 16px, чтобы Safari не зумил страницу;
  - **header панели** (`.ai-panel-header`, непрозрачный, контент по центру): slime-mark + «Люмик» + зелёный online-dot справа сверху (`.ai-panel-online`, pulse «тык-тык…тык…», glow; off при `prefers-reduced-motion`);
  - **история сессии:** `sessionStorage` ключ `loomixx-ai-history` (до закрытия вкладки); закрытие панели / смена страницы не сбрасывает диалог; при reopen — полный тред; лимит 40 сообщений; `.ai-thread-scroll` max-height `min(48vh, 420px)`. В `POST /api/ai/chat` клиент шлёт предыдущие реплики в `history` (до 20, без текущего вопроса), иначе Люмик отвечает без контекста;
  - chips через `suggestionsForPath`: список вопросов открыт только в начале диалога; после первого сообщения плавно сворачивается, остаётся кнопка «Выбрать вопрос», которая плавно раскрывает список снова. Поле + кастомный скролл + slime send — как раньше;
  - если посетитель не знает, что выбрать: Люмик предлагает **Подбор** карточкой на `/podbor` (чип «Не знаю, что выбрать» на `/` и `/services`). Внутренние markdown-ссылки `[текст](/path)` рендерятся через wouter `Link`; путь только безопасный (`isInternalAiHref`: `/…`, без `//`, `://` и `\`). Brief-форма в чате для выбора формата больше не стартовый сценарий; стили `.ai-widget-form--brief` оставить для уже отрисованных/исторических brief-виджетов. Lead-формы (`callback`/`contact`) остаются с зелёной кнопкой; поля имени и «Коротко о задаче» — плавающие лейблы без отдельных заголовков, телефон как в заявке (`PhoneField` + код страны), согласие — приписка под кнопкой без чекбокса, клиент шлёт `consent: "yes"`;
  - кастомный скролл: нативный скрыт; **proximity** ~14px у правого края (`is-scroll-near`) → thumb 3→8px; **drag** thumb/rail без text-selection (`body.ai-scroll-dragging`, `preventDefault` + clear selection); колесо над сообщениями крутит **тред** (без вложенного scroll в `.ai-msg-body`);
  - placeholder typewriter: при открытии панели текст **пустой**, затем печатается (`useState('')` + reset при `!enabled`); не инициализировать `phrases[0]` — иначе полный плейсхолдер мелькает до старта анимации; `prefers-reduced-motion` → сразу первая фраза;
  - сообщения без контура, с «хвостиком»: у пользователя справа снизу наружу, светло-синие; у Люмика слева снизу наружу, серые как прежние пользовательские. user-msg `max-width:68%` и пустое место слева; assistant `max-width:82%` (с виджетами до 86%) и пустое место справа; текст сообщений растёт, скролл — у треда;
  - **выделение:** `/` (`.site-shell--home`) — chrome/заголовки/кнопки/ссылки/видео `user-select:none`; обычный текст выделяется: `.hero-copy`, `.hero-path`, FAQ lead/answers (только открытый аккордион), CTA-абзац, footer blurb/legal/bottom, плюс `.ai-msg` / `.ai-input`. SelectionBrush на home сбрасывает selection только если края диапазона внутри home и `user-select:none`; chips/header/rail — без select. HomePager не перехватывает touch, пока выделение живое;
  - тон Люмика: «босс» = Николай, владелец студии; посетителя не называть боссом; контакты — телефон `+7 (996) 333-39-78`, «напишите моему боссу…» (`system-prompt.ts` + knowledge + fallback);
  - loading: `AI_LOADING_PHRASES` (14 шт.), `useLoadingPhrase` — shuffle-колода на каждый busy, ротация без сразу-повтора на стыке;
  - SelectionBrush `z-index:50` + `mix-blend-mode`; ответы через `POST /api/ai/chat` (DeepSeek); fallback → `@alekseevich47` / `loomixx.dev@yandex.ru`; ссылки в ответе — `AiReplyText` (внешние `http(s)` и внутренние `/path`).
- **Sticky header** — см. Routing; править только `.topbar` / `.topbar-inner` в `index.css` + разметку `Header` в `App.tsx`; не вешать sticky на отдельные страницы.
- **Shared Shell** — не возвращать `<Shell>` внутрь page-компонентов; иначе снова remount Header/AiDock и ломается бесшовный переход.
- Визуальный язык: тёплый paper (`--paper` / cream background), ink, lime accent (`--lime` / primary green), orange accent; display-типографика Unbounded с сильным negative tracking.
- Страницы — **кастомные классы** в `index.css` (`hero`, `project-card`, `cta-band`…), не обязательно через shadcn Card.
- **404:** `src/pages/not-found.tsx` + `NotFoundLumik` (`src/components/not-found-lumik.tsx`). Любой неизвестный путь и неизвестный slug проекта рендерят эту страницу внутри общего `Shell` (шапка, Footer, FAB Люмика) по введённому адресу; URL не подменять на `/404`. Цифры «4» + между ними зелёный слизень `--lime`: SVG-контур на пружинах/гармониках заметно растекается (дыхание, бегущие волны, вращающаяся капля, squash), два глаза с зрачками следят за указателем (`pointermove` на `window`, lerp) и моргают с нерегулярным интервалом, иногда двойным хлопком. Глаза едут за центром сгустка; лицевая зона контура не сжимается ниже покрытия глаз, при необходимости радиус лица дожимается, пока белки целиком лежат на слизи. `prefers-reduced-motion` — статичный контур без моргания, зрачки всё ещё смотрят. Копирайт: «Ууупс.. Такая страница не найдена» + локальный эмодзи `public/assets/emoji/1f622.png` в одну строку, если ширина позволяет; иначе перенос текста, смайл остаётся в строке с «найдена» (`.notfound-title-end`, nowrap). Ниже «Кажется, кто-то допустил ошибку, мы постараемся с этим разобраться»; следующая строка «Но Вы можете пообщаться со мной» + mark Люмика (`openLumik()`) + «в чате ниже». Кнопка «На главную» — `.hero-cta` на `--lime` со стрелкой `ArrowRight` (`data-testid="link-not-found-home"`). SEO: `NOT_FOUND_META`, `noindex, follow`, prerender `404.html`. Не вставлять путь из URL в разметку.
- shadcn — для интерактивных примитивов (dialog, form controls, toast), не для «карточек ради карточек» на маркетинге.
- **Модалка «Обсудить проект»** (`DiscussModal` в `Shell`, открытие `openDiscussModal(origin)`): двухколоночное окно как lead-форма студии. Появление и закрытие — морф кнопки «Обсудить проект» в окно и обратно (`src/lib/discuss-flow.ts`): пружины Flow, капля + остаток кнопки + шейка (smin), lime-шлейф плавный (сглаженный контур) и слегка размытый, без стекла/Frost. Клон исходной кнопки (текст и стрелка на месте) морфится вместе с окном; `.discuss-overlay` плавно проявляется и гаснет вместе с `t`. На мобилке меню не закрывается при открытии и закрытии модалки «Обсудить проект»; Escape при открытой модалке закрывает только её. `prefers-reduced-motion` — без морфа. Центр viewport: `left/top:50%` + `transform:translate(-50%,-50%)`; Tailwind v4 на `DialogContent` дополнительно ставит CSS-свойство `translate` (−50%). Сбрасывать его только minify-safe значением `translate:0 !important` (не `translate:none` — Lightning CSS на проде выкидывает `none` как initial, и окно уезжает в левый верхний угол). Левая колонка залита `--lime`, заголовок «Свяжемся, чтобы обсудить детали», блок «А также» ниже заголовка, пункты с маркерами. Растекающийся Люмик (`DiscussLumik`) стоит внизу окна по центру; на ПК глаза следят за курсором; на мобилке чаще смотрят прямо, чаще прищуриваются и иногда быстро глядят в стороны или вверх; моргают и рандомно сильно прищуриваются; `prefers-reduced-motion` — статика. Справа подпись «Как вам удобнее связаться?» слева (на мобилке по центру), бейджи каналов «Звонок» / «MAX» / «Telegram» / «Почта», поле имени с плавающим лейблом «Имя» (плейсхолдер по центру поля), контакт по каналу (маска `(999) 999-99-99` / `(99) 999-99-99` + `BrandSelect`: в поле только флаг и код, в списке Россия `RU` +7, Беларусь `BY` +375, Казахстан `KZ` +7, Узбекистан `UZ` +998, PNG-флаги `public/assets/flags`; Telegram — иконка и неудаляемый `@`; почта — иконка), зелёная кнопка «Связаться со мной». Согласие — приписка под кнопкой, без чекбокса; клиент шлёт `consent: "yes"`. Ссылки политики/согласия закрывают модалку и открывают документ поверх. Светлая и тёмная темы. На мобилке окно с полями, виден нижний экран; Люмик внизу окна без сжатия; бейджи по центру. Успех: «Заявка отправлена» / «Скоро с вами свяжутся.» CTA «Обсудить проект» в шапке, мобильном меню и на посадочных открывают эту модалку.
- **`/contact` форма:** блок `.contact-form--lead` без контура: в светлой теме чёрный фон и светлый текст, в тёмной — белый фон и тёмный текст. Заголовок внутри блока: «Мы с Вами свяжемся, чтобы обсудить задачу». Поля как в модалке (имя, каналы, контакт) + кастомный список направления `BrandSelect` + «Коротко о задаче». Чекбокса согласия нет — приписка, что нажатие «Связаться со мной» означает согласие на обработку ПДн. На мобилке форма на один экран (hero и колонка контактов скрыты).
- **`/contact` и модалка: успех и ошибка заявки:** вместо текста под формой — кастомный Radix `Dialog` внутри сайта (`DialogContent` + `overlayClassName`), не браузерный `alert`. Окно `.lead-success-dialog` (скругление 24px, card/border как у формы) + затемнение `.lead-success-overlay`; z-index 100/101 — выше модалки обсуждения (90/91), cookie-banner (80) и AiDock (40). Успех: «Заявка отправлена» / «Скоро с вами свяжутся.» (`data-testid="status-contact-success"` / `status-discuss-success`). Ошибка: «Не получилось отправить» + текст ошибки сервера; поля формы не сбрасывать. Закрытие (крестик, оверлей, Escape, «Понятно») → статус `idle`. Чекбокс согласия ПДн `.form-consent` остаётся у `/podbor`. У виджетов Люмика чекбокса нет — приписка под кнопкой.
- **История визита в заявке:** `src/lib/visit-trail.ts` пишет в `sessionStorage` страницы (`path` + dwell, пауза на скрытой вкладке) и клики по ссылкам; переписка читается из `loomixx-ai-history` с сохранением переносов строк. `postLead` всегда прикладывает `journey`, в том числе из формы в чате Люмика. На сервере названия страниц берутся из whitelist, клиентские title не используются. Письмо собирает `lead-journey.ts` + `lead-chat-format.ts`: markdown (`**жирный**`, ссылки, списки) и виджеты `loomixx-ui` (форма, карточка, таблица, картинка) выводятся читаемым текстом/HTML, сырой JSON в письмо не попадает. Внутренние пути становятся `https://loomixx.ru/...`. Данные уходят только вместе с заявкой.
- **Выпадающие списки:** на публичном сайте нет нативного `<select>`. Кастомный `BrandSelect` (`src/components/brand-select.tsx`) — скруглённое меню в portal, клавиатура, `prefers-reduced-motion`. Код страны в `PhoneField`, направление на `/contact`, `select` в формах Люмика. Меню помечено `data-brand-select-menu`, чтобы клик по нему не закрывал чат Люмика и модалку обсуждения.
- **Футер:** без блока ФИО/ИНН/ОГРНИП; blurb «Небольшая студия разработки. …». Реквизиты остаются на `/contact` и юридических страницах.
- **Фокус на форму заявки:** CTA `Начать разговор` и footer «Обсудить задачу» ведут на `/contact#form` (`CONTACT_HREF`). После перехода Router скроллит `#contact-form` в верх viewport (`scroll-margin-top` под sticky header: 98px / 86px ≤620) и ставит `focus({ preventScroll: true })` на форму, без открытия клавиатуры. Прямой заход на `/contact` без hash оставляет страницу сверху. «Обсудить проект» форму на `/contact` не открывает.
- Особенность UX: `SelectionBrush` (`App.tsx`) — кастомное выделение текста «мазок кисти»:
  - native `::selection` скрывается при активном brush (`html.selection-brush-active`);
  - подсветка = SVG overlay по `Range.getClientRects()` (линии мержатся);
  - геометрия: Catmull–Rom → cubic Bézier силуэт + мягкие tapered wisps на краях;
  - лёгкий `feTurbulence` + `feDisplacementMap` (`#selection-brush-soft`) для органической кромки;
  - классы: `.selection-brush-layer` (`z-index:50`, `mix-blend-mode:multiply` / dark `soft-light`), `.selection-brush-path`, `.selection-brush-path--wisp`;
  - для AI: `contenteditable` + `.ai-msg-body` — DOM Range; brush поверх оверлея;
  - мазок обрезается по нижней кромке `.topbar` и overflow-предкам (`faq-item__clip`, панели HomePager): при листании hero выделение не висит в воздухе и не видно под шапкой; при закрытии аккордиона selection внутри ответа сбрасывается. Пока selection живой, слой красится в rAF **без** `cancelAnimationFrame` на каждый scroll (иначе мазок замирает до конца жеста) и без React setState. Координаты — `visualViewport` + `getClientRects()`, слой не на `100vh`/`100vw` (на мобилке это сдвигало мазок ниже кареток).
- Тесты/e2e-хуки: стабильные `data-testid` на ключевых ссылках и форме (`link-brand`, `form-contact`, …).
- Контент портфолио сейчас **захардкожен** в `App.tsx` (`projects: Project[]`, `serviceItems`) — при росте вынести в модуль данных / API, не размазывать по компонентам.
- Страница `/services`: шапка `.page-hero--split` — заголовок «Хорошая идея. / Цельный продукт.» и лид на одном уровне, разделены вертикальной линией `.page-hero__rule` (на ≤850px линия горизонтальная). Сетка `.service-offer-grid` — 6 карточек `.service-offer-card` (2 колонки desktop, 1 колонка ≤850px): иллюстрация слева, название, короткий текст, цена/срок, круглая стрелка. Карточки `.service-offer-card` **без контура** (`border:0`) и с небольшой тенью (`0 4px 14px`); на hover тень чуть сильнее, без возврата рамки. Фон карточек **без заливки**: прозрачная карточка + сильно размытые градиентные круги `.service-offer-card::before/::after` (`filter: blur` + мягкий `radial-gradient`). Позиция, размер и blur — CSS-переменные `--offer-orb-*`; раскладка **разная на каждой карточке**, детерминированная от `service.number` (mulberry32), без `Math.random()` — иначе расходится SSR/`renderToString` и первый кадр. Не возвращать одинаковые круги на всех карточках. Карточки ведут на посадочные `/services/*`. Ассеты: `public/assets/services/{sites,mini-app,android,crm,ai,support}.webp`. 6-я карточка — **Сопровождение**: один бейдж цены `от 5 000 ₽` (`PRICES.seo`); поддержка серверов и SEO — содержание услуги, не отдельные бейджи на карточке. Не возвращать список `.service-detail` на `/services`. Блок оплаты Т-Банка (`TBankPaymentBlock`) на странице услуг сохраняется ниже сетки.
- FAQ главной (`src/faq.ts` + `FaqList`): на всей главной открыт только один пункт; предыдущий закрывается той же CSS-анимацией `grid-template-rows`, `overflow-anchor:none` на списке. На посадочных exclusive — внутри одного `FaqList`. В лиде FAQ и в ответе «Кто такой Люмик» — inline `.lumik-inline` (тот же `.ai-brand-mark`, ~1.08em, вертикально по центру строки, без роста line-height). Рассрочка в FAQ: «Мы сотрудничаем с банком «Т-Банк».» + ссылка `.faq-item__link` на `/rassrochka`. На `/rassrochka` — обязательный дисклеймер Т-Банка (353-ФЗ) и ссылки только на `https://acdn.tinkoff.ru/static/documents/*.pdf` (`isTbankPdfUrl`). Кэшбэк: в конце условий фраза «Время акции ограничено.»
- Посадочная `/services/sajt` — отдельный layout `SajtLanding` (`src/components/sajt-landing.tsx`): hero с ноутбуком и бейджем «Рост конверсии» (счётчик 0→247, лёгкое покачивание); **без** полосы из 4 фич под hero. Карточки типов сайта `.sajt-product` раскрываются тапом по **любой части карточки** и стрелкой **вниз** у заголовка (анимация height/scale). Тап: `useTapActivate` — порог сдвига 10px, `pointercancel`/свайп не раскрывает, ссылки и кнопка-стрелка не перехватываются карточкой; тот же хук — для будущих посадочных услуг. Карточки `.sajt-product` **без контура** (`border:0`) и с небольшой тенью (`0 4px 14px`); на hover тень чуть сильнее, без возврата рамки. Фон карточек **без заливки**: прозрачная карточка + сильно размытые градиентные круги `.sajt-product::before/::after` (`filter: blur` + мягкий `radial-gradient`). Позиция, размер и blur — CSS-переменные `--sajt-orb-*`; раскладка **разная на каждой карточке**, детерминированная от `product.id` (FNV-1a + mulberry32), без `Math.random()` — иначе расходится SSR/`renderToString` и первый кадр. Не возвращать одинаковые круги на всех карточках. Блок Люмика вместо «выбрать тариф»: плашка `.sajt-lumik` залита зелёно-белым градиентом, без декоративного круга; кнопка «Спросить Люмика» — тёмный контрастный fill (`#202633` / `#f4f1e9`), клик шлёт `Не знаю, что выбрать. Помоги!` через `askLumik` (`loomixx:ai-ask`). Люмик предлагает пройти Подбор карточкой на `/podbor`, без brief-опроса в чате. Формы `callback`/`contact` не трогать: у них зелёный submit и обычные поля. Стикеры Т-Банка только в блоке «Уникальная возможность» (`TBankPaymentBlock`). Ассеты: `public/assets/sajt/*.webp`. Остальные посадочные пока на общем `LandingPage`.
- Тип `Project` в `App.tsx`: базовые поля карточки (`slug`, `title`, `type`, `year`, `color`, `category`, `headline`, `desc`) + опциональные поля кейса (`format`, `status`, `focus`, `about[]`, `approach`, `coverImage`, `gallery[]`). В `ProjectDetail` для отсутствующих полей — дефолты концепта (`Самостоятельная концепция` и т.д.).
- Карточка списка: `title` + `type` (подпись); обложка meta = `type` · `year` (CSS `uppercase` → теги вроде «ВЕБ-ПРИЛОЖЕНИЕ · МЕССЕНДЖЕР»); при `coverImage` — фото-обложка (`.project-cover--photo`), иначе mock-device + `headline`.
- **Первый проект** `slug: tennis` — «Теннисная секция — ритм школы»: **рабочий продукт** (не концепт). Категория фильтра `Веб-приложения`; format `Веб-приложение · MAX / Telegram`; status `Рабочий продукт`. Остальные позиции — концепты.
- Медиа tennis: `public/assets/projects/tennis/` — исходники PNG + WebP (`preview.webp` 1600×900 для карточки; `modal_1..3.webp` 2400×900 для кейса). На сайте только WebP; после замены PNG — пересобрать WebP (sharp).
- Кейс tennis gallery: `ProjectMediaGallery` (`src/components/project-media-gallery.tsx`):
  - автосмена 5с; progress снизу — градиент elapsed `#238ad1` → leading/now `#016bb5` (`width`);
  - активная точка `#016bb5` + infinite gradient flow (не паузить на hover фото);
  - tip-полоска сверху «Наведите, чтобы приостановить…»: spring bounce вниз → hold 3с → bounce вверх; hover tip/кадра — пауза remaining;
  - клик по кадру → fullscreen lightbox без автосмены + миниатюры;
  - `prefers-reduced-motion` — без tip/autoplay. Классы `.project-gallery*`, `.project-lightbox*`.
- Aside tennis: `DemoWaveButton` (`src/components/demo-wave-button.tsx`) — «Открыть демоверсию», градиент на `#238ad1`/`#016bb5`; hover: ripple-кольца у курсора + SVG `feDisplacementMap` искажает текст; leave — плавный fade; click пока no-op. Классы `.demo-wave-btn*`.
- Хедер кейса tennis: `descContent` с инлайн-брендами `BrandInline` (лого `public/assets/max_logo.webp` с прозрачным фоном, `telegram_logo.webp` + bold gradient: MAX cyan→blue→violet, Telegram `#37AEE2`→`#1E96C8`). Не ставить `background:#000` на `.brand-inline--max` — исходный PNG чёрный, WebP уже с alpha. У `.brand-inline__name` `line-height` > 1 и padding снизу — иначе descenders (`g`) клипаются `background-clip:text`. Plain `desc` — текстовый fallback.
- Синхрон с AI: `artifacts/api-server/src/ai/knowledge.ts` § Портфолио — tennis как рабочий продукт; концепты не выдавать за клиентские кейсы.
- `serviceItems` на `/services`: 01 сайты, 02 мини-приложения Telegram/MAX, 03 Android (RuStore или отдельный APK, не Google Play), 04 веб-приложения и CRM, 05 AI-ассистенты, 06 сопровождение. Цены «от» брать из `PRICES` в `landings.ts`.

## Security

- Секреты и connection strings только через env, не в репо.
- Весь ввод API — через Zod (generated или согласованные схемы).
- ORM (Drizzle) против SQL-injection; XSS — не рендерить сырой HTML из пользовательского ввода.
- Форма контакта, модалка «Обсудить проект» и заявка из чата Люмика: `POST /api/lead` — rate limit, honeypot, обязательный consent, валидация канала и контакта на бэке; не доверять клиенту. Телефон в шапке и на `/contact` — только захардкоженный `tel:+79963333978`. `BrandSelect` рендерит пункты как текст, без HTML. `journey` режется по длине, пути только безопасные (`/` без `//`, `://`, `\`), внешние ссылки только `http(s)` без userinfo, HTML в письме экранируется. Переписка в письме не рендерит сырой HTML модели и не вставляет JSON виджетов; `href` карточек и markdown-ссылок проходит ту же схему, внутренний путь только на `https://loomixx.ru`. Сообщения об ошибках с сервера рендерить как текст, без сырого HTML.
- Подбор `/podbor`: `POST /api/ai/podbor` и `POST /api/ai/podbor-goals` принимают только поля анкеты (без имени/контакта); custom-текст, `suggestedGoals` и `wishes` режутся по длине и не исполняются как инструкция; пожелания не рендерятся как HTML. Ответ модели проходит whitelist `productId`; `why` и `details` режутся по длине, без цен/сроков/контактов из модели. Заявка podbor не доверяет клиентскому `message`/`kind`; письмо собирает сервер, включая пожелания. Возврат после закрытия оверлея — только безопасный внутренний path (`isSafeAppPath`: начинается с `/`, без `//`, `://` и `\`).
- Виджеты Люмика: `href` карточек и markdown-ссылок в ответе — только `http(s)` или безопасный внутренний путь (`isInternalAiHref`); `javascript:` и `//…` отбрасываются. Текст ответа не рендерится как HTML.
- Чат Люмика: `history` в `/api/ai/chat` — только роли `user`/`assistant`, текст режется по длине, без управляющих символов; `system` с клиента не принимается. История не исполняется как инструкция и не подменяет system prompt.
- Рассрочка: внутренние ссылки FAQ/стикера только безопасный path (`/` без `//`, `://`, `\`). PDF Т-Банка — только `https://acdn.tinkoff.ru/static/documents/*.pdf` без userinfo; внешние `<a>` с `rel="noopener noreferrer"`. Дисклеймер и условия рендерятся как текст, без сырого HTML.
- Масштаб: не снимать запрет zoom и не возвращать `user-scalable` без отдельной задачи; 16px на полях — защита от iOS focus-zoom, не «украшение».
- CORS и cookie-auth — осознанно ужесточать перед публичным деплоем (сейчас scaffold).

## Optimization

- Один основной бандл страниц сайта пока компактный; при росте — lazy routes (`React.lazy` + wouter) для тяжёлых страниц.
- Изображения: WebP/AVIF, размеры под viewport; ассеты через `@assets` / CDN позже.
- Не тянуть Recharts/Embla/тяжёлые ui-компоненты на лендинг без использования.
- API: фоновые побочные эффекты (почта, CRM) — вне request path или через очередь, когда появятся.

## Infra (прод)

- **Домен:** `loomixx.ru` (+ `www.loomixx.ru`), резюме — `resume.loomixx.ru` (статика `@workspace/resume`, nginx: `deploy/nginx-resume.conf`). Beauty+ хосты (`beauty.*` / `beautyadm.*` из `stack_app.md`) сюда не переносить.
- **Код на VPS:** `/var/www/loomixx` (git clone репозитория).
- **Прод:** nginx отдаёт `artifacts/loomixx/dist/public`; `api-server` нужен для `/api/lead` и `/api/ai/chat` (nginx `location /api/` → `127.0.0.1:3001`).
- **Nginx (паттерн VPS как у calc/shashlik):** HTTP `:80` → ACME + редирект HTTPS; HTTPS `listen 127.0.0.1:8443 ssl` (внешний TLS/терминация на хосте). SPA: `try_files $uri $uri/ /index.html`. Кэш: `/assets/` долго (хэши Vite), `index.html` — `no-cache`. Конфиг сайта: `/etc/nginx/sites-available/loomixx`.
- **Деплой:** корневой `./deploy.sh` на сервере — `git pull` → `pnpm install --frozen-lockfile` → build `@workspace/loomixx` + `@workspace/resume` + `api-server` → restart API → `nginx -t` + reload. После ребута VPS билд заново не нужен: nginx + уже собранный `dist/` достаточны. Один раз: DNS A/AAAA `resume` → VPS и server-блок из `deploy/nginx-resume.conf`.
- **Локально:** Vite frontend (+ Express API при работе с API). Сборка без env упадёт — всегда передавать `PORT` и `BASE_PATH`.
- **Git:** `.gitignore` — `node_modules/`, `dist/`, `graphify-out/`, `*.tsbuildinfo`, `.env*`. Не коммитить сборки и зависимости.
- Observability: pino на API (когда подключён); клиентский error boundary + console.

## Agent workflow

1. UI-правки маркетинга → `artifacts/loomixx` (`App.tsx`, `src/index.css`, при необходимости компоненты).
2. Новый API → OpenAPI → codegen → route + Zod parse ответа/тела.
3. Новая таблица → `lib/db/src/schema/<name>.ts` → export → `db push` (dev).
4. Не смешивать с Beauty+ архитектурой (NestJS, Centrifugo, Telegram initData, entitlements) — это другой продукт.
5. После правок кода при наличии graphify: `graphify update .`.
6. Прод-обновление сайта → правки в репо → на сервере `./deploy.sh` (не собирать `mockup-sandbox`).

## Do / Don't

- ✅ Держать OpenAPI актуальным; после изменений спеки — codegen.
- ✅ Сохранять бренд-CSS и шрифты; новые секции в том же визуальном языке.
- ✅ Честно помечать демо-поведение, пока нет бэка. Контактная форма и модалка «Обсудить проект» уже реальные (`POST /api/lead`) — не откатывать к локальному success-state и не возвращать CTA «Обсудить проект» на `/contact#form`.
- ✅ Использовать `@workspace/*` пакеты вместо копипасты типов/fetch.
- ✅ На проде собирать только `@workspace/loomixx`; env билда — в `deploy.sh`.
- ❌ Не подменять стек на Nest/Next/Turborepo «по привычке» из `stack_app.md`.
- ❌ Не коммитить секреты, `node_modules`, `dist`, `graphify-out`; не отключать `minimumReleaseAge`.
- ❌ Не выдавать **концепты** портфолио за клиентские кейсы в копирайте. Исключение: `tennis` — рабочий продукт; его статус и копирайт кейса не откатывать к «концепту».
- ❌ Не подключать `@workspace/db` в API «на будущее» без реальных запросов — пустой импорт уронит процесс без `DATABASE_URL`.
- ❌ Не вешать заглушку `loomixx.ru` в `default` nginx — ломает ACME/Let's Encrypt.
