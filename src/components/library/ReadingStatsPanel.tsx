import { BookOpen } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from '../../i18n/useTranslation';
import type { CuratedBook, EraBucket } from '../../types/book';
import type { Annotation, ShelfBook } from '../../types/storage';

interface ReadingStatsPanelProps {
  shelfBooks: ShelfBook[];
  annotations: Annotation[];
  curatedBooks: CuratedBook[];
}

function resolveEraBucket(year: number | null, curatedEra?: EraBucket): EraBucket {
  if (curatedEra && curatedEra !== 'unknown') {
    return curatedEra;
  }
  if (!year) {
    return 'unknown';
  }
  if (year < 1800) {
    return 'pre-1800';
  }
  if (year < 1850) {
    return '1800-1849';
  }
  if (year < 1900) {
    return '1850-1899';
  }
  if (year < 1930) {
    return '1900-1929';
  }
  return '1930-plus';
}

export function ReadingStatsPanel({
  shelfBooks,
  annotations,
  curatedBooks,
}: ReadingStatsPanelProps) {
  const { t, localizePath } = useTranslation();

  const stats = useMemo(() => {
    const curatedMap = new Map(curatedBooks.map((book) => [book.ocaid, book]));

    let finished = 0;
    let reading = 0;

    const topicCounts = new Map<string, number>();
    const eraCounts = new Map<EraBucket, number>();

    for (const book of shelfBooks) {
      if (book.status === 'finished') {
        finished += 1;
      } else if (book.status === 'reading') {
        reading += 1;
      }

      const curated = curatedMap.get(book.ocaid);
      const era = resolveEraBucket(book.firstPublishYear, curated?.era);
      if (era !== 'unknown') {
        eraCounts.set(era, (eraCounts.get(era) ?? 0) + 1);
      }

      if (curated?.subjects) {
        for (const subject of curated.subjects.slice(0, 3)) {
          topicCounts.set(subject, (topicCounts.get(subject) ?? 0) + 1);
        }
      }
    }

    const topTopics = Array.from(topicCounts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 4);

    const topEras = Array.from(eraCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);

    const bookTitleMap = new Map<string, string>();
    for (const book of curatedBooks) {
      bookTitleMap.set(book.ocaid, book.title);
    }
    for (const book of shelfBooks) {
      bookTitleMap.set(book.ocaid, book.title);
    }

    return {
      finished,
      reading,
      notesCount: annotations.length,
      topTopics,
      topEras,
      recentNotes: annotations.slice(0, 3),
      bookTitleMap,
    };
  }, [shelfBooks, annotations, curatedBooks]);

  const formatEraLabel = (era: EraBucket): string => {
    switch (era) {
      case 'pre-1800':
        return t.home.eraPre1800;
      case '1800-1849':
        return t.home.era1800;
      case '1850-1899':
        return t.home.era1850;
      case '1900-1929':
      case '1930-plus':
        return t.home.era1900Plus;
      default:
        return '';
    }
  };

  return (
    <section
      aria-label={t.library.title}
      className="space-y-4 rounded-lg border border-hairline-soft bg-surface-soft p-4 sm:space-y-5 sm:p-5 md:p-6"
    >
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <div className="rounded-md border border-hairline-soft bg-canvas p-3 sm:p-4">
          <p className="tabular-nums font-serif text-heading-lg font-semibold text-ink sm:text-heading-xl">
            {stats.finished}
          </p>
          <p className="mt-0.5 text-caption-md text-mute sm:mt-1 sm:text-body-sm">
            {t.library.statsFinished}
          </p>
        </div>

        <div className="rounded-md border border-hairline-soft bg-canvas p-3 sm:p-4">
          <p className="tabular-nums font-serif text-heading-lg font-semibold text-ink sm:text-heading-xl">
            {stats.reading}
          </p>
          <p className="mt-0.5 text-caption-md text-mute sm:mt-1 sm:text-body-sm">
            {t.library.statsReading}
          </p>
        </div>

        <div className="rounded-md border border-hairline-soft bg-canvas p-3 sm:p-4">
          <p className="tabular-nums font-serif text-heading-lg font-semibold text-ink sm:text-heading-xl">
            {stats.notesCount}
          </p>
          <p className="mt-0.5 text-caption-md text-mute sm:mt-1 sm:text-body-sm">
            {t.library.statsNotes}
          </p>
        </div>
      </div>

      {(stats.topTopics.length > 0 || stats.topEras.length > 0) ? (
        <div className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto sm:flex-wrap sm:gap-2">
          <span className="shrink-0 text-caption-md font-semibold text-ink sm:text-body-sm-strong">
            {t.library.statsTopTopics}:
          </span>
          {stats.topEras.map(([era, count]) => (
            <span
              key={era}
              className="tabular-nums inline-flex shrink-0 items-center gap-1.5 rounded-full bg-surface-card px-2.5 py-1 text-caption-md font-medium text-ink sm:px-3"
            >
              <span>{formatEraLabel(era)}</span>
              <span className="text-mute">({count})</span>
            </span>
          ))}
          {stats.topTopics.map(([topic, count]) => (
            <span
              key={topic}
              className="tabular-nums inline-flex shrink-0 items-center gap-1.5 rounded-full bg-canvas px-2.5 py-1 text-caption-md font-medium text-body sm:px-3"
            >
              <span>{topic}</span>
              <span className="text-mute">({count})</span>
            </span>
          ))}
        </div>
      ) : (
        <p className="text-body-sm text-mute">{t.library.statsNoTopicsYet}</p>
      )}

      {stats.recentNotes.length > 0 && (
        <div className="space-y-2.5 pt-1">
          <h2 className="text-body-sm-strong text-ink">{t.library.statsRecentNotes}</h2>
          <div className="grid gap-3 md:grid-cols-3">
            {stats.recentNotes.map((item) => {
              const bookTitle = stats.bookTitleMap.get(item.ocaid) ?? item.ocaid;
              const previewText = item.quote || item.note;
              return (
                <Link
                  key={item.id ?? `${item.ocaid}-${item.createdAt}`}
                  to={localizePath(`/read/${item.ocaid}`)}
                  className="flex min-h-[44px] flex-col justify-between gap-2 rounded-md border border-hairline-soft bg-canvas p-3.5 transition-colors hover:border-border-control"
                >
                  <p className="line-clamp-2 font-serif text-body-sm italic text-ink">
                    {previewText ? `“${previewText}”` : bookTitle}
                  </p>
                  <span className="inline-flex items-center gap-1.5 text-caption-md font-medium text-mute">
                    <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{bookTitle}</span>
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
