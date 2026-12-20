import { createSignal, onCleanup, onMount, Show } from 'solid-js';
import iconUrl from '../assets/icon.svg';
import { ext } from '../lib/browser';
import {
  DEFAULT_SETTINGS,
  DEFAULT_STATUS,
  type RuntimeMessage,
  type StateResponse,
  type SyncMode,
  type SyncStatus,
  type SyncSummary,
  type UserSettings,
} from '../types/sync';

interface RpcResponse extends StateResponse {
  ok: boolean;
  error?: string;
}

async function sendMessage(message: RuntimeMessage): Promise<StateResponse> {
  const response = (await ext.runtime.sendMessage(message)) as RpcResponse | undefined;
  if (!response?.ok) {
    throw new Error(response?.error ?? 'Не вдалося виконати запит');
  }
  return response;
}

function formatTime(iso: string | null): string {
  if (!iso) return 'Ніколи';
  return new Date(iso).toLocaleString('uk-UA', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function pluralUk(n: number, one: string, few: string, many: string): string {
  const abs = Math.abs(n) % 100;
  const last = abs % 10;
  if (abs >= 11 && abs <= 19) return many;
  if (last === 1) return one;
  if (last >= 2 && last <= 4) return few;
  return many;
}

function formatCached(events: number, tasks: number): string {
  const eventsLabel = `${events} ${pluralUk(events, 'подія', 'події', 'подій')}`;
  const tasksLabel = `${tasks} ${pluralUk(tasks, 'завдання', 'завдання', 'завдань')}`;
  return `${eventsLabel} · ${tasksLabel}`;
}

function SummaryRow(props: { label: string; summary: SyncSummary }) {
  return (
    <div class="summary-row">
      <span class="summary-label">{props.label}</span>
      <div class="summary-chips">
        <span class="chip chip-created" title="Створено">
          +{props.summary.created}
        </span>
        <span class="chip chip-updated" title="Оновлено">
          ~{props.summary.updated}
        </span>
        <span class="chip chip-deleted" title="Видалено">
          -{props.summary.deleted}
        </span>
        <span class="chip chip-unchanged" title="Без змін">
          {props.summary.unchanged} без змін
        </span>
      </div>
    </div>
  );
}

function InfoTip(props: { text: string; label: string }) {
  const [open, setOpen] = createSignal(false);

  return (
    <span
      class="info-tip"
      classList={{ 'is-open': open() }}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        class="info-icon"
        aria-label={props.label}
        aria-expanded={open()}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setOpen(false);
        }}
      >
        i
      </button>
      <span role="tooltip" class="tooltip" aria-hidden={!open()}>
        {props.text}
      </span>
    </span>
  );
}

function SyncIcon(props: { spinning: boolean }) {
  return (
    <svg
      class="btn-icon"
      classList={{ 'is-spinning': props.spinning }}
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M16.5 10a6.5 6.5 0 0 1-11.2 4.5M3.5 10a6.5 6.5 0 0 1 11.2-4.5"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
      />
      <path
        d="M14.7 2.8v2.9h-2.9M5.3 17.2v-2.9h2.9"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  );
}

