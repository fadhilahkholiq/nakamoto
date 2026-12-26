import {
  AlertTriangle,
  Bookmark,
  BookOpen,
  Check,
  Download,
  ExternalLink,
  Loader2,
  RotateCw,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AdSlot } from '../components/common/AdSlot';
import {
  Breadcrumbs,
  buildBreadcrumbListJsonLd,
} from '../components/common/Breadcrumbs';
import { BookDetailSkeleton } from '../components/common/Skeleton';
import { AuthorCard } from '../components/detail/AuthorCard';
import { CitationBox } from '../components/detail/CitationBox';
import { PeekInsideStrip } from '../components/detail/PeekInsideStrip';
import { RelatedBooks } from '../components/detail/RelatedBooks';
import { BookCover } from '../components/hub/BookCover';
import { HubLayout } from '../components/layout/HubLayout';
import { slugifySubject } from '../constants/taxonomy';
import {
  getProgress,
  getShelfBook,
  removeShelfBook,
  updateShelfStatus,
  upsertShelfBook,
} from '../db/shelfRepo';
import { getSiteUrl, usePageMeta } from '../hooks/usePageMeta';
import { useVerifiedBook } from '../hooks/useVerifiedBook';
import { useTranslation } from '../i18n/useTranslation';
import {
  findCuratedBook,
  getCachedCuratedCatalog,
  getCachedReadingPaths,
  getCollectionById,
  getReadingPathsForBook,
} from '../services/catalogService';
import {
  getArchiveDetailsUrl,
  getArchiveDownloadUrl,
} from '../services/internetArchiveApi';
import {
  getArchiveThumbnailUrl,
  getOpenLibraryCoverUrl,
  getOpenLibraryWorkUrl,
} from '../services/openLibraryApi';
import type { CuratedBook, CuratedCollection, ReadingPath } from '../types/book';
import type { ReadingProgress, ShelfBook, ShelfStatus } from '../types/storage';

