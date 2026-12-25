import { db } from './susunanDb';
import type { ReadingProgress, ShelfBook, ShelfStatus } from '../types/storage';

export async function getAllShelfBooks(status?: ShelfStatus): Promise<ShelfBook[]> {
  if (status) {
    const items = await db.shelfBooks.where('status').equals(status).toArray();
    return items.sort((a, b) => b.updatedAt - a.updatedAt);
  }
  return db.shelfBooks.orderBy('updatedAt').reverse().toArray();
}

export async function getShelfBook(ocaid: string): Promise<ShelfBook | undefined> {
  return db.shelfBooks.get(ocaid);
}

export async function upsertShelfBook(
  input: Omit<ShelfBook, 'addedAt' | 'updatedAt'>,
): Promise<ShelfBook> {
  const now = Date.now();
  const existing = await db.shelfBooks.get(input.ocaid);
  const record: ShelfBook = {
    ...input,
    addedAt: existing?.addedAt ?? now,
    updatedAt: now,
  };
  await db.shelfBooks.put(record);
  return record;
}

export async function updateShelfStatus(ocaid: string, status: ShelfStatus): Promise<void> {
  await db.shelfBooks.update(ocaid, { status, updatedAt: Date.now() });
}

export async function removeShelfBook(ocaid: string): Promise<void> {
  await db.shelfBooks.delete(ocaid);
}

export async function countShelfBooks(): Promise<number> {
  return db.shelfBooks.count();
}

export async function getProgress(ocaid: string): Promise<ReadingProgress | undefined> {
  return db.progress.get(ocaid);
}

export async function getAllProgress(): Promise<ReadingProgress[]> {
  return db.progress.orderBy('updatedAt').reverse().toArray();
}

export async function upsertProgress(
  input: Omit<ReadingProgress, 'updatedAt'>,
): Promise<ReadingProgress> {
  const clampedPercentage = Math.max(0, Math.min(100, input.percentage));
  const record: ReadingProgress = {
    ...input,
    percentage: clampedPercentage,
    updatedAt: Date.now(),
  };
  await db.progress.put(record);
  return record;
}

export async function clearProgress(ocaid: string): Promise<void> {
  await db.progress.delete(ocaid);
}
