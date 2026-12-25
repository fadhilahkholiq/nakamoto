import type { Locale } from '../types/book';

export interface AlternatePaths {
  id: string;
  en: string;
}

/**
 * Strips duplicate slashes and trailing slashes (preserving root `'/'`).
 */
function normalizePathname(pathname: string): string {
  const withLeading = pathname.startsWith('/') ? pathname : `/${pathname}`;
  const collapsed = withLeading.replace(/\/{2,}/g, '/');
  if (collapsed.length > 1 && collapsed.endsWith('/')) {
    return collapsed.slice(0, -1);
  }
  return collapsed;
}

/**
 * Derives the active locale solely from the URL pathname.
 * Never infers locale from `navigator.language` or IP.
 */
export function getLocaleFromPathname(pathname: string): Locale {
  const normalized = normalizePathname(pathname);
  if (normalized === '/en' || normalized.startsWith('/en/')) {
    return 'en';
  }
  return 'id';
}

/**
 * Removes any `/en` locale prefix and normalizes the base route path.
 */
export function stripLocalePrefix(pathname: string): string {
  const normalized = normalizePathname(pathname);
  if (normalized === '/en') {
    return '/';
  }
  if (normalized.startsWith('/en/')) {
    return normalizePathname(normalized.slice(3));
  }
  return normalized;
}

/**
 * Maps any internal route path to the requested locale without trailing slashes
 * (except for the Indonesian root `'/'`).
 */
export function localizePath(path: string, locale: Locale): string {
  const basePath = stripLocalePrefix(path);
  if (locale === 'en') {
    return basePath === '/' ? '/en' : `/en${basePath}`;
  }
  return basePath;
}

/**
 * Computes both Indonesian and English counterpart paths for a given pathname.
 */
export function getAlternatePaths(pathname: string): AlternatePaths {
  const basePath = stripLocalePrefix(pathname);
  return {
    id: localizePath(basePath, 'id'),
    en: localizePath(basePath, 'en'),
  };
}
