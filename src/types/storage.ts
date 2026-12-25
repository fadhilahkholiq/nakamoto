import type { BookAssets } from './book';

export type ShelfStatus = 'reading' | 'want' | 'finished';

export type ReaderMode = 'epub' | 'iiif';

export type ReaderTheme = 'light' | 'sepia' | 'dark';

export type ReaderFontFamily = 'serif' | 'sans' | 'mono';

export type ReaderMeasure = '56ch' | '68ch' | '80ch';

export type HighlightColor = 'amber' | 'mint' | 'rose' | 'sky';

export interface ShelfBook {
  ocaid: string;
  workKey: string | null;
  title: string;
  authors: string[];
  firstPublishYear: number | null;
  coverId: number | null;
  assets: BookAssets;
  status: ShelfStatus;
  addedAt: number;
  updatedAt: number;
}

export interface ReadingProgress {
  ocaid: string;
  mode: ReaderMode;
  epubCfi: string | null;
  iiifPage: number | null;
  iiifTotalPages: number | null;
  percentage: number;
  updatedAt: number;
}

export interface Annotation {
  id?: number;
  ocaid: string;
  mode: ReaderMode;
  location: string;
  quote: string;
  note: string;
  color: HighlightColor;
  createdAt: number;
  updatedAt: number;
}

export interface ApiCacheEntry<T = unknown> {
  key: string;
  value: T;
  expiresAt: number;
}

export interface ReaderSettings {
  key: 'reader';
  theme: ReaderTheme;
  fontFamily: ReaderFontFamily;
  fontSize: number;
  lineHeight: number;
  maxWidth: ReaderMeasure;
  scanSpread: 'single' | 'double';
}

export interface BackupPayload {
  schemaVersion: number;
  exportedAt: string;
  shelfBooks: ShelfBook[];
  progress: ReadingProgress[];
  annotations: Annotation[];
  settings: ReaderSettings | null;
}
