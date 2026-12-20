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
