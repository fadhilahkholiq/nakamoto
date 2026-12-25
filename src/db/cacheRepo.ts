import { db } from './susunanDb';
import type { ApiCacheEntry } from '../types/storage';

export const DEFAULT_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

export async function getCached<T>(key: string): Promise<T | null> {
  const entry = await db.apiCache.get(key);
  if (!entry) {
    return null;
  }
  if (entry.expiresAt <= Date.now()) {
    await db.apiCache.delete(key);
    return null;
  }
  return entry.value as T;
}

export async function setCached<T>(
  key: string,
  value: T,
  ttlMs: number = DEFAULT_CACHE_TTL_MS,
): Promise<void> {
  const entry: ApiCacheEntry<T> = {
    key,
    value,
    expiresAt: Date.now() + ttlMs,
  };
  await db.apiCache.put(entry);
}

export async function deleteCached(key: string): Promise<void> {
  await db.apiCache.delete(key);
}

export async function pruneExpiredCache(): Promise<number> {
  const now = Date.now();
  return db.apiCache.where('expiresAt').belowOrEqual(now).delete();
}

export async function clearAllCache(): Promise<void> {
  await db.apiCache.clear();
}
