import { liveQuery } from 'dexie';
import { Bookmark, BookOpen, Check } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AdSlot } from '../components/common/AdSlot';
import {
  Breadcrumbs,
  buildBreadcrumbListJsonLd,
} from '../components/common/Breadcrumbs';
import { ReadingPathSkeleton } from '../components/common/Skeleton';
import { BookCover } from '../components/hub/BookCover';
import { HubLayout } from '../components/layout/HubLayout';
import {
  getAllProgress,
  getAllShelfBooks,
  upsertShelfBook,
} from '../db/shelfRepo';
import { getSiteUrl, usePageMeta } from '../hooks/usePageMeta';
import { useTranslation } from '../i18n/useTranslation';
import {
  getCachedCuratedCatalog,
  getCachedReadingPaths,
  loadCuratedCatalog,
  loadReadingPaths,
} from '../services/catalogService';
import {
  getArchiveThumbnailUrl,
  getOpenLibraryCoverUrl,
} from '../services/openLibraryApi';
import type { CuratedBook, ReadingPath } from '../types/book';
import type { ReadingProgress, ShelfBook } from '../types/storage';

export function ReadingPathPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { locale, t, localizePath } = useTranslation();

  const [allPaths, setAllPaths] = useState<ReadingPath[]>(
    () => getCachedReadingPaths()?.paths ?? [],
  );
  const [books, setBooks] = useState<CuratedBook[]>(
    () => getCachedCuratedCatalog()?.books ?? [],
  );
  const [loaded, setLoaded] = useState(
    () => getCachedReadingPaths() !== null && getCachedCuratedCatalog() !== null,
  );
  const [shelfBooks, setShelfBooks] = useState<ShelfBook[]>([]);
  const [progressList, setProgressList] = useState<ReadingProgress[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    if (!(getCachedReadingPaths() !== null && getCachedCuratedCatalog() !== null)) {
      setLoaded(false);
    }
    Promise.all([loadReadingPaths(controller.signal), loadCuratedCatalog(controller.signal)])
      .then(([pathsData, catalogData]) => {
        setAllPaths(pathsData.paths);
        setBooks(catalogData.books);
        setLoaded(true);
      })
      .catch(() => {
        setLoaded(true);
      });
    return () => controller.abort();
  }, [slug]);

  useEffect(() => {
    const subShelf = liveQuery(() => getAllShelfBooks()).subscribe({
      next: (items) => setShelfBooks(items),
    });
    const subProgress = liveQuery(() => getAllProgress()).subscribe({
      next: (items) => setProgressList(items),
    });
    return () => {
      subShelf.unsubscribe();
      subProgress.unsubscribe();
    };
  }, []);

  const currentPath = useMemo(
    () => allPaths.find((item) => item.slug === slug) ?? null,
    [allPaths, slug],
  );

  const booksMap = useMemo(
    () => new Map(books.map((book) => [book.ocaid, book])),
    [books],
  );

  const shelfSet = useMemo(
    () => new Set(shelfBooks.map((book) => book.ocaid)),
    [shelfBooks],
  );

  const progressMap = useMemo(
    () => new Map(progressList.map((item) => [item.ocaid, item.percentage])),
    [progressList],
  );

  const resolvedSteps = useMemo(() => {
    if (!currentPath) {
      return [];
    }
    return currentPath.steps
      .map((step, idx) => {
        const book = booksMap.get(step.ocaid);
        if (!book) {
          return null;
        }
        return {
          position: idx + 1,
          book,
          stepNote: step.step_note[locale],
        };
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null);
  }, [currentPath, booksMap, locale]);

  const otherPaths = useMemo(
    () => allPaths.filter((item) => item.slug !== slug),
    [allPaths, slug],
  );

  const isNotFound = loaded && !currentPath;
  const siteUrl = getSiteUrl();
  const homeUrl = locale === 'en' ? `${siteUrl}/en` : `${siteUrl}/`;
  const canonicalUrl =
    locale === 'en'
      ? `${siteUrl}/en/path/${encodeURIComponent(slug)}`
      : `${siteUrl}/path/${encodeURIComponent(slug)}`;

  const firstStepBook = resolvedSteps[0]?.book;
  const ogImage = firstStepBook
    ? firstStepBook.cover_id !== null
      ? getOpenLibraryCoverUrl(firstStepBook.cover_id, 'L')
      : getArchiveThumbnailUrl(firstStepBook.ocaid)
    : null;

  const itemListJsonLd = useMemo(() => {
    if (!currentPath) {
      return null;
    }
    return [
      {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: currentPath.title[locale],
        description: currentPath.summary[locale],
        url: canonicalUrl,
        inLanguage: locale,
        numberOfItems: resolvedSteps.length,
        itemListElement: resolvedSteps.map((step) => ({
          '@type': 'ListItem',
          position: step.position,
          name: step.book.title,
          url:
            locale === 'en'
              ? `${siteUrl}/en/book/${encodeURIComponent(step.book.ocaid)}`
              : `${siteUrl}/book/${encodeURIComponent(step.book.ocaid)}`,
        })),
      },
      buildBreadcrumbListJsonLd([
        { label: t.nav.home, url: homeUrl },
        { label: currentPath.title[locale], url: canonicalUrl },
      ]),
    ];
  }, [currentPath, locale, canonicalUrl, homeUrl, resolvedSteps, siteUrl, t.nav.home]);

  usePageMeta({
    title: isNotFound
      ? t.seo.notFoundTitle
      : currentPath
        ? `${currentPath.title[locale]} | ${t.seo.pathTitleSuffix}`
        : t.seo.homeTitle,
    description: isNotFound
      ? t.readingPath.notFoundBody
      : currentPath
        ? currentPath.summary[locale]
        : t.seo.homeDescription,
    indexable: Boolean(currentPath),
    ogType: 'website',
    ogImage,
    jsonLd: itemListJsonLd,
  });

  const handleSaveStep = async (book: CuratedBook) => {
    await upsertShelfBook({
      ocaid: book.ocaid,
      workKey: book.work_key,
      title: book.title,
      authors: book.authors,
      firstPublishYear: book.first_publish_year,
      coverId: book.cover_id,
      assets: book.assets,
      status: 'want',
    });
  };

  if (isNotFound) {
    return (
      <HubLayout>
        <div className="mx-auto max-w-md py-16 text-center">
          <p className="font-mono text-body-sm font-semibold text-primary">404</p>
          <h1 className="mt-2 text-heading-xl font-bold text-ink">
            {t.readingPath.notFoundTitle}
          </h1>
          <p className="mt-2 text-body-sm text-mute">{t.readingPath.notFoundBody}</p>
          <div className="mt-6">
            <Link
              to={localizePath('/')}
              className="inline-flex min-h-[44px] items-center rounded-full bg-primary px-6 text-button-md text-on-primary transition-colors hover:bg-primary-pressed md:h-10 md:min-h-0"
            >
              {t.common.goHome}
            </Link>
          </div>
        </div>
      </HubLayout>
    );
  }

  return (
    <HubLayout>
      <div className="mx-auto max-w-5xl">
      {!loaded || !currentPath ? (
        <ReadingPathSkeleton />
      ) : (
        <div className="space-y-8">
          <Breadcrumbs
            items={[
              { label: t.nav.home, to: localizePath('/') },
              { label: currentPath.title[locale] },
            ]}
          />

          <header className="space-y-3 rounded-lg bg-surface-soft p-6 md:p-8">
            <h1 className="font-serif text-display-lg-mobile font-bold text-ink md:text-display-lg">
              {currentPath.title[locale]}
            </h1>
            <p className="max-w-3xl text-body-md leading-relaxed text-body">
              {currentPath.summary[locale]}
            </p>
            <p className="tabular-nums text-body-sm font-medium text-mute">
              {resolvedSteps.length} {t.home.booksCount}, {t.readingPath.estimatedTotalLabel}: ±
              {currentPath.estimated_total_hours} {t.home.pathHoursUnit}
            </p>

            {currentPath.audience_note?.[locale] && (
              <div className="border-t border-hairline-soft pt-3">
                <h2 className="text-caption-md font-semibold text-mute">
                  {t.readingPath.audienceHeading}
                </h2>
                <p className="mt-1 max-w-3xl text-body-sm leading-relaxed text-body">
                  {currentPath.audience_note[locale]}
                </p>
              </div>
            )}
          </header>

          <AdSlot
            slotId={import.meta.env.VITE_ADSENSE_SLOT_PATH || '3000000001'}
            format="horizontal"
            allowed={loaded && Boolean(currentPath)}
          />

          <ol className="space-y-5">
            {resolvedSteps.map(({ position, book, stepNote }) => {
              const isOnShelf = shelfSet.has(book.ocaid);
              const pct = progressMap.get(book.ocaid) ?? 0;

              return (
                <li
                  key={book.ocaid}
                  className="flex flex-col gap-5 rounded-lg bg-surface-soft p-5 sm:flex-row sm:items-start md:p-6"
                >
                  <div className="flex items-start gap-4 sm:shrink-0">
                    <span className="tabular-nums flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink font-mono text-button-sm text-on-dark">
                      {position}
                    </span>

                    <Link
                      to={localizePath(`/book/${book.ocaid}`)}
                      className="block w-24 shrink-0 overflow-hidden rounded-sm border border-hairline-soft bg-surface-card sm:w-28"
                    >
                      <div className="aspect-[2/3]">
                        <BookCover
                          ocaid={book.ocaid}
                          title={book.title}
                          authors={book.authors}
                          coverId={book.cover_id}
                          size="M"
                        />
                      </div>
                    </Link>
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-caption-md font-medium text-mute">
                          {t.readingPath.stepLabel} {position}
                        </span>
                        {isOnShelf && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-success-pale px-2.5 py-0.5 text-caption-md font-semibold text-success-deep">
                            <Check className="h-3 w-3" aria-hidden="true" />
                            <span>{t.readingPath.onYourShelf}</span>
                          </span>
                        )}
                      </div>

                      <h2 className="font-serif text-heading-lg font-semibold text-ink">
                        <Link
                          to={localizePath(`/book/${book.ocaid}`)}
                          className="hover:text-primary"
                        >
                          {book.title}
                        </Link>
                      </h2>

                      <p className="text-body-sm text-mute">
                        {book.authors.join(', ')}
                        {book.first_publish_year ? ` (${book.first_publish_year})` : ''}
                        {book.page_count ? `, ${book.page_count} ${t.home.pagesUnit}` : ''}
                      </p>

                      <p className="max-w-2xl text-body-md leading-relaxed text-body">
                        {stepNote}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <Link
                        to={localizePath(`/read/${book.ocaid}`)}
                        className="inline-flex h-11 items-center gap-2 rounded-md bg-primary px-4 text-button-md text-on-primary transition-colors duration-150 hover:bg-primary-pressed md:h-10"
                      >
                        <BookOpen className="h-4 w-4" aria-hidden="true" />
                        <span className="tabular-nums">
                          {pct > 0
                            ? `${t.book.continueReading} (${Math.round(pct)}%)`
                            : t.book.readNow}
                        </span>
                      </Link>

                      {!isOnShelf && (
                        <button
                          type="button"
                          onClick={() => void handleSaveStep(book)}
                          className="inline-flex h-11 items-center gap-2 rounded-md bg-secondary-bg px-4 text-button-md text-on-secondary transition-colors duration-150 hover:bg-secondary-pressed md:h-10"
                        >
                          <Bookmark className="h-4 w-4" aria-hidden="true" />
                          <span>{t.readingPath.saveStepToShelf}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>

          {otherPaths.length > 0 && (
            <section aria-labelledby="other-paths-heading" className="space-y-4 pt-4">
              <h2 id="other-paths-heading" className="text-heading-lg font-semibold text-ink">
                {t.readingPath.otherPaths}
              </h2>
              <div className="grid gap-4 md:grid-cols-3">
                {otherPaths.map((other) => (
                  <Link
                    key={other.slug}
                    to={localizePath(`/path/${other.slug}`)}
                    className="rounded-md bg-surface-soft p-4 transition-colors duration-150 hover:bg-surface-card"
                  >
                    <h3 className="font-serif text-heading-md font-semibold text-ink">
                      {other.title[locale]}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-body-sm text-mute">
                      {other.summary[locale]}
                    </p>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
      </div>
    </HubLayout>
  );
}
