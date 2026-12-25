import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { dedupeSearchResultsByOcaid } from '../services/catalogService';
import { searchBooksBySubject } from '../services/openLibraryApi';
import type { SearchResult } from '../types/book';

export interface SubjectBrowseEntry {
  ocaid: string;
  result: SearchResult;
}

interface UseSubjectBrowseOptions {
  subjectQuery: string;
  excludedOcaids?: string[];
  autoLoad?: boolean;
}

export interface UseSubjectBrowseState {
  entries: SubjectBrowseEntry[];
  isLoading: boolean;
  isLoadingMore: boolean;
  hasStarted: boolean;
  hasMore: boolean;
  error: string | null;
  page: number;
  startExplore: () => void;
  loadMore: () => void;
  retry: () => void;
}

export function useSubjectBrowse({
  subjectQuery,
  excludedOcaids = [],
  autoLoad = false,
}: UseSubjectBrowseOptions): UseSubjectBrowseState {
  const [rawPages, setRawPages] = useState<SearchResult[]>([]);
  const [hasStarted, setHasStarted] = useState<boolean>(autoLoad);
  const [page, setPage] = useState<number>(autoLoad ? 1 : 0);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState<number>(0);

  const controllerRef = useRef<AbortController | null>(null);

  const cancelInFlight = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
  }, []);

  // Reset cleanly when subjectQuery or autoLoad changes.
  useEffect(() => {
    cancelInFlight();
    setRawPages([]);
    setHasMore(false);
    setError(null);
    setIsLoading(false);
    setIsLoadingMore(false);
    setHasStarted(autoLoad);
    setPage(autoLoad ? 1 : 0);
  }, [subjectQuery, autoLoad, cancelInFlight]);

  useEffect(() => {
    if (!hasStarted || page < 1 || !subjectQuery.trim()) {
      return;
    }

    cancelInFlight();
    const controller = new AbortController();
    controllerRef.current = controller;

    if (page === 1) {
      setIsLoading(true);
    } else {
      setIsLoadingMore(true);
    }
    setError(null);

    searchBooksBySubject(subjectQuery, page, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) {
          return;
        }
        setRawPages((prev) => (page === 1 ? res.books : [...prev, ...res.books]));
        setHasMore(res.hasMore);
        setIsLoading(false);
        setIsLoadingMore(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setError(err instanceof Error ? err.message : 'Subject browse failed');
        setIsLoading(false);
        setIsLoadingMore(false);
      });

    return () => {
      controller.abort();
    };
  }, [subjectQuery, hasStarted, page, attempt, cancelInFlight]);

  const excludedSet = useMemo(() => new Set(excludedOcaids), [excludedOcaids]);

  const entries = useMemo<SubjectBrowseEntry[]>(
    () => dedupeSearchResultsByOcaid(rawPages, excludedSet),
    [rawPages, excludedSet],
  );

  const startExplore = useCallback(() => {
    setHasStarted(true);
    setPage((prev) => (prev < 1 ? 1 : prev));
  }, []);

  const loadMore = useCallback(() => {
    if (!hasStarted) {
      setHasStarted(true);
      setPage(1);
      return;
    }
    if (isLoading || isLoadingMore || !hasMore) {
      return;
    }
    setPage((prev) => prev + 1);
  }, [hasStarted, isLoading, isLoadingMore, hasMore]);

  const retry = useCallback(() => {
    setHasStarted(true);
    setPage((prev) => (prev < 1 ? 1 : prev));
    setAttempt((prev) => prev + 1);
  }, []);

  return {
    entries,
    isLoading,
    isLoadingMore,
    hasStarted,
    hasMore,
    error,
    page,
    startExplore,
    loadMore,
    retry,
  };
}
