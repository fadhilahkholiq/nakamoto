import ePub, { type Book, type Contents, type NavItem, type Rendition } from 'epubjs';
import type { Location } from 'epubjs/types/rendition';
import JSZip from 'jszip';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ReaderCanvasSkeleton } from '../common/Skeleton';
import { useTranslation } from '../../i18n/useTranslation';
import {
  fetchEpubBufferWithCache,
  getCachedEpubLocations,
  sanitizeEpubBuffer,
  saveCachedEpubLocations,
} from '../../services/epubCache';
import { getArchiveCorsUrl } from '../../services/internetArchiveApi';
import type {
  Annotation,
  HighlightColor,
  ReaderFontFamily,
  ReaderSettings,
  ReaderTheme,
} from '../../types/storage';
import { HighlightPopover } from './HighlightPopover';

interface EpubViewerProps {
  ocaid: string;
  epubFile: string;
  initialCfi: string | null;
  settings: ReaderSettings;
  annotations: Annotation[];
  jumpRequest: { target: string; seq: number } | null;
  scrubRequest: { percentage: number; seq: number } | null;
  onTocLoaded: (toc: NavItem[]) => void;
  onProgressChange: (cfi: string, percentage: number) => void;
  onCreateAnnotation: (input: {
    location: string;
    quote: string;
    note: string;
    color: HighlightColor;
  }) => Promise<void>;
  onToggleHud: () => void;
  onOpenNotes: () => void;
  onOpenQuoteCard?: (quote: string) => void;
  onFallbackToScan: () => void;
}

interface PendingSelection {
  cfiRange: string;
  quote: string;
  x: number;
  y: number;
}

const THEME_COLORS: Record<ReaderTheme, { bg: string; ink: string }> = {
  light: { bg: '#ffffff', ink: '#262622' },
  sepia: { bg: '#f6f1e7', ink: '#3b2f24' },
  dark: { bg: '#1c1c1a', ink: '#e5e5e0' },
};

const FONT_STACKS: Record<ReaderFontFamily, string> = {
  serif: "'Newsreader', Georgia, serif",
  sans: "'IBM Plex Sans', system-ui, -apple-system, sans-serif",
  mono: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
};

const HIGHLIGHT_FILL_HEX: Record<HighlightColor, string> = {
  amber: '#fbbf24',
  mint: '#34d399',
  rose: '#fb7185',
  sky: '#38bdf8',
};

const MAX_WIDTH_CLASS: Record<ReaderSettings['maxWidth'], string> = {
  '56ch': 'max-w-[56ch]',
  '68ch': 'max-w-[68ch]',
  '80ch': 'max-w-[80ch]',
};

function raceWithTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error(`Timeout waiting for ${label}`));
    }, timeoutMs);

    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      },
    );
  });
}

function applyRenditionTheme(rendition: Rendition, settings: ReaderSettings): void {
  const palette = THEME_COLORS[settings.theme];
  const fontFamily = FONT_STACKS[settings.fontFamily];

  rendition.themes.default({
    '*': {
      'scrollbar-width': 'thin',
    },
    body: {
      background: `${palette.bg} !important`,
      color: `${palette.ink} !important`,
      'font-family': `${fontFamily} !important`,
      'font-size': `${settings.fontSize}px !important`,
      'line-height': `${settings.lineHeight} !important`,
      margin: '0 auto !important',
      padding: '16px 20px !important',
    },
    'p, li, blockquote, dd, dt, span': {
      'font-family': `${fontFamily} !important`,
      'line-height': `${settings.lineHeight} !important`,
    },
    'h1, h2, h3, h4, h5, h6': {
      color: `${palette.ink} !important`,
      'font-family': `${fontFamily} !important`,
    },
    a: {
      color: `${palette.ink} !important`,
    },
  });
}

