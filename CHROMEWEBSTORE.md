# Chrome Web Store Listing — uCalendar

> Last Updated: 2026-12-20

This document is the single source of truth for publishing **uCalendar** as an **Unlisted** extension on the Chrome Web Store.

---

## Store Listing — English (EN)

**Extension Name** `[REQUIRED]`
<!-- Must match manifest.json "name". Max 75 characters. -->
uCalendar

**Short Description** `[REQUIRED]`
<!-- Max 132 characters. -->
Syncs unfinished Moodle assignments from learn.ucu.edu.ua to Google Calendar and Google Tasks automatically.

**Detailed Description** `[REQUIRED]`
<!-- Plain text only (Chrome Web Store strips Markdown). -->
uCalendar automatically syncs your unfinished Moodle assignments from learn.ucu.edu.ua into Google Calendar and Google Tasks using your active browser session — no Moodle API tokens or manual calendar exports required.

Key features:
Sync modes: Choose to sync Calendar Events, Google Tasks, or both.
Automatic updates: Checks for assignment changes while you browse Moodle and runs periodic background syncs at your chosen interval.
Smart syncing: Only creates, updates, or removes changed assignments so your calendar stays clean and accurate.
Completion handling: Optionally remove completed assignments from your calendar automatically.
Dedicated calendar & list: Organizes your coursework separately without cluttering your main calendar.

How to use:
1. Install uCalendar and sign in with your Google account in the extension popup.
2. Open learn.ucu.edu.ua while logged in to Moodle.
3. Click Sync Now or let uCalendar keep your deadlines updated automatically in the background.
4. Open Settings in the popup to customize sync mode, frequency, and completion behavior.

Privacy & permissions:
uCalendar reads assignment data only from learn.ucu.edu.ua using your existing signed-in session and sends it directly to your own Google Calendar and Google Tasks accounts. There is no external server, no analytics, and no tracking. Your settings and sync cache are stored locally in your browser.

Support:
If you run into issues or have suggestions, please reach out via the contact email or repository issues page listed below.

**Category** `[REQUIRED]`
Productivity

**Single Purpose** `[REQUIRED]`
Syncs unfinished Moodle assignments from learn.ucu.edu.ua into the user's Google Calendar and Google Tasks.

**Primary Language** `[REQUIRED]`
Ukrainian (with English localization)

---

## Store Listing — Українська (UK)

**Назва розширення** `[REQUIRED]`
<!-- Має збігатися з полем "name" у manifest.json. Макс. 75 символів. -->
uCalendar

**Короткий опис** `[REQUIRED]`
<!-- Макс. 132 символи. Збігається з "description" у manifest.json (84 символи). -->
Синхронізує невиконані завдання Moodle у Google Calendar від дати відкриття до дедлайну.

**Детальний опис** `[REQUIRED]`
<!-- Звичайний текст (Chrome Web Store не підтримує Markdown). -->
uCalendar автоматично синхронізує ваші невиконані завдання з Moodle (learn.ucu.edu.ua) у Google Calendar і Google Tasks, використовуючи вашу активну сесію в браузері — без токенів API Moodle і без ручного експорту календарів.

Основні можливості:
Режими синхронізації: синхронізація лише подій календаря, лише завдань Google Tasks або обох разом.
Автоматичне оновлення: відстежує зміни під час відвідування Moodle і виконує періодичну фонову синхронізацію з обраним інтервалом.
Розумна синхронізація: створює, оновлює або видаляє лише змінені завдання, не засмічуючи ваш календар.
Видалення виконаних: за бажанням автоматично прибирає завершені завдання з календаря.
Окремий календар і список завдань: усі навчальні дедлайни зберігаються окремо від вашого основного календаря.

Як почати користуватися:
1. Встановіть uCalendar та увійдіть у свій акаунт Google через вікно розширення.
2. Відкрийте learn.ucu.edu.ua, бувши авторизованими в Moodle.
3. Натисніть «Синхронізувати» або дозвольте розширенню автоматично підтримувати дедлайни в актуальному стані у фоні.
4. Відкрийте налаштування у вікні розширення, щоб вибрати режим і частоту синхронізації.

Конфіденційність і дозволи:
uCalendar читає дані про завдання лише з learn.ucu.edu.ua через вашу активну сесію браузера і передає їх напряму у ваш Google Calendar та Google Tasks. Розширення не використовує сторонні сервери, аналітику чи відстеження. Усі налаштування та кеш зберігаються локально у вашому браузері.

Підтримка:
Якщо виникнуть запитання або проблеми, звертайтеся на контактну електронну адресу або через сторінку Issues репозиторію.

**Категорія** `[REQUIRED]`
Productivity (Продуктивність)

**Єдине призначення (Single Purpose)** `[REQUIRED]`
Синхронізує невиконані завдання Moodle з learn.ucu.edu.ua у Google Calendar і Google Tasks користувача.

