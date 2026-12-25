import { getSiteUrl } from '../hooks/usePageMeta';
import type { Locale } from '../types/book';

export type CitationFormat = 'apa' | 'mla' | 'chicago' | 'bibtex';

export interface CitationInput {
  ocaid: string;
  title: string;
  authors: string[];
  year: number | null;
  locale: Locale;
}

function splitAuthorName(fullName: string): { first: string; last: string } {
  const cleaned = fullName.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    return { first: '', last: '' };
  }
  if (cleaned.includes(',')) {
    const [rawLast, ...rest] = cleaned.split(',');
    return {
      last: (rawLast ?? '').trim(),
      first: rest.join(' ').trim(),
    };
  }
  const parts = cleaned.split(' ');
  if (parts.length === 1) {
    return { first: '', last: parts[0] ?? '' };
  }
  const last = parts[parts.length - 1] ?? '';
  const first = parts.slice(0, -1).join(' ');
  return { first, last };
}

function toInitials(firstName: string): string {
  return firstName
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => `${part[0]?.toUpperCase() ?? ''}.`)
    .join(' ');
}

function formatApaAuthors(authors: string[], unknownLabel: string): string {
  if (authors.length === 0) {
    return unknownLabel;
  }
  const formatted = authors.map((name) => {
    const { first, last } = splitAuthorName(name);
    if (!first) {
      return last;
    }
    return `${last}, ${toInitials(first)}`;
  });
  if (formatted.length === 1) {
    return formatted[0] ?? unknownLabel;
  }
  if (formatted.length === 2) {
    return `${formatted[0]} & ${formatted[1]}`;
  }
  return `${formatted.slice(0, -1).join(', ')}, & ${formatted[formatted.length - 1]}`;
}

function formatInvertedFirstAuthor(authors: string[], unknownLabel: string, conjunction: string): string {
  if (authors.length === 0) {
    return unknownLabel;
  }
  const first = splitAuthorName(authors[0] ?? '');
  const firstFormatted = first.first ? `${first.last}, ${first.first}` : first.last;
  if (authors.length === 1) {
    return firstFormatted;
  }
  if (authors.length === 2) {
    return `${firstFormatted}, ${conjunction} ${authors[1]}`;
  }
  return `${firstFormatted}, et al.`;
}

function sanitizeBibtexKey(ocaid: string): string {
  const safe = ocaid.replace(/[^a-zA-Z0-9_]/g, '_');
  return `nakamoto_${safe || 'book'}`;
}

function escapeBibtex(value: string): string {
  return value.replace(/[{}]/g, '');
}

export function buildCanonicalBookUrl(ocaid: string, locale: Locale): string {
  const siteUrl = getSiteUrl();
  const encoded = encodeURIComponent(ocaid);
  return locale === 'en' ? `${siteUrl}/en/book/${encoded}` : `${siteUrl}/book/${encoded}`;
}

function withSinglePeriod(value: string): string {
  return value.endsWith('.') ? value : `${value}.`;
}

export function formatCitation(input: CitationInput, format: CitationFormat): string {
  const { ocaid, title, authors, year, locale } = input;
  const url = buildCanonicalBookUrl(ocaid, locale);
  const unknownAuthor = locale === 'id' ? 'Anonim' : 'Anonymous';
  const noDate = locale === 'id' ? 't.t.' : 'n.d.';
  const yearStr = year ? String(year) : noDate;

  switch (format) {
    case 'apa': {
      const authorPart = formatApaAuthors(authors, unknownAuthor);
      return `${authorPart} (${yearStr}). ${title}. Internet Archive / Nakamoto. ${url}`;
    }
    case 'mla': {
      const authorPart = formatInvertedFirstAuthor(
        authors,
        unknownAuthor,
        locale === 'id' ? 'dan' : 'and',
      );
      return `${withSinglePeriod(authorPart)} ${title}. ${yearStr}. Internet Archive / Nakamoto, ${url}.`;
    }
    case 'chicago': {
      const authorPart = formatInvertedFirstAuthor(
        authors,
        unknownAuthor,
        locale === 'id' ? 'dan' : 'and',
      );
      return `${withSinglePeriod(authorPart)} ${title}. Internet Archive, ${yearStr}. ${url}.`;
    }
    case 'bibtex': {
      const authorPart =
        authors.length > 0 ? authors.map(escapeBibtex).join(' and ') : unknownAuthor;
      const lines = [
        `@book{${sanitizeBibtexKey(ocaid)},`,
        `  title     = {${escapeBibtex(title)}},`,
        `  author    = {${authorPart}},`,
        ...(year ? [`  year      = {${year}},`] : []),
        `  publisher = {Internet Archive},`,
        `  note      = {Public domain edition via Nakamoto},`,
        `  url       = {${url}}`,
        `}`,
      ];
      return lines.join('\n');
    }
  }
}
