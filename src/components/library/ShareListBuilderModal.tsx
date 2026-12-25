import { Check, Copy, ExternalLink, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getSiteUrl } from '../../hooks/usePageMeta';
import { useTranslation } from '../../i18n/useTranslation';
import {
  buildShareListUrl,
  encodeShareListFragment,
  MAX_SHARE_LIST_BOOKS,
  MAX_SHARE_NOTE_LENGTH,
  MAX_SHARE_TITLE_LENGTH,
} from '../../services/shareListCodec';
import type { ShelfBook } from '../../types/storage';

interface ShareListBuilderModalProps {
  open: boolean;
  onClose: () => void;
  shelfBooks: ShelfBook[];
}

export function ShareListBuilderModal({
  open,
  onClose,
  shelfBooks,
}: ShareListBuilderModalProps) {
  const { locale, t, localizePath } = useTranslation();

  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [selectedOcaids, setSelectedOcaids] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    setCopied(false);
    setTitle((prev) => prev || t.shareList.pageTitleFallback);
    setSelectedOcaids(
      shelfBooks.slice(0, Math.min(5, MAX_SHARE_LIST_BOOKS)).map((item) => item.ocaid),
    );

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, shelfBooks, t.shareList.pageTitleFallback, onClose]);

  const toggleBook = (ocaid: string) => {
    setCopied(false);
    setSelectedOcaids((prev) => {
      if (prev.includes(ocaid)) {
        return prev.filter((item) => item !== ocaid);
      }
      if (prev.length >= MAX_SHARE_LIST_BOOKS) {
        return prev;
      }
      return [...prev, ocaid];
    });
  };

  const generatedUrl = useMemo(() => {
    if (!title.trim() || selectedOcaids.length === 0) {
      return null;
    }
    try {
      return buildShareListUrl(getSiteUrl(), locale, {
        title,
        note,
        ocaids: selectedOcaids,
      });
    } catch {
      return null;
    }
  }, [locale, title, note, selectedOcaids]);

  const previewPath = useMemo(() => {
    if (!title.trim() || selectedOcaids.length === 0) {
      return null;
    }
    try {
      return `${localizePath('/list')}${encodeShareListFragment({
        title,
        note,
        ocaids: selectedOcaids,
      })}`;
    } catch {
      return null;
    }
  }, [localizePath, title, note, selectedOcaids]);

  if (!open) {
    return null;
  }

  const handleCopy = async () => {
    if (!generatedUrl) {
      return;
    }
    try {
      await navigator.clipboard.writeText(generatedUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback selection copy skipped; user can still copy from readonly input.
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div aria-hidden="true" onClick={onClose} className="fixed inset-0 bg-black/40" />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-list-modal-title"
        className="relative z-10 flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-lg border border-hairline bg-surface-elevated text-ink"
      >
        <div className="flex items-start justify-between gap-3 border-b border-hairline-soft px-5 py-4">
          <div>
            <h2 id="share-list-modal-title" className="text-heading-lg font-semibold text-ink">
              {t.shareList.modalTitle}
            </h2>
            <p className="mt-1 text-body-sm text-mute">{t.shareList.modalSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.library.closeModal}
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full bg-surface-card text-ink transition-colors hover:bg-secondary-bg"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {shelfBooks.length === 0 ? (
            <p className="rounded-md border border-hairline-soft bg-surface-soft p-4 text-body-sm text-mute">
              {t.shareList.emptyShelfHint}
            </p>
          ) : (
            <>
              <div className="space-y-1.5">
                <label htmlFor="share-list-title" className="block text-body-sm-strong text-ink">
                  {t.shareList.titleLabel}
                </label>
                <input
                  id="share-list-title"
                  type="text"
                  maxLength={MAX_SHARE_TITLE_LENGTH}
                  value={title}
                  onChange={(event) => {
                    setCopied(false);
                    setTitle(event.target.value);
                  }}
                  placeholder={t.shareList.titlePlaceholder}
                  className="h-11 w-full rounded-md border border-border-control bg-canvas px-3 text-body-sm text-ink placeholder:text-ash"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="share-list-note" className="block text-body-sm-strong text-ink">
                  {t.shareList.noteLabel}
                </label>
                <textarea
                  id="share-list-note"
                  rows={2}
                  maxLength={MAX_SHARE_NOTE_LENGTH}
                  value={note}
                  onChange={(event) => {
                    setCopied(false);
                    setNote(event.target.value);
                  }}
                  placeholder={t.shareList.notePlaceholder}
                  className="w-full rounded-md border border-border-control bg-canvas p-3 text-body-sm text-ink placeholder:text-ash"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-body-sm">
                  <span className="font-semibold text-ink">{t.shareList.selectBooksLabel}</span>
                  <span className="tabular-nums text-mute">
                    {selectedOcaids.length} {t.shareList.selectedCountSuffix}
                  </span>
                </div>

                <ul className="max-h-52 space-y-1.5 overflow-y-auto rounded-md border border-hairline-soft bg-surface-soft p-2">
                  {shelfBooks.map((book) => {
                    const checked = selectedOcaids.includes(book.ocaid);
                    const disabled = !checked && selectedOcaids.length >= MAX_SHARE_LIST_BOOKS;
                    return (
                      <li key={book.ocaid}>
                        <label
                          className={`flex min-h-[44px] items-center gap-3 rounded-sm px-2.5 py-2 text-body-sm transition-colors ${
                            disabled
                              ? 'cursor-not-allowed opacity-50'
                              : 'cursor-pointer hover:bg-surface-card'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={disabled}
                            onChange={() => toggleBook(book.ocaid)}
                            className="h-4 w-4 accent-primary"
                          />
                          <span className="min-w-0 flex-1 truncate font-medium text-ink">
                            {book.title}
                          </span>
                          <span className="hidden max-w-[140px] truncate text-caption-md text-mute sm:inline">
                            {book.authors[0] ?? t.book.unknownAuthor}
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {generatedUrl && (
                <div className="space-y-2 rounded-md border border-hairline-soft bg-surface-card p-3">
                  <input
                    type="text"
                    readOnly
                    value={generatedUrl}
                    aria-label={t.shareList.modalTitle}
                    onFocus={(event) => event.currentTarget.select()}
                    className="h-10 w-full rounded-sm border border-border-control bg-canvas px-2.5 font-mono text-caption-md text-ink"
                  />
                </div>
              )}
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-hairline-soft px-5 py-4">
          {previewPath ? (
            <Link
              to={previewPath}
              onClick={onClose}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-border-control bg-canvas px-4 text-button-md text-ink transition-colors hover:bg-surface-card"
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              <span>{t.shareList.previewLink}</span>
            </Link>
          ) : (
            <span />
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-md border border-border-control bg-canvas px-4 text-button-md text-ink transition-colors hover:bg-surface-card"
            >
              {t.library.cancel}
            </button>
            <button
              type="button"
              disabled={!generatedUrl}
              onClick={() => void handleCopy()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-5 text-button-md text-on-primary transition-colors hover:bg-primary-pressed disabled:opacity-50"
            >
              {copied ? (
                <Check className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{copied ? t.shareList.copiedLink : t.shareList.copyLink}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
