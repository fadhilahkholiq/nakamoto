export type Locale = 'id' | 'en';

export type DurationBucket = 'short' | 'medium' | 'long' | 'unknown';

export type EraBucket =
  | 'pre-1800'
  | '1800-1849'
  | '1850-1899'
  | '1900-1929'
  | '1930-plus'
  | 'unknown';

export interface LocalizedText {
  id: string;
  en: string;
}

export interface BookAssets {
  epub_file: string | null;
  pdf_file: string | null;
  has_iiif: boolean;
}

export interface AuthorProfile {
  key: string;
  name: string;
  birth_date: string | null;
  death_date: string | null;
  bio: string | null;
}

export interface CategorySubtopic {
  slug: string;
  label: LocalizedText;
  query: string;
}

export interface CuratedCollection {
  id: string;
  title: LocalizedText;
  description: LocalizedText;
  editorial_intro: LocalizedText;
  openlibrary_query: string;
  subtopics: CategorySubtopic[];
}

export interface CuratedBook {
  ocaid: string;
  work_key: string;
  author_keys: string[];
  title: string;
  authors: string[];
  first_publish_year: number | null;
  era: EraBucket;
  language: string[];
  cover_id: number | null;
  subjects: string[];
  subject_places: string[];
  subject_times: string[];
  collection_ids: string[];
  description: string | null;
  description_i18n?: LocalizedText;
  editorial_note?: LocalizedText;
  first_sentence: string | null;
  page_count: number | null;
  reading_minutes: number | null;
  duration_bucket: DurationBucket;
  assets: BookAssets;
}

export type CuratedBookV3 = CuratedBook;

export type CollectionMeta = CuratedCollection;

export interface CuratedCatalog {
  generated_at: string;
  version: number;
  spotlight_ocaids: string[];
  collections: CuratedCollection[];
  authors: Record<string, AuthorProfile>;
  books: CuratedBook[];
}

export interface ReadingPathStep {
  ocaid: string;
  step_note: LocalizedText;
}

export interface ReadingPath {
  slug: string;
  title: LocalizedText;
  summary: LocalizedText;
  audience_note?: LocalizedText;
  estimated_total_hours: number;
  steps: ReadingPathStep[];
}

export interface ReadingPathsCatalog {
  version: number;
  paths: ReadingPath[];
}

export interface SearchResult {
  key: string;
  title: string;
  author_name?: string[];
  first_publish_year?: number;
  cover_i?: number;
  ia?: string[];
  language?: string[];
  ebook_access?: string;
}

export interface VerifiedAsset {
  ocaid: string;
  title: string;
  authors: string[];
  year: number | null;
  coverId: number | null;
  description: string | null;
  subjects: string[];
  language: string[];
  epubFile: string | null;
  pdfFile: string | null;
  hasIiif: boolean;
  isPublic: boolean;
}
