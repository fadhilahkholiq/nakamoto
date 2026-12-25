interface BrandMarkProps {
  className?: string;
}

export function BrandMark({ className = 'h-7 w-7' }: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 text-primary ${className}`}
    >
      <circle cx="16" cy="16" r="16" fill="currentColor" />
      <path
        d="M 10.4 23.2 V 8.8 L 21.6 23.2 V 8.8"
        stroke="var(--color-on-primary)"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