function ChevronIcon(props: { open: boolean }) {
  return (
    <svg
      class="chevron"
      classList={{ 'is-open': props.open }}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M4 6l4 4 4-4"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  );
}

export default function App() {
  const [status, setStatus] = createSignal<SyncStatus>(DEFAULT_STATUS);
  const [settings, setSettings] = createSignal<UserSettings>(DEFAULT_SETTINGS);
  const [cacheSize, setCacheSize] = createSignal(0);
  const [taskCacheSize, setTaskCacheSize] = createSignal(0);
  const [busy, setBusy] = createSignal<'auth' | 'sync' | 'cache' | null>(null);
  const [showSettings, setShowSettings] = createSignal(false);
  const [localError, setLocalError] = createSignal<string | null>(null);
  const [loaded, setLoaded] = createSignal(false);
  const [flash, setFlash] = createSignal<'sync' | 'cache' | null>(null);
  const [savingKey, setSavingKey] = createSignal(false);

  let flashTimer: ReturnType<typeof setTimeout> | undefined;
  let savingTimer: ReturnType<typeof setTimeout> | undefined;

  onCleanup(() => {
    if (flashTimer) clearTimeout(flashTimer);
    if (savingTimer) clearTimeout(savingTimer);
  });

  function triggerFlash(kind: 'sync' | 'cache') {
    if (flashTimer) clearTimeout(flashTimer);
    setFlash(kind);
    flashTimer = setTimeout(() => setFlash(null), 1800);
  }

  function applyState(state: StateResponse) {
    setStatus(state.status);
    setSettings(state.settings);
    setCacheSize(state.cacheSize);
    setTaskCacheSize(state.taskCacheSize ?? 0);
    setLocalError(null);
  }

  onMount(async () => {
    try {
      applyState(await sendMessage({ type: 'GET_STATE' }));
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoaded(true);
    }
  });

  async function handleAuth() {
    setBusy('auth');
    try {
      const type = status().connected ? 'SIGN_OUT' : 'SIGN_IN';
      applyState(await sendMessage({ type }));
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  }

  async function handleSync() {
    setBusy('sync');
    try {
      applyState(await sendMessage({ type: 'TRIGGER_SYNC' }));
      triggerFlash('sync');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  }

  async function updateSetting(patch: Partial<UserSettings>) {
    setSavingKey(true);
    try {
      applyState(await sendMessage({ type: 'UPDATE_SETTINGS', settings: patch }));
      if (savingTimer) clearTimeout(savingTimer);
      savingTimer = setTimeout(() => setSavingKey(false), 600);
    } catch (err) {
      setSavingKey(false);
      setLocalError(err instanceof Error ? err.message : String(err));
    }
  }

  async function handleClearCache() {
    setBusy('cache');
    try {
      applyState(await sendMessage({ type: 'CLEAR_CACHE' }));
      triggerFlash('cache');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  }

  const displayedError = () => localError() ?? status().lastError;

  const authButtonLabel = () => {
    if (busy() === 'auth') {
      return status().connected ? 'Відключення…' : 'Підключення…';
    }
    return status().connected ? 'Відключити' : 'Підключити Google';
  };

  return (
    <main class="popup" classList={{ 'is-loaded': loaded() }}>
      <header class="header reveal" style={{ '--delay': '0ms' }}>
        <div class="brand">
          <img src={iconUrl} alt="" class="brand-icon" width="32" height="32" />
          <div class="brand-text">
            <h1>uCalendar</h1>
            <span class="brand-sub">UCU Moodle → Google</span>
          </div>
        </div>
        <span class={`badge ${status().connected ? 'connected' : 'disconnected'}`}>
          <span class="status-dot" aria-hidden="true" />
          {status().connected ? 'Підключено' : 'Не підключено'}
        </span>
      </header>

      <section
        class="card meta reveal"
        classList={{ 'is-flashing': flash() === 'sync' }}
        style={{ '--delay': '50ms' }}
      >
        <div class="meta-row">
          <span class="meta-label">Остання синхронізація</span>
          <strong class="meta-value">{formatTime(status().lastSyncAt)}</strong>
        </div>
        <div class="meta-row">
          <span class="meta-label">Запит до Moodle</span>
          <strong class="meta-value">{formatTime(status().lastMoodleFetchAt)}</strong>
        </div>
        <div class="meta-row">
          <span class="meta-label">У локальному кеші</span>
          <strong class="meta-value">{formatCached(cacheSize(), taskCacheSize())}</strong>
        </div>

        <Show when={status().lastSummary || status().tasksSummary}>
          <div class="summaries">
            <Show when={status().lastSummary}>
              {(sum) => <SummaryRow label="Події" summary={sum()} />}
            </Show>
            <Show when={status().tasksSummary}>
              {(sum) => <SummaryRow label="Завдання" summary={sum()} />}
            </Show>
          </div>
        </Show>

        <Show when={displayedError()}>
          {(err) => (
            <p class="error" role="alert">
              {err()}
            </p>
          )}
        </Show>
      </section>

      <div class="actions reveal" style={{ '--delay': '100ms' }}>
        <button
          type="button"
          class="btn btn-outline"
          onClick={handleAuth}
          disabled={busy() !== null}
        >
          <Show when={busy() === 'auth'}>
            <span class="spinner" aria-hidden="true" />
          </Show>
          <span>{authButtonLabel()}</span>
        </button>
        <button
          type="button"
          class="btn btn-primary"
          classList={{ 'is-done': flash() === 'sync' }}
          onClick={handleSync}
          disabled={!status().connected || busy() !== null}
        >
          <SyncIcon spinning={busy() === 'sync'} />
          <span>
            {busy() === 'sync'
              ? 'Синхронізація…'
              : flash() === 'sync'
                ? 'Синхронізовано!'
                : 'Синхронізувати'}
          </span>
        </button>
      </div>

      <div class="settings-toggle-row reveal" style={{ '--delay': '140ms' }}>
        <button
          type="button"
          class="link-btn"
          aria-expanded={showSettings()}
          aria-controls="settings-panel"
          onClick={() => setShowSettings((prev) => !prev)}
        >
          <span>{showSettings() ? 'Сховати налаштування' : 'Налаштування'}</span>
          <ChevronIcon open={showSettings()} />
        </button>
        <Show when={savingKey()}>
          <span class="saved-indicator">Збережено</span>
        </Show>
      </div>

      <div
        id="settings-panel"
        class="drawer"
        classList={{ 'is-open': showSettings() }}
        aria-hidden={!showSettings()}
        {...(!showSettings() ? ({ inert: '' } as Record<string, string>) : {})}
      >
        <div class="drawer-inner">
          <section class="card settings">
            <div class="field">
              <div class="label-row">
                <label for="setting-sync-mode">Режим синхронізації</label>
                <InfoTip
                  label="Про режим синхронізації"
                  text="Оберіть, куди синхронізувати завдання Moodle: у події Google Calendar, у Google Tasks чи в обидва сервіси."
                />
              </div>
              <div class="select-wrap">
                <select
                  id="setting-sync-mode"
                  value={settings().syncMode}
                  onChange={(e) => updateSetting({ syncMode: e.currentTarget.value as SyncMode })}
                >
                  <option value="both">Події та завдання</option>
                  <option value="events">Лише події календаря</option>
                  <option value="tasks">Лише завдання (Tasks)</option>
                </select>
                <ChevronIcon open={false} />
              </div>
            </div>

            <div class="field">
              <div class="label-row">
                <label for="setting-fetch-interval">Оновлення при візиті в Moodle (хв)</label>
                <InfoTip
                  label="Про оновлення при візиті в Moodle"
                  text="Мінімальний інтервал між автоматичними запитами під час перегляду сторінок Moodle, щоб переходи між курсами не запускали запит щоразу."
                />
              </div>
              <input
                id="setting-fetch-interval"
                type="number"
                min="1"
                max="240"
                value={settings().fetchIntervalMinutes}
                onChange={(e) => {
                  const value = Math.max(1, Math.min(240, Number(e.currentTarget.value) || 15));
                  updateSetting({ fetchIntervalMinutes: value });
                }}
              />
            </div>

            <div class="field">
              <div class="label-row">
                <label for="setting-bg-alarm">Фонова синхронізація (хв, 0 — вимк.)</label>
                <InfoTip
                  label="Про фонову синхронізацію"
                  text="Періодичний таймер, який автоматично синхронізує завдання навіть без перегляду Moodle (потрібна відкрита авторизована вкладка або черга змін). Вкажіть 0, щоб вимкнути."
                />
              </div>
              <input
                id="setting-bg-alarm"
                type="number"
                min="0"
                max="720"
                value={settings().backgroundAlarmMinutes}
                onChange={(e) => {
                  const parsed = Number(e.currentTarget.value);
                  const value = Number.isFinite(parsed) ? Math.max(0, Math.min(720, parsed)) : 30;
                  updateSetting({ backgroundAlarmMinutes: value });
                }}
              />
            </div>

            <div class="divider" />

            <div class="switch-row">
              <label class="switch-label" for="setting-sync-on-change">
                <span class="switch">
                  <input
                    id="setting-sync-on-change"
                    type="checkbox"
                    checked={settings().syncOnChange}
                    onChange={(e) => updateSetting({ syncOnChange: e.currentTarget.checked })}
                  />
                  <span class="switch-track" aria-hidden="true">
                    <span class="switch-thumb" />
                  </span>
                </span>
                <span>Синхронізувати одразу при змінах</span>
              </label>
              <InfoTip
                label="Про миттєву синхронізацію"
                text="Коли увімкнено, візит у Moodle одразу надсилає зміни до Google. Коли вимкнено, дані чекають ручної або фонової синхронізації."
              />
            </div>

            <div class="switch-row">
              <label class="switch-label" for="setting-delete-completed">
                <span class="switch">
                  <input
                    id="setting-delete-completed"
                    type="checkbox"
                    checked={settings().deleteCompleted}
                    onChange={(e) => updateSetting({ deleteCompleted: e.currentTarget.checked })}
                  />
                  <span class="switch-track" aria-hidden="true">
                    <span class="switch-thumb" />
                  </span>
                </span>
                <span>Видаляти виконані завдання</span>
              </label>
              <InfoTip
                label="Про видалення виконаних завдань"
                text="Видаляє синхронізовані події календаря та завдання, коли вони більше не відображаються як невиконані в Moodle."
              />
            </div>

            <button
              type="button"
              class="btn btn-danger-ghost"
              classList={{ 'is-done': flash() === 'cache' }}
              onClick={handleClearCache}
              disabled={busy() !== null}
            >
              <Show when={busy() === 'cache'}>
                <span class="spinner" aria-hidden="true" />
              </Show>
              <span>
                {busy() === 'cache'
                  ? 'Очищення…'
                  : flash() === 'cache'
                    ? 'Кеш очищено'
                    : 'Скинути локальний кеш'}
              </span>
            </button>
          </section>
        </div>
      </div>
    </main>
  );
}
