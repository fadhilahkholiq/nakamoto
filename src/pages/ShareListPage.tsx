import { AlertTriangle, BookmarkPlus, Check, Loader2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ShareListSkeleton } from '../components/common/Skeleton';
import { BookCard } from '../components/hub/BookCard';
import { HubLayout } from '../components/layout/HubLayout';
import { DEFAULT_CACHE_TTL_MS, getCached, setCached } from '../db/cacheRepo';
import { getAllProgress, getAllShelfBooks, upsertShelfBook } from '../db/shelfRepo';
import { usePageMeta } from '../hooks/usePageMeta';
import { useTranslation } from '../i18n/useTranslation';
import { loadCuratedCatalog } from '../services/catalogService';
import {
  getArchiveDetailsUrl,
  verifyInternetArchiveBook,
} from '../services/internetArchiveApi';
import { decodeShareListFragment } from '../services/shareListCodec';
import type { CuratedBook, VerifiedAsset } from '../types/book';
import type { ReadingProgress, ShelfBook } from '../types/storage';

interface ResolvedListEntry {
  ocaid: string;
  workKey: string | null;
  title: string;
  authors: string[];
  year: number | null;
  coverId: number | null;
  epubFile: string | null;
  pdfFile: string | null;
  hasIiif: boolean;
  isPublic: boolean;
}

const POLITE_DELAY_MS = 350;

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = window.setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        window.clearTimeout(timer);
        reject(new DOMException('Aborted', 'AbortError'));
      },
      { once: true },
    );
  });
}

