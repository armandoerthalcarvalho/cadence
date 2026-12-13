import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

interface ShortcutsModalProps {
  onClose: () => void;
}

const SHORTCUT_GROUPS = [
  {
    title: 'Board navigation',
    items: [
      { keys: 'Arrow keys / H J K L', action: 'Move focus between tasks and columns' },
      { keys: '/ or Cmd/Ctrl + K', action: 'Focus instant search filter' },
      { keys: 'N', action: 'Open quick task creation modal' },
      { keys: 'Q', action: 'Open inline add in current column' },
      { keys: '?', action: 'Toggle keyboard shortcuts reference' },
    ],
  },
  {
    title: 'Selected task actions',
    items: [
      { keys: 'Shift + Left / Right', action: 'Move task to previous or next column' },
      { keys: 'Shift + Up / Down', action: 'Reorder task within its column' },
      { keys: '1 / 2 / 3 / 4', action: 'Send task to Backlog, Today, In Progress, or Done' },
      { keys: 'Enter or E', action: 'Open task details and edit' },
      { keys: 'P', action: 'Cycle priority level' },
      { keys: 'D', action: 'Toggle Done status' },
      { keys: 'Backspace or Delete', action: 'Delete task (undo with Cmd/Ctrl + Z)' },
    ],
  },
];

export function ShortcutsModal({ onClose }: ShortcutsModalProps) {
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
        aria-labelledby="shortcuts-modal-heading"
        className="w-full max-w-2xl rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl overflow-hidden"
      >
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[var(--border-subtle)]">
          <h2
            id="shortcuts-modal-heading"
            className="font-display type-heading font-semibold text-[var(--text-primary)]"
          >
            Keyboard shortcuts
          </h2>
          <button
            ref={closeBtnRef}
            type="button"
            aria-label="Close keyboard shortcuts"
            onClick={onClose}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] surface-transition focus-ring"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-6 py-5 grid grid-cols-1 md:grid-cols-2 gap-6">
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.title}>
              <h3 className="type-body font-semibold text-[var(--text-primary)] pb-2.5 border-b border-[var(--border-subtle)]">
                {group.title}
              </h3>
              <dl className="mt-3 space-y-2.5">
                {group.items.map((item) => (
                  <div
                    key={item.keys}
                    className="flex items-baseline justify-between gap-3"
                  >
                    <dt className="type-sm font-semibold tabular-nums text-[var(--text-primary)] whitespace-nowrap shrink-0">
                      {item.keys}
                    </dt>
                    <dd className="type-sm text-[var(--text-muted)] text-right">
                      {item.action}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
