import { TAXONOMY_CATEGORIES } from '../constants/taxonomy';
import type {
  AuthorProfile,
  CuratedBook,
  CuratedCatalog,
  CuratedCollection,
  ReadingPath,
  ReadingPathsCatalog,
  SearchResult,
} from '../types/book';

let cachedCatalog: CuratedCatalog | null = null;
let inFlightCatalogPromise: Promise<CuratedCatalog> | null = null;

let cachedPaths: ReadingPathsCatalog | null = null;
let inFlightPathsPromise: Promise<ReadingPathsCatalog> | null = null;

export function getCachedCuratedCatalog(): CuratedCatalog | null {
  return cachedCatalog;
}

export function getCachedReadingPaths(): ReadingPathsCatalog | null {
  return cachedPaths;
}

/**
 * Loads `/curated.json` once and memoizes it in memory.
 * Guarantees zero external API requests on homepage mount.
 */
export async function loadCuratedCatalog(signal?: AbortSignal): Promise<CuratedCatalog> {
  if (cachedCatalog) {
    return cachedCatalog;
  }

  if (!inFlightCatalogPromise) {
    inFlightCatalogPromise = fetch('/curated.json', { signal })
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Failed to load catalog (${res.status})`);
        }
        return res.json() as Promise<CuratedCatalog>;
      })
      .then((data) => {
        cachedCatalog = data;
        inFlightCatalogPromise = null;
        return data;
      })
      .catch((err: unknown) => {
        inFlightCatalogPromise = null;
        throw err;
      });
  }

  return inFlightCatalogPromise;
}

/**
 * Loads `/paths.json` once and memoizes it in memory.
 */
export async function loadReadingPaths(signal?: AbortSignal): Promise<ReadingPathsCatalog> {
  if (cachedPaths) {
    return cachedPaths;
  }

  if (!inFlightPathsPromise) {
    inFlightPathsPromise = fetch('/paths.json', { signal })
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Failed to load reading paths (${res.status})`);
        }
        return res.json() as Promise<ReadingPathsCatalog>;
      })
      .then((data) => {
        cachedPaths = data;
        inFlightPathsPromise = null;
        return data;
      })
      .catch((err: unknown) => {
        inFlightPathsPromise = null;
        throw err;
      });
  }

  return inFlightPathsPromise;
}

export async function findCuratedBook(
  ocaid: string,
  signal?: AbortSignal,
): Promise<CuratedBook | null> {
  if (!ocaid) {
    return null;
  }
  const catalog = await loadCuratedCatalog(signal);
  return catalog.books.find((book) => book.ocaid === ocaid) ?? null;
}

export async function getAuthorByKey(
  authorKey: string,
  signal?: AbortSignal,
): Promise<AuthorProfile | null> {
  if (!authorKey) {
    return null;
  }
  const catalog = await loadCuratedCatalog(signal);
  return catalog.authors?.[authorKey] ?? null;
}

export async function getBooksByAuthor(
  authorKey: string,
  signal?: AbortSignal,
): Promise<CuratedBook[]> {
  if (!authorKey) {
    return [];
  }
  const catalog = await loadCuratedCatalog(signal);
  return catalog.books.filter(
    (book) => Array.isArray(book.author_keys) && book.author_keys.includes(authorKey),
  );
}

export async function getCollectionById(
  collectionId: string,
  signal?: AbortSignal,
): Promise<CuratedCollection | null> {
  if (!collectionId) {
    return null;
  }
  const catalog = await loadCuratedCatalog(signal);
  return catalog.collections.find((collection) => collection.id === collectionId) ?? null;
}

export async function getReadingPathBySlug(
  slug: string,
  signal?: AbortSignal,
): Promise<ReadingPath | null> {
  if (!slug) {
    return null;
  }
  const catalog = await loadReadingPaths(signal);
  return catalog.paths.find((path) => path.slug === slug) ?? null;
}

export async function getReadingPathsForBook(
  ocaid: string,
  signal?: AbortSignal,
): Promise<ReadingPath[]> {
  if (!ocaid) {
    return [];
  }
  const catalog = await loadReadingPaths(signal);
  return catalog.paths.filter((path) =>
    path.steps.some((step) => step.ocaid === ocaid),
  );
}

/**
 * Pure client-side scoring for related books from a catalog array.
 */