**Основна мова** `[REQUIRED]`
Ukrainian (Українська)

---

## Graphics & Assets

| Asset | Dimensions | Status | Filename |
|-------|-----------|--------|----------|
| Store Icon `[REQUIRED]` | 128×128 PNG | ✅ Ready | `public/icons/icon-128.png` |
| Screenshot 1 `[REQUIRED]` | 1280×800 or 640×400 | ⬜ Not created | |
| Screenshot 2 `[RECOMMENDED]` | 1280×800 or 640×400 | ⬜ Not created | |
| Small Promo Tile `[RECOMMENDED]` | 440×280 | ⬜ Not created | |
| Marquee Promo Tile | 1400×560 | ⬜ Optional | |

### Screenshot Notes
- **Screenshot 1 (EN/UK):** Extension popup showing signed-in status, sync summary (created/updated counts), and Google Calendar with synced Moodle assignments.
- **Screenshot 2 (EN/UK):** Extension Settings panel showing sync mode selector (Events / Tasks / Both) and interval options.

---

## Permissions Justification

| Permission | Type | Justification (EN — paste into CWS Dashboard) | Обґрунтування (UK) |
|------------|------|----------------------------------------------|--------------------|
| `identity` | permissions | Authenticates the user via Google OAuth 2.0 so the extension can read, create, update, and remove Moodle assignment events and tasks in the user's own Google Calendar and Google Tasks accounts. | Авторизує користувача через Google OAuth 2.0, щоб розширення могло створювати, оновлювати та видаляти події й завдання Moodle у Google Calendar і Google Tasks користувача. |
| `storage` | permissions | Stores user sync preferences and a local cache of synced assignment IDs and hashes in local browser storage to avoid duplicate entries and minimize Google API requests. | Зберігає налаштування синхронізації та локальний кеш ідентифікаторів і хешів завдань у локальному сховищі браузера для уникнення дублікатів і зменшення кількості запитів до API. |
| `alarms` | permissions | Schedules periodic background syncs at the interval configured by the user in settings. | Запускає періодичну фонову синхронізацію з інтервалом, який користувач обрав у налаштуваннях. |
| `https://learn.ucu.edu.ua/*` | host_permissions | Reads unfinished assignment titles, course names, descriptions, links, open dates, and deadlines from the user's active logged-in Moodle session on learn.ucu.edu.ua. | Читає назви, курси, описи, посилання, дати відкриття та дедлайни невиконаних завдань з активної авторизованої сесії Moodle на learn.ucu.edu.ua. |
| `https://www.googleapis.com/*` | host_permissions | Communicates directly with the Google Calendar API to manage the dedicated uCalendar calendar and sync assignment events. | Взаємодіє напряму з Google Calendar API для роботи з окремим календарем uCalendar і синхронізації подій. |
| `https://tasks.googleapis.com/*` | host_permissions | Communicates directly with the Google Tasks API to manage the dedicated uCalendar task list and sync assignment tasks. | Взаємодіє напряму з Google Tasks API для роботи з окремим списком завдань uCalendar і синхронізації завдань. |

---

## Privacy & Data Use

### Data Collection

