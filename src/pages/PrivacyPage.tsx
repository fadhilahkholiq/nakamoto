import { ExternalLink, ShieldCheck } from 'lucide-react';
import { useMemo } from 'react';
import {
  Breadcrumbs,
  buildBreadcrumbListJsonLd,
} from '../components/common/Breadcrumbs';
import { HubLayout } from '../components/layout/HubLayout';
import { getSiteUrl, usePageMeta } from '../hooks/usePageMeta';
import { useTranslation } from '../i18n/useTranslation';

export function PrivacyPage() {
  const { locale, t, localizePath } = useTranslation();

  const siteUrl = getSiteUrl();
  const homeUrl = locale === 'en' ? `${siteUrl}/en` : `${siteUrl}/`;
  const canonicalUrl = locale === 'en' ? `${siteUrl}/en/privacy` : `${siteUrl}/privacy`;

  const jsonLd = useMemo(
    () => [
      {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: t.privacyPage.title,
        description: t.seo.privacyDescription,
        url: canonicalUrl,
        inLanguage: locale,
      },
      buildBreadcrumbListJsonLd([
        { label: t.nav.home, url: homeUrl },
        { label: t.footer.privacyLink, url: canonicalUrl },
      ]),
    ],
    [t.privacyPage.title, t.seo.privacyDescription, t.nav.home, t.footer.privacyLink, canonicalUrl, homeUrl, locale],
  );

  usePageMeta({
    title: t.seo.privacyTitle,
    description: t.seo.privacyDescription,
    indexable: true,
    ogType: 'website',
    jsonLd,
  });

  return (
    <HubLayout>
      <article className="mx-auto max-w-3xl space-y-10">
        <div className="space-y-4">
          <Breadcrumbs
            items={[
              { label: t.nav.home, to: localizePath('/') },
              { label: t.footer.privacyLink },
            ]}
          />
          <header className="space-y-3">
            <h1 className="font-serif text-display-lg-mobile font-bold text-ink md:text-display-lg">
              {t.privacyPage.title}
            </h1>
            <p className="text-body-md leading-relaxed text-mute">
              {t.privacyPage.subtitle}
            </p>
            <p className="text-caption-md font-medium text-mute">
              {t.privacyPage.lastUpdatedLabel}: <span className="text-ink">{t.privacyPage.lastUpdatedDate}</span>
            </p>
          </header>
        </div>

        <div className="grid gap-6">
          <section className="space-y-2 rounded-lg bg-surface-soft p-6">
            <h2 className="text-heading-lg font-semibold text-ink">
              {t.privacyPage.localDataHeading}
            </h2>
            <p className="text-body-md leading-relaxed text-body">
              {t.privacyPage.localDataBody}
            </p>
          </section>

          <section className="space-y-2 rounded-lg bg-surface-soft p-6">
            <h2 className="text-heading-lg font-semibold text-ink">
              {t.privacyPage.externalApiHeading}
            </h2>
            <p className="text-body-md leading-relaxed text-body">
              {t.privacyPage.externalApiBody}
            </p>
          </section>

          <section className="space-y-4 rounded-lg bg-surface-soft p-6">
            <h2 className="text-heading-lg font-semibold text-ink">
              {t.privacyPage.adsenseHeading}
            </h2>
            <p className="text-body-md leading-relaxed text-body">
              {t.privacyPage.adsenseBody}
            </p>
            <p className="text-body-sm font-medium text-ink">
              {t.privacyPage.adsenseControlsLabel}
            </p>
            <div className="flex flex-wrap gap-3">
              <a
                href="https://adssettings.google.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-canvas px-4 text-button-sm text-ink ring-1 ring-hairline-soft transition-colors hover:bg-surface-card hover:text-primary md:min-h-[38px]"
              >
                <span>{t.privacyPage.googleAdsSettingsLabel}</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
              <a
                href="https://www.aboutads.info/choices/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-canvas px-4 text-button-sm text-ink ring-1 ring-hairline-soft transition-colors hover:bg-surface-card hover:text-primary md:min-h-[38px]"
              >
                <span>{t.privacyPage.aboutAdsChoicesLabel}</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
            <div className="flex items-start gap-2.5 rounded-md bg-canvas p-4 ring-1 ring-hairline-soft">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success-deep" aria-hidden="true" />
              <p className="text-body-sm leading-relaxed text-ink">
                {t.privacyPage.readerAdFreeNote}
              </p>
            </div>
          </section>
        </div>
      </article>
    </HubLayout>
  );
}
