import { Loader2, Search, X } from 'lucide-react';
import { useTranslation } from '../../i18n/useTranslation';

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  isLoading?: boolean;
}

export function SearchBar({ value, onChange, isLoading = false }: SearchBarProps) {
  const { t } = useTranslation();

  return (
    <label className="relative flex h-12 w-full cursor-text items-center rounded-full border border-border-control bg-surface-card px-4 transition-colors duration-150 focus-within:border-transparent focus-within:bg-canvas focus-within:ring-2 focus-within:ring-focus-outer">
      <Search className="h-4 w-4 shrink-0 text-mute" aria-hidden="true" />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={t.nav.searchPlaceholder}
        aria-label={t.nav.searchLabel}
        className="w-full bg-transparent px-3 text-body-sm text-ink placeholder:text-ash focus:outline-none"
      />
      {isLoading && (
        <Loader2
          className="mr-1 h-4 w-4 shrink-0 animate-spin text-mute"
          aria-hidden="true"
        />
      )}
      {value.length > 0 && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label={t.nav.searchClear}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-mute transition-colors duration-150 hover:bg-hairline-soft hover:text-ink"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </label>
  );
}
