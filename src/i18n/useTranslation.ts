import { useCallback, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import type { Locale } from '../types/book';
import { en } from './en';
import { id } from './id';
import { getAlternatePaths, getLocaleFromPathname, localizePath as localizePathForLocale } from './locale';
import type { TranslationDictionary } from './types';

export interface UseTranslationResult {
  locale: Locale;
  t: TranslationDictionary;
  localizePath: (path: string, targetLocale?: Locale) => string;
  switchLocalePath: (targetLocale: Locale) => string;
}

export function useTranslation(): UseTranslationResult {
  const { pathname } = useLocation();
  const locale = getLocaleFromPathname(pathname);

  const t = useMemo<TranslationDictionary>(() => (locale === 'en' ? en : id), [locale]);

  const localizePath = useCallback(
    (path: string, targetLocale: Locale = locale) => localizePathForLocale(path, targetLocale),
    [locale],
  );

  const switchLocalePath = useCallback(
    (targetLocale: Locale) => {
      const alternates = getAlternatePaths(pathname);
      return alternates[targetLocale];
    },
    [pathname],
  );

  return {
    locale,
    t,
    localizePath,
    switchLocalePath,
  };
}
