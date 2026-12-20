import { ext } from './browser';
import {
  DEFAULT_SETTINGS,
  DEFAULT_STATUS,
  type EventCache,
  type MoodleItem,
  type SyncStatus,
  type TaskCache,
  type UserSettings,
} from '../types/sync';

interface LocalStorageShape {
  syncStatus?: SyncStatus;
  userSettings?: UserSettings;
  eventCache?: EventCache;
  taskCache?: TaskCache;
  calendarId?: string;
  taskListId?: string;
  moodleOrigin?: string;
  lastMoodleFetchAt?: string;
  pendingItems?: MoodleItem[];
  signedOut?: boolean;
}

async function getLocal<K extends keyof LocalStorageShape>(
  keys: K | K[]
): Promise<Pick<LocalStorageShape, K>> {
  return (await ext.storage.local.get(keys)) as Pick<LocalStorageShape, K>;
}

export async function getSettings(): Promise<UserSettings> {
  const { userSettings } = await getLocal('userSettings');
  return { ...DEFAULT_SETTINGS, ...(userSettings ?? {}) };
}

export async function saveSettings(patch: Partial<UserSettings>): Promise<UserSettings> {
  const current = await getSettings();
  const next: UserSettings = { ...current, ...patch };
  await ext.storage.local.set({ userSettings: next });
  return next;
}

export async function getStoredStatus(): Promise<SyncStatus> {
  const { syncStatus } = await getLocal('syncStatus');
  return { ...DEFAULT_STATUS, ...(syncStatus ?? {}) };
}

export async function patchStatus(patch: Partial<SyncStatus>): Promise<SyncStatus> {
  const current = await getStoredStatus();
  const next: SyncStatus = { ...current, ...patch };
  await ext.storage.local.set({ syncStatus: next });
  return next;
}

export async function getEventCache(): Promise<EventCache> {
  const { eventCache } = await getLocal('eventCache');
  return eventCache ?? {};
}

export async function saveEventCache(cache: EventCache): Promise<void> {
  await ext.storage.local.set({ eventCache: cache });
}

export async function clearEventCache(): Promise<void> {
  await ext.storage.local.remove(['eventCache', 'taskCache', 'pendingItems']);
}

export async function getTaskCache(): Promise<TaskCache> {
  const { taskCache } = await getLocal('taskCache');
  return taskCache ?? {};
}

export async function saveTaskCache(cache: TaskCache): Promise<void> {
  await ext.storage.local.set({ taskCache: cache });
}

export async function getTaskListId(): Promise<string | undefined> {
  const { taskListId } = await getLocal('taskListId');
  return taskListId;
}

export async function setTaskListId(taskListId: string): Promise<void> {
  await ext.storage.local.set({ taskListId });
}

export async function removeTaskListId(): Promise<void> {
  await ext.storage.local.remove('taskListId');
}

export async function getCalendarId(): Promise<string | undefined> {
  const { calendarId } = await getLocal('calendarId');
  return calendarId;
}

export async function setCalendarId(calendarId: string): Promise<void> {
  await ext.storage.local.set({ calendarId });
}

export async function removeCalendarId(): Promise<void> {
  await ext.storage.local.remove('calendarId');
}

export async function getLastMoodleFetchAt(): Promise<string | null> {
  const { lastMoodleFetchAt } = await getLocal('lastMoodleFetchAt');
  return lastMoodleFetchAt ?? null;
}

export async function setLastMoodleFetchAt(isoTimestamp: string): Promise<void> {
  await ext.storage.local.set({ lastMoodleFetchAt: isoTimestamp });
}

export async function savePendingItems(items: MoodleItem[]): Promise<void> {
  await ext.storage.local.set({ pendingItems: items });
}

export async function getPendingItems(): Promise<MoodleItem[] | undefined> {
  const { pendingItems } = await getLocal('pendingItems');
  return pendingItems;
}

export async function clearPendingItems(): Promise<void> {
  await ext.storage.local.remove('pendingItems');
}

export async function getSignedOut(): Promise<boolean> {
  const { signedOut } = await getLocal('signedOut');
  return Boolean(signedOut);
}

export async function setSignedOut(signedOut: boolean): Promise<void> {
  await ext.storage.local.set({ signedOut });
}
