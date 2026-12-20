export type SyncMode = 'events' | 'tasks' | 'both';

export interface MoodleItem {
  id: string;
  title: string;
  courseName: string;
  description: string;
  url: string;
  modulename: string;
  eventtype: string;
  start: number; // Unix seconds
  end: number;   // Unix seconds
}

export interface CachedEvent {
  moodleId: string;
  googleEventId: string;
  contentHash: string;
  item: MoodleItem;
  updatedAt: string;
}

export type EventCache = Record<string, CachedEvent>;

export interface UserSettings {
  syncMode: SyncMode;
  syncOnChange: boolean;
  fetchIntervalMinutes: number;
  backgroundAlarmMinutes: number;
  deleteCompleted: boolean;
}

export const DEFAULT_SETTINGS: UserSettings = {
  syncMode: 'both',
  syncOnChange: true,
  fetchIntervalMinutes: 15,
  backgroundAlarmMinutes: 30,
  deleteCompleted: true,
};

export interface SyncSummary {
  created: number;
  updated: number;
  deleted: number;
  unchanged: number;
}

export interface CachedTask {
  moodleId: string;
  googleTaskId: string;
  contentHash: string;
  status?: 'needsAction' | 'completed';
  item: MoodleItem;
  updatedAt: string;
}

export type TaskCache = Record<string, CachedTask>;

export interface GoogleTask {
  id?: string;
  title: string;
  notes?: string;
  due?: string; // RFC 3339 timestamp
  status?: 'needsAction' | 'completed';
}

export interface SyncStatus {
  connected: boolean;
  calendarId?: string;
  taskListId?: string;
  lastSyncAt: string | null;
  lastMoodleFetchAt: string | null;
  lastError: string | null;
  syncedCount: number;
  tasksCount?: number;
  lastSummary?: SyncSummary;
  tasksSummary?: SyncSummary;
}

export const DEFAULT_STATUS: SyncStatus = {
  connected: false,
  lastSyncAt: null,
  lastMoodleFetchAt: null,
  lastError: null,
  syncedCount: 0,
};

export interface GoogleCalendarEvent {
  id?: string;
  summary: string;
  description?: string;
  start: { dateTime: string };
  end: { dateTime: string };
  source?: { title: string; url: string };
  extendedProperties?: {
    private?: {
      moodleSource?: string;
      moodleId?: string;
      contentHash?: string;
    };
  };
}

export type RuntimeMessage =
  | { type: 'GET_STATE' }
  | { type: 'SIGN_IN' }
  | { type: 'SIGN_OUT' }
  | { type: 'TRIGGER_SYNC' }
  | { type: 'UPDATE_SETTINGS'; settings: Partial<UserSettings> }
  | { type: 'CLEAR_CACHE' }
  | { type: 'MOODLE_ITEMS'; items: MoodleItem[]; fetchedAt?: string }
  | { type: 'FETCH_MOODLE_ITEMS' };

export interface StateResponse {
  status: SyncStatus;
  settings: UserSettings;
  cacheSize: number;
  taskCacheSize: number;
}
