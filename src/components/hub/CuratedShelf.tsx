import { liveQuery } from 'dexie';
import { Compass, Loader2, RotateCw } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { db } from '../../db/susunanDb';
import { useSavedOcaids } from '../../hooks/useSavedOcaids';
import { useTranslation } from '../../i18n/useTranslation';
import { searchBooksBySubject } from '../../services/openLibraryApi';
import type {
  AuthorProfile,
  CuratedBook,
  CuratedCollection,
  ReadingPath,
  SearchResult,
} from '../../types/book';
import type { Annotation } from '../../types/storage';
import { BookCard } from './BookCard';
import {
  DiscoveryFilters,
  type DurationFilter,
  type EraFilter,
} from './DiscoveryFilters';
import {
  AuthorPinCard,
  BoardPinCard,
  HighlightPinCard,
  QuotePinCard,
} from './FeedPins';
import { MasonryGrid, type MasonryItem } from './MasonryGrid';

interface CuratedShelfProps {
  collections: CuratedCollection[];
  books: CuratedBook[];
  readingPaths: ReadingPath[];
  authors: Record<string, AuthorProfile>;
  progressMap: Record<string, number>;
}

const ASPECT_PATTERN: Array<'2/3' | '3/4' | '4/5'> = ['2/3', '3/4', '2/3', '4/5', '2/3'];

function matchesEra(book: CuratedBook, era: EraFilter): boolean {
  if (era === 'all') {
    return true;
  }
  if (era === '1900-plus') {
    return book.era === '1900-1929' || book.era === '1930-plus';
  }
  return book.era === era;
}

