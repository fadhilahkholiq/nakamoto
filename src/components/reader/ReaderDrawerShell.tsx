import { X } from 'lucide-react';
import { type ReactNode, useEffect } from 'react';
import { useTranslation } from '../../i18n/useTranslation';

interface ReaderDrawerShellProps {
  open: boolean;
  title: string;
  onClose: () => void;
  headerAction?: ReactNode;
  children: ReactNode;
}

export function ReaderDrawerShell({
  open,
  title,
  onClose,
  headerAction,
  children,
}: ReaderDrawerShellProps) {
  const { t } = useTranslation();

  useEffect(() => {
    if (!open) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-end md:items-stretch">
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-black/35 transition-opacity"
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative z-10 flex max-h-[80dvh] w-full flex-col rounded-t-lg border-t border-[var(--reader-border)] bg-[var(--reader-surface)] text-[var(--reader-ink)] md:h-full md:max-h-none md:w-[360px] md:rounded-none md:border-l md:border-t-0"
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--reader-border)] px-4">
          <h2 className="text-heading-md font-semibold">{title}</h2>
          <div className="flex items-center gap-2">
            {headerAction}
            <button
              type="button"
              onClick={onClose}
              aria-label={t.reader.closeDrawer}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--reader-border-ui)] text-[var(--reader-ink)] transition-opacity duration-150 hover:opacity-75 md:h-10 md:w-10"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4">{children}</div>
      </aside>
    </div>
  );
}
