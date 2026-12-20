import { ext } from '../lib/browser';
import {
  diffAgainstCache,
  diffTasksAgainstCache,
  extractMoodleIdFromNotes,
  hashContent,
} from '../lib/diff';
import {
  createEvent,
  deleteEvent,
  ensureMoodleCalendar,
  getAuthToken,
  listMoodleEvents,
  signOut,
  updateEvent,
} from '../lib/google-calendar';
import {
  createTask,
  deleteTask,
  ensureMoodleTaskList,
  listTasks,
  updateTask,
} from '../lib/google-tasks';
import {
  clearEventCache,
  clearPendingItems,
  getCalendarId,
  getEventCache,
  getLastMoodleFetchAt,
  getPendingItems,
  getSettings,
  getSignedOut,
  getStoredStatus,
  getTaskCache,
  getTaskListId,
  patchStatus,
  saveEventCache,
  saveSettings,
  saveTaskCache,
  setLastMoodleFetchAt,
  setSignedOut,
} from '../lib/storage';
import type {
  CachedEvent,
  CachedTask,
  EventCache,
  MoodleItem,
  RuntimeMessage,
  StateResponse,
  SyncStatus,
  SyncSummary,
  TaskCache,
} from '../types/sync';

const MOODLE_URL_PATTERN = 'https://learn.ucu.edu.ua/*';
const SYNC_ALARM_NAME = 'ucalendar-sync';

let syncQueue: Promise<unknown> = Promise.resolve();

function runSerializedSync<T>(task: () => Promise<T>): Promise<T> {
  const next = syncQueue.then(task, task);
  syncQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

async function isConnected(): Promise<boolean> {
  if (await getSignedOut()) {
    return false;
  }
  try {
    await getAuthToken(false);
    return true;
  } catch {
    return false;
  }
}

async function getFullState(): Promise<StateResponse> {
  const [storedStatus, settings, cache, taskCache, lastMoodleFetchAt, connected] =
    await Promise.all([
      getStoredStatus(),
      getSettings(),
      getEventCache(),
      getTaskCache(),
      getLastMoodleFetchAt(),
      isConnected(),
    ]);

  const status: SyncStatus = {
    ...storedStatus,
    connected,
    lastMoodleFetchAt,
  };

  return {
    status,
    settings,
    cacheSize: Object.keys(cache).length,
    taskCacheSize: Object.keys(taskCache).length,
  };
}

async function configureAlarm(): Promise<void> {
  const settings = await getSettings();
  await ext.alarms.clear(SYNC_ALARM_NAME);
  if (settings.backgroundAlarmMinutes > 0) {
    await ext.alarms.create(SYNC_ALARM_NAME, {
      periodInMinutes: settings.backgroundAlarmMinutes,
    });
  }
}

async function bootstrapCacheFromCalendar(calendarId: string): Promise<EventCache> {
  const existingEvents = await listMoodleEvents(calendarId);
  const seeded: EventCache = {};

  for (const ev of existingEvents) {
    const moodleId = ev.extendedProperties?.private?.moodleId;
    const contentHash = ev.extendedProperties?.private?.contentHash ?? '';
    if (!moodleId || !ev.id) continue;

    seeded[moodleId] = {
      moodleId,
      googleEventId: ev.id,
      contentHash,
      item: {
        id: moodleId,
        title: ev.summary,
        courseName: '',
        description: ev.description ?? '',
        url: ev.source?.url ?? '',
        modulename: '',
        eventtype: '',
        start: Math.floor(Date.parse(ev.start.dateTime) / 1000),
        end: Math.floor(Date.parse(ev.end.dateTime) / 1000),
      },
      updatedAt: new Date().toISOString(),
    };
  }

  await saveEventCache(seeded);
  return seeded;
}

async function bootstrapTaskCacheFromTasks(taskListId: string): Promise<TaskCache> {
  const existingTasks = await listTasks(taskListId);
  const seeded: TaskCache = {};

  for (const task of existingTasks) {
    const moodleId = extractMoodleIdFromNotes(task.notes);
    if (!moodleId || !task.id) continue;

    // Never let an active duplicate overwrite an already-completed entry.
    if (seeded[moodleId]?.status === 'completed' && task.status !== 'completed') {
      continue;
    }

    const due = task.due ?? '';
    const contentHash = await hashContent(
      JSON.stringify({ title: task.title, notes: task.notes ?? '', due })
    );

    seeded[moodleId] = {
      moodleId,
      googleTaskId: task.id,
      contentHash,
      status: task.status ?? 'needsAction',
      item: {
        id: moodleId,
        title: task.title,
        courseName: '',
        description: task.notes ?? '',
        url: '',
        modulename: '',
        eventtype: '',
        start: due ? Math.floor(Date.parse(due) / 1000) : 0,
        end: due ? Math.floor(Date.parse(due) / 1000) : 0,
      },
      updatedAt: new Date().toISOString(),
    };
  }

  await saveTaskCache(seeded);
  return seeded;
}

async function syncEvents(
  items: MoodleItem[],
  deleteCompleted: boolean,
  nowIso: string
): Promise<{ calendarId: string; count: number; summary: SyncSummary }> {
  const previousCalendarId = await getCalendarId();
  const calendarId = await ensureMoodleCalendar();
  let cache = await getEventCache();

  // Re-seed cache if local cache is empty or if we switched to a newly created calendar.
  if (Object.keys(cache).length === 0 || calendarId !== previousCalendarId) {
    cache = await bootstrapCacheFromCalendar(calendarId);
  }

  const diff = await diffAgainstCache(items, cache, deleteCompleted);
  const nextCache: EventCache = { ...cache };
  let created = 0;
  let updated = 0;
  let deleted = 0;

  for (const entry of diff.toCreate) {
    const createdEvent = await createEvent(calendarId, entry.payload);
    if (createdEvent.id) {
      const record: CachedEvent = {
        moodleId: entry.item.id,
        googleEventId: createdEvent.id,
        contentHash: entry.contentHash,
        item: entry.item,
        updatedAt: nowIso,
      };
      nextCache[entry.item.id] = record;
      created += 1;
    }
  }

  for (const entry of diff.toUpdate) {
    await updateEvent(calendarId, entry.existing.googleEventId, entry.payload);
    nextCache[entry.item.id] = {
      moodleId: entry.item.id,
      googleEventId: entry.existing.googleEventId,
      contentHash: entry.contentHash,
      item: entry.item,
      updatedAt: nowIso,
    };
    updated += 1;
  }

  for (const entry of diff.toDelete) {
    try {
      await deleteEvent(calendarId, entry.googleEventId);
      deleted += 1;
    } catch (err) {
      // Ignore 404/410 if the user already deleted the event in Google Calendar.
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.includes('(404)') && !msg.includes('(410)')) {
        throw err;
      }
    }
    delete nextCache[entry.moodleId];
  }

  await saveEventCache(nextCache);
  return {
    calendarId,
    count: Object.keys(nextCache).length,
    summary: {
      created,
      updated,
      deleted,
      unchanged: diff.unchanged.length,
    },
  };
}

