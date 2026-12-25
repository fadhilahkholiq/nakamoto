import { ChevronLeft, ChevronRight, Loader2, ZoomIn, ZoomOut } from 'lucide-react';
import { type MouseEvent, type TouchEvent, useEffect, useRef, useState } from 'react';
import { useTranslation } from '../../i18n/useTranslation';
import { type IiifPage, parseIiifManifest } from '../../services/iiifParser';
import type { ReaderSettings } from '../../types/storage';

interface IiifScanViewerProps {
  ocaid: string;
  initialPage: number | null;
  settings: ReaderSettings;
  jumpPageRequest: { page: number; seq: number } | null;
  onManifestLoaded: (totalPages: number) => void;
  onPageChange: (pageNumber: number, totalPages: number) => void;
  onToggleHud: () => void;
  onUnavailable: () => void;
}

export function IiifScanViewer({
  ocaid,
  initialPage,
  settings,
  jumpPageRequest,
  onManifestLoaded,
  onPageChange,
  onToggleHud,
  onUnavailable,
}: IiifScanViewerProps) {
  const { t } = useTranslation();
  const [pages, setPages] = useState<IiifPage[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isZoomed, setIsZoomed] = useState(false);

  const touchStartXRef = useRef<number | null>(null);
  const initialPageRef = useRef<number | null>(initialPage);
  initialPageRef.current = initialPage;
  const callbacksRef = useRef({
    onManifestLoaded,
    onPageChange,
    onToggleHud,
    onUnavailable,
  });
  callbacksRef.current = {
    onManifestLoaded,
    onPageChange,
    onToggleHud,
    onUnavailable,
  };

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    setIsLoading(true);
    setPages([]);

    parseIiifManifest(ocaid, controller.signal)
      .then((manifest) => {
        if (!active || controller.signal.aborted) {
          return;
        }
        const total = manifest.pages.length;
        const requestedPage = initialPageRef.current;
        const startIdx = requestedPage
          ? Math.max(0, Math.min(total - 1, requestedPage - 1))
          : 0;

        setPages(manifest.pages);
        setCurrentIndex(startIdx);
        setIsLoading(false);

        callbacksRef.current.onManifestLoaded(total);
        callbacksRef.current.onPageChange(startIdx + 1, total);
      })
      .catch((err: unknown) => {
        if (!active || (err instanceof DOMException && err.name === 'AbortError')) {
          return;
        }
        setIsLoading(false);
        callbacksRef.current.onUnavailable();
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [ocaid]);

  // Preload adjacent (-1, +1, +2) pages whenever currentIndex changes.
  useEffect(() => {
    if (pages.length === 0) {
      return;
    }
    const preloadTargets = [
      pages[currentIndex - 1],
      pages[currentIndex + 1],
      pages[currentIndex + 2],
    ];
    for (const page of preloadTargets) {
      if (page) {
        const img = new Image();
        img.decoding = 'async';
        img.src = isZoomed ? page.zoomUrl : page.standardUrl;
      }
    }
  }, [pages, currentIndex, isZoomed]);

  // Respond to external jump requests (from TOC drawer or bottom scrubber).
  useEffect(() => {
    if (!jumpPageRequest || pages.length === 0) {
      return;
    }
    const clamped = Math.max(0, Math.min(pages.length - 1, jumpPageRequest.page - 1));
    setCurrentIndex(clamped);
    callbacksRef.current.onPageChange(clamped + 1, pages.length);
  }, [jumpPageRequest, pages.length]);

  const step = settings.scanSpread === 'double' && !isZoomed ? 2 : 1;

  const goToIndex = (nextIdx: number) => {
    if (pages.length === 0) {
      return;
    }
    const clamped = Math.max(0, Math.min(pages.length - 1, nextIdx));
    if (clamped === currentIndex) {
      return;
    }
    setCurrentIndex(clamped);
    callbacksRef.current.onPageChange(clamped + 1, pages.length);
  };

  const goPrev = () => goToIndex(currentIndex - step);
  const goNext = () => goToIndex(currentIndex + step);

  // Keyboard navigation.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (event.key === 'ArrowLeft') {
        goToIndex(currentIndex - step);
      } else if (event.key === 'ArrowRight') {
        goToIndex(currentIndex + step);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    if (isZoomed || event.touches.length !== 1) {
      touchStartXRef.current = null;
      return;
    }
    touchStartXRef.current = event.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    if (touchStartXRef.current === null || isZoomed) {
      return;
    }
    const endX = event.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const deltaX = endX - touchStartXRef.current;
    touchStartXRef.current = null;

    if (Math.abs(deltaX) > 50) {
      if (deltaX < 0) {
        goNext();
      } else {
        goPrev();
      }
    }
  };

  const handleCanvasClick = (event: MouseEvent<HTMLDivElement>) => {
    if (isZoomed) {
      onToggleHud();
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const relX = (event.clientX - rect.left) / Math.max(1, rect.width);
    if (relX < 0.22) {
      goPrev();
    } else if (relX > 0.78) {
      goNext();
    } else {
      onToggleHud();
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-3 text-[var(--reader-mute)]">
        <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
        <p className="text-body-sm">{t.reader.loadingScans}</p>
      </div>
    );
  }

  const primaryPage = pages[currentIndex];
  const secondaryPage =
    settings.scanSpread === 'double' && !isZoomed ? pages[currentIndex + 1] : undefined;

  if (!primaryPage) {
    return null;
  }

  return (
    <div
      className="relative flex h-full w-full flex-col items-center justify-center"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div
        onClick={handleCanvasClick}
        className={`flex h-full w-full items-center justify-center px-2 py-6 md:px-14 md:py-10 ${
          isZoomed ? 'overflow-auto items-start justify-start md:justify-center' : 'overflow-hidden'
        }`}
      >
        <div
          style={{ filter: 'var(--reader-scan-filter)' }}
          className={`flex items-center justify-center gap-4 ${
            isZoomed ? 'w-max max-w-none' : 'h-full max-h-full w-full'
          }`}
        >
          <img
            src={isZoomed ? primaryPage.zoomUrl : primaryPage.standardUrl}
            alt={`${t.reader.pageLabel} ${primaryPage.label}`}
            width={1200}
            height={1800}
            decoding="async"
            className={
              isZoomed
                ? 'h-auto w-[1100px] max-w-none rounded-sm object-contain md:w-[1400px]'
                : 'max-h-full max-w-full rounded-sm object-contain'
            }
          />
          {secondaryPage && (
            <img
              src={secondaryPage.standardUrl}
              alt={`${t.reader.pageLabel} ${secondaryPage.label}`}
              width={1200}
              height={1800}
              decoding="async"
              className="hidden max-h-full max-w-[48%] rounded-sm object-contain lg:block"
            />
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={goPrev}
        disabled={currentIndex <= 0}
        aria-label={t.reader.prevPage}
        className="absolute left-2 top-1/2 hidden h-12 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-[var(--reader-bg)]/80 text-[var(--reader-ink)] opacity-45 transition-opacity hover:opacity-100 disabled:opacity-15 md:flex"
      >
        <ChevronLeft className="h-6 w-6" aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={goNext}
        disabled={currentIndex >= pages.length - 1}
        aria-label={t.reader.nextPage}
        className="absolute right-2 top-1/2 hidden h-12 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-[var(--reader-bg)]/80 text-[var(--reader-ink)] opacity-45 transition-opacity hover:opacity-100 disabled:opacity-15 md:flex"
      >
        <ChevronRight className="h-6 w-6" aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          setIsZoomed((prev) => !prev);
        }}
        aria-label={isZoomed ? t.reader.zoomOut : t.reader.zoomIn}
        className="fixed bottom-16 right-4 z-20 flex h-11 w-11 items-center justify-center rounded-full border border-[var(--reader-border-ui)] bg-[var(--reader-surface)]/95 text-[var(--reader-ink)] transition-opacity duration-150 hover:opacity-80 md:h-10 md:w-10"
      >
        {isZoomed ? (
          <ZoomOut className="h-4 w-4" aria-hidden="true" />
        ) : (
          <ZoomIn className="h-4 w-4" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