export function EpubViewer({
  ocaid,
  epubFile,
  initialCfi,
  settings,
  annotations,
  jumpRequest,
  scrubRequest,
  onTocLoaded,
  onProgressChange,
  onCreateAnnotation,
  onToggleHud,
  onOpenNotes,
  onOpenQuoteCard,
  onFallbackToScan,
}: EpubViewerProps) {
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const bookRef = useRef<Book | null>(null);
  const renditionRef = useRef<Rendition | null>(null);
  const renderedHighlightCfisRef = useRef<Set<string>>(new Set());
  const initialCfiRef = useRef<string | null>(initialCfi);
  initialCfiRef.current = initialCfi;
  const settingsRef = useRef<ReaderSettings>(settings);
  settingsRef.current = settings;
  const appliedThemeKeyRef = useRef<string | null>(null);
  const prevMaxWidthRef = useRef<ReaderSettings['maxWidth']>(settings.maxWidth);

  const callbacksRef = useRef({
    onTocLoaded,
    onProgressChange,
    onToggleHud,
    onOpenNotes,
    onFallbackToScan,
  });
  callbacksRef.current = {
    onTocLoaded,
    onProgressChange,
    onToggleHud,
    onOpenNotes,
    onFallbackToScan,
  };

  const [isReady, setIsReady] = useState(false);
  const [downloadHint, setDownloadHint] = useState<string | null>(null);
  const [pendingSelection, setPendingSelection] = useState<PendingSelection | null>(null);

  const syncAnnotations = useCallback((rendition: Rendition, items: Annotation[]) => {
    const existing = renderedHighlightCfisRef.current;
    for (const cfi of existing) {
      try {
        rendition.annotations.remove(cfi, 'highlight');
      } catch {
        // Ignore removal errors if section isn't currently mounted.
      }
    }
    existing.clear();

    const opacity = settingsRef.current.theme === 'dark' ? '0.28' : '0.34';
    for (const item of items) {
      if (item.mode !== 'epub') {
        continue;
      }
      try {
        rendition.annotations.highlight(
          item.location,
          { id: item.id },
          () => callbacksRef.current.onOpenNotes(),
          undefined,
          {
            fill: HIGHLIGHT_FILL_HEX[item.color],
            'fill-opacity': opacity,
          },
        );
        existing.add(item.location);
      } catch {
        // Ignore invalid CFI ranges from external or changed editions.
      }
    }
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !ocaid || !epubFile) {
      return;
    }

    const controller = new AbortController();
    let mounted = true;
    let idleTimerId: number | null = null;

    setIsReady(false);
    setDownloadHint(null);
    setPendingSelection(null);
    renderedHighlightCfisRef.current.clear();

    const formatBytes = (bytes: number): string => {
      if (bytes >= 1024 * 1024) {
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
      }
      return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    };

    const init = async () => {
      try {
        (window as unknown as { JSZip?: typeof JSZip }).JSZip = JSZip;
        const corsUrl = getArchiveCorsUrl(ocaid, epubFile);
        const [buffer, cachedLocations] = await Promise.all([
          fetchEpubBufferWithCache(corsUrl, controller.signal, (prog) => {
            if (!mounted || prog.fromCache) {
              return;
            }
            if (prog.totalBytes && prog.totalBytes > 0) {
              const pct = Math.min(100, Math.round((prog.loadedBytes / prog.totalBytes) * 100));
              setDownloadHint(`${pct}% (${formatBytes(prog.loadedBytes)})`);
            } else if (prog.loadedBytes > 0) {
              setDownloadHint(formatBytes(prog.loadedBytes));
            }
          }),
          getCachedEpubLocations(ocaid, epubFile),
        ]);
        if (!mounted || controller.signal.aborted) {
          return;
        }

        let book = ePub(buffer);
        bookRef.current = book;

        const openReadyPromise = new Promise<void>((resolve, reject) => {
          book.on('openFailed', (err: unknown) => {
            reject(err instanceof Error ? err : new Error('EPUB open failed'));
          });
          book.ready.then(() => resolve(), reject);
        });

        await raceWithTimeout(openReadyPromise, 15000, 'EPUB package open');
        if (!mounted || controller.signal.aborted) {
          book.destroy();
          return;
        }

        const hasBrokenSpineItem = (targetBook: Book): boolean => {
          const spine = targetBook.spine as unknown as {
            spineItems?: Array<{ href?: string; url?: string }>;
          };
          const items = spine?.spineItems;
          return !items?.length || items.some((item) => !item.href || !item.url);
        };

        if (hasBrokenSpineItem(book)) {
          book.destroy();
          const sanitizedBuffer = await sanitizeEpubBuffer(buffer);
          if (!mounted || controller.signal.aborted) {
            return;
          }
          book = ePub(sanitizedBuffer);
          bookRef.current = book;
          await raceWithTimeout(book.ready, 15000, 'sanitized EPUB package open');
          if (!mounted || controller.signal.aborted) {
            book.destroy();
            return;
          }
          if (hasBrokenSpineItem(book)) {
            throw new Error('EPUB has no valid spine items');
          }
        }

        if (cachedLocations) {
          try {
            book.locations.load(cachedLocations);
          } catch {
            // Fall back cleanly if cached serialized locations fail to parse.
          }
        }

        const nav = await book.loaded.navigation.catch(() => null);
        if (mounted && nav?.toc) {
          callbacksRef.current.onTocLoaded(nav.toc);
        }

        const rendition = book.renderTo(container, {
          width: '100%',
          height: '100%',
          flow: 'paginated',
          spread: 'none',
        });
        renditionRef.current = rendition;

        applyRenditionTheme(rendition, settingsRef.current);
        appliedThemeKeyRef.current = JSON.stringify(settingsRef.current);

        rendition.on('relocated', (location: Location) => {
          if (!mounted) {
            return;
          }
          setPendingSelection(null);
          const cfi = location.start.cfi;
          let percentage = (location.start.percentage ?? 0) * 100;
          if (book.locations.length() > 0) {
            const computed = book.locations.percentageFromCfi(cfi);
            if (Number.isFinite(computed)) {
              percentage = computed * 100;
            }
          }
          callbacksRef.current.onProgressChange(cfi, Math.max(0, Math.min(100, percentage)));
        });

        rendition.on('selected', (cfiRange: string, contents: Contents) => {
          if (!mounted) {
            return;
          }
          const selection = contents.window.getSelection();
          const quote = selection?.toString().trim() ?? '';
          if (!quote) {
            return;
          }

          let x = window.innerWidth / 2;
          let y = window.innerHeight / 3;

          if (selection && selection.rangeCount > 0) {
            const range = selection.getRangeAt(0);
            const rect = range.getBoundingClientRect();
            const iframeEl = container.querySelector('iframe');
            const iframeRect = iframeEl?.getBoundingClientRect();
            if (iframeRect && rect.width > 0) {
              x = iframeRect.left + rect.left + rect.width / 2;
              y = iframeRect.top + rect.top - 10;
            }
          }

          setPendingSelection({ cfiRange, quote, x, y });
        });

        rendition.on('click', (event: MouseEvent, contents: Contents) => {
          if (!mounted) {
            return;
          }
          const selectedText = contents.window.getSelection()?.toString().trim() ?? '';
          if (selectedText.length > 0) {
            return;
          }
          setPendingSelection(null);
          const viewWidth = container.clientWidth || contents.window.innerWidth || 1;
          const localX = ((event.clientX % viewWidth) + viewWidth) % viewWidth;
          const relX = localX / viewWidth;
          if (relX < 0.22) {
            void rendition.prev();
          } else if (relX > 0.78) {
            void rendition.next();
          } else {
            callbacksRef.current.onToggleHud();
          }
        });

        rendition.on('keydown', (event: KeyboardEvent) => {
          if (event.key === 'ArrowLeft') {
            void rendition.prev();
          } else if (event.key === 'ArrowRight') {
            void rendition.next();
          } else if (event.key === 'Escape') {
            setPendingSelection(null);
            callbacksRef.current.onToggleHud();
          }
        });

        let rejectDisplayRef: ((reason?: unknown) => void) | null = null;
        rendition.on('displayError', (err: unknown) => {
          rejectDisplayRef?.(err instanceof Error ? err : new Error('EPUB display error'));
        });

        const displayWithGuard = (target?: string): Promise<void> =>
          raceWithTimeout(
            new Promise<void>((resolve, reject) => {
              rejectDisplayRef = reject;
              rendition.display(target).then(() => resolve(), reject);
            }),
            15000,
            'EPUB page render',
          ).finally(() => {
            rejectDisplayRef = null;
          });

        if (initialCfiRef.current) {
          try {
            await displayWithGuard(initialCfiRef.current);
          } catch {
            if (!mounted || controller.signal.aborted) {
              return;
            }
            await displayWithGuard();
          }
        } else {
          await displayWithGuard();
        }
        if (!mounted) {
          return;
        }
        if (!container.querySelector('iframe') && !controller.signal.aborted) {
          await displayWithGuard();
          if (!mounted) {
            return;
          }
        }

        setIsReady(true);
        setDownloadHint(null);

        // Generate locations asynchronously after initial paint only when not yet cached.
        if (book.locations.length() === 0) {
          idleTimerId = window.setTimeout(() => {
            if (!mounted || controller.signal.aborted) {
              return;
            }
            book.locations
              .generate(2400)
              .then(() => {
                if (!mounted || controller.signal.aborted) {
                  return;
                }
                const serialized = book.locations.save();
                if (serialized) {
                  void saveCachedEpubLocations(ocaid, epubFile, serialized);
                }
                const current = rendition.location;
                if (current?.start?.cfi) {
                  const pct = book.locations.percentageFromCfi(current.start.cfi) * 100;
                  if (Number.isFinite(pct)) {
                    callbacksRef.current.onProgressChange(
                      current.start.cfi,
                      Math.max(0, Math.min(100, pct)),
                    );
                  }
                }
              })
              .catch(() => {
                // Locations generation is optional; spine fallback still works.
              });
          }, 900);
        }
      } catch (err: unknown) {
        if (!mounted || (err instanceof DOMException && err.name === 'AbortError')) {
          return;
        }
        callbacksRef.current.onFallbackToScan();
      }
    };

    void init();

    return () => {
      mounted = false;
      if (idleTimerId !== null) {
        window.clearTimeout(idleTimerId);
      }
      controller.abort();
      try {
        renditionRef.current?.destroy();
      } catch {
        // Ignore teardown errors.
      }
      try {
        bookRef.current?.destroy();
      } catch {
        // Ignore teardown errors.
      }
      renditionRef.current = null;
      bookRef.current = null;
      container.innerHTML = '';
    };
  }, [ocaid, epubFile]);

  // Apply dynamic theme, font, size, line height, and measure changes.
  useEffect(() => {
    const rendition = renditionRef.current;
    const container = containerRef.current;
    if (!rendition || !isReady) {
      return;
    }
    const nextKey = JSON.stringify(settings);
    if (appliedThemeKeyRef.current === nextKey) {
      return;
    }
    appliedThemeKeyRef.current = nextKey;
    try {
      applyRenditionTheme(rendition, settings);
    } catch {
      // Ignore theme application errors if a view is currently tearing down.
    }

    if (prevMaxWidthRef.current !== settings.maxWidth) {
      prevMaxWidthRef.current = settings.maxWidth;
      if (container) {
        window.requestAnimationFrame(() => {
          const rect = container.getBoundingClientRect();
          const current = renditionRef.current;
          if (rect.width > 0 && rect.height > 0 && current) {
            try {
              current.resize(rect.width, rect.height);
            } catch {
              // Ignore resize errors while view manager is unmounted.
            }
          }
        });
      }
    }
  }, [settings, isReady]);

  // Reflow EPUB pages smoothly when container dimensions change (e.g. orientation/resize).
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !isReady || typeof ResizeObserver === 'undefined') {
      return;
    }

    let resizeTimer: number | null = null;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) {
        return;
      }
      const { width, height } = entry.contentRect;
      if (width <= 0 || height <= 0) {
        return;
      }
      if (resizeTimer !== null) {
        window.clearTimeout(resizeTimer);
      }
      resizeTimer = window.setTimeout(() => {
        const current = renditionRef.current as
          | (Rendition & { manager?: unknown })
          | null;
        if (current && current.manager) {
          try {
            current.resize(width, height);
          } catch {
            // Ignore resize errors during teardown or view transitions.
          }
        }
      }, 120);
    });

    observer.observe(container);
    return () => {
      observer.disconnect();
      if (resizeTimer !== null) {
        window.clearTimeout(resizeTimer);
      }
    };
  }, [isReady]);

  // Sync highlights when annotations or paper theme change.
  useEffect(() => {
    const rendition = renditionRef.current;
    if (!rendition || !isReady) {
      return;
    }
    syncAnnotations(rendition, annotations);
  }, [annotations, settings.theme, isReady, syncAnnotations]);

  // Handle chapter or annotation jump requests.
  useEffect(() => {
    if (!jumpRequest || !renditionRef.current || !isReady) {
      return;
    }
    void renditionRef.current.display(jumpRequest.target);
  }, [jumpRequest, isReady]);

  // Handle bottom scrubber percentage jump requests.
  useEffect(() => {
    if (!scrubRequest || !bookRef.current || !renditionRef.current || !isReady) {
      return;
    }
    const book = bookRef.current;
    if (book.locations.length() > 0) {
      const cfi = book.locations.cfiFromPercentage(scrubRequest.percentage / 100);
      if (cfi) {
        void renditionRef.current.display(cfi);
      }
    } else {
      const spineLength = (book.spine as unknown as { length?: number })?.length ?? 0;
      if (spineLength > 0) {
        const idx = Math.min(
          spineLength - 1,
          Math.max(0, Math.floor((scrubRequest.percentage / 100) * spineLength)),
        );
        void renditionRef.current.display(idx);
      }
    }
  }, [scrubRequest, isReady]);

  // Keyboard navigation when focus is outside the EPUB iframe.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!renditionRef.current || !isReady) {
        return;
      }
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (event.key === 'ArrowLeft') {
        void renditionRef.current.prev();
      } else if (event.key === 'ArrowRight') {
        void renditionRef.current.next();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isReady]);

  const handleSaveHighlight = async (color: HighlightColor, note: string) => {
    if (!pendingSelection) {
      return;
    }
    const selection = pendingSelection;
    setPendingSelection(null);
    await onCreateAnnotation({
      location: selection.cfiRange,
      quote: selection.quote,
      note,
      color,
    });
  };

  return (
    <div className="relative flex h-full w-full items-center justify-center px-2 py-6 md:px-10 md:py-10">
      {!isReady && (
        <div className="absolute inset-0 z-10 bg-[var(--reader-bg)]">
          <ReaderCanvasSkeleton
            message={`${t.reader.loadingEpub}${downloadHint ? ` ${downloadHint}` : ''}`}
          />
        </div>
      )}

      <button
        type="button"
        onClick={() => void renditionRef.current?.prev()}
        aria-label={t.reader.prevPage}
        className="hidden h-12 w-10 shrink-0 items-center justify-center rounded-full text-[var(--reader-mute)] opacity-35 transition-opacity hover:opacity-100 md:flex"
      >
        <ChevronLeft className="h-6 w-6" aria-hidden="true" />
      </button>

      <div
        ref={containerRef}
        className={`h-full w-full ${MAX_WIDTH_CLASS[settings.maxWidth]} mx-auto overflow-hidden`}
      />

      <button
        type="button"
        onClick={() => void renditionRef.current?.next()}
        aria-label={t.reader.nextPage}
        className="hidden h-12 w-10 shrink-0 items-center justify-center rounded-full text-[var(--reader-mute)] opacity-35 transition-opacity hover:opacity-100 md:flex"
      >
        <ChevronRight className="h-6 w-6" aria-hidden="true" />
      </button>

      {pendingSelection && (
        <HighlightPopover
          x={pendingSelection.x}
          y={pendingSelection.y}
          onSelectColor={(color, note) => void handleSaveHighlight(color, note)}
          onCreateQuoteCard={
            onOpenQuoteCard
              ? () => {
                  const selectedQuote = pendingSelection.quote;
                  setPendingSelection(null);
                  onOpenQuoteCard(selectedQuote);
                }
              : undefined
          }
          onClose={() => setPendingSelection(null)}
        />
      )}
    </div>
  );
}
