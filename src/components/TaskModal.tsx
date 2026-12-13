import { useEffect, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import { Bell, Trash2, X } from 'lucide-react';
import type { ColumnId, Priority, Task, TaskDraft } from '../types/kanban';
import {
  COLUMNS,
  PRIORITY_META,
  addDaysToDateKey,
  addMinutesToDateTimeKey,
  getTomorrowMorningDateTimeKey,
  validateTaskDraft,
} from '../utils/kanban';

interface TaskModalProps {
  mode: 'create' | 'edit';
  initialColumnId: ColumnId;
  task: Task | null;
  notificationPermission: NotificationPermission | 'unsupported';
  onRequestNotificationPermission: () => Promise<NotificationPermission | 'unsupported'>;
  onClose: () => void;
  onSave: (draft: TaskDraft, taskId?: string) => string | null;
  onDelete?: (taskId: string) => void;
}

const PRIORITY_OPTIONS: readonly Priority[] = ['urgent', 'high', 'medium', 'low'];

export function TaskModal({
  mode,
  initialColumnId,
  task,
  notificationPermission,
  onRequestNotificationPermission,
  onClose,
  onSave,
  onDelete,
}: TaskModalProps) {
  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [columnId, setColumnId] = useState<ColumnId>(task?.columnId ?? initialColumnId);
  const [priority, setPriority] = useState<Priority>(task?.priority ?? 'medium');
  const [dueDate, setDueDate] = useState<string>(task?.dueDate ?? '');
  const [reminderAt, setReminderAt] = useState<string>(task?.reminderAt ?? '');
  const [error, setError] = useState<string | null>(null);

  const titleInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    titleInputRef.current?.focus();
    titleInputRef.current?.select();
  }, []);

  const submitForm = () => {
    const validation = validateTaskDraft({ title });
    if (validation) {
      setError(validation);
      titleInputRef.current?.focus();
      return;
    }

    const saveError = onSave(
      {
        title,
        description,
        columnId,
        priority,
        dueDate: dueDate || null,
        reminderAt: reminderAt || null,
      },
      task?.id
    );

    if (saveError) {
      setError(saveError);
      titleInputRef.current?.focus();
      return;
    }

    onClose();
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    submitForm();
  };

  const handleDialogKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      submitForm();
    }
  };

  const todayKey = addDaysToDateKey(new Date(), 0);
  const tomorrowKey = addDaysToDateKey(new Date(), 1);
  const nextWeekKey = addDaysToDateKey(new Date(), 7);

  const in15MinKey = addMinutesToDateTimeKey(new Date(), 15);
  const in1HourKey = addMinutesToDateTimeKey(new Date(), 60);
  const tomorrow9AmKey = getTomorrowMorningDateTimeKey(new Date());

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/35 px-4 py-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={handleDialogKeyDown}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-modal-heading"
        className="w-full max-w-lg rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[var(--border-subtle)] shrink-0">
          <h2
            id="task-modal-heading"
            className="font-display type-heading font-semibold text-[var(--text-primary)]"
          >
            {mode === 'create' ? 'New task' : 'Edit task'}
          </h2>
          <button
            type="button"
            aria-label="Close task dialog"
            onClick={onClose}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] surface-transition focus-ring"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-5 overflow-y-auto">
          <div>
            <label
              htmlFor="task-title-input"
              className="block type-sm font-semibold text-[var(--text-primary)] mb-1.5"
            >
              Title
            </label>
            <input
              ref={titleInputRef}
              id="task-title-input"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError(null);
              }}
              placeholder="What needs to move forward?"
              className="w-full h-11 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 type-body text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus-ring"
            />
            {error && (
              <p role="alert" className="mt-1.5 type-sm font-medium text-[var(--priority-urgent)]">
                {error}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="task-description-input"
              className="block type-sm font-semibold text-[var(--text-primary)] mb-1.5"
            >
              Notes
            </label>
            <textarea
              id="task-description-input"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add acceptance details, links, or next steps."
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 type-body text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus-ring resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="task-column-select"
                className="block type-sm font-semibold text-[var(--text-primary)] mb-1.5"
              >
                Column
              </label>
              <select
                id="task-column-select"
                value={columnId}
                onChange={(e) => setColumnId(e.target.value as ColumnId)}
                className="w-full h-11 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] pl-3 pr-7 type-body text-[var(--text-primary)] focus-ring"
              >
                {COLUMNS.map((col) => (
                  <option key={col.id} value={col.id}>
                    {col.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="task-due-input"
                className="block type-sm font-semibold text-[var(--text-primary)] mb-1.5"
              >
                Due date
              </label>
              <input
                id="task-due-input"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full h-11 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 type-body tabular-nums text-[var(--text-primary)] focus-ring"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 type-sm">
            <span className="text-[var(--text-muted)]">Quick date:</span>
            <div className="inline-flex items-center rounded-lg bg-[var(--bg-control)] p-0.5">
              {[
                { label: 'Today', value: todayKey },
                { label: 'Tomorrow', value: tomorrowKey },
                { label: 'Next week', value: nextWeekKey },
                { label: 'Clear', value: '' },
              ].map((preset) => {
                const active = dueDate === preset.value && preset.value !== '';
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setDueDate(preset.value)}
                    className={`px-2.5 py-1 rounded-md type-sm font-medium surface-transition focus-ring whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="task-reminder-input"
                className="inline-flex items-center gap-1.5 type-sm font-semibold text-[var(--text-primary)]"
              >
                <Bell className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                <span>Browser reminder</span>
              </label>

              {notificationPermission === 'default' && (
                <button
                  type="button"
                  onClick={() => void onRequestNotificationPermission()}
                  className="type-sm font-semibold text-[var(--accent)] hover:underline focus-ring rounded px-1"
                >
                  Enable browser notifications
                </button>
              )}
            </div>

            <input
              id="task-reminder-input"
              type="datetime-local"
              value={reminderAt}
              onChange={(e) => setReminderAt(e.target.value)}
              className="w-full h-11 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 type-body tabular-nums text-[var(--text-primary)] focus-ring"
            />

            <div className="flex flex-wrap items-center gap-3 type-sm">
              <span className="text-[var(--text-muted)]">Notify me:</span>
              <div className="inline-flex items-center rounded-lg bg-[var(--bg-control)] p-0.5">
                {[
                  { label: 'In 15m', value: in15MinKey },
                  { label: 'In 1h', value: in1HourKey },
                  { label: 'Tomorrow 9 AM', value: tomorrow9AmKey },
                  { label: 'Clear', value: '' },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setReminderAt(preset.value)}
                    className="px-2.5 py-1 rounded-md type-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] surface-transition focus-ring whitespace-nowrap shrink-0"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {reminderAt && notificationPermission === 'denied' && (
              <p className="type-sm text-[var(--text-muted)]">
                Browser notifications are blocked in site settings. An in-app reminder alert will still appear here.
              </p>
            )}
          </div>

          <div>
            <span
              id="task-priority-group-label"
              className="block type-sm font-semibold text-[var(--text-primary)] mb-1.5"
            >
              Priority
            </span>
            <div
              role="radiogroup"
              aria-labelledby="task-priority-group-label"
              className="grid grid-cols-4 rounded-lg bg-[var(--bg-control)] p-1 gap-1"
            >
              {PRIORITY_OPTIONS.map((option) => {
                const selected = priority === option;
                const meta = PRIORITY_META[option];
                return (
                  <button
                    key={option}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setPriority(option)}
                    className={`py-2 px-2 rounded-md type-sm font-semibold text-center surface-transition focus-ring whitespace-nowrap ${
                      selected
                        ? 'bg-[var(--bg-surface)] shadow-xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                    style={selected ? { color: meta.colorVar } : undefined}
                  >
                    {meta.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-3 border-t border-[var(--border-subtle)]">
            {mode === 'edit' && task && onDelete ? (
              <button
                type="button"
                onClick={() => {
                  onDelete(task.id);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg type-sm font-medium text-[var(--priority-urgent)] hover:bg-[#fee2e2]/60 surface-transition focus-ring whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                <span>Delete task</span>
              </button>
            ) : (
              <span className="type-sm text-[var(--text-muted)]">
                Save with Cmd/Ctrl + Enter
              </span>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg type-body font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] surface-transition focus-ring whitespace-nowrap shrink-0"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg type-body font-semibold text-white bg-[var(--accent)] hover:bg-[var(--accent-hover)] surface-transition focus-ring whitespace-nowrap shrink-0"
              >
                {mode === 'create' ? 'Create task' : 'Save changes'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
