interface SkeletonBlockProps {
  className?: string;
}

export function SkeletonBlock({ className = '' }: SkeletonBlockProps) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded bg-surface-card motion-reduce:animate-none ${className}`}
    />
  );
}

interface BookGridSkeletonProps {
  count?: number;
}

export function BookGridSkeleton({ count = 14 }: BookGridSkeletonProps) {
  return (
    <div
      aria-busy="true"
      className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 lg:gap-x-5"
    >
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="space-y-2.5">
          <SkeletonBlock className="aspect-[2/3] w-full rounded-md" />
          <SkeletonBlock className="h-4 w-4/5" />
          <SkeletonBlock className="h-3 w-3/5 bg-surface-soft" />
        </div>
      ))}
    </div>
  );
}

export function SpotlightSkeleton() {
  return (
    <div
      aria-busy="true"
      className="mb-4 grid items-center gap-4 rounded-lg bg-surface-soft px-4 py-4 sm:mb-5 sm:gap-5 sm:px-5 sm:py-5 lg:grid-cols-[1.35fr_auto] lg:gap-8 lg:px-7 lg:py-5"
    >
      <div className="space-y-3">
        <SkeletonBlock className="h-8 w-4/5 max-w-xl" />
        <SkeletonBlock className="h-4 w-3/4 max-w-lg" />
        <div className="flex flex-wrap gap-2.5 pt-1">
          <SkeletonBlock className="h-10 w-36 rounded-full" />
          <SkeletonBlock className="h-10 w-44 rounded-full" />
        </div>
      </div>
      <div className="hidden items-center gap-2.5 sm:flex">
        <SkeletonBlock className="aspect-[2/3] w-16 rounded-sm lg:w-20" />
        <SkeletonBlock className="aspect-[2/3] w-20 rounded-sm lg:w-24" />
        <SkeletonBlock className="aspect-[2/3] w-16 rounded-sm lg:w-20" />
      </div>
    </div>
  );
}

export function BookDetailSkeleton() {
  return (
    <div aria-busy="true" className="mx-auto max-w-[1320px] space-y-5">
      <div className="flex items-center gap-2">
        <SkeletonBlock className="h-4 w-16" />
        <SkeletonBlock className="h-4 w-24" />
        <SkeletonBlock className="h-4 w-40" />
      </div>

      <div className="grid gap-4 rounded-lg bg-surface-soft p-4 sm:gap-6 sm:p-5 md:grid-cols-[240px_1fr] md:p-6 lg:grid-cols-[260px_1fr] lg:gap-8">
        <div className="mx-auto w-full max-w-[240px] space-y-3 md:max-w-none">
          <SkeletonBlock className="mx-auto aspect-[2/3] w-36 rounded-md sm:w-44 md:w-full" />
          <div className="hidden grid-cols-4 gap-2 md:grid">
            {Array.from({ length: 4 }).map((_, index) => (
              <SkeletonBlock key={index} className="aspect-[2/3] rounded-sm" />
            ))}
          </div>
        </div>

        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap gap-1.5">
            <SkeletonBlock className="h-6 w-36 rounded-full" />
            <SkeletonBlock className="h-6 w-16 rounded-full" />
            <SkeletonBlock className="h-6 w-16 rounded-full" />
          </div>

          <div className="space-y-2">
            <SkeletonBlock className="h-9 w-3/4 max-w-lg" />
            <SkeletonBlock className="h-5 w-44" />
          </div>

          <div className="flex flex-wrap gap-2.5">
            <SkeletonBlock className="h-11 w-full rounded-full sm:w-40 md:h-10" />
            <SkeletonBlock className="h-11 w-36 rounded-full md:h-10" />
            <SkeletonBlock className="h-11 w-32 rounded-full md:h-10" />
          </div>

          <div className="grid grid-cols-2 gap-4 border-y border-hairline-soft py-3 sm:flex sm:gap-6">
            <SkeletonBlock className="h-5 w-24" />
            <SkeletonBlock className="h-5 w-24" />
            <SkeletonBlock className="h-5 w-28" />
          </div>

          <div className="space-y-2 pt-1">
            <SkeletonBlock className="h-4 w-full" />
            <SkeletonBlock className="h-4 w-11/12" />
            <SkeletonBlock className="h-4 w-4/5" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function CategoriesSkeleton() {
  return (
    <div aria-busy="true" className="space-y-8">
      <div className="space-y-4 border-b border-hairline-soft pb-7">
        <SkeletonBlock className="h-4 w-36" />
        <SkeletonBlock className="h-9 w-72 max-w-full" />
        <SkeletonBlock className="h-5 w-full max-w-xl" />
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
        {Array.from({ length: 10 }).map((_, index) => (
          <div
            key={index}
            className="space-y-3 rounded-md border border-hairline-soft bg-canvas p-4"
          >
            <SkeletonBlock className="aspect-[16/10] w-full rounded-sm" />
            <SkeletonBlock className="h-6 w-2/3" />
            <SkeletonBlock className="h-4 w-full" />
            <div className="flex gap-1.5 pt-1">
              <SkeletonBlock className="h-7 w-20 rounded-full" />
              <SkeletonBlock className="h-7 w-24 rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CollectionSkeleton() {
  return (
    <div aria-busy="true" className="space-y-8">
      <div className="flex items-center justify-between gap-3">
        <SkeletonBlock className="h-4 w-48" />
        <SkeletonBlock className="h-9 w-36 rounded-full" />
      </div>

      <div className="space-y-3 border-b border-hairline-soft pb-5">
        <div className="flex items-baseline justify-between gap-2">
          <SkeletonBlock className="h-9 w-64 max-w-full" />
          <SkeletonBlock className="h-5 w-16" />
        </div>
        <SkeletonBlock className="h-5 w-full max-w-2xl" />
        <div className="flex gap-2 pt-1">
          <SkeletonBlock className="h-9 w-28 rounded-full" />
          <SkeletonBlock className="h-9 w-24 rounded-full" />
          <SkeletonBlock className="h-9 w-28 rounded-full" />
        </div>
      </div>

      <BookGridSkeleton count={10} />
    </div>
  );
}

export function ReadingPathSkeleton() {
  return (
    <div aria-busy="true" className="mx-auto max-w-5xl space-y-8">
      <SkeletonBlock className="h-4 w-48" />
      <div className="space-y-3 rounded-lg bg-surface-soft p-6 md:p-8">
        <SkeletonBlock className="h-9 w-3/4 max-w-lg" />
        <SkeletonBlock className="h-5 w-full max-w-2xl" />
        <SkeletonBlock className="h-4 w-44" />
      </div>
      <div className="space-y-4">
        {Array.from({ length: 3 }).map((_, index) => (
          <div
            key={index}
            className="flex flex-col gap-4 rounded-lg border border-hairline-soft bg-canvas p-4 sm:flex-row sm:p-5"
          >
            <SkeletonBlock className="aspect-[2/3] w-24 shrink-0 rounded-sm" />
            <div className="flex-1 space-y-2.5">
              <SkeletonBlock className="h-6 w-2/3" />
              <SkeletonBlock className="h-4 w-1/3" />
              <SkeletonBlock className="h-4 w-full" />
              <SkeletonBlock className="h-4 w-4/5" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function LibrarySkeleton() {
  return (
    <div aria-busy="true" className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div className="space-y-2">
          <SkeletonBlock className="h-8 w-44" />
          <SkeletonBlock className="h-4 w-80 max-w-full" />
        </div>
        <div className="flex gap-2">
          <SkeletonBlock className="h-10 w-32 rounded-full" />
          <SkeletonBlock className="h-10 w-32 rounded-full" />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <SkeletonBlock className="h-20 rounded-lg" />
        <SkeletonBlock className="h-20 rounded-lg" />
        <SkeletonBlock className="h-20 rounded-lg" />
      </div>

      <div className="flex gap-2 overflow-hidden">
        <SkeletonBlock className="h-10 w-24 rounded-full" />
        <SkeletonBlock className="h-10 w-28 rounded-full" />
        <SkeletonBlock className="h-10 w-28 rounded-full" />
        <SkeletonBlock className="h-10 w-24 rounded-full" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="flex gap-4 rounded-lg border border-hairline-soft bg-surface-soft p-4"
          >
            <SkeletonBlock className="aspect-[2/3] w-20 shrink-0 rounded-sm sm:w-24" />
            <div className="flex-1 space-y-2.5 py-1">
              <SkeletonBlock className="h-5 w-4/5" />
              <SkeletonBlock className="h-4 w-1/2" />
              <SkeletonBlock className="h-2 w-full rounded-full" />
              <div className="flex gap-2 pt-2">
                <SkeletonBlock className="h-9 w-24 rounded-md" />
                <SkeletonBlock className="h-9 w-32 rounded-full" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ShareListSkeleton() {
  return (
    <div aria-busy="true" className="space-y-8">
      <div className="space-y-3 border-b border-hairline-soft pb-6">
        <SkeletonBlock className="h-9 w-72 max-w-full" />
        <SkeletonBlock className="h-4 w-32" />
        <SkeletonBlock className="h-5 w-full max-w-xl" />
      </div>
      <BookGridSkeleton count={8} />
    </div>
  );
}

interface ReaderCanvasSkeletonProps {
  message?: string;
}

export function ReaderCanvasSkeleton({ message }: ReaderCanvasSkeletonProps) {
  return (
    <div
      aria-busy="true"
      className="flex h-full w-full flex-col items-center justify-center px-6 py-10"
    >
      <div className="w-full max-w-[38rem] space-y-4">
        <div className="h-7 w-2/5 animate-pulse rounded bg-[var(--reader-border,var(--color-surface-card))] opacity-60 motion-reduce:animate-none" />
        <div className="space-y-2.5 pt-2">
          <div className="h-4 w-full animate-pulse rounded bg-[var(--reader-border,var(--color-surface-card))] opacity-50 motion-reduce:animate-none" />
          <div className="h-4 w-[96%] animate-pulse rounded bg-[var(--reader-border,var(--color-surface-card))] opacity-50 motion-reduce:animate-none" />
          <div className="h-4 w-[92%] animate-pulse rounded bg-[var(--reader-border,var(--color-surface-card))] opacity-50 motion-reduce:animate-none" />
          <div className="h-4 w-[98%] animate-pulse rounded bg-[var(--reader-border,var(--color-surface-card))] opacity-50 motion-reduce:animate-none" />
          <div className="h-4 w-[88%] animate-pulse rounded bg-[var(--reader-border,var(--color-surface-card))] opacity-50 motion-reduce:animate-none" />
        </div>
        <div className="space-y-2.5 pt-3">
          <div className="h-4 w-[95%] animate-pulse rounded bg-[var(--reader-border,var(--color-surface-card))] opacity-45 motion-reduce:animate-none" />
          <div className="h-4 w-full animate-pulse rounded bg-[var(--reader-border,var(--color-surface-card))] opacity-45 motion-reduce:animate-none" />
          <div className="h-4 w-[90%] animate-pulse rounded bg-[var(--reader-border,var(--color-surface-card))] opacity-45 motion-reduce:animate-none" />
          <div className="h-4 w-[65%] animate-pulse rounded bg-[var(--reader-border,var(--color-surface-card))] opacity-45 motion-reduce:animate-none" />
        </div>
        {message && (
          <p className="pt-4 text-center text-body-sm text-[var(--reader-mute,var(--color-text-mute))]">
            {message}
          </p>
        )}
      </div>
    </div>
  );
}
