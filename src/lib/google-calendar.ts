import { ext } from './browser';
import { getCalendarId, setCalendarId, setSignedOut } from './storage';
import type { GoogleCalendarEvent } from '../types/sync';

const CALENDAR_SUMMARY = 'Moodle Deadlines';
const CALENDAR_API_BASE = 'https://www.googleapis.com/calendar/v3';

export class GoogleApiError extends Error {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message);
    this.name = 'GoogleApiError';
  }
}

export function isNotFoundError(err: unknown): boolean {
  return err instanceof GoogleApiError && (err.status === 404 || err.status === 410);
}

let pendingCalendarPromise: Promise<string> | null = null;

export async function getAuthToken(interactive = false): Promise<string> {
  const result = await ext.identity.getAuthToken({ interactive });
  const token = result?.token;
  if (!token) {
    throw new Error('Не вдалося отримати токен авторизації Google OAuth.');
  }
  return token;
}

export async function fetchWithAuthRetry(
  url: string,
  options: RequestInit = {},
  interactive = false
): Promise<Response> {
  const send = (token: string) =>
    fetch(url, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        ...(options.headers ?? {}),
      },
    });

  const token = await getAuthToken(interactive);
  const response = await send(token);
  if (response.status !== 401) {
    return response;
  }

  // Cached Chrome OAuth token expired or was revoked — evict and retry once with a fresh token.
  await ext.identity.removeCachedAuthToken({ token });
  const refreshedToken = await getAuthToken(interactive);
  return send(refreshedToken);
}

export async function signOut(): Promise<void> {
  try {
    const result = await ext.identity.getAuthToken({ interactive: false });
    const token = result?.token;
    if (token) {
      await ext.identity.removeCachedAuthToken({ token });
    }
  } catch (err) {
    console.warn('Sign out warning:', err);
  }
  // Keep the Google OAuth grant active instead of calling /o/oauth2/revoke: revoking severs
  // calendar.app.created access to existing calendars and causes duplicates on reconnect.
  // Keep calendarId/taskListId so signing back into the same account reuses the existing calendar.
  await setSignedOut(true);
}

async function calendarFetch<T>(
  path: string,
  options: RequestInit = {},
  interactive = false
): Promise<T> {
  const response = await fetchWithAuthRetry(`${CALENDAR_API_BASE}${path}`, options, interactive);

  if (!response.ok) {
    const errorText = await response.text();
    throw new GoogleApiError(
      `Помилка Google Calendar API (${response.status}): ${errorText}`,
      response.status
    );
  }

  if (response.status === 204) {
    return null as T;
  }
  return (await response.json()) as T;
}

interface CalendarListEntry {
  id: string;
  summary?: string;
  deleted?: boolean;
  hidden?: boolean;
}

interface CalendarListResponse {
  items?: CalendarListEntry[];
  nextPageToken?: string;
}

async function hasEventsAccess(calendarId: string): Promise<boolean> {
  try {
    // calendar.calendarlist.readonly can see calendars created by other OAuth apps,
    // while calendar.app.created returns 404 when accessing their events.
    await calendarFetch<EventsListResponse>(
      `/calendars/${encodeURIComponent(calendarId)}/events?maxResults=1`
    );
    return true;
  } catch (err) {
    if (isNotFoundError(err)) {
      return false;
    }
    throw err;
  }
}

async function findExistingMoodleCalendar(): Promise<CalendarListEntry | undefined> {
  let pageToken = '';

  do {
    const params = new URLSearchParams({
      maxResults: '250',
      minAccessRole: 'owner',
    });
    if (pageToken) {
      params.set('pageToken', pageToken);
    }

    const data = await calendarFetch<CalendarListResponse>(
      `/users/me/calendarList?${params.toString()}`
    );

    for (const item of data.items ?? []) {
      if (!item.deleted && !item.hidden && item.summary === CALENDAR_SUMMARY && item.id) {
        if (await hasEventsAccess(item.id)) {
          return item;
        }
      }
    }

    pageToken = data.nextPageToken ?? '';
  } while (pageToken);

  return undefined;
}

export async function ensureMoodleCalendar(): Promise<string> {
  if (pendingCalendarPromise) {
    return pendingCalendarPromise;
  }

  pendingCalendarPromise = (async () => {
    const cachedId = await getCalendarId();
    if (cachedId) {
      try {
        const entry = await calendarFetch<CalendarListEntry>(
          `/users/me/calendarList/${encodeURIComponent(cachedId)}`
        );
        if (!entry.deleted && !entry.hidden && (await hasEventsAccess(cachedId))) {
          return cachedId;
        }
        // Calendar was deleted, hidden, or created by a different OAuth app; look up or recreate below.
      } catch (err) {
        if (!isNotFoundError(err)) {
          throw err;
        }
        // Calendar was deleted (404/410) or belongs to a different account; look up or recreate below.
      }
    }

    const existing = await findExistingMoodleCalendar();
    if (existing?.id) {
      await setCalendarId(existing.id);
      return existing.id;
    }

    const created = await calendarFetch<{ id: string }>(
      '/calendars',
      {
        method: 'POST',
        body: JSON.stringify({ summary: CALENDAR_SUMMARY }),
      },
      true
    );

    await setCalendarId(created.id);
    return created.id;
  })();

  try {
    return await pendingCalendarPromise;
  } finally {
    pendingCalendarPromise = null;
  }
}

interface EventsListResponse {
  items?: GoogleCalendarEvent[];
  nextPageToken?: string;
}

export async function listMoodleEvents(calendarId: string): Promise<GoogleCalendarEvent[]> {
  const events: GoogleCalendarEvent[] = [];
  let pageToken = '';

  do {
    const params = new URLSearchParams({
      privateExtendedProperty: 'moodleSource=ucalendar',
      singleEvents: 'false',
      maxResults: '250',
    });
    if (pageToken) {
      params.set('pageToken', pageToken);
    }

    const data = await calendarFetch<EventsListResponse>(
      `/calendars/${encodeURIComponent(calendarId)}/events?${params.toString()}`
    );

    if (Array.isArray(data?.items)) {
      events.push(...data.items);
    }
    pageToken = data?.nextPageToken ?? '';
  } while (pageToken);

  return events;
}

export async function createEvent(
  calendarId: string,
  eventBody: GoogleCalendarEvent
): Promise<GoogleCalendarEvent> {
  return calendarFetch<GoogleCalendarEvent>(
    `/calendars/${encodeURIComponent(calendarId)}/events`,
    {
      method: 'POST',
      body: JSON.stringify(eventBody),
    }
  );
}

export async function updateEvent(
  calendarId: string,
  eventId: string,
  eventBody: GoogleCalendarEvent
): Promise<GoogleCalendarEvent> {
  return calendarFetch<GoogleCalendarEvent>(
    `/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(eventBody),
    }
  );
}

export async function deleteEvent(calendarId: string, eventId: string): Promise<void> {
  await calendarFetch<null>(
    `/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`,
    {
      method: 'DELETE',
    }
  );
}
