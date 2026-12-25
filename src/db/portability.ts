import { db, DEFAULT_READER_SETTINGS } from './susunanDb';
import { getArchiveDetailsUrl } from '../services/internetArchiveApi';
import type { BookAssets, CuratedBook, Locale } from '../types/book';
import type {
  Annotation,
  BackupPayload,
  HighlightColor,
  ReaderFontFamily,
  ReaderMeasure,
  ReaderMode,
  ReaderSettings,
  ReaderTheme,
  ReadingProgress,
  ShelfBook,
  ShelfStatus,
} from '../types/storage';

export const BACKUP_SCHEMA_VERSION = 1;

export type BackupImportMode = 'merge' | 'replace';

export interface BackupImportSummary {
  booksCount: number;
  progressCount: number;
  annotationsCount: number;
}

const VALID_STATUSES: ReadonlySet<string> = new Set<ShelfStatus>([
  'reading',
  'want',
  'finished',
]);
const VALID_MODES: ReadonlySet<string> = new Set<ReaderMode>(['epub', 'iiif']);
const VALID_COLORS: ReadonlySet<string> = new Set<HighlightColor>([
  'amber',
  'mint',
  'rose',
  'sky',
]);
const VALID_THEMES: ReadonlySet<string> = new Set<ReaderTheme>(['light', 'sepia', 'dark']);
const VALID_FONTS: ReadonlySet<string> = new Set<ReaderFontFamily>(['serif', 'sans', 'mono']);
const VALID_MEASURES: ReadonlySet<string> = new Set<ReaderMeasure>(['56ch', '68ch', '80ch']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function validateAssets(raw: unknown): BookAssets {
  if (!isRecord(raw)) {
    return { epub_file: null, pdf_file: null, has_iiif: false };
  }
  return {
    epub_file: typeof raw.epub_file === 'string' ? raw.epub_file : null,
    pdf_file: typeof raw.pdf_file === 'string' ? raw.pdf_file : null,
    has_iiif: Boolean(raw.has_iiif),
  };
}

function validateShelfBook(raw: unknown, index: number): ShelfBook {
  if (!isRecord(raw)) {
    throw new Error(`Invalid shelfBooks[${index}]`);
  }
  if (typeof raw.ocaid !== 'string' || !raw.ocaid.trim()) {
    throw new Error(`Invalid shelfBooks[${index}].ocaid`);
  }
  if (typeof raw.title !== 'string' || !raw.title.trim()) {
    throw new Error(`Invalid shelfBooks[${index}].title`);
  }
  if (!isStringArray(raw.authors)) {
    throw new Error(`Invalid shelfBooks[${index}].authors`);
  }
  if (typeof raw.status !== 'string' || !VALID_STATUSES.has(raw.status)) {
    throw new Error(`Invalid shelfBooks[${index}].status`);
  }
  const addedAt = typeof raw.addedAt === 'number' && Number.isFinite(raw.addedAt) ? raw.addedAt : Date.now();
  const updatedAt =
    typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt) ? raw.updatedAt : addedAt;

  return {
    ocaid: raw.ocaid.trim(),
    workKey: typeof raw.workKey === 'string' ? raw.workKey : null,
    title: raw.title,
    authors: raw.authors,
    firstPublishYear:
      typeof raw.firstPublishYear === 'number' && Number.isFinite(raw.firstPublishYear)
        ? raw.firstPublishYear
        : null,
    coverId:
      typeof raw.coverId === 'number' && Number.isFinite(raw.coverId) ? raw.coverId : null,
    assets: validateAssets(raw.assets),
    status: raw.status as ShelfStatus,
    addedAt,
    updatedAt,
  };
}

function validateProgress(raw: unknown, index: number): ReadingProgress {
  if (!isRecord(raw)) {
    throw new Error(`Invalid progress[${index}]`);
  }
  if (typeof raw.ocaid !== 'string' || !raw.ocaid.trim()) {
    throw new Error(`Invalid progress[${index}].ocaid`);
  }
  if (typeof raw.mode !== 'string' || !VALID_MODES.has(raw.mode)) {
    throw new Error(`Invalid progress[${index}].mode`);
  }
  if (
    typeof raw.percentage !== 'number' ||
    !Number.isFinite(raw.percentage) ||
    raw.percentage < 0 ||
    raw.percentage > 100
  ) {
    throw new Error(`Invalid progress[${index}].percentage`);
  }

  return {
    ocaid: raw.ocaid.trim(),
    mode: raw.mode as ReaderMode,
    epubCfi: typeof raw.epubCfi === 'string' ? raw.epubCfi : null,
    iiifPage:
      typeof raw.iiifPage === 'number' && Number.isFinite(raw.iiifPage) ? raw.iiifPage : null,
    iiifTotalPages:
      typeof raw.iiifTotalPages === 'number' && Number.isFinite(raw.iiifTotalPages)
        ? raw.iiifTotalPages
        : null,
    percentage: raw.percentage,
    updatedAt:
      typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt)
        ? raw.updatedAt
        : Date.now(),
  };
}

