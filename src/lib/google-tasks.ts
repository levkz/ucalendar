import { fetchWithAuthRetry, GoogleApiError, isNotFoundError } from './google-calendar';
import { getTaskListId, setTaskListId } from './storage';
import type { GoogleTask } from '../types/sync';

const TASK_LIST_TITLE = 'Moodle Deadlines';
const TASKS_API_BASE = 'https://tasks.googleapis.com/tasks/v1';

let pendingTaskListPromise: Promise<string> | null = null;

interface TaskListResource {
  id: string;
  title: string;
}

interface TaskListsResponse {
  items?: TaskListResource[];
}

interface TasksListResponse {
  items?: GoogleTask[];
  nextPageToken?: string;
}

async function tasksFetch<T>(
  path: string,
  options: RequestInit = {},
  interactive = false
): Promise<T> {
  const response = await fetchWithAuthRetry(`${TASKS_API_BASE}${path}`, options, interactive);

  if (!response.ok) {
    const errorText = await response.text();
    throw new GoogleApiError(
      `Помилка Google Tasks API (${response.status}): ${errorText}`,
      response.status
    );
  }

  if (response.status === 204) {
    return null as T;
  }
  return (await response.json()) as T;
}

export async function ensureMoodleTaskList(): Promise<string> {
  if (pendingTaskListPromise) {
    return pendingTaskListPromise;
  }

  pendingTaskListPromise = (async () => {
    const cachedId = await getTaskListId();
    if (cachedId) {
      try {
        await tasksFetch<TaskListResource>(`/users/@me/lists/${encodeURIComponent(cachedId)}`);
        return cachedId;
      } catch (err) {
        if (!isNotFoundError(err)) {
          throw err;
        }
        // Task list was deleted; look up by title or recreate below.
      }
    }

    const lists = await tasksFetch<TaskListsResponse>('/users/@me/lists?maxResults=100');
    const existing = lists.items?.find((l) => l.title === TASK_LIST_TITLE);
    if (existing?.id) {
      await setTaskListId(existing.id);
      return existing.id;
    }

    const created = await tasksFetch<TaskListResource>(
      '/users/@me/lists',
      {
        method: 'POST',
        body: JSON.stringify({ title: TASK_LIST_TITLE }),
      },
      true
    );

    await setTaskListId(created.id);
    return created.id;
  })();

  try {
    return await pendingTaskListPromise;
  } finally {
    pendingTaskListPromise = null;
  }
}

export async function listTasks(taskListId: string): Promise<GoogleTask[]> {
  const tasks: GoogleTask[] = [];
  let pageToken = '';

  do {
    const params = new URLSearchParams({
      showCompleted: 'false',
      showHidden: 'false',
      maxResults: '100',
    });
    if (pageToken) {
      params.set('pageToken', pageToken);
    }

    const data = await tasksFetch<TasksListResponse>(
      `/lists/${encodeURIComponent(taskListId)}/tasks?${params.toString()}`
    );

    if (Array.isArray(data?.items)) {
      tasks.push(...data.items);
    }
    pageToken = data?.nextPageToken ?? '';
  } while (pageToken);

  return tasks;
}

export async function createTask(
  taskListId: string,
  taskBody: GoogleTask
): Promise<GoogleTask> {
  return tasksFetch<GoogleTask>(`/lists/${encodeURIComponent(taskListId)}/tasks`, {
    method: 'POST',
    body: JSON.stringify(taskBody),
  });
}

export async function updateTask(
  taskListId: string,
  taskId: string,
  taskBody: GoogleTask
): Promise<GoogleTask> {
  return tasksFetch<GoogleTask>(
    `/lists/${encodeURIComponent(taskListId)}/tasks/${encodeURIComponent(taskId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(taskBody),
    }
  );
}

export async function deleteTask(taskListId: string, taskId: string): Promise<void> {
  await tasksFetch<null>(
    `/lists/${encodeURIComponent(taskListId)}/tasks/${encodeURIComponent(taskId)}`,
    {
      method: 'DELETE',
    }
  );
}
