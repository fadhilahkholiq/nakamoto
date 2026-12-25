import { liveQuery } from 'dexie';
import { BookMarked, Compass, Search, X } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { countShelfBooks } from '../../db/shelfRepo';
import { stripLocalePrefix } from '../../i18n/locale';
import { useTranslation } from '../../i18n/useTranslation';
import { BrandMark } from '../common/BrandMark';
import { LanguageSwitcher } from '../common/LanguageSwitcher';

interface PrimaryNavProps {
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
}

export function PrimaryNav({ searchQuery = '', onSearchChange }: PrimaryNavProps) {
  const { t, localizePath } = useTranslation();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const baseRoute = stripLocalePrefix(pathname);
  const [localQuery, setLocalQuery] = useState(searchQuery);
  const [shelfCount, setShelfCount] = useState<number>(0);

  useEffect(() => {
    setLocalQuery(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    const subscription = liveQuery(() => countShelfBooks()).subscribe({
      next: (count) => setShelfCount(count),
      error: () => {
        // IndexedDB may be unavailable in restricted contexts; keep count at 0.
      },
    });
    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const handleInputChange = (value: string) => {
    setLocalQuery(value);
    onSearchChange?.(value);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!onSearchChange && localQuery.trim().length > 0) {
      navigate(localizePath('/'), { state: { initialSearch: localQuery.trim() } });
    }
  };

  const isCategoriesActive =
    baseRoute === '/categories' ||
    baseRoute.startsWith('/collection/') ||
    baseRoute.startsWith('/subject/');

  return (
    <header className="sticky top-0 z-30 border-b border-hairline-soft bg-canvas">
      <div className="mx-auto flex h-14 max-w-hub items-center justify-between gap-1.5 px-3 sm:h-16 sm:gap-2.5 sm:px-5 lg:px-6 md:gap-4">
        <div className="flex shrink-0 items-center gap-1 md:gap-2 lg:hidden">
          <Link
            to={localizePath('/')}
            className="flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full pr-0.5 text-heading-md font-bold tracking-tight text-ink transition-colors duration-150 hover:text-primary sm:min-h-[44px] sm:gap-2 sm:pr-2"
          >
            <BrandMark className="h-7 w-7" />
            {/* Optical wordmark centering (~0.04em balances cap S and lowercase x-height in Newsreader). */}
            <span className="translate-y-[0.04em] font-serif text-[19px] leading-none sm:text-[21px]">{t.brand.name}</span>
          </Link>

          <nav aria-label={t.nav.home} className="hidden items-center gap-1 md:flex lg:hidden">
            <Link
              to={localizePath('/')}
              aria-current={baseRoute === '/' ? 'page' : undefined}
              className={`inline-flex h-10 items-center rounded-full px-3.5 text-button-md transition-colors duration-150 ${
                baseRoute === '/' ? 'bg-ink text-on-dark' : 'text-body hover:bg-surface-card hover:text-ink'
              }`}
            >
              {t.nav.home}
            </Link>
            <Link
              to={localizePath('/categories')}
              aria-current={isCategoriesActive ? 'page' : undefined}
              className={`inline-flex h-10 items-center rounded-full px-3.5 text-button-md transition-colors duration-150 ${
                isCategoriesActive
                  ? 'bg-ink text-on-dark'
                  : 'text-body hover:bg-surface-card hover:text-ink'
              }`}
            >
              {t.nav.categories}
            </Link>
          </nav>
        </div>

        <form onSubmit={handleSubmit} className="hidden flex-1 sm:block">
          <label className="relative flex h-11 cursor-text items-center rounded-full bg-surface-card px-4 transition-colors duration-150 hover:bg-hairline-soft focus-within:bg-canvas focus-within:ring-2 focus-within:ring-focus-outer">
            <Search className="h-4 w-4 shrink-0 text-mute" aria-hidden="true" />
            <input
              type="search"
              value={localQuery}
              onChange={(event) => handleInputChange(event.target.value)}
              placeholder={t.nav.searchPlaceholder}
              aria-label={t.nav.searchLabel}
              className="w-full bg-transparent px-3 text-body-sm text-ink placeholder:text-ash focus:outline-none"
            />
            {localQuery.length > 0 && (
              <button
                type="button"
                onClick={() => handleInputChange('')}
                aria-label={t.nav.searchClear}
                className="flex h-8 w-8 items-center justify-center rounded-full text-mute transition-colors duration-150 hover:bg-stone/40 hover:text-ink"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </label>
        </form>

        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5 md:gap-2">
          <Link
            to={localizePath('/categories')}
            aria-label={t.nav.categories}
            aria-current={isCategoriesActive ? 'page' : undefined}
            className={`inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors duration-150 md:hidden ${
              isCategoriesActive
                ? 'bg-ink text-on-dark'
                : 'text-ink-soft hover:bg-surface-card hover:text-ink'
            }`}
          >
            <Compass className="h-5 w-5" aria-hidden="true" />
          </Link>

          <Link
            to={localizePath('/categories')}
            aria-current={isCategoriesActive ? 'page' : undefined}
            className={`hidden h-10 items-center rounded-full px-3 text-button-md transition-colors duration-150 md:inline-flex lg:hidden ${
              isCategoriesActive
                ? 'bg-ink text-on-dark'
                : 'text-body hover:bg-surface-card hover:text-ink'
            }`}
          >
            {t.nav.categories}
          </Link>

          <Link
            to={localizePath('/about')}
            aria-current={baseRoute === '/about' ? 'page' : undefined}
            className={`hidden h-10 items-center rounded-full px-3 text-button-md transition-colors duration-150 md:inline-flex lg:hidden ${
              baseRoute === '/about'
                ? 'bg-ink text-on-dark'
                : 'text-body hover:bg-surface-card hover:text-ink'
            }`}
          >
            {t.nav.about}
          </Link>

          <LanguageSwitcher />

          <Link
            to={localizePath('/library')}
            aria-current={baseRoute === '/library' ? 'page' : undefined}
            aria-label={`${t.nav.library} (${shelfCount} ${t.nav.shelfCountLabel})`}
            className={`inline-flex h-10 items-center gap-1.5 rounded-full px-2.5 text-button-md transition-colors duration-150 sm:gap-2 sm:px-3.5 md:h-10 ${
              baseRoute === '/library'
                ? 'bg-ink text-on-dark'
                : 'bg-surface-card text-ink hover:bg-hairline-soft'
            }`}
          >
            <BookMarked className="h-4 w-4" aria-hidden="true" />
            <span className="hidden md:inline">{t.nav.library}</span>
            <span
              className={`tabular-nums inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-caption-md font-semibold ${
                baseRoute === '/library'
                  ? 'bg-canvas text-ink'
                  : 'bg-ink text-on-dark'
              }`}
            >
              {shelfCount}
            </span>
          </Link>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="px-3 pb-2.5 pt-0.5 sm:hidden">
        <label className="relative flex h-10 cursor-text items-center rounded-full bg-surface-card px-3.5 transition-colors duration-150 focus-within:bg-canvas focus-within:ring-2 focus-within:ring-focus-outer">
          <Search className="h-4 w-4 shrink-0 text-mute" aria-hidden="true" />
          <input
            type="search"
            value={localQuery}
            onChange={(event) => handleInputChange(event.target.value)}
            placeholder={t.nav.searchPlaceholder}
            aria-label={t.nav.searchLabel}
            className="w-full bg-transparent px-2.5 text-body-sm text-ink placeholder:text-ash focus:outline-none"
          />
          {localQuery.length > 0 && (
            <button
              type="button"
              onClick={() => handleInputChange('')}
              aria-label={t.nav.searchClear}
              className="flex h-8 w-8 items-center justify-center rounded-full text-mute"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </label>
      </form>
    </header>
  );
}
