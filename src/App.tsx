import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DragEvent } from 'react';
import { Bell, Clock, RotateCcw, X } from 'lucide-react';
import { ExportModal } from './components/ExportModal';
import { HeaderToolbar } from './components/HeaderToolbar';
import { ImportModal } from './components/ImportModal';
import { KanbanColumn } from './components/KanbanColumn';
import { RemindersModal } from './components/RemindersModal';
import { ShortcutsModal } from './components/ShortcutsModal';
import { TaskModal } from './components/TaskModal';
import type { ColumnId, FilterState, Task, TaskDraft } from './types/kanban';
import {
  COLUMNS,
  COLUMN_ORDER,
  createTask,
  cyclePriority,
  filterTasks,
  formatReminderLabel,
  getAdjacentTaskId,
  getDueReminders,
  getTasksByColumn,
  isLocalStorageAvailable,
  loadTasksFromStorage,
  markTasksNotified,
  moveTask,
  moveTaskByDirection,
  normalizeColumnOrders,
  saveTasksToStorage,
  snoozeTaskReminder,
  toggleTaskDone,
  updateTask,
} from './utils/kanban';

interface UndoPayload {
  task: Task;
  previousTasks: Task[];
}

const DEFAULT_FILTER: FilterState = {
  query: '',
  priority: 'all',
  due: 'all',
};

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return false;
}

