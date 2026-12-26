import { ArrowRight, ChevronLeft, ChevronRight, RefreshCw, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from '../../i18n/useTranslation';
import type { CuratedCollection, DurationBucket } from '../../types/book';
import { SelectMenu } from '../common/SelectMenu';

export type DurationFilter = 'all' | Exclude<DurationBucket, 'unknown'>;
export type EraFilter = 'all' | 'pre-1800' | '1800-1849' | '1850-1899' | '1900-plus';

interface DiscoveryFiltersProps {
  collections: CuratedCollection[];
  selectedCollection: string;
  onSelectCollection: (id: string) => void;
  selectedDuration: DurationFilter;
  onSelectDuration: (duration: DurationFilter) => void;
  selectedEra: EraFilter;
  onSelectEra: (era: EraFilter) => void;
  totalMatches: number;
  onReset: () => void;
}

export function DiscoveryFilters({
  collections,
  selectedCollection,
  onSelectCollection,
  selectedDuration,
  onSelectDuration,
  selectedEra,
  onSelectEra,
  totalMatches,
  onReset,
}: DiscoveryFiltersProps) {
  const { locale, t, localizePath } = useTranslation();
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollEdges = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    const maxScrollLeft = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(maxScrollLeft - el.scrollLeft > 4);
  }, []);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) {
      return;
    }

    const frameId = window.requestAnimationFrame(updateScrollEdges);
    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(updateScrollEdges)
        : null;
    observer?.observe(el);
    window.addEventListener('resize', updateScrollEdges);

    return () => {
      window.cancelAnimationFrame(frameId);
      observer?.disconnect();
      window.removeEventListener('resize', updateScrollEdges);
    };
  }, [collections, locale, updateScrollEdges]);

  const scrollCollections = (direction: 'left' | 'right') => {
    const el = scrollContainerRef.current;
    if (!el) {
      return;
    }
    const distance = Math.max(200, Math.round(el.clientWidth * 0.6));
    el.scrollBy({
      left: direction === 'left' ? -distance : distance,
      behavior: 'smooth',
    });
  };

  const activeCollection =
    collections.find((collection) => collection.id === selectedCollection) ?? null;

  const hasActiveFilter =
    selectedCollection !== 'all' ||
    selectedDuration !== 'all' ||
    selectedEra !== 'all';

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

  return (
    <div className="space-y-4">
      {/* Sticky Pinterest-style category & filter bar (sticky on sm+ where TopNav is single-row h-16) */}
      <div className="-mx-3 border-b border-hairline-soft bg-canvas/95 px-3 py-2.5 backdrop-blur-sm sm:sticky sm:top-16 sm:z-20 sm:-mx-5 sm:px-5 lg:-mx-6 lg:px-6">
        <div className="flex flex-col gap-2.5 xl:flex-row xl:items-center xl:justify-between">
          {collections.length > 0 && (
            <div className="relative min-w-0 flex-1">
              <div
                ref={scrollContainerRef}
                onScroll={updateScrollEdges}
                className="no-scrollbar flex items-center gap-1.5 overflow-x-auto scroll-px-10"
                role="tablist"
                aria-label={t.home.collectionFilterLabel}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={selectedCollection === 'all'}
                  onClick={() => onSelectCollection('all')}
                  className={`min-h-[44px] shrink-0 rounded-full px-3.5 py-1.5 text-button-sm transition-colors duration-150 md:min-h-[36px] ${
                    selectedCollection === 'all'
                      ? 'bg-ink text-on-dark'
                      : 'bg-surface-card text-ink hover:bg-secondary-bg'
                  }`}
                >
                  {t.home.allCollections}
                </button>

                {collections.map((collection) => {
                  const isActive = selectedCollection === collection.id;
                  return (
                    <button
                      key={collection.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => onSelectCollection(collection.id)}
                      className={`min-h-[44px] shrink-0 rounded-full px-3.5 py-1.5 text-button-sm transition-colors duration-150 md:min-h-[36px] ${
                        isActive
                          ? 'bg-ink text-on-dark'
                          : 'bg-surface-card text-ink hover:bg-secondary-bg'
                      }`}
                    >
                      {collection.title[locale]}
                    </button>
                  );
                })}
              </div>

              {canScrollLeft && (
                <div className="pointer-events-none absolute inset-y-0 left-0 z-10 flex w-14 items-center bg-gradient-to-r from-canvas via-canvas/90 to-transparent">
                  <button
                    type="button"
                    aria-label={t.home.scrollCollectionsLeft}
                    onClick={() => scrollCollections('left')}
                    className="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-full border border-hairline bg-canvas text-ink shadow-[var(--shadow-pin)] transition-colors hover:border-border-control hover:bg-surface-card md:h-8 md:w-8"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              )}

              {canScrollRight && (
                <div className="pointer-events-none absolute inset-y-0 right-0 z-10 flex w-14 items-center justify-end bg-gradient-to-l from-canvas via-canvas/90 to-transparent">
                  <button
                    type="button"
                    aria-label={t.home.scrollCollectionsRight}
                    onClick={() => scrollCollections('right')}
                    className="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-full border border-hairline bg-canvas text-ink shadow-[var(--shadow-pin)] transition-colors hover:border-border-control hover:bg-surface-card md:h-8 md:w-8"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="grid w-full shrink-0 grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
            <div className="min-w-0 sm:w-auto">
              <SelectMenu
                ariaLabel={t.home.filterDurationLabel}
                value={selectedDuration}
                onChange={onSelectDuration}
                variant="pill"
                align="right-md"
                fullWidth
                highlightActive={selectedDuration !== 'all'}
                options={durationOptions.map((option) => ({
                  value: option.value,
                  label: option.label,
                  triggerLabel:
                    option.value === 'all' ? t.home.filterDurationLabel : option.label,
                }))}
              />
            </div>

            <div className="min-w-0 sm:w-auto">
              <SelectMenu
                ariaLabel={t.home.filterEraLabel}
                value={selectedEra}
                onChange={onSelectEra}
                variant="pill"
                align="right-md"
                fullWidth
                highlightActive={selectedEra !== 'all'}
                options={eraOptions.map((option) => ({
                  value: option.value,
                  label: option.label,
                  triggerLabel:
                    option.value === 'all' ? t.home.filterEraLabel : option.label,
                }))}
              />
            </div>

            {hasActiveFilter && (
              <button
                type="button"
                onClick={onReset}
                aria-label={t.home.resetFilters}
                className="col-span-2 inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-surface-card px-3.5 text-button-sm text-ink transition-colors hover:bg-secondary-bg sm:col-span-1 sm:h-9"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.home.resetFilters}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Section title + collection context */}
      <div className="pt-1">
        <div className="flex flex-wrap items-baseline gap-3">
          <h2 id="curated-shelves-heading" className="text-heading-lg font-bold text-ink">
            {activeCollection ? activeCollection.title[locale] : t.home.curatedShelves}
          </h2>
          <span className="tabular-nums text-body-sm text-mute">
            {totalMatches} {t.home.booksCount}
          </span>
        </div>

        <p className="mt-1 inline-flex items-center gap-1.5 text-caption-md text-mute">
          <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{t.home.curatedUpdateNote}</span>
        </p>

        {activeCollection && (
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <p className="max-w-3xl text-body-sm text-body">
              {activeCollection.editorial_intro?.[locale] ??
                activeCollection.description[locale]}
            </p>
            <Link
              to={localizePath(`/collection/${activeCollection.id}`)}
              className="inline-flex min-h-[36px] items-center gap-1 text-button-sm text-ink underline decoration-border-control underline-offset-4 transition-colors duration-150 hover:text-primary"
            >
              <span>{t.home.viewCollectionPage}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
