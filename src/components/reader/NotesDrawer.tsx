import { Download, Edit3, Quote, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { exportBookNotesToMarkdown } from '../../db/portability';
import { useTranslation } from '../../i18n/useTranslation';
import type { Annotation, HighlightColor } from '../../types/storage';
import { ReaderDrawerShell } from './ReaderDrawerShell';

interface NotesDrawerProps {
  open: boolean;
  onClose: () => void;
  ocaid: string;
  bookTitle: string;
  authors: string[];
  annotations: Annotation[];
  onJumpToAnnotation: (annotation: Annotation) => void;
  onUpdateAnnotation: (id: number, note: string) => Promise<void>;
  onDeleteAnnotation: (id: number) => Promise<void>;
  onCreateQuoteCard: (annotation: Annotation) => void;
}

const SWATCH_CSS: Record<HighlightColor, string> = {
  amber: 'var(--highlight-amber-swatch)',
  mint: 'var(--highlight-mint-swatch)',
  rose: 'var(--highlight-rose-swatch)',
  sky: 'var(--highlight-sky-swatch)',
};

const QUOTE_WASH_CSS: Record<HighlightColor, string> = {
  amber: 'var(--highlight-amber-light)',
  mint: 'var(--highlight-mint-light)',
  rose: 'var(--highlight-rose-light)',
  sky: 'var(--highlight-sky-light)',
};

export function NotesDrawer({
  open,
  onClose,
  ocaid,
  bookTitle,
  authors,
  annotations,
  onJumpToAnnotation,
  onUpdateAnnotation,
  onDeleteAnnotation,
  onCreateQuoteCard,
}: NotesDrawerProps) {
  const { locale, t } = useTranslation();
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draftNote, setDraftNote] = useState('');

  const startEdit = (annotation: Annotation) => {
    if (annotation.id === undefined) {
      return;
    }
    setEditingId(annotation.id);
    setDraftNote(annotation.note);
  };

  const handleSave = async (id: number) => {
    await onUpdateAnnotation(id, draftNote.trim());
    setEditingId(null);
    setDraftNote('');
  };

  const exportButton = (
    <button
      type="button"
      disabled={annotations.length === 0}
      onClick={() =>
        exportBookNotesToMarkdown({
          title: bookTitle,
          authors,
          ocaid,
          annotations,
          locale,
        })
      }
      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--reader-border-ui)] px-3 text-button-sm text-[var(--reader-ink)] transition-opacity duration-150 hover:opacity-75 disabled:opacity-40"
    >
      <Download className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{t.reader.exportNotesMarkdown}</span>
    </button>
  );

  return (
    <ReaderDrawerShell
      open={open}
      title={t.reader.notes}
      onClose={onClose}
      headerAction={exportButton}
    >
      {annotations.length === 0 ? (
        <p className="py-6 text-center text-body-sm text-[var(--reader-mute)]">
          {t.reader.notesEmpty}
        </p>
      ) : (
        <ul className="space-y-3">
          {annotations.map((annotation) => {
            const isEditing = annotation.id !== undefined && editingId === annotation.id;
            return (
              <li
                key={annotation.id ?? `${annotation.location}-${annotation.createdAt}`}
                className="space-y-2.5 rounded-md border border-[var(--reader-border)] p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onJumpToAnnotation(annotation);
                      onClose();
                    }}
                    className="inline-flex min-h-[44px] items-center gap-2 text-left text-caption-md font-medium text-[var(--reader-mute)] hover:text-[var(--reader-ink)] md:min-h-0"
                  >
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: SWATCH_CSS[annotation.color] }}
                    />
                    <span>{t.reader.jumpToLocation}</span>
                  </button>

                  <div className="flex items-center gap-1">
                    {(annotation.quote || annotation.note) && (
                      <button
                        type="button"
                        onClick={() => onCreateQuoteCard(annotation)}
                        aria-label={t.quoteCard.trigger}
                        className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[var(--reader-mute)] hover:bg-[var(--reader-border)]/40 hover:text-[var(--reader-ink)] md:h-9 md:w-9 md:min-h-0 md:min-w-0"
                      >
                        <Quote className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}

                    {annotation.id !== undefined && (
                      <>
                        <button
                          type="button"
                          onClick={() => startEdit(annotation)}
                          aria-label={t.reader.editNote}
                          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[var(--reader-mute)] hover:bg-[var(--reader-border)]/40 hover:text-[var(--reader-ink)] md:h-9 md:w-9 md:min-h-0 md:min-w-0"
                        >
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteAnnotation(annotation.id as number)}
                          aria-label={t.reader.deleteNote}
                          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-error hover:bg-error/10 md:h-9 md:w-9 md:min-h-0 md:min-w-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {annotation.quote && (
                  <button
                    type="button"
                    onClick={() => {
                      onJumpToAnnotation(annotation);
                      onClose();
                    }}
                    className="block w-full text-left font-serif text-body-sm italic leading-relaxed text-[var(--reader-ink)]"
                  >
                    <span
                      className="rounded-sm px-1 py-0.5"
                      style={{ backgroundColor: QUOTE_WASH_CSS[annotation.color] }}
                    >
                      “{annotation.quote}”
                    </span>
                  </button>
                )}

                {isEditing && annotation.id !== undefined ? (
                  <div className="space-y-2 pt-1">
                    <textarea
                      value={draftNote}
                      onChange={(event) => setDraftNote(event.target.value)}
                      placeholder={t.reader.notePlaceholder}
                      rows={3}
                      className="w-full rounded-sm border border-[var(--reader-border-ui)] bg-[var(--reader-bg)] p-2 text-body-sm text-[var(--reader-ink)]"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="h-9 rounded-sm border border-[var(--reader-border-ui)] px-3 text-button-sm"
                      >
                        {t.reader.cancel}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSave(annotation.id as number)}
                        className="h-9 rounded-sm bg-[var(--reader-ink)] px-3 text-button-sm text-[var(--reader-bg)]"
                      >
                        {t.reader.saveNote}
                      </button>
                    </div>
                  </div>
                ) : (
                  annotation.note && (
                    <p className="text-body-sm text-[var(--reader-ink)]">{annotation.note}</p>
                  )
                )}
              </li>
            );
          })}
        </ul>
      )}
    </ReaderDrawerShell>
  );
}
