export type QuoteCardRatio = 'feed' | 'story';
export type QuoteCardTheme = 'light' | 'sepia' | 'dark';

export interface QuoteCardOptions {
  quote: string;
  bookTitle: string;
  authors: string[];
  ratio: QuoteCardRatio;
  theme: QuoteCardTheme;
  unknownAuthorLabel: string;
}

interface ThemePalette {
  bg: string;
  surfaceBorder: string;
  text: string;
  mute: string;
  accent: string;
  quoteGlyph: string;
}

const THEME_PALETTES: Record<QuoteCardTheme, ThemePalette> = {
  light: {
    bg: '#fbfbf9',
    surfaceBorder: '#dadad3',
    text: '#262622',
    mute: '#62625b',
    accent: '#e60023',
    quoteGlyph: '#c8c8c1',
  },
  sepia: {
    bg: '#f6f1e7',
    surfaceBorder: '#d9ccb6',
    text: '#3b2f24',
    mute: '#766556',
    accent: '#9e4b2b',
    quoteGlyph: '#cbbba3',
  },
  dark: {
    bg: '#1c1c1a',
    surfaceBorder: '#3a3a35',
    text: '#e5e5e0',
    mute: '#a8a8a1',
    accent: '#e60023',
    quoteGlyph: '#494942',
  },
};

