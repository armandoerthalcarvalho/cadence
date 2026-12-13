import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import type { Task } from '../types/kanban';
import { formatLocalDateKey, serializeBoardJson, summarizeTasks } from '../utils/kanban';

interface ExportModalProps {
  tasks: Task[];
  onClose: () => void;
  onExportComplete: (message: string) => void;
}

export function ExportModal({ tasks, onClose, onExportComplete }: ExportModalProps) {
  const [copied, setCopied] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const downloadBtnRef = useRef<HTMLButtonElement | null>(null);

  const jsonString = useMemo(() => serializeBoardJson(tasks), [tasks]);
  const summary = useMemo(() => summarizeTasks(tasks), [tasks]);
  const filename = `cadence-board-${formatLocalDateKey(new Date())}.json`;

  useEffect(() => {
    downloadBtnRef.current?.focus();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(jsonString);
      setCopied(true);
      onExportComplete(`Copied ${summary.total} tasks as formatted JSON.`);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      onExportComplete('Copy failed. Use Download JSON instead.');
    }
  };

  const handleDownload = () => {
    const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setDownloaded(true);
    onExportComplete(`Exported ${summary.total} tasks to ${filename}.`);
  };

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
        aria-labelledby="export-modal-heading"
        className="w-full max-w-2xl rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl overflow-hidden flex flex-col max-h-[85vh]"
      >
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[var(--border-subtle)]">
          <h2
            id="export-modal-heading"
            className="font-display type-heading font-semibold text-[var(--text-primary)]"
          >
            Export board JSON
          </h2>
          <button
            type="button"
            aria-label="Close export dialog"
            onClick={onClose}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] surface-transition focus-ring"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4 overflow-y-auto">
          <div className="flex flex-wrap items-center justify-between gap-2 type-sm text-[var(--text-secondary)]">
            <p className="tabular-nums">
              {summary.total} tasks ({summary.byColumn.backlog} Backlog · {summary.byColumn.today} Today · {summary.byColumn.in_progress} In Progress · {summary.byColumn.done} Done)
            </p>
            <span className="tabular-nums text-[var(--text-muted)]">
              {filename}
            </span>
          </div>

          <div>
            <label
              htmlFor="export-json-preview"
              className="block type-sm font-semibold text-[var(--text-primary)] mb-1.5"
            >
              Formatted JSON preview
            </label>
            <textarea
              id="export-json-preview"
              readOnly
              value={jsonString}
              rows={12}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-3 type-sm tabular-nums text-[var(--text-primary)] focus-ring resize-y font-mono"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <span className="type-sm text-[var(--text-muted)]">
            {downloaded ? 'Download started.' : 'Includes columns, priorities, due dates, and reminders.'}
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--border-subtle)] type-body font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] surface-transition focus-ring whitespace-nowrap shrink-0"
            >
              {copied ? (
                <Check className="w-4 h-4 text-[var(--status-done)]" aria-hidden="true" />
              ) : (
                <Copy className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{copied ? 'Copied' : 'Copy JSON'}</span>
            </button>

            <button
              ref={downloadBtnRef}
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg type-body font-semibold text-white bg-[var(--accent)] hover:bg-[var(--accent-hover)] surface-transition focus-ring whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Download JSON</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
