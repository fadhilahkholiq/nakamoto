import { Check, Copy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from '../../i18n/useTranslation';
import { type CitationFormat, formatCitation } from '../../services/citationService';

interface CitationBoxProps {
  ocaid: string;
  title: string;
  authors: string[];
  year: number | null;
}

const FORMATS: { key: CitationFormat; label: string }[] = [
  { key: 'apa', label: 'APA' },
  { key: 'mla', label: 'MLA' },
  { key: 'chicago', label: 'Chicago' },
  { key: 'bibtex', label: 'BibTeX' },
];

export function CitationBox({ ocaid, title, authors, year }: CitationBoxProps) {
  const { locale, t } = useTranslation();
  const [format, setFormat] = useState<CitationFormat>('apa');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [format, ocaid]);

  const citationText = formatCitation({ ocaid, title, authors, year, locale }, format);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(citationText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard API may be unavailable in insecure contexts.
    }
  };

  return (
    <section
      aria-labelledby="citation-box-heading"
      className="flex h-full min-w-0 flex-col justify-between gap-3 rounded-lg bg-surface-soft p-5"
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="citation-box-heading" className="text-heading-md font-semibold text-ink">
            {t.book.citationHeading}
          </h2>

          <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label={t.book.citationHeading}>
            {FORMATS.map((item) => {
              const isActive = format === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setFormat(item.key)}
                  className={`min-h-[36px] rounded-full px-3 py-1 text-button-sm transition-colors duration-150 md:min-h-[30px] ${
                    isActive
                      ? 'bg-ink text-on-dark'
                      : 'bg-canvas text-ink hover:bg-secondary-bg'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        <pre className="tabular-nums max-w-full overflow-x-auto whitespace-pre-wrap [overflow-wrap:anywhere] rounded-md border border-hairline-soft bg-canvas p-3.5 font-mono text-caption-md leading-relaxed text-body">
          <code>{citationText}</code>
        </pre>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-secondary-bg px-4 text-button-sm text-on-secondary transition-colors duration-150 hover:bg-secondary-pressed md:min-h-[36px]"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-success-deep" aria-hidden="true" />
              <span>{t.book.copiedCitation}</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.book.copyCitation}</span>
            </>
          )}
        </button>
      </div>
    </section>
  );
}
