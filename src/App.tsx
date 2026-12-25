import { Loader2 } from 'lucide-react';
import { lazy, Suspense, useEffect, useLayoutEffect } from 'react';
import {
  BrowserRouter,
  Route,
  Routes,
  useLocation,
  useNavigationType,
} from 'react-router-dom';
import { getLocaleFromPathname } from './i18n/locale';
import { AboutPage } from './pages/AboutPage';
import { BookDetailPage } from './pages/BookDetailPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { CollectionPage } from './pages/CollectionPage';
import { ContactPage } from './pages/ContactPage';
import { DisclaimerPage } from './pages/DisclaimerPage';
import { HomePage } from './pages/HomePage';
import { LibraryPage } from './pages/LibraryPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { ReadingPathPage } from './pages/ReadingPathPage';
import { ShareListPage } from './pages/ShareListPage';
import { SubjectPage } from './pages/SubjectPage';

const ReaderPage = lazy(() =>
  import('./pages/ReaderPage').then((module) => ({ default: module.ReaderPage })),
);

function LocaleAttributeSync() {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();

  useEffect(() => {
    document.documentElement.lang = getLocaleFromPathname(pathname);
  }, [pathname]);

  useLayoutEffect(() => {
    if (navigationType !== 'POP') {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
  }, [pathname, navigationType]);

  return null;
}

function ReaderLoadingFallback() {
  return (
    <div className="flex h-dvh w-screen items-center justify-center bg-canvas text-mute">
      <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <LocaleAttributeSync />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/en" element={<HomePage />} />

        <Route path="/book/:ocaid" element={<BookDetailPage />} />
        <Route path="/en/book/:ocaid" element={<BookDetailPage />} />

        <Route path="/categories" element={<CategoriesPage />} />
        <Route path="/en/categories" element={<CategoriesPage />} />

        <Route path="/collection/:id" element={<CollectionPage />} />
        <Route path="/en/collection/:id" element={<CollectionPage />} />

        <Route path="/subject/:slug" element={<SubjectPage />} />
        <Route path="/en/subject/:slug" element={<SubjectPage />} />

        <Route path="/path/:slug" element={<ReadingPathPage />} />
        <Route path="/en/path/:slug" element={<ReadingPathPage />} />

        <Route path="/about" element={<AboutPage />} />
        <Route path="/en/about" element={<AboutPage />} />

        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/en/privacy" element={<PrivacyPage />} />

        <Route path="/disclaimer" element={<DisclaimerPage />} />
        <Route path="/en/disclaimer" element={<DisclaimerPage />} />

        <Route path="/contact" element={<ContactPage />} />
        <Route path="/en/contact" element={<ContactPage />} />

        <Route
          path="/read/:ocaid"
          element={
            <Suspense fallback={<ReaderLoadingFallback />}>
              <ReaderPage />
            </Suspense>
          }
        />
        <Route
          path="/en/read/:ocaid"
          element={
            <Suspense fallback={<ReaderLoadingFallback />}>
              <ReaderPage />
            </Suspense>
          }
        />

        <Route path="/library" element={<LibraryPage />} />
        <Route path="/en/library" element={<LibraryPage />} />

        <Route path="/list" element={<ShareListPage />} />
        <Route path="/en/list" element={<ShareListPage />} />

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
