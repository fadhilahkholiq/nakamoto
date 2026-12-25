import { AlertTriangle, Check, Download, FileText, Share2, Upload, X } from 'lucide-react';
import { type ChangeEvent, useEffect, useRef, useState } from 'react';
import {
  type BackupImportMode,
  exportBackupJson,
  importBackupPayload,
  parseAndValidateBackup,
} from '../../db/portability';
import { useTranslation } from '../../i18n/useTranslation';
import type { BackupPayload } from '../../types/storage';

interface BackupControlsProps {
  hasAnnotations: boolean;
  hasShelfBooks: boolean;
  onOpenNotesModal: () => void;
  onOpenShareModal: () => void;
}

export function BackupControls({
  hasAnnotations,
  hasShelfBooks,
  onOpenNotesModal,
  onOpenShareModal,
}: BackupControlsProps) {
  const { t } = useTranslation();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [pendingBackup, setPendingBackup] = useState<BackupPayload | null>(null);
  const [importMode, setImportMode] = useState<BackupImportMode>('merge');
  const [confirmReplaceStep, setConfirmReplaceStep] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!pendingBackup) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPendingBackup(null);
        setConfirmReplaceStep(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pendingBackup]);

  const handleExportBackup = async () => {
    setFeedback(null);
    setIsBusy(true);
    try {
      await exportBackupJson();
      setFeedback({ kind: 'success', message: t.library.exportSuccess });
    } finally {
      setIsBusy(false);
    }
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    setFeedback(null);
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }

    try {
      const text = await file.text();
      const validated = parseAndValidateBackup(text);
      setImportMode('merge');
      setConfirmReplaceStep(false);
      setPendingBackup(validated);
    } catch {
      setFeedback({ kind: 'error', message: t.library.importInvalid });
    }
  };

  const handleConfirmImport = async () => {
    if (!pendingBackup || isBusy) {
      return;
    }
    if (importMode === 'replace' && !confirmReplaceStep) {
      setConfirmReplaceStep(true);
      return;
    }

    setIsBusy(true);
    try {
      await importBackupPayload(pendingBackup, importMode);
      setPendingBackup(null);
      setConfirmReplaceStep(false);
      setFeedback({ kind: 'success', message: t.library.importSuccess });
    } catch {
      setFeedback({ kind: 'error', message: t.library.importInvalid });
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:gap-2.5">
        <button
          type="button"
          onClick={() => void handleExportBackup()}
          disabled={isBusy}
          className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-md bg-secondary-bg px-3 text-button-sm text-on-secondary transition-colors hover:bg-secondary-pressed disabled:opacity-60 sm:min-h-[44px] sm:justify-start sm:px-4 sm:text-button-md md:h-10 md:min-h-0"
        >
          <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{t.library.exportBackup}</span>
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isBusy}
          className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-md bg-secondary-bg px-3 text-button-sm text-on-secondary transition-colors hover:bg-secondary-pressed disabled:opacity-60 sm:min-h-[44px] sm:justify-start sm:px-4 sm:text-button-md md:h-10 md:min-h-0"
        >
          <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{t.library.importBackup}</span>
        </button>

        <button
          type="button"
          onClick={onOpenNotesModal}
          disabled={!hasAnnotations}
          className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-md border border-border-control bg-canvas px-3 text-button-sm text-ink transition-colors duration-150 hover:bg-surface-card disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-[44px] sm:justify-start sm:px-4 sm:text-button-md md:h-10 md:min-h-0"
        >
          <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{t.library.exportNotes}</span>
        </button>

        <button
          type="button"
          onClick={onOpenShareModal}
          disabled={!hasShelfBooks}
          className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-md border border-border-control bg-canvas px-3 text-button-sm text-ink transition-colors duration-150 hover:bg-surface-card disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-[44px] sm:justify-start sm:px-4 sm:text-button-md md:h-10 md:min-h-0"
        >
          <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{t.library.shareShelfButton}</span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          onChange={(event) => void handleFileChange(event)}
          className="hidden"
        />
      </div>

      {feedback && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-md border px-4 py-2.5 text-body-sm ${
            feedback.kind === 'success'
              ? 'border-success-pale bg-success-pale/60 text-success-deep'
              : 'border-error/30 bg-error/10 text-error'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {feedback.kind === 'success' ? (
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{feedback.message}</span>
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label={t.library.closeModal}
            className="rounded-full p-1 hover:bg-black/5"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {pendingBackup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            aria-hidden="true"
            onClick={() => {
              setPendingBackup(null);
              setConfirmReplaceStep(false);
            }}
            className="fixed inset-0 bg-black/35"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="backup-modal-title"
            className="relative z-10 w-full max-w-lg space-y-5 rounded-lg border border-hairline bg-surface-elevated p-6"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 id="backup-modal-title" className="text-heading-lg font-semibold text-ink">
                {t.library.backupModalTitle}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setPendingBackup(null);
                  setConfirmReplaceStep(false);
                }}
                aria-label={t.library.closeModal}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-card text-ink hover:bg-secondary-bg"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 rounded-md border border-hairline-soft bg-surface-soft p-3 text-center">
              <div>
                <p className="font-mono text-heading-md font-semibold text-ink">
                  {pendingBackup.shelfBooks.length}
                </p>
                <p className="text-caption-md text-mute">{t.library.backupPreviewBooks}</p>
              </div>
              <div>
                <p className="font-mono text-heading-md font-semibold text-ink">
                  {pendingBackup.progress.length}
                </p>
                <p className="text-caption-md text-mute">{t.library.backupPreviewProgress}</p>
              </div>
              <div>
                <p className="font-mono text-heading-md font-semibold text-ink">
                  {pendingBackup.annotations.length}
                </p>
                <p className="text-caption-md text-mute">{t.library.backupPreviewNotes}</p>
              </div>
            </div>

            <div className="space-y-3">
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-md border p-3.5 transition-colors ${
                  importMode === 'merge'
                    ? 'border-ink bg-surface-soft'
                    : 'border-hairline-soft hover:bg-surface-soft'
                }`}
              >
                <input
                  type="radio"
                  name="import-mode"
                  checked={importMode === 'merge'}
                  onChange={() => {
                    setImportMode('merge');
                    setConfirmReplaceStep(false);
                  }}
                  className="mt-1 accent-ink"
                />
                <div className="space-y-0.5">
                  <p className="text-body-sm-strong text-ink">{t.library.importModeMerge}</p>
                  <p className="text-caption-md text-mute">{t.library.importModeMergeDesc}</p>
                </div>
              </label>

              <label
                className={`flex cursor-pointer items-start gap-3 rounded-md border p-3.5 transition-colors ${
                  importMode === 'replace'
                    ? 'border-error bg-error/5'
                    : 'border-hairline-soft hover:bg-surface-soft'
                }`}
              >
                <input
                  type="radio"
                  name="import-mode"
                  checked={importMode === 'replace'}
                  onChange={() => {
                    setImportMode('replace');
                    setConfirmReplaceStep(false);
                  }}
                  className="mt-1 accent-error"
                />
                <div className="space-y-0.5">
                  <p className="text-body-sm-strong text-ink">{t.library.importModeReplace}</p>
                  <p className="text-caption-md text-mute">{t.library.importModeReplaceDesc}</p>
                </div>
              </label>
            </div>

            {confirmReplaceStep && importMode === 'replace' && (
              <div className="flex items-start gap-2.5 rounded-md border border-error/40 bg-error/10 p-3 text-body-sm text-error">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <p>{t.library.importConfirmReplace}</p>
              </div>
            )}

            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setPendingBackup(null);
                  setConfirmReplaceStep(false);
                }}
                className="h-10 rounded-md bg-secondary-bg px-4 text-button-md text-on-secondary hover:bg-secondary-pressed"
              >
                {t.library.cancel}
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleConfirmImport()}
                className={`h-10 rounded-md px-4 text-button-md transition-colors disabled:opacity-60 ${
                  importMode === 'replace'
                    ? 'bg-error text-on-primary hover:bg-error-deep'
                    : 'bg-ink text-on-dark hover:opacity-90'
                }`}
              >
                {importMode === 'replace'
                  ? confirmReplaceStep
                    ? t.library.importConfirmButton
                    : t.library.importModeReplace
                  : t.library.importApplyMerge}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
