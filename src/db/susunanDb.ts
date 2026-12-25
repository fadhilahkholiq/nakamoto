import Dexie, { type Table } from 'dexie';
import type {
  Annotation,
  ApiCacheEntry,
  ReaderSettings,
  ReadingProgress,
  ShelfBook,
} from '../types/storage';

export const DEFAULT_READER_SETTINGS: ReaderSettings = {
  key: 'reader',
  theme: 'light',
  fontFamily: 'serif',
  fontSize: 18,
  lineHeight: 1.7,
  maxWidth: '68ch',
  scanSpread: 'single',
};

export class SusunanDB extends Dexie {
  shelfBooks!: Table<ShelfBook, string>;
  progress!: Table<ReadingProgress, string>;
  annotations!: Table<Annotation, number>;
  apiCache!: Table<ApiCacheEntry, string>;
  settings!: Table<ReaderSettings, string>;

  constructor() {
    super('SusunanDB');

    this.version(1).stores({
      shelfBooks: 'ocaid, status, updatedAt, addedAt',
      progress: 'ocaid, updatedAt',
      annotations: '++id, ocaid, mode, createdAt',
      apiCache: 'key, expiresAt',
      settings: 'key',
    });
  }
}

export const db = new SusunanDB();