export function ShareListPage() {
  const { hash } = useLocation();
  const { t, localizePath } = useTranslation();

  const decoded = useMemo(() => decodeShareListFragment(hash), [hash]);

  usePageMeta({
    title: decoded ? `${decoded.t} — Nakamoto` : t.seo.shareListTitle,
    description: decoded?.n ?? t.seo.shareListDescription,
    indexable: false,
  });

  const [entries, setEntries] = useState<ResolvedListEntry[]>([]);
  const [initialResolved, setInitialResolved] = useState(false);
  const [isResolvingExtra, setIsResolvingExtra] = useState(false);
  const [progressMap, setProgressMap] = useState<Map<string, ReadingProgress>>(new Map());
  const [existingShelfOcaids, setExistingShelfOcaids] = useState<Set<string>>(new Set());
  const [isSavingAll, setIsSavingAll] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([getAllProgress(), getAllShelfBooks()])
      .then(([progressList, shelfBooks]) => {
        if (!active) {
          return;
        }
        setProgressMap(new Map(progressList.map((item) => [item.ocaid, item])));
        setExistingShelfOcaids(new Set(shelfBooks.map((item) => item.ocaid)));
      })
      .catch(() => {
        // Ignore storage lookup errors.
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!decoded) {
      setEntries([]);
      setInitialResolved(true);
      setIsResolvingExtra(false);
      return;
    }

    const controller = new AbortController();
    let active = true;
    setInitialResolved(false);
    setSaveFeedback(null);

    const resolveList = async () => {
      const [catalogResult, shelfResult] = await Promise.allSettled([
        loadCuratedCatalog(controller.signal),
        getAllShelfBooks(),
      ]);

      if (!active || controller.signal.aborted) {
        return;
      }

      const curatedMap = new Map<string, CuratedBook>();
      if (catalogResult.status === 'fulfilled') {
        for (const book of catalogResult.value.books) {
          curatedMap.set(book.ocaid, book);
        }
      }

      const shelfMap = new Map<string, ShelfBook>();
      if (shelfResult.status === 'fulfilled') {
        for (const book of shelfResult.value) {
          shelfMap.set(book.ocaid, book);
        }
      }

      const initialEntries: ResolvedListEntry[] = [];
      const missingOcaids: string[] = [];

      for (const ocaid of decoded.b) {
        const curated = curatedMap.get(ocaid);
        if (curated) {
          initialEntries.push({
            ocaid: curated.ocaid,
            workKey: curated.work_key,
            title: curated.title,
            authors: curated.authors,
            year: curated.first_publish_year,
            coverId: curated.cover_id,
            epubFile: curated.assets.epub_file,
            pdfFile: curated.assets.pdf_file,
            hasIiif: curated.assets.has_iiif,
            isPublic: true,
          });
          continue;
        }

        const cachedAsset = await getCached<VerifiedAsset>(`ia_meta:${ocaid}`).catch(() => null);
        if (cachedAsset) {
          initialEntries.push({
            ocaid: cachedAsset.ocaid,
            workKey: shelfMap.get(ocaid)?.workKey ?? null,
            title: cachedAsset.title,
            authors: cachedAsset.authors,
            year: cachedAsset.year,
            coverId: cachedAsset.coverId,
            epubFile: cachedAsset.epubFile,
            pdfFile: cachedAsset.pdfFile,
            hasIiif: cachedAsset.hasIiif,
            isPublic: cachedAsset.isPublic,
          });
          continue;
        }

        const shelf = shelfMap.get(ocaid);
        initialEntries.push({
          ocaid,
          workKey: shelf?.workKey ?? null,
          title: shelf?.title ?? ocaid,
          authors: shelf?.authors ?? [],
          year: shelf?.firstPublishYear ?? null,
          coverId: shelf?.coverId ?? null,
          epubFile: shelf?.assets.epub_file ?? null,
          pdfFile: shelf?.assets.pdf_file ?? null,
          hasIiif: shelf?.assets.has_iiif ?? true,
          isPublic: true,
        });
        missingOcaids.push(ocaid);
      }

      setEntries(initialEntries);
      setInitialResolved(true);

      if (missingOcaids.length === 0) {
        setIsResolvingExtra(false);
        return;
      }

      setIsResolvingExtra(true);
      for (let idx = 0; idx < missingOcaids.length; idx += 1) {
        if (!active || controller.signal.aborted) {
          return;
        }
        const ocaid = missingOcaids[idx] as string;
        try {
          if (idx > 0) {
            await sleep(POLITE_DELAY_MS, controller.signal);
          }
          const asset = await verifyInternetArchiveBook(ocaid, controller.signal);
          if (!active || controller.signal.aborted) {
            return;
          }
          setCached(`ia_meta:${ocaid}`, asset, DEFAULT_CACHE_TTL_MS).catch(() => {
            // Ignore cache persistence errors.
          });

          setEntries((prev) =>
            prev.map((item) =>
              item.ocaid === ocaid
                ? {
                    ocaid: asset.ocaid,
                    workKey: item.workKey,
                    title: asset.title,
                    authors: asset.authors,
                    year: asset.year,
                    coverId: item.coverId ?? asset.coverId,
                    epubFile: asset.epubFile,
                    pdfFile: asset.pdfFile,
                    hasIiif: asset.hasIiif,
                    isPublic: asset.isPublic,
                  }
                : item,
            ),
          );
        } catch (err: unknown) {
          if (err instanceof DOMException && err.name === 'AbortError') {
            return;
          }
        }
      }

      if (active) {
        setIsResolvingExtra(false);
      }
    };

    void resolveList();

    return () => {
      active = false;
      controller.abort();
    };
  }, [decoded]);

  const handleSaveAllWant = async () => {
    if (!decoded || isSavingAll) {
      return;
    }
    setIsSavingAll(true);
    setSaveFeedback(null);

    let addedCount = 0;
    const nextExisting = new Set(existingShelfOcaids);

    try {
      for (const entry of entries) {
        if (!entry.isPublic || nextExisting.has(entry.ocaid)) {
          continue;
        }
        await upsertShelfBook({
          ocaid: entry.ocaid,
          workKey: entry.workKey,
          title: entry.title,
          authors: entry.authors,
          coverId: entry.coverId,
          firstPublishYear: entry.year,
          status: 'want',
          assets: {
            epub_file: entry.epubFile,
            pdf_file: entry.pdfFile,
            has_iiif: entry.hasIiif,
          },
        });
        nextExisting.add(entry.ocaid);
        addedCount += 1;
      }
      setExistingShelfOcaids(nextExisting);
      setSaveFeedback(
        addedCount === 1
          ? t.shareList.savedSingleFeedback
          : addedCount > 1
            ? `${addedCount} ${t.shareList.savedAllFeedback}`
            : t.shareList.alreadyAllSaved,
      );
    } finally {
      setIsSavingAll(false);
    }
  };

  if (!decoded) {
    return (
      <HubLayout>
        <section className="mx-auto max-w-xl rounded-lg border border-hairline-soft bg-surface-soft p-8 text-center">
          <AlertTriangle className="mx-auto h-9 w-9 text-error" aria-hidden="true" />
          <h1 className="mt-4 font-serif text-heading-xl font-semibold text-ink">
            {t.shareList.invalidTitle}
          </h1>
          <p className="mt-2 text-body-sm text-mute">{t.shareList.invalidBody}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              to={localizePath('/')}
              className="inline-flex min-h-[44px] items-center rounded-full bg-primary px-6 text-button-md text-on-primary transition-colors hover:bg-primary-pressed"
            >
              {t.common.goHome}
            </Link>
            <Link
              to={localizePath('/library')}
              className="inline-flex min-h-[44px] items-center rounded-full border border-border-control bg-canvas px-5 text-button-md text-ink transition-colors hover:bg-surface-card"
            >
              {t.shareList.buildYourOwn}
            </Link>
          </div>
        </section>
      </HubLayout>
    );
  }

  const publicEntriesCount = entries.filter((item) => item.isPublic).length;

  return (
    <HubLayout>
      {!initialResolved ? (
        <ShareListSkeleton />
      ) : (
        <section className="space-y-8">
        <div className="space-y-4 border-b border-hairline-soft pb-6">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div className="max-w-2xl space-y-2">
              <h1 className="font-serif text-display-lg font-semibold text-ink">
                {decoded.t}
              </h1>
              <p className="tabular-nums text-body-sm text-mute">
                {decoded.b.length} {t.shareList.booksInListLabel}
              </p>
              {decoded.n && (
                <p className="pt-1 text-body-md leading-relaxed text-body">
                  {decoded.n}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={isSavingAll || publicEntriesCount === 0}
                onClick={() => void handleSaveAllWant()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-5 text-button-md text-on-primary transition-colors hover:bg-primary-pressed disabled:opacity-60"
              >
                {isSavingAll ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{t.shareList.saveAllWant}</span>
              </button>

              <Link
                to={localizePath('/library')}
                className="inline-flex min-h-[44px] items-center rounded-md border border-border-control bg-canvas px-4 text-button-md text-ink transition-colors hover:bg-surface-card"
              >
                {t.nav.library}
              </Link>
            </div>
          </div>

          {saveFeedback && (
            <div
              role="status"
              className="inline-flex items-center gap-2 rounded-md border border-success-pale bg-success-pale/60 px-4 py-2.5 text-body-sm text-success-deep"
            >
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{saveFeedback}</span>
            </div>
          )}

          {isResolvingExtra && (
            <p className="inline-flex items-center gap-2 text-body-sm text-mute">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>{t.shareList.resolvingExtra}</span>
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 md:gap-5">
          {entries.map((book) => {
            if (!book.isPublic) {
              return (
                <div
                  key={book.ocaid}
                  className="flex flex-col justify-between rounded-md border border-hairline-soft bg-surface-soft p-4"
                >
                  <div className="space-y-1.5">
                    <h2 className="line-clamp-2 text-body-sm-strong text-ink">{book.title}</h2>
                    <p className="text-caption-md text-mute">
                      {t.shareList.unavailableBookNotice}
                    </p>
                  </div>
                  <a
                    href={getArchiveDetailsUrl(book.ocaid)}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="mt-4 inline-flex min-h-[44px] items-center text-caption-md font-semibold text-primary hover:underline"
                  >
                    {t.book.openOnArchive}
                  </a>
                </div>
              );
            }

            const formatLabel = book.epubFile
              ? t.book.formatEpub
              : book.hasIiif
                ? t.book.formatScan
                : undefined;

            return (
              <BookCard
                key={book.ocaid}
                ocaid={book.ocaid}
                title={book.title}
                authors={book.authors}
                coverId={book.coverId}
                formatLabel={formatLabel}
                progressPercentage={progressMap.get(book.ocaid)?.percentage}
              />
            );
          })}
        </div>
        </section>
      )}
    </HubLayout>
  );
}
