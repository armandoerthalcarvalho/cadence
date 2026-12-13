export type ColumnId = 'backlog' | 'today' | 'in_progress' | 'done';

export type Priority = 'urgent' | 'high' | 'medium' | 'low';

export type PriorityFilter = 'all' | Priority;

export type DueFilter = 'all' | 'overdue' | 'today' | 'upcoming' | 'none';

export interface ColumnDefinition {
  id: ColumnId;
  title: string;
  shortcutKey: string;
  emptyHint: string;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  columnId: ColumnId;
  priority: Priority;
  dueDate: string | null; // YYYY-MM-DD in local time, or null
  reminderAt: string | null; // YYYY-MM-DDTHH:mm in local time or ISO, or null
  reminderNotifiedAt: string | null; // ISO timestamp when browser notification fired
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface TaskDraft {
  title: string;
  description: string;
  columnId: ColumnId;
  priority: Priority;
  dueDate: string | null;
  reminderAt?: string | null;
}

export interface BoardExportPayload {
  app: 'Cadence';
  version: 1;
  exportedAt: string;
  tasks: Task[];
}

export interface ImportSummary {
  total: number;
  byColumn: Record<ColumnId, number>;
  withReminders: number;
}

export interface FilterState {
  query: string;
  priority: PriorityFilter;
  due: DueFilter;
}

export type DueDateStatus = 'overdue' | 'today' | 'tomorrow' | 'upcoming' | 'completed' | 'none';
