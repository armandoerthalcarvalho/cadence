import type { RefObject } from 'react';
import { Bell, Download, Keyboard, Plus, Search, Upload, X } from 'lucide-react';
import type { DueFilter, FilterState, PriorityFilter } from '../types/kanban';

interface HeaderToolbarProps {
  searchInputRef: RefObject<HTMLInputElement | null>;
  filter: FilterState;
  visibleCount: number;
  totalCount: number;
  activeReminderCount: number;
  isFiltered: boolean;
  onFilterChange: (next: Partial<FilterState>) => void;
  onResetFilters: () => void;
  onOpenNewTask: () => void;
  onOpenShortcuts: () => void;
  onOpenExport: () => void;
  onOpenImport: () => void;
  onOpenReminders: () => void;
}

const PRIORITY_FILTERS: Array<{ value: PriorityFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'urgent', label: 'Urgent' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];

export function HeaderToolbar({
  searchInputRef,
  filter,
  visibleCount,
  totalCount,
  activeReminderCount,
  isFiltered,
  onFilterChange,
  onResetFilters,
  onOpenNewTask,
  onOpenShortcuts,
  onOpenExport,
  onOpenImport,
  onOpenReminders,
}: HeaderToolbarProps) {
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-4 xl:gap-5 min-w-0">
            <h1 className="font-display text-[1.375rem] leading-none font-bold tracking-[-0.03em] text-[var(--text-primary)] whitespace-nowrap shrink-0">
              Cadence
            </h1>

            <div className="hidden lg:flex items-center gap-2.5 min-w-0">
              <div className="relative w-44 xl:w-56">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
                <label htmlFor="desktop-task-search" className="sr-only">
                  Search tasks
                </label>
                <input
                  ref={searchInputRef}
                  id="desktop-task-search"
                  type="search"
                  value={filter.query}
                  onChange={(e) => onFilterChange({ query: e.target.value })}
                  placeholder="Search tasks (press /)"
                  className="w-full h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pl-9 pr-8 type-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:bg-[var(--bg-surface)] focus:border-[var(--accent)] focus:outline-none surface-transition"
                />
                {filter.query && (
                  <button
                    type="button"
                    aria-label="Clear search query"
                    onClick={() => onFilterChange({ query: '' })}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] focus-ring"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div
                role="radiogroup"
                aria-label="Filter by priority"
                className="inline-flex items-center rounded-lg bg-[var(--bg-control)] p-0.5 shrink-0"
              >
                {PRIORITY_FILTERS.map((item) => {
                  const active = filter.priority === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => onFilterChange({ priority: item.value })}
                      className={`px-2.5 py-1.5 rounded-md type-sm font-medium surface-transition focus-ring whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              <label htmlFor="desktop-due-filter" className="sr-only">
                Filter by due date
              </label>
              <select
                id="desktop-due-filter"
                value={filter.due}
                onChange={(e) => onFilterChange({ due: e.target.value as DueFilter })}
                className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] pl-3 pr-7 type-sm font-medium text-[var(--text-secondary)] focus-ring shrink-0"
              >
                <option value="all">Any due date</option>
                <option value="overdue">Overdue</option>
                <option value="today">Due today</option>
                <option value="upcoming">Upcoming</option>
                <option value="none">No due date</option>
              </select>

              {isFiltered && (
                <button
                  type="button"
                  onClick={onResetFilters}
                  className="type-sm font-medium text-[var(--accent)] hover:underline whitespace-nowrap shrink-0 focus-ring rounded px-1"
                >
                  Reset ({visibleCount}/{totalCount})
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenReminders}
              aria-label={
                activeReminderCount > 0
                  ? `Reminders (${activeReminderCount} scheduled)`
                  : 'Reminders'
              }
              title="Reminders & notifications"
              className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-2 rounded-lg type-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] surface-transition focus-ring whitespace-nowrap shrink-0"
            >
              <Bell className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden xl:inline">Reminders</span>
              {activeReminderCount > 0 && (
                <span className="tabular-nums text-[var(--accent)] font-semibold">
                  {activeReminderCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenExport}
              aria-label="Export JSON"
              title="Export board as JSON"
              className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-2 rounded-lg type-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] surface-transition focus-ring whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden xl:inline">Export</span>
            </button>

            <button
              type="button"
              onClick={onOpenImport}
              aria-label="Import JSON"
              title="Import board from JSON"
              className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-2 rounded-lg type-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] surface-transition focus-ring whitespace-nowrap shrink-0"
            >
              <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden xl:inline">Import</span>
            </button>

            <button
              type="button"
              onClick={onOpenShortcuts}
              aria-label="Keyboard shortcuts"
              title="Keyboard shortcuts (?)"
              className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg type-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] surface-transition focus-ring whitespace-nowrap shrink-0"
            >
              <Keyboard className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden xl:inline">Shortcuts</span>
            </button>

            <button
              type="button"
              onClick={onOpenNewTask}
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg type-body font-semibold text-white bg-[var(--accent)] hover:bg-[var(--accent-hover)] surface-transition focus-ring whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>New task</span>
            </button>
          </div>
        </div>
      </header>

      {/* Non-sticky mobile filter controls to keep mobile sticky header compact */}
      <div className="lg:hidden border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 space-y-2.5">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <label htmlFor="mobile-task-search" className="sr-only">
            Search tasks
          </label>
          <input
            id="mobile-task-search"
            type="search"
            value={filter.query}
            onChange={(e) => onFilterChange({ query: e.target.value })}
            placeholder="Search tasks..."
            className="w-full h-11 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pl-9 pr-9 type-body text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:bg-[var(--bg-surface)] focus:border-[var(--accent)] focus:outline-none surface-transition"
          />
          {filter.query && (
            <button
              type="button"
              aria-label="Clear mobile search query"
              onClick={() => onFilterChange({ query: '' })}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] focus-ring"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="mobile-priority-filter" className="sr-only">
              Filter by priority
            </label>
            <select
              id="mobile-priority-filter"
              value={filter.priority}
              onChange={(e) =>
                onFilterChange({ priority: e.target.value as PriorityFilter })
              }
              className="w-full h-11 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 type-sm font-medium text-[var(--text-secondary)] focus-ring"
            >
              <option value="all">All priorities</option>
              <option value="urgent">Urgent priority</option>
              <option value="high">High priority</option>
              <option value="medium">Medium priority</option>
              <option value="low">Low priority</option>
            </select>
          </div>

          <div>
            <label htmlFor="mobile-due-filter" className="sr-only">
              Filter by due date
            </label>
            <select
              id="mobile-due-filter"
              value={filter.due}
              onChange={(e) => onFilterChange({ due: e.target.value as DueFilter })}
              className="w-full h-11 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 type-sm font-medium text-[var(--text-secondary)] focus-ring"
            >
              <option value="all">Any due date</option>
              <option value="overdue">Overdue</option>
              <option value="today">Due today</option>
              <option value="upcoming">Upcoming</option>
              <option value="none">No due date</option>
            </select>
          </div>
        </div>

        {isFiltered && (
          <div className="flex items-center justify-between pt-0.5 type-sm">
            <span className="tabular-nums text-[var(--text-muted)]">
              Showing {visibleCount} of {totalCount} tasks
            </span>
            <button
              type="button"
              onClick={onResetFilters}
              className="font-semibold text-[var(--accent)] hover:underline focus-ring rounded px-1"
            >
              Reset filters
            </button>
          </div>
        )}
      </div>
    </>
  );
}
