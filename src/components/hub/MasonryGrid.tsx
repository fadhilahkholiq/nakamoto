import { type ReactNode, useEffect, useState } from 'react';

export interface MasonryItem {
  key: string;
  weight?: number;
  node: ReactNode;
}

interface MasonryGridProps {
  items: MasonryItem[];
  maxColumns?: number;
  className?: string;
}

function getColumnCount(width: number, maxColumns: number): number {
  let cols = 2;
  if (width >= 1536) {
    cols = 7;
  } else if (width >= 1280) {
    cols = 6;
  } else if (width >= 1024) {
    cols = 5;
  } else if (width >= 768) {
    cols = 4;
  } else if (width >= 640) {
    cols = 3;
  }
  return Math.min(cols, maxColumns);
}

export function MasonryGrid({
  items,
  maxColumns = 7,
  className = '',
}: MasonryGridProps) {
  const [columnCount, setColumnCount] = useState<number>(() =>
    typeof window === 'undefined' ? Math.min(5, maxColumns) : getColumnCount(window.innerWidth, maxColumns),
  );

  useEffect(() => {
    const handleResize = () => {
      const next = getColumnCount(window.innerWidth, maxColumns);
      setColumnCount((prev) => (prev === next ? prev : next));
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [maxColumns]);

  const effectiveCols = Math.max(1, Math.min(columnCount, Math.max(2, items.length)));
  const columns: MasonryItem[][] = Array.from({ length: effectiveCols }, () => []);
  const columnHeights = new Array<number>(effectiveCols).fill(0);

  for (const item of items) {
    let shortestIdx = 0;
    for (let i = 1; i < effectiveCols; i += 1) {
      if ((columnHeights[i] ?? 0) < (columnHeights[shortestIdx] ?? 0)) {
        shortestIdx = i;
      }
    }
    columns[shortestIdx]?.push(item);
    columnHeights[shortestIdx] = (columnHeights[shortestIdx] ?? 0) + (item.weight ?? 10);
  }

  return (
    <div className={`flex items-start gap-3.5 sm:gap-4 lg:gap-5 ${className}`}>
      {columns.map((colItems, colIdx) => (
        <div key={colIdx} className="flex min-w-0 flex-1 flex-col gap-6">
          {colItems.map((item) => (
            <div key={item.key}>{item.node}</div>
          ))}
        </div>
      ))}
    </div>
  );
}
