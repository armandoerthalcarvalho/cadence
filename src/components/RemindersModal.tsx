import { useEffect, useMemo, useRef } from 'react';
import { Bell, BellOff, Clock, ExternalLink, Trash2, X } from 'lucide-react';
import type { Task } from '../types/kanban';
import { COLUMNS, formatReminderLabel, parseReminderDateTime } from '../utils/kanban';

interface RemindersModalProps {
  tasks: Task[];
  notificationPermission: NotificationPermission | 'unsupported';
  onRequestPermission: () => Promise<NotificationPermission | 'unsupported'>;
  onSendTestNotification: () => void;
  onSnooze: (taskId: string, minutes: number) => void;
  onClearReminder: (taskId: string) => void;
  onOpenTask: (task: Task) => void;
  onOpenNewTask: () => void;
  onClose: () => void;
}

export function RemindersModal({
  tasks,
  notificationPermission,
  onRequestPermission,
  onSendTestNotification,
  onSnooze,
  onClearReminder,
  onOpenTask,
  onOpenNewTask,
  onClose,
}: RemindersModalProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    closeBtnRef.current?.focus();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const reminderTasks = useMemo(() => {
    return tasks
      .filter((t) => Boolean(t.reminderAt))
      .sort((a, b) => {
        const aTime = parseReminderDateTime(a.reminderAt)?.getTime() ?? 0;
        const bTime = parseReminderDateTime(b.reminderAt)?.getTime() ?? 0;
        return aTime - bTime;
      });
  }, [tasks]);

  const columnNames = useMemo(() => {
    const map = new Map<string, string>();
    for (const col of COLUMNS) {
      map.set(col.id, col.title);
    }
    return map;
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/35 px-4 py-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reminders-modal-heading"
        className="w-full max-w-2xl rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl overflow-hidden flex flex-col max-h-[86vh]"
      >
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[var(--border-subtle)]">
          <h2
            id="reminders-modal-heading"
            className="font-display type-heading font-semibold text-[var(--text-primary)]"
          >
            Reminders & browser notifications
          </h2>
          <button
            ref={closeBtnRef}
            type="button"
            aria-label="Close reminders dialog"
            onClick={onClose}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] surface-transition focus-ring"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-5 overflow-y-auto">
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              {notificationPermission === 'denied' ||
              notificationPermission === 'unsupported' ? (
                <BellOff className="w-5 h-5 text-[var(--text-muted)] shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <Bell className="w-5 h-5 text-[var(--accent)] shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <div>
                <p className="type-body font-semibold text-[var(--text-primary)]">
                  {notificationPermission === 'granted'
                    ? 'Browser notifications are enabled'
                    : notificationPermission === 'denied'
                      ? 'Browser notifications are blocked'
                      : notificationPermission === 'unsupported'
                        ? 'Browser notifications are unavailable here'
                        : 'Enable browser notifications'}
                </p>
                <p className="type-sm text-[var(--text-muted)]">
                  {notificationPermission === 'granted'
                    ? 'Cadence will push a browser notification when a task reminder time arrives.'
                    : notificationPermission === 'denied'
                      ? 'Allow notifications for this site in your browser settings. In-app alert banners remain active.'
                      : notificationPermission === 'unsupported'
                        ? 'In-app alert banners will still appear on the board when reminders become due.'
                        : 'Grant permission so scheduled task reminders trigger native browser notifications.'}
                </p>
              </div>
            </div>

            {notificationPermission === 'default' && (
              <button
                type="button"
                onClick={() => void onRequestPermission()}
                className="px-3.5 py-2 rounded-lg type-sm font-semibold text-white bg-[var(--accent)] hover:bg-[var(--accent-hover)] surface-transition focus-ring whitespace-nowrap shrink-0"
              >
                Enable notifications
              </button>
            )}

            {notificationPermission === 'granted' && (
              <button
                type="button"
                onClick={onSendTestNotification}
                className="px-3.5 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] type-sm font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)] surface-transition focus-ring whitespace-nowrap shrink-0"
              >
                Send test notification
              </button>
            )}
          </div>

          {reminderTasks.length === 0 ? (
            <div className="rounded-lg border border-[var(--border-subtle)] px-6 py-10 text-center">
              <p className="type-body font-medium text-[var(--text-primary)]">
                No task reminders scheduled yet
              </p>
              <p className="mt-1 type-sm text-[var(--text-muted)]">
                Open any task or create a new one to set a reminder date and time.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenNewTask();
                }}
                className="mt-4 px-4 py-2 rounded-lg type-sm font-semibold text-white bg-[var(--accent)] hover:bg-[var(--accent-hover)] surface-transition focus-ring"
              >
                Create task with reminder
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)] border border-[var(--border-subtle)] rounded-lg">
              {reminderTasks.map((task) => {
                const label = formatReminderLabel(task.reminderAt, task.reminderNotifiedAt);
                const columnLabel = columnNames.get(task.columnId) ?? task.columnId;
                return (
                  <li
                    key={task.id}
                    className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="type-body font-medium text-[var(--text-primary)] truncate">
                        {task.title}
                      </p>
                      <p className="mt-0.5 type-sm tabular-nums text-[var(--text-muted)]">
                        {columnLabel} · {label}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onSnooze(task.id, 15)}
                        aria-label={`Snooze reminder for '${task.title}' by 15 minutes`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[var(--border-subtle)] type-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] surface-transition focus-ring whitespace-nowrap shrink-0"
                      >
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>+15m</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenTask(task);
                        }}
                        aria-label={`Open '${task.title}'`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[var(--border-subtle)] type-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] surface-transition focus-ring whitespace-nowrap shrink-0"
                      >
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onClearReminder(task.id)}
                        aria-label={`Clear reminder for '${task.title}'`}
                        className="inline-flex items-center justify-center p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--priority-urgent)] hover:bg-[#fee2e2]/60 surface-transition focus-ring"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
