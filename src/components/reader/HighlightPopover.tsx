import { MessageSquarePlus, Quote, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from '../../i18n/useTranslation';
import type { HighlightColor } from '../../types/storage';

interface HighlightPopoverProps {
  x: number;
  y: number;
  onSelectColor: (color: HighlightColor, note: string) => void;
  onCreateQuoteCard?: () => void;
  onClose: () => void;
}

const COLORS: { key: HighlightColor; swatch: string }[] = [
  { key: 'amber', swatch: 'var(--highlight-amber-swatch)' },
  { key: 'mint', swatch: 'var(--highlight-mint-swatch)' },
  { key: 'rose', swatch: 'var(--highlight-rose-swatch)' },
  { key: 'sky', swatch: 'var(--highlight-sky-swatch)' },
];

export function HighlightPopover({
  x,
  y,
  onSelectColor,
  onCreateQuoteCard,
  onClose,
}: HighlightPopoverProps) {
  const { t } = useTranslation();
  const [showNoteInput, setShowNoteInput] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [selectedColor, setSelectedColor] = useState<HighlightColor>('amber');

  const clampedX = Math.max(140, Math.min(window.innerWidth - 140, x));
  const clampedY = Math.max(72, Math.min(window.innerHeight - 160, y));

  return (
    <div
      style={{ left: `${clampedX}px`, top: `${clampedY}px` }}
      className="fixed z-40 -translate-x-1/2 -translate-y-full rounded-md border border-[var(--reader-border-ui)] bg-[var(--reader-surface)] p-2 text-[var(--reader-ink)]"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <div className="flex items-center gap-1.5" role="group" aria-label={t.reader.highlightColorLabel}>
          {COLORS.map((color) => (
            <button
              key={color.key}
              type="button"
              aria-label={color.key}
              onClick={() => {
                if (showNoteInput) {
                  setSelectedColor(color.key);
                } else {
                  onSelectColor(color.key, '');
                }
              }}
              className={`flex h-9 w-9 items-center justify-center rounded-full border transition-transform hover:scale-105 md:h-7 md:w-7 ${
                showNoteInput && selectedColor === color.key
                  ? 'border-[var(--reader-ink)] ring-2 ring-[var(--reader-ink)]/30'
                  : 'border-[var(--reader-border)]'
              }`}
              style={{ backgroundColor: color.swatch }}
            />
          ))}
        </div>

        <div className="h-5 w-px bg-[var(--reader-border)]" aria-hidden="true" />

        <button
          type="button"
          onClick={() => setShowNoteInput((prev) => !prev)}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-button-sm text-[var(--reader-ink)] hover:bg-[var(--reader-border)]/40 md:min-h-0 md:h-8 md:px-2.5"
        >
          <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t.reader.addNote}</span>
        </button>

        {onCreateQuoteCard && (
          <button
            type="button"
            onClick={onCreateQuoteCard}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-button-sm text-[var(--reader-ink)] hover:bg-[var(--reader-border)]/40 md:min-h-0 md:h-8 md:px-2.5"
          >
            <Quote className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.quoteCard.trigger}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onClose}
          aria-label={t.reader.closeDrawer}
          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[var(--reader-mute)] hover:bg-[var(--reader-border)]/40 md:h-7 md:w-7 md:min-h-0 md:min-w-0"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {showNoteInput && (
        <div className="mt-2 w-64 space-y-2 border-t border-[var(--reader-border)] pt-2">
          <textarea
            value={noteText}
            onChange={(event) => setNoteText(event.target.value)}
            placeholder={t.reader.notePlaceholder}
            rows={2}
            className="w-full rounded-sm border border-[var(--reader-border-ui)] bg-[var(--reader-bg)] p-2 text-body-sm text-[var(--reader-ink)]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-8 rounded-sm border border-[var(--reader-border-ui)] px-2.5 text-button-sm"
            >
              {t.reader.cancel}
            </button>
            <button
              type="button"
              onClick={() => onSelectColor(selectedColor, noteText.trim())}
              className="h-8 rounded-sm bg-[var(--reader-ink)] px-3 text-button-sm text-[var(--reader-bg)]"
            >
              {t.reader.saveNote}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
