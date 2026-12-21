export function fmtDate(d?: string | Date | null) {
  if (!d) return '—';
  return new Date(d).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function fmtTime(d?: string | Date | null) {
  if (!d) return '—';
  return new Date(d).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function timeAgo(d?: string | Date | null) {
  if (!d) return '—';
  const s = Math.round((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 5) return 'just now';
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export function fmtCountdown(ms: number) {
  if (ms <= 0) return '00:00';
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function fmtScore(n?: number | null) {
  if (n === null || n === undefined) return '—';
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0$/, '');
}

/** ISO -> value for <input type="datetime-local"> (local time). */
export function toLocalInput(iso?: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromLocalInput(v: string) {
  return v ? new Date(v).toISOString() : null;
}

export const LANGUAGE_LABELS: Record<string, string> = {
  python: 'Python 3',
  cpp: 'C++',
  c: 'C',
  java: 'Java',
  javascript: 'JavaScript',
};

export const EVENT_LABELS: Record<string, string> = {
  TAB_HIDDEN: 'Left the exam tab',
  WINDOW_BLUR: 'Switched to another window',
  FULLSCREEN_EXIT: 'Exited fullscreen',
  FULLSCREEN_ENTER: 'Entered fullscreen',
  MULTI_SCREEN: 'Second screen detected',
  SESSION_REENTRY: 'Opened exam in a new window',
  PASTE: 'Pasted text',
  PASTE_BLOCKED: 'Paste blocked',
  COPY_BLOCKED: 'Copy blocked',
  CONTEXT_MENU: 'Right-click blocked',
  SHORTCUT_BLOCKED: 'Shortcut blocked',
  DEVTOOLS_SUSPECTED: 'Developer tools suspected',
  SPLIT_SCREEN: 'Window resized (split screen?)',
  OFFLINE: 'Went offline',
  ONLINE: 'Back online',
  PRINT_SCREEN: 'Screenshot key pressed',
  TEACHER_ACTION: 'Teacher action',
};

export const VERDICT_LABELS: Record<string, string> = {
  ACCEPTED: 'Accepted',
  WRONG_ANSWER: 'Wrong answer',
  TIME_LIMIT: 'Time limit exceeded',
  RUNTIME_ERROR: 'Runtime error',
  COMPILE_ERROR: 'Compilation error',
};
