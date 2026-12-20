# uCalendar

Chrome Extension (Manifest V3) built with **TypeScript**, **Solid**, **Vite**, and **CRXJS Vite Plugin**. Syncs unfinished Moodle assignments to Google Calendar using your active browser session — no Moodle API tokens or calendar exports required.

See [docs/PLAN.md](docs/PLAN.md) for the full architecture and migration plan.

## Project Structure

```text
ucalendar/
├── docs/
│   └── PLAN.md                  # Architecture & roadmap
├── manifest.json                # MV3 manifest (source entries for CRXJS)
├── package.json
├── tsconfig.json
├── vite.config.ts
└── src/
    ├── types/
    │   ├── global.d.ts          # globalThis.browser type augmentation
    │   └── sync.ts              # Shared types for items, cache, settings, RPC
    ├── lib/
    │   ├── browser.ts           # if (!globalThis.browser) globalThis.browser = chrome
    │   ├── storage.ts           # Typed storage.local helpers
    │   ├── diff.ts              # Local cache diff engine (minimal API writes)
    │   └── google-calendar.ts   # Google OAuth & Calendar API client
    ├── background/
    │   └── service-worker.ts    # Diff-based sync, alarms, tab orchestration
    ├── content/
    │   └── moodle-sync.ts       # Moodle session fetch + visit throttling
    └── popup/
        ├── index.html
        ├── index.tsx
        ├── App.tsx              # Solid UI (status, sync, settings)
        └── App.css
```

## Development & Build

```bash
bun install
bun run typecheck   # TypeScript check only
bun run build       # Typecheck + Vite/CRXJS build into dist/
bun run dev         # Vite dev server with HMR for CRXJS
```

## Load in Chrome

1. Run `bun run build`.
2. Open `chrome://extensions` and enable **Developer mode**.
3. Click **Load unpacked** and select **`/Users/lkuzan/dev/ucu/ucalendar/dist`** (the built `dist/` folder, not the repo root).
4. Make sure `oauth2.client_id` in `manifest.json` matches your Chrome Extension OAuth 2.0 Client ID for that Extension ID.

## Settings

Open the popup and click **Settings** to configure:
- **Sync mode:** Events & Tasks, Only Calendar Events, or Only Tasks (Phase 2).
- **Fetch on Moodle visit:** Minimum interval before re-fetching when visiting Moodle (default: `15` min).
- **Background sync frequency:** Periodic `chrome.alarms` sync interval in minutes (`0` disables; default: `30` min).
- **Sync immediately when changes are detected:** Push Moodle fetches right away vs wait for manual/alarm sync.
- **Remove completed assignments from calendar:** Delete events no longer returned by Moodle.
- **Reset Local Cache:** Clears the local event mirror and pending queue so the next sync re-seeds from Google Calendar.

## Permissions

uCalendar requests only the permissions defined in [manifest.json](manifest.json#L12-L29). Below is what each one is used for, with links to the code that uses it.

### Chrome Permissions

| Permission | Purpose | Where it is used |
| --- | --- | --- |
| `identity` | Obtains, refreshes, caches, and revokes Google OAuth 2.0 access tokens via `chrome.identity`. | [getAuthToken](src/lib/google-calendar.ts#L24-L31), [fetchWithAuthRetry](src/lib/google-calendar.ts#L33-L58) (evicts expired cached tokens on `401` and retries), [signOut](src/lib/google-calendar.ts#L60-L73), [isConnected](src/background/service-worker.ts#L67-L74), [SIGN_IN](src/background/service-worker.ts#L439-L444) |
| `storage` | Persists user settings, sync status, local event/task diff caches, Google calendar/task list IDs, last Moodle fetch timestamp, and pending items in `chrome.storage.local`. | [src/lib/storage.ts](src/lib/storage.ts#L24-L122), [moodleOrigin save](src/content/moodle-sync.ts#L188) |
| `alarms` | Schedules periodic background syncs based on the user's configured interval (`backgroundAlarmMinutes`). | [configureAlarm](src/background/service-worker.ts#L101-L109), [onInstalled / onStartup / onAlarm](src/background/service-worker.ts#L411-L429) |

### Host Permissions

| Host Pattern | Purpose | Where it is used |
| --- | --- | --- |
| `https://learn.ucu.edu.ua/*` | Injects the Moodle content script, queries open Moodle tabs (no separate `tabs` permission is needed because of this host permission), and fetches action events via Moodle's same-origin AJAX endpoint using your active session. | [manifest.json content_scripts](manifest.json#L42-L52), [fetchActionEvents](src/content/moodle-sync.ts#L92-L153), [triggerSyncFromMoodleTab](src/background/service-worker.ts#L378-L409) |
| `https://www.googleapis.com/*` | Calls the Google Calendar v3 REST API to find/create the `Moodle Deadlines` calendar and list, create, update, or delete synced events. | [CALENDAR_API_BASE / calendarFetch](src/lib/google-calendar.ts#L6), [findExistingMoodleCalendar](src/lib/google-calendar.ts#L108-L135), [ensureMoodleCalendar](src/lib/google-calendar.ts#L137-L185), [listMoodleEvents / CRUD](src/lib/google-calendar.ts#L192-L253) |
| `https://tasks.googleapis.com/*` | Calls the Google Tasks v1 REST API to find/create the `Moodle Deadlines` task list and list, create, update, or delete synced tasks. | [TASKS_API_BASE / tasksFetch](src/lib/google-tasks.ts#L6), [ensureMoodleTaskList](src/lib/google-tasks.ts#L45-L89), [listTasks / CRUD](src/lib/google-tasks.ts#L91-L149) |

### Google OAuth 2.0 Scopes

| Scope | Purpose | Where it is used |
| --- | --- | --- |
| `https://www.googleapis.com/auth/calendar.app.created` | Creates and manages only the secondary `Moodle Deadlines` calendar created by uCalendar and its events (it does not modify your other calendars). | [ensureMoodleCalendar](src/lib/google-calendar.ts#L167-L177), [listMoodleEvents](src/lib/google-calendar.ts#L192-L217), [createEvent / updateEvent / deleteEvent](src/lib/google-calendar.ts#L219-L253) |
| `https://www.googleapis.com/auth/calendar.calendarlist.readonly` | Lists the user's calendars in read-only mode to check whether a `Moodle Deadlines` calendar already exists (e.g., after reinstalling or resetting local storage) and verify the cached calendar ID is still present and visible. | [findExistingMoodleCalendar](src/lib/google-calendar.ts#L108-L135), [ensureMoodleCalendar](src/lib/google-calendar.ts#L143-L165) |
| `https://www.googleapis.com/auth/tasks` | Finds or creates the `Moodle Deadlines` Google Tasks list and lists, creates, updates, or deletes synced assignment tasks (while preserving tasks you mark as completed). | [ensureMoodleTaskList](src/lib/google-tasks.ts#L45-L89), [listTasks](src/lib/google-tasks.ts#L91-L116), [createTask / updateTask / deleteTask](src/lib/google-tasks.ts#L118-L149) |

> **Note:** When signing out, the extension only clears Chrome's cached OAuth token and marks the session disconnected locally in [signOut](src/lib/google-calendar.ts#L60-L74) rather than revoking the Google OAuth grant, so `calendar.app.created` retains access to the existing `Moodle Deadlines` calendar when you reconnect. Users can still revoke access anytime from their Google Account permissions.
