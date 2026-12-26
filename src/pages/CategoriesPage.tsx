import { ArrowRight } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Breadcrumbs,
  buildBreadcrumbListJsonLd,
} from '../components/common/Breadcrumbs';
import { CategoriesSkeleton } from '../components/common/Skeleton';
import { BookCover } from '../components/hub/BookCover';
import { HubLayout } from '../components/layout/HubLayout';
import { TAXONOMY_CATEGORIES } from '../constants/taxonomy';
import { getSiteUrl, usePageMeta } from '../hooks/usePageMeta';
import { useTranslation } from '../i18n/useTranslation';
import {
  getCachedCuratedCatalog,
  loadCuratedCatalog,
} from '../services/catalogService';
import { getOpenLibraryCoverUrl } from '../services/openLibraryApi';
import type { CuratedBook, CuratedCatalog, CuratedCollection } from '../types/book';

export function CategoriesPage() {
  const { locale, t, localizePath } = useTranslation();
  const [catalog, setCatalog] = useState<CuratedCatalog | null>(() =>
    getCachedCuratedCatalog(),
  );
  const [loaded, setLoaded] = useState(() => getCachedCuratedCatalog() !== null);

  useEffect(() => {
    const controller = new AbortController();
    loadCuratedCatalog(controller.signal)
      .then((data) => {
        setCatalog(data);
        setLoaded(true);
      })
      .catch(() => {
        setLoaded(true);
      });
    return () => controller.abort();
  }, []);

  const collections: CuratedCollection[] = useMemo(() => {
    if (catalog?.collections && catalog.collections.length > 0) {
      return catalog.collections;
    }
    return TAXONOMY_CATEGORIES;
  }, [catalog]);

  const booksByCollection = useMemo(() => {
    const grouped = new Map<string, CuratedBook[]>();
    for (const col of collections) {
      grouped.set(col.id, []);
    }
    for (const book of catalog?.books ?? []) {
      for (const colId of book.collection_ids) {
        const list = grouped.get(colId);
        if (list) {
          list.push(book);
        }
      }
    }
    return grouped;
  }, [collections, catalog]);

  const siteUrl = getSiteUrl();
  const canonicalUrl =
    locale === 'en' ? `${siteUrl}/en/categories` : `${siteUrl}/categories`;
  const homeUrl = locale === 'en' ? `${siteUrl}/en` : `${siteUrl}/`;

  const jsonLd = useMemo(
    () => [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: t.categories.title,
        description: t.seo.categoriesDescription,
        url: canonicalUrl,
        inLanguage: locale,
        hasPart: collections.map((col) => ({
          '@type': 'Collection',
          name: col.title[locale],
          url:
            locale === 'en'
              ? `${siteUrl}/en/collection/${encodeURIComponent(col.id)}`
              : `${siteUrl}/collection/${encodeURIComponent(col.id)}`,
        })),
      },
      buildBreadcrumbListJsonLd([
        { label: t.nav.home, url: homeUrl },
        { label: t.nav.categories, url: canonicalUrl },
      ]),
    ],
    [
      t.categories.title,
      t.seo.categoriesDescription,
      t.nav.home,
      t.nav.categories,
      canonicalUrl,
      homeUrl,
      locale,
      collections,
      siteUrl,
    ],
  );

  const firstBook = catalog?.books[0];
  const ogImage = firstBook?.cover_id
    ? getOpenLibraryCoverUrl(firstBook.cover_id, 'L')
    : null;

  usePageMeta({
    title: t.seo.categoriesTitle,
    description: t.seo.categoriesDescription,
    indexable: true,
    ogType: 'website',
    ogImage,
    jsonLd,
  });

  return (
    <HubLayout>
      {!loaded ? (
        <CategoriesSkeleton />
      ) : (
        <div className="space-y-8">
        <div className="space-y-4 border-b border-hairline-soft pb-7">
          <Breadcrumbs
            items={[
              { label: t.nav.home, to: localizePath('/') },
              { label: t.nav.categories },
            ]}
          />
          <header className="space-y-2.5">
            <h1 className="max-w-2xl font-serif text-display-lg-mobile font-bold text-ink md:text-display-lg">
              {t.categories.title}
            </h1>
            <p className="max-w-2xl text-body-md leading-relaxed text-body">
              {t.categories.subtitle}
            </p>
          </header>
        </div>

        <section
          aria-label={t.categories.title}
          className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5"
        >
          {collections.map((category, idx) => {
            const colBooks = booksByCollection.get(category.id) ?? [];
            const fallbackPool = catalog?.books ?? [];
            const collageBooks = [
              colBooks[0] ?? fallbackPool[idx % Math.max(1, fallbackPool.length)],
              colBooks[1],
              colBooks[2],
            ];
            const leadBook = collageBooks[0];
            const topRightBook = collageBooks[1];
            const bottomRightBook = collageBooks[2];

            return (
              <article
                key={category.id}
                className="group flex min-w-0 flex-col justify-between gap-3 rounded-md border border-hairline-soft bg-canvas p-3.5 transition-shadow duration-200 hover:border-hairline hover:shadow-[var(--shadow-pin-hover)] sm:gap-4 sm:p-4"
              >
                <div className="min-w-0 space-y-3 sm:space-y-4">
                  {/* Pinterest-style 3-slot Board Collage */}
                  <Link
                    to={localizePath(`/collection/${category.id}`)}
                    aria-label={category.title[locale]}
                    className="grid h-32 grid-cols-[1.45fr_1fr] gap-1 overflow-hidden rounded-sm bg-canvas ring-1 ring-black/[0.06] sm:h-40 md:h-44"
                  >
                    <div className="min-h-0 h-full w-full overflow-hidden bg-surface-card">
                      {leadBook ? (
                        <BookCover
                          ocaid={leadBook.ocaid}
                          title={leadBook.title}
                          authors={leadBook.authors}
                          coverId={leadBook.cover_id}
                          size="M"
                          eager={idx < 6}
                          className="transition-transform duration-200 ease-out group-hover:scale-[1.03]"
                        />
                      ) : (
                        <div className="flex h-full items-end bg-surface-card p-3">
                          <span className="font-serif text-body-sm font-semibold text-ink">
                            {category.title[locale]}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="grid h-full min-h-0 grid-rows-[minmax(0,1fr)_minmax(0,1fr)] gap-1">
                      <div className="relative min-h-0 overflow-hidden bg-surface-card">
                        {topRightBook ? (
                          <BookCover
                            ocaid={topRightBook.ocaid}
                            title={topRightBook.title}
                            authors={topRightBook.authors}
                            coverId={topRightBook.cover_id}
                            size="M"
                            compact
                            eager={idx < 6}
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center bg-surface-soft px-2 text-center">
                            <span className="line-clamp-2 font-serif text-caption-md text-mute">
                              {category.subtopics[0]?.label[locale]}
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="relative min-h-0 overflow-hidden bg-surface-card">
                        {bottomRightBook ? (
                          <BookCover
                            ocaid={bottomRightBook.ocaid}
                            title={bottomRightBook.title}
                            authors={bottomRightBook.authors}
                            coverId={bottomRightBook.cover_id}
                            size="M"
                            compact
                            eager={idx < 6}
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center bg-surface-card px-2 text-center">
                            <span className="line-clamp-2 font-serif text-caption-md text-mute">
                              {category.subtopics[1]?.label[locale]}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </Link>

                  <div className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <h2 className="font-serif text-heading-lg font-semibold text-ink">
                        <Link
                          to={localizePath(`/collection/${category.id}`)}
                          className="transition-colors hover:text-primary"
                        >
                          {category.title[locale]}
                        </Link>
                      </h2>
                      <span className="tabular-nums shrink-0 text-caption-md text-mute">
                        {colBooks.length} {t.categories.curatedCountLabel}
                      </span>
                    </div>

                    <p className="line-clamp-2 text-body-sm text-body">
                      {category.description[locale]}
                    </p>
                  </div>

                  <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pt-0.5 sm:flex-wrap">
                    {category.subtopics.map((sub) => (
                      <Link
                        key={sub.slug}
                        to={localizePath(`/subject/${sub.slug}`)}
                        className="inline-flex min-h-[36px] shrink-0 items-center rounded-full bg-surface-card px-3 text-caption-md font-medium text-ink transition-colors hover:bg-secondary-bg md:min-h-[30px]"
                      >
                        {sub.label[locale]}
                      </Link>
                    ))}
                  </div>
                </div>

                <Link
                  to={localizePath(`/collection/${category.id}`)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 text-button-sm text-ink-soft transition-colors hover:text-primary md:min-h-[32px]"
                >
                  <span>{t.categories.openCollection}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </article>
            );
          })}
        </section>
        </div>
      )}
    </HubLayout>
  );
}
