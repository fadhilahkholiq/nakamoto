import { Play } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getAllProgress, getAllShelfBooks } from '../../db/shelfRepo';
import { useTranslation } from '../../i18n/useTranslation';
import { loadCuratedCatalog } from '../../services/catalogService';
import type { CuratedBook } from '../../types/book';
import type { ReadingProgress, ShelfBook } from '../../types/storage';
import { BookCover } from './BookCover';

interface ContinueItem {
  ocaid: string;
  title: string;
  authors: string[];
  coverId: number | null;
  percentage: number;
}

export function ContinueReading() {
  const { t, localizePath } = useTranslation();
  const [items, setItems] = useState<ContinueItem[]>([]);

  useEffect(() => {
    let active = true;

    const loadContinueItems = async () => {
      try {
        const [progressList, shelfList] = await Promise.all([
          getAllProgress(),
          getAllShelfBooks(),
        ]);

        if (!active || progressList.length === 0) {
          if (active) {
            setItems([]);
          }
          return;
        }

        const shelfByOcaid = new Map<string, ShelfBook>(
          shelfList.map((book) => [book.ocaid, book]),
        );

        let curatedByOcaid = new Map<string, CuratedBook>();
        const hasMissingMetadata = progressList.some((p) => !shelfByOcaid.has(p.ocaid));
        if (hasMissingMetadata) {
          const catalog = await loadCuratedCatalog().catch(() => null);
          if (catalog) {
            curatedByOcaid = new Map(catalog.books.map((book) => [book.ocaid, book]));
          }
        }

        if (!active) {
          return;
        }

        const merged: ContinueItem[] = progressList.slice(0, 6).map((prog: ReadingProgress) => {
          const shelf = shelfByOcaid.get(prog.ocaid);
          const curated = curatedByOcaid.get(prog.ocaid);

          return {
            ocaid: prog.ocaid,
            title: shelf?.title ?? curated?.title ?? prog.ocaid,
            authors: shelf?.authors ?? curated?.authors ?? [],
            coverId: shelf?.coverId ?? curated?.cover_id ?? null,
            percentage: prog.percentage,
          };
        });

        setItems(merged);
      } catch {
        if (active) {
          setItems([]);
        }
      }
    };

    void loadContinueItems();

    return () => {
      active = false;
    };
  }, []);

  if (items.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="continue-reading-heading" className="mb-5 space-y-2.5">
      <h2 id="continue-reading-heading" className="text-body-sm-strong text-ink">
        {t.home.continueReading}
      </h2>

      <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
        {items.map((item) => {
          const roundedPercent = Math.round(item.percentage);
          return (
            <div
              key={item.ocaid}
              className="flex w-72 shrink-0 items-center gap-3 rounded-md border border-hairline-soft bg-surface-soft p-2.5 transition-colors hover:border-hairline"
            >
              <Link
                to={localizePath(`/book/${item.ocaid}`)}
                aria-label={item.title}
                className="block aspect-[2/3] w-11 shrink-0 overflow-hidden rounded-[6px] bg-surface-card ring-1 ring-black/[0.06]"
              >
                <BookCover
                  ocaid={item.ocaid}
                  title={item.title}
                  authors={item.authors}
                  coverId={item.coverId}
                  size="M"
                  mini
                  eager
                />
              </Link>

              <div className="min-w-0 flex-1 space-y-1.5">
                <Link
                  to={localizePath(`/book/${item.ocaid}`)}
                  className="line-clamp-1 text-body-sm-strong text-ink hover:text-primary"
                >
                  {item.title}
                </Link>

                <div className="flex items-center gap-2">
                  <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-hairline-soft">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${Math.max(4, roundedPercent)}%` }}
                    />
                  </div>
                  <span className="tabular-nums text-caption-md text-mute">
                    {roundedPercent}%
                  </span>
                </div>
              </div>

              <Link
                to={localizePath(`/read/${item.ocaid}`)}
                aria-label={`${t.home.continueButton}: ${item.title}`}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary transition-colors hover:bg-primary-pressed md:h-9 md:w-9"
              >
                <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              </Link>
            </div>
          );
        })}
      </div>
    </section>
  );
}
