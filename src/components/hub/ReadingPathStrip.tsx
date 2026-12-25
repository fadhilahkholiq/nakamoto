import { ArrowRight } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from '../../i18n/useTranslation';
import type { CuratedBook, ReadingPath } from '../../types/book';
import { BookCover } from './BookCover';

interface ReadingPathStripProps {
  paths: ReadingPath[];
  books: CuratedBook[];
}

export function ReadingPathStrip({ paths, books }: ReadingPathStripProps) {
  const { locale, t, localizePath } = useTranslation();

  const booksByOcaid = useMemo(
    () => new Map(books.map((book) => [book.ocaid, book])),
    [books],
  );

  if (paths.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="reading-paths-heading" className="mt-14 space-y-6">
      <h2 id="reading-paths-heading" className="text-heading-xl font-bold text-ink">
        {t.home.readingPathsHeading}
      </h2>

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {paths.map((path) => {
          const previewBooks = path.steps
            .map((step) => booksByOcaid.get(step.ocaid))
            .filter((item): item is CuratedBook => Boolean(item))
            .slice(0, 3);

          return (
            <Link
              key={path.slug}
              to={localizePath(`/path/${path.slug}`)}
              className="group flex flex-col justify-between gap-5 rounded-md border border-hairline-soft bg-canvas p-5 transition-shadow duration-200 hover:border-hairline hover:shadow-[var(--shadow-pin-hover)]"
            >
              {/* Clean 3-cover Pinterest-inspired collage strip */}
              <div className="grid grid-cols-3 gap-2 overflow-hidden rounded-sm">
                {previewBooks.map((book) => (
                  <div
                    key={book.ocaid}
                    className="aspect-[2/3] overflow-hidden rounded-sm bg-surface-card ring-1 ring-black/[0.06]"
                  >
                    <BookCover
                      ocaid={book.ocaid}
                      title={book.title}
                      authors={book.authors}
                      coverId={book.cover_id}
                      size="M"
                      compact
                      className="transition-transform duration-200 ease-out group-hover:scale-[1.03]"
                    />
                  </div>
                ))}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="font-serif text-heading-lg font-semibold text-ink transition-colors duration-150 group-hover:text-primary">
                    {path.title[locale]}
                  </h3>
                  <span className="tabular-nums shrink-0 text-caption-md text-mute">
                    {path.steps.length} {t.home.booksCount}, ±{path.estimated_total_hours}{' '}
                    {t.home.pathHoursUnit}
                  </span>
                </div>
                <p className="line-clamp-2 text-body-sm text-body">
                  {path.summary[locale]}
                </p>
              </div>

              <span className="inline-flex items-center gap-1.5 text-button-sm text-ink transition-colors duration-150 group-hover:text-primary">
                <span>{t.home.explorePath}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