function validateAnnotation(raw: unknown, index: number): Annotation {
  if (!isRecord(raw)) {
    throw new Error(`Invalid annotations[${index}]`);
  }
  if (typeof raw.ocaid !== 'string' || !raw.ocaid.trim()) {
    throw new Error(`Invalid annotations[${index}].ocaid`);
  }
  if (typeof raw.mode !== 'string' || !VALID_MODES.has(raw.mode)) {
    throw new Error(`Invalid annotations[${index}].mode`);
  }
  if (typeof raw.location !== 'string' || !raw.location.trim()) {
    throw new Error(`Invalid annotations[${index}].location`);
  }
  if (typeof raw.quote !== 'string' || typeof raw.note !== 'string') {
    throw new Error(`Invalid annotations[${index}].quote/note`);
  }
  if (typeof raw.color !== 'string' || !VALID_COLORS.has(raw.color)) {
    throw new Error(`Invalid annotations[${index}].color`);
  }

  const createdAt =
    typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt)
      ? raw.createdAt
      : Date.now();
  const updatedAt =
    typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt)
      ? raw.updatedAt
      : createdAt;

  return {
    ocaid: raw.ocaid.trim(),
    mode: raw.mode as ReaderMode,
    location: raw.location,
    quote: raw.quote,
    note: raw.note,
    color: raw.color as HighlightColor,
    createdAt,
    updatedAt,
  };
}

function validateSettings(raw: unknown): ReaderSettings | null {
  if (raw === null || raw === undefined) {
    return null;
  }
  if (!isRecord(raw)) {
    throw new Error('Invalid settings object');
  }
  return {
    key: 'reader',
    theme:
      typeof raw.theme === 'string' && VALID_THEMES.has(raw.theme)
        ? (raw.theme as ReaderTheme)
        : DEFAULT_READER_SETTINGS.theme,
    fontFamily:
      typeof raw.fontFamily === 'string' && VALID_FONTS.has(raw.fontFamily)
        ? (raw.fontFamily as ReaderFontFamily)
        : DEFAULT_READER_SETTINGS.fontFamily,
    fontSize:
      typeof raw.fontSize === 'number' && Number.isFinite(raw.fontSize)
        ? Math.max(14, Math.min(26, raw.fontSize))
        : DEFAULT_READER_SETTINGS.fontSize,
    lineHeight:
      typeof raw.lineHeight === 'number' && Number.isFinite(raw.lineHeight)
        ? Math.max(1.4, Math.min(2.0, raw.lineHeight))
        : DEFAULT_READER_SETTINGS.lineHeight,
    maxWidth:
      typeof raw.maxWidth === 'string' && VALID_MEASURES.has(raw.maxWidth)
        ? (raw.maxWidth as ReaderMeasure)
        : DEFAULT_READER_SETTINGS.maxWidth,
    scanSpread:
      raw.scanSpread === 'double' || raw.scanSpread === 'single'
        ? raw.scanSpread
        : DEFAULT_READER_SETTINGS.scanSpread,
  };
}

export function parseAndValidateBackup(rawText: string): BackupPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Malformed JSON file');
  }

  if (!isRecord(parsed)) {
    throw new Error('Backup root must be a JSON object');
  }
  if (
    typeof parsed.schemaVersion !== 'number' ||
    !Number.isInteger(parsed.schemaVersion) ||
    parsed.schemaVersion < 1 ||
    parsed.schemaVersion > BACKUP_SCHEMA_VERSION
  ) {
    throw new Error('Unsupported backup schemaVersion');
  }
  if (typeof parsed.exportedAt !== 'string' || !parsed.exportedAt.trim()) {
    throw new Error('Missing exportedAt timestamp');
  }
  if (!Array.isArray(parsed.shelfBooks)) {
    throw new Error('Missing shelfBooks array');
  }
  if (!Array.isArray(parsed.progress)) {
    throw new Error('Missing progress array');
  }
  if (!Array.isArray(parsed.annotations)) {
    throw new Error('Missing annotations array');
  }

  return {
    schemaVersion: parsed.schemaVersion,
    exportedAt: parsed.exportedAt,
    shelfBooks: parsed.shelfBooks.map((item, idx) => validateShelfBook(item, idx)),
    progress: parsed.progress.map((item, idx) => validateProgress(item, idx)),
    annotations: parsed.annotations.map((item, idx) => validateAnnotation(item, idx)),
    settings: validateSettings(parsed.settings),
  };
}

