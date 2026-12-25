import { Compass, Loader2, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AdSlot } from '../components/common/AdSlot';
import { BackLink } from '../components/common/BackLink';
import {
  Breadcrumbs,
  buildBreadcrumbListJsonLd,
} from '../components/common/Breadcrumbs';
import { SelectMenu } from '../components/common/SelectMenu';
import { BookCard } from '../components/hub/BookCard';
import type { DurationFilter, EraFilter } from '../components/hub/DiscoveryFilters';
import { HubLayout } from '../components/layout/HubLayout';
import { TAXONOMY_CATEGORIES } from '../constants/taxonomy';
import { getAllProgress } from '../db/shelfRepo';
import { getSiteUrl, usePageMeta } from '../hooks/usePageMeta';
import { useSavedOcaids } from '../hooks/useSavedOcaids';
import { useSubjectBrowse } from '../hooks/useSubjectBrowse';
import { useTranslation } from '../i18n/useTranslation';
import { loadCuratedCatalog } from '../services/catalogService';
import {
  getArchiveThumbnailUrl,
  getOpenLibraryCoverUrl,
} from '../services/openLibraryApi';
import type { CuratedBook, CuratedCatalog, CuratedCollection } from '../types/book';

function matchesEra(book: CuratedBook, era: EraFilter): boolean {
  if (era === 'all') {
    return true;
  }
  if (era === '1900-plus') {
    return book.era === '1900-1929' || book.era === '1930-plus';
  }
  return book.era === era;
}

