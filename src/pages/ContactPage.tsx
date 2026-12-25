import { ArrowRight, Check, Copy, Mail } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Breadcrumbs,
  buildBreadcrumbListJsonLd,
} from '../components/common/Breadcrumbs';
import { HubLayout } from '../components/layout/HubLayout';
import { getSiteUrl, usePageMeta } from '../hooks/usePageMeta';
import { useTranslation } from '../i18n/useTranslation';

const CONTACT_EMAIL = 'contact@nakamoto.eu.org';

export function ContactPage() {
  const { locale, t, localizePath } = useTranslation();
  const [copied, setCopied] = useState(false);

  const siteUrl = getSiteUrl();
  const homeUrl = locale === 'en' ? `${siteUrl}/en` : `${siteUrl}/`;
  const canonicalUrl = locale === 'en' ? `${siteUrl}/en/contact` : `${siteUrl}/contact`;

  const jsonLd = useMemo(
    () => [
      {
        '@context': 'https://schema.org',
        '@type': 'ContactPage',
        name: t.contactPage.title,
        description: t.seo.contactDescription,
        url: canonicalUrl,
        inLanguage: locale,
      },
      buildBreadcrumbListJsonLd([
        { label: t.nav.home, url: homeUrl },
        { label: t.footer.contactLink, url: canonicalUrl },
      ]),
    ],
    [
      t.contactPage.title,
      t.seo.contactDescription,
      t.nav.home,
      t.footer.contactLink,
      canonicalUrl,
      homeUrl,
      locale,
    ],
  );

  usePageMeta({
    title: t.seo.contactTitle,
    description: t.seo.contactDescription,
    indexable: true,
    ogType: 'website',
    jsonLd,
  });

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard API may be unavailable in insecure contexts.
    }
  };

  return (
    <HubLayout>
      <article className="mx-auto max-w-3xl space-y-10">
        <div className="space-y-4">
          <Breadcrumbs
            items={[
              { label: t.nav.home, to: localizePath('/') },
              { label: t.footer.contactLink },
            ]}
          />
          <header className="space-y-3">
            <h1 className="font-serif text-display-lg-mobile font-bold text-ink md:text-display-lg">
              {t.contactPage.title}
            </h1>
            <p className="text-body-md leading-relaxed text-mute">
              {t.contactPage.subtitle}
            </p>
          </header>
        </div>

        <div className="grid gap-6">
          <section className="space-y-4 rounded-lg bg-surface-soft p-6">
            <h2 className="text-heading-lg font-semibold text-ink">
              {t.contactPage.emailHeading}
            </h2>
            <p className="text-body-md leading-relaxed text-body">
              {t.contactPage.emailBody}
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary px-5 text-button-md text-on-primary transition-colors hover:bg-primary-pressed md:h-10 md:min-h-0"
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
                <span>{t.contactPage.sendEmailCta}: {CONTACT_EMAIL}</span>
              </a>

              <button
                type="button"
                onClick={() => void handleCopyEmail()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-canvas px-4 text-button-sm text-ink ring-1 ring-hairline-soft transition-colors hover:bg-surface-card md:h-10 md:min-h-0"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-success-deep" aria-hidden="true" />
                    <span>{t.contactPage.copiedEmail}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    <span>{t.contactPage.copyEmail}</span>
                  </>
                )}
              </button>
            </div>
          </section>

          <section className="space-y-2 rounded-lg bg-surface-soft p-6">
            <h2 className="text-heading-lg font-semibold text-ink">
              {t.contactPage.brokenBookHeading}
            </h2>
            <p className="text-body-md leading-relaxed text-body">
              {t.contactPage.brokenBookBody}
            </p>
          </section>

          <section className="space-y-2 rounded-lg bg-surface-soft p-6">
            <h2 className="text-heading-lg font-semibold text-ink">
              {t.contactPage.readingPathHeading}
            </h2>
            <p className="text-body-md leading-relaxed text-body">
              {t.contactPage.readingPathBody}
            </p>
          </section>

          <section className="space-y-3 rounded-lg bg-surface-soft p-6">
            <h2 className="text-heading-lg font-semibold text-ink">
              {t.contactPage.copyrightRedirectHeading}
            </h2>
            <p className="text-body-md leading-relaxed text-body">
              {t.contactPage.copyrightRedirectBody}
            </p>
            <Link
              to={localizePath('/disclaimer')}
              className="inline-flex min-h-[44px] items-center gap-1.5 text-button-md text-ink underline decoration-border-control underline-offset-4 transition-colors hover:text-primary md:min-h-[36px]"
            >
              <span>{t.contactPage.copyrightRedirectLink}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </section>
        </div>
      </article>
    </HubLayout>
  );
}
