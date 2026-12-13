import { useEffect, useRef, useState } from 'react';
import type { DragEvent, FormEvent } from 'react';
import { Plus } from 'lucide-react';
import type { ColumnDefinition, ColumnId, Priority, Task, TaskDraft } from '../types/kanban';
import { validateTaskDraft } from '../utils/kanban';
import { TaskCard } from './TaskCard';

interface KanbanColumnProps {
  column: ColumnDefinition;
  tasks: Task[];
  totalColumnCount: number;
  isFiltered: boolean;
  selectedTaskId: string | null;
  draggingTaskId: string | null;
  isColumnDropTarget: boolean;
  dropTargetTask: { taskId: string; position: 'before' | 'after' } | null;
  isInlineAddOpen: boolean;
  onOpenInlineAdd: (columnId: ColumnId) => void;
  onCloseInlineAdd: () => void;
  onQuickCreate: (draft: TaskDraft) => boolean;
  registerCardRef: (taskId: string, el: HTMLElement | null) => void;
  onSelectTask: (taskId: string) => void;
  onOpenEdit: (task: Task) => void;
  onMoveDirection: (taskId: string, direction: 'left' | 'right' | 'up' | 'down') => void;
  onDragStart: (e: DragEvent<HTMLElement>, taskId: string) => void;
  onDragEnd: () => void;
  onDragOverColumn: (e: DragEvent<HTMLElement>, columnId: ColumnId) => void;
  onDropOnColumn: (e: DragEvent<HTMLElement>, columnId: ColumnId) => void;
  onDragOverCard: (e: DragEvent<HTMLElement>, taskId: string) => void;
  onDropOnCard: (e: DragEvent<HTMLElement>, taskId: string) => void;
}

