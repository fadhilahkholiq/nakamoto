const ARCHIVE_PALETTES = [
  { bg: '#EFE9DD', ink: '#2B241D', accent: '#A64B2A', border: 'rgba(43, 36, 29, 0.16)' },
  { bg: '#E3EBE4', ink: '#1E2D24', accent: '#2D6A4F', border: 'rgba(30, 45, 36, 0.16)' },
  { bg: '#E4E8EF', ink: '#1E2738', accent: '#3B5998', border: 'rgba(30, 39, 56, 0.16)' },
  { bg: '#EFE4E2', ink: '#33201E', accent: '#9E2A2B', border: 'rgba(51, 32, 30, 0.16)' },
  { bg: '#EDE7DC', ink: '#2D271E', accent: '#8C6239', border: 'rgba(45, 39, 30, 0.16)' },
  { bg: '#E8E4EC', ink: '#2A2233', accent: '#5E4B75', border: 'rgba(42, 34, 51, 0.16)' },
] as const;

function hashString(input: string): number {
  let hash = 0;
  for (let index = 0; index < input.length; index += 1) {
    hash = (hash * 31 + input.charCodeAt(index)) >>> 0;
  }
  return hash;
}

interface TypographicCoverProps {
  ocaid: string;
  title: string;
  authors: string[];
  compact?: boolean;
  /** Tiny thumbnails (< ~64px wide): render a monogram instead of wrapped title text. */
  mini?: boolean;
}

function getMonogram(title: string): string {
  const cleaned = title.replace(/^(the|a|an)\s+/i, '').trim();
  const firstChar = Array.from(cleaned || title || '?')[0] ?? '?';
  return firstChar.toLocaleUpperCase();
}

export function TypographicCover({
  ocaid,
  title,
  authors,
  compact = false,
  mini = false,
}: TypographicCoverProps) {
  const paletteIndex = hashString(ocaid) % ARCHIVE_PALETTES.length;
  const palette = ARCHIVE_PALETTES[paletteIndex] ?? ARCHIVE_PALETTES[0];
  const authorText = authors.length > 0 ? authors.join(', ') : '';

  if (mini) {
    return (
      <div
        style={{ backgroundColor: palette.bg, color: palette.ink }}
        className="relative flex h-full w-full items-center justify-center overflow-hidden"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-[3px] bg-black/[0.07]"
        />
        <div
          aria-hidden="true"
          style={{ backgroundColor: palette.accent }}
          className="absolute left-1/2 top-[18%] h-[2px] w-3 -translate-x-1/2 rounded-full"
        />
        <span
          aria-hidden="true"
          className="font-serif text-[20px] font-semibold leading-none"
        >
          {getMonogram(title)}
        </span>
        <span className="sr-only">{title}</span>
      </div>
    );
  }

  return (
    <div
      style={{ backgroundColor: palette.bg, color: palette.ink }}
      className={`relative flex h-full w-full flex-col justify-between overflow-hidden ${
        compact ? 'p-2' : 'p-4'
      }`}
    >
      {/* Subtle archival spine bind */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-2 bg-black/[0.04]"
      />

      <div
        style={{ borderColor: palette.border }}
        className={`relative flex h-full w-full flex-col justify-between gap-2 border ${
          compact ? 'p-2' : 'p-3.5'
        }`}
      >
        <div className="space-y-2">
          <div
            aria-hidden="true"
            style={{ backgroundColor: palette.accent }}
            className={compact ? 'h-0.5 w-5' : 'h-[3px] w-7'}
          />
          <p
            className={`break-words font-serif font-semibold leading-snug ${
              compact ? 'line-clamp-3 text-[11px]' : 'line-clamp-5 text-heading-md'
            }`}
          >
            {title}
          </p>
        </div>

        {!compact && authorText && (
          <p className="line-clamp-2 text-caption-md opacity-75">{authorText}</p>
        )}
      </div>
    </div>
  );
}
