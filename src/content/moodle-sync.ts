import { ext } from '../lib/browser';
import {
  getLastMoodleFetchAt,
  getSettings,
  savePendingItems,
  setLastMoodleFetchAt,
} from '../lib/storage';
import type { MoodleItem, RuntimeMessage } from '../types/sync';

const PAGE_SIZE = 50;
const MAX_PAGES = 5;
const LOOKBACK_SECONDS = 14 * 24 * 60 * 60; // 14 days ago
const DEFAULT_DURATION_SECONDS = 60 * 60; // 1 hour ending at deadline

interface MoodleAjaxEvent {
  id: number;
  name?: string;
  description?: string;
  url?: string;
  modulename?: string;
  eventtype?: string;
  timestart?: number;
  timesort?: number;
  timeduration?: number;
  course?: {
    shortname?: string;
    fullname?: string;
  };
  action?: {
    url?: string;
    actionable?: boolean;
  };
}

interface MoodleAjaxResponseItem {
  error?: boolean;
  exception?: { message?: string };
  data?: {
    events?: MoodleAjaxEvent[];
    lastid?: number;
  };
}

function readSesskey(): string | null {
  const logoutLink = document.querySelector<HTMLAnchorElement>('a[href*="sesskey="]');
  if (logoutLink) {
    const url = new URL(logoutLink.href, window.location.origin);
    const key = url.searchParams.get('sesskey');
    if (key) return key;
  }

  const input = document.querySelector<HTMLInputElement>('input[name="sesskey"]');
  if (input?.value) return input.value;

  const scripts = document.querySelectorAll('script:not([src])');
  for (const script of scripts) {
    const match = script.textContent?.match(/"sesskey"\s*:\s*"([^"]+)"/);
    if (match?.[1]) return match[1];
  }

  return null;
}

function stripHtml(html: string): string {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return (doc.body.textContent ?? '').replace(/\s+\n/g, '\n').trim();
}

function mapMoodleEvent(event: MoodleAjaxEvent): MoodleItem | null {
  const deadline = Number(event.timesort ?? event.timestart);
  if (!Number.isFinite(deadline) || deadline <= 0) return null;

  const timeduration = Number(event.timeduration ?? 0);
  const timestart = Number(event.timestart ?? deadline);
  const start = timeduration > 0 ? timestart : deadline - DEFAULT_DURATION_SECONDS;
  const end = timeduration > 0 ? timestart + timeduration : deadline;

  return {
    id: String(event.id),
    title: event.name ?? 'Завдання Moodle',
    courseName: event.course?.shortname ?? event.course?.fullname ?? '',
    description: stripHtml(event.description ?? ''),
    url: event.action?.url ?? event.url ?? '',
    modulename: event.modulename ?? '',
    eventtype: event.eventtype ?? '',
    start,
    end,
  };
}

async function fetchActionEvents(sesskey: string): Promise<MoodleItem[]> {
  const endpoint =
    `${window.location.origin}/lib/ajax/service.php` +
    `?sesskey=${encodeURIComponent(sesskey)}` +
    `&info=core_calendar_get_action_events_by_timesort`;

  const timesortfrom = Math.floor(Date.now() / 1000) - LOOKBACK_SECONDS;
  const items: MoodleItem[] = [];
  let aftereventid: number | null = null;

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const args: Record<string, unknown> = {
      limitnum: PAGE_SIZE,
      timesortfrom,
      limittononsuspendedevents: true,
    };
    if (aftereventid !== null) {
      args.aftereventid = aftereventid;
    }

    const response = await fetch(endpoint, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([
        {
          index: 0,
          methodname: 'core_calendar_get_action_events_by_timesort',
          args,
        },
      ]),
    });

    if (!response.ok) {
      throw new Error(`Помилка Moodle AJAX (${response.status})`);
    }

    const payload = (await response.json()) as MoodleAjaxResponseItem[];
    const result = Array.isArray(payload) ? payload[0] : undefined;
    if (!result || result.error) {
      throw new Error(
        result?.exception?.message ?? 'Moodle повернув помилку під час отримання подій.'
      );
    }

    const events = result.data?.events ?? [];
    for (const event of events) {
      if (event.action && event.action.actionable === false) continue;
      const mapped = mapMoodleEvent(event);
      if (mapped) items.push(mapped);
    }

    if (events.length < PAGE_SIZE || !result.data?.lastid) {
      break;
    }
    aftereventid = result.data.lastid;
  }

  return items;
}

ext.runtime.onMessage.addListener((message: RuntimeMessage, _sender, sendResponse) => {
  if (message?.type !== 'FETCH_MOODLE_ITEMS') return undefined;

  (async () => {
    try {
      const sesskey = readSesskey();
      if (!sesskey) {
        sendResponse({
          ok: false,
          error: 'Не вдалося знайти ключ сесії Moodle. Переконайтеся, що ви увійшли в Moodle.',
        });
        return;
      }

      const items = await fetchActionEvents(sesskey);
      const fetchedAt = new Date().toISOString();
      await setLastMoodleFetchAt(fetchedAt);
      sendResponse({ ok: true, items, fetchedAt });
    } catch (err) {
      sendResponse({
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  })();

  return true;
});

async function init(): Promise<void> {
  const sesskey = readSesskey();
  if (!sesskey) return; // Likely on the login page.

  await ext.storage.local.set({ moodleOrigin: window.location.origin });

  const [settings, lastFetchIso] = await Promise.all([
    getSettings(),
    getLastMoodleFetchAt(),
  ]);

  const intervalMs = Math.max(1, settings.fetchIntervalMinutes) * 60 * 1000;
  const lastFetchMs = lastFetchIso ? Date.parse(lastFetchIso) : 0;

  if (Date.now() - lastFetchMs < intervalMs) {
    return;
  }

  const items = await fetchActionEvents(sesskey);
  const fetchedAt = new Date().toISOString();
  await setLastMoodleFetchAt(fetchedAt);

  if (settings.syncOnChange) {
    await ext.runtime.sendMessage({
      type: 'MOODLE_ITEMS',
      items,
      fetchedAt,
    } satisfies RuntimeMessage);
  } else {
    await savePendingItems(items);
  }
}

init().catch((err) => console.error('uCalendar content script error:', err));
