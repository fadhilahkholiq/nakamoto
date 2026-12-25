import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_CACHE_TTL_MS, getCached, setCached } from '../db/cacheRepo';
import { searchOpenLibrary } from '../services/openLibraryApi';
import type { SearchResult } from '../types/book';

const SEARCH_DEBOUNCE_MS = 550;

export interface UseSearchResult {
  results: SearchResult[];
  isLoading: boolean;
  error: string | null;
  hasSearched: boolean;
  retry: () => void;
}

export function useSearch(query: string): UseSearchResult {
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const retry = useCallback(() => {
    setAttempt((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setIsLoading(false);
      setError(null);
      setHasSearched(false);
      return;
    }

    const controller = new AbortController();
    let active = true;

    setIsLoading(true);
    setError(null);

    const timer = window.setTimeout(async () => {
      const cacheKey = `ol_search:${trimmed.toLowerCase()}`;

      try {
        const cached = await getCached<SearchResult[]>(cacheKey).catch(() => null);
        if (!active || controller.signal.aborted) {
          return;
        }
        if (cached) {
          setResults(cached);
          setHasSearched(true);
          setIsLoading(false);
          return;
        }

        const fresh = await searchOpenLibrary(trimmed, controller.signal);
        if (!active || controller.signal.aborted) {
          return;
        }

        setResults(fresh);
        setHasSearched(true);
        setIsLoading(false);

        setCached(cacheKey, fresh, DEFAULT_CACHE_TTL_MS).catch(() => {
          // Ignore IndexedDB cache write errors in restricted browsing modes.
        });
      } catch (err: unknown) {
        if (!active || (err instanceof DOMException && err.name === 'AbortError')) {
          return;
        }
        setError(err instanceof Error ? err.message : 'Search failed');
        setHasSearched(true);
        setIsLoading(false);
      }
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, attempt]);

  return {
    results,
    isLoading,
    error,
    hasSearched,
    retry,
  };
}
