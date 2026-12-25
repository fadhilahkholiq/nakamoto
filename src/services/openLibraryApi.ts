import { DEFAULT_CACHE_TTL_MS, getCached, setCached } from '../db/cacheRepo';
import type { AuthorProfile, SearchResult } from '../types/book';

interface OpenLibrarySearchResponse {
  numFound?: number;
  docs?: SearchResult[];
}

interface OpenLibraryWorkResponse {
  description?: string | { value?: string };
  subjects?: string[];
}

interface OpenLibraryAuthorResponse {
  name?: string;
  birth_date?: string;
  death_date?: string;
  bio?: string | { value?: string };
}

export function getOpenLibraryCoverUrl(coverId: number, size: 'M' | 'L' = 'M'): string {
  return `https://covers.openlibrary.org/b/id/${coverId}-${size}.jpg`;
}

export function getArchiveThumbnailUrl(ocaid: string): string {
  return `https://archive.org/services/img/${encodeURIComponent(ocaid)}`;
}

export function getOpenLibraryWorkUrl(workKey: string): string {
  const normalized = workKey.startsWith('/') ? workKey : `/${workKey}`;
  return `https://openlibrary.org${normalized}`;
}

/**
 * Queries Open Library Search API enforcing `ebook_access:public`.
 * Uses plain GET with zero custom headers to satisfy browser CORS.
 */
export async function searchOpenLibrary(
  query: string,
  signal?: AbortSignal,
): Promise<SearchResult[]> {
  const trimmed = query.trim();
  if (!trimmed) {
    return [];
  }

  const encodedQuery = encodeURIComponent(trimmed);
  const url =
    `https://openlibrary.org/search.json?q=${encodedQuery}+ebook_access:public` +
    `&fields=key,title,author_name,first_publish_year,cover_i,ia,language,ebook_access&limit=20`;

  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`Open Library search failed (${response.status})`);
  }

  const data = (await response.json()) as OpenLibrarySearchResponse;
  const docs = Array.isArray(data.docs) ? data.docs : [];

  return docs.filter(
    (doc) =>
      doc.ebook_access === 'public' &&
      Array.isArray(doc.ia) &&
      doc.ia.length > 0 &&
      typeof doc.title === 'string' &&
      doc.title.trim().length > 0,
  );
}

/**
 * Fetches work details (e.g. description) from Open Library using mandatory `.json` suffix.
 * Uses plain GET with zero custom headers.
 */
export async function fetchOpenLibraryWorkDescription(
  workKey: string,
  signal?: AbortSignal,
): Promise<string | null> {
  if (!workKey || !workKey.startsWith('/works/')) {
    return null;
  }

  const cleanKey = workKey.replace(/\.json$/, '');
  const url = `https://openlibrary.org${cleanKey}.json`;

  const response = await fetch(url, { signal });
  if (!response.ok) {
    return null;
  }

  const data = (await response.json()) as OpenLibraryWorkResponse;
  if (typeof data.description === 'string') {
    return data.description.trim() || null;
  }
  if (data.description && typeof data.description.value === 'string') {
    return data.description.value.trim() || null;
  }
  return null;
}

/**
 * Looks up author keys for a live-search book via Open Library Search `.json`.
 * Cached 24h in IndexedDB; uses plain GET without custom headers.
 */
export async function lookupAuthorKeysByOcaid(
  ocaid: string,
  signal?: AbortSignal,
): Promise<string[]> {
  if (!ocaid) {
    return [];
  }
  const cacheKey = `ol_author_keys:${ocaid}`;
  const cached = await getCached<string[]>(cacheKey).catch(() => null);
  if (cached) {
    return cached;
  }

  const url =
    `https://openlibrary.org/search.json?q=ia:${encodeURIComponent(ocaid)}` +
    `&fields=author_key&limit=1`;
  const response = await fetch(url, { signal });
  if (!response.ok) {
    return [];
  }

  const data = (await response.json()) as {
    docs?: Array<{ author_key?: string[] }>;
  };
  const rawKeys = data.docs?.[0]?.author_key ?? [];
  const normalized = rawKeys
    .filter((key): key is string => typeof key === 'string' && key.trim().length > 0)
    .map((key) => (key.startsWith('/authors/') ? key : `/authors/${key}`));

  setCached(cacheKey, normalized, DEFAULT_CACHE_TTL_MS).catch(() => {
    // Ignore cache persistence errors.
  });

  return normalized;
}

