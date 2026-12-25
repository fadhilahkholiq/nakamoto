import { Download, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  exportAllNotesToMarkdown,
  exportBookNotesToMarkdown,
} from '../../db/portability';
import { useTranslation } from '../../i18n/useTranslation';
import type { CuratedBook } from '../../types/book';
import type { Annotation, ShelfBook } from '../../types/storage';
import { SelectMenu } from '../common/SelectMenu';

interface NotesExportModalProps {
  open: boolean;
  onClose: () => void;
  annotations: Annotation[];
  shelfBooks: ShelfBook[];
  curatedBooks: CuratedBook[];
}

export function NotesExportModal({
  open,
  onClose,
  annotations,
  shelfBooks,
  curatedBooks,
}: NotesExportModalProps) {
  const { locale, t } = useTranslation();
  const [selectedOcaid, setSelectedOcaid] = useState<string>('all');

  useEffect(() => {
    if (!open) {
      return;
    }
    setSelectedOcaid('all');
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const bookOptions = useMemo(() => {
    const shelfMap = new Map(shelfBooks.map((b) => [b.ocaid, b]));
    const curatedMap = new Map(curatedBooks.map((b) => [b.ocaid, b]));
    const counts = new Map<string, number>();

    for (const ann of annotations) {
      counts.set(ann.ocaid, (counts.get(ann.ocaid) ?? 0) + 1);
    }

    return Array.from(counts.entries()).map(([ocaid, count]) => {
      const shelf = shelfMap.get(ocaid);
      const curated = curatedMap.get(ocaid);
      return {
        ocaid,
        title: shelf?.title ?? curated?.title ?? ocaid,
        authors: shelf?.authors ?? curated?.authors ?? [],
        count,
      };
    });
  }, [annotations, shelfBooks, curatedBooks]);

  if (!open) {
    return null;
  }

  const handleExport = () => {
    if (selectedOcaid === 'all') {
      exportAllNotesToMarkdown({
        annotations,
        shelfBooks,
        curatedBooks,
        locale,
      });
      onClose();
      return;
    }

    const chosen = bookOptions.find((item) => item.ocaid === selectedOcaid);
    if (!chosen) {
      return;
    }
    const bookAnnotations = annotations.filter((ann) => ann.ocaid === chosen.ocaid);
    exportBookNotesToMarkdown({
      title: chosen.title,
      authors: chosen.authors,
      ocaid: chosen.ocaid,
      annotations: bookAnnotations,
      locale,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div aria-hidden="true" onClick={onClose} className="fixed inset-0 bg-black/35" />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="notes-export-modal-title"
        className="relative z-10 w-full max-w-md space-y-5 rounded-lg border border-hairline bg-surface-elevated p-6"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="notes-export-modal-title" className="text-heading-lg font-semibold text-ink">
            {t.library.notesModalTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.library.closeModal}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-card text-ink hover:bg-secondary-bg"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="notes-export-scope"
            className="block text-body-sm-strong text-ink"
          >
            {t.library.notesSelectBook}
          </label>
          <SelectMenu
            id="notes-export-scope"
            ariaLabel={t.library.notesSelectBook}
            value={selectedOcaid}
            onChange={setSelectedOcaid}
            variant="field"
            fullWidth
            options={[
              {
                value: 'all',
                label: `${t.library.notesAllBooks} (${annotations.length} ${t.library.notesCountSuffix})`,
              },
              ...bookOptions.map((book) => ({
                value: book.ocaid,
                label: `${book.title} (${book.count} ${t.library.notesCountSuffix})`,
              })),
            ]}
          />
        </div>

        <div className="flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-md bg-secondary-bg px-4 text-button-md text-on-secondary hover:bg-secondary-pressed"
          >
            {t.library.cancel}
          </button>
          <button
            type="button"
            onClick={handleExport}
            disabled={annotations.length === 0}
            className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-button-md text-on-primary transition-colors hover:bg-primary-pressed disabled:opacity-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{t.library.notesExportAction}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