async function syncTasks(
  items: MoodleItem[],
  deleteCompleted: boolean,
  nowIso: string
): Promise<{ taskListId: string; count: number; summary: SyncSummary }> {
  const previousTaskListId = await getTaskListId();
  const taskListId = await ensureMoodleTaskList();
  let cache = await getTaskCache();

  if (Object.keys(cache).length === 0 || taskListId !== previousTaskListId) {
    cache = await bootstrapTaskCacheFromTasks(taskListId);
  }

  const diff = await diffTasksAgainstCache(items, cache, deleteCompleted);
  const nextCache: TaskCache = { ...cache };
  let created = 0;
  let updated = 0;
  let deleted = 0;

  for (const entry of diff.toCreate) {
    const createdTask = await createTask(taskListId, {
      ...entry.payload,
      status: 'needsAction',
    });
    if (createdTask.id) {
      const record: CachedTask = {
        moodleId: entry.item.id,
        googleTaskId: createdTask.id,
        contentHash: entry.contentHash,
        status: createdTask.status ?? 'needsAction',
        item: entry.item,
        updatedAt: nowIso,
      };
      nextCache[entry.item.id] = record;
      created += 1;
    }
  }

  for (const entry of diff.toUpdate) {
    const updatedTask = await updateTask(
      taskListId,
      entry.existing.googleTaskId,
      entry.payload
    );
    nextCache[entry.item.id] = {
      moodleId: entry.item.id,
      googleTaskId: entry.existing.googleTaskId,
      contentHash: entry.contentHash,
      status: updatedTask.status ?? entry.existing.status,
      item: entry.item,
      updatedAt: nowIso,
    };
    updated += 1;
  }

  for (const entry of diff.toDelete) {
    try {
      await deleteTask(taskListId, entry.googleTaskId);
      deleted += 1;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.includes('(404)') && !msg.includes('(410)')) {
        throw err;
      }
    }
    delete nextCache[entry.moodleId];
  }

  await saveTaskCache(nextCache);
  return {
    taskListId,
    count: Object.keys(nextCache).length,
    summary: {
      created,
      updated,
      deleted,
      unchanged: diff.unchanged.length,
    },
  };
}

