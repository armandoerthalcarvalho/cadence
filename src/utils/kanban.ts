import type {
  BoardExportPayload,
  ColumnDefinition,
  ColumnId,
  DueDateStatus,
  FilterState,
  ImportSummary,
  Priority,
  Task,
  TaskDraft,
} from '../types/kanban';

export const COLUMNS: readonly ColumnDefinition[] = [
  {
    id: 'backlog',
    title: 'Backlog',
    shortcutKey: '1',
    emptyHint: 'Capture upcoming work before scheduling it.',
  },
  {
    id: 'today',
    title: 'Today',
    shortcutKey: '2',
    emptyHint: 'Pull tasks here to commit them for today.',
  },
  {
    id: 'in_progress',
    title: 'In Progress',
    shortcutKey: '3',
    emptyHint: 'Keep active focus items narrow and moving.',
  },
  {
    id: 'done',
    title: 'Done',
    shortcutKey: '4',
    emptyHint: 'Completed tasks land here for review.',
  },
] as const;

export const COLUMN_ORDER: readonly ColumnId[] = ['backlog', 'today', 'in_progress', 'done'];

export const PRIORITY_ORDER: readonly Priority[] = ['low', 'medium', 'high', 'urgent'];

export const PRIORITY_META: Record<
  Priority,
  { label: string; colorVar: string; rank: number }
> = {
  urgent: { label: 'Urgent', colorVar: 'var(--priority-urgent)', rank: 4 },
  high: { label: 'High', colorVar: 'var(--priority-high)', rank: 3 },
  medium: { label: 'Medium', colorVar: 'var(--priority-medium)', rank: 2 },
  low: { label: 'Low', colorVar: 'var(--priority-low)', rank: 1 },
};

export const STORAGE_KEY = 'cadence_kanban_tasks_v1';

export function formatLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysToDateKey(baseDate: Date, offsetDays: number): string {
  const next = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + offsetDays);
  return formatLocalDateKey(next);
}

export function parseDateKey(dateKey: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const parsed = new Date(year, month, day);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month ||
    parsed.getDate() !== day
  ) {
    return null;
  }
  return parsed;
}

