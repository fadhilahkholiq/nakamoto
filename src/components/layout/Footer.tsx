import { ArrowUpRight, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from '../../i18n/useTranslation';
import { BrandMark } from '../common/BrandMark';

const GITHUB_REPO_URL = 'https://github.com/fadhilahkholiq/nakamoto';

function GithubIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4 shrink-0 fill-current"
      aria-hidden="true"
    >
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.57.1.78-.25.78-.55v-2.16c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.18-3.08-.12-.29-.51-1.46.11-3.05 0 0 .97-.31 3.16 1.18a10.9 10.9 0 0 1 5.76 0c2.19-1.49 3.16-1.18 3.16-1.18.62 1.59.23 2.76.11 3.05.74.8 1.18 1.83 1.18 3.08 0 4.41-2.69 5.39-5.25 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.66.79.55A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  );
}

export function Footer() {
  const { t, localizePath } = useTranslation();

  return (
    <footer className="border-t border-hairline-soft bg-surface-soft px-4 py-10 text-body-sm text-mute md:px-6 md:py-12">
      <div className="mx-auto max-w-hub space-y-8">
        <div className="grid gap-8 md:grid-cols-[1.45fr_1fr_1fr] md:gap-10">
          {/* Brand & Open-Archive Attribution */}
          <div className="space-y-3">
            <Link
              to={localizePath('/')}
              className="inline-flex min-h-[44px] items-center gap-2.5 rounded-full pr-2 text-heading-md font-bold tracking-tight text-ink transition-colors hover:text-primary md:min-h-[36px]"
            >
              <BrandMark className="h-7 w-7" />
              {/* Optical wordmark centering (~0.04em balances cap S and lowercase x-height in Newsreader). */}
              <span className="translate-y-[0.04em] font-serif text-[21px] leading-none">{t.brand.name}</span>
            </Link>

            <p className="max-w-md text-body-sm text-body">{t.brand.tagline}</p>

            <p className="max-w-md leading-relaxed text-mute">
              {t.footer.attributionPrefix}
              <a
                href="https://openlibrary.org"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-ink-soft underline decoration-hairline underline-offset-4 transition-colors hover:text-primary"
              >
                {t.footer.openLibrary}
              </a>
              {t.footer.attributionMiddle}
              <a
                href="https://archive.org"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-ink-soft underline decoration-hairline underline-offset-4 transition-colors hover:text-primary"
              >
                {t.footer.internetArchive}
              </a>
              {t.footer.attributionSuffix}
            </p>
          </div>

          {/* Navigation Column */}
          <div className="space-y-2.5">
            <h2 className="text-body-sm-strong text-ink">{t.footer.exploreHeading}</h2>
            <nav aria-label={t.footer.exploreHeading} className="flex flex-col items-start gap-0.5">
              <Link
                to={localizePath('/')}
                className="inline-flex min-h-[44px] items-center text-body-sm text-ink-soft transition-colors hover:text-primary md:min-h-[32px]"
              >
                {t.nav.home}
              </Link>
              <Link
                to={localizePath('/categories')}
                className="inline-flex min-h-[44px] items-center text-body-sm text-ink-soft transition-colors hover:text-primary md:min-h-[32px]"
              >
                {t.footer.categoriesLink}
              </Link>
              <Link
                to={localizePath('/library')}
                className="inline-flex min-h-[44px] items-center text-body-sm text-ink-soft transition-colors hover:text-primary md:min-h-[32px]"
              >
                {t.nav.library}
              </Link>
              <Link
                to={localizePath('/about')}
                className="inline-flex min-h-[44px] items-center text-body-sm text-ink-soft transition-colors hover:text-primary md:min-h-[32px]"
              >
                {t.footer.aboutLink}
              </Link>
              <Link
                to={localizePath('/privacy')}
                className="inline-flex min-h-[44px] items-center text-body-sm text-ink-soft transition-colors hover:text-primary md:min-h-[32px]"
              >
                {t.footer.privacyLink}
              </Link>
              <Link
                to={localizePath('/disclaimer')}
                className="inline-flex min-h-[44px] items-center text-body-sm text-ink-soft transition-colors hover:text-primary md:min-h-[32px]"
              >
                {t.footer.disclaimerLink}
              </Link>
              <Link
                to={localizePath('/contact')}
                className="inline-flex min-h-[44px] items-center text-body-sm text-ink-soft transition-colors hover:text-primary md:min-h-[32px]"
              >
                {t.footer.contactLink}
              </Link>
            </nav>
          </div>

          {/* Open Source & External Links Column */}
          <div className="space-y-3">
            <h2 className="text-body-sm-strong text-ink">{t.footer.sourcesHeading}</h2>
            <div className="flex flex-col items-start gap-2.5">
              <a
                href={GITHUB_REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                title={t.footer.githubAriaLabel}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-hairline bg-canvas px-4 text-button-sm text-ink transition-colors hover:border-border-control hover:text-primary md:min-h-[38px]"
              >
                <GithubIcon />
                <span>{t.footer.githubLabel}</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-mute" aria-hidden="true" />
              </a>

              <div className="flex flex-wrap gap-x-4 gap-y-1 pt-0.5">
                <a
                  href="https://openlibrary.org"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-1 text-caption-md font-medium text-ink-soft transition-colors hover:text-primary md:min-h-[30px]"
                >
                  <span>{t.footer.openLibrary}</span>
                  <ArrowUpRight className="h-3 w-3 text-mute" aria-hidden="true" />
                </a>
                <a
                  href="https://archive.org"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-1 text-caption-md font-medium text-ink-soft transition-colors hover:text-primary md:min-h-[30px]"
                >
                  <span>{t.footer.internetArchive}</span>
                  <ArrowUpRight className="h-3 w-3 text-mute" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Colophon privacy & brand bar */}
        <div className="flex flex-col justify-between gap-3 rounded-lg border border-hairline-soft bg-canvas px-4 py-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-success-pale text-success-deep"
            >
              <ShieldCheck className="h-4 w-4" />
            </span>
            <p className="text-caption-md text-body">
              {t.footer.privacyNote}
            </p>
          </div>

          <Link
            to={localizePath('/')}
            className="inline-flex min-h-[36px] shrink-0 items-center self-start rounded-full bg-surface-card px-3.5 font-mono text-caption-md font-medium text-ink transition-colors hover:bg-secondary-bg hover:text-primary sm:self-auto"
          >
            nakamoto.eu.org
          </Link>
        </div>
      </div>
    </footer>
  );
}
