import { ExternalLink } from 'lucide-react';
import { useMemo } from 'react';
import {
  Breadcrumbs,
  buildBreadcrumbListJsonLd,
} from '../components/common/Breadcrumbs';
import { HubLayout } from '../components/layout/HubLayout';
import { getSiteUrl, usePageMeta } from '../hooks/usePageMeta';
import { useTranslation } from '../i18n/useTranslation';

export function AboutPage() {
  const { locale, t, localizePath } = useTranslation();

  const siteUrl = getSiteUrl();
  const homeUrl = locale === 'en' ? `${siteUrl}/en` : `${siteUrl}/`;
  const canonicalUrl = locale === 'en' ? `${siteUrl}/en/about` : `${siteUrl}/about`;

  const faqJsonLd = useMemo(
    () => [
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        url: canonicalUrl,
        inLanguage: locale,
        mainEntity: t.about.faqs.map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: faq.answer,
          },
        })),
      },
      buildBreadcrumbListJsonLd([
        { label: t.nav.home, url: homeUrl },
        { label: t.nav.about, url: canonicalUrl },
      ]),
    ],
    [canonicalUrl, homeUrl, locale, t.about.faqs, t.nav.home, t.nav.about],
  );

  usePageMeta({
    title: t.seo.aboutTitle,
    description: t.seo.aboutDescription,
    indexable: true,
    ogType: 'website',
    jsonLd: faqJsonLd,
  });

  return (
    <HubLayout>
      <article className="mx-auto max-w-3xl space-y-10">
        <div className="space-y-4">
          <Breadcrumbs
            items={[
              { label: t.nav.home, to: localizePath('/') },
              { label: t.nav.about },
            ]}
          />
          <header className="space-y-3">
            <h1 className="font-serif text-display-lg-mobile font-bold text-ink md:text-display-lg">
              {t.about.title}
            </h1>
            <p className="text-body-md leading-relaxed text-mute">{t.about.subtitle}</p>
          </header>
        </div>

        <div className="grid gap-6">
          <section className="space-y-2 rounded-lg bg-surface-soft p-6">
            <h2 className="text-heading-lg font-semibold text-ink">
              {t.about.publicDomainHeading}
            </h2>
            <p className="text-body-md leading-relaxed text-body">
              {t.about.publicDomainBody}
            </p>
          </section>

          <section className="space-y-3 rounded-lg bg-surface-soft p-6">
            <h2 className="text-heading-lg font-semibold text-ink">
              {t.about.sourcesHeading}
            </h2>
            <p className="text-body-md leading-relaxed text-body">{t.about.sourcesBody}</p>
            <div className="flex flex-wrap gap-4 pt-1 text-body-sm-strong">
              <a
                href="https://openlibrary.org"
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="inline-flex items-center gap-1.5 text-ink underline decoration-border-control underline-offset-4 hover:text-primary"
              >
                <span>Open Library</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
              <a
                href="https://archive.org"
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="inline-flex items-center gap-1.5 text-ink underline decoration-border-control underline-offset-4 hover:text-primary"
              >
                <span>Internet Archive</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </section>

          <section className="space-y-2 rounded-lg bg-surface-soft p-6">
            <h2 className="text-heading-lg font-semibold text-ink">
              {t.about.privacyHeading}
            </h2>
            <p className="text-body-md leading-relaxed text-body">
              {t.about.privacyBody}
            </p>
          </section>
        </div>

        <section aria-labelledby="about-faq-heading" className="space-y-6">
          <h2 id="about-faq-heading" className="text-heading-xl font-bold text-ink">
            {t.about.faqHeading}
          </h2>

          <dl className="space-y-5">
            {t.about.faqs.map((faq) => (
              <div key={faq.question} className="space-y-2 rounded-lg bg-surface-soft p-5">
                <dt className="text-heading-md font-semibold text-ink">
                  {faq.question}
                </dt>
                <dd className="text-body-md leading-relaxed text-body">{faq.answer}</dd>
              </div>
            ))}
          </dl>
        </section>
      </article>
    </HubLayout>
  );
}
