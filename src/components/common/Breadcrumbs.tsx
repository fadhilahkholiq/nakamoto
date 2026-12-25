import { ChevronRight } from 'lucide-react';
import { Fragment } from 'react';
import { Link } from 'react-router-dom';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  className?: string;
}

export function buildBreadcrumbListJsonLd(
  items: Array<{ label: string; url: string }>,
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.label,
      item: item.url,
    })),
  };
}

export function Breadcrumbs({ items, className = '' }: BreadcrumbsProps) {
  if (items.length === 0) {
    return null;
  }

  return (
    <nav aria-label="Breadcrumb" className={`min-w-0 text-caption-md text-mute ${className}`}>
      <ol className="flex flex-nowrap items-center gap-1 overflow-hidden sm:flex-wrap sm:gap-1.5">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          const isMiddleLong = !isLast && index >= 2;
          return (
            <Fragment key={`${item.label}-${index}`}>
              {index > 0 && (
                <li aria-hidden="true" className="shrink-0 text-border-control">
                  <ChevronRight className="h-3.5 w-3.5" />
                </li>
              )}
              <li
                className={
                  isLast
                    ? 'min-w-0 flex-1 sm:flex-initial'
                    : isMiddleLong
                      ? 'min-w-0 max-w-[110px] shrink sm:max-w-none sm:shrink-0'
                      : 'shrink-0'
                }
              >
                {isLast || !item.to ? (
                  <span
                    aria-current={isLast ? 'page' : undefined}
                    className="block truncate font-medium text-ink"
                  >
                    {item.label}
                  </span>
                ) : (
                  <Link
                    to={item.to}
                    className="inline-flex min-h-[32px] max-w-full items-center rounded-sm px-1 text-mute transition-colors hover:text-ink"
                  >
                    <span className="truncate">{item.label}</span>
                  </Link>
                )}
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