export function formatLocalDateTimeKey(date: Date): string {
  const datePart = formatLocalDateKey(date);
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${datePart}T${hours}:${minutes}`;
}

export function addMinutesToDateTimeKey(baseDate: Date, offsetMinutes: number): string {
  const next = new Date(baseDate.getTime() + offsetMinutes * 60_000);
  return formatLocalDateTimeKey(next);
}

export function getTomorrowMorningDateTimeKey(baseDate: Date = new Date()): string {
  const next = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate() + 1,
    9,
    0,
    0,
    0
  );
  return formatLocalDateTimeKey(next);
}

export function parseReminderDateTime(value: string | null | undefined): Date | null {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  const localMatch = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(trimmed);
  if (localMatch) {
    const year = Number(localMatch[1]);
    const month = Number(localMatch[2]) - 1;
    const day = Number(localMatch[3]);
    const hour = Number(localMatch[4]);
    const minute = Number(localMatch[5]);
    const parsed = new Date(year, month, day, hour, minute, 0, 0);
    if (
      parsed.getFullYear() !== year ||
      parsed.getMonth() !== month ||
      parsed.getDate() !== day ||
      parsed.getHours() !== hour ||
      parsed.getMinutes() !== minute
    ) {
      return null;
    }
    return parsed;
  }
  const timestamp = Date.parse(trimmed);
  if (Number.isNaN(timestamp)) return null;
  return new Date(timestamp);
}

export function formatReminderLabel(
  reminderAt: string | null,
  reminderNotifiedAt: string | null,
  referenceDate: Date = new Date()
): string | null {
  if (!reminderAt) return null;
  const parsed = parseReminderDateTime(reminderAt);
  if (!parsed) return null;

  const hours24 = parsed.getHours();
  const minutes = String(parsed.getMinutes()).padStart(2, '0');
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 || 12;
  const timeText = `${hours12}:${minutes} ${period}`;

  const todayStart = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const parsedDayStart = new Date(
    parsed.getFullYear(),
    parsed.getMonth(),
    parsed.getDate()
  );
  const diffDays = Math.round((parsedDayStart.getTime() - todayStart.getTime()) / 86_400_000);

  let dayLabel: string;
  if (diffDays === 0) {
    dayLabel = 'Today';
  } else if (diffDays === 1) {
    dayLabel = 'Tomorrow';
  } else if (diffDays === -1) {
    dayLabel = 'Yesterday';
  } else {
    dayLabel = `${SHORT_MONTHS[parsed.getMonth()]} ${parsed.getDate()}`;
  }

  if (reminderNotifiedAt) {
    return `Reminded · ${dayLabel} ${timeText}`;
  }
  if (parsed.getTime() <= referenceDate.getTime()) {
    return `Reminder due · ${timeText}`;
  }
  return `${dayLabel} ${timeText}`;
}

export function getDueDateStatus(
  dueDate: string | null,
  columnId: ColumnId,
  referenceDate: Date = new Date()
): DueDateStatus {
  if (!dueDate) return 'none';
  if (columnId === 'done') return 'completed';
  const parsed = parseDateKey(dueDate);
  if (!parsed) return 'none';

  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const diffMs = parsed.getTime() - today.getTime();
  const diffDays = Math.round(diffMs / 86_400_000);

  if (diffDays < 0) return 'overdue';
  if (diffDays === 0) return 'today';
  if (diffDays === 1) return 'tomorrow';
  return 'upcoming';
}

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function formatDueDateLabel(
  dueDate: string | null,
  columnId: ColumnId,
  referenceDate: Date = new Date()
): string | null {
  if (!dueDate) return null;
  const parsed = parseDateKey(dueDate);
  if (!parsed) return null;

  const status = getDueDateStatus(dueDate, columnId, referenceDate);
  const monthDay = `${SHORT_MONTHS[parsed.getMonth()]} ${parsed.getDate()}`;
  const includeYear = parsed.getFullYear() !== referenceDate.getFullYear();
  const formattedDate = includeYear ? `${monthDay}, ${parsed.getFullYear()}` : monthDay;

  if (status === 'completed') return formattedDate;
  if (status === 'overdue') return `Overdue · ${formattedDate}`;
  if (status === 'today') return 'Due today';
  if (status === 'tomorrow') return 'Tomorrow';
  return formattedDate;
}

export function normalizeColumnOrders(tasks: Task[]): Task[] {
  const byColumn = new Map<ColumnId, Task[]>();
  for (const col of COLUMN_ORDER) {
    byColumn.set(col, []);
  }
  for (const task of tasks) {
    const list = byColumn.get(task.columnId);
    if (list) list.push(task);
  }

  const normalized: Task[] = [];
  for (const col of COLUMN_ORDER) {
    const list = byColumn.get(col) ?? [];
    list.sort((a, b) => a.order - b.order || a.createdAt.localeCompare(b.createdAt));
    list.forEach((task, idx) => {
      normalized.push({ ...task, order: idx });
    });
  }
  return normalized;
}

export function getTasksByColumn(tasks: Task[], columnId: ColumnId): Task[] {
  return tasks
    .filter((task) => task.columnId === columnId)
    .sort((a, b) => a.order - b.order || a.createdAt.localeCompare(b.createdAt));
}

export function filterTasks(
  tasks: Task[],
  filter: FilterState,
  referenceDate: Date = new Date()
): Task[] {
  const query = filter.query.trim().toLowerCase();

  return tasks.filter((task) => {
    if (filter.priority !== 'all' && task.priority !== filter.priority) {
      return false;
    }

    if (filter.due !== 'all') {
      const status = getDueDateStatus(task.dueDate, task.columnId, referenceDate);
      if (filter.due === 'overdue' && status !== 'overdue') return false;
      if (filter.due === 'today' && status !== 'today') return false;
      if (filter.due === 'upcoming' && status !== 'tomorrow' && status !== 'upcoming') {
        return false;
      }
      if (filter.due === 'none' && task.dueDate !== null) return false;
    }

    if (query.length > 0) {
      const priorityLabel = PRIORITY_META[task.priority].label.toLowerCase();
      const dueLabel = (formatDueDateLabel(task.dueDate, task.columnId, referenceDate) ?? '').toLowerCase();
      const haystack = `${task.title} ${task.description} ${priorityLabel} ${dueLabel}`.toLowerCase();
      if (!haystack.includes(query)) {
        return false;
      }
    }

    return true;
  });
}

export function validateTaskDraft(draft: Pick<TaskDraft, 'title'>): string | null {
  if (!draft.title.trim()) {
    return 'Enter a task title before saving.';
  }
  if (draft.title.trim().length > 140) {
    return 'Keep task titles under 140 characters.';
  }
  return null;
}

export function createTask(
  tasks: Task[],
  draft: TaskDraft,
  now: Date = new Date(),
  explicitId?: string
): { tasks: Task[]; created: Task } | { error: string } {
  const validationError = validateTaskDraft(draft);
  if (validationError) {
    return { error: validationError };
  }

  const colTasks = getTasksByColumn(tasks, draft.columnId);
  const timestamp = now.toISOString();
  const id =
    explicitId ??
    `task-${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

  const parsedReminder =
    draft.reminderAt && parseReminderDateTime(draft.reminderAt)
      ? draft.reminderAt.trim()
      : null;

  const created: Task = {
    id,
    title: draft.title.trim(),
    description: draft.description.trim(),
    columnId: draft.columnId,
    priority: draft.priority,
    dueDate: draft.dueDate && parseDateKey(draft.dueDate) ? draft.dueDate : null,
    reminderAt: parsedReminder,
    reminderNotifiedAt: null,
    order: colTasks.length,
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  return {
    tasks: normalizeColumnOrders([...tasks, created]),
    created,
  };
}

export function updateTask(
  tasks: Task[],
  taskId: string,
  patch: Partial<TaskDraft>,
  now: Date = new Date()
): { tasks: Task[]; updated: Task } | { error: string } {
  const existing = tasks.find((t) => t.id === taskId);
  if (!existing) {
    return { error: 'Task not found.' };
  }

  const nextTitle = patch.title !== undefined ? patch.title : existing.title;
  const validationError = validateTaskDraft({ title: nextTitle });
  if (validationError) {
    return { error: validationError };
  }

  const nextColumnId = patch.columnId ?? existing.columnId;
  const columnChanged = nextColumnId !== existing.columnId;
  const targetColCount = getTasksByColumn(tasks, nextColumnId).length;

  const nextReminderAt =
    patch.reminderAt !== undefined
      ? patch.reminderAt && parseReminderDateTime(patch.reminderAt)
        ? patch.reminderAt.trim()
        : null
      : existing.reminderAt;

  const reminderChanged = nextReminderAt !== existing.reminderAt;

  const updated: Task = {
    ...existing,
    title: nextTitle.trim(),
    description:
      patch.description !== undefined ? patch.description.trim() : existing.description,
    columnId: nextColumnId,
    priority: patch.priority ?? existing.priority,
    dueDate:
      patch.dueDate !== undefined
        ? patch.dueDate && parseDateKey(patch.dueDate)
          ? patch.dueDate
          : null
        : existing.dueDate,
    reminderAt: nextReminderAt,
    reminderNotifiedAt: reminderChanged ? null : existing.reminderNotifiedAt,
    order: columnChanged ? targetColCount : existing.order,
    updatedAt: now.toISOString(),
  };

  const nextTasks = tasks.map((t) => (t.id === taskId ? updated : t));
  return {
    tasks: normalizeColumnOrders(nextTasks),
    updated,
  };
}

export function moveTask(
  tasks: Task[],
  taskId: string,
  targetColumnId: ColumnId,
  targetIndex?: number,
  now: Date = new Date()
): Task[] {
  const moving = tasks.find((t) => t.id === taskId);
  if (!moving) return tasks;

  const withoutMoving = tasks.filter((t) => t.id !== taskId);
  const targetColTasks = getTasksByColumn(withoutMoving, targetColumnId);
  const otherTasks = withoutMoving.filter((t) => t.columnId !== targetColumnId);

  const clampedIndex =
    targetIndex === undefined
      ? targetColTasks.length
      : Math.max(0, Math.min(targetIndex, targetColTasks.length));

  const movedTask: Task = {
    ...moving,
    columnId: targetColumnId,
    updatedAt: now.toISOString(),
  };

  const reorderedTarget = [...targetColTasks];
  reorderedTarget.splice(clampedIndex, 0, movedTask);

  const stampedTarget = reorderedTarget.map((task, idx) => ({
    ...task,
    order: idx,
  }));

  return normalizeColumnOrders([...otherTasks, ...stampedTarget]);
}

export function moveTaskByDirection(
  tasks: Task[],
  taskId: string,
  direction: 'left' | 'right' | 'up' | 'down',
  now: Date = new Date()
): Task[] {
  const task = tasks.find((t) => t.id === taskId);
  if (!task) return tasks;

  if (direction === 'left' || direction === 'right') {
    const colIdx = COLUMN_ORDER.indexOf(task.columnId);
    const nextIdx = direction === 'left' ? colIdx - 1 : colIdx + 1;
    if (nextIdx < 0 || nextIdx >= COLUMN_ORDER.length) return tasks;
    return moveTask(tasks, taskId, COLUMN_ORDER[nextIdx], undefined, now);
  }

  const colTasks = getTasksByColumn(tasks, task.columnId);
  const currentIdx = colTasks.findIndex((t) => t.id === taskId);
  if (currentIdx === -1) return tasks;
  const nextIdx = direction === 'up' ? currentIdx - 1 : currentIdx + 1;
  if (nextIdx < 0 || nextIdx >= colTasks.length) return tasks;
  return moveTask(tasks, taskId, task.columnId, nextIdx, now);
}

export function cyclePriority(priority: Priority): Priority {
  const idx = PRIORITY_ORDER.indexOf(priority);
  return PRIORITY_ORDER[(idx + 1) % PRIORITY_ORDER.length];
}

export function toggleTaskDone(
  tasks: Task[],
  taskId: string,
  now: Date = new Date()
): Task[] {
  const task = tasks.find((t) => t.id === taskId);
  if (!task) return tasks;
  const targetColumn: ColumnId = task.columnId === 'done' ? 'today' : 'done';
  return moveTask(tasks, taskId, targetColumn, undefined, now);
}

export function getAdjacentTaskId(
  visibleTasks: Task[],
  currentTaskId: string | null,
  direction: 'up' | 'down' | 'left' | 'right'
): string | null {
  if (visibleTasks.length === 0) return null;

  const current = currentTaskId
    ? visibleTasks.find((t) => t.id === currentTaskId)
    : undefined;

  if (!current) {
    for (const col of COLUMN_ORDER) {
      const colTasks = getTasksByColumn(visibleTasks, col);
      if (colTasks.length > 0) return colTasks[0].id;
    }
    return null;
  }

  const currentColTasks = getTasksByColumn(visibleTasks, current.columnId);
  const currentIdx = currentColTasks.findIndex((t) => t.id === current.id);

  if (direction === 'up') {
    return currentColTasks[Math.max(0, currentIdx - 1)]?.id ?? current.id;
  }
  if (direction === 'down') {
    return currentColTasks[Math.min(currentColTasks.length - 1, currentIdx + 1)]?.id ?? current.id;
  }

  const colIdx = COLUMN_ORDER.indexOf(current.columnId);
  const step = direction === 'left' ? -1 : 1;
  for (let i = colIdx + step; i >= 0 && i < COLUMN_ORDER.length; i += step) {
    const nextColTasks = getTasksByColumn(visibleTasks, COLUMN_ORDER[i]);
    if (nextColTasks.length > 0) {
      const targetIdx = Math.min(currentIdx, nextColTasks.length - 1);
      return nextColTasks[targetIdx].id;
    }
  }

  return current.id;
}

export function getDueReminders(tasks: Task[], now: Date = new Date()): Task[] {
  const nowMs = now.getTime();
  return tasks.filter((task) => {
    if (task.columnId === 'done') return false;
    if (!task.reminderAt || task.reminderNotifiedAt) return false;
    const parsed = parseReminderDateTime(task.reminderAt);
    if (!parsed) return false;
    return parsed.getTime() <= nowMs;
  });
}

export function markTasksNotified(
  tasks: Task[],
  taskIds: string[],
  now: Date = new Date()
): Task[] {
  if (taskIds.length === 0) return tasks;
  const idSet = new Set(taskIds);
  const stamp = now.toISOString();
  return tasks.map((task) =>
    idSet.has(task.id) ? { ...task, reminderNotifiedAt: stamp } : task
  );
}

export function snoozeTaskReminder(
  tasks: Task[],
  taskId: string,
  offsetMinutes: number,
  now: Date = new Date()
): Task[] {
  const nextReminder = addMinutesToDateTimeKey(now, offsetMinutes);
  return tasks.map((task) =>
    task.id === taskId
      ? {
          ...task,
          reminderAt: nextReminder,
          reminderNotifiedAt: null,
          updatedAt: now.toISOString(),
        }
      : task
  );
}

export function createSeedTasks(referenceDate: Date = new Date()): Task[] {
  const iso = referenceDate.toISOString();
  const seeds: Array<
    Omit<Task, 'order' | 'createdAt' | 'updatedAt' | 'reminderAt' | 'reminderNotifiedAt'> & {
      reminderAt?: string | null;
    }
  > = [
    {
      id: 'seed-1',
      title: 'Audit billing webhook retry backoff',
      description: 'Verify exponential backoff caps at 15 minutes and logs dead-letter events cleanly.',
      columnId: 'backlog',
      priority: 'medium',
      dueDate: addDaysToDateKey(referenceDate, 5),
    },
    {
      id: 'seed-2',
      title: 'Draft onboarding checklist for new hires',
      description: 'Outline day-one repository access, local dev setup, and first code review milestones.',
      columnId: 'backlog',
      priority: 'low',
      dueDate: addDaysToDateKey(referenceDate, 9),
    },
    {
      id: 'seed-3',
      title: 'Evaluate Postgres connection pooling limits',
      description: 'Compare pgbouncer transaction pooling against current staging peak load.',
      columnId: 'backlog',
      priority: 'high',
      dueDate: addDaysToDateKey(referenceDate, 3),
    },
    {
      id: 'seed-4',
      title: 'Patch session expiry redirect on Safari',
      description: 'Users returning from idle tabs hit a blank screen instead of the sign-in form.',
      columnId: 'today',
      priority: 'urgent',
      dueDate: addDaysToDateKey(referenceDate, -1),
    },
    {
      id: 'seed-5',
      title: 'Finalize Q4 release notes for customer changelog',
      description: 'Summarize keyboard navigation upgrades, CSV export fixes, and webhook latency improvements.',
      columnId: 'today',
      priority: 'high',
      dueDate: addDaysToDateKey(referenceDate, 0),
      reminderAt: addMinutesToDateTimeKey(referenceDate, 120),
    },
    {
      id: 'seed-6',
      title: 'Review design tokens for mobile compact tables',
      description: 'Confirm row height, truncation behavior, and contrast ratios on 390px viewports.',
      columnId: 'today',
      priority: 'medium',
      dueDate: addDaysToDateKey(referenceDate, 1),
    },
    {
      id: 'seed-7',
      title: 'Build keyboard shortcut navigation for task board',
      description: 'Support arrow traversal, Shift+Arrow column moves, and instant search focus with slash.',
      columnId: 'in_progress',
      priority: 'urgent',
      dueDate: addDaysToDateKey(referenceDate, 0),
    },
    {
      id: 'seed-8',
      title: 'Migrate invoice PDF export to streaming worker',
      description: 'Eliminate memory spikes on accounts exporting over 200 line items.',
      columnId: 'in_progress',
      priority: 'high',
      dueDate: addDaysToDateKey(referenceDate, 2),
    },
    {
      id: 'seed-9',
      title: 'Trim unused icon imports from dashboard bundle',
      description: 'Measured a 42 KB gzip reduction across primary workspace entry chunks.',
      columnId: 'done',
      priority: 'low',
      dueDate: addDaysToDateKey(referenceDate, -2),
    },
    {
      id: 'seed-10',
      title: 'Ship zero-downtime index on activity feed',
      description: 'Query p95 latency dropped from 310 ms to 28 ms after rollout.',
      columnId: 'done',
      priority: 'medium',
      dueDate: addDaysToDateKey(referenceDate, -1),
    },
  ];

  return normalizeColumnOrders(
    seeds.map((item, idx) => ({
      ...item,
      reminderAt: item.reminderAt ?? null,
      reminderNotifiedAt: null,
      order: idx,
      createdAt: iso,
      updatedAt: iso,
    }))
  );
}

function sanitizeParsedTask(
  item: unknown,
  fallbackIndex: number,
  nowIso: string
): Task | null {
  if (!item || typeof item !== 'object') return null;
  const candidate = item as Record<string, unknown>;

  if (typeof candidate.title !== 'string' || !candidate.title.trim()) {
    return null;
  }
  if (!COLUMN_ORDER.includes(candidate.columnId as ColumnId)) {
    return null;
  }
  if (!PRIORITY_ORDER.includes(candidate.priority as Priority)) {
    return null;
  }

  const dueDate =
    typeof candidate.dueDate === 'string' && parseDateKey(candidate.dueDate)
      ? candidate.dueDate.trim()
      : null;

  const reminderAt =
    typeof candidate.reminderAt === 'string' && parseReminderDateTime(candidate.reminderAt)
      ? candidate.reminderAt.trim()
      : null;

  const reminderNotifiedAt =
    reminderAt && typeof candidate.reminderNotifiedAt === 'string'
      ? candidate.reminderNotifiedAt
      : null;

  const id =
    typeof candidate.id === 'string' && candidate.id.trim()
      ? candidate.id.trim()
      : `imported-${fallbackIndex}-${Math.random().toString(36).slice(2, 7)}`;

  return {
    id,
    title: candidate.title.trim().slice(0, 140),
    description:
      typeof candidate.description === 'string' ? candidate.description.trim() : '',
    columnId: candidate.columnId as ColumnId,
    priority: candidate.priority as Priority,
    dueDate,
    reminderAt,
    reminderNotifiedAt,
    order: typeof candidate.order === 'number' && Number.isFinite(candidate.order)
      ? candidate.order
      : fallbackIndex,
    createdAt:
      typeof candidate.createdAt === 'string' && candidate.createdAt
        ? candidate.createdAt
        : nowIso,
    updatedAt:
      typeof candidate.updatedAt === 'string' && candidate.updatedAt
        ? candidate.updatedAt
        : nowIso,
  };
}

export function buildExportPayload(
  tasks: Task[],
  exportedAt: Date = new Date()
): BoardExportPayload {
  return {
    app: 'Cadence',
    version: 1,
    exportedAt: exportedAt.toISOString(),
    tasks: normalizeColumnOrders(tasks),
  };
}

export function serializeBoardJson(tasks: Task[], exportedAt: Date = new Date()): string {
  return JSON.stringify(buildExportPayload(tasks, exportedAt), null, 2);
}

export function summarizeTasks(tasks: Task[]): ImportSummary {
  const byColumn: Record<ColumnId, number> = {
    backlog: 0,
    today: 0,
    in_progress: 0,
    done: 0,
  };
  let withReminders = 0;
  for (const task of tasks) {
    byColumn[task.columnId] += 1;
    if (task.reminderAt) withReminders += 1;
  }
  return {
    total: tasks.length,
    byColumn,
    withReminders,
  };
}

export function parseImportJson(
  rawJson: string,
  now: Date = new Date()
): { tasks: Task[]; summary: ImportSummary } | { error: string } {
  const trimmed = rawJson.trim();
  if (!trimmed) {
    return { error: 'Paste JSON data or choose a .json file to continue.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return { error: 'Invalid JSON syntax. Check brackets, quotes, and commas.' };
  }

  let candidateList: unknown;
  if (Array.isArray(parsed)) {
    candidateList = parsed;
  } else if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    if (!Array.isArray(obj.tasks)) {
      return {
        error: 'Expected a JSON object with a "tasks" array or a top-level array of tasks.',
      };
    }
    candidateList = obj.tasks;
  } else {
    return {
      error: 'Expected a JSON object with a "tasks" array or a top-level array of tasks.',
    };
  }

  const rawArray = candidateList as unknown[];
  const nowIso = now.toISOString();
  const sanitized: Task[] = [];
  const seenIds = new Set<string>();

  for (let i = 0; i < rawArray.length; i += 1) {
    const task = sanitizeParsedTask(rawArray[i], i, nowIso);
    if (!task) {
      return {
        error: `Task entry #${i + 1} is invalid. Each task needs a non-empty title, columnId (backlog, today, in_progress, or done), and priority (urgent, high, medium, or low).`,
      };
    }
    let uniqueId = task.id;
    while (seenIds.has(uniqueId)) {
      uniqueId = `${task.id}-${i}`;
    }
    seenIds.add(uniqueId);
    sanitized.push({ ...task, id: uniqueId });
  }

  const normalized = normalizeColumnOrders(sanitized);
  return {
    tasks: normalized,
    summary: summarizeTasks(normalized),
  };
}

export function isLocalStorageAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const probeKey = '__cadence_storage_probe__';
    window.localStorage.setItem(probeKey, '1');
    window.localStorage.removeItem(probeKey);
    return true;
  } catch {
    return false;
  }
}

export function loadTasksFromStorage(referenceDate: Date = new Date()): Task[] {
  if (typeof window === 'undefined') {
    return createSeedTasks(referenceDate);
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = createSeedTasks(referenceDate);
      saveTasksToStorage(seeded);
      return seeded;
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      const seeded = createSeedTasks(referenceDate);
      saveTasksToStorage(seeded);
      return seeded;
    }
    const nowIso = referenceDate.toISOString();
    const valid = parsed
      .map((item, idx) => sanitizeParsedTask(item, idx, nowIso))
      .filter((item): item is Task => item !== null);
    return normalizeColumnOrders(valid);
  } catch {
    return createSeedTasks(referenceDate);
  }
}

export function saveTasksToStorage(tasks: Task[]): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    return true;
  } catch {
    return false;
  }
}