/**
 * Fetches an author profile from `https://openlibrary.org/authors/{id}.json`
 * with 24h IndexedDB caching and plain GET without custom headers.
 */
export async function fetchOpenLibraryAuthor(
  authorKey: string,
  signal?: AbortSignal,
): Promise<AuthorProfile | null> {
  if (!authorKey) {
    return null;
  }
  const normalizedKey = authorKey.startsWith('/authors/')
    ? authorKey.replace(/\.json$/, '')
    : `/authors/${authorKey.replace(/\.json$/, '')}`;

  const cacheKey = `ol_author:${normalizedKey}`;
  const cached = await getCached<AuthorProfile>(cacheKey).catch(() => null);
  if (cached) {
    return cached;
  }

  const url = `https://openlibrary.org${normalizedKey}.json`;
  const response = await fetch(url, { signal });
  if (!response.ok) {
    return null;
  }

  const data = (await response.json()) as OpenLibraryAuthorResponse;
  if (typeof data.name !== 'string' || !data.name.trim()) {
    return null;
  }

  const rawBio =
    typeof data.bio === 'string'
      ? data.bio
      : data.bio && typeof data.bio.value === 'string'
        ? data.bio.value
        : null;
  const cleanBio = rawBio
    ? rawBio
        .replace(/<[^>]+>/g, ' ')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/\(\s*\[?Source\]?(?:\[[^\]]+\])?\.?\s*\)/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 420)
    : null;

  const profile: AuthorProfile = {
    key: normalizedKey,
    name: data.name.trim(),
    birth_date:
      typeof data.birth_date === 'string' && data.birth_date.trim()
        ? data.birth_date.trim()
        : null,
    death_date:
      typeof data.death_date === 'string' && data.death_date.trim()
        ? data.death_date.trim()
        : null,
    bio: cleanBio,
  };

  setCached(cacheKey, profile, DEFAULT_CACHE_TTL_MS).catch(() => {
    // Ignore cache persistence errors.
  });

  return profile;
}

export interface SubjectBrowsePage {
  books: SearchResult[];
  hasMore: boolean;
  numFound: number;
}

const SUBJECT_PAGE_LIMIT = 20;

/**
 * Browses public-domain Open Library books by subject via `/search.json`
 * (`ebook_access:public`). Avoids the Subjects endpoint because it mixes borrowable books.
 * Caches each `(subjectQuery, page)` pair for 24h in IndexedDB `apiCache`.
 */
export async function searchBooksBySubject(
  subjectQuery: string,
  page: number = 1,
  signal?: AbortSignal,
): Promise<SubjectBrowsePage> {
  const trimmed = subjectQuery.trim();
  const safePage = Math.max(1, Math.floor(page));
  if (!trimmed) {
    return { books: [], hasMore: false, numFound: 0 };
  }

  const normalizedKey = trimmed.toLowerCase().replace(/\s+/g, ' ');
  const cacheKey = `ol_subject:${normalizedKey}:p${safePage}`;
  const cached = await getCached<SubjectBrowsePage>(cacheKey).catch(() => null);
  if (cached) {
    return cached;
  }

  const encodedSubject = encodeURIComponent(trimmed);
  const url =
    `https://openlibrary.org/search.json?q=subject:%22${encodedSubject}%22+ebook_access:public` +
    `&sort=readinglog&limit=${SUBJECT_PAGE_LIMIT}&page=${safePage}` +
    `&fields=key,title,author_name,first_publish_year,cover_i,ia,language,ebook_access`;

  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`Open Library subject search failed (${response.status})`);
  }

  const data = (await response.json()) as OpenLibrarySearchResponse;
  const rawDocs = Array.isArray(data.docs) ? data.docs : [];
  const numFound = typeof data.numFound === 'number' ? data.numFound : rawDocs.length;

  const filteredBooks = rawDocs.filter(
    (doc) =>
      doc.ebook_access === 'public' &&
      Array.isArray(doc.ia) &&
      doc.ia.length > 0 &&
      typeof doc.title === 'string' &&
      doc.title.trim().length > 0,
  );

  const result: SubjectBrowsePage = {
    books: filteredBooks,
    hasMore: rawDocs.length === SUBJECT_PAGE_LIMIT && safePage * SUBJECT_PAGE_LIMIT < numFound,
    numFound,
  };

  setCached(cacheKey, result, DEFAULT_CACHE_TTL_MS).catch(() => {
    // Ignore cache persistence errors.
  });

  return result;
}
