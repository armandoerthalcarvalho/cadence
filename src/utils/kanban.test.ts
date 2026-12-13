import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSeedTasks,
  createTask,
  cyclePriority,
  filterTasks,
  formatDueDateLabel,
  formatReminderLabel,
  getAdjacentTaskId,
  getDueDateStatus,
  getDueReminders,
  getTasksByColumn,
  markTasksNotified,
  moveTask,
  moveTaskByDirection,
  parseImportJson,
  serializeBoardJson,
  snoozeTaskReminder,
  toggleTaskDone,
  updateTask,
} from './kanban';
import type { FilterState } from '../types/kanban';

const REF_DATE = new Date(2026, 11, 12, 14, 0, 0, 0); // 2026-12-12 14:00

test('createTask validates empty title without fabricating a fallback', () => {
  const initial = createSeedTasks(REF_DATE);
  const result = createTask(
    initial,
    {
      title: '   ',
      description: 'Should fail validation',
      columnId: 'today',
      priority: 'high',
      dueDate: null,
    },
    REF_DATE
  );

  assert.ok('error' in result);
  assert.match(result.error, /title/i);
});

test('createTask appends trimmed task to the target column', () => {
  const initial = createSeedTasks(REF_DATE);
  const beforeCount = getTasksByColumn(initial, 'today').length;
  const result = createTask(
    initial,
    {
      title: '  Ship release checklist  ',
      description: '  Verify docs and builds  ',
      columnId: 'today',
      priority: 'urgent',
      dueDate: '2026-12-12',
      reminderAt: '2026-12-12T15:30',
    },
    REF_DATE,
    'task-custom-1'
  );

  assert.ok(!('error' in result));
  assert.equal(result.created.title, 'Ship release checklist');
  assert.equal(result.created.description, 'Verify docs and builds');
  assert.equal(result.created.reminderAt, '2026-12-12T15:30');
  assert.equal(result.created.reminderNotifiedAt, null);
  const afterTasks = getTasksByColumn(result.tasks, 'today');
  assert.equal(afterTasks.length, beforeCount + 1);
  assert.equal(afterTasks[afterTasks.length - 1].id, 'task-custom-1');
});

test('moveTask moves across columns and reorders cleanly within a column', () => {
  const initial = createSeedTasks(REF_DATE);
  const movedAcross = moveTask(initial, 'seed-1', 'in_progress', 0, REF_DATE);
  const inProgress = getTasksByColumn(movedAcross, 'in_progress');
  assert.equal(inProgress[0].id, 'seed-1');
  assert.deepEqual(
    inProgress.map((t) => t.order),
    [0, 1, 2]
  );

  const reordered = moveTask(movedAcross, 'seed-1', 'in_progress', 2, REF_DATE);
  const afterReorder = getTasksByColumn(reordered, 'in_progress');
  assert.equal(afterReorder[2].id, 'seed-1');
});

test('moveTaskByDirection moves cards across columns and clamps at edges', () => {
  const initial = createSeedTasks(REF_DATE);
  const rightMoved = moveTaskByDirection(initial, 'seed-4', 'right', REF_DATE);
  const movedTask = rightMoved.find((t) => t.id === 'seed-4');
  assert.equal(movedTask?.columnId, 'in_progress');

  const leftClamped = moveTaskByDirection(initial, 'seed-1', 'left', REF_DATE);
  assert.equal(leftClamped.find((t) => t.id === 'seed-1')?.columnId, 'backlog');

  const upMoved = moveTaskByDirection(initial, 'seed-5', 'up', REF_DATE);
  assert.equal(getTasksByColumn(upMoved, 'today')[0].id, 'seed-5');
});

test('getAdjacentTaskId navigates across cards and skips empty columns', () => {
  const initial = createSeedTasks(REF_DATE);
  const withoutToday = initial.filter((t) => t.columnId !== 'today');

  const nextRight = getAdjacentTaskId(withoutToday, 'seed-1', 'right');
  assert.equal(nextRight, 'seed-7');

  const nextDown = getAdjacentTaskId(initial, 'seed-1', 'down');
  assert.equal(nextDown, 'seed-2');
});

test('filterTasks filters by query, priority, and due date status', () => {
  const initial = createSeedTasks(REF_DATE);

  const byQuery: FilterState = { query: 'safari', priority: 'all', due: 'all' };
  const queryMatches = filterTasks(initial, byQuery, REF_DATE);
  assert.equal(queryMatches.length, 1);
  assert.equal(queryMatches[0].id, 'seed-4');

  const byUrgent: FilterState = { query: '', priority: 'urgent', due: 'all' };
  const urgentMatches = filterTasks(initial, byUrgent, REF_DATE);
  assert.equal(urgentMatches.length, 2);

  const byOverdue: FilterState = { query: '', priority: 'all', due: 'overdue' };
  const overdueMatches = filterTasks(initial, byOverdue, REF_DATE);
  assert.equal(overdueMatches.length, 1);
  assert.equal(overdueMatches[0].id, 'seed-4');
});

