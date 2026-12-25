import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { stripLocalePrefix } from '../../i18n/locale';
import { useTranslation } from '../../i18n/useTranslation';

export type AdSlotFormat = 'horizontal' | 'rectangle';

interface AdSlotProps {
  slotId: string;
  format?: AdSlotFormat;
  allowed?: boolean;
  className?: string;
}

const DISALLOWED_BASE_PREFIXES = [
  '/read',
  '/library',
  '/list',
  '/subject',
  '/privacy',
  '/disclaimer',
  '/contact',
];

function isRouteAllowed(pathname: string): boolean {
  const baseRoute = stripLocalePrefix(pathname);
  return !DISALLOWED_BASE_PREFIXES.some(
    (prefix) => baseRoute === prefix || baseRoute.startsWith(`${prefix}/`),
  );
}

export function AdSlot({
  slotId,
  format = 'horizontal',
  allowed = true,
  className = '',
}: AdSlotProps) {
  const { pathname } = useLocation();
  const { t } = useTranslation();
  const pushedRef = useRef(false);

  const rawClient = (import.meta.env.VITE_ADSENSE_CLIENT ?? '').trim();
  const clientMatch = rawClient.match(/^(?:ca-)?(pub-\d+)$/i);
  const matchedPub = clientMatch?.[1];
  const clientId = matchedPub ? `ca-${matchedPub.toLowerCase()}` : '';
  const enabled = (import.meta.env.VITE_ADSENSE_ENABLED ?? '').trim() === 'true';
  const canRender =
    enabled &&
    Boolean(clientId) &&
    Boolean(slotId.trim()) &&
    allowed &&
    isRouteAllowed(pathname);

  useEffect(() => {
    if (!canRender || pushedRef.current) {
      return;
    }
    pushedRef.current = true;
    try {
      const win = window as unknown as {
        adsbygoogle?: Array<Record<string, unknown>>;
      };
      win.adsbygoogle = win.adsbygoogle || [];
      win.adsbygoogle.push({});
    } catch {
      // Ignore adblocker or network failures cleanly without affecting UX.
    }
  }, [canRender, slotId]);

  if (!canRender) {
    return null;
  }

  const isHorizontal = format === 'horizontal';

  return (
    <aside
      aria-label={t.footer.adSlotLabel}
      className={`overflow-hidden rounded-lg bg-surface-card px-4 py-3 ${
        isHorizontal ? 'min-h-[124px]' : 'min-h-[284px]'
      } ${className}`}
    >
      <p className="mb-2 text-center text-[11px] font-medium text-mute">
        {t.footer.adSlotLabel}
      </p>
      <div className={isHorizontal ? 'min-h-[90px] w-full' : 'min-h-[250px] w-full'}>
        <ins
          className="adsbygoogle block w-full"
          style={{
            display: 'block',
            minHeight: isHorizontal ? '90px' : '250px',
          }}
          data-ad-client={clientId}
          data-ad-slot={slotId}
          data-ad-format={format}
          data-full-width-responsive="true"
        />
      </div>
    </aside>
  );
}
