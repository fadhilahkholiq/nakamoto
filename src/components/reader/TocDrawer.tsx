import type { NavItem } from 'epubjs';
import { type FormEvent, useState } from 'react';
import { useTranslation } from '../../i18n/useTranslation';
import type { ReaderMode } from '../../types/storage';
import { ReaderDrawerShell } from './ReaderDrawerShell';

interface TocDrawerProps {
  open: boolean;
  mode: ReaderMode;
  onClose: () => void;
  tocItems: NavItem[];
  onSelectChapter: (href: string) => void;
  currentPage: number;
  totalPages: number;
  onSelectPage: (pageNumber: number) => void;
}

function TocItemList({
  items,
  depth,
  onSelect,
}: {
  items: NavItem[];
  depth: number;
  onSelect: (href: string) => void;
}) {
  return (
    <ul className={depth > 0 ? 'mt-1 space-y-1 border-l border-[var(--reader-border)] pl-3' : 'space-y-1'}>
      {items.map((item) => (
        <li key={`${item.id}-${item.href}`}>
          <button
            type="button"
            onClick={() => onSelect(item.href)}
            className="w-full rounded-sm px-2.5 py-2 text-left text-body-sm text-[var(--reader-ink)] transition-colors hover:bg-[var(--reader-border)]/40"
          >
            {item.label.trim()}
          </button>
          {item.subitems && item.subitems.length > 0 && (
            <TocItemList items={item.subitems} depth={depth + 1} onSelect={onSelect} />
          )}
        </li>
      ))}
    </ul>
  );
}

export function TocDrawer({
  open,
  mode,
  onClose,
  tocItems,
  onSelectChapter,
  currentPage,
  totalPages,
  onSelectPage,
}: TocDrawerProps) {
  const { t } = useTranslation();
  const [pageInput, setPageInput] = useState(String(currentPage));

  const handlePageJump = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = Number.parseInt(pageInput, 10);
    if (!Number.isFinite(parsed) || totalPages <= 0) {
      return;
    }
    const clamped = Math.max(1, Math.min(totalPages, parsed));
    onSelectPage(clamped);
    onClose();
  };

  return (
    <ReaderDrawerShell open={open} title={t.reader.toc} onClose={onClose}>
      {mode === 'epub' ? (
        tocItems.length === 0 ? (
          <p className="py-6 text-center text-body-sm text-[var(--reader-mute)]">
            {t.reader.tocEmpty}
          </p>
        ) : (
          <TocItemList
            items={tocItems}
            depth={0}
            onSelect={(href) => {
              onSelectChapter(href);
              onClose();
            }}
          />
        )
      ) : totalPages <= 0 ? (
        <p className="py-6 text-center text-body-sm text-[var(--reader-mute)]">
          {t.reader.tocEmpty}
        </p>
      ) : (
        <div className="space-y-4">
          <form onSubmit={handlePageJump} className="flex items-center gap-2">
            <label className="flex-1">
              <span className="sr-only">{t.reader.jumpToPageLabel}</span>
              <input
                type="number"
                min={1}
                max={totalPages}
                value={pageInput}
                onChange={(event) => setPageInput(event.target.value)}
                placeholder={`${t.reader.pageLabel} (1-${totalPages})`}
                className="h-11 w-full rounded-sm border border-[var(--reader-border-ui)] bg-[var(--reader-bg)] px-3 text-body-sm text-[var(--reader-ink)] md:h-10"
              />
            </label>
            <button
              type="submit"
              className="h-11 rounded-sm bg-[var(--reader-ink)] px-4 text-button-sm text-[var(--reader-bg)] transition-opacity duration-150 hover:opacity-85 md:h-10"
            >
              {t.reader.goButton}
            </button>
          </form>

          <div className="grid grid-cols-5 gap-2">
            {Array.from({ length: totalPages }).map((_, idx) => {
              const pageNum = idx + 1;
              const isCurrent = pageNum === currentPage;
              return (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => {
                    onSelectPage(pageNum);
                    onClose();
                  }}
                  className={`tabular-nums h-11 rounded-sm border text-caption-md font-medium transition-colors duration-150 md:h-10 ${
                    isCurrent
                      ? 'border-[var(--reader-ink)] bg-[var(--reader-ink)] text-[var(--reader-bg)]'
                      : 'border-[var(--reader-border-ui)] text-[var(--reader-ink)] hover:bg-[var(--reader-border)]/40'
                  }`}
                >
                  {pageNum}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </ReaderDrawerShell>
  );
}
