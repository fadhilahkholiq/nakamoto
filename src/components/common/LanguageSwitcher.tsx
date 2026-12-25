import { Link, useLocation } from 'react-router-dom';
import { getAlternatePaths } from '../../i18n/locale';
import { useTranslation } from '../../i18n/useTranslation';

export function LanguageSwitcher() {
  const { pathname, hash } = useLocation();
  const { locale, t } = useTranslation();
  const alternates = getAlternatePaths(pathname);

  return (
    <nav
      aria-label={t.nav.languageSwitcherLabel}
      className="inline-flex min-h-[40px] items-center rounded-full bg-surface-card p-0.5 md:h-10 md:min-h-0 md:p-1"
    >
      <Link
        to={`${alternates.id}${hash}`}
        hrefLang="id"
        lang="id"
        aria-label={t.nav.switchToId}
        aria-current={locale === 'id' ? 'page' : undefined}
        className={`inline-flex h-9 min-w-[36px] items-center justify-center rounded-full px-2.5 text-button-sm transition-colors duration-150 sm:px-3 md:h-8 md:min-w-[36px] ${
          locale === 'id'
            ? 'bg-ink text-on-dark'
            : 'bg-transparent text-mute hover:text-ink'
        }`}
      >
        ID
      </Link>
      <Link
        to={`${alternates.en}${hash}`}
        hrefLang="en"
        lang="en"
        aria-label={t.nav.switchToEn}
        aria-current={locale === 'en' ? 'page' : undefined}
        className={`inline-flex h-9 min-w-[36px] items-center justify-center rounded-full px-2.5 text-button-sm transition-colors duration-150 sm:px-3 md:h-8 md:min-w-[36px] ${
          locale === 'en'
            ? 'bg-ink text-on-dark'
            : 'bg-transparent text-mute hover:text-ink'
        }`}
      >
        EN
      </Link>
    </nav>
  );
}
