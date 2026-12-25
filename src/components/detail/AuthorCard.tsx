import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from '../../i18n/useTranslation';
import { getAuthorByKey, getBooksByAuthor } from '../../services/catalogService';
import {
  fetchOpenLibraryAuthor,
  lookupAuthorKeysByOcaid,
} from '../../services/openLibraryApi';
import type { AuthorProfile, CuratedBook } from '../../types/book';
import { BookCover } from '../hub/BookCover';

interface AuthorCardProps {
  ocaid: string;
  authorKeys: string[];
  fallbackAuthorNames: string[];
}

export function AuthorCard({
  ocaid,
  authorKeys,
  fallbackAuthorNames,
}: AuthorCardProps) {
  const { t, localizePath } = useTranslation();
  const [profile, setProfile] = useState<AuthorProfile | null>(null);
  const [otherBooks, setOtherBooks] = useState<CuratedBook[]>([]);

  const primaryAuthorKey = authorKeys[0] ?? '';

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    const loadAuthor = async () => {
      try {
        let resolvedKey = primaryAuthorKey;
        if (!resolvedKey && ocaid && fallbackAuthorNames.length > 0) {
          const foundKeys = await lookupAuthorKeysByOcaid(ocaid, controller.signal);
          resolvedKey = foundKeys[0] ?? '';
        }

        if (!active || controller.signal.aborted || !resolvedKey) {
          if (active) {
            setProfile(null);
            setOtherBooks([]);
          }
          return;
        }

        const [curatedProfile, relatedByAuthor] = await Promise.all([
          getAuthorByKey(resolvedKey, controller.signal).catch(() => null),
          getBooksByAuthor(resolvedKey, controller.signal).catch(() => []),
        ]);

        if (!active || controller.signal.aborted) {
          return;
        }

        let finalProfile = curatedProfile;
        if (!finalProfile) {
          finalProfile = await fetchOpenLibraryAuthor(
            resolvedKey,
            controller.signal,
          ).catch(() => null);
        }

        if (!active || controller.signal.aborted) {
          return;
        }

        setProfile(finalProfile);
        setOtherBooks(relatedByAuthor.filter((book) => book.ocaid !== ocaid));
      } catch {
        if (active) {
          setProfile(null);
          setOtherBooks([]);
        }
      }
    };

    void loadAuthor();

    return () => {
      active = false;
      controller.abort();
    };
  }, [ocaid, primaryAuthorKey, fallbackAuthorNames.length]);

  if (!profile && otherBooks.length === 0) {
    return null;
  }

  const displayName = profile?.name ?? fallbackAuthorNames[0] ?? t.book.unknownAuthor;
  const lifespan =
    profile?.birth_date || profile?.death_date
      ? `${profile.birth_date ?? '?'} – ${profile.death_date ?? '?'}`
      : null;

  return (
    <section
      aria-labelledby="author-card-heading"
      className="flex h-full min-w-0 flex-col justify-between gap-4 rounded-lg bg-surface-soft p-5"
    >
      <div className="space-y-2.5">
        <div>
          <p className="text-caption-md font-medium text-mute">{t.book.authorHeading}</p>
          <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <h2 id="author-card-heading" className="font-serif text-heading-lg font-semibold text-ink">
              {displayName}
            </h2>
            {lifespan && (
              <span className="tabular-nums text-caption-md text-mute">{lifespan}</span>
            )}
          </div>
        </div>

        {profile?.bio && (
          <p className="line-clamp-4 text-body-sm leading-relaxed text-body">{profile.bio}</p>
        )}
      </div>

      {otherBooks.length > 0 && (
        <div className="space-y-2 border-t border-hairline-soft pt-3">
          <p className="text-caption-md font-semibold text-mute">{t.book.otherBooksByAuthor}</p>
          <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-0.5">
            {otherBooks.map((book) => (
              <Link
                key={book.ocaid}
                to={localizePath(`/book/${book.ocaid}`)}
                className="group flex w-48 shrink-0 items-center gap-2.5 rounded-md bg-canvas p-2 ring-1 ring-hairline-soft transition-colors duration-150 hover:bg-surface-card"
              >
                <div className="h-14 w-10 shrink-0 overflow-hidden rounded-sm border border-hairline-soft bg-surface-card">
                  <BookCover
                    ocaid={book.ocaid}
                    title={book.title}
                    authors={book.authors}
                    coverId={book.cover_id}
                    size="M"
                    compact
                  />
                </div>
                <div className="min-w-0">
                  <p className="line-clamp-2 text-caption-md font-semibold text-ink group-hover:text-primary">
                    {book.title}
                  </p>
                  {book.first_publish_year && (
                    <p className="tabular-nums text-[11px] text-mute">
                      {book.first_publish_year}
                    </p>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
