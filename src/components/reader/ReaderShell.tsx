import type { NavItem } from 'epubjs';
import {
  ArrowLeft,
  BookOpen,
  ExternalLink,
  List,
  Loader2,
  MessageSquareText,
  SlidersHorizontal,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  addAnnotation,
  deleteAnnotation,
  getAnnotationsByBook,
  updateAnnotation,
} from '../../db/annotationRepo';
import {
  getProgress,
  getShelfBook,
  updateShelfStatus,
  upsertProgress,
  upsertShelfBook,
} from '../../db/shelfRepo';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useReaderSettings } from '../../hooks/useReaderSettings';
import { useVerifiedBook } from '../../hooks/useVerifiedBook';
import { useTranslation } from '../../i18n/useTranslation';
import { findCuratedBook } from '../../services/catalogService';
import { getArchiveDetailsUrl } from '../../services/internetArchiveApi';
import type { CuratedBook } from '../../types/book';
import type {
  Annotation,
  HighlightColor,
  ReaderMode,
  ReadingProgress,
  ShelfBook,
} from '../../types/storage';
import { QuoteCardModal, type QuoteCardSeed } from '../library/QuoteCardModal';
import { EpubViewer } from './EpubViewer';
import { IiifScanViewer } from './IiifScanViewer';
import { NotesDrawer } from './NotesDrawer';
import { SettingsDrawer } from './SettingsDrawer';
import { TocDrawer } from './TocDrawer';

interface ReaderShellProps {
  ocaid: string;
}

type ActiveDrawer = 'toc' | 'notes' | 'settings' | null;

interface ReaderLocationState {
  initialMode?: ReaderMode;
  initialPage?: number;
}

const PROGRESS_THROTTLE_MS = 1500;

