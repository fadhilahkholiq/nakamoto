import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from '../../i18n/useTranslation';
import type { CuratedBook } from '../../types/book';
import { BookCover } from './BookCover';

interface EditorialSpotlightProps {
  book: CuratedBook;
  companionBooks?: CuratedBook[];
  progressPercentage?: number;
}

export function EditorialSpotlight({
  book,
  companionBooks = [],
  progressPercentage,
}: EditorialSpotlightProps) {
  const { t, localizePath } = useTranslation();

  const durationText =
    book.reading_minutes !== null
      ? book.reading_minutes >= 90
        ? `±${Math.round(book.reading_minutes / 60)} ${t.home.hoursReadUnit}`
        : `±${book.reading_minutes} ${t.home.minutesReadUnit}`
      : null;

  const metaParts: string[] = [];
  if (book.first_publish_year) {
    metaParts.push(String(book.first_publish_year));
  }
  if (book.page_count) {
    metaParts.push(`${book.page_count} ${t.home.pagesUnit}`);
  }
  if (durationText) {
    metaParts.push(durationText);
  }

  const leftCompanion = companionBooks[0];
  const rightCompanion = companionBooks[1];

  return (
    <section
      aria-labelledby="editorial-spotlight-heading"
      className="mb-4 grid items-center gap-4 rounded-lg bg-surface-soft px-4 py-4 sm:mb-5 sm:gap-5 sm:px-5 sm:py-5 lg:grid-cols-[1.35fr_auto] lg:gap-8 lg:px-7 lg:py-5"
    >
      {/* Left: Compact editorial headline + featured book quick actions */}
      <div className="min-w-0 space-y-2.5 sm:space-y-3">
        <div className="space-y-1 sm:space-y-1.5">
          <h1 className="max-w-3xl text-[25px] font-bold leading-[1.18] tracking-[-0.02em] text-ink sm:text-heading-xl md:text-display-lg">
            {t.home.heroTitleLead}
            <span className="susunan-proof-mark">{t.home.heroTitleHighlight}</span>
            {t.home.heroTitleTail}
          </h1>
          <p className="max-w-2xl text-body-sm leading-snug text-body sm:leading-normal">{t.home.heroSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2 pt-0.5 sm:gap-x-4">
          <Link
            to={localizePath(`/read/${book.ocaid}`)}
            className="inline-flex min-h-[40px] items-center rounded-full bg-primary px-4 text-button-sm text-on-primary transition-colors duration-150 hover:bg-primary-pressed sm:px-5 md:min-h-[38px]"
          >
            <span className="tabular-nums">
              {progressPercentage && progressPercentage > 0
                ? `${t.book.continueReading} (${Math.round(progressPercentage)}%)`
                : t.book.readNow}
            </span>
          </Link>

          <Link
            id="editorial-spotlight-heading"
            to={localizePath(`/book/${book.ocaid}`)}
            className="inline-flex min-h-[40px] items-center rounded-full bg-canvas px-3.5 text-button-sm text-ink ring-1 ring-hairline-soft transition-colors duration-150 hover:bg-secondary-bg sm:px-4 md:min-h-[38px]"
          >
            <span className="truncate">
              {t.home.featuredLabel}: <strong className="font-serif">{book.title}</strong>
            </span>
          </Link>

          <Link
            to={localizePath('/categories')}
            className="inline-flex min-h-[38px] items-center gap-1 px-1 text-button-sm text-ink-soft transition-colors hover:text-primary"
          >
            <span>{t.categories.browseAllCta}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>

          {metaParts.length > 0 && (
            <span className="hidden tabular-nums text-caption-md text-mute xl:inline">
              {metaParts.join(', ')}
            </span>
          )}
        </div>
      </div>

      {/* Right: Compact 3-cover visual trio */}
      <div className="hidden items-center justify-end gap-2.5 sm:flex">
        {leftCompanion && (
          <Link
            to={localizePath(`/book/${leftCompanion.ocaid}`)}
            className="group block w-16 shrink-0 overflow-hidden rounded-sm bg-surface-card ring-1 ring-black/[0.06] transition-transform duration-200 hover:-translate-y-0.5 lg:w-20"
          >
            <div className="aspect-[2/3]">
              <BookCover
                ocaid={leftCompanion.ocaid}
                title={leftCompanion.title}
                authors={leftCompanion.authors}
                coverId={leftCompanion.cover_id}
                size="M"
                compact
                eager
              />
            </div>
          </Link>
        )}

        <Link
          to={localizePath(`/book/${book.ocaid}`)}
          className="group relative z-10 block w-20 shrink-0 overflow-hidden rounded-sm bg-surface-card shadow-[var(--shadow-pin-hover)] ring-1 ring-black/[0.08] transition-transform duration-200 hover:-translate-y-0.5 lg:w-24"
        >
          <div className="aspect-[2/3]">
            <BookCover
              ocaid={book.ocaid}
              title={book.title}
              authors={book.authors}
              coverId={book.cover_id}
              size="M"
              compact
              eager
            />
          </div>
        </Link>

        {rightCompanion && (
          <Link
            to={localizePath(`/book/${rightCompanion.ocaid}`)}
            className="group block w-16 shrink-0 overflow-hidden rounded-sm bg-surface-card ring-1 ring-black/[0.06] transition-transform duration-200 hover:-translate-y-0.5 lg:w-20"
          >
            <div className="aspect-[2/3]">
              <BookCover
                ocaid={rightCompanion.ocaid}
                title={rightCompanion.title}
                authors={rightCompanion.authors}
                coverId={rightCompanion.cover_id}
                size="M"
                compact
                eager
              />
            </div>
          </Link>
        )}
      </div>
    </section>
  );
}
