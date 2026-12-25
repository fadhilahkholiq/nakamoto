import { Link } from 'react-router-dom';
import { HubLayout } from '../components/layout/HubLayout';
import { usePageMeta } from '../hooks/usePageMeta';
import { useTranslation } from '../i18n/useTranslation';

export function NotFoundPage() {
  const { t, localizePath } = useTranslation();

  usePageMeta({
    title: t.seo.notFoundTitle,
    description: t.common.notFoundBody,
    indexable: false,
  });

  return (
    <HubLayout>
      <div className="mx-auto max-w-md py-16 text-center">
        <p className="font-mono text-body-sm font-semibold text-primary">404</p>
        <h1 className="mt-2 text-heading-xl font-bold text-ink">{t.common.notFoundTitle}</h1>
        <p className="mt-2 text-body-sm text-mute">{t.common.notFoundBody}</p>
        <div className="mt-6">
          <Link
            to={localizePath('/')}
            className="inline-flex min-h-[44px] items-center rounded-full bg-primary px-6 text-button-md text-on-primary transition-colors hover:bg-primary-pressed md:h-10 md:min-h-0"
          >
            {t.common.goHome}
          </Link>
        </div>
      </div>
    </HubLayout>
  );
}
