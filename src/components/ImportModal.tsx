import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import { AlertTriangle, Download, FileUp, Upload, X } from 'lucide-react';
import type { ImportSummary, Task } from '../types/kanban';
import { formatLocalDateKey, parseImportJson, serializeBoardJson, summarizeTasks } from '../utils/kanban';

interface ImportModalProps {
  currentTasks: Task[];
  onClose: () => void;
  onConfirmImport: (tasks: Task[]) => void;
}

export function ImportModal({
  currentTasks,
  onClose,
  onConfirmImport,
}: ImportModalProps) {
  const [rawJson, setRawJson] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<'input' | 'confirm'>('input');
  const [parsedResult, setParsedResult] = useState<{
    tasks: Task[];
    summary: ImportSummary;
  } | null>(null);
  const [acknowledgedOverwrite, setAcknowledgedOverwrite] = useState(false);
  const [backupDownloaded, setBackupDownloaded] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const confirmCheckboxRef = useRef<HTMLInputElement | null>(null);

  const currentSummary = useMemo(() => summarizeTasks(currentTasks), [currentTasks]);

  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  useEffect(() => {
    if (step === 'confirm') {
      confirmCheckboxRef.current?.focus();
    }
  }, [step]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const readJsonFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setRawJson(content);
      setFileName(file.name);
      setError(null);
    };
    reader.onerror = () => {
      setError('Could not read the selected file.');
    };
    reader.readAsText(file);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) readJsonFile(file);
  };

  const handleFileDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) readJsonFile(file);
  };

  const handleReviewImport = () => {
    const result = parseImportJson(rawJson);
    if ('error' in result) {
      setError(result.error);
      textareaRef.current?.focus();
      return;
    }
    setError(null);
    setParsedResult(result);
    setAcknowledgedOverwrite(false);
    setStep('confirm');
  };

  const handleDownloadBackup = () => {
    const json = serializeBoardJson(currentTasks);
    const filename = `cadence-backup-${formatLocalDateKey(new Date())}.json`;
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setBackupDownloaded(true);
  };

  const handleConfirmOverwrite = () => {
    if (!parsedResult || !acknowledgedOverwrite) return;
    onConfirmImport(parsedResult.tasks);
    onClose();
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
        aria-labelledby="import-modal-heading"
        className="w-full max-w-2xl rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl overflow-hidden flex flex-col max-h-[88vh]"
      >
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[var(--border-subtle)]">
          <h2
            id="import-modal-heading"
            className="font-display type-heading font-semibold text-[var(--text-primary)]"
          >
            {step === 'input' ? 'Import board JSON' : 'Confirm board replacement'}
          </h2>
          <button
            type="button"
            aria-label="Close import dialog"
            onClick={onClose}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] surface-transition focus-ring"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {step === 'input' ? (
          <>
            <div className="px-6 py-5 space-y-4 overflow-y-auto">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingFile(true);
                }}
                onDragLeave={() => setIsDraggingFile(false)}
                onDrop={handleFileDrop}
                className={`rounded-lg border border-dashed p-4 text-center surface-transition ${
                  isDraggingFile
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-strong)] bg-[var(--bg-canvas)]'
                }`}
              >
                <input
                  ref={fileInputRef}
                  id="import-json-file"
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileChange}
                  className="sr-only"
                />
                <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                  <FileUp className="w-5 h-5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
                  <p className="type-sm text-[var(--text-secondary)]">
                    {fileName
                      ? `Loaded file: ${fileName}`
                      : 'Drop a Cadence .json export here, or select a file from disk.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] type-sm font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)] surface-transition focus-ring whitespace-nowrap shrink-0"
                  >
                    Choose JSON file
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="import-json-textarea"
                  className="block type-sm font-semibold text-[var(--text-primary)] mb-1.5"
                >
                  Paste JSON payload
                </label>
                <textarea
                  ref={textareaRef}
                  id="import-json-textarea"
                  rows={10}
                  value={rawJson}
                  onChange={(e) => {
                    setRawJson(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder={'{\n  "app": "Cadence",\n  "version": 1,\n  "tasks": [ ... ]\n}'}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 type-sm tabular-nums text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus-ring resize-y font-mono"
                />
                {error && (
                  <p role="alert" className="mt-2 type-sm font-medium text-[var(--priority-urgent)]">
                    {error}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-[var(--border-subtle)]">
              <span className="type-sm text-[var(--text-muted)]">
                Importing replaces all tasks currently stored locally.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg type-body font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] surface-transition focus-ring whitespace-nowrap shrink-0"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleReviewImport}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg type-body font-semibold text-white bg-[var(--accent)] hover:bg-[var(--accent-hover)] surface-transition focus-ring whitespace-nowrap shrink-0"
                >
                  <Upload className="w-4 h-4" aria-hidden="true" />
                  <span>Review import</span>
                </button>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="px-6 py-5 space-y-5 overflow-y-auto">
              <div className="rounded-lg border border-[#fecaca] bg-[#fef2f2] p-4 flex items-start gap-3">
                <AlertTriangle
                  className="w-5 h-5 text-[var(--priority-urgent)] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <h3 className="type-body font-semibold text-[var(--priority-urgent)]">
                    Current board data will be overwritten
                  </h3>
                  <p className="type-sm text-[var(--text-secondary)]">
                    Confirming this import will permanently replace all {currentSummary.total} tasks currently saved in localStorage with the {parsedResult?.summary.total ?? 0} tasks from your JSON payload.
                  </p>
                </div>
              </div>

              {parsedResult && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                    <p className="type-sm font-semibold text-[var(--text-muted)]">
                      Current board (will be removed)
                    </p>
                    <p className="mt-1 type-heading font-display font-bold tabular-nums text-[var(--text-primary)]">
                      {currentSummary.total} tasks
                    </p>
                    <p className="mt-1.5 type-sm tabular-nums text-[var(--text-muted)]">
                      {currentSummary.byColumn.backlog} Backlog · {currentSummary.byColumn.today} Today · {currentSummary.byColumn.in_progress} In Progress · {currentSummary.byColumn.done} Done
                    </p>
                  </div>

                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                    <p className="type-sm font-semibold text-[var(--accent)]">
                      Incoming JSON (will replace board)
                    </p>
                    <p className="mt-1 type-heading font-display font-bold tabular-nums text-[var(--text-primary)]">
                      {parsedResult.summary.total} tasks
                    </p>
                    <p className="mt-1.5 type-sm tabular-nums text-[var(--text-muted)]">
                      {parsedResult.summary.byColumn.backlog} Backlog · {parsedResult.summary.byColumn.today} Today · {parsedResult.summary.byColumn.in_progress} In Progress · {parsedResult.summary.byColumn.done} Done
                    </p>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    ref={confirmCheckboxRef}
                    type="checkbox"
                    checked={acknowledgedOverwrite}
                    onChange={(e) => setAcknowledgedOverwrite(e.target.checked)}
                    className="w-4 h-4 rounded border-[var(--border-strong)] text-[var(--priority-urgent)] focus-ring"
                  />
                  <span className="type-sm font-medium text-[var(--text-primary)]">
                    I understand this overwrites my current board in localStorage
                  </span>
                </label>

                <button
                  type="button"
                  onClick={handleDownloadBackup}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] type-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] surface-transition focus-ring whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{backupDownloaded ? 'Backup saved' : 'Download current backup'}</span>
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => setStep('input')}
                className="px-4 py-2 rounded-lg type-body font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] surface-transition focus-ring whitespace-nowrap shrink-0"
              >
                Back
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg type-body font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] surface-transition focus-ring whitespace-nowrap shrink-0"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!acknowledgedOverwrite}
                  onClick={handleConfirmOverwrite}
                  className={`px-4 py-2 rounded-lg type-body font-semibold surface-transition focus-ring whitespace-nowrap shrink-0 ${
                    acknowledgedOverwrite
                      ? 'bg-[var(--priority-urgent)] text-white hover:bg-[#991b1b]'
                      : 'bg-[var(--bg-control)] text-[var(--text-muted)] cursor-not-allowed'
                  }`}
                >
                  Overwrite & import
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