export function BookDetailPage() {
  const { ocaid = '' } = useParams<{ ocaid: string }>();
  const { locale, t, localizePath } = useTranslation();

  const initialCatalog = getCachedCuratedCatalog();
  const initialCurated =
    initialCatalog?.books.find((book) => book.ocaid === ocaid) ?? null;
  const initialCollection =
    initialCurated?.collection_ids?.[0]
      ? initialCatalog?.collections.find(
          (col) => col.id === initialCurated.collection_ids[0],
        ) ?? null
      : null;
  const initialPaths =
    getCachedReadingPaths()?.paths.filter((p) =>
      p.steps.some((step) => step.ocaid === ocaid),
    ) ?? [];

  const [curatedBook, setCuratedBook] = useState<CuratedBook | null>(initialCurated);
  const [curatedChecked, setCuratedChecked] = useState<boolean>(
    () => initialCatalog !== null,
  );
  const [primaryCollection, setPrimaryCollection] = useState<CuratedCollection | null>(
    initialCollection,
  );
  const [containingPaths, setContainingPaths] = useState<ReadingPath[]>(initialPaths);
  const [shelfBook, setShelfBook] = useState<ShelfBook | null>(null);
  const [progress, setProgress] = useState<ReadingProgress | null>(null);
  const [isSavingShelf, setIsSavingShelf] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const cachedCat = getCachedCuratedCatalog();
    const cachedBook = cachedCat?.books.find((book) => book.ocaid === ocaid) ?? null;
    setCuratedBook(cachedBook);
    setCuratedChecked(cachedCat !== null);
    setPrimaryCollection(
      cachedBook?.collection_ids?.[0]
        ? cachedCat?.collections.find(
            (col) => col.id === cachedBook.collection_ids[0],
          ) ?? null
        : null,
    );
    setContainingPaths(
      getCachedReadingPaths()?.paths.filter((p) =>
        p.steps.some((step) => step.ocaid === ocaid),
      ) ?? [],
    );

    findCuratedBook(ocaid, controller.signal)
      .then((found) => {
        if (controller.signal.aborted) {
          return;
        }
        setCuratedBook(found);
        setCuratedChecked(true);
        const primaryColId = found?.collection_ids?.[0];
        if (primaryColId) {
          void getCollectionById(primaryColId, controller.signal)
            .then((col) => {
              if (!controller.signal.aborted) {
                setPrimaryCollection(col);
              }
            })
            .catch(() => {
              if (!controller.signal.aborted) {
                setPrimaryCollection(null);
              }
            });
        } else {
          setPrimaryCollection(null);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setCuratedBook(null);
          setCuratedChecked(true);
          setPrimaryCollection(null);
        }
      });

    getReadingPathsForBook(ocaid, controller.signal)
      .then((paths) => {
        if (!controller.signal.aborted) {
          setContainingPaths(paths);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setContainingPaths([]);
        }
      });

    return () => controller.abort();
  }, [ocaid]);

  useEffect(() => {
    setShelfBook(null);
    setProgress(null);
    if (!ocaid) {
      return;
    }
    let active = true;

    Promise.all([getShelfBook(ocaid), getProgress(ocaid)])
      .then(([shelf, prog]) => {
        if (!active) {
          return;
        }
        setShelfBook(shelf ?? null);
        setProgress(prog ?? null);
      })
      .catch(() => {
        // Ignore IndexedDB read failures in restricted contexts.
      });

    return () => {
      active = false;
    };
  }, [ocaid]);

  const { verified, isLoading, error, isRestricted, retry } = useVerifiedBook(
    ocaid,
    curatedBook,
  );

  const title = curatedBook?.title ?? verified?.title ?? shelfBook?.title ?? ocaid;
  const authors =
    (curatedBook && curatedBook.authors.length > 0 ? curatedBook.authors : null) ??
    (verified && verified.authors.length > 0 ? verified.authors : null) ??
    shelfBook?.authors ??
    [];
  const authorKeys = curatedBook?.author_keys ?? [];
  const year =
    curatedBook?.first_publish_year ?? verified?.year ?? shelfBook?.firstPublishYear ?? null;
  const coverId = curatedBook?.cover_id ?? verified?.coverId ?? shelfBook?.coverId ?? null;
  const subjects =
    (curatedBook && curatedBook.subjects.length > 0 ? curatedBook.subjects : null) ??
    verified?.subjects ??
    [];
  const subjectPlaces = curatedBook?.subject_places ?? [];
  const subjectTimes = curatedBook?.subject_times ?? [];
  const languages =
    (curatedBook && curatedBook.language.length > 0 ? curatedBook.language : null) ??
    verified?.language ??
    [];
  const synopsis = curatedBook?.description ?? verified?.description ?? null;
  const localizedSynopsis = curatedBook?.description_i18n?.[locale] ?? null;
  const editorialNote = curatedBook?.editorial_note?.[locale] ?? null;
  const displaySynopsis = localizedSynopsis ?? synopsis;
  const isFallbackEnglishOnId =
    locale === 'id' &&
    !localizedSynopsis &&
    Boolean(synopsis) &&
    !languages.some((l) => l.toLowerCase().startsWith('ind'));

  const firstSentence = curatedBook?.first_sentence ?? null;
  const pageCount = curatedBook?.page_count ?? null;
  const readingMinutes = curatedBook?.reading_minutes ?? null;

  const epubFile = verified?.epubFile ?? curatedBook?.assets.epub_file ?? null;
  const pdfFile = verified?.pdfFile ?? curatedBook?.assets.pdf_file ?? null;
  const hasIiif = verified?.hasIiif ?? curatedBook?.assets.has_iiif ?? false;
  const canRead = !isRestricted && (Boolean(verified?.isPublic) || Boolean(curatedBook));
  const isIndexable = Boolean(ocaid) && canRead && !(Boolean(error) && !curatedBook);
  const ogImageUrl =
    coverId !== null
      ? getOpenLibraryCoverUrl(coverId, 'L')
      : ocaid
        ? getArchiveThumbnailUrl(ocaid)
        : null;

  const siteUrl = getSiteUrl();
  const homeUrl = locale === 'en' ? `${siteUrl}/en` : `${siteUrl}/`;
  const categoriesUrl = locale === 'en' ? `${siteUrl}/en/categories` : `${siteUrl}/categories`;
  const bookUrl =
    locale === 'en'
      ? `${siteUrl}/en/book/${encodeURIComponent(ocaid)}`
      : `${siteUrl}/book/${encodeURIComponent(ocaid)}`;
  const authorDisplay = authors.length > 0 ? authors.join(', ') : t.book.unknownAuthor;

  const metaTitle = useMemo(() => {
    if (locale === 'id') {
      if (epubFile && pdfFile) {
        return `${title} — ${authorDisplay} | Baca Online (EPUB) & Unduh PDF Gratis — Nakamoto`;
      }
      if (epubFile) {
        return `${title} — ${authorDisplay} | Baca Online (EPUB) Gratis — Nakamoto`;
      }
      if (hasIiif) {
        return `${title} — ${authorDisplay} | Baca Pindaian Asli Online Gratis — Nakamoto`;
      }
      return `${title} — ${authorDisplay} | ${t.seo.bookTitleSuffix}`;
    }
    if (epubFile && pdfFile) {
      return `${title} by ${authorDisplay} | Read Free Online (EPUB) & PDF — Nakamoto`;
    }
    if (epubFile) {
      return `${title} by ${authorDisplay} | Read Free Online (EPUB) — Nakamoto`;
    }
    if (hasIiif) {
      return `${title} by ${authorDisplay} | Read Original Scans Free Online — Nakamoto`;
    }
    return `${title} by ${authorDisplay} | ${t.seo.bookTitleSuffix}`;
  }, [locale, epubFile, pdfFile, hasIiif, title, authorDisplay, t.seo.bookTitleSuffix]);

  const metaDescription = useMemo(() => {
    if (displaySynopsis) {
      return displaySynopsis.slice(0, 160);
    }
    const formatNote =
      epubFile && pdfFile
        ? '(EPUB & PDF)'
        : epubFile
          ? '(EPUB)'
          : hasIiif
            ? locale === 'id'
              ? '(Pindaian Asli IIIF)'
              : '(Original IIIF Scans)'
            : '';
    return `${t.seo.bookDescriptionPrefix} ${title} (${authorDisplay}) ${formatNote}.`.trim();
  }, [displaySynopsis, epubFile, pdfFile, hasIiif, locale, t.seo.bookDescriptionPrefix, title, authorDisplay]);

  const bookJsonLd = useMemo(() => {
    if (!isIndexable) {
      return null;
    }
    const sameAs: string[] = [getArchiveDetailsUrl(ocaid)];
    if (curatedBook?.work_key) {
      sameAs.push(getOpenLibraryWorkUrl(curatedBook.work_key));
    }
    const bookSchema: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'Book',
      name: title,
      author: authors.map((name) => ({ '@type': 'Person', name })),
      isAccessibleForFree: true,
      inLanguage: languages[0] ?? locale,
      url: bookUrl,
      image: ogImageUrl,
      sameAs,
      ...(displaySynopsis ? { description: displaySynopsis } : {}),
      ...(pageCount ? { numberOfPages: pageCount } : {}),
      ...(year ? { datePublished: String(year) } : {}),
    };

    const crumbItems = [
      { label: t.nav.home, url: homeUrl },
      ...(primaryCollection
        ? [
            { label: t.nav.categories, url: categoriesUrl },
            {
              label: primaryCollection.title[locale],
              url:
                locale === 'en'
                  ? `${siteUrl}/en/collection/${encodeURIComponent(primaryCollection.id)}`
                  : `${siteUrl}/collection/${encodeURIComponent(primaryCollection.id)}`,
            },
          ]
        : []),
      { label: title, url: bookUrl },
    ];

    return [bookSchema, buildBreadcrumbListJsonLd(crumbItems)];
  }, [
    isIndexable,
    ocaid,
    curatedBook,
    title,
    authors,
    languages,
    locale,
    bookUrl,
    homeUrl,
    categoriesUrl,
    siteUrl,
    ogImageUrl,
    displaySynopsis,
    pageCount,
    year,
    primaryCollection,
    t.nav.home,
    t.nav.categories,
  ]);

  usePageMeta({
    title: metaTitle,
    description: metaDescription,
    indexable: isIndexable,
    ogType: 'book',
    ogImage: ogImageUrl,
    jsonLd: bookJsonLd,
  });

  const handleSaveToShelf = async () => {
    if (!ocaid || isSavingShelf) {
      return;
    }
    setIsSavingShelf(true);
    try {
      const saved = await upsertShelfBook({
        ocaid,
        workKey: curatedBook?.work_key ?? null,
        title,
        authors,
        firstPublishYear: year,
        coverId,
        assets: {
          epub_file: epubFile,
          pdf_file: pdfFile,
          has_iiif: hasIiif,
        },
        status: progress && progress.percentage > 0 ? 'reading' : 'want',
      });
      setShelfBook(saved);
    } finally {
      setIsSavingShelf(false);
    }
  };

  const handleChangeStatus = async (nextStatus: ShelfStatus) => {
    if (!ocaid || isSavingShelf) {
      return;
    }
    setIsSavingShelf(true);
    try {
      await updateShelfStatus(ocaid, nextStatus);
      setShelfBook((prev) =>
        prev ? { ...prev, status: nextStatus, updatedAt: Date.now() } : prev,
      );
    } finally {
      setIsSavingShelf(false);
    }
  };

  const handleRemoveFromShelf = async () => {
    if (!ocaid || isSavingShelf) {
      return;
    }
    setIsSavingShelf(true);
    try {
      await removeShelfBook(ocaid);
      setShelfBook(null);
    } finally {
      setIsSavingShelf(false);
    }
  };

  const statusOptions: { value: ShelfStatus; label: string }[] = [
    { value: 'want', label: t.book.statusWant },
    { value: 'reading', label: t.book.statusReading },
    { value: 'finished', label: t.book.statusFinished },
  ];

  const readingDurationText =
    readingMinutes !== null
      ? readingMinutes >= 90
        ? `±${Math.round(readingMinutes / 60)} ${t.home.hoursReadUnit}`
        : `±${readingMinutes} ${t.home.minutesReadUnit}`
      : null;

  const relatedSourceBook = useMemo(() => {
    if (curatedBook) {
      return curatedBook;
    }
    if (subjects.length === 0 && languages.length === 0) {
      return null;
    }
    return {
      ocaid,
      collection_ids: [] as string[],
      subjects,
      language: languages,
      era: 'unknown' as const,
    };
  }, [curatedBook, ocaid, subjects, languages]);

  const showInitialSkeleton =
    !curatedChecked || (!curatedBook && !verified && !shelfBook && isLoading);

  return (
    <HubLayout>
      {showInitialSkeleton ? (
        <BookDetailSkeleton />
      ) : (
        <div className="mx-auto max-w-[1320px] space-y-5">
        <Breadcrumbs
          items={[
            { label: t.nav.home, to: localizePath('/') },
            ...(primaryCollection
              ? [
                  { label: t.nav.categories, to: localizePath('/categories') },
                  {
                    label: primaryCollection.title[locale],
                    to: localizePath(`/collection/${primaryCollection.id}`),
                  },
                ]
              : []),
            { label: title },
          ]}
        />

        <article className="grid gap-4 rounded-lg bg-surface-soft p-4 sm:gap-6 sm:p-5 md:grid-cols-[240px_1fr] md:p-6 lg:grid-cols-[260px_1fr] lg:gap-8">
          <div className="mx-auto w-full max-w-[240px] space-y-3 md:max-w-none">
            <div className="mx-auto aspect-[2/3] w-36 overflow-hidden rounded-md border border-hairline-soft bg-surface-card shadow-sm sm:w-44 md:w-full">
              <BookCover
                ocaid={ocaid}
                title={title}
                authors={authors}
                coverId={coverId}
                size="L"
              />
            </div>

            {!isRestricted && (
              <div className="hidden md:block">
                <PeekInsideStrip ocaid={ocaid} hasIiif={hasIiif} bookTitle={title} />
              </div>
            )}
          </div>

          <div className="min-w-0 space-y-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {isRestricted ? (
                  <span className="rounded-full bg-error/10 px-2.5 py-0.5 text-caption-md font-semibold text-error">
                    {t.book.restrictedBadge}
                  </span>
                ) : (
                  <span className="rounded-full bg-success-pale px-2.5 py-0.5 text-caption-md font-semibold text-success-deep">
                    {t.book.publicDomainBadge}
                  </span>
                )}

                {!isRestricted && epubFile && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-canvas px-2.5 py-0.5 text-caption-md font-medium text-ink ring-1 ring-hairline-soft">
                    <Check className="h-3 w-3 text-success-deep" aria-hidden="true" />
                    {t.book.formatEpub}
                  </span>
                )}

                {!isRestricted && hasIiif && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-canvas px-2.5 py-0.5 text-caption-md font-medium text-ink ring-1 ring-hairline-soft">
                    <Check className="h-3 w-3 text-success-deep" aria-hidden="true" />
                    {t.book.formatScan}
                  </span>
                )}
              </div>

              <div>
                <h1 className="font-serif text-heading-xl font-bold text-ink md:text-display-lg">
                  {title}
                </h1>
                <p className="mt-1 text-body-md text-mute">
                  {authors.length > 0 ? authors.join(', ') : t.book.unknownAuthor}
                </p>
              </div>
            </div>

            {isLoading && (
              <div className="flex items-center gap-2 text-body-sm text-mute">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>{t.book.verifyLoading}</span>
              </div>
            )}

            {error && !isLoading && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-hairline bg-canvas p-3.5">
                <p className="text-body-sm text-error">{t.book.verifyError}</p>
                <button
                  type="button"
                  onClick={retry}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full bg-secondary-bg px-3.5 text-button-sm text-on-secondary hover:bg-secondary-pressed"
                >
                  <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.common.retry}</span>
                </button>
              </div>
            )}

            {isRestricted ? (
              <div className="space-y-3 rounded-md border border-hairline bg-canvas p-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-error" aria-hidden="true" />
                  <div className="space-y-1">
                    <h2 className="text-body-strong text-ink">{t.book.restrictedTitle}</h2>
                    <p className="text-body-sm text-mute">{t.book.restrictedBody}</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  {curatedBook?.work_key && (
                    <a
                      href={getOpenLibraryWorkUrl(curatedBook.work_key)}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-secondary-bg px-4 text-button-sm text-on-secondary transition-colors hover:bg-secondary-pressed md:min-h-[38px]"
                    >
                      <span>{t.book.openOnOpenLibrary}</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                  <a
                    href={getArchiveDetailsUrl(ocaid)}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-secondary-bg px-4 text-button-sm text-on-secondary transition-colors hover:bg-secondary-pressed md:min-h-[38px]"
                  >
                    <span>{t.book.openOnArchive}</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  {canRead && (
                    <Link
                      to={localizePath(`/read/${ocaid}`)}
                      onMouseEnter={() => {
                        void import('./ReaderPage');
                      }}
                      onFocus={() => {
                        void import('./ReaderPage');
                      }}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-primary px-5 text-button-md text-on-primary transition-colors duration-150 hover:bg-primary-pressed sm:w-auto md:h-10 md:min-h-0"
                    >
                      <BookOpen className="h-4 w-4" aria-hidden="true" />
                      <span className="tabular-nums">
                        {progress && progress.percentage > 0
                          ? `${t.book.continueReading} (${Math.round(progress.percentage)}%)`
                          : t.book.readNow}
                      </span>
                    </Link>
                  )}

                  {!shelfBook ? (
                    <button
                      type="button"
                      onClick={() => void handleSaveToShelf()}
                      disabled={isSavingShelf}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-secondary-bg px-4 text-button-md text-on-secondary transition-colors duration-150 hover:bg-secondary-pressed disabled:opacity-60 md:h-10 md:min-h-0"
                    >
                      <Bookmark className="h-4 w-4" aria-hidden="true" />
                      <span>{t.book.saveToShelf}</span>
                    </button>
                  ) : (
                    <span className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-success-pale px-4 text-button-md text-success-deep md:h-10 md:min-h-0">
                      <Check className="h-4 w-4" aria-hidden="true" />
                      <span>{t.book.savedOnShelf}</span>
                    </span>
                  )}

                  {pdfFile && (
                    <a
                      href={getArchiveDownloadUrl(ocaid, pdfFile)}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-border-control bg-canvas px-4 text-button-md text-ink transition-colors duration-150 hover:bg-surface-card md:h-10 md:min-h-0"
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                      <span>{t.book.downloadPdf}</span>
                    </a>
                  )}
                </div>

                {shelfBook && (
                  <div className="space-y-2.5 rounded-md border border-hairline-soft bg-canvas p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-caption-md font-medium text-mute">
                        {t.book.changeShelfStatus}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleRemoveFromShelf()}
                        disabled={isSavingShelf}
                        aria-label={t.book.removeFromShelf}
                        className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-full px-2.5 text-caption-md font-medium text-error transition-colors hover:bg-error/10 md:min-h-[28px]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t.book.removeFromShelf}</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap sm:items-center">
                      {statusOptions.map((option) => {
                        const isActive = shelfBook.status === option.value;
                        return (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() => void handleChangeStatus(option.value)}
                            disabled={isSavingShelf}
                            className={`inline-flex min-h-[40px] items-center justify-center rounded-full px-2 py-1 text-center text-[12px] font-medium leading-tight transition-colors sm:min-h-[32px] sm:px-3.5 sm:text-button-sm ${
                              isActive
                                ? 'bg-ink text-on-dark'
                                : 'bg-surface-card text-ink hover:bg-secondary-bg'
                            }`}
                          >
                            {option.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="pt-1 md:hidden">
                  <PeekInsideStrip ocaid={ocaid} hasIiif={hasIiif} bookTitle={title} />
                </div>
              </div>
            )}

            {/* Responsive metadata fact block: crisp 2-col stacked on mobile, compact inline strip on sm+ */}
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-y border-hairline-soft py-3 text-caption-md sm:flex sm:flex-wrap sm:items-baseline sm:gap-x-6 sm:gap-y-2 sm:py-2.5">
              {year && (
                <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-1.5">
                  <dt className="text-mute">
                    {t.book.publishYearLabel}
                    <span className="hidden sm:inline">:</span>
                  </dt>
                  <dd className="tabular-nums font-semibold text-ink">{year}</dd>
                </div>
              )}
              {pageCount && (
                <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-1.5">
                  <dt className="text-mute">
                    {t.book.pageCountLabel}
                    <span className="hidden sm:inline">:</span>
                  </dt>
                  <dd className="tabular-nums font-semibold text-ink">
                    {pageCount} {t.home.pagesUnit}
                  </dd>
                </div>
              )}
              {readingDurationText && (
                <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-1.5">
                  <dt className="text-mute">
                    {t.book.readingTimeLabel}
                    <span className="hidden sm:inline">:</span>
                  </dt>
                  <dd className="tabular-nums font-semibold text-ink">{readingDurationText}</dd>
                </div>
              )}
              {languages.length > 0 && (
                <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-1.5">
                  <dt className="text-mute">
                    {t.book.languageLabel}
                    <span className="hidden sm:inline">:</span>
                  </dt>
                  <dd className="font-semibold uppercase text-ink">{languages.join(', ')}</dd>
                </div>
              )}
              <div className="col-span-2 flex flex-col gap-0.5 sm:col-span-1 sm:flex-row sm:items-baseline sm:gap-1.5">
                <dt className="text-mute">
                  {t.book.ocaidLabel}
                  <span className="hidden sm:inline">:</span>
                </dt>
                <dd className="break-all font-mono text-ink sm:break-normal">{ocaid}</dd>
              </div>
            </dl>

            {(firstSentence || displaySynopsis || editorialNote) && (
              <div className="grid gap-4 pt-0.5 lg:grid-cols-2 lg:gap-5">
                {displaySynopsis && (
                  <div className={`space-y-1.5 ${!firstSentence && !editorialNote ? 'lg:col-span-2' : ''}`}>
                    <h2 className="text-caption-md font-semibold text-mute">
                      {t.book.synopsisHeading}
                    </h2>
                    <p
                      lang={isFallbackEnglishOnId ? 'en' : undefined}
                      className="text-body-sm leading-relaxed text-body"
                    >
                      {displaySynopsis}
                    </p>
                  </div>
                )}

                {editorialNote && (
                  <div className="space-y-1.5">
                    <h2 className="text-caption-md font-semibold text-mute">
                      {t.book.editorialNoteHeading}
                    </h2>
                    <p className="text-body-sm leading-relaxed text-body">
                      {editorialNote}
                    </p>
                  </div>
                )}

                {firstSentence && (
                  <div className={`space-y-1 ${editorialNote && displaySynopsis ? 'lg:col-span-2' : ''}`}>
                    <h2 className="text-caption-md font-medium text-mute">
                      {t.book.openingLineHeading}
                    </h2>
                    <blockquote className="font-serif text-body-md italic leading-relaxed text-ink">
                      “{firstSentence}”
                    </blockquote>
                  </div>
                )}
              </div>
            )}

            {containingPaths.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <span className="text-caption-md font-medium text-mute">
                  {t.book.readingPathsForBookHeading}:
                </span>
                {containingPaths.map((rp) => (
                  <Link
                    key={rp.slug}
                    to={localizePath(`/path/${rp.slug}`)}
                    className="inline-flex min-h-[36px] items-center rounded-full bg-ink px-3.5 py-1 text-caption-md font-medium text-on-dark transition-colors hover:bg-charcoal md:min-h-[28px]"
                  >
                    {rp.title[locale]}
                  </Link>
                ))}
              </div>
            )}

            {(subjects.length > 0 || subjectPlaces.length > 0 || subjectTimes.length > 0) && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {subjects.slice(0, 8).map((subject) => (
                  <Link
                    key={`sub-${subject}`}
                    to={localizePath(`/subject/${slugifySubject(subject)}`)}
                    className="inline-flex min-h-[38px] items-center rounded-full bg-canvas px-3 py-1 text-caption-md text-body ring-1 ring-hairline-soft transition-colors hover:ring-border-control hover:text-ink md:min-h-[28px]"
                  >
                    {subject}
                  </Link>
                ))}
                {subjectPlaces.map((place) => (
                  <Link
                    key={`place-${place}`}
                    to={localizePath(`/subject/${slugifySubject(place)}`)}
                    className="inline-flex min-h-[38px] items-center rounded-full bg-canvas px-3 py-1 text-caption-md text-mute ring-1 ring-hairline-soft transition-colors hover:ring-border-control hover:text-ink md:min-h-[28px]"
                  >
                    {place}
                  </Link>
                ))}
                {subjectTimes.map((timeLabel) => (
                  <Link
                    key={`time-${timeLabel}`}
                    to={localizePath(`/subject/${slugifySubject(timeLabel)}`)}
                    className="inline-flex min-h-[38px] items-center rounded-full bg-canvas px-3 py-1 text-caption-md text-mute ring-1 ring-hairline-soft transition-colors hover:ring-border-control hover:text-ink md:min-h-[28px]"
                  >
                    {timeLabel}
                  </Link>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline-soft pt-3 text-caption-md text-mute">
              <p>{t.book.attributionNote}</p>
              <div className="flex flex-wrap gap-4">
                {curatedBook?.work_key && (
                  <a
                    href={getOpenLibraryWorkUrl(curatedBook.work_key)}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="inline-flex items-center gap-1 font-medium text-ink-soft underline decoration-hairline underline-offset-4 hover:text-primary"
                  >
                    <span>{t.book.openOnOpenLibrary}</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
                <a
                  href={getArchiveDetailsUrl(ocaid)}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="inline-flex items-center gap-1 font-medium text-ink-soft underline decoration-hairline underline-offset-4 hover:text-primary"
                >
                  <span>{t.book.openOnArchive}</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </article>

        <AdSlot
          slotId={import.meta.env.VITE_ADSENSE_SLOT_DETAIL || '4000000001'}
          format="horizontal"
          allowed={
            canRead &&
            !isRestricted &&
            !isLoading &&
            !error &&
            Boolean(displaySynopsis || editorialNote)
          }
        />

        {/* Side-by-side Author & Citation cards */}
        <div className="grid gap-5 lg:grid-cols-2">
          <AuthorCard
            ocaid={ocaid}
            authorKeys={authorKeys}
            fallbackAuthorNames={authors}
          />

          {!isRestricted && (
            <CitationBox ocaid={ocaid} title={title} authors={authors} year={year} />
          )}
        </div>

        {relatedSourceBook && <RelatedBooks book={relatedSourceBook} />}
        </div>
      )}
    </HubLayout>
  );
}