export function CuratedShelf({
  collections,
  books,
  readingPaths,
  authors,
  progressMap,
}: CuratedShelfProps) {
  const { t } = useTranslation();
  const { savedOcaids, toggleSaveBook } = useSavedOcaids();

  const [selectedCollection, setSelectedCollection] = useState<string>('all');
  const [selectedDuration, setSelectedDuration] = useState<DurationFilter>('all');
  const [selectedEra, setSelectedEra] = useState<EraFilter>('all');
  const [recentHighlights, setRecentHighlights] = useState<Annotation[]>([]);

  // On-demand Open Library browsing (ZERO external calls on initial mount).
  const [liveResults, setLiveResults] = useState<SearchResult[]>([]);
  const [livePage, setLivePage] = useState(0);
  const [hasMoreLive, setHasMoreLive] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState(false);
  const loadAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const subscription = liveQuery(() =>
      db.annotations.orderBy('createdAt').reverse().limit(2).toArray(),
    ).subscribe({
      next: (rows) => setRecentHighlights(rows),
      error: () => {
        // Ignore IndexedDB unavailability in restricted contexts.
      },
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    loadAbortRef.current?.abort();
    setLiveResults([]);
    setLivePage(0);
    setHasMoreLive(true);
    setLoadMoreError(false);
    setIsLoadingMore(false);
  }, [selectedCollection]);

  useEffect(() => {
    return () => {
      loadAbortRef.current?.abort();
    };
  }, []);

  const visibleBooks = useMemo(() => {
    return books.filter((book) => {
      if (
        selectedCollection !== 'all' &&
        !book.collection_ids.includes(selectedCollection)
      ) {
        return false;
      }
      if (selectedDuration !== 'all' && book.duration_bucket !== selectedDuration) {
        return false;
      }
      if (!matchesEra(book, selectedEra)) {
        return false;
      }
      return true;
    });
  }, [books, selectedCollection, selectedDuration, selectedEra]);

  const curatedOcaids = useMemo(() => new Set(books.map((b) => b.ocaid)), [books]);
  const bookTitleMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of books) {
      map.set(b.ocaid, b.title);
    }
    return map;
  }, [books]);

  const featuredAuthors = useMemo(() => {
    const counts = new Map<string, { profile: AuthorProfile; sample: CuratedBook; count: number }>();
    for (const book of visibleBooks) {
      for (const ak of book.author_keys) {
        const profile = authors[ak];
        if (!profile || !profile.bio) {
          continue;
        }
        const entry = counts.get(ak);
        if (entry) {
          entry.count += 1;
        } else {
          counts.set(ak, { profile, sample: book, count: 1 });
        }
      }
    }
    return [...counts.values()].slice(0, 4);
  }, [visibleBooks, authors]);

  const deduplicatedLiveResults = useMemo(() => {
    const seen = new Set<string>(curatedOcaids);
    const out: Array<{ doc: SearchResult; ocaid: string }> = [];
    for (const doc of liveResults) {
      const ocaid = doc.ia?.[0];
      if (!ocaid || seen.has(ocaid)) {
        continue;
      }
      seen.add(ocaid);
      out.push({ doc, ocaid });
    }
    return out;
  }, [liveResults, curatedOcaids]);

  const handleLoadMoreOpenLibrary = (pageToLoad: number) => {
    loadAbortRef.current?.abort();
    const controller = new AbortController();
    loadAbortRef.current = controller;

    const activeCol = collections.find((c) => c.id === selectedCollection);
    const query = activeCol?.openlibrary_query ?? 'classic literature';

    setIsLoadingMore(true);
    setLoadMoreError(false);

    searchBooksBySubject(query, pageToLoad, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) {
          return;
        }
        setLiveResults((prev) =>
          pageToLoad === 1 ? res.books : [...prev, ...res.books],
        );
        setLivePage(pageToLoad);
        setHasMoreLive(res.hasMore);
        setIsLoadingMore(false);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setLoadMoreError(true);
        setIsLoadingMore(false);
      });
  };

  const handleReset = () => {
    setSelectedCollection('all');
    setSelectedDuration('all');
    setSelectedEra('all');
  };

  const masonryItems = useMemo(() => {
    const items: MasonryItem[] = [];
    const showMixedPins = selectedDuration === 'all' && selectedEra === 'all';
    const hasFilter = selectedCollection !== 'all' || !showMixedPins;

    // Prepare editorial pins to interleave into the masonry stream.
    const editorialQueue: MasonryItem[] = [];
    if (recentHighlights[0] && selectedCollection === 'all') {
      editorialQueue.push({
        key: `pin-highlight-${recentHighlights[0].id ?? recentHighlights[0].createdAt}`,
        weight: 9,
        node: (
          <HighlightPinCard
            annotation={recentHighlights[0]}
            bookTitle={bookTitleMap.get(recentHighlights[0].ocaid)}
          />
        ),
      });
    }

    if (visibleBooks.some((b) => Boolean(b.first_sentence))) {
      editorialQueue.push({
        key: `pin-quote-light-${selectedCollection}`,
        weight: 10,
        node: <QuotePinCard books={visibleBooks} />,
      });
    }

    if (!hasFilter) {
      readingPaths.forEach((path, idx) => {
        editorialQueue.push({
          key: `pin-path-${path.slug}`,
          weight: 12,
          node: <BoardPinCard path={path} books={books} />,
        });
        if (idx === 1 && visibleBooks.some((b) => Boolean(b.first_sentence))) {
          editorialQueue.push({
            key: `pin-quote-dark-${selectedCollection}`,
            weight: 10,
            node: <QuotePinCard books={books} darkVariant />,
          });
        }
      });
    }

    featuredAuthors.forEach((entry) => {
      editorialQueue.push({
        key: `pin-author-${entry.profile.key}`,
        weight: 9,
        node: (
          <AuthorPinCard
            author={entry.profile}
            booksCount={entry.count}
            sampleBook={entry.sample}
          />
        ),
      });
    });

    let editorialCursor = 0;
    visibleBooks.forEach((book, idx) => {
      const aspectVariant = ASPECT_PATTERN[idx % ASPECT_PATTERN.length];
      const weight =
        aspectVariant === '2/3' ? 11 : aspectVariant === '3/4' ? 10 : 9;

      items.push({
        key: `book-${book.ocaid}`,
        weight,
        node: (
          <BookCard
            ocaid={book.ocaid}
            title={book.title}
            authors={book.authors}
            coverId={book.cover_id}
            formatLabel={book.assets.epub_file ? t.book.formatEpub : t.book.formatScan}
            progressPercentage={progressMap[book.ocaid]}
            isSaved={savedOcaids.has(book.ocaid)}
            aspectVariant={aspectVariant}
            eager={idx < 7}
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
        ),
      });

      // Interleave one editorial pin roughly every 5–6 book pins.
      const nextEditorial = editorialQueue[editorialCursor];
      if (
        nextEditorial &&
        (idx === 2 || (idx > 2 && (idx - 2) % 5 === 0))
      ) {
        items.push(nextEditorial);
        editorialCursor += 1;
      }
    });

    // Append any remaining Open Library on-demand live pins directly into the masonry stream.
    deduplicatedLiveResults.forEach(({ doc, ocaid }, idx) => {
      const aspectVariant = ASPECT_PATTERN[(visibleBooks.length + idx) % ASPECT_PATTERN.length];
      items.push({
        key: `live-${doc.key}-${ocaid}`,
        weight: aspectVariant === '2/3' ? 11 : aspectVariant === '3/4' ? 10 : 9,
        node: (
          <BookCard
            ocaid={ocaid}
            title={doc.title}
            authors={doc.author_name ?? []}
            coverId={doc.cover_i ?? null}
            formatLabel={t.common.publicBadge}
            progressPercentage={progressMap[ocaid]}
            isSaved={savedOcaids.has(ocaid)}
            aspectVariant={aspectVariant}
            onToggleSave={() =>
              void toggleSaveBook({
                ocaid,
                workKey: doc.key,
                title: doc.title,
                authors: doc.author_name ?? [],
                coverId: doc.cover_i ?? null,
                firstPublishYear: doc.first_publish_year ?? null,
              })
            }
          />
        ),
      });
    });

    return items;
  }, [
    visibleBooks,
    selectedCollection,
    selectedDuration,
    selectedEra,
    recentHighlights,
    bookTitleMap,
    readingPaths,
    books,
    featuredAuthors,
    deduplicatedLiveResults,
    progressMap,
    savedOcaids,
    t,
    toggleSaveBook,
  ]);

  return (
    <section aria-labelledby="curated-shelves-heading" className="space-y-6">
      <DiscoveryFilters
        collections={collections}
        selectedCollection={selectedCollection}
        onSelectCollection={setSelectedCollection}
        selectedDuration={selectedDuration}
        onSelectDuration={setSelectedDuration}
        selectedEra={selectedEra}
        onSelectEra={setSelectedEra}
        totalMatches={visibleBooks.length + deduplicatedLiveResults.length}
        onReset={handleReset}
      />

      {visibleBooks.length === 0 ? (
        <div className="space-y-6">
          <div className="rounded-md bg-surface-soft p-8 text-center text-body-sm text-mute">
            {t.home.emptyFilteredCatalog}
          </div>
          <div className="max-w-md">
            <QuotePinCard books={books} />
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          <MasonryGrid items={masonryItems} />

          {loadMoreError && (
            <div className="flex flex-wrap items-center justify-center gap-3 rounded-md bg-surface-soft p-4">
              <p className="text-body-sm text-error">{t.home.searchError}</p>
              <button
                type="button"
                onClick={() => handleLoadMoreOpenLibrary(Math.max(1, livePage + 1))}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-secondary-bg px-4 text-button-sm text-ink transition-colors hover:bg-secondary-pressed md:min-h-[38px]"
              >
                <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.common.retry}</span>
              </button>
            </div>
          )}

          {hasMoreLive && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                disabled={isLoadingMore}
                onClick={() => handleLoadMoreOpenLibrary(livePage + 1)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-border-control bg-canvas px-6 text-button-md text-ink transition-colors hover:bg-surface-card disabled:opacity-60"
              >
                {isLoadingMore ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>{t.home.loadingMoreOpenLibrary}</span>
                  </>
                ) : (
                  <>
                    <Compass className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {livePage === 0
                        ? t.home.exploreMoreOpenLibrary
                        : t.collection.loadMoreButton}
                    </span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
