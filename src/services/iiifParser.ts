import { DEFAULT_CACHE_TTL_MS, getCached, setCached } from '../db/cacheRepo';
import { getIiifManifestUrl } from './internetArchiveApi';

export interface IiifPage {
  index: number;
  pageNumber: number;
  label: string;
  standardUrl: string;
  zoomUrl: string;
}

export interface PeekInsideThumbnail {
  pageNumber: number;
  label: string;
  thumbnailUrl: string;
}

export interface IiifManifestData {
  pages: IiifPage[];
}

interface IiifServiceRef {
  id?: string;
  '@id'?: string;
}

interface IiifV2Canvas {
  label?: unknown;
  images?: Array<{
    resource?: {
      '@id'?: string;
      service?: IiifServiceRef | IiifServiceRef[];
    };
  }>;
}

interface IiifV3Body {
  id?: string;
  service?: IiifServiceRef | IiifServiceRef[];
}

interface IiifV3Canvas {
  label?: unknown;
  items?: Array<{
    items?: Array<{
      body?: IiifV3Body | IiifV3Body[];
    }>;
  }>;
}

interface RawIiifManifest {
  sequences?: Array<{
    canvases?: IiifV2Canvas[];
  }>;
  items?: IiifV3Canvas[];
}

function toHttpsUrl(url: string): string {
  return url.startsWith('http://') ? `https://${url.slice(7)}` : url;
}

function extractLabel(rawLabel: unknown, fallbackIndex: number): string {
  if (typeof rawLabel === 'string' && rawLabel.trim()) {
    return rawLabel.trim();
  }
  if (typeof rawLabel === 'number') {
    return String(rawLabel);
  }
  if (rawLabel && typeof rawLabel === 'object') {
    const record = rawLabel as Record<string, unknown>;
    if (typeof record['@value'] === 'string' && record['@value'].trim()) {
      return record['@value'].trim();
    }
    for (const val of Object.values(record)) {
      if (Array.isArray(val) && typeof val[0] === 'string' && val[0].trim()) {
        return val[0].trim();
      }
      if (typeof val === 'string' && val.trim()) {
        return val.trim();
      }
    }
  }
  return String(fallbackIndex + 1);
}

function extractServiceBase(service: IiifServiceRef | IiifServiceRef[] | undefined): string | null {
  if (!service) {
    return null;
  }
  const first = Array.isArray(service) ? service[0] : service;
  const raw = first?.id ?? first?.['@id'];
  if (!raw || typeof raw !== 'string') {
    return null;
  }
  return toHttpsUrl(raw).replace(/\/+$/, '');
}

function buildPageUrls(
  serviceBase: string | null,
  fallbackUrl: string | null,
): { standardUrl: string; zoomUrl: string } | null {
  if (serviceBase) {
    return {
      standardUrl: `${serviceBase}/full/1200,/0/default.jpg`,
      zoomUrl: `${serviceBase}/full/2000,/0/default.jpg`,
    };
  }
  if (fallbackUrl) {
    const httpsFallback = toHttpsUrl(fallbackUrl);
    return {
      standardUrl: httpsFallback,
      zoomUrl: httpsFallback,
    };
  }
  return null;
}

/**
 * Fetches and normalizes IIIF Presentation API v2 (`sequences[0].canvases`)
 * and v3 (`items`) manifests from Internet Archive into ordered page URLs.
 */
export async function parseIiifManifest(
  ocaid: string,
  signal?: AbortSignal,
): Promise<IiifManifestData> {
  const url = getIiifManifestUrl(ocaid);
  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`IIIF manifest failed (${response.status})`);
  }

  const manifest = (await response.json()) as RawIiifManifest;
  const pages: IiifPage[] = [];

  const v2Canvases = manifest.sequences?.[0]?.canvases;
  if (Array.isArray(v2Canvases) && v2Canvases.length > 0) {
    v2Canvases.forEach((canvas, idx) => {
      const resource = canvas.images?.[0]?.resource;
      const serviceBase = extractServiceBase(resource?.service);
      const fallbackUrl = typeof resource?.['@id'] === 'string' ? resource['@id'] : null;
      const urls = buildPageUrls(serviceBase, fallbackUrl);
      if (urls) {
        pages.push({
          index: pages.length,
          pageNumber: pages.length + 1,
          label: extractLabel(canvas.label, idx),
          standardUrl: urls.standardUrl,
          zoomUrl: urls.zoomUrl,
        });
      }
    });
  } else if (Array.isArray(manifest.items) && manifest.items.length > 0) {
    manifest.items.forEach((canvas, idx) => {
      const rawBody = canvas.items?.[0]?.items?.[0]?.body;
      const body = Array.isArray(rawBody) ? rawBody[0] : rawBody;
      const serviceBase = extractServiceBase(body?.service);
      const fallbackUrl = typeof body?.id === 'string' ? body.id : null;
      const urls = buildPageUrls(serviceBase, fallbackUrl);
      if (urls) {
        pages.push({
          index: pages.length,
          pageNumber: pages.length + 1,
          label: extractLabel(canvas.label, idx),
          standardUrl: urls.standardUrl,
          zoomUrl: urls.zoomUrl,
        });
      }
    });
  }

  if (pages.length === 0) {
    throw new Error('IIIF manifest contains no readable pages');
  }

  return { pages };
}

function toPeekThumbnailUrl(standardUrl: string): string {
  if (standardUrl.includes('/full/1200,/0/default.jpg')) {
    return standardUrl.replace('/full/1200,/0/default.jpg', '/full/320,/0/default.jpg');
  }
  return standardUrl;
}

/**
 * Fetches up to `count` opening page thumbnails (`/full/320,/0/default.jpg`)
 * with 24h IndexedDB caching. Fails silently (returns `[]`) on any error.
 */
export async function getPeekInsideThumbnails(
  ocaid: string,
  count: number = 4,
  signal?: AbortSignal,
): Promise<PeekInsideThumbnail[]> {
  if (!ocaid || count <= 0) {
    return [];
  }

  const cacheKey = `iiif_peek:${ocaid}:${count}`;
  try {
    const cached = await getCached<PeekInsideThumbnail[]>(cacheKey).catch(() => null);
    if (cached) {
      return cached;
    }

    const manifest = await parseIiifManifest(ocaid, signal);
    const thumbnails = manifest.pages.slice(0, count).map((page) => ({
      pageNumber: page.pageNumber,
      label: page.label,
      thumbnailUrl: toPeekThumbnailUrl(page.standardUrl),
    }));

    setCached(cacheKey, thumbnails, DEFAULT_CACHE_TTL_MS).catch(() => {
      // Ignore cache write errors in restricted browsing modes.
    });

    return thumbnails;
  } catch {
    return [];
  }
}
