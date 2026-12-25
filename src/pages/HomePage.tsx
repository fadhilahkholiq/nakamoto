import { RotateCw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AdSlot } from '../components/common/AdSlot';
import { BookCard } from '../components/hub/BookCard';
import { ContinueReading } from '../components/hub/ContinueReading';
import { CuratedShelf } from '../components/hub/CuratedShelf';
import { EditorialSpotlight } from '../components/hub/EditorialSpotlight';
import { MasonryGrid } from '../components/hub/MasonryGrid';
import { ReadingPathStrip } from '../components/hub/ReadingPathStrip';
import { HubLayout } from '../components/layout/HubLayout';
import { getAllProgress } from '../db/shelfRepo';
import { getSiteUrl, usePageMeta } from '../hooks/usePageMeta';
import { useSavedOcaids } from '../hooks/useSavedOcaids';
import { useSearch } from '../hooks/useSearch';
import { useTranslation } from '../i18n/useTranslation';
import { loadCuratedCatalog, loadReadingPaths } from '../services/catalogService';
import type { CuratedCatalog, ReadingPath } from '../types/book';

interface HomeLocationState {
  initialSearch?: string;
}

export function HomePage() {
  const { locale, t } = useTranslation();
  const location = useLocation();
  const initialQuery =
    (location.state as HomeLocationState | null)?.initialSearch ?? '';

  const siteUrl = getSiteUrl();
  const homeJsonLd = useMemo(
    () => ({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: t.brand.name,
      url: locale === 'en' ? `${siteUrl}/en` : `${siteUrl}/`,
      inLanguage: locale,
      description: t.seo.homeDescription,
    }),
    [locale, siteUrl, t.brand.name, t.seo.homeDescription],
  );

  usePageMeta({
    title: t.seo.homeTitle,
    description: t.seo.homeDescription,
    indexable: true,
    ogType: 'website',
    jsonLd: homeJsonLd,
  });

  const [searchQuery, setSearchQuery] = useState<string>(initialQuery);
  const [catalog, setCatalog] = useState<CuratedCatalog | null>(null);
  const [readingPaths, setReadingPaths] = useState<ReadingPath[]>([]);
  const [catalogError, setCatalogError] = useState(false);
  const [progressMap, setProgressMap] = useState<Record<string, number>>({});

  const { savedOcaids, toggleSaveBook } = useSavedOcaids();

  const {
    results: searchResults,
    isLoading: isSearching,
    error: searchError,
    hasSearched,
    retry: retrySearch,
  } = useSearch(searchQuery);

  const fetchCatalog = useCallback((signal?: AbortSignal) => {
    setCatalogError(false);
    Promise.all([
      loadCuratedCatalog(signal),
      loadReadingPaths(signal).catch(() => null),
    ])
      .then(([catData, pathsData]) => {
        setCatalog(catData);
        if (pathsData?.paths) {
          setReadingPaths(pathsData.paths);
        }
        setCatalogError(false);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setCatalogError(true);
      });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchCatalog(controller.signal);
    return () => controller.abort();
  }, [fetchCatalog]);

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
        // Ignore storage read errors in restricted contexts.
      });
    return () => {
      active = false;
    };
  }, []);

  const isSearchActive = searchQuery.trim().length >= 2;

  const uniqueSearchResults = useMemo(() => {
    const seen = new Set<string>();
    return searchResults.filter((item) => {
      const ocaid = item.ia?.[0];
      if (!ocaid || seen.has(ocaid)) {
        return false;
      }
      seen.add(ocaid);
      return true;
    });
  }, [searchResults]);

  const { spotlightBook, companionBooks } = useMemo(() => {
    if (!catalog || catalog.books.length === 0) {
      return { spotlightBook: null, companionBooks: [] };
    }
    let lead = catalog.books[0] ?? null;
    for (const ocaid of catalog.spotlight_ocaids ?? []) {
      const found = catalog.books.find((book) => book.ocaid === ocaid);
      if (found) {
        lead = found;
        break;
      }
    }
    const companions = catalog.books
      .filter((book) => book.ocaid !== lead?.ocaid && book.cover_id !== null)
      .slice(0, 2);

    return { spotlightBook: lead, companionBooks: companions };
  }, [catalog]);

  return (
    <HubLayout searchQuery={searchQuery} onSearchChange={setSearchQuery}>
      <ContinueReading />

      {spotlightBook ? (
        <EditorialSpotlight
          book={spotlightBook}
          companionBooks={companionBooks}
          progressPercentage={progressMap[spotlightBook.ocaid]}
        />
      ) : (
        !catalogError && (
          <div className="mb-10 h-64 rounded-lg bg-surface-soft" aria-hidden="true" />
        )
      )}

      {isSearchActive ? (
        <section aria-labelledby="search-results-heading" className="space-y-6">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div>
              <h2 id="search-results-heading" className="text-heading-xl font-bold text-ink">
                {t.home.searchResultsTitle}
              </h2>
              <p className="mt-1 text-body-sm text-mute">
                {t.home.searchResultsSubtitle}
              </p>
            </div>
            <div className="flex items-center gap-3">
              {hasSearched && !isSearching && !searchError && (
                <span className="tabular-nums text-body-sm text-mute">
                  {uniqueSearchResults.length} {t.home.booksCount}
                </span>
              )}
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="min-h-[44px] rounded-full bg-surface-card px-4 py-2 text-button-sm text-ink transition-colors duration-150 hover:bg-secondary-bg md:min-h-[36px]"
              >
                {t.nav.searchClear}
              </button>
            </div>
          </div>

          {isSearching && (
            <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 lg:gap-x-5">
              {Array.from({ length: 14 }).map((_, index) => (
                <div key={index} className="space-y-2.5">
                  <div className="aspect-[2/3] rounded-md bg-surface-card" />
                  <div className="h-4 w-4/5 rounded bg-surface-card" />
                  <div className="h-3 w-3/5 rounded bg-surface-card" />
                </div>
              ))}
            </div>
          )}

          {!isSearching && searchError && (
            <div className="flex flex-col items-start justify-between gap-4 rounded-md bg-surface-soft p-6 sm:flex-row sm:items-center">
              <p className="text-body-sm text-error">{t.home.searchError}</p>
              <button
                type="button"
                onClick={retrySearch}
                className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-secondary-bg px-4 text-button-md text-on-secondary transition-colors duration-150 hover:bg-secondary-pressed md:h-10"
              >
                <RotateCw className="h-4 w-4" aria-hidden="true" />
                <span>{t.common.retry}</span>
              </button>
            </div>
          )}

          {!isSearching && !searchError && hasSearched && uniqueSearchResults.length === 0 && (
            <div className="rounded-md bg-surface-soft p-8 text-center text-body-sm text-mute">
              {t.home.searchEmpty}
            </div>
          )}

          {!isSearching && !searchError && uniqueSearchResults.length > 0 && (
            <MasonryGrid
              items={uniqueSearchResults
                .map((result, idx) => {
                  const ocaid = result.ia?.[0];
                  if (!ocaid) {
                    return null;
                  }
                  const aspectVariant = (['2/3', '3/4', '2/3', '4/5'] as const)[idx % 4];
                  return {
                    key: `${result.key}-${ocaid}`,
                    weight: aspectVariant === '2/3' ? 11 : aspectVariant === '3/4' ? 10 : 9,
                    node: (
                      <BookCard
                        ocaid={ocaid}
                        title={result.title}
                        authors={result.author_name ?? []}
                        coverId={result.cover_i ?? null}
                        formatLabel={t.common.publicBadge}
                        progressPercentage={progressMap[ocaid]}
                        isSaved={savedOcaids.has(ocaid)}
                        aspectVariant={aspectVariant}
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
                    ),
                  };
                })
                .filter((item): item is NonNullable<typeof item> => item !== null)}
            />
          )}
        </section>
      ) : (
        <>
          {catalogError && (
            <div className="flex flex-col items-start justify-between gap-4 rounded-md bg-surface-soft p-6 sm:flex-row sm:items-center">
              <p className="text-body-sm text-error">{t.common.errorGeneric}</p>
              <button
                type="button"
                onClick={() => fetchCatalog()}
                className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-secondary-bg px-4 text-button-md text-on-secondary transition-colors duration-150 hover:bg-secondary-pressed md:h-10"
              >
                <RotateCw className="h-4 w-4" aria-hidden="true" />
                <span>{t.common.retry}</span>
              </button>
            </div>
          )}

          {!catalogError && !catalog && (
            <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 lg:gap-x-5">
              {Array.from({ length: 14 }).map((_, index) => (
                <div key={index} className="space-y-2.5">
                  <div className="aspect-[2/3] rounded-md bg-surface-card" />
                  <div className="h-4 w-4/5 rounded bg-surface-card" />
                  <div className="h-3 w-3/5 rounded bg-surface-card" />
                </div>
              ))}
            </div>
          )}

          {!catalogError && catalog && (
            <>
              <CuratedShelf
                collections={catalog.collections}
                books={catalog.books}
                readingPaths={readingPaths}
                authors={catalog.authors ?? {}}
                progressMap={progressMap}
              />
              <AdSlot
                slotId={import.meta.env.VITE_ADSENSE_SLOT_HOME || '1000000001'}
                format="horizontal"
                allowed={!catalogError && Boolean(catalog)}
                className="my-8"
              />
              <ReadingPathStrip paths={readingPaths} books={catalog.books} />
            </>
          )}
        </>
      )}
    </HubLayout>
  );
}
