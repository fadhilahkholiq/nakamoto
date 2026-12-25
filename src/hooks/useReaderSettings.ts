import { useCallback, useEffect, useState } from 'react';
import { db, DEFAULT_READER_SETTINGS } from '../db/susunanDb';
import type { ReaderSettings } from '../types/storage';

export function useReaderSettings() {
  const [settings, setSettings] = useState<ReaderSettings>(DEFAULT_READER_SETTINGS);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let active = true;

    db.settings
      .get('reader')
      .then((stored) => {
        if (!active) {
          return;
        }
        if (stored) {
          setSettings({ ...DEFAULT_READER_SETTINGS, ...stored, key: 'reader' });
        }
        setIsLoaded(true);
      })
      .catch(() => {
        if (active) {
          setIsLoaded(true);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const updateSettings = useCallback((patch: Partial<Omit<ReaderSettings, 'key'>>) => {
    setSettings((prev) => {
      const next: ReaderSettings = { ...prev, ...patch, key: 'reader' };
      db.settings.put(next).catch(() => {
        // Ignore persistence errors in restricted browsing modes.
      });
      return next;
    });
  }, []);

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_READER_SETTINGS);
    db.settings.put(DEFAULT_READER_SETTINGS).catch(() => {
      // Ignore persistence errors in restricted browsing modes.
    });
  }, []);

  return {
    settings,
    isLoaded,
    updateSettings,
    resetSettings,
  };
}