export async function buildBackupPayload(): Promise<BackupPayload> {
  const [shelfBooks, progress, annotations, settings] = await Promise.all([
    db.shelfBooks.toArray(),
    db.progress.toArray(),
    db.annotations.toArray(),
    db.settings.get('reader'),
  ]);

  return {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    shelfBooks,
    progress,
    annotations,
    settings: settings ?? null,
  };
}

export async function exportBackupJson(): Promise<void> {
  const payload = await buildBackupPayload();
  const dateStamp = new Date().toISOString().slice(0, 10);
  downloadTextFile(
    `nakamoto-backup-${dateStamp}.json`,
    JSON.stringify(payload, null, 2),
    'application/json;charset=utf-8',
  );
}

export async function importBackupPayload(
  payload: BackupPayload,
  mode: BackupImportMode,
): Promise<BackupImportSummary> {
  await db.transaction(
    'rw',
    [db.shelfBooks, db.progress, db.annotations, db.settings],
    async () => {
      if (mode === 'replace') {
        await Promise.all([
          db.shelfBooks.clear(),
          db.progress.clear(),
          db.annotations.clear(),
          db.settings.clear(),
        ]);

        if (payload.shelfBooks.length > 0) {
          await db.shelfBooks.bulkPut(payload.shelfBooks);
        }
        if (payload.progress.length > 0) {
          await db.progress.bulkPut(payload.progress);
        }
        if (payload.annotations.length > 0) {
          const cleanAnnotations = payload.annotations.map(({ id: _omit, ...rest }) => rest);
          await db.annotations.bulkAdd(cleanAnnotations);
        }
        if (payload.settings) {
          await db.settings.put(payload.settings);
        }
        return;
      }

      // Merge mode: preserve whichever record has the newer `updatedAt`.
      const [existingShelf, existingProgress, existingAnnotations, existingSettings] =
        await Promise.all([
          db.shelfBooks.toArray(),
          db.progress.toArray(),
          db.annotations.toArray(),
          db.settings.get('reader'),
        ]);

      const shelfByOcaid = new Map(existingShelf.map((item) => [item.ocaid, item]));
      for (const incoming of payload.shelfBooks) {
        const current = shelfByOcaid.get(incoming.ocaid);
        if (!current) {
          await db.shelfBooks.put(incoming);
        } else if (incoming.updatedAt >= current.updatedAt) {
          await db.shelfBooks.put({
            ...incoming,
            addedAt: Math.min(current.addedAt, incoming.addedAt),
          });
        }
      }

      const progressByOcaid = new Map(existingProgress.map((item) => [item.ocaid, item]));
      for (const incoming of payload.progress) {
        const current = progressByOcaid.get(incoming.ocaid);
        if (!current || incoming.updatedAt >= current.updatedAt) {
          await db.progress.put(incoming);
        }
      }

      const annotationKey = (a: Pick<Annotation, 'ocaid' | 'mode' | 'location' | 'quote'>) =>
        `${a.ocaid}::${a.mode}::${a.location}::${a.quote}`;
      const existingAnnMap = new Map(
        existingAnnotations.map((item) => [annotationKey(item), item]),
      );

      for (const incoming of payload.annotations) {
        const key = annotationKey(incoming);
        const match = existingAnnMap.get(key);
        if (!match) {
          const { id: _omit, ...clean } = incoming;
          await db.annotations.add(clean);
        } else if (match.id !== undefined && incoming.updatedAt > match.updatedAt) {
          await db.annotations.update(match.id, {
            note: incoming.note,
            color: incoming.color,
            updatedAt: incoming.updatedAt,
          });
        }
      }

      if (!existingSettings && payload.settings) {
        await db.settings.put(payload.settings);
      }
    },
  );

  return {
    booksCount: payload.shelfBooks.length,
    progressCount: payload.progress.length,
    annotationsCount: payload.annotations.length,
  };
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export function buildBookNotesMarkdown(params: {
  title: string;
  authors: string[];
  ocaid: string;
  annotations: Annotation[];
  locale: Locale;
}): string {
  const { title, authors, ocaid, annotations, locale } = params;
  const heading = locale === 'en' ? 'Highlights & Notes' : 'Highlight & Catatan';
  const authorLabel = locale === 'en' ? 'Authors' : 'Penulis';
  const sourceLabel = locale === 'en' ? 'Source' : 'Sumber';
  const exportedLabel = locale === 'en' ? 'Exported' : 'Diekspor';
  const noteLabel = locale === 'en' ? 'Note' : 'Catatan';

  const lines: string[] = [
    `# ${title} — ${heading}`,
    '',
    `- **${authorLabel}:** ${authors.length > 0 ? authors.join(', ') : '-'}`,
    `- **${sourceLabel}:** ${getArchiveDetailsUrl(ocaid)}`,
    `- **${exportedLabel}:** ${new Date().toISOString()}`,
    '',
    '---',
    '',
  ];

  for (const item of annotations) {
    lines.push(`### [${item.color.toUpperCase()}] ${item.mode.toUpperCase()} (${item.location})`);
    lines.push('');
    if (item.quote.trim()) {
      lines.push(`> ${item.quote.trim().replace(/\n+/g, '\n> ')}`);
      lines.push('');
    }
    if (item.note.trim()) {
      lines.push(`**${noteLabel}:** ${item.note.trim()}`);
      lines.push('');
    }
    lines.push('---');
    lines.push('');
  }

  return lines.join('\n');
}

export function buildAllNotesMarkdown(params: {
  annotations: Annotation[];
  shelfBooks: ShelfBook[];
  curatedBooks?: CuratedBook[];
  locale: Locale;
}): string {
  const { annotations, shelfBooks, curatedBooks = [], locale } = params;
  const shelfMap = new Map(shelfBooks.map((b) => [b.ocaid, b]));
  const curatedMap = new Map(curatedBooks.map((b) => [b.ocaid, b]));

  const grouped = new Map<string, Annotation[]>();
  for (const ann of annotations) {
    const bucket = grouped.get(ann.ocaid) ?? [];
    bucket.push(ann);
    grouped.set(ann.ocaid, bucket);
  }

  const titleHeading =
    locale === 'en' ? 'Nakamoto — All Highlights & Notes' : 'Nakamoto — Semua Highlight & Catatan';
  const authorLabel = locale === 'en' ? 'Authors' : 'Penulis';
  const sourceLabel = locale === 'en' ? 'Source' : 'Sumber';
  const noteLabel = locale === 'en' ? 'Note' : 'Catatan';

  const sections: string[] = [`# ${titleHeading}`, ''];

  for (const [ocaid, items] of grouped.entries()) {
    const shelf = shelfMap.get(ocaid);
    const curated = curatedMap.get(ocaid);
    const title = shelf?.title ?? curated?.title ?? ocaid;
    const authors = shelf?.authors ?? curated?.authors ?? [];

    sections.push(`## ${title}`);
    sections.push('');
    sections.push(`- **${authorLabel}:** ${authors.length > 0 ? authors.join(', ') : '-'}`);
    sections.push(`- **${sourceLabel}:** ${getArchiveDetailsUrl(ocaid)}`);
    sections.push('');

    for (const item of items) {
      sections.push(`### [${item.color.toUpperCase()}] ${item.mode.toUpperCase()} (${item.location})`);
      sections.push('');
      if (item.quote.trim()) {
        sections.push(`> ${item.quote.trim().replace(/\n+/g, '\n> ')}`);
        sections.push('');
      }
      if (item.note.trim()) {
        sections.push(`**${noteLabel}:** ${item.note.trim()}`);
        sections.push('');
      }
    }

    sections.push('---');
    sections.push('');
  }

  return sections.join('\n');
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function exportBookNotesToMarkdown(params: {
  title: string;
  authors: string[];
  ocaid: string;
  annotations: Annotation[];
  locale: Locale;
}): void {
  const markdown = buildBookNotesMarkdown(params);
  const slug = slugify(params.title) || params.ocaid;
  downloadTextFile(`nakamoto-notes-${slug}.md`, markdown, 'text/markdown;charset=utf-8');
}

export function exportAllNotesToMarkdown(params: {
  annotations: Annotation[];
  shelfBooks: ShelfBook[];
  curatedBooks?: CuratedBook[];
  locale: Locale;
}): void {
  const markdown = buildAllNotesMarkdown(params);
  const dateStamp = new Date().toISOString().slice(0, 10);
  downloadTextFile(`nakamoto-notes-all-${dateStamp}.md`, markdown, 'text/markdown;charset=utf-8');
}
