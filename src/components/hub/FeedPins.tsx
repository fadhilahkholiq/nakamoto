import { ArrowRight, BookOpen, Eye, Highlighter, RefreshCw, User } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Annotation } from '../../types/storage';
import { useTranslation } from '../../i18n/useTranslation';
import type { AuthorProfile, CuratedBook, ReadingPath } from '../../types/book';
import { BookCover } from './BookCover';

interface QuotePinCardProps {
  books: CuratedBook[];
  darkVariant?: boolean;
}

export function QuotePinCard({ books, darkVariant = false }: QuotePinCardProps) {
  const { t, localizePath } = useTranslation();

  const quoteBooks = useMemo(
    () => books.filter((book) => Boolean(book.first_sentence?.trim())),
    [books],
  );

  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);

  const currentBook = quoteBooks[index % quoteBooks.length];
  if (!currentBook) {
    return null;
  }

  const handleAnother = () => {
    if (quoteBooks.length <= 1) {
      return;
    }
    setIndex((prev) => (prev + 1) % quoteBooks.length);
    setRevealed(false);
  };

  return (
    <article
      className={`rounded-md p-5 transition-shadow duration-200 hover:shadow-[var(--shadow-pin-hover)] ${
        darkVariant
          ? 'bg-surface-dark text-on-dark'
          : 'border border-hairline-soft bg-surface-soft text-ink'
      }`}
    >
      <p
        className={`text-caption-md font-semibold ${
          darkVariant ? 'text-on-dark-mute' : 'text-mute'
        }`}
      >
        {t.home.pinQuoteLabel}
      </p>

      <blockquote className="mt-3 font-serif text-heading-md italic leading-relaxed">
        “{currentBook.first_sentence}”
      </blockquote>

      {revealed ? (
        <div
          className={`mt-4 flex items-center gap-3 rounded-sm p-2.5 ${
            darkVariant ? 'bg-white/10' : 'border border-hairline-soft bg-canvas'
          }`}
        >
          <Link
            to={localizePath(`/book/${currentBook.ocaid}`)}
            className="block h-14 w-10 shrink-0 overflow-hidden rounded-sm bg-surface-card"
          >
            <BookCover
              ocaid={currentBook.ocaid}
              title={currentBook.title}
              authors={currentBook.authors}
              coverId={currentBook.cover_id}
              size="M"
              compact
            />
          </Link>
          <div className="min-w-0 flex-1">
            <Link
              to={localizePath(`/book/${currentBook.ocaid}`)}
              className={`line-clamp-2 text-body-sm-strong hover:underline ${
                darkVariant ? 'text-on-dark' : 'text-ink'
              }`}
            >
              {currentBook.title}
            </Link>
            <p
              className={`truncate text-caption-md ${
                darkVariant ? 'text-on-dark-mute' : 'text-mute'
              }`}
            >
              {currentBook.authors[0] ?? t.book.unknownAuthor}
            </p>
          </div>
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {!revealed ? (
          <button
            type="button"
            onClick={() => setRevealed(true)}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 text-button-sm transition-colors ${
              darkVariant
                ? 'bg-canvas text-ink hover:bg-surface-card'
                : 'bg-primary text-on-primary hover:bg-primary-pressed'
            }`}
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.home.revealBook}</span>
          </button>
        ) : (
          <Link
            to={localizePath(`/book/${currentBook.ocaid}`)}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 text-button-sm transition-colors ${
              darkVariant
                ? 'bg-canvas text-ink hover:bg-surface-card'
                : 'bg-ink text-on-dark hover:bg-charcoal'
            }`}
          >
            <span>{t.home.openEdition}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        )}

        {quoteBooks.length > 1 && (
          <button
            type="button"
            onClick={handleAnother}
            aria-label={t.home.anotherQuote}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3 text-button-sm transition-colors ${
              darkVariant
                ? 'bg-white/15 text-on-dark hover:bg-white/25'
                : 'bg-surface-card text-ink hover:bg-secondary-bg'
            }`}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.home.anotherQuote}</span>
          </button>
        )}
      </div>
    </article>
  );
}

interface BoardPinCardProps {
  path: ReadingPath;
  books: CuratedBook[];
}

export function BoardPinCard({ path, books }: BoardPinCardProps) {
  const { locale, t, localizePath } = useTranslation();

  const previewBooks = path.steps
    .map((step) => books.find((b) => b.ocaid === step.ocaid))
    .filter((b): b is CuratedBook => Boolean(b))
    .slice(0, 3);

  return (
    <Link
      to={localizePath(`/path/${path.slug}`)}
      className="group block overflow-hidden rounded-md border border-hairline-soft bg-canvas p-3.5 transition-shadow duration-200 hover:border-hairline hover:shadow-[var(--shadow-pin-hover)]"
    >
      <div className="grid grid-cols-3 gap-1.5 overflow-hidden rounded-sm">
        {previewBooks.map((book) => (
          <div key={book.ocaid} className="aspect-[2/3] overflow-hidden bg-surface-card">
            <BookCover
              ocaid={book.ocaid}
              title={book.title}
              authors={book.authors}
              coverId={book.cover_id}
              size="M"
              mini
              className="transition-transform duration-200 group-hover:scale-[1.03]"
            />
          </div>
        ))}
      </div>

      <div className="mt-3 space-y-1.5">
        <span className="inline-block rounded-full bg-surface-card px-2.5 py-0.5 text-caption-md font-medium text-ink-soft">
          {t.home.pinPathLabel}
        </span>
        <h3 className="font-serif text-heading-md font-semibold text-ink transition-colors group-hover:text-primary">
          {path.title[locale]}
        </h3>
        <p className="line-clamp-2 text-caption-md text-body">
          {path.summary[locale]}
        </p>
        <p className="tabular-nums text-caption-md text-mute">
          {path.steps.length} {t.home.booksCount}, ±{path.estimated_total_hours} {t.home.pathHoursUnit}
        </p>
      </div>
    </Link>
  );
}

interface AuthorPinCardProps {
  author: AuthorProfile;
  booksCount: number;
  sampleBook: CuratedBook;
}

export function AuthorPinCard({
  author,
  booksCount,
  sampleBook,
}: AuthorPinCardProps) {
  const { t, localizePath } = useTranslation();
  const lifespan = [author.birth_date, author.death_date]
    .filter(Boolean)
    .join(' – ');

  return (
    <Link
      to={localizePath(`/book/${sampleBook.ocaid}`)}
      className="group block rounded-md border border-hairline-soft bg-canvas p-4 transition-shadow duration-200 hover:border-hairline hover:shadow-[var(--shadow-pin-hover)]"
    >
      <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-card px-2.5 py-0.5 text-caption-md font-medium text-ink-soft">
        <User className="h-3.5 w-3.5 shrink-0 text-mute" aria-hidden="true" />
        <span>{t.home.pinAuthorLabel}</span>
      </span>

      <h3 className="mt-2.5 font-serif text-heading-md font-semibold leading-snug text-ink transition-colors group-hover:text-primary">
        {author.name}
      </h3>
      <div className="mt-0.5 space-y-0.5 tabular-nums text-caption-md text-mute">
        {lifespan && <p>{lifespan}</p>}
        <p>
          {booksCount} {t.home.pinAuthorWorksUnit}
        </p>
      </div>
      {author.bio && (
        <p className="mt-2 line-clamp-3 text-body-sm leading-relaxed text-body">
          {author.bio}
        </p>
      )}

      <div className="mt-3.5 flex items-center gap-2.5 border-t border-hairline-soft pt-3">
        <div className="aspect-[2/3] w-7 shrink-0 overflow-hidden rounded-[4px] bg-surface-card ring-1 ring-black/[0.06]">
          <BookCover
            ocaid={sampleBook.ocaid}
            title={sampleBook.title}
            authors={sampleBook.authors}
            coverId={sampleBook.cover_id}
            size="M"
            mini
          />
        </div>
        <p className="min-w-0 flex-1 line-clamp-2 text-caption-md font-semibold leading-snug text-ink transition-colors group-hover:text-primary">
          {sampleBook.title}
        </p>
        <BookOpen className="h-3.5 w-3.5 shrink-0 text-mute transition-colors group-hover:text-primary" aria-hidden="true" />
      </div>
    </Link>
  );
}

interface HighlightPinCardProps {
  annotation: Annotation;
  bookTitle?: string;
}

const HIGHLIGHT_PIN_SURFACE: Record<Annotation['color'], string> = {
  amber: 'bg-[var(--highlight-amber-light)] border-amber-300/60',
  mint: 'bg-[var(--highlight-mint-light)] border-emerald-300/60',
  rose: 'bg-[var(--highlight-rose-light)] border-rose-300/60',
  sky: 'bg-[var(--highlight-sky-light)] border-sky-300/60',
};

export function HighlightPinCard({
  annotation,
  bookTitle,
}: HighlightPinCardProps) {
  const { t, localizePath } = useTranslation();

  return (
    <Link
      to={localizePath(`/read/${annotation.ocaid}`)}
      className={`group block rounded-md border p-4 transition-shadow duration-200 hover:shadow-[var(--shadow-pin-hover)] ${HIGHLIGHT_PIN_SURFACE[annotation.color]}`}
    >
      <span className="inline-flex items-center gap-1.5 text-caption-md font-semibold text-ink-soft">
        <Highlighter className="h-3.5 w-3.5" aria-hidden="true" />
        {t.home.pinHighlightLabel}
      </span>

      <blockquote className="mt-2.5 line-clamp-4 font-serif text-body-md italic leading-relaxed text-ink">
        “{annotation.quote}”
      </blockquote>

      {annotation.note && (
        <p className="mt-2 line-clamp-2 text-caption-md text-body">
          {annotation.note}
        </p>
      )}

      {bookTitle && (
        <p className="mt-3 truncate border-t border-black/10 pt-2.5 text-caption-md font-semibold text-ink">
          {bookTitle}
        </p>
      )}
    </Link>
  );
}
