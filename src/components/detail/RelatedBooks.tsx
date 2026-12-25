import { useEffect, useState } from 'react';
import { useTranslation } from '../../i18n/useTranslation';
import { getRelatedBooks } from '../../services/catalogService';
import type { CuratedBook } from '../../types/book';
import { BookCard } from '../hub/BookCard';

interface RelatedBooksProps {
  book: Pick<CuratedBook, 'ocaid' | 'collection_ids' | 'subjects' | 'language' | 'era'>;
}

export function RelatedBooks({ book }: RelatedBooksProps) {
  const { t } = useTranslation();
  const [related, setRelated] = useState<CuratedBook[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    getRelatedBooks(book, 6, controller.signal)
      .then((items) => {
        if (active && !controller.signal.aborted) {
          setRelated(items);
        }
      })
      .catch(() => {
        if (active) {
          setRelated([]);
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [book]);

  if (related.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="related-books-heading" className="space-y-4">
      <h2 id="related-books-heading" className="text-heading-lg font-bold text-ink">
        {t.book.relatedHeading}
      </h2>

      <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {related.map((item) => (
          <BookCard
            key={item.ocaid}
            ocaid={item.ocaid}
            title={item.title}
            authors={item.authors}
            coverId={item.cover_id}
            formatLabel={item.assets.epub_file ? t.book.formatEpub : t.book.formatScan}
          />
        ))}
      </div>
    </section>
  );
}
