import { Mail } from 'lucide-react';
import { useMemo } from 'react';
import {
  Breadcrumbs,
  buildBreadcrumbListJsonLd,
} from '../components/common/Breadcrumbs';
import { HubLayout } from '../components/layout/HubLayout';
import { getSiteUrl, usePageMeta } from '../hooks/usePageMeta';
import { useTranslation } from '../i18n/useTranslation';

const CONTACT_EMAIL = 'contact@nakamoto.eu.org';

export function DisclaimerPage() {
  const { locale, t, localizePath } = useTranslation();

  const siteUrl = getSiteUrl();
  const homeUrl = locale === 'en' ? `${siteUrl}/en` : `${siteUrl}/`;
  const canonicalUrl =
    locale === 'en' ? `${siteUrl}/en/disclaimer` : `${siteUrl}/disclaimer`;

  const jsonLd = useMemo(
    () => [
      {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: t.disclaimerPage.title,
        description: t.seo.disclaimerDescription,
        url: canonicalUrl,
        inLanguage: locale,
      },
      buildBreadcrumbListJsonLd([
        { label: t.nav.home, url: homeUrl },
        { label: t.footer.disclaimerLink, url: canonicalUrl },
      ]),
    ],
    [
      t.disclaimerPage.title,
      t.seo.disclaimerDescription,
      t.nav.home,
      t.footer.disclaimerLink,
      canonicalUrl,
      homeUrl,
      locale,
    ],
  );

  usePageMeta({
    title: t.seo.disclaimerTitle,
    description: t.seo.disclaimerDescription,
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
              { label: t.footer.disclaimerLink },
            ]}
          />
          <header className="space-y-3">
            <h1 className="font-serif text-display-lg-mobile font-bold text-ink md:text-display-lg">
              {t.disclaimerPage.title}
            </h1>
            <p className="text-body-md leading-relaxed text-mute">
              {t.disclaimerPage.subtitle}
            </p>
          </header>
        </div>

        <div className="grid gap-6">
          <section className="space-y-2 rounded-lg bg-surface-soft p-6">
            <h2 className="text-heading-lg font-semibold text-ink">
              {t.disclaimerPage.publicDomainHeading}
            </h2>
            <p className="text-body-md leading-relaxed text-body">
              {t.disclaimerPage.publicDomainBody}
            </p>
          </section>

          <section className="space-y-2 rounded-lg bg-surface-soft p-6">
            <h2 className="text-heading-lg font-semibold text-ink">
              {t.disclaimerPage.hostingHeading}
            </h2>
            <p className="text-body-md leading-relaxed text-body">
              {t.disclaimerPage.hostingBody}
            </p>
          </section>

          <section className="space-y-4 rounded-lg bg-surface-soft p-6">
            <h2 className="text-heading-lg font-semibold text-ink">
              {t.disclaimerPage.takedownHeading}
            </h2>
            <p className="text-body-md leading-relaxed text-body">
              {t.disclaimerPage.takedownBody}
            </p>

            <div className="flex flex-wrap items-center gap-3 rounded-md bg-canvas p-4 ring-1 ring-hairline-soft">
              <Mail className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span className="text-body-sm text-mute">
                {t.disclaimerPage.takedownEmailLabel}:
              </span>
              <a
                href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Nakamoto Copyright / DMCA Notice')}`}
                className="font-mono text-body-sm font-semibold text-ink underline decoration-hairline underline-offset-4 hover:text-primary"
              >
                {CONTACT_EMAIL}
              </a>
            </div>

            <div className="space-y-2">
              <p className="text-body-sm-strong text-ink">
                {t.disclaimerPage.takedownRequirementsHeading}
              </p>
              <ul className="list-disc space-y-1.5 pl-5 text-body-sm leading-relaxed text-body">
                {t.disclaimerPage.takedownRequirements.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            <p className="rounded-md bg-canvas p-4 text-body-sm leading-relaxed text-ink ring-1 ring-hairline-soft">
              {t.disclaimerPage.takedownSlaNote}
            </p>
          </section>
        </div>
      </article>
    </HubLayout>
  );
}
