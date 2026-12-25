import { liveQuery } from 'dexie';
import { BookMarked, Compass, Home, Info } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { countShelfBooks } from '../../db/shelfRepo';
import { stripLocalePrefix } from '../../i18n/locale';
import { useTranslation } from '../../i18n/useTranslation';
import { BrandMark } from '../common/BrandMark';

export function LeftRail() {
  const { t, localizePath } = useTranslation();
  const { pathname } = useLocation();
  const baseRoute = stripLocalePrefix(pathname);
  const [shelfCount, setShelfCount] = useState(0);

  useEffect(() => {
    const subscription = liveQuery(() => countShelfBooks()).subscribe({
      next: (count) => setShelfCount(count),
      error: () => {
        // Ignore IndexedDB unavailability in restricted contexts.
      },
    });
    return () => subscription.unsubscribe();
  }, []);

  const isHomeActive = baseRoute === '/';
  const isCategoriesActive =
    baseRoute === '/categories' ||
    baseRoute.startsWith('/collection/') ||
    baseRoute.startsWith('/subject/');
  const isLibraryActive = baseRoute === '/library' || baseRoute === '/list';
  const isAboutActive = baseRoute === '/about';

  const navItems = [
    {
      to: localizePath('/'),
      label: t.nav.home,
      active: isHomeActive,
      icon: Home,
      badge: 0,
    },
    {
      to: localizePath('/categories'),
      label: t.nav.categories,
      active: isCategoriesActive,
      icon: Compass,
      badge: 0,
    },
    {
      to: localizePath('/library'),
      label: t.nav.library,
      active: isLibraryActive,
      icon: BookMarked,
      badge: shelfCount,
    },
    {
      to: localizePath('/about'),
      label: t.nav.about,
      active: isAboutActive,
      icon: Info,
      badge: 0,
    },
  ];

  return (
    <aside
      aria-label={t.brand.name}
      className="sticky top-0 z-40 hidden h-dvh w-[72px] shrink-0 flex-col items-center border-r border-hairline-soft bg-canvas pb-5 lg:flex"
    >
      <div className="flex h-16 w-full items-center justify-center">
        <Link
          to={localizePath('/')}
          aria-label={t.brand.name}
          title={t.brand.name}
          className="flex h-12 w-12 items-center justify-center rounded-full transition-colors duration-150 hover:bg-surface-card"
        >
          <BrandMark className="h-7 w-7" />
        </Link>
      </div>

      <nav className="mt-3 flex flex-col items-center gap-3">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              aria-label={
                item.badge > 0
                  ? `${item.label} (${item.badge} ${t.nav.shelfCountLabel})`
                  : item.label
              }
              aria-current={item.active ? 'page' : undefined}
              title={item.label}
              className={`group relative flex h-12 w-12 items-center justify-center rounded-xl transition-colors duration-150 ${
                item.active
                  ? 'bg-ink text-on-dark'
                  : 'text-ink-soft hover:bg-surface-card hover:text-ink'
              }`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              {item.badge > 0 && (
                <span
                  className={`tabular-nums absolute right-1.5 top-1.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-semibold leading-none ${
                    item.active
                      ? 'bg-primary text-on-primary'
                      : 'bg-ink text-on-dark'
                  }`}
                >
                  {item.badge > 99 ? '99+' : item.badge}
                </span>
              )}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-full z-50 ml-3 whitespace-nowrap rounded-md bg-ink px-2.5 py-1 text-caption-md font-medium text-on-dark opacity-0 shadow-sm transition-opacity duration-150 group-hover:opacity-100"
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
