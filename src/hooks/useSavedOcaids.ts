import { liveQuery } from 'dexie';
import { useCallback, useEffect, useState } from 'react';
import { getAllShelfBooks, removeShelfBook, upsertShelfBook } from '../db/shelfRepo';
import type { BookAssets } from '../types/book';

export interface QuickSaveBookInput {
  ocaid: string;
  workKey?: string | null;
  title: string;
  authors: string[];
  coverId?: number | null;
  firstPublishYear?: number | null;
  assets?: BookAssets;
}

export function useSavedOcaids(): {
  savedOcaids: Set<string>;
  toggleSaveBook: (book: QuickSaveBookInput) => Promise<void>;
} {
  const [savedOcaids, setSavedOcaids] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    const subscription = liveQuery(() => getAllShelfBooks()).subscribe({
      next: (books) => setSavedOcaids(new Set(books.map((item) => item.ocaid))),
      error: () => {
        // Ignore IndexedDB unavailability in private contexts.
      },
    });
    return () => subscription.unsubscribe();
  }, []);

  const toggleSaveBook = useCallback(
    async (book: QuickSaveBookInput) => {
      if (savedOcaids.has(book.ocaid)) {
        await removeShelfBook(book.ocaid);
        return;
      }
      await upsertShelfBook({
        ocaid: book.ocaid,
        workKey: book.workKey ?? null,
        title: book.title,
        authors: book.authors,
        coverId: book.coverId ?? null,
        firstPublishYear: book.firstPublishYear ?? null,
        status: 'want',
        assets: book.assets ?? {
          epub_file: null,
          pdf_file: null,
          has_iiif: true,
        },
      });
    },
    [savedOcaids],
  );

  return { savedOcaids, toggleSaveBook };
}
