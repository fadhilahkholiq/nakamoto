import type { ReactNode } from 'react';
import { Footer } from './Footer';
import { LeftRail } from './LeftRail';
import { PrimaryNav } from './PrimaryNav';

interface HubLayoutProps {
  children: ReactNode;
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
}

export function HubLayout({ children, searchQuery, onSearchChange }: HubLayoutProps) {
  return (
    <div className="flex min-h-dvh bg-canvas text-body">
      <LeftRail />
      <div className="flex min-w-0 flex-1 flex-col">
        <PrimaryNav searchQuery={searchQuery} onSearchChange={onSearchChange} />
        <main className="mx-auto w-full max-w-hub flex-1 px-3 py-5 sm:px-5 lg:px-6 lg:py-6">
          {children}
        </main>
        <Footer />
      </div>
    </div>
  );
}