export function KanbanColumn({
  column,
  tasks,
  totalColumnCount,
  isFiltered,
  selectedTaskId,
  draggingTaskId,
  isColumnDropTarget,
  dropTargetTask,
  isInlineAddOpen,
  onOpenInlineAdd,
  onCloseInlineAdd,
  onQuickCreate,
  registerCardRef,
  onSelectTask,
  onOpenEdit,
  onMoveDirection,
  onDragStart,
  onDragEnd,
  onDragOverColumn,
  onDropOnColumn,
  onDragOverCard,
  onDropOnCard,
}: KanbanColumnProps) {
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<Priority>('medium');
  const [dueDate, setDueDate] = useState('');
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isInlineAddOpen) {
      inputRef.current?.focus();
    } else {
      setTitle('');
      setPriority('medium');
      setDueDate('');
      setError(null);
    }
  }, [isInlineAddOpen]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const validation = validateTaskDraft({ title });
    if (validation) {
      setError(validation);
      inputRef.current?.focus();
      return;
    }

    const created = onQuickCreate({
      title,
      description: '',
      columnId: column.id,
      priority,
      dueDate: dueDate || null,
    });

    if (created) {
      setTitle('');
      setDueDate('');
      setError(null);
      inputRef.current?.focus();
    }
  };

  const countDisplay =
    isFiltered && tasks.length !== totalColumnCount
      ? `${tasks.length} / ${totalColumnCount}`
      : String(tasks.length);

  return (
    <section
      aria-label={`${column.title} column`}
      data-testid={`column-${column.id}`}
      onDragOver={(e) => onDragOverColumn(e, column.id)}
      onDrop={(e) => onDropOnColumn(e, column.id)}
      className={`flex flex-col rounded-xl p-3.5 min-h-[240px] lg:min-h-0 lg:h-full surface-transition ${
        isColumnDropTarget
          ? 'bg-[var(--bg-column-active)]'
          : 'bg-[var(--bg-column)]'
      }`}
    >
      <div className="flex items-center justify-between gap-2 px-0.5 pb-3">
        <div className="flex items-baseline gap-2.5 min-w-0">
          <h2 className="font-display type-heading font-semibold text-[var(--text-primary)] truncate">
            {column.title}
          </h2>
          <span
            data-testid={`column-count-${column.id}`}
            className="type-sm font-medium tabular-nums text-[var(--text-muted)] whitespace-nowrap shrink-0"
          >
            {countDisplay}
          </span>
        </div>

        <button
          type="button"
          aria-label={`Quick add task to ${column.title}`}
          title={`Quick add to ${column.title}`}
          onClick={() => onOpenInlineAdd(column.id)}
          className="inline-flex items-center justify-center w-8 h-8 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] surface-transition focus-ring shrink-0"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="flex-1 flex flex-col gap-2.5 lg:overflow-y-auto pr-0.5">
        {tasks.length === 0 && !isInlineAddOpen && (
          <div className="py-8 px-3 text-center">
            <p className="type-sm text-[var(--text-muted)]">
              {isFiltered ? 'No matching tasks in this column.' : column.emptyHint}
            </p>
          </div>
        )}

        {tasks.map((task) => {
          const indicator =
            dropTargetTask && dropTargetTask.taskId === task.id
              ? dropTargetTask.position
              : null;

          return (
            <TaskCard
              key={task.id}
              task={task}
              isSelected={selectedTaskId === task.id}
              isDragging={draggingTaskId === task.id}
              dropIndicator={indicator}
              registerCardRef={registerCardRef}
              onSelect={onSelectTask}
              onOpenEdit={onOpenEdit}
              onMoveDirection={onMoveDirection}
              onDragStart={onDragStart}
              onDragEnd={onDragEnd}
              onDragOverCard={onDragOverCard}
              onDropOnCard={onDropOnCard}
            />
          );
        })}

        {isInlineAddOpen && (
          <form
            onSubmit={handleSubmit}
            aria-label={`Quick add task to ${column.title}`}
            className="rounded-lg border border-[var(--accent)] bg-[var(--bg-surface)] p-3.5"
          >
            <label htmlFor={`quick-add-${column.id}`} className="sr-only">
              Task title for {column.title}
            </label>
            <input
              ref={inputRef}
              id={`quick-add-${column.id}`}
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault();
                  onCloseInlineAdd();
                }
              }}
              placeholder="Write a task title..."
              className="w-full type-body text-[var(--text-primary)] placeholder:text-[var(--text-muted)] bg-transparent focus:outline-none"
            />

            {error && (
              <p role="alert" className="mt-1.5 type-sm font-medium text-[var(--priority-urgent)]">
                {error}
              </p>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <label htmlFor={`quick-priority-${column.id}`} className="sr-only">
                Priority
              </label>
              <select
                id={`quick-priority-${column.id}`}
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
                className="type-sm font-medium text-[var(--text-secondary)] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] rounded-md px-2 py-1 focus-ring"
              >
                <option value="urgent">Urgent</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>

              <label htmlFor={`quick-due-${column.id}`} className="sr-only">
                Due date
              </label>
              <input
                id={`quick-due-${column.id}`}
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="type-sm tabular-nums text-[var(--text-secondary)] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] rounded-md px-2 py-1 focus-ring"
              />
            </div>

            <div className="mt-3 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onCloseInlineAdd}
                className="px-3 py-1.5 rounded-md type-sm font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] surface-transition focus-ring whitespace-nowrap shrink-0"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-md type-sm font-semibold text-white bg-[var(--accent)] hover:bg-[var(--accent-hover)] surface-transition focus-ring whitespace-nowrap shrink-0"
              >
                Add task
              </button>
            </div>
          </form>
        )}
        {!isInlineAddOpen && (
          <button
            type="button"
            onClick={() => onOpenInlineAdd(column.id)}
            className="mt-0.5 flex items-center gap-1.5 px-2.5 py-2 rounded-lg type-sm font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] surface-transition focus-ring text-left whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Add task</span>
          </button>
        )}
      </div>
    </section>
  );
}
