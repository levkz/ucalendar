# uCalendar Migration & Architecture Plan

## Overview

Migrate **uCalendar** from plain JavaScript MV3 files to a **TypeScript + Solid + Vite + CRXJS Vite Plugin** Chrome extension with:

- A `globalThis.browser` compatibility shim for future cross-browser support.
- A **local event cache** (`eventCache` in `storage.local`) so Moodle changes are diffed locally and only minimal `POST`/`PATCH`/`DELETE` calls are sent to Google Calendar.
- **User-configurable settings** stored in `storage.local` (sync mode, fetch-on-visit interval, background update frequency, sync-on-change, delete-completed).
- A reactive **Solid** popup UI for status, manual sync, and settings.

---

## Target Structure

```text
ucalendar/
├── docs/
│   └── PLAN.md                  # This document
├── manifest.json                # MV3 manifest (source entry points resolved by CRXJS)
├── package.json
├── tsconfig.json
├── vite.config.ts
└── src/
    ├── types/
    │   ├── global.d.ts          # globalThis.browser type augmentation
    │   └── sync.ts              # Shared domain, cache, settings, and message types
    ├── lib/
    │   ├── browser.ts           # globalThis.browser = chrome shim
    │   ├── storage.ts           # Typed storage.local helpers
    │   ├── diff.ts              # Local cache diff engine (create / update / delete / unchanged)
    │   └── google-calendar.ts   # Typed Google OAuth + Calendar API client
    ├── background/
    │   └── service-worker.ts    # Diff-based sync, alarms, tab orchestration, message router
    ├── content/
    │   └── moodle-sync.ts       # Moodle session fetch, visit-throttle check, change detection
    └── popup/
        ├── index.html           # Popup HTML entry
        ├── index.tsx            # Solid mount entry
        ├── App.tsx              # Status + Connect/Sync + Settings UI
        └── App.css              # Light/dark styles
```

---

## Key Architectural Decisions

### 1. Browser Polyfill
Every runtime entry point (`service-worker.ts`, `moodle-sync.ts`, `popup/index.tsx`) imports `src/lib/browser.ts` first:

```ts
if (!globalThis.browser) {
  globalThis.browser = chrome;
}
```

### 2. Local Event Cache & Minimal API Diffing
Instead of listing all Google Calendar events on every sync, uCalendar persists a local mirror in `storage.local`:

```ts
interface CachedEvent {
  moodleId: string;
  googleEventId: string;
  contentHash: string; // SHA-256 prefix of summary + description + startIso + endIso
  item: MoodleItem;
  updatedAt: string;
}

type EventCache = Record<string, CachedEvent>;
```

**Sync algorithm:**
1. If `eventCache` is empty (first run or cleared storage), seed it once by listing existing `moodleSource=ucalendar` events from Google Calendar so duplicates are never created.
2. Compute a deterministic `contentHash` for each incoming `MoodleItem`.
3. Run `diffAgainstCache(incoming, eventCache)`:
   - **create:** `moodleId` not in cache → `POST /events`
   - **update:** `moodleId` in cache with different `contentHash` → `PATCH /events/{id}`
   - **delete:** `moodleId` in cache but missing from incoming (when `deleteCompleted` is enabled) → `DELETE /events/{id}`
   - **unchanged:** identical `contentHash` → **no Google API call**
4. Persist the updated `eventCache` and `syncStatus` (`lastSummary`: `{ created, updated, deleted, unchanged }`).

### 3. User Settings Schema

```ts
type SyncMode = 'events' | 'tasks' | 'both';

interface UserSettings {
  syncMode: SyncMode;              // Default: 'both'
  syncOnChange: boolean;           // Default: true (sync immediately when Moodle diff has changes)
  fetchIntervalMinutes: number;    // Default: 15 (minimum interval between Moodle visits fetching)
  backgroundAlarmMinutes: number;  // Default: 30 (0 disables periodic chrome.alarms sync)
  deleteCompleted: boolean;        // Default: true (delete events removed from Moodle)
}
```

### 4. Visit-Triggered & Periodic Fetching
- **On Moodle visit (`moodle-sync.ts`):** reads `lastMoodleFetchAt` and `settings.fetchIntervalMinutes` (default `15` min). If enough time has elapsed (or never fetched), fetches `core_calendar_get_action_events_by_timesort` and updates `lastMoodleFetchAt`.
  - If `settings.syncOnChange` is `true`, sends `MOODLE_ITEMS` to the service worker immediately.
  - Otherwise, stores `pendingItems` so the user can review/push with **Sync Now** or wait for the next scheduled alarm.
- **Periodic alarm (`service-worker.ts`):** registers a `chrome.alarms` alarm named `ucalendar-sync` matching `settings.backgroundAlarmMinutes` (when `> 0`) and re-schedules whenever settings change.

### 5. Build Pipeline
- **Vite** + **`@crxjs/vite-plugin`** resolves `manifest.json` entries (service worker module, content script, popup HTML) and outputs a ready-to-load `dist/` folder.
- **`vite-plugin-solid`** compiles `.tsx` components with `jsxImportSource: "solid-js"`.
- Load `dist/` (not the repo root) in `chrome://extensions` → **Load unpacked**.

---

## Phased Rollout

1. **Phase 1 (this migration):** TypeScript, Solid, Vite + CRXJS, `globalThis.browser` shim, local `eventCache` + diff engine, settings UI, visit throttling (default 15 min), and `chrome.alarms` scheduling.
2. **Phase 2 (next):** Add Google Tasks OAuth scope (`https://www.googleapis.com/auth/tasks`) and `src/lib/google-tasks.ts` so `syncMode: 'tasks' | 'both'` also writes assignments to a `"Moodle Deadlines"` task list.
3. **Phase 3:** Fetch assignment open dates (`allowsubmissionsfromdate`) when Moodle's timeline endpoint omits `timeduration`, plus extension icons (16/48/128px) for publishing.
