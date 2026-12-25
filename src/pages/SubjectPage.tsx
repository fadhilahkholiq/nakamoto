import { Loader2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BackLink } from '../components/common/BackLink';
import { BookCard } from '../components/hub/BookCard';
import { HubLayout } from '../components/layout/HubLayout';
import { resolveSubjectQueryAndLabel } from '../constants/taxonomy';
import { getAllProgress } from '../db/shelfRepo';
import { usePageMeta } from '../hooks/usePageMeta';
import { useSavedOcaids } from '../hooks/useSavedOcaids';
import { useSubjectBrowse } from '../hooks/useSubjectBrowse';
import { useTranslation } from '../i18n/useTranslation';
import {
  loadCuratedCatalog,
  matchCuratedBooksBySubject,
} from '../services/catalogService';
import type { CuratedBook } from '../types/book';

export function SubjectPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { locale, t, localizePath } = useTranslation();

  const resolved = useMemo(
    () => resolveSubjectQueryAndLabel(slug, locale),
    [slug, locale],
  );

  // Enforce noindex, nofollow + zero hreflang to avoid infinite crawl traps across dynamic subjects.
  usePageMeta({
    title: `${resolved.label} | ${t.seo.subjectTitleSuffix}`,
    description: `${t.seo.subjectDescriptionPrefix} ${resolved.label}.`,
    indexable: false,
  });

  const [curatedMatches, setCuratedMatches] = useState<CuratedBook[]>([]);
  const [progressMap, setProgressMap] = useState<Record<string, number>>({});
  const { savedOcaids, toggleSaveBook } = useSavedOcaids();

  useEffect(() => {
    const controller = new AbortController();
    loadCuratedCatalog(controller.signal)
      .then((catalog) => {
        setCuratedMatches(matchCuratedBooksBySubject(catalog.books, resolved.query));
      })
      .catch(() => {
        setCuratedMatches([]);
      });
    return () => controller.abort();
  }, [resolved.query]);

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
        // Ignore IndexedDB errors.
      });
    return () => {
      active = false;
    };
  }, []);

  const curatedOcaids = useMemo(
    () => curatedMatches.map((book) => book.ocaid),
    [curatedMatches],
  );

  const liveBrowse = useSubjectBrowse({
    subjectQuery: resolved.query,
    excludedOcaids: curatedOcaids,
    autoLoad: true,
  });

  return (
    <HubLayout>
      <div className="mb-5 flex flex-wrap items-center gap-2.5">
        <BackLink to={localizePath('/categories')} label={t.subject.allCategoriesLink} />

        {resolved.parentCategory && (
          <Link
            to={localizePath(`/collection/${resolved.parentCategory.id}`)}
            className="inline-flex min-h-[44px] items-center rounded-full bg-surface-card px-4 text-button-sm font-medium text-ink transition-colors hover:bg-secondary-bg md:min-h-[36px]"
          >
            {t.subject.parentCategoryLabel}: {resolved.parentCategory.title[locale]}
          </Link>
        )}
      </div>

      <div className="space-y-10">
        <header className="space-y-2 border-b border-hairline-soft pb-6">
          <h1 className="font-serif text-display-lg-mobile font-bold text-ink md:text-display-lg">
            {resolved.label}
          </h1>
          <p className="text-body-sm text-mute">
            {t.seo.subjectDescriptionPrefix} <span className="font-medium text-ink">{resolved.label}</span>
          </p>
        </header>

        {curatedMatches.length > 0 && (
          <section aria-labelledby="subject-curated-heading" className="space-y-5">
            <h2
              id="subject-curated-heading"
              className="text-heading-lg font-semibold text-ink"
            >
              {t.subject.curatedMatchesHeading}
            </h2>
            <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 lg:gap-x-5">
              {curatedMatches.map((book, idx) => (
                <BookCard
                  key={book.ocaid}
                  ocaid={book.ocaid}
                  title={book.title}
                  authors={book.authors}
                  coverId={book.cover_id}
                  formatLabel={
                    book.assets.epub_file ? t.book.formatEpub : t.book.formatScan
                  }
                  progressPercentage={progressMap[book.ocaid]}
                  isSaved={savedOcaids.has(book.ocaid)}
                  eager={idx < 5}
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
              ))}
            </div>
          </section>
        )}

        <section aria-labelledby="subject-live-heading" className="space-y-6">
          <h2 id="subject-live-heading" className="text-heading-lg font-semibold text-ink">
            {t.subject.liveResultsHeading}
          </h2>

          {liveBrowse.isLoading ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 lg:gap-x-5">
              {Array.from({ length: 14 }).map((_, index) => (
                <div key={index} className="space-y-2.5">
                  <div className="aspect-[2/3] rounded-md bg-surface-card" />
                  <div className="h-4 w-3/4 rounded-sm bg-surface-card" />
                  <div className="h-3 w-1/2 rounded-sm bg-surface-soft" />
                </div>
              ))}
            </div>
          ) : liveBrowse.error && liveBrowse.entries.length === 0 ? (
            <div className="rounded-md bg-surface-soft p-8 text-center">
              <p className="text-body-sm text-error">{t.subject.liveError}</p>
              <button
                type="button"
                onClick={liveBrowse.retry}
                className="mt-4 inline-flex min-h-[44px] items-center rounded-full bg-secondary-bg px-4 text-button-md text-on-secondary hover:bg-secondary-pressed"
              >
                {t.common.retry}
              </button>
            </div>
          ) : liveBrowse.entries.length === 0 ? (
            <div className="rounded-md bg-surface-soft p-8 text-center text-body-sm text-mute">
              {t.subject.liveEmpty}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 lg:gap-x-5">
                {liveBrowse.entries.map(({ ocaid, result }) => (
                  <BookCard
                    key={ocaid}
                    ocaid={ocaid}
                    title={result.title}
                    authors={result.author_name ?? []}
                    coverId={result.cover_i ?? null}
                    formatLabel={t.common.publicBadge}
                    progressPercentage={progressMap[ocaid]}
                    isSaved={savedOcaids.has(ocaid)}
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
                ))}
              </div>

              {liveBrowse.error && (
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <p className="text-body-sm text-error">{t.subject.liveError}</p>
                  <button
                    type="button"
                    onClick={liveBrowse.retry}
                    className="inline-flex min-h-[44px] items-center rounded-full bg-secondary-bg px-4 text-button-sm text-on-secondary hover:bg-secondary-pressed"
                  >
                    {t.common.retry}
                  </button>
                </div>
              )}

              {liveBrowse.hasMore && !liveBrowse.error && (
                <div className="flex justify-center pt-4">
                  <button
                    type="button"
                    disabled={liveBrowse.isLoadingMore}
                    onClick={liveBrowse.loadMore}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-hairline bg-canvas px-6 text-button-md text-ink transition-colors hover:border-border-control hover:bg-surface-card disabled:opacity-60"
                  >
                    {liveBrowse.isLoadingMore && (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    )}
                    <span>
                      {liveBrowse.isLoadingMore
                        ? t.subject.loadingMore
                        : t.subject.loadMoreButton}
                    </span>
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </HubLayout>
  );
}