export default function App() {
  const [tasks, setTasks] = useState<Task[]>(() => loadTasksFromStorage());
  const [filter, setFilter] = useState<FilterState>(DEFAULT_FILTER);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [mobileColumnId, setMobileColumnId] = useState<ColumnId>('today');
  const [inlineAddColumn, setInlineAddColumn] = useState<ColumnId | null>(null);
  const [modalState, setModalState] = useState<
    | { open: false }
    | { open: true; mode: 'create'; initialColumnId: ColumnId; task: null }
    | { open: true; mode: 'edit'; initialColumnId: ColumnId; task: Task }
  >({ open: false });
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [remindersOpen, setRemindersOpen] = useState(false);
  const [undoState, setUndoState] = useState<UndoPayload | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [activeReminderAlerts, setActiveReminderAlerts] = useState<Task[]>([]);
  const [storageReady] = useState<boolean>(() => isLocalStorageAvailable());
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? window.Notification.permission
      : 'unsupported'
  );
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  // Drag-and-drop state
  const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<ColumnId | null>(null);
  const [dropTargetTask, setDropTargetTask] = useState<{
    taskId: string;
    position: 'before' | 'after';
  } | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const cardRefs = useRef<Map<string, HTMLElement>>(new Map());
  const undoTimerRef = useRef<number | null>(null);
  const statusTimerRef = useRef<number | null>(null);

  useEffect(() => {
    saveTasksToStorage(tasks);
  }, [tasks]);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
      }
      if (statusTimerRef.current !== null) {
        window.clearTimeout(statusTimerRef.current);
      }
    };
  }, []);

  const announce = useCallback((message: string) => {
    setLiveAnnouncement('');
    window.requestAnimationFrame(() => {
      setLiveAnnouncement(message);
    });
  }, []);

  const registerCardRef = useCallback((taskId: string, el: HTMLElement | null) => {
    if (el) {
      cardRefs.current.set(taskId, el);
    } else {
      cardRefs.current.delete(taskId);
    }
  }, []);

  const focusCard = useCallback((taskId: string | null) => {
    if (!taskId) return;
    setSelectedTaskId(taskId);
    window.requestAnimationFrame(() => {
      const el = cardRefs.current.get(taskId);
      if (el) {
        el.focus({ preventScroll: false });
      }
    });
  }, []);

  const isFiltered =
    filter.query.trim().length > 0 ||
    filter.priority !== 'all' ||
    filter.due !== 'all';

  const visibleTasks = useMemo(() => filterTasks(tasks, filter), [tasks, filter]);

  const tasksByColumn = useMemo(() => {
    const map: Record<ColumnId, Task[]> = {
      backlog: [],
      today: [],
      in_progress: [],
      done: [],
    };
    for (const col of COLUMN_ORDER) {
      map[col] = getTasksByColumn(visibleTasks, col);
    }
    return map;
  }, [visibleTasks]);

  const totalByColumn = useMemo(() => {
    const counts: Record<ColumnId, number> = {
      backlog: 0,
      today: 0,
      in_progress: 0,
      done: 0,
    };
    for (const task of tasks) {
      counts[task.columnId] += 1;
    }
    return counts;
  }, [tasks]);

  const activeColumnId: ColumnId = useMemo(() => {
    const selected = selectedTaskId
      ? tasks.find((t) => t.id === selectedTaskId)
      : undefined;
    return selected?.columnId ?? mobileColumnId;
  }, [selectedTaskId, tasks, mobileColumnId]);

  const handleFilterChange = useCallback((patch: Partial<FilterState>) => {
    setFilter((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleResetFilters = useCallback(() => {
    setFilter(DEFAULT_FILTER);
    announce('Filters cleared.');
  }, [announce]);

  const showStatusToast = useCallback((message: string) => {
    setStatusMessage(message);
    if (statusTimerRef.current !== null) {
      window.clearTimeout(statusTimerRef.current);
    }
    statusTimerRef.current = window.setTimeout(() => {
      setStatusMessage(null);
    }, 4500);
  }, []);

  const requestNotificationPermission = useCallback(async (): Promise<
    NotificationPermission | 'unsupported'
  > => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotificationPermission('unsupported');
      return 'unsupported';
    }
    try {
      const result = await window.Notification.requestPermission();
      setNotificationPermission(result);
      if (result === 'granted') {
        showStatusToast('Browser notifications enabled for task reminders.');
      } else if (result === 'denied') {
        showStatusToast('Browser notifications blocked. In-app reminder banners remain active.');
      }
      return result;
    } catch {
      return notificationPermission;
    }
  }, [notificationPermission, showStatusToast]);

  const dispatchBrowserNotification = useCallback(
    (task: Task, bodyText: string) => {
      if (
        typeof window === 'undefined' ||
        !('Notification' in window) ||
        window.Notification.permission !== 'granted'
      ) {
        return;
      }
      try {
        const notification = new window.Notification(`Reminder: ${task.title}`, {
          body: bodyText,
          tag: `cadence-reminder-${task.id}`,
        });
        notification.onclick = () => {
          window.focus();
          setMobileColumnId(task.columnId);
          focusCard(task.id);
          notification.close();
        };
      } catch {
        // Ignore browser-specific Notification constructor errors in restricted contexts.
      }
    },
    [focusCard]
  );

  const sendTestNotification = useCallback(() => {
    if (
      typeof window === 'undefined' ||
      !('Notification' in window) ||
      window.Notification.permission !== 'granted'
    ) {
      showStatusToast('Enable browser notifications first to send a test alert.');
      return;
    }
    try {
      new window.Notification('Cadence reminder check', {
        body: 'Browser notifications are active for your scheduled task reminders.',
        tag: 'cadence-test-notification',
      });
      showStatusToast('Sent a test browser notification.');
    } catch {
      showStatusToast('Could not dispatch browser notification in this browser context.');
    }
  }, [showStatusToast]);

  const checkAndTriggerReminders = useCallback(() => {
    const now = new Date();
    const dueTasks = getDueReminders(tasks, now);
    if (dueTasks.length === 0) return;

    const dueIds = dueTasks.map((t) => t.id);
    setTasks((prev) => markTasksNotified(prev, dueIds, now));

    for (const task of dueTasks) {
      const colName = COLUMNS.find((c) => c.id === task.columnId)?.title ?? task.columnId;
      const body = task.description
        ? `${colName} · ${task.description}`
        : `Scheduled in ${colName}`;
      dispatchBrowserNotification(task, body);
    }

    setActiveReminderAlerts((prev) => {
      const existingIds = new Set(prev.map((t) => t.id));
      const additions = dueTasks.filter((t) => !existingIds.has(t.id));
      return additions.length > 0 ? [...additions, ...prev] : prev;
    });

    announce(
      dueTasks.length === 1
        ? `Reminder due: ${dueTasks[0].title}`
        : `${dueTasks.length} task reminders are due.`
    );
  }, [announce, dispatchBrowserNotification, tasks]);

  useEffect(() => {
    checkAndTriggerReminders();
    const intervalId = window.setInterval(checkAndTriggerReminders, 5000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkAndTriggerReminders();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [checkAndTriggerReminders]);

  const activeReminderCount = useMemo(
    () =>
      tasks.filter(
        (t) => t.columnId !== 'done' && t.reminderAt !== null && !t.reminderNotifiedAt
      ).length,
    [tasks]
  );

  const handleOpenNewTask = useCallback(
    (columnId?: ColumnId) => {
      setInlineAddColumn(null);
      setShortcutsOpen(false);
      setExportOpen(false);
      setImportOpen(false);
      setRemindersOpen(false);
      setModalState({
        open: true,
        mode: 'create',
        initialColumnId: columnId ?? activeColumnId,
        task: null,
      });
    },
    [activeColumnId]
  );

  const handleOpenEdit = useCallback((task: Task) => {
    setInlineAddColumn(null);
    setShortcutsOpen(false);
    setExportOpen(false);
    setImportOpen(false);
    setRemindersOpen(false);
    setSelectedTaskId(task.id);
    setModalState({
      open: true,
      mode: 'edit',
      initialColumnId: task.columnId,
      task,
    });
  }, []);

  const handleImportReplace = useCallback(
    (importedTasks: Task[]) => {
      setTasks(importedTasks);
      saveTasksToStorage(importedTasks);
      setFilter(DEFAULT_FILTER);
      setActiveReminderAlerts([]);
      setUndoState(null);
      const firstId = importedTasks[0]?.id ?? null;
      setSelectedTaskId(firstId);
      showStatusToast(`Imported ${importedTasks.length} tasks and replaced board data.`);
      announce(`Imported ${importedTasks.length} tasks.`);
    },
    [announce, showStatusToast]
  );

  const handleSnoozeReminder = useCallback(
    (taskId: string, minutes: number) => {
      setTasks((prev) => snoozeTaskReminder(prev, taskId, minutes));
      setActiveReminderAlerts((prev) => prev.filter((t) => t.id !== taskId));
      showStatusToast(`Snoozed reminder by ${minutes} minutes.`);
    },
    [showStatusToast]
  );

  const handleClearReminder = useCallback(
    (taskId: string) => {
      setTasks((prev) => {
        const res = updateTask(prev, taskId, { reminderAt: null });
        return 'error' in res ? prev : res.tasks;
      });
      setActiveReminderAlerts((prev) => prev.filter((t) => t.id !== taskId));
      showStatusToast('Reminder cleared.');
    },
    [showStatusToast]
  );

  const handleSaveTask = useCallback(
    (draft: TaskDraft, taskId?: string): string | null => {
      if (taskId) {
        let errorMsg: string | null = null;
        setTasks((prev) => {
          const result = updateTask(prev, taskId, draft);
          if ('error' in result) {
            errorMsg = result.error;
            return prev;
          }
          setMobileColumnId(result.updated.columnId);
          return result.tasks;
        });
        if (!errorMsg) {
          focusCard(taskId);
          announce(`Updated '${draft.title.trim()}'.`);
        }
        return errorMsg;
      }

      let errorMsg: string | null = null;
      let createdId: string | null = null;
      setTasks((prev) => {
        const result = createTask(prev, draft);
        if ('error' in result) {
          errorMsg = result.error;
          return prev;
        }
        createdId = result.created.id;
        setMobileColumnId(result.created.columnId);
        return result.tasks;
      });

      if (!errorMsg && createdId) {
        focusCard(createdId);
        announce(`Created '${draft.title.trim()}'.`);
      }
      return errorMsg;
    },
    [announce, focusCard]
  );

  const handleQuickCreate = useCallback(
    (draft: TaskDraft): boolean => {
      let createdId: string | null = null;
      setTasks((prev) => {
        const result = createTask(prev, draft);
        if ('error' in result) return prev;
        createdId = result.created.id;
        return result.tasks;
      });
      if (createdId) {
        setSelectedTaskId(createdId);
        setMobileColumnId(draft.columnId);
        announce(`Added '${draft.title.trim()}'.`);
        return true;
      }
      return false;
    },
    [announce]
  );

  const handleDeleteTask = useCallback(
    (taskId: string) => {
      const target = tasks.find((t) => t.id === taskId);
      if (!target) return;

      const previousTasks = tasks;
      const nextTasks = normalizeColumnOrders(tasks.filter((t) => t.id !== taskId));
      setTasks(nextTasks);

      const nextVisible = filterTasks(nextTasks, filter);
      const fallbackId = getAdjacentTaskId(nextVisible, null, 'down');
      setSelectedTaskId(fallbackId);

      setUndoState({ task: target, previousTasks });
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
      }
      undoTimerRef.current = window.setTimeout(() => {
        setUndoState(null);
      }, 6500);

      announce(`Deleted '${target.title}'. Press Command or Control Z to undo.`);
    },
    [announce, filter, tasks]
  );

  const handleUndoDelete = useCallback(() => {
    if (!undoState) return;
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    const restored = undoState.task;
    setTasks(undoState.previousTasks);
    setUndoState(null);
    setMobileColumnId(restored.columnId);
    focusCard(restored.id);
    announce(`Restored '${restored.title}'.`);
  }, [announce, focusCard, undoState]);

  const handleMoveDirection = useCallback(
    (taskId: string, direction: 'left' | 'right' | 'up' | 'down') => {
      const current = tasks.find((t) => t.id === taskId);
      if (!current) return;
      const nextTasks = moveTaskByDirection(tasks, taskId, direction);
      const moved = nextTasks.find((t) => t.id === taskId);
      if (!moved) return;

      setTasks(nextTasks);
      setMobileColumnId(moved.columnId);
      focusCard(taskId);

      const colTitle =
        COLUMNS.find((c) => c.id === moved.columnId)?.title ?? moved.columnId;
      announce(`Moved '${moved.title}' to ${colTitle}.`);
    },
    [announce, focusCard, tasks]
  );

  const handleMoveToColumn = useCallback(
    (taskId: string, columnId: ColumnId) => {
      const current = tasks.find((t) => t.id === taskId);
      if (!current || current.columnId === columnId) return;
      setTasks((prev) => moveTask(prev, taskId, columnId));
      setMobileColumnId(columnId);
      focusCard(taskId);
      const colTitle = COLUMNS.find((c) => c.id === columnId)?.title ?? columnId;
      announce(`Moved '${current.title}' to ${colTitle}.`);
    },
    [announce, focusCard, tasks]
  );

  // Global keyboard handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setModalState({ open: false });
        setShortcutsOpen(false);
        setExportOpen(false);
        setImportOpen(false);
        setRemindersOpen(false);
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !isEditableElement(e.target)) {
        if (undoState) {
          e.preventDefault();
          handleUndoDelete();
        }
        return;
      }

      if (modalState.open || shortcutsOpen || exportOpen || importOpen || remindersOpen) {
        return;
      }

      if (e.target === searchInputRef.current && e.key === 'Escape') {
        e.preventDefault();
        if (filter.query) {
          setFilter((prev) => ({ ...prev, query: '' }));
        }
        searchInputRef.current?.blur();
        if (selectedTaskId) {
          focusCard(selectedTaskId);
        }
        return;
      }

      if (isEditableElement(e.target)) {
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) {
        return;
      }

      if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        return;
      }

      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
        return;
      }

      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        handleOpenNewTask();
        return;
      }

      if (e.key === 'Escape' && selectedTaskId) {
        e.preventDefault();
        setSelectedTaskId(null);
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        return;
      }

      if (e.key === 'q' || e.key === 'Q') {
        e.preventDefault();
        setInlineAddColumn(activeColumnId);
        return;
      }

      const activeSelected =
        selectedTaskId && visibleTasks.some((t) => t.id === selectedTaskId)
          ? selectedTaskId
          : null;

      if (e.shiftKey) {
        if (!activeSelected) return;
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          handleMoveDirection(activeSelected, 'left');
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          handleMoveDirection(activeSelected, 'right');
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          handleMoveDirection(activeSelected, 'up');
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          handleMoveDirection(activeSelected, 'down');
        }
        return;
      }

      if (e.key === 'ArrowUp' || e.key === 'k') {
        e.preventDefault();
        focusCard(getAdjacentTaskId(visibleTasks, activeSelected, 'up'));
        return;
      }
      if (e.key === 'ArrowDown' || e.key === 'j') {
        e.preventDefault();
        focusCard(getAdjacentTaskId(visibleTasks, activeSelected, 'down'));
        return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'h') {
        e.preventDefault();
        focusCard(getAdjacentTaskId(visibleTasks, activeSelected, 'left'));
        return;
      }
      if (e.key === 'ArrowRight' || e.key === 'l') {
        e.preventDefault();
        focusCard(getAdjacentTaskId(visibleTasks, activeSelected, 'right'));
        return;
      }

      if (!activeSelected) return;

      if (e.key === '1') {
        e.preventDefault();
        handleMoveToColumn(activeSelected, 'backlog');
      } else if (e.key === '2') {
        e.preventDefault();
        handleMoveToColumn(activeSelected, 'today');
      } else if (e.key === '3') {
        e.preventDefault();
        handleMoveToColumn(activeSelected, 'in_progress');
      } else if (e.key === '4') {
        e.preventDefault();
        handleMoveToColumn(activeSelected, 'done');
      } else if (e.key === 'e' || e.key === 'E') {
        e.preventDefault();
        const task = tasks.find((t) => t.id === activeSelected);
        if (task) handleOpenEdit(task);
      } else if (e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        const task = tasks.find((t) => t.id === activeSelected);
        if (task) {
          setTasks((prev) => toggleTaskDone(prev, activeSelected));
          focusCard(activeSelected);
          announce(
            task.columnId === 'done'
              ? `Moved '${task.title}' back to Today.`
              : `Marked '${task.title}' done.`
          );
        }
      } else if (e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        const task = tasks.find((t) => t.id === activeSelected);
        if (task) {
          const nextPriority = cyclePriority(task.priority);
          setTasks((prev) => {
            const res = updateTask(prev, activeSelected, { priority: nextPriority });
            return 'error' in res ? prev : res.tasks;
          });
          announce(`Set '${task.title}' priority to ${nextPriority}.`);
        }
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        handleDeleteTask(activeSelected);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeColumnId,
    announce,
    exportOpen,
    filter.query,
    focusCard,
    handleDeleteTask,
    handleMoveDirection,
    handleMoveToColumn,
    handleOpenEdit,
    handleOpenNewTask,
    handleUndoDelete,
    importOpen,
    modalState.open,
    remindersOpen,
    selectedTaskId,
    shortcutsOpen,
    tasks,
    undoState,
    visibleTasks,
  ]);

  // Drag-and-drop handlers
  const handleDragStart = useCallback((e: DragEvent<HTMLElement>, taskId: string) => {
    setDraggingTaskId(taskId);
    setSelectedTaskId(taskId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', taskId);
  }, []);

  const handleDragEnd = useCallback(() => {
    setDraggingTaskId(null);
    setDragOverColumn(null);
    setDropTargetTask(null);
  }, []);

  const handleDragOverColumn = useCallback(
    (e: DragEvent<HTMLElement>, columnId: ColumnId) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      if (dragOverColumn !== columnId) {
        setDragOverColumn(columnId);
      }
    },
    [dragOverColumn]
  );

  const handleDragOverCard = useCallback(
    (e: DragEvent<HTMLElement>, taskId: string) => {
      e.preventDefault();
      e.stopPropagation();
      e.dataTransfer.dropEffect = 'move';
      const activeDragId = draggingTaskId || e.dataTransfer.getData('text/plain');
      if (activeDragId === taskId) {
        setDropTargetTask(null);
        return;
      }

      const rect = e.currentTarget.getBoundingClientRect();
      const midpoint = rect.top + rect.height / 2;
      const position: 'before' | 'after' = e.clientY < midpoint ? 'before' : 'after';

      const targetTask = tasks.find((t) => t.id === taskId);
      if (targetTask) {
        setDragOverColumn(targetTask.columnId);
      }
      setDropTargetTask((prev) =>
        prev?.taskId === taskId && prev.position === position
          ? prev
          : { taskId, position }
      );
    },
    [draggingTaskId, tasks]
  );

  const handleDropOnCard = useCallback(
    (e: DragEvent<HTMLElement>, targetTaskId: string) => {
      e.preventDefault();
      e.stopPropagation();
      const sourceTaskId = draggingTaskId || e.dataTransfer.getData('text/plain');
      if (!sourceTaskId || sourceTaskId === targetTaskId) {
        handleDragEnd();
        return;
      }

      const targetTask = tasks.find((t) => t.id === targetTaskId);
      if (!targetTask) {
        handleDragEnd();
        return;
      }

      const colTasks = getTasksByColumn(
        tasks.filter((t) => t.id !== sourceTaskId),
        targetTask.columnId
      );
      const baseIndex = colTasks.findIndex((t) => t.id === targetTaskId);
      const insertIndex =
        baseIndex === -1
          ? colTasks.length
          : dropTargetTask?.position === 'after'
            ? baseIndex + 1
            : baseIndex;

      setTasks((prev) => moveTask(prev, sourceTaskId, targetTask.columnId, insertIndex));
      setSelectedTaskId(sourceTaskId);
      const colTitle =
        COLUMNS.find((c) => c.id === targetTask.columnId)?.title ?? targetTask.columnId;
      announce(`Moved task to ${colTitle}.`);
      handleDragEnd();
    },
    [announce, draggingTaskId, dropTargetTask, handleDragEnd, tasks]
  );

  const handleDropOnColumn = useCallback(
    (e: DragEvent<HTMLElement>, columnId: ColumnId) => {
      e.preventDefault();
      const sourceTaskId = draggingTaskId || e.dataTransfer.getData('text/plain');
      if (!sourceTaskId) {
        handleDragEnd();
        return;
      }

      setTasks((prev) => moveTask(prev, sourceTaskId, columnId));
      setSelectedTaskId(sourceTaskId);
      const colTitle = COLUMNS.find((c) => c.id === columnId)?.title ?? columnId;
      announce(`Moved task to ${colTitle}.`);
      handleDragEnd();
    },
    [announce, draggingTaskId, handleDragEnd]
  );

  return (
    <div className="min-h-dvh lg:h-dvh flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <HeaderToolbar
        searchInputRef={searchInputRef}
        filter={filter}
        visibleCount={visibleTasks.length}
        totalCount={tasks.length}
        activeReminderCount={activeReminderCount}
        isFiltered={isFiltered}
        onFilterChange={handleFilterChange}
        onResetFilters={handleResetFilters}
        onOpenNewTask={() => handleOpenNewTask()}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onOpenExport={() => setExportOpen(true)}
        onOpenImport={() => setImportOpen(true)}
        onOpenReminders={() => setRemindersOpen(true)}
      />

      {!storageReady && (
        <div
          role="status"
          className="border-b border-[#fecaca] bg-[#fef2f2] px-4 py-2 text-center type-sm text-[var(--priority-urgent)]"
        >
          Browser localStorage is unavailable in this session. Export JSON to save your changes.
        </div>
      )}

      {/* Mobile column tab bar */}
      <nav
        aria-label="Board columns"
        className="lg:hidden px-4 pt-3 pb-1"
      >
        <div
          role="tablist"
          aria-label="Select Kanban column"
          className="grid grid-cols-4 rounded-lg bg-[var(--bg-control)] p-1 gap-1"
        >
          {COLUMNS.map((col) => {
            const active = mobileColumnId === col.id;
            const count = tasksByColumn[col.id].length;
            return (
              <button
                key={col.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMobileColumnId(col.id)}
                className={`min-h-[44px] px-1.5 py-2 rounded-md type-sm font-semibold text-center surface-transition focus-ring flex flex-col items-center justify-center leading-tight ${
                  active
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span className="truncate max-w-full">{col.title}</span>
                <span className="tabular-nums text-[var(--text-muted)] font-medium">
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <main className="flex-1 min-h-0 mx-auto w-full max-w-[1600px] px-4 sm:px-6 py-4 flex flex-col">
        {isFiltered && visibleTasks.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center rounded-xl bg-[var(--bg-column)] px-6 py-16 text-center">
            <h2 className="font-display type-heading font-semibold text-[var(--text-primary)]">
              No tasks match your current filter
            </h2>
            <p className="mt-2 type-body text-[var(--text-muted)] max-w-md">
              Try a different search keyword, priority level, or due date window.
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-5 px-4 py-2 rounded-lg type-body font-semibold text-white bg-[var(--accent)] hover:bg-[var(--accent-hover)] surface-transition focus-ring"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-4 gap-4">
            {COLUMNS.map((column) => (
              <div
                key={column.id}
                className={`min-h-0 ${
                  mobileColumnId === column.id ? 'block' : 'hidden lg:block'
                }`}
              >
                <KanbanColumn
                  column={column}
                  tasks={tasksByColumn[column.id]}
                  totalColumnCount={totalByColumn[column.id]}
                  isFiltered={isFiltered}
                  selectedTaskId={selectedTaskId}
                  draggingTaskId={draggingTaskId}
                  isColumnDropTarget={dragOverColumn === column.id}
                  dropTargetTask={dropTargetTask}
                  isInlineAddOpen={inlineAddColumn === column.id}
                  onOpenInlineAdd={(colId) => setInlineAddColumn(colId)}
                  onCloseInlineAdd={() => setInlineAddColumn(null)}
                  onQuickCreate={handleQuickCreate}
                  registerCardRef={registerCardRef}
                  onSelectTask={(taskId) => setSelectedTaskId(taskId)}
                  onOpenEdit={handleOpenEdit}
                  onMoveDirection={handleMoveDirection}
                  onDragStart={handleDragStart}
                  onDragEnd={handleDragEnd}
                  onDragOverColumn={handleDragOverColumn}
                  onDropOnColumn={handleDropOnColumn}
                  onDragOverCard={handleDragOverCard}
                  onDropOnCard={handleDropOnCard}
                />
              </div>
            ))}
          </div>
        )}
      </main>

      {modalState.open && (
        <TaskModal
          mode={modalState.mode}
          initialColumnId={modalState.initialColumnId}
          task={modalState.task}
          notificationPermission={notificationPermission}
          onRequestNotificationPermission={requestNotificationPermission}
          onClose={() => setModalState({ open: false })}
          onSave={handleSaveTask}
          onDelete={handleDeleteTask}
        />
      )}

      {shortcutsOpen && <ShortcutsModal onClose={() => setShortcutsOpen(false)} />}

      {exportOpen && (
        <ExportModal
          tasks={tasks}
          onClose={() => setExportOpen(false)}
          onExportComplete={(msg) => showStatusToast(msg)}
        />
      )}

      {importOpen && (
        <ImportModal
          currentTasks={tasks}
          onClose={() => setImportOpen(false)}
          onConfirmImport={handleImportReplace}
        />
      )}

      {remindersOpen && (
        <RemindersModal
          tasks={tasks}
          notificationPermission={notificationPermission}
          onRequestPermission={requestNotificationPermission}
          onSendTestNotification={sendTestNotification}
          onSnooze={handleSnoozeReminder}
          onClearReminder={handleClearReminder}
          onOpenTask={handleOpenEdit}
          onOpenNewTask={() => handleOpenNewTask()}
          onClose={() => setRemindersOpen(false)}
        />
      )}

      {activeReminderAlerts.length > 0 && (
        <div
          role="alert"
          aria-live="assertive"
          className="fixed bottom-5 right-5 z-40 w-[calc(100vw-2.5rem)] max-w-md space-y-2"
        >
          {activeReminderAlerts.slice(0, 3).map((alertTask) => (
            <div
              key={alertTask.id}
              className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 shadow-lg"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <Bell className="w-4 h-4 text-[var(--accent)] shrink-0 mt-1" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="type-sm font-semibold text-[var(--accent)]">
                      Task reminder due
                    </p>
                    <p className="type-body font-semibold text-[var(--text-primary)] truncate">
                      {alertTask.title}
                    </p>
                    <p className="type-sm tabular-nums text-[var(--text-muted)]">
                      {formatReminderLabel(alertTask.reminderAt, null)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={`Dismiss reminder for '${alertTask.title}'`}
                  onClick={() =>
                    setActiveReminderAlerts((prev) =>
                      prev.filter((t) => t.id !== alertTask.id)
                    )
                  }
                  className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] focus-ring shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => handleSnoozeReminder(alertTask.id, 15)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[var(--border-subtle)] type-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] surface-transition focus-ring whitespace-nowrap shrink-0"
                >
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Snooze 15m</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveReminderAlerts((prev) =>
                      prev.filter((t) => t.id !== alertTask.id)
                    );
                    handleOpenEdit(alertTask);
                  }}
                  className="px-3 py-1.5 rounded-md type-sm font-semibold text-white bg-[var(--accent)] hover:bg-[var(--accent-hover)] surface-transition focus-ring whitespace-nowrap shrink-0"
                >
                  Open task
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {undoState && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 flex items-center gap-4 rounded-lg bg-[#111827] text-white px-4 py-3 shadow-lg max-w-[calc(100vw-2rem)]"
        >
          <span className="type-sm truncate">
            Deleted &ldquo;{undoState.task.title}&rdquo;
          </span>
          <button
            type="button"
            onClick={handleUndoDelete}
            className="inline-flex items-center gap-1.5 type-sm font-semibold text-[#93c5fd] hover:text-white surface-transition focus-ring whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Undo</span>
          </button>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setUndoState(null)}
            className="p-1 rounded text-[#9ca3af] hover:text-white surface-transition focus-ring shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {!undoState && statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 rounded-lg bg-[#111827] text-white px-4 py-2.5 shadow-lg max-w-[calc(100vw-2rem)]"
        >
          <span className="type-sm truncate">{statusMessage}</span>
          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setStatusMessage(null)}
            className="p-1 rounded text-[#9ca3af] hover:text-white surface-transition focus-ring shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>
    </div>
  );
}