async function syncItemsToCalendar(
  items: MoodleItem[],
  fetchedAt?: string
): Promise<SyncStatus> {
  return runSerializedSync(async () => {
    const settings = await getSettings();
    const nowIso = new Date().toISOString();

    if (fetchedAt) {
      await setLastMoodleFetchAt(fetchedAt);
    }

    const patch: Partial<SyncStatus> = {
      connected: true,
      lastSyncAt: nowIso,
      lastMoodleFetchAt: fetchedAt ?? (await getLastMoodleFetchAt()),
      lastError: null,
    };

    if (settings.syncMode === 'events' || settings.syncMode === 'both') {
      const result = await syncEvents(items, settings.deleteCompleted, nowIso);
      patch.calendarId = result.calendarId;
      patch.syncedCount = result.count;
      patch.lastSummary = result.summary;
    }

    if (settings.syncMode === 'tasks' || settings.syncMode === 'both') {
      const result = await syncTasks(items, settings.deleteCompleted, nowIso);
      patch.taskListId = result.taskListId;
      patch.tasksCount = result.count;
      patch.tasksSummary = result.summary;
    }

    await clearPendingItems();
    return patchStatus(patch);
  });
}

async function triggerSyncFromMoodleTab(): Promise<SyncStatus> {
  const tabs = await ext.tabs.query({ url: MOODLE_URL_PATTERN });
  if (!tabs.length) {
    const pending = await getPendingItems();
    if (pending && pending.length > 0) {
      return syncItemsToCalendar(pending);
    }
    throw new Error(
      'Відкрийте https://learn.ucu.edu.ua у вкладці та увійдіть в акаунт, потім повторіть синхронізацію.'
    );
  }

  const tab = tabs.find((t) => t.active) ?? tabs[0];
  if (tab.id === undefined) {
    throw new Error('Не вдалося визначити ідентифікатор вкладки Moodle.');
  }

  let response: { ok: boolean; items?: MoodleItem[]; fetchedAt?: string; error?: string };
  try {
    response = (await ext.tabs.sendMessage(tab.id, {
      type: 'FETCH_MOODLE_ITEMS',
    })) as { ok: boolean; items?: MoodleItem[]; fetchedAt?: string; error?: string };
  } catch {
    throw new Error('Оновіть вкладку Moodle та повторіть спробу синхронізації.');
  }

  if (!response?.ok) {
    throw new Error(response?.error ?? 'Не вдалося отримати завдання з Moodle.');
  }

  return syncItemsToCalendar(response.items ?? [], response.fetchedAt);
}

ext.runtime.onInstalled.addListener(async () => {
  await configureAlarm();
});

ext.runtime.onStartup.addListener(async () => {
  await configureAlarm();
});

ext.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== SYNC_ALARM_NAME) return;
  if (!(await isConnected())) return;

  try {
    await triggerSyncFromMoodleTab();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await patchStatus({ lastError: msg });
  }
});

ext.runtime.onMessage.addListener((message: RuntimeMessage, _sender, sendResponse) => {
  (async () => {
    try {
      switch (message.type) {
        case 'GET_STATE': {
          sendResponse({ ok: true, ...(await getFullState()) });
          return;
        }
        case 'SIGN_IN': {
          await getAuthToken(true);
          await setSignedOut(false);
          await patchStatus({ connected: true, lastError: null });
          sendResponse({ ok: true, ...(await getFullState()) });
          return;
        }
        case 'SIGN_OUT': {
          await signOut();
          await patchStatus({ connected: false });
          sendResponse({ ok: true, ...(await getFullState()) });
          return;
        }
        case 'UPDATE_SETTINGS': {
          await saveSettings(message.settings);
          await configureAlarm();
          sendResponse({ ok: true, ...(await getFullState()) });
          return;
        }
        case 'CLEAR_CACHE': {
          await clearEventCache();
          await patchStatus({
            syncedCount: 0,
            tasksCount: 0,
            lastSummary: undefined,
            tasksSummary: undefined,
          });
          sendResponse({ ok: true, ...(await getFullState()) });
          return;
        }
        case 'TRIGGER_SYNC': {
          await triggerSyncFromMoodleTab();
          sendResponse({ ok: true, ...(await getFullState()) });
          return;
        }
        case 'MOODLE_ITEMS': {
          if (!(await isConnected())) {
            sendResponse({ ok: false, error: 'Акаунт Google не підключено.' });
            return;
          }
          await syncItemsToCalendar(message.items, message.fetchedAt);
          sendResponse({ ok: true, ...(await getFullState()) });
          return;
        }
        default: {
          sendResponse({ ok: false, error: 'Невідомий тип повідомлення.' });
        }
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      await patchStatus({ lastError: errorMessage });
      sendResponse({ ok: false, error: errorMessage });
    }
  })();

  return true;
});