export function getQuoteCardDimensions(ratio: QuoteCardRatio): {
  width: number;
  height: number;
} {
  return ratio === 'story'
    ? { width: 1080, height: 1920 }
    : { width: 1080, height: 1350 };
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) {
    return [];
  }

  const words = normalized.split(' ');
  const lines: string[] = [];
  let currentLine = '';

  for (const word of words) {
    const candidate = currentLine ? `${currentLine} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      currentLine = candidate;
    } else {
      if (currentLine) {
        lines.push(currentLine);
      }
      // If single token exceeds line width, split cleanly by characters.
      if (ctx.measureText(word).width > maxWidth) {
        let partial = '';
        for (const ch of word) {
          if (ctx.measureText(partial + ch).width > maxWidth && partial) {
            lines.push(partial);
            partial = ch;
          } else {
            partial += ch;
          }
        }
        currentLine = partial;
      } else {
        currentLine = word;
      }
    }
  }

  if (currentLine) {
    lines.push(currentLine);
  }

  return lines;
}

function fitQuoteTypography(
  ctx: CanvasRenderingContext2D,
  quote: string,
  maxWidth: number,
  maxHeight: number,
  ratio: QuoteCardRatio,
): { fontSize: number; lineHeight: number; lines: string[] } {
  const candidateSizes =
    ratio === 'story'
      ? [56, 48, 42, 36, 31, 27]
      : [50, 44, 38, 34, 30, 26];

  for (const fontSize of candidateSizes) {
    const lineHeight = Math.round(fontSize * 1.46);
    ctx.font = `400 ${fontSize}px "Newsreader", Georgia, serif`;
    const lines = wrapTextLines(ctx, quote, maxWidth);
    if (lines.length * lineHeight <= maxHeight) {
      return { fontSize, lineHeight, lines };
    }
  }

  const fallbackSize = candidateSizes[candidateSizes.length - 1] ?? 26;
  const lineHeight = Math.round(fallbackSize * 1.46);
  ctx.font = `400 ${fallbackSize}px "Newsreader", Georgia, serif`;
  const allLines = wrapTextLines(ctx, quote, maxWidth);
  const maxLines = Math.max(1, Math.floor(maxHeight / lineHeight));

  if (allLines.length <= maxLines) {
    return { fontSize: fallbackSize, lineHeight, lines: allLines };
  }

  const clipped = allLines.slice(0, maxLines);
  const lastIdx = clipped.length - 1;
  let lastLine = clipped[lastIdx] ?? '';
  while (lastLine.length > 1 && ctx.measureText(`${lastLine}…`).width > maxWidth) {
    lastLine = lastLine.slice(0, -1).trimEnd();
  }
  clipped[lastIdx] = `${lastLine}…`;

  return { fontSize: fallbackSize, lineHeight, lines: clipped };
}

/**
 * Renders a pure typographic quote card onto the given canvas (no cross-origin
 * cover images drawn, avoiding any tainted-canvas SecurityError).
 */
export async function renderQuoteCardToCanvas(
  canvas: HTMLCanvasElement,
  options: QuoteCardOptions,
): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const { width, height } = getQuoteCardDimensions(options.ratio);
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D canvas context unavailable');
  }

  const palette = THEME_PALETTES[options.theme];
  const padX = 104;
  const topPad = options.ratio === 'story' ? 180 : 128;
  const bottomPad = options.ratio === 'story' ? 170 : 124;
  const maxTextWidth = width - padX * 2;

  // Paper background & outer editorial frame
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, width, height);

  const frameInset = 32;
  ctx.strokeStyle = palette.surfaceBorder;
  ctx.lineWidth = 2;
  ctx.strokeRect(
    frameInset,
    frameInset,
    width - frameInset * 2,
    height - frameInset * 2,
  );

  // Subtle typographic opening mark
  ctx.fillStyle = palette.quoteGlyph;
  ctx.font = 'italic 600 132px "Newsreader", Georgia, serif';
  ctx.textBaseline = 'top';
  ctx.fillText('“', padX - 8, topPad - 54);

  // Measure title & metadata block height at bottom so quote fits above cleanly
  ctx.font = '600 32px "Newsreader", Georgia, serif';
  const titleLines = wrapTextLines(ctx, options.bookTitle, maxTextWidth).slice(0, 3);
  const titleBlockHeight = titleLines.length * 42;
  const authorText =
    options.authors.length > 0 ? options.authors.join(', ') : options.unknownAuthorLabel;

  const footerReserved = titleBlockHeight + 40 + 48 + 92 + bottomPad;
  const quoteStartY = topPad + 70;
  const maxQuoteHeight = Math.max(220, height - quoteStartY - footerReserved);

  const { fontSize, lineHeight, lines } = fitQuoteTypography(
    ctx,
    options.quote,
    maxTextWidth,
    maxQuoteHeight,
    options.ratio,
  );

  const totalQuoteHeight = lines.length * lineHeight;
  const availableBand = Math.max(0, maxQuoteHeight - totalQuoteHeight);
  const centeredQuoteY = quoteStartY + Math.round(availableBand * 0.36);

  ctx.fillStyle = palette.text;
  ctx.font = `400 ${fontSize}px "Newsreader", Georgia, serif`;
  ctx.textBaseline = 'top';
  for (let i = 0; i < lines.length; i += 1) {
    ctx.fillText(lines[i] ?? '', padX, centeredQuoteY + i * lineHeight);
  }

  // Bottom book attribution + thin colophon
  const colophonY = height - bottomPad;
  const metaStartY = colophonY - 96 - titleBlockHeight - 36;

  // Short accent rule
  ctx.fillStyle = palette.accent;
  ctx.fillRect(padX, metaStartY, 64, 4);

  ctx.fillStyle = palette.text;
  ctx.font = '600 32px "Newsreader", Georgia, serif';
  for (let i = 0; i < titleLines.length; i += 1) {
    ctx.fillText(titleLines[i] ?? '', padX, metaStartY + 28 + i * 42);
  }

  ctx.fillStyle = palette.mute;
  ctx.font = '400 24px "IBM Plex Sans", system-ui, sans-serif';
  const authorLines = wrapTextLines(ctx, authorText, maxTextWidth).slice(0, 1);
  ctx.fillText(
    authorLines[0] ?? authorText,
    padX,
    metaStartY + 34 + titleBlockHeight + 8,
  );

  // Subtle horizontal rule & nakamoto.eu.org colophon
  ctx.fillStyle = palette.surfaceBorder;
  ctx.fillRect(padX, colophonY - 30, maxTextWidth, 1);

  ctx.fillStyle = palette.mute;
  ctx.font = '500 21px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('nakamoto.eu.org', padX, colophonY - 6);
}

function sanitizeFileSlug(value: string): string {
  const cleaned = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || 'kutipan';
}

export async function exportQuoteCardPng(options: QuoteCardOptions): Promise<void> {
  const canvas = document.createElement('canvas');
  await renderQuoteCardToCanvas(canvas, options);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) {
        resolve(result);
      } else {
        reject(new Error('Failed to encode PNG blob'));
      }
    }, 'image/png');
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `nakamoto-quote-${sanitizeFileSlug(options.bookTitle)}-${options.ratio}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
