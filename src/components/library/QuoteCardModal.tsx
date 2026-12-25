import { Download, Loader2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from '../../i18n/useTranslation';
import {
  exportQuoteCardPng,
  type QuoteCardRatio,
  type QuoteCardTheme,
  renderQuoteCardToCanvas,
} from '../../services/quoteCardService';

export interface QuoteCardSeed {
  quote: string;
  bookTitle: string;
  authors: string[];
}

interface QuoteCardModalProps {
  seed: QuoteCardSeed | null;
  onClose: () => void;
}

export function QuoteCardModal({ seed, onClose }: QuoteCardModalProps) {
  const { t } = useTranslation();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [ratio, setRatio] = useState<QuoteCardRatio>('feed');
  const [theme, setTheme] = useState<QuoteCardTheme>('light');
  const [isDownloading, setIsDownloading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!seed) {
      return;
    }
    setErrorMessage(null);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [seed, onClose]);

  useEffect(() => {
    if (!seed || !canvasRef.current) {
      return;
    }
    let cancelled = false;

    void renderQuoteCardToCanvas(canvasRef.current, {
      quote: seed.quote,
      bookTitle: seed.bookTitle,
      authors: seed.authors,
      ratio,
      theme,
      unknownAuthorLabel: t.book.unknownAuthor,
    }).catch(() => {
      if (!cancelled) {
        setErrorMessage(t.quoteCard.exportError);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [seed, ratio, theme, t.book.unknownAuthor, t.quoteCard.exportError]);

  if (!seed) {
    return null;
  }

  const handleDownload = async () => {
    if (isDownloading) {
      return;
    }
    setIsDownloading(true);
    setErrorMessage(null);
    try {
      await exportQuoteCardPng({
        quote: seed.quote,
        bookTitle: seed.bookTitle,
        authors: seed.authors,
        ratio,
        theme,
        unknownAuthorLabel: t.book.unknownAuthor,
      });
    } catch {
      setErrorMessage(t.quoteCard.exportError);
    } finally {
      setIsDownloading(false);
    }
  };

  const ratioOptions: { key: QuoteCardRatio; label: string }[] = [
    { key: 'feed', label: t.quoteCard.ratioFeed },
    { key: 'story', label: t.quoteCard.ratioStory },
  ];

  const themeOptions: { key: QuoteCardTheme; label: string }[] = [
    { key: 'light', label: t.quoteCard.themeLight },
    { key: 'sepia', label: t.quoteCard.themeSepia },
    { key: 'dark', label: t.quoteCard.themeDark },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div aria-hidden="true" onClick={onClose} className="fixed inset-0 bg-black/45" />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="quote-card-modal-title"
        className="relative z-10 flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-hairline bg-surface-elevated text-ink"
      >
        <div className="flex items-center justify-between gap-3 border-b border-hairline-soft px-5 py-4">
          <h2 id="quote-card-modal-title" className="text-heading-lg font-semibold text-ink">
            {t.quoteCard.modalTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.library.closeModal}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-surface-card text-ink transition-colors hover:bg-secondary-bg"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          <div className="flex justify-center rounded-md border border-hairline-soft bg-surface-card p-4">
            <canvas
              ref={canvasRef}
              className="max-h-[400px] w-auto rounded-sm border border-hairline-soft object-contain"
              aria-label={seed.bookTitle}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <p className="text-body-sm-strong text-ink">{t.quoteCard.ratioLabel}</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label={t.quoteCard.ratioLabel}>
                {ratioOptions.map((option) => {
                  const active = ratio === option.key;
                  return (
                    <button
                      key={option.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setRatio(option.key)}
                      className={`min-h-[44px] rounded-full px-3.5 text-button-sm transition-colors ${
                        active
                          ? 'bg-ink text-on-dark'
                          : 'border border-border-control bg-canvas text-ink hover:bg-surface-card'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-body-sm-strong text-ink">{t.quoteCard.themeLabel}</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label={t.quoteCard.themeLabel}>
                {themeOptions.map((option) => {
                  const active = theme === option.key;
                  return (
                    <button
                      key={option.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setTheme(option.key)}
                      className={`min-h-[44px] rounded-full px-3.5 text-button-sm transition-colors ${
                        active
                          ? 'bg-ink text-on-dark'
                          : 'border border-border-control bg-canvas text-ink hover:bg-surface-card'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {errorMessage && (
            <p role="alert" className="text-body-sm text-error">
              {errorMessage}
            </p>
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-2.5 border-t border-hairline-soft px-5 py-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-md border border-border-control bg-canvas px-4 text-button-md text-ink transition-colors hover:bg-surface-card"
          >
            {t.library.cancel}
          </button>
          <button
            type="button"
            disabled={isDownloading}
            onClick={() => void handleDownload()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-5 text-button-md text-on-primary transition-colors hover:bg-primary-pressed disabled:opacity-60"
          >
            {isDownloading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {isDownloading ? t.quoteCard.downloading : t.quoteCard.downloadPng}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