export function CollectionPage() {
  const { id = '' } = useParams<{ id: string }>();
  const { locale, t, localizePath } = useTranslation();

  const [catalog, setCatalog] = useState<CuratedCatalog | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [progressMap, setProgressMap] = useState<Record<string, number>>({});
  const [selectedDuration, setSelectedDuration] = useState<DurationFilter>('all');
  const [selectedEra, setSelectedEra] = useState<EraFilter>('all');
  const { savedOcaids, toggleSaveBook } = useSavedOcaids();

  useEffect(() => {
    setSelectedDuration('all');
    setSelectedEra('all');
  }, [id]);

  useEffect(() => {
    const controller = new AbortController();
    setLoaded(false);
    loadCuratedCatalog(controller.signal)
      .then((data) => {
        setCatalog(data);
        setLoaded(true);
      })
      .catch(() => {
        setLoaded(true);
      });
    return () => controller.abort();
  }, [id]);

  useEffect(() => {
    let active = true;
    getAllProgress()
      .then((entries) => {
        if (!active) {
          return;
        }
        const map: Record<string, number> = {};
        for (const entry of entries) {
          map[entry.ocaid] = entry.percentage;
        }
        setProgressMap(map);
      })
      .catch(() => {
        // Ignore IndexedDB errors.
      });
    return () => {
      active = false;
    };
  }, []);

  const collectionsList: CuratedCollection[] = useMemo(() => {
    if (catalog?.collections && catalog.collections.length > 0) {
      return catalog.collections;
    }
    return TAXONOMY_CATEGORIES;
  }, [catalog]);

  const collection = useMemo(() => {
    const fromCatalog = collectionsList.find((c) => c.id === id) ?? null;
    if (!fromCatalog) {
      return null;
    }
    const taxonomyFallback = TAXONOMY_CATEGORIES.find((c) => c.id === id);
    return {
      ...fromCatalog,
      openlibrary_query:
        fromCatalog.openlibrary_query || taxonomyFallback?.openlibrary_query || id,
      subtopics:
        Array.isArray(fromCatalog.subtopics) && fromCatalog.subtopics.length > 0
          ? fromCatalog.subtopics
          : taxonomyFallback?.subtopics ?? [],
    };
  }, [collectionsList, id]);

  const collectionBooks = useMemo(() => {
    if (!catalog || !collection) {
      return [];
    }
    return catalog.books.filter((book) => book.collection_ids.includes(collection.id));
  }, [catalog, collection]);

  const curatedOcaids = useMemo(
    () => collectionBooks.map((book) => book.ocaid),
    [collectionBooks],
  );

  const liveBrowse = useSubjectBrowse({
    subjectQuery: collection?.openlibrary_query ?? '',
    excludedOcaids: curatedOcaids,
    autoLoad: false,
  });

  const filteredBooks = useMemo(() => {
    return collectionBooks.filter((book) => {
      if (selectedDuration !== 'all' && book.duration_bucket !== selectedDuration) {
        return false;
      }
      if (!matchesEra(book, selectedEra)) {
        return false;
      }
      return true;
    });
  }, [collectionBooks, selectedDuration, selectedEra]);

  const otherCollections = useMemo(
    () => collectionsList.filter((c) => c.id !== id).slice(0, 6),
    [collectionsList, id],
  );

  const isNotFound = loaded && !collection;
  const siteUrl = getSiteUrl();
  const homeUrl = locale === 'en' ? `${siteUrl}/en` : `${siteUrl}/`;
  const categoriesUrl = locale === 'en' ? `${siteUrl}/en/categories` : `${siteUrl}/categories`;
  const canonicalUrl =
    locale === 'en'
      ? `${siteUrl}/en/collection/${encodeURIComponent(id)}`
      : `${siteUrl}/collection/${encodeURIComponent(id)}`;

  const firstBook = collectionBooks[0];
  const ogImage = firstBook
    ? firstBook.cover_id !== null
      ? getOpenLibraryCoverUrl(firstBook.cover_id, 'L')
      : getArchiveThumbnailUrl(firstBook.ocaid)
    : null;

  const collectionJsonLd = useMemo(() => {
    if (!collection) {
      return null;
    }
    return [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: collection.title[locale],
        description: collection.editorial_intro?.[locale] ?? collection.description[locale],
        url: canonicalUrl,
        inLanguage: locale,
        hasPart: collectionBooks.map((book) => ({
          '@type': 'Book',
          name: book.title,
          url:
            locale === 'en'
              ? `${siteUrl}/en/book/${encodeURIComponent(book.ocaid)}`
              : `${siteUrl}/book/${encodeURIComponent(book.ocaid)}`,
        })),
      },
      buildBreadcrumbListJsonLd([
        { label: t.nav.home, url: homeUrl },
        { label: t.nav.categories, url: categoriesUrl },
        { label: collection.title[locale], url: canonicalUrl },
      ]),
    ];
  }, [
    collection,
    locale,
    canonicalUrl,
    homeUrl,
    categoriesUrl,
    collectionBooks,
    siteUrl,
    t.nav.home,
    t.nav.categories,
  ]);

  usePageMeta({
    title: isNotFound
      ? t.seo.notFoundTitle
      : collection
        ? `${collection.title[locale]} | ${t.seo.collectionTitleSuffix}`
        : t.seo.homeTitle,
    description: isNotFound
      ? t.collection.notFoundBody
      : collection
        ? collection.editorial_intro?.[locale] ?? collection.description[locale]
        : t.seo.homeDescription,
    indexable: Boolean(collection),
    ogType: 'website',
    ogImage,
    jsonLd: collectionJsonLd,
  });

  const durationOptions: { value: DurationFilter; label: string }[] = [
    { value: 'all', label: t.home.durationAll },
    { value: 'short', label: t.home.durationShort },
    { value: 'medium', label: t.home.durationMedium },
    { value: 'long', label: t.home.durationLong },
  ];

  const eraOptions: { value: EraFilter; label: string }[] = [
    { value: 'all', label: t.home.eraAll },
    { value: 'pre-1800', label: t.home.eraPre1800 },
    { value: '1800-1849', label: t.home.era1800 },
    { value: '1850-1899', label: t.home.era1850 },
    { value: '1900-plus', label: t.home.era1900Plus },
  ];

  const hasActiveFilter = selectedDuration !== 'all' || selectedEra !== 'all';

  if (isNotFound) {
    return (
      <HubLayout>
        <div className="mx-auto max-w-md py-16 text-center">
          <p className="font-mono text-body-sm font-semibold text-primary">404</p>
          <h1 className="mt-2 text-heading-xl font-bold text-ink">
            {t.collection.notFoundTitle}
          </h1>
          <p className="mt-2 text-body-sm text-mute">{t.collection.notFoundBody}</p>
          <div className="mt-6">
            <Link
              to={localizePath('/categories')}
              className="inline-flex min-h-[44px] items-center rounded-full bg-primary px-5 text-button-md text-on-primary transition-colors hover:bg-primary-pressed md:h-10 md:min-h-0"
            >
              {t.subject.allCategoriesLink}
            </Link>
          </div>
        </div>
      </HubLayout>
    );
  }

  return (
    <HubLayout>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Breadcrumbs
          items={[
            { label: t.nav.home, to: localizePath('/') },
            { label: t.nav.categories, to: localizePath('/categories') },
            ...(collection ? [{ label: collection.title[locale] }] : []),
          ]}
        />
        <BackLink to={localizePath('/categories')} label={t.subject.allCategoriesLink} />
      </div>

      {!loaded || !collection ? (
        <div className="space-y-8">
          <div className="h-32 rounded-md bg-surface-soft" />
          <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 lg:gap-x-5">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="aspect-[2/3] rounded-md bg-surface-card" />
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-10">
          <header className="space-y-4 border-b border-hairline-soft pb-7">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h1 className="font-serif text-display-lg-mobile font-bold text-ink md:text-display-lg">
                {collection.title[locale]}
              </h1>
              <span className="tabular-nums text-body-sm text-mute">
                {filteredBooks.length} {t.home.booksCount}
              </span>
            </div>
            <p className="max-w-4xl text-body-md leading-relaxed text-body">
              {collection.editorial_intro?.[locale] ?? collection.description[locale]}
            </p>

            {collection.subtopics.length > 0 && (
              <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pt-1">
                {collection.subtopics.map((sub) => (
                  <Link
                    key={sub.slug}
                    to={localizePath(`/subject/${sub.slug}`)}
                    className="inline-flex min-h-[44px] shrink-0 items-center rounded-full bg-surface-card px-4 text-button-sm text-ink transition-colors hover:bg-secondary-bg md:min-h-[36px]"
                  >
                    {sub.label[locale]}
                  </Link>
                ))}
              </div>
            )}
          </header>

          <AdSlot
            slotId={import.meta.env.VITE_ADSENSE_SLOT_COLLECTION || '2000000001'}
            format="horizontal"
            allowed={!isNotFound && loaded && Boolean(collection)}
          />

          {/* Top Instant Curated Section */}
          <section aria-label={collection.title[locale]} className="space-y-6">
            {collectionBooks.length > 0 && (
              <div className="flex flex-wrap items-center gap-2.5">
                <SelectMenu
                  ariaLabel={t.home.filterDurationLabel}
                  value={selectedDuration}
                  onChange={setSelectedDuration}
                  variant="pill"
                  highlightActive={selectedDuration !== 'all'}
                  options={durationOptions.map((option) => ({
                    value: option.value,
                    label: option.label,
                    triggerLabel:
                      option.value === 'all'
                        ? `${t.home.filterDurationLabel}: ${option.label}`
                        : option.label,
                  }))}
                />

                <SelectMenu
                  ariaLabel={t.home.filterEraLabel}
                  value={selectedEra}
                  onChange={setSelectedEra}
                  variant="pill"
                  highlightActive={selectedEra !== 'all'}
                  options={eraOptions.map((option) => ({
                    value: option.value,
                    label: option.label,
                    triggerLabel:
                      option.value === 'all'
                        ? `${t.home.filterEraLabel}: ${option.label}`
                        : option.label,
                  }))}
                />

                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDuration('all');
                      setSelectedEra('all');
                    }}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-card px-3.5 text-button-sm text-ink hover:bg-secondary-bg md:h-9 md:min-h-0"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.home.resetFilters}</span>
                  </button>
                )}
              </div>
            )}

            {filteredBooks.length === 0 ? (
              <div className="rounded-md bg-surface-soft p-8 text-center text-body-sm text-mute">
                {t.home.emptyFilteredCatalog}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 lg:gap-x-5">
                {filteredBooks.map((book, idx) => (
                  <BookCard
                    key={book.ocaid}
                    ocaid={book.ocaid}
                    title={book.title}
                    authors={book.authors}
                    coverId={book.cover_id}
                    formatLabel={
                      book.assets.epub_file ? t.book.formatEpub : t.book.formatScan
                    }
                    progressPercentage={progressMap[book.ocaid]}
                    isSaved={savedOcaids.has(book.ocaid)}
                    eager={idx < 5}
                    onToggleSave={() =>
                      void toggleSaveBook({
                        ocaid: book.ocaid,
                        workKey: book.work_key,
                        title: book.title,
                        authors: book.authors,
                        coverId: book.cover_id,
                        firstPublishYear: book.first_publish_year,
                        assets: book.assets,
                      })
                    }
                  />
                ))}
              </div>
            )}
          </section>

          {/* Bottom On-Demand Live Open Library Browsing */}
          <section
            aria-labelledby="collection-live-heading"
            className="space-y-6 border-t border-hairline-soft pt-8"
          >
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
              <div className="max-w-2xl space-y-1">
                <h2
                  id="collection-live-heading"
                  className="text-heading-lg font-semibold text-ink"
                >
                  {t.collection.liveSectionTitle}
                </h2>
                <p className="text-body-sm text-mute">{t.collection.liveSectionSubtitle}</p>
              </div>

              {!liveBrowse.hasStarted && (
                <button
                  type="button"
                  onClick={liveBrowse.startExplore}
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-2 self-start rounded-full bg-ink px-5 text-button-md text-on-dark transition-colors hover:bg-charcoal"
                >
                  <Compass className="h-4 w-4" aria-hidden="true" />
                  <span>{t.collection.exploreLiveButton}</span>
                </button>
              )}
            </div>

            {liveBrowse.hasStarted && (
              <div className="space-y-6">
                {liveBrowse.isLoading ? (
                  <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 lg:gap-x-5">
                    {Array.from({ length: 7 }).map((_, index) => (
                      <div key={index} className="space-y-2.5">
                        <div className="aspect-[2/3] rounded-md bg-surface-card" />
                        <div className="h-4 w-3/4 rounded-sm bg-surface-card" />
                        <div className="h-3 w-1/2 rounded-sm bg-surface-soft" />
                      </div>
                    ))}
                  </div>
                ) : liveBrowse.error && liveBrowse.entries.length === 0 ? (
                  <div className="rounded-md border border-hairline bg-canvas p-6 text-center">
                    <p className="text-body-sm text-error">{t.collection.liveError}</p>
                    <button
                      type="button"
                      onClick={liveBrowse.retry}
                      className="mt-4 inline-flex min-h-[44px] items-center rounded-full bg-secondary-bg px-4 text-button-md text-on-secondary hover:bg-secondary-pressed"
                    >
                      {t.common.retry}
                    </button>
                  </div>
                ) : liveBrowse.entries.length === 0 ? (
                  <p className="rounded-md bg-surface-soft p-6 text-center text-body-sm text-mute">
                    {t.collection.liveEmpty}
                  </p>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 lg:gap-x-5">
                      {liveBrowse.entries.map(({ ocaid, result }) => (
                        <BookCard
                          key={ocaid}
                          ocaid={ocaid}
                          title={result.title}
                          authors={result.author_name ?? []}
                          coverId={result.cover_i ?? null}
                          formatLabel={t.common.publicBadge}
                          progressPercentage={progressMap[ocaid]}
                          isSaved={savedOcaids.has(ocaid)}
                          onToggleSave={() =>
                            void toggleSaveBook({
                              ocaid,
                              workKey: result.key,
                              title: result.title,
                              authors: result.author_name ?? [],
                              coverId: result.cover_i ?? null,
                              firstPublishYear: result.first_publish_year ?? null,
                            })
                          }
                        />
                      ))}
                    </div>

                    {liveBrowse.error && (
                      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                        <p className="text-body-sm text-error">{t.collection.liveError}</p>
                        <button
                          type="button"
                          onClick={liveBrowse.retry}
                          className="inline-flex min-h-[44px] items-center rounded-full bg-secondary-bg px-4 text-button-sm text-on-secondary hover:bg-secondary-pressed"
                        >
                          {t.common.retry}
                        </button>
                      </div>
                    )}

                    {liveBrowse.hasMore && !liveBrowse.error && (
                      <div className="flex justify-center pt-2">
                        <button
                          type="button"
                          disabled={liveBrowse.isLoadingMore}
                          onClick={liveBrowse.loadMore}
                          className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-hairline bg-canvas px-6 text-button-md text-ink transition-colors hover:border-border-control hover:bg-surface-card disabled:opacity-60"
                        >
                          {liveBrowse.isLoadingMore && (
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          )}
                          <span>
                            {liveBrowse.isLoadingMore
                              ? t.collection.loadingMore
                              : t.collection.loadMoreButton}
                          </span>
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </section>

          {otherCollections.length > 0 && (
            <section
              aria-labelledby="other-collections-heading"
              className="space-y-4 border-t border-hairline-soft pt-8"
            >
              <h2
                id="other-collections-heading"
                className="text-heading-lg font-semibold text-ink"
              >
                {t.collection.otherCollections}
              </h2>
              <div className="grid gap-4 sm:grid-cols-3">
                {otherCollections.map((other) => (
                  <Link
                    key={other.id}
                    to={localizePath(`/collection/${other.id}`)}
                    className="flex min-h-[44px] flex-col justify-between rounded-md border border-hairline-soft bg-canvas p-4 transition-shadow duration-150 hover:border-hairline hover:shadow-[var(--shadow-pin-hover)]"
                  >
                    <h3 className="font-serif text-heading-md font-semibold text-ink">
                      {other.title[locale]}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-body-sm text-mute">
                      {other.description[locale]}
                    </p>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </HubLayout>
  );
}