export function ReaderShell({ ocaid }: ReaderShellProps) {
  const { t, localizePath } = useTranslation();
  const location = useLocation();
  const locationState = location.state as ReaderLocationState | null;
  const requestedMode = locationState?.initialMode;
  const requestedPage = locationState?.initialPage;
  const { settings, updateSettings } = useReaderSettings();

  const [curatedBook, setCuratedBook] = useState<CuratedBook | null>(null);
  const [curatedLoaded, setCuratedLoaded] = useState(false);
  const [savedProgress, setSavedProgress] = useState<ReadingProgress | null>(null);
  const [storageLoaded, setStorageLoaded] = useState(false);
  const [shelfBook, setShelfBook] = useState<ShelfBook | null>(null);
  const [annotations, setAnnotations] = useState<Annotation[]>([]);

  const [activeMode, setActiveMode] = useState<ReaderMode | null>(null);
  const [epubFailed, setEpubFailed] = useState(false);
  const [scanFailed, setScanFailed] = useState(false);
  const [fallbackToastVisible, setFallbackToastVisible] = useState(false);

  const [hudVisible, setHudVisible] = useState(false);
  const [activeDrawer, setActiveDrawer] = useState<ActiveDrawer>(null);
  const [quoteCardSeed, setQuoteCardSeed] = useState<QuoteCardSeed | null>(null);

  const [tocItems, setTocItems] = useState<NavItem[]>([]);
  const [displayPercentage, setDisplayPercentage] = useState(0);
  const [currentEpubCfi, setCurrentEpubCfi] = useState<string | null>(null);
  const [currentScanPage, setCurrentScanPage] = useState(1);
  const [totalScanPages, setTotalScanPages] = useState(0);

  const [epubJumpRequest, setEpubJumpRequest] = useState<{ target: string; seq: number } | null>(
    null,
  );
  const [epubScrubRequest, setEpubScrubRequest] = useState<{
    percentage: number;
    seq: number;
  } | null>(null);
  const [scanJumpRequest, setScanJumpRequest] = useState<{ page: number; seq: number } | null>(
    null,
  );

  // Refs for throttled progress writes & shelf auto-'reading' update.
  const lastProgressWriteRef = useRef<number>(0);
  const pendingProgressTimerRef = useRef<number | null>(null);
  const latestProgressPayloadRef = useRef<Omit<ReadingProgress, 'updatedAt'> | null>(null);
  const shelfMarkedReadingRef = useRef<boolean>(false);

  // Reset per-book state when ocaid changes.
  useEffect(() => {
    setActiveMode(null);
    setEpubFailed(false);
    setScanFailed(false);
    setFallbackToastVisible(false);
    setHudVisible(false);
    setActiveDrawer(null);
    setTocItems([]);
    setDisplayPercentage(0);
    setCurrentEpubCfi(null);
    setCurrentScanPage(1);
    setTotalScanPages(0);
    shelfMarkedReadingRef.current = false;
  }, [ocaid]);

  useEffect(() => {
    const controller = new AbortController();
    setCuratedLoaded(false);
    findCuratedBook(ocaid, controller.signal)
      .then((found) => {
        setCuratedBook(found);
        setCuratedLoaded(true);
      })
      .catch(() => {
        setCuratedBook(null);
        setCuratedLoaded(true);
      });
    return () => controller.abort();
  }, [ocaid]);

  useEffect(() => {
    if (!ocaid) {
      setStorageLoaded(true);
      return;
    }
    let active = true;
    setStorageLoaded(false);

    Promise.all([getProgress(ocaid), getShelfBook(ocaid), getAnnotationsByBook(ocaid)])
      .then(([prog, shelf, anns]) => {
        if (!active) {
          return;
        }
        setSavedProgress(prog ?? null);
        setShelfBook(shelf ?? null);
        setAnnotations(anns);
        if (prog) {
          setDisplayPercentage(prog.percentage);
          if (prog.epubCfi) {
            setCurrentEpubCfi(prog.epubCfi);
          }
          if (prog.iiifPage && !requestedPage) {
            setCurrentScanPage(prog.iiifPage);
          }
          if (prog.iiifTotalPages) {
            setTotalScanPages(prog.iiifTotalPages);
          }
        }
        if (requestedPage && requestedPage > 0) {
          setCurrentScanPage(requestedPage);
        }
        if (shelf?.status === 'reading') {
          shelfMarkedReadingRef.current = true;
        }
        setStorageLoaded(true);
      })
      .catch(() => {
        if (active) {
          setStorageLoaded(true);
        }
      });

    return () => {
      active = false;
    };
  }, [ocaid]);

  const { verified, isLoading: isVerifying, isRestricted } = useVerifiedBook(
    ocaid,
    curatedBook,
  );

  const bookTitle = verified?.title ?? curatedBook?.title ?? shelfBook?.title ?? ocaid;

  usePageMeta({
    title: `${bookTitle} — ${t.seo.readerTitleSuffix}`,
    description: t.brand.tagline,
    indexable: false,
  });
  const bookAuthors =
    (verified && verified.authors.length > 0 ? verified.authors : null) ??
    curatedBook?.authors ??
    shelfBook?.authors ??
    [];
  const bookYear =
    verified?.year ?? curatedBook?.first_publish_year ?? shelfBook?.firstPublishYear ?? null;
  const coverId = verified?.coverId ?? curatedBook?.cover_id ?? shelfBook?.coverId ?? null;
  const epubFile = verified?.epubFile ?? curatedBook?.assets.epub_file ?? null;
  const pdfFile = verified?.pdfFile ?? curatedBook?.assets.pdf_file ?? null;
  const hasIiif = verified?.hasIiif ?? curatedBook?.assets.has_iiif ?? false;

  // Choose initial reading mode once local storage & curated/IA metadata are ready.
  useEffect(() => {
    if (activeMode !== null || !storageLoaded || !curatedLoaded) {
      return;
    }
    if (isVerifying && !curatedBook) {
      return;
    }
    if (isRestricted) {
      return;
    }

    if (requestedMode === 'iiif' && hasIiif && !scanFailed) {
      setActiveMode('iiif');
      return;
    }
    if (savedProgress?.mode === 'iiif' && hasIiif && !scanFailed) {
      setActiveMode('iiif');
      return;
    }
    if (epubFile && !epubFailed) {
      setActiveMode('epub');
      return;
    }
    if (hasIiif && !scanFailed) {
      setActiveMode('iiif');
    }
  }, [
    activeMode,
    storageLoaded,
    curatedLoaded,
    isVerifying,
    curatedBook,
    isRestricted,
    requestedMode,
    savedProgress,
    epubFile,
    hasIiif,
    epubFailed,
    scanFailed,
  ]);

  // Flush any pending throttled progress write on unmount.
  useEffect(() => {
    return () => {
      if (pendingProgressTimerRef.current !== null) {
        window.clearTimeout(pendingProgressTimerRef.current);
      }
      if (latestProgressPayloadRef.current) {
        void upsertProgress(latestProgressPayloadRef.current);
      }
    };
  }, []);

  // Auto-hide fallback toast after 5 seconds.
  useEffect(() => {
    if (!fallbackToastVisible) {
      return;
    }
    const timer = window.setTimeout(() => setFallbackToastVisible(false), 5000);
    return () => window.clearTimeout(timer);
  }, [fallbackToastVisible]);

  // Escape toggles HUD when no drawer is currently open.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && activeDrawer === null) {
        setHudVisible((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeDrawer]);

  const ensureBookReadingStatus = useCallback(async () => {
    if (shelfMarkedReadingRef.current || !ocaid) {
      return;
    }
    shelfMarkedReadingRef.current = true;

    try {
      const existing = await getShelfBook(ocaid);
      if (existing) {
        if (existing.status !== 'reading') {
          await updateShelfStatus(ocaid, 'reading');
          setShelfBook({ ...existing, status: 'reading', updatedAt: Date.now() });
        }
      } else {
        const created = await upsertShelfBook({
          ocaid,
          workKey: curatedBook?.work_key ?? null,
          title: bookTitle,
          authors: bookAuthors,
          firstPublishYear: bookYear,
          coverId,
          assets: {
            epub_file: epubFile,
            pdf_file: pdfFile,
            has_iiif: hasIiif,
          },
          status: 'reading',
        });
        setShelfBook(created);
      }
    } catch {
      // Ignore IndexedDB shelf update failures.
    }
  }, [ocaid, curatedBook, bookTitle, bookAuthors, bookYear, coverId, epubFile, pdfFile, hasIiif]);

  const scheduleProgressSave = useCallback(
    (payload: Omit<ReadingProgress, 'updatedAt'>) => {
      latestProgressPayloadRef.current = payload;

      const flush = () => {
        const latest = latestProgressPayloadRef.current;
        if (!latest) {
          return;
        }
        lastProgressWriteRef.current = Date.now();
        pendingProgressTimerRef.current = null;
        void upsertProgress(latest);
        void ensureBookReadingStatus();
      };

      const elapsed = Date.now() - lastProgressWriteRef.current;
      if (elapsed >= PROGRESS_THROTTLE_MS) {
        if (pendingProgressTimerRef.current !== null) {
          window.clearTimeout(pendingProgressTimerRef.current);
        }
        flush();
      } else if (pendingProgressTimerRef.current === null) {
        pendingProgressTimerRef.current = window.setTimeout(
          flush,
          PROGRESS_THROTTLE_MS - elapsed,
        );
      }
    },
    [ensureBookReadingStatus],
  );

  const handleEpubProgress = useCallback(
    (cfi: string, percentage: number) => {
      setDisplayPercentage(percentage);
      setCurrentEpubCfi(cfi);
      scheduleProgressSave({
        ocaid,
        mode: 'epub',
        epubCfi: cfi,
        iiifPage: currentScanPage || null,
        iiifTotalPages: totalScanPages || null,
        percentage,
      });
    },
    [ocaid, currentScanPage, totalScanPages, scheduleProgressSave],
  );

  const handleScanPageChange = useCallback(
    (pageNumber: number, totalPages: number) => {
      const pct = totalPages > 0 ? (pageNumber / totalPages) * 100 : 0;
      setCurrentScanPage(pageNumber);
      setTotalScanPages(totalPages);
      setDisplayPercentage(pct);
      scheduleProgressSave({
        ocaid,
        mode: 'iiif',
        epubCfi: currentEpubCfi ?? savedProgress?.epubCfi ?? null,
        iiifPage: pageNumber,
        iiifTotalPages: totalPages,
        percentage: pct,
      });
    },
    [ocaid, currentEpubCfi, savedProgress, scheduleProgressSave],
  );

  const handleFallbackToScan = useCallback(() => {
    setEpubFailed(true);
    if (hasIiif && !scanFailed) {
      setActiveMode('iiif');
      setFallbackToastVisible(true);
    }
  }, [hasIiif, scanFailed]);

  const handleScanUnavailable = useCallback(() => {
    setScanFailed(true);
  }, []);

  const handleCreateAnnotation = useCallback(
    async (input: {
      location: string;
      quote: string;
      note: string;
      color: HighlightColor;
    }) => {
      const created = await addAnnotation({
        ocaid,
        mode: 'epub',
        location: input.location,
        quote: input.quote,
        note: input.note,
        color: input.color,
      });
      setAnnotations((prev) => [...prev, created]);
    },
    [ocaid],
  );

  const handleUpdateAnnotation = useCallback(async (id: number, note: string) => {
    await updateAnnotation(id, { note });
    setAnnotations((prev) =>
      prev.map((item) => (item.id === id ? { ...item, note, updatedAt: Date.now() } : item)),
    );
  }, []);

  const handleDeleteAnnotation = useCallback(async (id: number) => {
    await deleteAnnotation(id);
    setAnnotations((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleJumpToAnnotation = useCallback(
    (annotation: Annotation) => {
      if (annotation.mode === 'epub' && epubFile && !epubFailed) {
        setActiveMode('epub');
        setEpubJumpRequest({ target: annotation.location, seq: Date.now() });
      }
    },
    [epubFile, epubFailed],
  );

  const toggleHud = useCallback(() => {
    setHudVisible((prev) => !prev);
  }, []);

  const themeClass = `reader-theme-${settings.theme}`;
  const canUseEpub = Boolean(epubFile) && !epubFailed;
  const canUseScan = hasIiif && !scanFailed;
  const bothUnavailable =
    isRestricted ||
    (storageLoaded &&
      curatedLoaded &&
      !isVerifying &&
      !canUseEpub &&
      !canUseScan);

  return (
    <div
      className={`${themeClass} relative h-dvh w-screen select-none overflow-hidden bg-[var(--reader-bg)] text-[var(--reader-ink)] transition-colors duration-200`}
    >
      {/* Top & bottom edge hover zones to reveal HUD on desktop */}
      <div
        aria-hidden="true"
        onMouseEnter={() => setHudVisible(true)}
        className="fixed inset-x-0 top-0 z-20 hidden h-4 md:block"
      />
      <div
        aria-hidden="true"
        onMouseEnter={() => setHudVisible(true)}
        className="fixed inset-x-0 bottom-0 z-20 hidden h-4 md:block"
      />

      {/* Non-blocking fallback toast */}
      {fallbackToastVisible && (
        <div
          role="status"
          className="fixed left-1/2 top-16 z-40 w-[90%] max-w-md -translate-x-1/2 rounded-full border border-[var(--reader-border-ui)] bg-[var(--reader-surface)] px-4 py-2 text-center text-caption-md text-[var(--reader-ink)]"
        >
          {t.reader.fallbackToScanToast}
        </div>
      )}

      {/* Auto-hiding Top HUD */}
      <header
        className={`fixed inset-x-0 top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-[var(--reader-border)] bg-[var(--reader-surface)]/95 px-2.5 backdrop-blur-sm transition-[transform,opacity] duration-200 ease-out sm:gap-3 sm:px-3 md:px-5 ${
          hudVisible
            ? 'translate-y-0 opacity-100'
            : 'pointer-events-none -translate-y-full opacity-0'
        }`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5">
          <Link
            to={localizePath(`/book/${ocaid}`)}
            aria-label={t.reader.backToBook}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--reader-border-ui)] text-[var(--reader-ink)] transition-opacity duration-150 hover:opacity-75 sm:h-10 sm:w-10"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </Link>
          <span className="truncate text-caption-md font-semibold text-[var(--reader-ink)] sm:text-body-sm-strong">
            {bookTitle}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          {canUseEpub && canUseScan && (
            <div className="inline-flex h-9 items-center rounded-full border border-[var(--reader-border-ui)] p-0.5">
              <button
                type="button"
                onClick={() => setActiveMode('epub')}
                className={`h-7 rounded-full px-2 text-caption-md font-semibold transition-colors duration-150 sm:px-3 sm:text-button-sm ${
                  activeMode === 'epub'
                    ? 'bg-[var(--reader-ink)] text-[var(--reader-bg)]'
                    : 'text-[var(--reader-mute)] hover:text-[var(--reader-ink)]'
                }`}
              >
                {t.reader.modeText}
              </button>
              <button
                type="button"
                onClick={() => setActiveMode('iiif')}
                className={`h-7 rounded-full px-2 text-caption-md font-semibold transition-colors duration-150 sm:px-3 sm:text-button-sm ${
                  activeMode === 'iiif'
                    ? 'bg-[var(--reader-ink)] text-[var(--reader-bg)]'
                    : 'text-[var(--reader-mute)] hover:text-[var(--reader-ink)]'
                }`}
              >
                {t.reader.modeScan}
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setActiveDrawer('toc')}
            aria-label={t.reader.toc}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--reader-border-ui)] text-[var(--reader-ink)] transition-opacity duration-150 hover:opacity-75 sm:h-10 sm:w-10"
          >
            <List className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setActiveDrawer('notes')}
            aria-label={t.reader.notes}
            className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[var(--reader-border-ui)] text-[var(--reader-ink)] transition-opacity duration-150 hover:opacity-75 sm:h-10 sm:w-10"
          >
            <MessageSquareText className="h-4 w-4" aria-hidden="true" />
            {annotations.length > 0 && (
              <span className="tabular-nums absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--reader-ink)] px-1 text-[10px] font-semibold text-[var(--reader-bg)]">
                {annotations.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveDrawer('settings')}
            aria-label={t.reader.settings}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--reader-border-ui)] text-[var(--reader-ink)] transition-opacity duration-150 hover:opacity-75 sm:h-10 sm:w-10"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Main Reading Canvas */}
      <main className="h-full w-full">
        {bothUnavailable ? (
          <div className="flex h-full w-full items-center justify-center px-6">
            <div className="max-w-md space-y-4 rounded-lg border border-[var(--reader-border)] p-8 text-center">
              <BookOpen className="mx-auto h-8 w-8 text-[var(--reader-mute)]" aria-hidden="true" />
              <h1 className="text-heading-lg font-semibold text-[var(--reader-ink)]">
                {isRestricted ? t.book.restrictedTitle : t.reader.unavailableTitle}
              </h1>
              <p className="text-body-sm text-[var(--reader-mute)]">
                {isRestricted ? t.book.restrictedBody : t.reader.unavailableBody}
              </p>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <Link
                  to={localizePath(`/book/${ocaid}`)}
                  className="inline-flex h-10 items-center rounded-md border border-[var(--reader-border)] px-4 text-button-md text-[var(--reader-ink)] transition-opacity hover:opacity-75"
                >
                  {t.reader.backToBook}
                </Link>
                <a
                  href={getArchiveDetailsUrl(ocaid)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center gap-2 rounded-md bg-[var(--reader-ink)] px-4 text-button-md text-[var(--reader-bg)] transition-opacity hover:opacity-85"
                >
                  <span>{t.reader.openOnArchive}</span>
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        ) : activeMode === null ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3 text-[var(--reader-mute)]">
            <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
            <p className="text-body-sm">{t.reader.loadingBook}</p>
          </div>
        ) : activeMode === 'epub' && epubFile ? (
          <EpubViewer
            ocaid={ocaid}
            epubFile={epubFile}
            initialCfi={currentEpubCfi ?? savedProgress?.epubCfi ?? null}
            settings={settings}
            annotations={annotations}
            jumpRequest={epubJumpRequest}
            scrubRequest={epubScrubRequest}
            onTocLoaded={setTocItems}
            onProgressChange={handleEpubProgress}
            onCreateAnnotation={handleCreateAnnotation}
            onToggleHud={toggleHud}
            onOpenNotes={() => setActiveDrawer('notes')}
            onOpenQuoteCard={(quoteText) =>
              setQuoteCardSeed({
                quote: quoteText,
                bookTitle,
                authors: bookAuthors,
              })
            }
            onFallbackToScan={handleFallbackToScan}
          />
        ) : (
          <IiifScanViewer
            ocaid={ocaid}
            initialPage={currentScanPage || savedProgress?.iiifPage || null}
            settings={settings}
            jumpPageRequest={scanJumpRequest}
            onManifestLoaded={setTotalScanPages}
            onPageChange={handleScanPageChange}
            onToggleHud={toggleHud}
            onUnavailable={handleScanUnavailable}
          />
        )}
      </main>

      {/* Auto-hiding Bottom HUD */}
      {!bothUnavailable && activeMode !== null && (
        <footer
          className={`fixed inset-x-0 bottom-0 z-30 flex h-14 items-center gap-4 border-t border-[var(--reader-border)] bg-[var(--reader-surface)]/95 px-4 backdrop-blur-sm transition-[transform,opacity] duration-200 ease-out md:px-6 ${
            hudVisible
              ? 'translate-y-0 opacity-100'
              : 'pointer-events-none translate-y-full opacity-0'
          }`}
        >
          {activeMode === 'iiif' && totalScanPages > 0 && (
            <span className="tabular-nums shrink-0 font-mono text-caption-md text-[var(--reader-mute)]">
              {t.reader.pageLabel} {currentScanPage} {t.reader.ofLabel} {totalScanPages}
            </span>
          )}

          {activeMode === 'iiif' && totalScanPages > 1 ? (
            <input
              type="range"
              min={1}
              max={totalScanPages}
              value={currentScanPage}
              onChange={(event) => {
                const nextPage = Number(event.target.value);
                setScanJumpRequest({ page: nextPage, seq: Date.now() });
              }}
              aria-label={t.reader.progressScrubberLabel}
              className="flex-1 accent-[var(--reader-ink)]"
            />
          ) : (
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={Math.round(displayPercentage)}
              onChange={(event) => {
                const nextPct = Number(event.target.value);
                setDisplayPercentage(nextPct);
                setEpubScrubRequest({ percentage: nextPct, seq: Date.now() });
              }}
              aria-label={t.reader.progressScrubberLabel}
              className="flex-1 accent-[var(--reader-ink)]"
            />
          )}

          <span className="tabular-nums shrink-0 font-mono text-caption-md text-[var(--reader-mute)]">
            {Math.round(displayPercentage)}%
          </span>
        </footer>
      )}

      {/* Subtle persistent hairline progress bar */}
      {!bothUnavailable && activeMode !== null && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 bottom-0 z-10 h-[2px] bg-[var(--reader-border)]/50"
        >
          <div
            className="h-full bg-[var(--reader-ink)]/45 transition-[width] duration-200 ease-out"
            style={{ width: `${Math.max(0, Math.min(100, displayPercentage))}%` }}
          />
        </div>
      )}

      {/* Side Drawers */}
      <TocDrawer
        open={activeDrawer === 'toc'}
        mode={activeMode ?? 'epub'}
        onClose={() => setActiveDrawer(null)}
        tocItems={tocItems}
        onSelectChapter={(href) => setEpubJumpRequest({ target: href, seq: Date.now() })}
        currentPage={currentScanPage}
        totalPages={totalScanPages}
        onSelectPage={(page) => setScanJumpRequest({ page, seq: Date.now() })}
      />

      <SettingsDrawer
        open={activeDrawer === 'settings'}
        mode={activeMode ?? 'epub'}
        settings={settings}
        onUpdate={updateSettings}
        onClose={() => setActiveDrawer(null)}
      />

      <NotesDrawer
        open={activeDrawer === 'notes'}
        onClose={() => setActiveDrawer(null)}
        ocaid={ocaid}
        bookTitle={bookTitle}
        authors={bookAuthors}
        annotations={annotations}
        onJumpToAnnotation={handleJumpToAnnotation}
        onUpdateAnnotation={handleUpdateAnnotation}
        onDeleteAnnotation={handleDeleteAnnotation}
        onCreateQuoteCard={(annotation) =>
          setQuoteCardSeed({
            quote: annotation.quote || annotation.note,
            bookTitle,
            authors: bookAuthors,
          })
        }
      />

      <QuoteCardModal
        seed={quoteCardSeed}
        onClose={() => setQuoteCardSeed(null)}
      />
    </div>
  );
}
