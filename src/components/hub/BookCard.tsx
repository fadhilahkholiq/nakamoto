import { Bookmark, Check } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from '../../i18n/useTranslation';
import { BookCover } from './BookCover';

export interface BookCardProps {
  ocaid: string;
  title: string;
  authors: string[];
  coverId?: number | null;
  formatLabel?: string;
  progressPercentage?: number;
  isSaved?: boolean;
  onToggleSave?: () => void;
  eager?: boolean;
  aspectVariant?: '2/3' | '3/4' | '4/5';
}

const ASPECT_CLASS: Record<NonNullable<BookCardProps['aspectVariant']>, string> = {
  '2/3': 'aspect-[2/3]',
  '3/4': 'aspect-[3/4]',
  '4/5': 'aspect-[4/5]',
};

export function BookCard({
  ocaid,
  title,
  authors,
  coverId = null,
  formatLabel,
  progressPercentage,
  isSaved = false,
  onToggleSave,
  eager = false,
  aspectVariant = '2/3',
}: BookCardProps) {
  const { t, localizePath } = useTranslation();
  const displayAuthors =
    authors.length > 0 ? authors.join(', ') : t.book.unknownAuthor;
  const clampedProgress =
    progressPercentage !== undefined
      ? Math.max(0, Math.min(100, progressPercentage))
      : 0;

  return (
    <article className="group relative">
      <div
        className={`relative ${ASPECT_CLASS[aspectVariant]} overflow-hidden rounded-md bg-surface-card ring-1 ring-black/[0.06] transition-shadow duration-200 ease-out group-hover:shadow-[var(--shadow-pin-hover)]`}
      >
        <Link
          to={localizePath(`/book/${ocaid}`)}
          className="block h-full w-full focus-visible:outline-none"
        >
          <BookCover
            ocaid={ocaid}
            title={title}
            authors={authors}
            coverId={coverId}
            size="M"
            eager={eager}
            className="transition-transform duration-200 ease-out group-hover:scale-[1.03]"
          />

          {/* Tactile flat hover scrim (desktop pin polish) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-20 bg-black/25 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
          />

          {formatLabel && (
            <span className="pointer-events-none absolute bottom-2.5 left-2.5 z-30 rounded-full bg-charcoal/85 px-2.5 py-1 text-caption-md font-medium text-on-dark opacity-0 backdrop-blur-sm transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
              {formatLabel}
            </span>
          )}
        </Link>

        {onToggleSave && (
          <button
            type="button"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onToggleSave();
            }}
            aria-label={isSaved ? `${t.book.savedOnShelf}: ${title}` : `${t.book.saveToShelf}: ${title}`}
            aria-pressed={isSaved}
            className={`absolute right-2.5 top-2.5 z-30 inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3.5 text-button-sm transition-opacity duration-150 focus-visible:opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 ${
              isSaved
                ? 'bg-charcoal text-on-dark opacity-100'
                : 'bg-primary text-on-primary hover:bg-primary-pressed max-md:hidden'
            }`}
          >
            {isSaved ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{t.book.savedOnShelf}</span>
              </>
            ) : (
              <>
                <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.book.saveToShelf}</span>
              </>
            )}
          </button>
        )}
      </div>

      <Link to={localizePath(`/book/${ocaid}`)} className="mt-2.5 block space-y-1">
        <h3 className="line-clamp-2 text-body-sm-strong text-ink transition-colors duration-150 group-hover:text-primary">
          {title}
        </h3>
        <p className="line-clamp-1 text-caption-md text-mute">{displayAuthors}</p>

        {clampedProgress > 0 && (
          <div
            className="mt-1.5 h-[3px] w-full overflow-hidden rounded-full bg-hairline-soft"
            aria-label={`${Math.round(clampedProgress)}${t.home.percentComplete}`}
          >
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-200 ease-out"
              style={{ width: `${clampedProgress}%` }}
            />
          </div>
        )}
      </Link>
    </article>
  );
}
