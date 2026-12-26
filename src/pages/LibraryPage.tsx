import { liveQuery } from 'dexie';
import { BookMarked, BookOpen, ExternalLink, Highlighter, Quote, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { SelectMenu } from '../components/common/SelectMenu';
import { LibrarySkeleton } from '../components/common/Skeleton';
import { BookCover } from '../components/hub/BookCover';
import { HubLayout } from '../components/layout/HubLayout';
import { BackupControls } from '../components/library/BackupControls';
import { NotesExportModal } from '../components/library/NotesExportModal';
import { QuoteCardModal, type QuoteCardSeed } from '../components/library/QuoteCardModal';
import { ReadingStatsPanel } from '../components/library/ReadingStatsPanel';
import { ShareListBuilderModal } from '../components/library/ShareListBuilderModal';
import { type LibraryTab, ShelfTabs } from '../components/library/ShelfTabs';
import { deleteAnnotation, getAllAnnotations } from '../db/annotationRepo';
import {
  getAllProgress,
  getAllShelfBooks,
  removeShelfBook,
  updateShelfStatus,
} from '../db/shelfRepo';
import { usePageMeta } from '../hooks/usePageMeta';
import { useTranslation } from '../i18n/useTranslation';
import {
  getCachedCuratedCatalog,
  loadCuratedCatalog,
} from '../services/catalogService';
import type { CuratedBook } from '../types/book';
import type {
  Annotation,
  HighlightColor,
  ReadingProgress,
  ShelfBook,
  ShelfStatus,
} from '../types/storage';

const HIGHLIGHT_WASH_CSS: Record<HighlightColor, string> = {
  amber: 'var(--highlight-amber-light)',
  mint: 'var(--highlight-mint-light)',
  rose: 'var(--highlight-rose-light)',
  sky: 'var(--highlight-sky-light)',
};

const SWATCH_CSS: Record<HighlightColor, string> = {
  amber: 'var(--highlight-amber-swatch)',
  mint: 'var(--highlight-mint-swatch)',
  rose: 'var(--highlight-rose-swatch)',
  sky: 'var(--highlight-sky-swatch)',
};

export function LibraryPage() {
  const { t, localizePath } = useTranslation();

  usePageMeta({
    title: t.seo.libraryTitle,
    description: t.seo.libraryDescription,
    indexable: false,
  });

  const [activeTab, setActiveTab] = useState<LibraryTab>('all');
  const [shelfBooks, setShelfBooks] = useState<ShelfBook[]>([]);
  const [progressList, setProgressList] = useState<ReadingProgress[]>([]);
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [shelfLoaded, setShelfLoaded] = useState(false);
  const [progressLoaded, setProgressLoaded] = useState(false);
  const [annotationsLoaded, setAnnotationsLoaded] = useState(false);
  const [curatedBooks, setCuratedBooks] = useState<CuratedBook[]>(
    () => getCachedCuratedCatalog()?.books ?? [],
  );
  const [notesBookFilter, setNotesBookFilter] = useState<string>('all');
  const [notesModalOpen, setNotesModalOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [quoteCardSeed, setQuoteCardSeed] = useState<QuoteCardSeed | null>(null);

  useEffect(() => {
    const subShelf = liveQuery(() => getAllShelfBooks()).subscribe({
      next: (books) => {
        setShelfBooks(books);
        setShelfLoaded(true);
      },
      error: () => setShelfLoaded(true),
    });
    const subProgress = liveQuery(() => getAllProgress()).subscribe({
      next: (items) => {
        setProgressList(items);
        setProgressLoaded(true);
      },
      error: () => setProgressLoaded(true),
    });
    const subAnnotations = liveQuery(() => getAllAnnotations()).subscribe({
      next: (items) => {
        setAnnotations(items);
        setAnnotationsLoaded(true);
      },
      error: () => setAnnotationsLoaded(true),
    });

    return () => {
      subShelf.unsubscribe();
      subProgress.unsubscribe();
      subAnnotations.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadCuratedCatalog(controller.signal)
      .then((catalog) => setCuratedBooks(catalog.books))
      .catch(() => {
        // Curated metadata lookup is an optional enhancement for note book titles.
      });
    return () => controller.abort();
  }, []);

  const progressMap = useMemo(
    () => new Map(progressList.map((item) => [item.ocaid, item])),
    [progressList],
  );

  const bookLookup = useMemo(() => {
    const map = new Map<string, { title: string; authors: string[] }>();
    for (const curated of curatedBooks) {
      map.set(curated.ocaid, { title: curated.title, authors: curated.authors });
    }
    for (const shelf of shelfBooks) {
      map.set(shelf.ocaid, { title: shelf.title, authors: shelf.authors });
    }
    return map;
  }, [curatedBooks, shelfBooks]);

  const tabCounts = useMemo<Record<LibraryTab, number>>(() => {
    return {
      all: shelfBooks.length,
      reading: shelfBooks.filter((b) => b.status === 'reading').length,
      want: shelfBooks.filter((b) => b.status === 'want').length,
      finished: shelfBooks.filter((b) => b.status === 'finished').length,
      notes: annotations.length,
    };
  }, [shelfBooks, annotations]);

  const filteredBooks = useMemo(() => {
    if (activeTab === 'all') {
      return shelfBooks;
    }
    if (activeTab === 'notes') {
      return [];
    }
    return shelfBooks.filter((book) => book.status === activeTab);
  }, [shelfBooks, activeTab]);

  const noteBookOptions = useMemo(() => {
    const uniqueOcaids = Array.from(new Set(annotations.map((ann) => ann.ocaid)));
    return uniqueOcaids.map((ocaid) => ({
      ocaid,
      title: bookLookup.get(ocaid)?.title ?? ocaid,
    }));
  }, [annotations, bookLookup]);

  const filteredAnnotations = useMemo(() => {
    if (notesBookFilter === 'all') {
      return annotations;
    }
    return annotations.filter((ann) => ann.ocaid === notesBookFilter);
  }, [annotations, notesBookFilter]);

  const statusOptions: { value: ShelfStatus; label: string }[] = [
    { value: 'reading', label: t.book.statusReading },
    { value: 'want', label: t.book.statusWant },
    { value: 'finished', label: t.book.statusFinished },
  ];

  const dbLoaded = shelfLoaded && progressLoaded && annotationsLoaded;

  return (
    <HubLayout>
      {!dbLoaded ? (
        <LibrarySkeleton />
      ) : (
        <>
          <section className="space-y-5 sm:space-y-7">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end lg:gap-5">
          <div>
            <h1 className="text-heading-xl font-bold text-ink">{t.library.title}</h1>
            <p className="mt-1.5 max-w-2xl text-body-sm text-mute">{t.library.subtitle}</p>
          </div>

          <BackupControls
            hasAnnotations={annotations.length > 0}
            hasShelfBooks={shelfBooks.length > 0}
            onOpenNotesModal={() => setNotesModalOpen(true)}
            onOpenShareModal={() => setShareModalOpen(true)}
          />
        </div>

        <ReadingStatsPanel
          shelfBooks={shelfBooks}
          annotations={annotations}
          curatedBooks={curatedBooks}
        />

        <ShelfTabs activeTab={activeTab} onChange={setActiveTab} counts={tabCounts} />

        {activeTab === 'notes' ? (
          annotations.length === 0 ? (
            <div className="rounded-lg border border-hairline-soft bg-surface-soft p-8 text-center">
              <Highlighter className="mx-auto h-8 w-8 text-mute" aria-hidden="true" />
              <p className="mt-3 text-body-md text-ink">{t.library.emptyNotes}</p>
              <div className="mt-5">
                <Link
                  to={localizePath('/')}
                  className="inline-flex h-10 items-center rounded-md bg-primary px-5 text-button-md text-on-primary transition-colors hover:bg-primary-pressed"
                >
                  {t.library.browseBooks}
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {noteBookOptions.length > 1 && (
                <div className="flex items-center gap-3">
                  <label
                    htmlFor="notes-book-filter"
                    className="text-body-sm-strong text-mute"
                  >
                    {t.library.filterByBook}:
                  </label>
                  <SelectMenu
                    id="notes-book-filter"
                    ariaLabel={t.library.filterByBook}
                    value={notesBookFilter}
                    onChange={setNotesBookFilter}
                    variant="field"
                    options={[
                      { value: 'all', label: t.library.allBooksFilter },
                      ...noteBookOptions.map((item) => ({
                        value: item.ocaid,
                        label: item.title,
                      })),
                    ]}
                  />
                </div>
              )}

              <ul className="space-y-3">
                {filteredAnnotations.map((annotation) => {
                  const meta = bookLookup.get(annotation.ocaid);
                  const bookTitle = meta?.title ?? annotation.ocaid;
                  return (
                    <li
                      key={annotation.id ?? `${annotation.ocaid}-${annotation.createdAt}`}
                      className="space-y-3 rounded-lg border border-hairline-soft bg-surface-soft p-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span
                            aria-hidden="true"
                            className="h-3 w-3 rounded-full"
                            style={{ backgroundColor: SWATCH_CSS[annotation.color] }}
                          />
                          <Link
                            to={localizePath(`/book/${annotation.ocaid}`)}
                            className="text-body-sm-strong text-ink hover:text-primary"
                          >
                            {bookTitle}
                          </Link>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {(annotation.quote || annotation.note) && (
                            <button
                              type="button"
                              onClick={() =>
                                setQuoteCardSeed({
                                  quote: annotation.quote || annotation.note,
                                  bookTitle,
                                  authors: meta?.authors ?? [],
                                })
                              }
                              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-border-control bg-canvas px-3 text-button-sm text-ink transition-colors hover:bg-surface-card md:h-9 md:min-h-0"
                            >
                              <Quote className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{t.quoteCard.trigger}</span>
                            </button>
                          )}

                          <Link
                            to={localizePath(`/read/${annotation.ocaid}`)}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-secondary-bg px-3 text-button-sm text-on-secondary hover:bg-secondary-pressed md:h-9 md:min-h-0"
                          >
                            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{t.library.readButton}</span>
                          </Link>

                          {annotation.id !== undefined && (
                            <button
                              type="button"
                              onClick={() => void deleteAnnotation(annotation.id as number)}
                              aria-label={t.library.deleteNote}
                              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-error hover:bg-error/10 md:h-9 md:w-9 md:min-h-0 md:min-w-0"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>

                      {annotation.quote && (
                        <blockquote className="font-serif text-body-md italic leading-relaxed text-ink">
                          <span
                            className="rounded-sm px-1 py-0.5"
                            style={{ backgroundColor: HIGHLIGHT_WASH_CSS[annotation.color] }}
                          >
                            “{annotation.quote}”
                          </span>
                        </blockquote>
                      )}

                      {annotation.note && (
                        <p className="text-body-sm text-ink">{annotation.note}</p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )
        ) : shelfBooks.length === 0 ? (
          <div className="rounded-lg border border-hairline-soft bg-surface-soft p-8 text-center">
            <BookMarked className="mx-auto h-8 w-8 text-mute" aria-hidden="true" />
            <p className="mt-3 text-body-md text-ink">{t.library.emptyShelf}</p>
            <div className="mt-5">
              <Link
                to={localizePath('/')}
                className="inline-flex h-10 items-center rounded-md bg-primary px-5 text-button-md text-on-primary transition-colors hover:bg-primary-pressed"
              >
                {t.library.browseBooks}
              </Link>
            </div>
          </div>
        ) : filteredBooks.length === 0 ? (
          <div className="rounded-lg border border-hairline-soft bg-surface-soft p-8 text-center text-body-sm text-mute">
            {t.library.emptyTab}
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filteredBooks.map((book) => {
              const prog = progressMap.get(book.ocaid);
              const pct = prog ? Math.round(prog.percentage) : 0;

              return (
                <article
                  key={book.ocaid}
                  className="flex flex-col justify-between gap-3 rounded-lg border border-hairline-soft bg-surface-soft p-3.5 sm:p-4"
                >
                  <div className="flex gap-3.5 sm:gap-4">
                    <Link
                      to={localizePath(`/book/${book.ocaid}`)}
                      className="block aspect-[2/3] w-20 shrink-0 overflow-hidden rounded-sm border border-hairline-soft bg-surface-card sm:w-24"
                    >
                      <BookCover
                        ocaid={book.ocaid}
                        title={book.title}
                        authors={book.authors}
                        coverId={book.coverId}
                        size="M"
                        compact
                      />
                    </Link>

                    <div className="flex min-w-0 flex-1 flex-col justify-center">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <Link
                            to={localizePath(`/book/${book.ocaid}`)}
                            className="line-clamp-2 font-serif text-heading-md font-semibold text-ink hover:text-primary"
                          >
                            {book.title}
                          </Link>
                          <p className="mt-0.5 line-clamp-1 text-caption-md text-mute">
                            {book.authors.length > 0
                              ? book.authors.join(', ')
                              : t.book.unknownAuthor}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => void removeShelfBook(book.ocaid)}
                          aria-label={`${t.library.removeBook}: ${book.title}`}
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-error transition-colors duration-150 hover:bg-error/10"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>

                      {pct > 0 && (
                        <div className="mt-2.5 space-y-1">
                          <div className="flex justify-between text-caption-md text-mute">
                            <span>
                              {pct}
                              {t.home.percentComplete}
                            </span>
                          </div>
                          <div className="h-[3px] w-full overflow-hidden rounded-full bg-hairline-soft">
                            <div
                              className="h-full rounded-full bg-primary"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 border-t border-hairline-soft pt-3">
                    <Link
                      to={localizePath(`/read/${book.ocaid}`)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-primary px-3 text-button-sm text-on-primary transition-colors hover:bg-primary-pressed sm:px-3.5 md:h-9 md:min-h-0"
                    >
                      <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {pct > 0 ? t.library.continueButton : t.library.readButton}
                      </span>
                    </Link>

                    <SelectMenu
                      ariaLabel={t.book.changeShelfStatus}
                      value={book.status}
                      onChange={(nextStatus) =>
                        void updateShelfStatus(book.ocaid, nextStatus)
                      }
                      variant="pill"
                      options={statusOptions}
                    />

                    <Link
                      to={localizePath(`/book/${book.ocaid}`)}
                      aria-label={t.library.openDetail}
                      className="ml-auto flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border-control bg-canvas text-mute transition-colors duration-150 hover:text-ink md:h-9 md:w-9"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <NotesExportModal
        open={notesModalOpen}
        onClose={() => setNotesModalOpen(false)}
        annotations={annotations}
        shelfBooks={shelfBooks}
        curatedBooks={curatedBooks}
      />

      <ShareListBuilderModal
        open={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        shelfBooks={shelfBooks}
      />

      <QuoteCardModal
        seed={quoteCardSeed}
        onClose={() => setQuoteCardSeed(null)}
      />
        </>
      )}
    </HubLayout>
  );
}
