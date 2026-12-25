import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

export interface SelectMenuOption<T extends string = string> {
  value: T;
  label: string;
  triggerLabel?: string;
}

interface SelectMenuProps<T extends string = string> {
  id?: string;
  ariaLabel: string;
  value: T;
  options: SelectMenuOption<T>[];
  onChange: (value: T) => void;
  variant?: 'pill' | 'field';
  align?: 'left' | 'right' | 'right-md';
  highlightActive?: boolean;
  fullWidth?: boolean;
}

export function SelectMenu<T extends string = string>({
  id,
  ariaLabel,
  value,
  options,
  onChange,
  variant = 'pill',
  align = 'left',
  highlightActive = false,
  fullWidth = false,
}: SelectMenuProps<T>) {
  const generatedId = useId();
  const listboxId = `${id ?? generatedId}-listbox`;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);

  const selectedOption = options.find((opt) => opt.value === value) ?? options[0];
  const displayLabel = selectedOption?.triggerLabel ?? selectedOption?.label ?? '';

  useEffect(() => {
    if (!open) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const currentIndex = options.findIndex((opt) => opt.value === value);
        if (options.length === 0) {
          return;
        }
        const delta = event.key === 'ArrowDown' ? 1 : -1;
        const nextIndex = (Math.max(0, currentIndex) + delta + options.length) % options.length;
        const nextOption = options[nextIndex];
        if (nextOption) {
          onChange(nextOption.value);
        }
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, options, value, onChange]);

  const isPill = variant === 'pill';

  const triggerClasses = isPill
    ? highlightActive
      ? 'min-h-[44px] md:h-9 md:min-h-0 rounded-full bg-ink px-3.5 text-button-sm text-on-dark hover:bg-charcoal'
      : 'min-h-[44px] md:h-9 md:min-h-0 rounded-full border border-hairline bg-canvas px-3.5 text-button-sm text-ink hover:border-border-control hover:bg-surface-soft'
    : 'min-h-[44px] md:h-10 md:min-h-0 rounded-md border border-hairline bg-canvas px-3.5 text-body-sm font-medium text-ink hover:border-border-control hover:bg-surface-soft';

  return (
    <div
      ref={containerRef}
      className={`relative ${fullWidth ? 'w-full' : 'inline-block'}`}
    >
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex items-center justify-between gap-2 transition-colors duration-150 ${
          fullWidth ? 'w-full' : ''
        } ${triggerClasses}`}
      >
        <span className="truncate">{displayLabel}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 transition-transform duration-150 ${
            highlightActive ? 'text-on-dark/80' : 'text-mute'
          } ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label={ariaLabel}
          className={`absolute top-full z-40 mt-2 max-h-72 min-w-[210px] max-w-[calc(100vw-2rem)] overflow-y-auto rounded-md border border-hairline bg-surface-elevated p-1.5 shadow-[var(--shadow-pin-hover)] ${
            fullWidth
              ? 'inset-x-0'
              : align === 'right'
                ? 'right-0'
                : align === 'right-md'
                  ? 'left-0 md:left-auto md:right-0'
                  : 'left-0'
          }`}
        >
          {options.map((option) => {
            const isSelected = option.value === value;
            return (
              <li key={option.value} role="none">
                <button
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                    triggerRef.current?.focus();
                  }}
                  className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-sm px-3 py-2 text-left text-body-sm transition-colors duration-150 md:min-h-[38px] ${
                    isSelected
                      ? 'bg-surface-card font-semibold text-ink'
                      : 'text-body hover:bg-surface-soft hover:text-ink'
                  }`}
                >
                  <span className="truncate">{option.label}</span>
                  {isSelected && (
                    <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
