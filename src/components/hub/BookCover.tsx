import { useCallback, useEffect, useRef, useState } from 'react';
import { enqueueCoverLoad } from '../../services/coverLoadQueue';
import { getArchiveThumbnailUrl, getOpenLibraryCoverUrl } from '../../services/openLibraryApi';
import { TypographicCover } from './TypographicCover';

type CoverStage = 'openlibrary' | 'archive' | 'typographic';

interface BookCoverProps {
  ocaid: string;
  title: string;
  authors: string[];
  coverId?: number | null;
  size?: 'M' | 'L';
  compact?: boolean;
  mini?: boolean;
  eager?: boolean;
  className?: string;
}

const COVER_STALL_TIMEOUT_MS = 12000;
const COVER_RETRY_DELAY_MS = 700;

export function BookCover({
  ocaid,
  title,
  authors,
  coverId = null,
  size = 'M',
  compact = false,
  mini = false,
  eager = false,
  className = '',
}: BookCoverProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const releaseSlotRef = useRef<(() => void) | null>(null);
  const retryTimerRef = useRef<number | null>(null);

  const initialStage: CoverStage = coverId !== null ? 'openlibrary' : 'archive';
  const [stage, setStage] = useState<CoverStage>(initialStage);
  const [retryAttempt, setRetryAttempt] = useState(0);
  const [inView, setInView] = useState<boolean>(
    eager || typeof IntersectionObserver === 'undefined',
  );
  const [slotGranted, setSlotGranted] = useState(false);
  const [imageReady, setImageReady] = useState(false);

  // Reset state cleanly when target book props change.
  useEffect(() => {
    if (retryTimerRef.current !== null) {
      window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    releaseSlotRef.current?.();
    releaseSlotRef.current = null;

    setStage(coverId !== null ? 'openlibrary' : 'archive');
    setRetryAttempt(0);
    setInView(eager || typeof IntersectionObserver === 'undefined');
    setSlotGranted(false);
    setImageReady(false);
  }, [ocaid, coverId, size, eager]);

  // Activate image loading once the card is near the viewport (and keep it active once seen).
  useEffect(() => {
    if (inView) {
      return;
    }
    const el = wrapperRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: '360px 0px' },
    );
    observer.observe(el);

    return () => observer.disconnect();
  }, [inView]);

  const handleLoadFailure = useCallback(() => {
    releaseSlotRef.current?.();
    releaseSlotRef.current = null;
    setSlotGranted(false);
    setImageReady(false);

    if (retryAttempt === 0) {
      if (retryTimerRef.current !== null) {
        window.clearTimeout(retryTimerRef.current);
      }
      retryTimerRef.current = window.setTimeout(() => {
        retryTimerRef.current = null;
        setRetryAttempt(1);
      }, COVER_RETRY_DELAY_MS);
      return;
    }

    setRetryAttempt(0);
    setStage((prev) => (prev === 'openlibrary' ? 'archive' : 'typographic'));
  }, [retryAttempt]);

  const src =
    stage === 'openlibrary' && coverId !== null
      ? getOpenLibraryCoverUrl(coverId, size)
      : stage === 'archive'
        ? getArchiveThumbnailUrl(ocaid)
        : null;

  // Acquire a bounded concurrency slot before setting `<img src>`.
  useEffect(() => {
    if (!inView || !src || imageReady) {
      return;
    }

    let cancelled = false;
    setSlotGranted(false);

    const release = enqueueCoverLoad(eager ? 10 : 0, () => {
      if (!cancelled) {
        setSlotGranted(true);
      }
    });
    releaseSlotRef.current = release;

    return () => {
      cancelled = true;
      release();
      if (releaseSlotRef.current === release) {
        releaseSlotRef.current = null;
      }
    };
  }, [inView, src, stage, retryAttempt, eager, imageReady]);

  // Guard against stalled redirects and handle synchronous memory-cache hits.
  useEffect(() => {
    if (!slotGranted || !src || imageReady) {
      return;
    }

    const img = imgRef.current;
    if (img && img.complete) {
      if (img.naturalWidth > 1) {
        releaseSlotRef.current?.();
        releaseSlotRef.current = null;
        setImageReady(true);
        return;
      }
      handleLoadFailure();
      return;
    }

    const timer = window.setTimeout(() => {
      handleLoadFailure();
    }, COVER_STALL_TIMEOUT_MS);

    return () => window.clearTimeout(timer);
  }, [slotGranted, src, imageReady, handleLoadFailure]);

  // Ensure any pending retry timer is cleaned up on unmount.
  useEffect(() => {
    return () => {
      if (retryTimerRef.current !== null) {
        window.clearTimeout(retryTimerRef.current);
      }
    };
  }, []);

  return (
    <div ref={wrapperRef} className="relative h-full w-full overflow-hidden">
      {src !== null && !imageReady && (
        <div
          aria-hidden="true"
          className="absolute inset-0 animate-pulse bg-surface-card motion-reduce:animate-none"
        />
      )}

      {stage === 'typographic' && (
        <div className="absolute inset-0">
          <TypographicCover
            ocaid={ocaid}
            title={title}
            authors={authors}
            compact={compact}
            mini={mini}
          />
        </div>
      )}

      {src && slotGranted && (
        <img
          key={`${stage}-${retryAttempt}`}
          ref={imgRef}
          src={src}
          alt={title}
          width={size === 'L' ? 400 : 240}
          height={size === 'L' ? 600 : 360}
          decoding="async"
          onError={handleLoadFailure}
          onLoad={(event) => {
            if (event.currentTarget.naturalWidth <= 1) {
              handleLoadFailure();
            } else {
              releaseSlotRef.current?.();
              releaseSlotRef.current = null;
              setImageReady(true);
            }
          }}
          className={`absolute inset-0 z-10 h-full w-full object-cover transition-opacity duration-200 ${
            imageReady ? 'opacity-100' : 'opacity-0'
          } ${className}`}
        />
      )}
    </div>
  );
}