**Does the extension collect user data?** Yes (processed locally in the browser and sent directly to the user's own Google account APIs; **no developer-operated backend or third-party analytics**).

| Data Type | Collected? | Transmitted Off-Device? | Purpose | Shared with Third Parties? |
|-----------|-----------|------------------------|---------|---------------------------|
| Personally identifiable info | No | No | — | No |
| Health info | No | No | — | No |
| Financial info | No | No | — | No |
| Authentication info | Yes (Google OAuth token via Chrome Identity) | Yes (to Google APIs only) | Authenticating requests to the user's own Google Calendar & Tasks | No (Google APIs only) |
| Personal communications | No | No | — | No |
| Location | No | No | — | No |
| Web history | No | No | — | No |
| User activity | No | No | — | No |
| Website content | Yes (Moodle assignment metadata from `learn.ucu.edu.ua`) | Yes (to user's own Google Calendar & Tasks) | Creating, updating, and removing assignment events/tasks | No (Google APIs only) |

### Data Use Certification
- [x] Data is NOT sold to third parties
- [x] Data is NOT used for purposes unrelated to the extension's core functionality
- [x] Data is NOT used for creditworthiness or lending purposes

---

## Privacy Policy

**Privacy Policy URL** `[REQUIRED]`
<!-- Host at a publicly accessible URL (e.g., GitHub Pages or a public GitHub file/gist). -->
https://levkz.github.io/ucalendar/privacy/

### Draft Privacy Policy (EN)

> **Privacy Policy for uCalendar**
>
> Last updated: 2026-12-20
>
> **What data uCalendar accesses:** uCalendar reads unfinished assignment details (title, course name, description, link, start/open date, and due date) from your active session on `learn.ucu.edu.ua`. It also uses a Google OAuth token (via `chrome.identity`) to access your Google Calendar and Google Tasks.
>
> **How data is stored:** Your sync preferences, local cache of synced assignment IDs/hashes, and last sync timestamps are stored locally in your browser via `chrome.storage.local`. uCalendar does not operate any external server or database.
>
> **How data is used:** Assignment details are sent directly from your browser to Google Calendar (`www.googleapis.com`) and Google Tasks (`tasks.googleapis.com`) solely to create, update, and remove your assignment deadlines in your own Google account.
>
> **Third-party services & sharing:** uCalendar uses Google APIs solely to sync with your account (subject to Google's Privacy Policy: https://policies.google.com/privacy). No data is sold, shared with third parties, or used for analytics or advertising.
>
> **Data retention & deletion:** Local data remains in your browser until you click **Reset Local Cache**, sign out, or uninstall the extension. Synced events and tasks remain in your Google account until removed by the extension or manually by you.
>
> **Changes:** This policy may be updated if the extension's data practices change. The latest version will always be available at this URL.
>
> **Contact:** `[INSERT YOUR EMAIL]`

### Чернетка політики конфіденційності (UK)

> **Політика конфіденційності uCalendar**
>
> Останнє оновлення: 2026-12-20
>
> **Які дані обробляє uCalendar:** uCalendar читає дані про невиконані завдання (назва, курс, опис, посилання, дата відкриття та дедлайн) з вашої активної сесії на `learn.ucu.edu.ua`. Для доступу до Google Calendar і Google Tasks використовується OAuth-токен Google (через `chrome.identity`).
>
> **Як зберігаються дані:** Ваші налаштування, локальний кеш ідентифікаторів і хешів синхронізованих завдань та час останньої синхронізації зберігаються локально у вашому браузері через `chrome.storage.local`. uCalendar не має власних зовнішніх серверів чи баз даних.
>
> **Як використовуються дані:** Дані про завдання передаються напряму з браузера до Google Calendar (`www.googleapis.com`) і Google Tasks (`tasks.googleapis.com`) виключно для створення, оновлення та видалення ваших дедлайнів у вашому акаунті Google.
>
> **Сторонні сервіси та передача даних:** uCalendar взаємодіє лише з Google API для синхронізації з вашим акаунтом (відповідно до політики конфіденційності Google: https://policies.google.com/privacy). Дані не продаються, не передаються третім особам і не використовуються для аналітики чи реклами.
>
> **Зберігання та видалення даних:** Локальні дані зберігаються в браузері до натискання **Reset Local Cache**, виходу з акаунта або видалення розширення. Синхронізовані події й завдання залишаються у вашому акаунті Google, доки їх не буде видалено розширенням або вручну.
>
> **Зміни:** Ця політика може оновлюватися у разі змін у роботі з даними. Актуальна версія завжди буде доступна за цим посиланням.
>
> **Контакти:** `[ВКАЖІТЬ ВАШ EMAIL]`

---

## Distribution

- **Visibility:** Unlisted (only users with the direct Chrome Web Store link can install it)
- **Regions:** All regions

---

## Developer Info

- **Publisher Name** `[REQUIRED]`: `[INSERT NAME]`
- **Contact Email** `[REQUIRED]`: `[INSERT EMAIL]`
- **Support URL / Email** `[RECOMMENDED]`: `[INSERT GITHUB ISSUES URL OR EMAIL]`
- **Homepage URL** `[RECOMMENDED]`: https://levkz.github.io/ucalendar/

---

## Packaging Command

```bash
bun run package
```

Builds the extension into `dist/` and outputs `ucalendar-v<version>.zip` containing only the contents of `dist/` (never `src/`, `node_modules/`, `.git/`, or `ucalendar.pem`).

---

## Version History

| Version | Date | Changes | Status |
|---------|------|---------|--------|
| 0.2.0 | 2026-12-20 | Initial Chrome Web Store listing draft (Unlisted) | Draft |

---

## Review Notes

### Known Issues / Limitations
- **OAuth Client ID:** After creating the draft item in the Chrome Web Store, copy the store-assigned Extension ID and update/create the corresponding Chrome Extension OAuth 2.0 Client ID in Google Cloud Console. The `"key"` field in `manifest.json` is replaced by the store's own key on publish.
- **OAuth Verification:** Requested scopes (`calendar.app.created`, `calendar.calendarlist.readonly`, `tasks`) are sensitive Google scopes. Keeping the OAuth consent screen in **Testing** limits sign-ins to listed test users (up to 100); moving to **Production** without verification shows an "unverified app" warning.
- **Domain Restriction:** Extension only operates on `learn.ucu.edu.ua` (requires an active logged-in Moodle session for review testing).

### Rejection History
<!-- | Date | Reason | Fix Applied | Resubmitted | -->
