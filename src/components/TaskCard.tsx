import type { DragEvent, KeyboardEvent } from 'react';
import { ArrowLeft, ArrowRight, Bell, Pencil } from 'lucide-react';
import type { Task } from '../types/kanban';
import {
  COLUMN_ORDER,
  formatDueDateLabel,
  formatReminderLabel,
  getDueDateStatus,
} from '../utils/kanban';
import { PriorityLabel } from './PriorityLabel';

interface TaskCardProps {
  task: Task;
  isSelected: boolean;
  isDragging: boolean;
  dropIndicator: 'before' | 'after' | null;
  registerCardRef: (taskId: string, el: HTMLElement | null) => void;
  onSelect: (taskId: string) => void;
  onOpenEdit: (task: Task) => void;
  onMoveDirection: (taskId: string, direction: 'left' | 'right' | 'up' | 'down') => void;
  onDragStart: (e: DragEvent<HTMLElement>, taskId: string) => void;
  onDragEnd: () => void;
  onDragOverCard: (e: DragEvent<HTMLElement>, taskId: string) => void;
  onDropOnCard: (e: DragEvent<HTMLElement>, taskId: string) => void;
}

export function TaskCard({
  task,
  isSelected,
  isDragging,
  dropIndicator,
  registerCardRef,
  onSelect,
  onOpenEdit,
  onMoveDirection,
  onDragStart,
  onDragEnd,
  onDragOverCard,
  onDropOnCard,
}: TaskCardProps) {
  const colIndex = COLUMN_ORDER.indexOf(task.columnId);
  const canMoveLeft = colIndex > 0;
  const canMoveRight = colIndex < COLUMN_ORDER.length - 1;
  const isDone = task.columnId === 'done';

  const dueLabel = formatDueDateLabel(task.dueDate, task.columnId);
  const dueStatus = getDueDateStatus(task.dueDate, task.columnId);
  const reminderLabel =
    task.columnId !== 'done'
      ? formatReminderLabel(task.reminderAt, task.reminderNotifiedAt)
      : null;

  const dueColor =
    dueStatus === 'overdue'
      ? 'var(--priority-urgent)'
      : dueStatus === 'today'
        ? 'var(--priority-high)'
        : dueStatus === 'completed'
          ? 'var(--status-done)'
          : 'var(--text-muted)';

  const handleCardKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onOpenEdit(task);
    }
  };

  return (
    <div className="relative">
      {dropIndicator === 'before' && (
        <div
          aria-hidden="true"
          className="absolute -top-1.5 left-1 right-1 h-0.5 rounded-full bg-[var(--accent)] pointer-events-none z-10"
        />
      )}

      <article
        ref={(el) => registerCardRef(task.id, el)}
        data-testid={`task-card-${task.id}`}
        data-task-id={task.id}
        data-column-id={task.columnId}
        draggable
        tabIndex={0}
        aria-label={`${task.title}, ${task.priority} priority${dueLabel ? `, ${dueLabel}` : ''}`}
        onClick={() => onSelect(task.id)}
        onDoubleClick={() => onOpenEdit(task)}
        onFocus={() => onSelect(task.id)}
        onKeyDown={handleCardKeyDown}
        onDragStart={(e) => onDragStart(e, task.id)}
        onDragEnd={onDragEnd}
        onDragOver={(e) => onDragOverCard(e, task.id)}
        onDrop={(e) => onDropOnCard(e, task.id)}
        className={`group relative rounded-lg border bg-[var(--bg-surface)] px-4 py-3.5 cursor-grab active:cursor-grabbing task-card-transition focus-ring ${
          isDragging
            ? 'opacity-45 scale-[0.99] border-[var(--accent)]'
            : isSelected
              ? 'border-[var(--accent)] shadow-[0_0_0_1px_rgba(29,78,216,0.35)]'
              : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <h3
            className={`type-body font-medium break-words ${
              isDone
                ? 'line-through text-[var(--text-muted)]'
                : 'text-[var(--text-primary)]'
            }`}
          >
            {task.title}
          </h3>

          <div className="flex items-center gap-0.5 shrink-0 lg:absolute lg:top-2.5 lg:right-2.5 lg:rounded-md lg:bg-[var(--bg-surface)]/95 lg:pl-1.5 lg:opacity-0 lg:pointer-events-none lg:group-hover:opacity-100 lg:group-hover:pointer-events-auto lg:group-focus-within:opacity-100 lg:group-focus-within:pointer-events-auto surface-transition">
            {canMoveLeft && (
              <button
                type="button"
                aria-label={`Move '${task.title}' left`}
                title="Move left (Shift+Left)"
                onClick={(e) => {
                  e.stopPropagation();
                  onMoveDirection(task.id, 'left');
                }}
                className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] surface-transition focus-ring"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
            {canMoveRight && (
              <button
                type="button"
                aria-label={`Move '${task.title}' right`}
                title="Move right (Shift+Right)"
                onClick={(e) => {
                  e.stopPropagation();
                  onMoveDirection(task.id, 'right');
                }}
                className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] surface-transition focus-ring"
              >
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              aria-label={`Edit '${task.title}'`}
              title="Edit task (E)"
              onClick={(e) => {
                e.stopPropagation();
                onOpenEdit(task);
              }}
              className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] surface-transition focus-ring"
            >
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {task.description && (
          <p className="mt-1.5 type-sm text-[var(--text-muted)] line-clamp-2 break-words">
            {task.description}
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 type-sm">
          <PriorityLabel priority={task.priority} />
          {dueLabel && (
            <>
              <span aria-hidden="true" className="text-[var(--text-muted)]/60">
                ·
              </span>
              <span
                className={`tabular-nums whitespace-nowrap ${
                  dueStatus === 'overdue' || dueStatus === 'today'
                    ? 'font-semibold'
                    : 'font-normal'
                }`}
                style={{ color: dueColor }}
              >
                {dueLabel}
              </span>
            </>
          )}
          {reminderLabel && (
            <>
              <span aria-hidden="true" className="text-[var(--text-muted)]/60">
                ·
              </span>
              <span className="inline-flex items-center gap-1 tabular-nums text-[var(--accent)] whitespace-nowrap">
                <Bell className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{reminderLabel}</span>
              </span>
            </>
          )}
        </div>
      </article>

      {dropIndicator === 'after' && (
        <div
          aria-hidden="true"
          className="absolute -bottom-1.5 left-1 right-1 h-0.5 rounded-full bg-[var(--accent)] pointer-events-none z-10"
        />
      )}
    </div>
  );
}
