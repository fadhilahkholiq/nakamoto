import { Minus, Plus } from 'lucide-react';
import { useTranslation } from '../../i18n/useTranslation';
import type {
  ReaderFontFamily,
  ReaderMeasure,
  ReaderMode,
  ReaderSettings,
  ReaderTheme,
} from '../../types/storage';
import { ReaderDrawerShell } from './ReaderDrawerShell';

interface SettingsDrawerProps {
  open: boolean;
  mode: ReaderMode;
  settings: ReaderSettings;
  onUpdate: (patch: Partial<Omit<ReaderSettings, 'key'>>) => void;
  onClose: () => void;
}

export function SettingsDrawer({
  open,
  mode,
  settings,
  onUpdate,
  onClose,
}: SettingsDrawerProps) {
  const { t } = useTranslation();

  const themes: { value: ReaderTheme; label: string; swatch: string }[] = [
    { value: 'light', label: t.reader.themeLight, swatch: '#ffffff' },
    { value: 'sepia', label: t.reader.themeSepia, swatch: '#f6f1e7' },
    { value: 'dark', label: t.reader.themeDark, swatch: '#1c1c1a' },
  ];

  const fonts: { value: ReaderFontFamily; label: string; fontClass: string }[] = [
    { value: 'serif', label: t.reader.fontSerif, fontClass: 'font-serif' },
    { value: 'sans', label: t.reader.fontSans, fontClass: 'font-sans' },
    { value: 'mono', label: t.reader.fontMono, fontClass: 'font-mono' },
  ];

  const measures: { value: ReaderMeasure; label: string }[] = [
    { value: '56ch', label: t.reader.measureNarrow },
    { value: '68ch', label: t.reader.measureComfortable },
    { value: '80ch', label: t.reader.measureWide },
  ];

  const stepFontSize = (delta: number) => {
    const next = Math.max(14, Math.min(26, settings.fontSize + delta));
    onUpdate({ fontSize: next });
  };

  const stepLineHeight = (delta: number) => {
    const next = Math.round(Math.max(1.4, Math.min(2.0, settings.lineHeight + delta)) * 10) / 10;
    onUpdate({ lineHeight: next });
  };

  return (
    <ReaderDrawerShell open={open} title={t.reader.settings} onClose={onClose}>
      <div className="space-y-6">
        <div className="space-y-2.5">
          <p className="text-caption-md font-semibold text-[var(--reader-mute)]">
            {t.reader.themeLabel}
          </p>
          <div className="grid grid-cols-3 gap-2">
            {themes.map((item) => {
              const isActive = settings.theme === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => onUpdate({ theme: item.value })}
                    className={`flex h-11 items-center justify-center gap-2 rounded-sm border text-button-sm transition-colors duration-150 ${
                      isActive
                        ? 'border-[var(--reader-ink)] bg-[var(--reader-ink)] text-[var(--reader-bg)]'
                        : 'border-[var(--reader-border-ui)] text-[var(--reader-ink)] hover:bg-[var(--reader-border)]/40'
                    }`}
                >
                  <span
                    aria-hidden="true"
                    className="h-3.5 w-3.5 rounded-full border border-[var(--reader-border)]"
                    style={{ backgroundColor: item.swatch }}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {mode === 'epub' ? (
          <>
            <div className="space-y-2.5">
              <p className="text-caption-md font-semibold text-[var(--reader-mute)]">
                {t.reader.fontFamilyLabel}
              </p>
              <div className="grid grid-cols-3 gap-2">
                {fonts.map((item) => {
                  const isActive = settings.fontFamily === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => onUpdate({ fontFamily: item.value })}
                      className={`h-11 rounded-sm border text-button-sm transition-colors duration-150 ${item.fontClass} ${
                        isActive
                          ? 'border-[var(--reader-ink)] bg-[var(--reader-ink)] text-[var(--reader-bg)]'
                          : 'border-[var(--reader-border-ui)] text-[var(--reader-ink)] hover:bg-[var(--reader-border)]/40'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-caption-md font-semibold text-[var(--reader-mute)]">
                  {t.reader.fontSizeLabel}
                </span>
                <span className="tabular-nums font-mono text-caption-md">{settings.fontSize}px</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => stepFontSize(-1)}
                  disabled={settings.fontSize <= 14}
                  aria-label={`${t.reader.fontSizeLabel} -`}
                  className="flex h-11 w-11 items-center justify-center rounded-sm border border-[var(--reader-border-ui)] disabled:opacity-40 md:h-10 md:w-10"
                >
                  <Minus className="h-4 w-4" aria-hidden="true" />
                </button>
                <input
                  type="range"
                  min={14}
                  max={26}
                  step={1}
                  value={settings.fontSize}
                  onChange={(event) => onUpdate({ fontSize: Number(event.target.value) })}
                  aria-label={t.reader.fontSizeLabel}
                  className="flex-1 accent-[var(--reader-ink)]"
                />
                <button
                  type="button"
                  onClick={() => stepFontSize(1)}
                  disabled={settings.fontSize >= 26}
                  aria-label={`${t.reader.fontSizeLabel} +`}
                  className="flex h-11 w-11 items-center justify-center rounded-sm border border-[var(--reader-border-ui)] disabled:opacity-40 md:h-10 md:w-10"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-caption-md font-semibold text-[var(--reader-mute)]">
                  {t.reader.lineHeightLabel}
                </span>
                <span className="tabular-nums font-mono text-caption-md">{settings.lineHeight.toFixed(1)}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => stepLineHeight(-0.1)}
                  disabled={settings.lineHeight <= 1.4}
                  aria-label={`${t.reader.lineHeightLabel} -`}
                  className="flex h-11 w-11 items-center justify-center rounded-sm border border-[var(--reader-border-ui)] disabled:opacity-40 md:h-10 md:w-10"
                >
                  <Minus className="h-4 w-4" aria-hidden="true" />
                </button>
                <input
                  type="range"
                  min={1.4}
                  max={2.0}
                  step={0.1}
                  value={settings.lineHeight}
                  onChange={(event) => onUpdate({ lineHeight: Number(event.target.value) })}
                  aria-label={t.reader.lineHeightLabel}
                  className="flex-1 accent-[var(--reader-ink)]"
                />
                <button
                  type="button"
                  onClick={() => stepLineHeight(0.1)}
                  disabled={settings.lineHeight >= 2.0}
                  aria-label={`${t.reader.lineHeightLabel} +`}
                  className="flex h-11 w-11 items-center justify-center rounded-sm border border-[var(--reader-border-ui)] disabled:opacity-40 md:h-10 md:w-10"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              <p className="text-caption-md font-semibold text-[var(--reader-mute)]">
                {t.reader.measureLabel}
              </p>
              <div className="grid grid-cols-3 gap-2">
                {measures.map((item) => {
                  const isActive = settings.maxWidth === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => onUpdate({ maxWidth: item.value })}
                      className={`h-11 rounded-sm border text-button-sm transition-colors duration-150 ${
                        isActive
                          ? 'border-[var(--reader-ink)] bg-[var(--reader-ink)] text-[var(--reader-bg)]'
                          : 'border-[var(--reader-border-ui)] text-[var(--reader-ink)] hover:bg-[var(--reader-border)]/40'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        ) : (
          <div className="space-y-2.5">
            <p className="text-caption-md font-semibold text-[var(--reader-mute)]">
              {t.reader.scanSpreadLabel}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { value: 'single', label: t.reader.scanSpreadSingle },
                  { value: 'double', label: t.reader.scanSpreadDouble },
                ] as const
              ).map((option) => {
                const isActive = settings.scanSpread === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => onUpdate({ scanSpread: option.value })}
                    className={`h-11 rounded-sm border text-button-sm transition-colors duration-150 ${
                      isActive
                        ? 'border-[var(--reader-ink)] bg-[var(--reader-ink)] text-[var(--reader-bg)]'
                        : 'border-[var(--reader-border-ui)] text-[var(--reader-ink)] hover:bg-[var(--reader-border)]/40'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </ReaderDrawerShell>
  );
}
