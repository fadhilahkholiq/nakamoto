import JSZip from 'jszip';
import { getCached, setCached } from '../db/cacheRepo';

const EPUB_CACHE_NAME = 'susunan-epub-v1';
const EPUB_LOCATIONS_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface EpubDownloadProgress {
  loadedBytes: number;
  totalBytes: number | null;
  fromCache: boolean;
}

/**
 * Fetches an EPUB binary from `Archive.org /cors/` with browser Cache API caching
 * and streaming download progress updates. Falls back cleanly to direct fetch
 * when Cache API is unavailable (e.g. restricted private contexts).
 */
export async function fetchEpubBufferWithCache(
  corsUrl: string,
  signal?: AbortSignal,
  onProgress?: (progress: EpubDownloadProgress) => void,
): Promise<ArrayBuffer> {
  const canUseCache = typeof window !== 'undefined' && 'caches' in window;

  if (canUseCache) {
    try {
      const cache = await window.caches.open(EPUB_CACHE_NAME);
      const cachedResponse = await cache.match(corsUrl);
      if (cachedResponse && cachedResponse.ok) {
        const buffer = await cachedResponse.arrayBuffer();
        if (buffer.byteLength > 0) {
          onProgress?.({
            loadedBytes: buffer.byteLength,
            totalBytes: buffer.byteLength,
            fromCache: true,
          });
          return buffer;
        }
      }
    } catch {
      // Cache API unavailable or blocked; fall back to network fetch.
    }
  }

  const response = await fetch(corsUrl, { signal });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const contentLengthHeader = response.headers.get('Content-Length');
  const totalBytes =
    contentLengthHeader && /^\d+$/.test(contentLengthHeader)
      ? Number.parseInt(contentLengthHeader, 10)
      : null;

  let buffer: ArrayBuffer;
  if (response.body) {
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let loadedBytes = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      if (value) {
        chunks.push(value);
        loadedBytes += value.byteLength;
        onProgress?.({ loadedBytes, totalBytes, fromCache: false });
      }
    }

    const merged = new Uint8Array(loadedBytes);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    buffer = merged.buffer;
  } else {
    buffer = await response.arrayBuffer();
    onProgress?.({
      loadedBytes: buffer.byteLength,
      totalBytes: totalBytes ?? buffer.byteLength,
      fromCache: false,
    });
  }

  if (canUseCache && buffer.byteLength > 0 && !signal?.aborted) {
    try {
      const cache = await window.caches.open(EPUB_CACHE_NAME);
      await cache.put(
        corsUrl,
        new Response(buffer.slice(0), {
          status: 200,
          headers: {
            'Content-Type': 'application/epub+zip',
            'Content-Length': String(buffer.byteLength),
          },
        }),
      );
    } catch {
      // Ignore quota or private-mode cache write errors.
    }
  }

  return buffer;
}

function locationsCacheKey(ocaid: string, epubFile: string): string {
  return `epub_loc:${ocaid}:${epubFile}`;
}

export async function getCachedEpubLocations(
  ocaid: string,
  epubFile: string,
): Promise<string | null> {
  if (!ocaid || !epubFile) {
    return null;
  }
  return getCached<string>(locationsCacheKey(ocaid, epubFile)).catch(() => null);
}

export async function saveCachedEpubLocations(
  ocaid: string,
  epubFile: string,
  locationsJson: string,
): Promise<void> {
  if (!ocaid || !epubFile || !locationsJson) {
    return;
  }
  await setCached(
    locationsCacheKey(ocaid, epubFile),
    locationsJson,
    EPUB_LOCATIONS_TTL_MS,
  ).catch(() => {
    // Ignore cache persistence errors.
  });
}

/**
 * Strips orphan spine `<itemref>` entries whose `idref` does not resolve to an
 * existing file in the manifest/ZIP (common in Internet Archive Ebook-lib EPUBs).
 */
export async function sanitizeEpubBuffer(buffer: ArrayBuffer): Promise<ArrayBuffer> {
  const zip = await JSZip.loadAsync(buffer);
  const containerFile = zip.file('META-INF/container.xml');
  if (!containerFile) {
    return buffer;
  }

  const containerXml = await containerFile.async('string');
  const parser = new DOMParser();
  const containerDoc = parser.parseFromString(containerXml, 'application/xml');
  const rootfileEl = containerDoc.getElementsByTagName('rootfile')[0];
  const rawOpfPath = rootfileEl?.getAttribute('full-path')?.replace(/^\/+/, '');
  if (!rawOpfPath) {
    return buffer;
  }

  const opfFile = zip.file(rawOpfPath);
  if (!opfFile) {
    return buffer;
  }

  const opfDir = rawOpfPath.includes('/')
    ? rawOpfPath.slice(0, rawOpfPath.lastIndexOf('/') + 1)
    : '';
  const opfXml = await opfFile.async('string');
  const opfDoc = parser.parseFromString(opfXml, 'application/xml');

  const manifestItems = Array.from(opfDoc.getElementsByTagName('item'));
  const validManifestIds = new Set<string>();
  for (const item of manifestItems) {
    const id = item.getAttribute('id');
    const href = item.getAttribute('href');
    if (!id || !href) {
      continue;
    }
    const cleanHref = href.split('#')[0];
    const resolvedPath = `${opfDir}${cleanHref}`.replace(/^\.\//, '');
    let decodedPath = resolvedPath;
    try {
      decodedPath = decodeURIComponent(resolvedPath);
    } catch {
      // Keep raw resolvedPath if percent-encoding is malformed.
    }
    if (zip.file(resolvedPath) || zip.file(decodedPath)) {
      validManifestIds.add(id);
    }
  }

  const spineEl = opfDoc.getElementsByTagName('spine')[0];
  if (!spineEl) {
    return buffer;
  }

  let modified = false;
  const itemrefs = Array.from(spineEl.getElementsByTagName('itemref'));
  for (const itemref of itemrefs) {
    const idref = itemref.getAttribute('idref');
    if (!idref || !validManifestIds.has(idref)) {
      spineEl.removeChild(itemref);
      modified = true;
    }
  }

  const remaining = spineEl.getElementsByTagName('itemref').length;
  if (remaining === 0) {
    throw new Error('No renderable spine items remain in EPUB');
  }

  if (!modified) {
    return buffer;
  }

  const updatedOpf = new XMLSerializer().serializeToString(opfDoc);
  zip.file(rawOpfPath, updatedOpf);
  return zip.generateAsync({ type: 'arraybuffer', compression: 'STORE' });
}
