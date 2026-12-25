import { useTranslation } from '../../i18n/useTranslation';

export type LibraryTab = 'all' | 'reading' | 'want' | 'finished' | 'notes';

interface ShelfTabsProps {
  activeTab: LibraryTab;
  onChange: (tab: LibraryTab) => void;
  counts: Record<LibraryTab, number>;
}

export function ShelfTabs({ activeTab, onChange, counts }: ShelfTabsProps) {
  const { t } = useTranslation();

  const tabs: { key: LibraryTab; label: string }[] = [
    { key: 'all', label: t.library.tabAll },
    { key: 'reading', label: t.library.tabReading },
    { key: 'want', label: t.library.tabWant },
    { key: 'finished', label: t.library.tabFinished },
    { key: 'notes', label: t.library.tabNotes },
  ];

  return (
    <div className="flex flex-wrap gap-2" role="tablist" aria-label={t.library.title}>
      {tabs.map((tab) => {
        const isActive = activeTab === tab.key;
        return (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.key)}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 py-2 text-button-md transition-colors md:min-h-[40px] ${
              isActive
                ? 'bg-ink text-on-dark'
                : 'bg-surface-card text-ink hover:bg-secondary-bg'
            }`}
          >
            <span>{tab.label}</span>
            <span
              className={`tabular-nums rounded-full px-2 py-0.5 text-caption-md font-semibold ${
                isActive ? 'bg-on-dark/20 text-on-dark' : 'bg-canvas text-mute'
              }`}
            >
              {counts[tab.key]}
            </span>
          </button>
        );
      })}
    </div>
  );
}
