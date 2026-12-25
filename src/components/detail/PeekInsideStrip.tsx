import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from '../../i18n/useTranslation';
import {
  getPeekInsideThumbnails,
  type PeekInsideThumbnail,
} from '../../services/iiifParser';

interface PeekInsideStripProps {
  ocaid: string;
  hasIiif: boolean;
  bookTitle: string;
}

export function PeekInsideStrip({
  ocaid,
  hasIiif,
  bookTitle,
}: PeekInsideStripProps) {
  const { t, localizePath } = useTranslation();
  const [thumbnails, setThumbnails] = useState<PeekInsideThumbnail[]>([]);

  useEffect(() => {
    if (!ocaid || !hasIiif) {
      setThumbnails([]);
      return;
    }

    const controller = new AbortController();
    let active = true;

    getPeekInsideThumbnails(ocaid, 4, controller.signal)
      .then((items) => {
        if (active && !controller.signal.aborted) {
          setThumbnails(items);
        }
      })
      .catch(() => {
        if (active) {
          setThumbnails([]);
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [ocaid, hasIiif]);

  if (!hasIiif || thumbnails.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="peek-inside-heading" className="space-y-2">
      <h2 id="peek-inside-heading" className="text-caption-md font-semibold text-mute">
        {t.book.peekInsideHeading}
      </h2>

      <div className="grid grid-cols-4 gap-2">
        {thumbnails.map((thumb) => (
          <Link
            key={thumb.pageNumber}
            to={localizePath(`/read/${ocaid}`)}
            state={{ initialMode: 'iiif', initialPage: thumb.pageNumber }}
            title={`${t.book.peekInsidePageLabel} ${thumb.label}`}
            className="group relative block overflow-hidden rounded-sm border border-hairline-soft bg-surface-card"
          >
            <div className="aspect-[2/3] overflow-hidden">
              <img
                src={thumb.thumbnailUrl}
                alt={`${bookTitle} — ${t.book.peekInsidePageLabel} ${thumb.label}`}
                width={320}
                height={480}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-200 ease-out group-hover:scale-[1.04]"
              />
            </div>
            <span className="tabular-nums pointer-events-none absolute inset-x-0 bottom-0 bg-charcoal/75 py-0.5 text-center text-[10px] font-medium text-on-dark">
              {thumb.label}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
