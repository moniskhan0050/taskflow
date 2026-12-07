export const STATUSES = [
  { id: 'todo', label: 'To do' },
  { id: 'doing', label: 'Doing' },
  { id: 'done', label: 'Done' },
];
export const STATUS_LABEL = Object.fromEntries(STATUSES.map((s) => [s.id, s.label]));
export const PRIORITIES = ['Low', 'Medium', 'High'];
export const PRIORITY_LEVEL = { Low: 1, Medium: 2, High: 3 };

// Muted dots that read on both themes. The chrome stays graphite; a colour only says "belongs to this project".
export const PROJECT_COLORS = {
  slate: '#8b8b93',
  blue: '#5b8fd6',
  green: '#4fa07a',
  violet: '#8e7bd4',
  rose: '#d16b84',
  teal: '#3f9fa5',
};

// Drag-and-drop payload type for a task id (board columns and calendar days accept only this).
export const TASK_DRAG_TYPE = 'application/x-taskflow-task';

export const isDone = (task) => task.status === 'done';

const pad = (n) => String(n).padStart(2, '0');
export const toDayKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

// Local calendar day as YYYY-MM-DD, offset by whole days.
export function localDay(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return toDayKey(d);
}

// 0 = Sunday. Follows the browser's locale: Sunday in India and the US, Monday in most of Europe.
export function firstWeekday() {
  try {
    const locale = new Intl.Locale(navigator.language);
    return ((locale.getWeekInfo?.() ?? locale.weekInfo)?.firstDay ?? 1) % 7;
  } catch {
    return 1;
  }
}

// Due dates are stored as UTC midnight of the picked day, so the first 10 characters are that calendar day.
export const dueDay = (task) => task.dueDate?.slice(0, 10) ?? null;

// Formats a YYYY-MM-DD key in UTC so the time zone can't shift it by a day.
export const formatDay = (day, options) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString(undefined, { timeZone: 'UTC', ...options });

export function describeDue(task) {
  const day = dueDay(task);
  if (!day) return null;
  const today = localDay();
  const label =
    day === today
      ? 'Today'
      : day === localDay(1)
        ? 'Tomorrow'
        : formatDay(day, { day: 'numeric', month: 'short', ...(day.slice(0, 4) !== today.slice(0, 4) && { year: 'numeric' }) });

  if (isDone(task)) return { day, label, tone: 'text-ink-3' };
  if (day < today) return { day, label: `Late · ${label}`, tone: 'text-negative' };
  if (day === today) return { day, label, tone: 'text-accent' };
  return { day, label, tone: 'text-ink-2' };
}

// The sidebar's smart lists. `match` gets a task plus the day keys for today and a week from today.
export const SMART_VIEWS = {
  all: { title: 'All tasks', match: () => true },
  today: { title: 'Today', match: (t, today) => dueDay(t) === today },
  upcoming: { title: 'Upcoming', match: (t, today, weekEnd) => dueDay(t) !== null && dueDay(t) > today && dueDay(t) <= weekEnd },
  overdue: { title: 'Overdue', match: (t, today) => !isDone(t) && dueDay(t) !== null && dueDay(t) < today },
};

// New tasks start inside the list you're looking at.
export function defaultsForPath(pathname) {
  const [, section, param] = pathname.split('/');
  if (section === 'today') return { dueDate: localDay() };
  if (section === 'projects' && param) return { project: param };
  if (section === 'tags' && param) return { tags: [decodeURIComponent(param)] };
  return {};
}

const newestFirst = (a, b) => b.createdAt.localeCompare(a.createdAt);
export const SORTS = {
  newest: { label: 'Newest', compare: newestFirst },
  due: { label: 'Due date', compare: (a, b) => (dueDay(a) ?? '9999').localeCompare(dueDay(b) ?? '9999') || newestFirst(a, b) },
  priority: { label: 'Priority', compare: (a, b) => PRIORITY_LEVEL[b.priority] - PRIORITY_LEVEL[a.priority] || newestFirst(a, b) },
};

const TAG_IN_TEXT = /(?:^|\s)#([\p{L}\p{N}_-]+)/gu;

// "Pay rent #home #bills" -> { title: 'Pay rent', tags: ['home', 'bills'] }
export function parseQuickAdd(text) {
  const tags = [...text.matchAll(TAG_IN_TEXT)].map((m) => m[1].toLowerCase());
  const title = text.replace(TAG_IN_TEXT, ' ').replace(/\s+/g, ' ').trim();
  return { title: title || text.trim(), tags };
}

export const initials = (name) =>
  name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase();
