import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_CACHE_TTL_MS, getCached, setCached } from '../db/cacheRepo';
import { verifyInternetArchiveBook } from '../services/internetArchiveApi';
import { fetchOpenLibraryWorkDescription } from '../services/openLibraryApi';
import type { CuratedBook, VerifiedAsset } from '../types/book';

export interface UseVerifiedBookResult {
  verified: VerifiedAsset | null;
  isLoading: boolean;
  error: string | null;
  isRestricted: boolean;
  retry: () => void;
}

export function useVerifiedBook(
  ocaid: string,
  curatedBook?: CuratedBook | null,
): UseVerifiedBookResult {
  const [rawVerified, setRawVerified] = useState<VerifiedAsset | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(Boolean(ocaid));
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const curatedBookRef = useRef<CuratedBook | null | undefined>(curatedBook);
  curatedBookRef.current = curatedBook;

  const retry = useCallback(() => {
    setAttempt((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!ocaid) {
      setRawVerified(null);
      setIsLoading(false);
      setError(null);
      return;
    }

    const controller = new AbortController();
    let active = true;

    setIsLoading(true);
    setError(null);

    const run = async () => {
      const cacheKey = `ia_meta:${ocaid}`;

      try {
        let asset = await getCached<VerifiedAsset>(cacheKey).catch(() => null);
        if (!active || controller.signal.aborted) {
          return;
        }

        if (!asset) {
          asset = await verifyInternetArchiveBook(ocaid, controller.signal);
          if (!active || controller.signal.aborted) {
            return;
          }

          const curated = curatedBookRef.current;
          if (!asset.description && curated?.work_key) {
            const workDescription = await fetchOpenLibraryWorkDescription(
              curated.work_key,
              controller.signal,
            ).catch(() => null);

            if (!active || controller.signal.aborted) {
              return;
            }
            if (workDescription) {
              asset = { ...asset, description: workDescription };
            }
          }

          setCached(cacheKey, asset, DEFAULT_CACHE_TTL_MS).catch(() => {
            // Ignore cache persistence errors in private browsing mode.
          });
        }

        if (!active || controller.signal.aborted) {
          return;
        }

        setRawVerified(asset);
        setIsLoading(false);
      } catch (err: unknown) {
        if (!active || (err instanceof DOMException && err.name === 'AbortError')) {
          return;
        }
        setError(err instanceof Error ? err.message : 'Verification failed');
        setIsLoading(false);
      }
    };

    void run();

    return () => {
      active = false;
      controller.abort();
    };
  }, [ocaid, attempt]);

  const verified = useMemo<VerifiedAsset | null>(() => {
    if (!rawVerified) {
      return null;
    }
    if (!curatedBook) {
      return rawVerified;
    }
    return {
      ...rawVerified,
      title: rawVerified.title !== ocaid ? rawVerified.title : curatedBook.title,
      authors: rawVerified.authors.length > 0 ? rawVerified.authors : curatedBook.authors,
      year: rawVerified.year ?? curatedBook.first_publish_year,
      coverId: rawVerified.coverId ?? curatedBook.cover_id,
      subjects: rawVerified.subjects.length > 0 ? rawVerified.subjects : curatedBook.subjects,
      language: rawVerified.language.length > 0 ? rawVerified.language : curatedBook.language,
    };
  }, [rawVerified, curatedBook, ocaid]);

  return {
    verified,
    isLoading,
    error,
    isRestricted: verified !== null && !verified.isPublic,
    retry,
  };
}
