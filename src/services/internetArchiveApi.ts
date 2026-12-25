import type { VerifiedAsset } from '../types/book';

interface IaFileEntry {
  name?: string;
  format?: string;
  private?: string;
}

interface IaItemMetadata {
  title?: string | string[];
  creator?: string | string[];
  date?: string | string[];
  year?: string | string[];
  description?: string | string[];
  subject?: string | string[];
  language?: string | string[];
  collection?: string | string[];
  'access-restricted-item'?: string;
}

interface IaMetadataResponse {
  is_dark?: boolean;
  metadata?: IaItemMetadata;
  files?: IaFileEntry[];
}

function toStringArray(value: string | string[] | undefined): string[] {
  if (!value) {
    return [];
  }
  if (Array.isArray(value)) {
    return value
      .filter((entry): entry is string => typeof entry === 'string')
      .map((entry) => entry.trim())
      .filter(Boolean);
  }
  return typeof value === 'string' && value.trim() ? [value.trim()] : [];
}

function toSingleString(value: string | string[] | undefined): string | null {
  const list = toStringArray(value);
  return list[0] ?? null;
}

function parseYear(meta: IaItemMetadata): number | null {
  const raw = toSingleString(meta.year) ?? toSingleString(meta.date);
  if (!raw) {
    return null;
  }
  const match = raw.match(/\b(\d{4})\b/);
  if (!match || !match[1]) {
    return null;
  }
  const parsed = Number.parseInt(match[1], 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function stripHtmlTags(raw: string): string {
  return raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

export function getArchiveDetailsUrl(ocaid: string): string {
  return `https://archive.org/details/${encodeURIComponent(ocaid)}`;
}

/**
 * Direct browser download URL (strictly for external `<a href>` links, never JS `fetch()`).
 */
export function getArchiveDownloadUrl(ocaid: string, fileName: string): string {
  return `https://archive.org/download/${encodeURIComponent(ocaid)}/${encodeURIComponent(fileName)}`;
}

/**
 * CORS-safe URL for programmatic EPUB loading in `epubjs`.
 */
export function getArchiveCorsUrl(ocaid: string, fileName: string): string {
  return `https://archive.org/cors/${encodeURIComponent(ocaid)}/${encodeURIComponent(fileName)}`;
}

export function getIiifManifestUrl(ocaid: string): string {
  return `https://iiif.archive.org/iiif/${encodeURIComponent(ocaid)}/manifest.json`;
}

/**
 * Verifies an Internet Archive item (`ocaid`) on demand via plain `GET`.
 * Rejects dark items, access-restricted items, and private files.
 */
export async function verifyInternetArchiveBook(
  ocaid: string,
  signal?: AbortSignal,
): Promise<VerifiedAsset> {
  const url = `https://archive.org/metadata/${encodeURIComponent(ocaid)}`;
  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`Internet Archive metadata failed (${response.status})`);
  }

  const data = (await response.json()) as IaMetadataResponse;
  const meta = data.metadata ?? {};
  const collections = toStringArray(meta.collection);

  const isDark = data.is_dark === true;
  const isAccessRestricted = meta['access-restricted-item'] === 'true';
  const isBorrowCollection =
    collections.includes('inlibrary') || collections.includes('printdisabled');

  const rawDescription = toSingleString(meta.description);
  const title = toSingleString(meta.title) ?? ocaid;
  const authors = toStringArray(meta.creator);
  const year = parseYear(meta);
  const subjects = toStringArray(meta.subject);
  const language = toStringArray(meta.language);

  if (isDark || isAccessRestricted || isBorrowCollection || !data.metadata) {
    return {
      ocaid,
      title,
      authors,
      year,
      coverId: null,
      description: rawDescription ? stripHtmlTags(rawDescription) : null,
      subjects,
      language,
      epubFile: null,
      pdfFile: null,
      hasIiif: false,
      isPublic: false,
    };
  }

  const files = Array.isArray(data.files) ? data.files : [];
  const publicFiles = files.filter(
    (file): file is IaFileEntry & { name: string } =>
      Boolean(file) && file.private !== 'true' && typeof file.name === 'string',
  );

  const epubFile =
    publicFiles.find((file) => file.name.toLowerCase().endsWith('.epub'))?.name ?? null;
  const pdfFile =
    publicFiles.find((file) => file.name.toLowerCase().endsWith('.pdf'))?.name ?? null;

  let hasIiif = publicFiles.some(
    (file) =>
      file.name.endsWith('_scandata.xml') ||
      file.name.endsWith('_jp2.zip') ||
      file.name.endsWith('_djvu.xml') ||
      file.format === 'Single Page Processed JP2 ZIP',
  );

  if (!hasIiif) {
    try {
      const iiifResponse = await fetch(getIiifManifestUrl(ocaid), {
        method: 'HEAD',
        signal,
      });
      hasIiif = iiifResponse.ok;
    } catch {
      hasIiif = false;
    }
  }

  const isPublic = Boolean(epubFile) || hasIiif;

  return {
    ocaid,
    title,
    authors,
    year,
    coverId: null,
    description: rawDescription ? stripHtmlTags(rawDescription) : null,
    subjects,
    language,
    epubFile,
    pdfFile,
    hasIiif,
    isPublic,
  };
}
