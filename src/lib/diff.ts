import type {
  CachedEvent,
  CachedTask,
  EventCache,
  GoogleCalendarEvent,
  GoogleTask,
  MoodleItem,
  TaskCache,
} from '../types/sync';

export async function hashContent(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 32);
}

export async function buildEventPayload(item: MoodleItem): Promise<{
  payload: GoogleCalendarEvent;
  contentHash: string;
}> {
  const summary = item.courseName ? `[${item.courseName}] ${item.title}` : item.title;

  const descriptionParts: string[] = [];
  if (item.description) descriptionParts.push(item.description);
  if (item.url) descriptionParts.push(`Moodle: ${item.url}`);
  const description = descriptionParts.join('\n\n');

  const startIso = new Date(item.start * 1000).toISOString();
  const endIso = new Date(Math.max(item.end, item.start + 60) * 1000).toISOString();

  const contentHash = await hashContent(
    JSON.stringify({ summary, description, startIso, endIso })
  );

  const payload: GoogleCalendarEvent = {
    summary,
    description,
    start: { dateTime: startIso },
    end: { dateTime: endIso },
    ...(item.url ? { source: { title: item.title, url: item.url } } : {}),
    extendedProperties: {
      private: {
        moodleSource: 'ucalendar',
        moodleId: String(item.id),
        contentHash,
      },
    },
  };

  return { payload, contentHash };
}

export interface DiffEntry {
  item: MoodleItem;
  payload: GoogleCalendarEvent;
  contentHash: string;
}

export interface DiffUpdateEntry extends DiffEntry {
  existing: CachedEvent;
}

export interface CacheDiffResult {
  toCreate: DiffEntry[];
  toUpdate: DiffUpdateEntry[];
  toDelete: CachedEvent[];
  unchanged: CachedEvent[];
}

export async function diffAgainstCache(
  incoming: MoodleItem[],
  cache: EventCache,
  deleteCompleted: boolean
): Promise<CacheDiffResult> {
  const toCreate: DiffEntry[] = [];
  const toUpdate: DiffUpdateEntry[] = [];
  const unchanged: CachedEvent[] = [];
  const seenIds = new Set<string>();

  for (const item of incoming) {
    const moodleId = String(item.id);
    if (!moodleId || seenIds.has(moodleId)) continue;
    seenIds.add(moodleId);

    const { payload, contentHash } = await buildEventPayload(item);
    const existing = cache[moodleId];

    if (!existing) {
      toCreate.push({ item, payload, contentHash });
    } else if (existing.contentHash !== contentHash) {
      toUpdate.push({ item, payload, contentHash, existing });
    } else {
      unchanged.push(existing);
    }
  }

  const toDelete: CachedEvent[] = [];
  if (deleteCompleted) {
    for (const [moodleId, entry] of Object.entries(cache)) {
      if (!seenIds.has(moodleId)) {
        toDelete.push(entry);
      }
    }
  }

  return { toCreate, toUpdate, toDelete, unchanged };
}

const TASK_ID_MARKER_PREFIX = 'ucalendar-id: ';

export function extractMoodleIdFromNotes(notes?: string): string | null {
  if (!notes) return null;
  const match = notes.match(/^ucalendar-id:\s*(\S+)\s*$/m);
  return match?.[1] ?? null;
}

export async function buildTaskPayload(item: MoodleItem): Promise<{
  payload: GoogleTask;
  contentHash: string;
}> {
  const title = item.courseName ? `[${item.courseName}] ${item.title}` : item.title;

  const notesParts: string[] = [];
  if (item.description) notesParts.push(item.description);
  if (item.url) notesParts.push(`Moodle: ${item.url}`);
  notesParts.push(`${TASK_ID_MARKER_PREFIX}${item.id}`);
  const notes = notesParts.join('\n\n');

  const due = new Date(item.end * 1000).toISOString();

  const contentHash = await hashContent(JSON.stringify({ title, notes, due }));

  const payload: GoogleTask = {
    title,
    notes,
    due,
  };

  return { payload, contentHash };
}

export interface TaskDiffEntry {
  item: MoodleItem;
  payload: GoogleTask;
  contentHash: string;
}

export interface TaskDiffUpdateEntry extends TaskDiffEntry {
  existing: CachedTask;
}

export interface TaskCacheDiffResult {
  toCreate: TaskDiffEntry[];
  toUpdate: TaskDiffUpdateEntry[];
  toDelete: CachedTask[];
  unchanged: CachedTask[];
}

export async function diffTasksAgainstCache(
  incoming: MoodleItem[],
  cache: TaskCache,
  deleteCompleted: boolean
): Promise<TaskCacheDiffResult> {
  const toCreate: TaskDiffEntry[] = [];
  const toUpdate: TaskDiffUpdateEntry[] = [];
  const unchanged: CachedTask[] = [];
  const seenIds = new Set<string>();

  for (const item of incoming) {
    const moodleId = String(item.id);
    if (!moodleId || seenIds.has(moodleId)) continue;
    seenIds.add(moodleId);

    const { payload, contentHash } = await buildTaskPayload(item);
    const existing = cache[moodleId];

    if (!existing) {
      toCreate.push({ item, payload, contentHash });
    } else if (existing.status === 'completed') {
      unchanged.push(existing);
    } else if (existing.contentHash !== contentHash) {
      toUpdate.push({ item, payload, contentHash, existing });
    } else {
      unchanged.push(existing);
    }
  }

  const toDelete: CachedTask[] = [];
  if (deleteCompleted) {
    for (const [moodleId, entry] of Object.entries(cache)) {
      if (!seenIds.has(moodleId)) {
        toDelete.push(entry);
      }
    }
  }

  return { toCreate, toUpdate, toDelete, unchanged };
}