export function selectRelatedBooks(
  target: Pick<CuratedBook, 'ocaid' | 'collection_ids' | 'subjects' | 'language' | 'era'>,
  allBooks: CuratedBook[],
  limit: number = 4,
): CuratedBook[] {
  const targetCollections = new Set(target.collection_ids);
  const targetSubjects = new Set(target.subjects.map((s) => s.toLowerCase()));
  const targetLang = target.language[0]?.toLowerCase() ?? null;

  const scored = allBooks
    .filter((candidate) => candidate.ocaid !== target.ocaid)
    .map((candidate) => {
      let score = 0;

      for (const colId of candidate.collection_ids) {
        if (targetCollections.has(colId)) {
          score += 3;
        }
      }

      for (const subj of candidate.subjects) {
        if (targetSubjects.has(subj.toLowerCase())) {
          score += 2;
        }
      }

      const candidateLang = candidate.language[0]?.toLowerCase() ?? null;
      if (targetLang && candidateLang && targetLang === candidateLang) {
        score += 1;
      }

      if (target.era !== 'unknown' && candidate.era === target.era) {
        score += 1;
      }

      return { book: candidate, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.book.title.localeCompare(b.book.title));

  return scored.slice(0, limit).map((entry) => entry.book);
}

export async function getAllCollections(
  signal?: AbortSignal,
): Promise<CuratedCollection[]> {
  try {
    const catalog = await loadCuratedCatalog(signal);
    if (Array.isArray(catalog.collections) && catalog.collections.length > 0) {
      return catalog.collections;
    }
  } catch {
    // Fall back to static taxonomy if catalog fetch fails or is aborted later.
  }
  return TAXONOMY_CATEGORIES;
}

export function matchCuratedBooksBySubject(
  books: CuratedBook[],
  query: string,
): CuratedBook[] {
  const normalized = query.trim().toLowerCase().replace(/-/g, ' ');
  if (!normalized) {
    return [];
  }
  const tokens = normalized.split(/\s+/).filter((token) => token.length > 1);
  const matched = new Map<string, CuratedBook>();

  for (const book of books) {
    if (matched.has(book.ocaid)) {
      continue;
    }
    const candidates = [
      ...book.subjects,
      ...(book.subject_places ?? []),
      ...(book.subject_times ?? []),
    ].map((entry) => entry.toLowerCase());

    const exactMatch = candidates.some(
      (candidate) =>
        candidate === normalized ||
        candidate.includes(normalized) ||
        normalized.includes(candidate),
    );

    const tokenMatch =
      !exactMatch &&
      tokens.length > 0 &&
      tokens.every((token) => candidates.some((candidate) => candidate.includes(token)));

    if (exactMatch || tokenMatch) {
      matched.set(book.ocaid, book);
    }
  }

  return Array.from(matched.values());
}

export async function getBooksBySubjectMatch(
  query: string,
  signal?: AbortSignal,
): Promise<CuratedBook[]> {
  const catalog = await loadCuratedCatalog(signal);
  return matchCuratedBooksBySubject(catalog.books, query);
}

export function dedupeSearchResultsByOcaid(
  results: SearchResult[],
  excludedOcaids: Set<string> = new Set(),
): Array<{ result: SearchResult; ocaid: string }> {
  const seen = new Set<string>(excludedOcaids);
  const unique: Array<{ result: SearchResult; ocaid: string }> = [];

  for (const item of results) {
    const firstOcaid = item.ia?.find((id) => typeof id === 'string' && id.trim().length > 0);
    if (!firstOcaid || seen.has(firstOcaid)) {
      continue;
    }
    seen.add(firstOcaid);
    unique.push({ result: item, ocaid: firstOcaid });
  }

  return unique;
}

export async function getRelatedBooks(
  book: Pick<CuratedBook, 'ocaid' | 'collection_ids' | 'subjects' | 'language' | 'era'>,
  limit: number = 4,
  signal?: AbortSignal,
): Promise<CuratedBook[]> {
  const catalog = await loadCuratedCatalog(signal);
  return selectRelatedBooks(book, catalog.books, limit);
}

export function clearCatalogMemoryCache(): void {
  cachedCatalog = null;
  inFlightCatalogPromise = null;
  cachedPaths = null;
  inFlightPathsPromise = null;
}