test('getDueDateStatus and formatDueDateLabel classify relative dates accurately', () => {
  assert.equal(getDueDateStatus('2026-12-11', 'today', REF_DATE), 'overdue');
  assert.equal(formatDueDateLabel('2026-12-11', 'today', REF_DATE), 'Overdue · Dec 11');

  assert.equal(getDueDateStatus('2026-12-12', 'in_progress', REF_DATE), 'today');
  assert.equal(formatDueDateLabel('2026-12-12', 'in_progress', REF_DATE), 'Due today');

  assert.equal(getDueDateStatus('2026-12-13', 'today', REF_DATE), 'tomorrow');
  assert.equal(formatDueDateLabel('2026-12-13', 'today', REF_DATE), 'Tomorrow');

  assert.equal(getDueDateStatus('2026-12-10', 'done', REF_DATE), 'completed');
  assert.equal(formatDueDateLabel('2026-12-10', 'done', REF_DATE), 'Dec 10');
});

test('cyclePriority and toggleTaskDone update task states deterministically', () => {
  assert.equal(cyclePriority('low'), 'medium');
  assert.equal(cyclePriority('urgent'), 'low');

  const initial = createSeedTasks(REF_DATE);
  const doneTasks = toggleTaskDone(initial, 'seed-5', REF_DATE);
  assert.equal(doneTasks.find((t) => t.id === 'seed-5')?.columnId, 'done');

  const reopened = toggleTaskDone(doneTasks, 'seed-5', REF_DATE);
  assert.equal(reopened.find((t) => t.id === 'seed-5')?.columnId, 'today');
});

test('updateTask validates and updates task fields cleanly', () => {
  const initial = createSeedTasks(REF_DATE);
  const bad = updateTask(initial, 'seed-4', { title: '' }, REF_DATE);
  assert.ok('error' in bad);

  const ok = updateTask(
    initial,
    'seed-4',
    { title: 'Fix Safari idle tab redirect', priority: 'high', columnId: 'in_progress' },
    REF_DATE
  );
  assert.ok(!('error' in ok));
  assert.equal(ok.updated.title, 'Fix Safari idle tab redirect');
  assert.equal(ok.updated.priority, 'high');
  assert.equal(ok.updated.columnId, 'in_progress');
});

test('serializeBoardJson and parseImportJson round-trip formatted JSON and reject invalid payloads', () => {
  const initial = createSeedTasks(REF_DATE);
  const jsonText = serializeBoardJson(initial, REF_DATE);
  assert.ok(jsonText.includes('\n  "app": "Cadence"'));

  const parsed = parseImportJson(jsonText, REF_DATE);
  assert.ok(!('error' in parsed));
  assert.equal(parsed.summary.total, initial.length);
  assert.equal(parsed.tasks[0].title, initial[0].title);

  // Also supports raw Task[] arrays
  const rawArrayResult = parseImportJson(
    JSON.stringify([
      {
        title: 'Custom imported task',
        columnId: 'today',
        priority: 'urgent',
        dueDate: '2026-12-14',
        reminderAt: '2026-12-14T09:00',
      },
    ]),
    REF_DATE
  );
  assert.ok(!('error' in rawArrayResult));
  assert.equal(rawArrayResult.summary.total, 1);
  assert.equal(rawArrayResult.summary.byColumn.today, 1);
  assert.equal(rawArrayResult.summary.withReminders, 1);

  const badJson = parseImportJson('{not valid json');
  assert.ok('error' in badJson);

  const missingFields = parseImportJson(JSON.stringify([{ title: 'Missing col' }]));
  assert.ok('error' in missingFields);
});

test('reminder scheduling fires due tasks once and supports snoozing', () => {
  const initial = createSeedTasks(REF_DATE);
  const withDueReminder = updateTask(
    initial,
    'seed-4',
    { reminderAt: '2026-12-12T13:55' },
    REF_DATE
  );
  assert.ok(!('error' in withDueReminder));

  const dueNow = getDueReminders(withDueReminder.tasks, REF_DATE);
  assert.equal(dueNow.length, 1);
  assert.equal(dueNow[0].id, 'seed-4');

  const notified = markTasksNotified(
    withDueReminder.tasks,
    dueNow.map((t) => t.id),
    REF_DATE
  );
  assert.equal(getDueReminders(notified, REF_DATE).length, 0);

  const snoozed = snoozeTaskReminder(notified, 'seed-4', 15, REF_DATE);
  const snoozedTask = snoozed.find((t) => t.id === 'seed-4');
  assert.equal(snoozedTask?.reminderAt, '2026-12-12T14:15');
  assert.equal(snoozedTask?.reminderNotifiedAt, null);
  assert.equal(formatReminderLabel('2026-12-12T14:15', null, REF_DATE), 'Today 2:15 PM');
});
