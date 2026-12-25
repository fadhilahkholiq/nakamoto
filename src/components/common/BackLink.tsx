import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

interface BackLinkProps {
  to: string;
  label: string;
  className?: string;
}

export function BackLink({ to, label, className = '' }: BackLinkProps) {
  return (
    <Link
      to={to}
      className={`group inline-flex min-h-[44px] items-center gap-2 rounded-full bg-surface-card px-4 text-button-sm font-medium text-ink transition-all duration-150 hover:bg-secondary-bg active:scale-[0.98] md:min-h-[36px] ${className}`}
    >
      <ArrowLeft
        className="h-4 w-4 text-ink-soft transition-transform duration-150 group-hover:-translate-x-0.5 group-hover:text-ink"
        aria-hidden="true"
      />
      <span>{label}</span>
    </Link>
  );
}
