import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const CURATED_PATH = path.join(ROOT_DIR, 'public', 'curated.json');
const PATHS_PATH = path.join(ROOT_DIR, 'public', 'paths.json');
const ABOUT_FAQ_PATH = path.join(ROOT_DIR, 'src', 'i18n', 'aboutFaq.json');

function parseEnvValue(rawValue) {
  const trimmed = rawValue.trim();
  if (!trimmed) {
    return '';
  }
  const quote = trimmed[0];
  if ((quote === '"' || quote === "'") && trimmed.length >= 2) {
    const closingIdx = trimmed.indexOf(quote, 1);
    if (closingIdx !== -1) {
      return trimmed.slice(1, closingIdx).trim();
    }
  }
  const inlineCommentIdx = trimmed.search(/\s+#/);
  return (inlineCommentIdx === -1 ? trimmed : trimmed.slice(0, inlineCommentIdx)).trim();
}

function loadEnvFiles() {
  // Match Vite production precedence without overwriting process.env (e.g., CI/Cloudflare).
  const envFiles = ['.env.production.local', '.env.local', '.env.production', '.env'];
  const initialKeys = new Set(Object.keys(process.env));
  const resolved = {};

  for (const filename of [...envFiles].reverse()) {
    const filePath = path.join(ROOT_DIR, filename);
    if (!fs.existsSync(filePath)) {
      continue;
    }
    const content = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) {
        continue;
      }
      const match = line.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/);
      if (!match) {
        continue;
      }
      const key = match[1];
      if (!initialKeys.has(key)) {
        resolved[key] = parseEnvValue(match[2]);
      }
    }
  }

  for (const [key, value] of Object.entries(resolved)) {
    process.env[key] = value;
  }
}

function normalizeAdSenseClient(rawValue) {
  const cleaned = String(rawValue || '').trim();
  if (!cleaned) {
    return { clientId: '', pubId: '' };
  }
  const pubMatch = cleaned.match(/^(?:ca-)?(pub-\d+)$/i);
  if (pubMatch) {
    const pubId = pubMatch[1].toLowerCase();
    return { clientId: `ca-${pubId}`, pubId };
  }
  const digitsMatch = cleaned.match(/^(\d{10,24})$/);
  if (digitsMatch) {
    const pubId = `pub-${digitsMatch[1]}`;
    return { clientId: `ca-${pubId}`, pubId };
  }
  return { clientId: '', pubId: '' };
}

loadEnvFiles();

const SITE_URL = (process.env.VITE_SITE_URL || 'https://nakamoto.eu.org').replace(/\/+$/, '');
const { clientId: ADSENSE_CLIENT, pubId: ADSENSE_PUB_ID } = normalizeAdSenseClient(
  process.env.VITE_ADSENSE_CLIENT,
);

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function serializeJsonLd(data) {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

function buildBreadcrumbListJsonLd(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.label,
      item: item.url,
    })),
  };
}

function renderBreadcrumbNav(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return '';
  }
  const lis = items
    .map((item, idx) => {
      const isLast = idx === items.length - 1;
      if (isLast || !item.href) {
        return `<li aria-current="page">${escapeHtml(item.label)}</li>`;
      }
      return `<li><a href="${escapeHtml(item.href)}">${escapeHtml(item.label)}</a></li>`;
    })
    .join('\n            ');
  return `<nav aria-label="Breadcrumb">
          <ol>
            ${lis}
          </ol>
        </nav>`;
}

function getBookCoverLarge(book) {
  if (typeof book.cover_id === 'number' && book.cover_id > 0) {
    return `https://covers.openlibrary.org/b/id/${book.cover_id}-L.jpg`;
  }
  return `https://archive.org/services/img/${encodeURIComponent(book.ocaid)}`;
}

function getOpenLibraryUrl(workKey) {
  if (!workKey) {
    return 'https://openlibrary.org';
  }
  const normalized = workKey.startsWith('/') ? workKey : `/${workKey}`;
  return `https://openlibrary.org${normalized}`;
}

function getArchiveUrl(ocaid) {
  return `https://archive.org/details/${encodeURIComponent(ocaid)}`;
}

function splitAuthorName(fullName) {
  const cleaned = String(fullName || '')
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) {
    return { first: '', last: '' };
  }
  if (cleaned.includes(',')) {
    const [rawLast, ...rest] = cleaned.split(',');
    return { last: (rawLast || '').trim(), first: rest.join(' ').trim() };
  }
  const parts = cleaned.split(' ');
  if (parts.length === 1) {
    return { first: '', last: parts[0] || '' };
  }
  return {
    last: parts[parts.length - 1] || '',
    first: parts.slice(0, -1).join(' '),
  };
}

function toInitials(firstName) {
  return firstName
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => `${(part[0] || '').toUpperCase()}.`)
    .join(' ');
}

function formatApaCitation(book, locale, url) {
  const unknownAuthor = locale === 'id' ? 'Anonim' : 'Anonymous';
  const noDate = locale === 'id' ? 't.t.' : 'n.d.';
  const authors = Array.isArray(book.authors) ? book.authors : [];
  let authorPart = unknownAuthor;
  if (authors.length > 0) {
    const formatted = authors.map((name) => {
      const { first, last } = splitAuthorName(name);
      return first ? `${last}, ${toInitials(first)}` : last;
    });
    if (formatted.length === 1) {
      authorPart = formatted[0];
    } else if (formatted.length === 2) {
      authorPart = `${formatted[0]} & ${formatted[1]}`;
    } else {
      authorPart = `${formatted.slice(0, -1).join(', ')}, & ${formatted[formatted.length - 1]}`;
    }
  }
  const yearStr = book.first_publish_year ? String(book.first_publish_year) : noDate;
  return `${authorPart} (${yearStr}). ${book.title}. Internet Archive / Nakamoto. ${url}`;
}

function formatMlaCitation(book, locale, url) {
  const unknownAuthor = locale === 'id' ? 'Anonim' : 'Anonymous';
  const noDate = locale === 'id' ? 't.t.' : 'n.d.';
  const authors = Array.isArray(book.authors) ? book.authors : [];
  let authorPart = unknownAuthor;
  if (authors.length > 0) {
    const first = splitAuthorName(authors[0]);
    const firstFmt = first.first ? `${first.last}, ${first.first}` : first.last;
    if (authors.length === 1) {
      authorPart = firstFmt;
    } else if (authors.length === 2) {
      const conj = locale === 'id' ? 'dan' : 'and';
      authorPart = `${firstFmt}, ${conj} ${authors[1]}`;
    } else {
      authorPart = `${firstFmt}, et al.`;
    }
  }
  const authorWithPeriod = authorPart.endsWith('.') ? authorPart : `${authorPart}.`;
  const yearStr = book.first_publish_year ? String(book.first_publish_year) : noDate;
  return `${authorWithPeriod} ${book.title}. ${yearStr}. Internet Archive / Nakamoto, ${url}.`;
}

function formatReadingTime(readingMinutes, locale) {
  if (typeof readingMinutes !== 'number' || readingMinutes <= 0) {
    return null;
  }
  if (readingMinutes >= 90) {
    const hrs = Math.round(readingMinutes / 60);
    return locale === 'id' ? `±${hrs} jam baca` : `±${hrs} hr read`;
  }
  return locale === 'id' ? `±${readingMinutes} menit baca` : `±${readingMinutes} min read`;
}

function selectRelatedBooks(target, allBooks, limit = 6) {
  const targetCols = new Set(target.collection_ids || []);
  const targetSubjects = new Set((target.subjects || []).map((s) => s.toLowerCase()));
  const targetLang = Array.isArray(target.language) && target.language[0]
    ? target.language[0].toLowerCase()
    : null;

  return allBooks
    .filter((candidate) => candidate.ocaid !== target.ocaid)
    .map((candidate) => {
      let score = 0;
      for (const colId of candidate.collection_ids || []) {
        if (targetCols.has(colId)) {
          score += 3;
        }
      }
      for (const subj of candidate.subjects || []) {
        if (targetSubjects.has(subj.toLowerCase())) {
          score += 2;
        }
      }
      const candLang = Array.isArray(candidate.language) && candidate.language[0]
        ? candidate.language[0].toLowerCase()
        : null;
      if (targetLang && candLang && targetLang === candLang) {
        score += 1;
      }
      if (target.era && target.era !== 'unknown' && candidate.era === target.era) {
        score += 1;
      }
      return { book: candidate, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.book.title.localeCompare(b.book.title))
    .slice(0, limit)
    .map((entry) => entry.book);
}

function renderPageHtml(baseTemplate, options) {
  const {
    lang,
    title,
    description,
    canonicalUrl,
    idUrl,
    enUrl,
    ogType,
    ogLocale,
    ogAlternateLocale,
    ogImage,
    jsonLd,
    rootHtml,
  } = options;

  const schemas = Array.isArray(jsonLd) ? jsonLd : jsonLd ? [jsonLd] : [];
  const jsonLdScripts = schemas.map((schema, idx) =>
    idx === 0
      ? `    <script id="susunan-jsonld" type="application/ld+json">${serializeJsonLd(schema)}</script>`
      : `    <script type="application/ld+json">${serializeJsonLd(schema)}</script>`,
  );

  const headInjected = [
    `    <meta name="robots" content="index, follow" />`,
    `    <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
    `    <link rel="alternate" hreflang="id" href="${escapeHtml(idUrl)}" />`,
    `    <link rel="alternate" hreflang="en" href="${escapeHtml(enUrl)}" />`,
    `    <link rel="alternate" hreflang="x-default" href="${escapeHtml(enUrl)}" />`,
    `    <meta property="og:site_name" content="Nakamoto" />`,
    `    <meta property="og:type" content="${escapeHtml(ogType)}" />`,
    `    <meta property="og:title" content="${escapeHtml(title)}" />`,
    `    <meta property="og:description" content="${escapeHtml(description)}" />`,
    `    <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
    `    <meta property="og:locale" content="${escapeHtml(ogLocale)}" />`,
    `    <meta property="og:locale:alternate" content="${escapeHtml(ogAlternateLocale)}" />`,
    ...(ogImage
      ? [
          `    <meta property="og:image" content="${escapeHtml(ogImage)}" />`,
          `    <meta name="twitter:card" content="summary_large_image" />`,
          `    <meta name="twitter:title" content="${escapeHtml(title)}" />`,
          `    <meta name="twitter:description" content="${escapeHtml(description)}" />`,
          `    <meta name="twitter:image" content="${escapeHtml(ogImage)}" />`,
        ]
      : []),
    ...(ADSENSE_CLIENT
      ? [
          `    <meta name="google-adsense-account" content="${escapeHtml(ADSENSE_CLIENT)}" />`,
          `    <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(ADSENSE_CLIENT)}" crossorigin="anonymous"></script>`,
        ]
      : []),
    ...jsonLdScripts,
  ].join('\n');

  let html = baseTemplate;
  html = html.replace(/<html\s+lang="[^"]*">/i, `<html lang="${escapeHtml(lang)}">`);
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title)}</title>`);
  html = html.replace(
    /<meta\s+name="description"[\s\S]*?\/>/i,
    `<meta name="description" content="${escapeHtml(description)}" />`,
  );
  html = html.replace(/<\/head>/i, `${headInjected}\n  </head>`);
  html = html.replace(
    /<div\s+id="root"><\/div>/i,
    `<div id="root">${rootHtml}</div>`,
  );

  return html;
}

function buildHomeRootHtml(locale, catalog, paths) {
  const isEn = locale === 'en';
  const homePath = isEn ? '/en' : '/';
  const otherPath = isEn ? '/' : '/en';
  const otherLabel = isEn ? 'Bahasa Indonesia' : 'English';
  const aboutPath = isEn ? '/en/about' : '/about';
  const aboutLabel = isEn ? 'About & Public Domain FAQ' : 'Tentang & FAQ Domain Publik';
  const categoriesPath = isEn ? '/en/categories' : '/categories';
  const categoriesLabel = isEn ? 'Category Directory' : 'Direktori Kategori';
  const heading = isEn
    ? 'Read classic books free, right in your browser.'
    : 'Baca buku klasik gratis, langsung melalui browser.';
  const intro = isEn
    ? 'Public domain editions from Open Library & Internet Archive, saved directly in your browser without an account.'
    : 'Koleksi domain publik dari Open Library & Internet Archive, tersimpan langsung di browser tanpa login.';
  const collectionsHeading = isEn ? 'Browse Categories' : 'Telusuri Kategori';
  const shelfHeading = isEn ? 'Featured Curated Books' : 'Buku Kurasi Pilihan';
  const pathsHeading = isEn ? 'Reading Paths' : 'Jalur Bacaan';

  // Healthy link density: 10 categories + all reading paths + spotlight & 20 featured curated books.
  const featuredBooks = [];
  const seenOcaids = new Set();
  for (const spotOcaid of catalog.spotlight_ocaids || []) {
    const spotBook = catalog.books.find((b) => b.ocaid === spotOcaid);
    if (spotBook && !seenOcaids.has(spotBook.ocaid)) {
      seenOcaids.add(spotBook.ocaid);
      featuredBooks.push(spotBook);
    }
  }
  for (const col of catalog.collections || []) {
    const colMatches = catalog.books.filter(
      (b) => Array.isArray(b.collection_ids) && b.collection_ids.includes(col.id),
    );
    for (const candidate of colMatches.slice(0, 2)) {
      if (!seenOcaids.has(candidate.ocaid) && featuredBooks.length < 22) {
        seenOcaids.add(candidate.ocaid);
        featuredBooks.push(candidate);
      }
    }
  }
  for (const book of catalog.books) {
    if (featuredBooks.length >= 22) {
      break;
    }
    if (!seenOcaids.has(book.ocaid)) {
      seenOcaids.add(book.ocaid);
      featuredBooks.push(book);
    }
  }

  const collectionList = catalog.collections
    .map((c) => {
      const colHref = isEn
        ? `/en/collection/${encodeURIComponent(c.id)}`
        : `/collection/${encodeURIComponent(c.id)}`;
      return `<li><a href="${colHref}">${escapeHtml(c.title[locale])}</a> — ${escapeHtml(c.description[locale])}</li>`;
    })
    .join('\n          ');

  const pathList = paths
    .map((p) => {
      const pathHref = isEn
        ? `/en/path/${encodeURIComponent(p.slug)}`
        : `/path/${encodeURIComponent(p.slug)}`;
      return `<li><a href="${pathHref}">${escapeHtml(p.title[locale])}</a> — ${escapeHtml(p.summary[locale])}</li>`;
    })
    .join('\n          ');

  const bookItems = featuredBooks
    .map((book) => {
      const href = isEn
        ? `/en/book/${encodeURIComponent(book.ocaid)}`
        : `/book/${encodeURIComponent(book.ocaid)}`;
      const authors =
        Array.isArray(book.authors) && book.authors.length > 0 ? book.authors.join(', ') : '';
      return `<li><a href="${href}">${escapeHtml(book.title)}</a>${authors ? ` — ${escapeHtml(authors)}` : ''}</li>`;
    })
    .join('\n          ');

  return `
      <main data-prerendered="true">
        <header>
          <a href="${homePath}">Nakamoto</a>
          <nav aria-label="Navigation">
            <a href="${categoriesPath}">${escapeHtml(categoriesLabel)}</a>
            <a href="${aboutPath}">${escapeHtml(aboutLabel)}</a>
            <a href="${otherPath}">${otherLabel}</a>
          </nav>
        </header>
        <h1>${escapeHtml(heading)}</h1>
        <p>${escapeHtml(intro)}</p>
        <section>
          <h2>${escapeHtml(pathsHeading)}</h2>
          <ul>
          ${pathList}
          </ul>
        </section>
        <section>
          <h2>${escapeHtml(collectionsHeading)}</h2>
          <ul>
          ${collectionList}
          </ul>
        </section>
        <section>
          <h2>${escapeHtml(shelfHeading)}</h2>
          <ul>
          ${bookItems}
          </ul>
        </section>
      </main>`;
}

function buildBookRootHtml(locale, book, catalog, readingPaths) {
  const isEn = locale === 'en';
  const homePath = isEn ? '/en' : '/';
  const homeLabel = isEn ? 'Home' : 'Beranda';
  const categoriesPath = isEn ? '/en/categories' : '/categories';
  const categoriesLabel = isEn ? 'Categories' : 'Kategori';
  const readPath = isEn
    ? `/en/read/${encodeURIComponent(book.ocaid)}`
    : `/read/${encodeURIComponent(book.ocaid)}`;
  const readLabel = isEn ? 'Start Reading' : 'Mulai Baca';
  const otherLocalePath = isEn
    ? `/book/${encodeURIComponent(book.ocaid)}`
    : `/en/book/${encodeURIComponent(book.ocaid)}`;
  const otherLocaleLabel = isEn ? 'Baca dalam Bahasa Indonesia' : 'Read in English';

  const authorsList =
    Array.isArray(book.authors) && book.authors.length > 0
      ? book.authors
      : [isEn ? 'Unknown author' : 'Penulis tidak tercatat'];
  const authorsText = authorsList.join(', ');
  const yearText = book.first_publish_year ? String(book.first_publish_year) : null;

  const collections = Array.isArray(catalog.collections) ? catalog.collections : [];
  const primaryCol = collections.find(
    (c) => Array.isArray(book.collection_ids) && book.collection_ids.includes(c.id),
  );

  const crumbItems = [
    { label: homeLabel, href: homePath },
    ...(primaryCol
      ? [
          { label: categoriesLabel, href: categoriesPath },
          {
            label: primaryCol.title[locale],
            href: isEn
              ? `/en/collection/${encodeURIComponent(primaryCol.id)}`
              : `/collection/${encodeURIComponent(primaryCol.id)}`,
          },
        ]
      : []),
    { label: book.title },
  ];

  const hasEpub = Boolean(book.assets?.epub_file);
  const hasPdf = Boolean(book.assets?.pdf_file);
  const hasIiif = Boolean(book.assets?.has_iiif);
  const formatLabels = [];
  if (hasEpub) {
    formatLabels.push(isEn ? 'Reflowable EPUB' : 'Teks Reflowable (EPUB)');
  }
  if (hasIiif) {
    formatLabels.push(isEn ? 'Original IIIF Page Scans' : 'Pindaian Asli (IIIF)');
  }
  if (hasPdf) {
    formatLabels.push(isEn ? 'PDF Download' : 'Unduhan PDF');
  }
  const formatsSummary =
    formatLabels.length > 0
      ? formatLabels.join(', ')
      : isEn
        ? 'Online Browser Reader'
        : 'Pembaca Online di Browser';

  const durationText = formatReadingTime(book.reading_minutes, locale);
  const pageText = book.page_count
    ? `${book.page_count} ${isEn ? 'pages' : 'halaman'}`
    : null;

  const introSentence = isEn
    ? `${book.title} by ${authorsText}${yearText ? ` (${yearText})` : ''} is available as a verified free public domain edition on Nakamoto${pageText ? ` spanning ${pageText}` : ''}${durationText ? ` (${durationText})` : ''}. Available formats: ${formatsSummary}.`
    : `${book.title} karya ${authorsText}${yearText ? ` terbitan tahun ${yearText}` : ''} tersedia sebagai edisi domain publik terverifikasi yang dapat dibaca gratis tanpa login di Nakamoto${pageText ? ` dengan total ${pageText}` : ''}${durationText ? ` (${durationText})` : ''}. Format tersedia: ${formatsSummary}.`;

  const coverUrl = getBookCoverLarge(book);
  const coverAlt = isEn
    ? `Book cover of ${book.title} by ${authorsText}${yearText ? ` published in ${yearText}` : ''}`
    : `Sampul buku ${book.title} karya ${authorsText}${yearText ? ` terbitan ${yearText}` : ''}`;

  const localizedSynopsis = book.description_i18n?.[locale] ?? null;
  const rawDescription =
    typeof book.description === 'string' && book.description.trim()
      ? book.description.trim()
      : null;
  const editorialNote = book.editorial_note?.[locale] ?? null;
  const bookLangs = Array.isArray(book.language) ? book.language : [];
  const isIndonesianSource = bookLangs.some((l) => String(l).toLowerCase().startsWith('ind'));

  let summarySectionHtml = '';
  if (editorialNote || localizedSynopsis || rawDescription) {
    const parts = [];
    if (editorialNote) {
      parts.push(`<p>${escapeHtml(editorialNote)}</p>`);
    }
    if (localizedSynopsis) {
      parts.push(`<p>${escapeHtml(localizedSynopsis)}</p>`);
    } else if (rawDescription) {
      const langAttr = !isEn && !isIndonesianSource ? ' lang="en"' : '';
      parts.push(`<p${langAttr}>${escapeHtml(rawDescription)}</p>`);
    }
    summarySectionHtml = `
          <section>
            <h2>${escapeHtml(isEn ? 'Summary & Curatorial Note' : 'Ringkasan & Catatan Kuratorial')}</h2>
            ${parts.join('\n            ')}
          </section>`;
  }

  const openingLineSectionHtml = book.first_sentence
    ? `
          <section>
            <h2>${escapeHtml(isEn ? 'Opening Line' : 'Kutipan Pembuka')}</h2>
            <blockquote${!isEn && !isIndonesianSource ? ' lang="en"' : ''}>“${escapeHtml(book.first_sentence)}”</blockquote>
          </section>`
    : '';

  const authorsMap = catalog.authors || {};
  const primaryAuthorKey = Array.isArray(book.author_keys) ? book.author_keys[0] : null;
  const authorProfile = primaryAuthorKey ? authorsMap[primaryAuthorKey] : null;
  const authorOtherBooks = primaryAuthorKey
    ? catalog.books.filter(
        (cand) =>
          cand.ocaid !== book.ocaid &&
          Array.isArray(cand.author_keys) &&
          cand.author_keys.includes(primaryAuthorKey),
      ).slice(0, 6)
    : [];

  let authorSectionHtml = '';
  if (authorProfile || authorOtherBooks.length > 0) {
    const authorDisplayName = authorProfile?.name || authorsText;
    const lifespan = [authorProfile?.birth_date, authorProfile?.death_date]
      .filter(Boolean)
      .join(' – ');
    const bioLangAttr = !isEn && authorProfile?.bio ? ' lang="en"' : '';
    const otherBooksHtml = authorOtherBooks.length > 0
      ? `<ul>
              ${authorOtherBooks
                .map((other) => {
                  const href = isEn
                    ? `/en/book/${encodeURIComponent(other.ocaid)}`
                    : `/book/${encodeURIComponent(other.ocaid)}`;
                  return `<li><a href="${href}">${escapeHtml(other.title)}</a></li>`;
                })
                .join('\n              ')}
            </ul>`
      : '';
    authorSectionHtml = `
          <section>
            <h2>${escapeHtml(isEn ? `About ${authorDisplayName}` : `Tentang Penulis: ${authorDisplayName}`)}</h2>
            ${lifespan ? `<p>${escapeHtml(lifespan)}</p>` : ''}
            ${authorProfile?.bio ? `<p${bioLangAttr}>${escapeHtml(authorProfile.bio)}</p>` : ''}
            ${otherBooksHtml}
          </section>`;
  }

  const canonicalBookUrl = isEn
    ? `${SITE_URL}/en/book/${encodeURIComponent(book.ocaid)}`
    : `${SITE_URL}/book/${encodeURIComponent(book.ocaid)}`;
  const apaCitation = formatApaCitation(book, locale, canonicalBookUrl);
  const mlaCitation = formatMlaCitation(book, locale, canonicalBookUrl);

  const relatedBooks = selectRelatedBooks(book, catalog.books, 6);
  const containingPaths = readingPaths.filter((p) =>
    Array.isArray(p.steps) && p.steps.some((step) => step.ocaid === book.ocaid),
  );

  const relatedLinksHtml = relatedBooks
    .map((rel) => {
      const href = isEn
        ? `/en/book/${encodeURIComponent(rel.ocaid)}`
        : `/book/${encodeURIComponent(rel.ocaid)}`;
      return `<li><a href="${href}">${escapeHtml(rel.title)}</a></li>`;
    })
    .join('\n              ');

  const pathLinksHtml = containingPaths
    .map((rp) => {
      const href = isEn
        ? `/en/path/${encodeURIComponent(rp.slug)}`
        : `/path/${encodeURIComponent(rp.slug)}`;
      return `<li><a href="${href}">${escapeHtml(rp.title[locale])}</a></li>`;
    })
    .join('\n              ');

  return `
      <main data-prerendered="true">
        ${renderBreadcrumbNav(crumbItems)}
        <p><a href="${otherLocalePath}">${escapeHtml(otherLocaleLabel)}</a></p>
        <article>
          <h1>${escapeHtml(book.title)}</h1>
          <p>${escapeHtml(introSentence)}</p>
          <img src="${escapeHtml(coverUrl)}" alt="${escapeHtml(coverAlt)}" width="400" height="600" />
          <p><a href="${readPath}">${escapeHtml(readLabel)}</a></p>
          ${summarySectionHtml}
          ${openingLineSectionHtml}
          <section>
            <h2>${escapeHtml(isEn ? 'Edition Facts & Reading Formats' : 'Informasi Edisi & Format Baca')}</h2>
            <dl>
              <dt>${escapeHtml(isEn ? 'Author' : 'Penulis')}</dt>
              <dd>${escapeHtml(authorsText)}</dd>
              ${yearText ? `<dt>${escapeHtml(isEn ? 'First Published' : 'Tahun Terbit')}</dt>\n              <dd>${escapeHtml(yearText)}</dd>` : ''}
              ${bookLangs.length > 0 ? `<dt>${escapeHtml(isEn ? 'Language' : 'Bahasa')}</dt>\n              <dd>${escapeHtml(bookLangs.join(', ').toUpperCase())}</dd>` : ''}
              ${pageText ? `<dt>${escapeHtml(isEn ? 'Page Count' : 'Jumlah Halaman')}</dt>\n              <dd>${escapeHtml(pageText)}</dd>` : ''}
              ${durationText ? `<dt>${escapeHtml(isEn ? 'Estimated Reading Time' : 'Estimasi Waktu Baca')}</dt>\n              <dd>${escapeHtml(durationText)}</dd>` : ''}
              <dt>${escapeHtml(isEn ? 'Copyright Status' : 'Status Hak Cipta')}</dt>
              <dd>${escapeHtml(isEn ? 'Verified Public Domain (Free Access)' : 'Domain Publik Terverifikasi (Akses Gratis)')}</dd>
              <dt>${escapeHtml(isEn ? 'Available Formats' : 'Format Baca Tersedia')}</dt>
              <dd>${escapeHtml(formatsSummary)}</dd>
              <dt>Internet Archive ID</dt>
              <dd>${escapeHtml(book.ocaid)}</dd>
            </dl>
          </section>
          ${authorSectionHtml}
          <section>
            <h2>${escapeHtml(isEn ? `How to Cite ${book.title}` : `Cara Mengutip ${book.title}`)}</h2>
            <dl>
              <dt>APA 7</dt>
              <dd>${escapeHtml(apaCitation)}</dd>
              <dt>MLA 9</dt>
              <dd>${escapeHtml(mlaCitation)}</dd>
            </dl>
          </section>
          ${
            relatedBooks.length > 0 || containingPaths.length > 0
              ? `<section>
            <h2>${escapeHtml(isEn ? 'Related Books & Reading Paths' : 'Buku Terkait & Jalur Bacaan')}</h2>
            ${relatedLinksHtml ? `<ul>\n              ${relatedLinksHtml}\n            </ul>` : ''}
            ${pathLinksHtml ? `<ul>\n              ${pathLinksHtml}\n            </ul>` : ''}
          </section>`
              : ''
          }
          <p>
            <a href="${escapeHtml(getArchiveUrl(book.ocaid))}" rel="noopener noreferrer nofollow">Internet Archive</a>
            |
            <a href="${escapeHtml(getOpenLibraryUrl(book.work_key))}" rel="noopener noreferrer nofollow">Open Library</a>
          </p>
        </article>
      </main>`;
}

function buildCategoriesRootHtml(locale, collections) {
  const isEn = locale === 'en';
  const homePath = isEn ? '/en' : '/';
  const homeLabel = isEn ? 'Home' : 'Beranda';
  const categoriesLabel = isEn ? 'Categories' : 'Kategori';
  const otherPath = isEn ? '/categories' : '/en/categories';
  const otherLabel = isEn ? 'Baca dalam Bahasa Indonesia' : 'Read in English';
  const heading = isEn ? 'Book Category Directory' : 'Direktori Kategori Buku';
  const intro = isEn
    ? 'Ten public domain subject areas and focused sub-topics organized for structured browsing.'
    : 'Sepuluh bidang bacaan domain publik beserta sub-topik terarah untuk menelusuri karya klasik secara sistematis.';

  const sections = collections
    .map((col) => {
      const colHref = isEn
        ? `/en/collection/${encodeURIComponent(col.id)}`
        : `/collection/${encodeURIComponent(col.id)}`;
      const subLinks = Array.isArray(col.subtopics)
        ? col.subtopics
            .map((sub) => {
              const subHref = isEn
                ? `/en/subject/${encodeURIComponent(sub.slug)}`
                : `/subject/${encodeURIComponent(sub.slug)}`;
              return `<li><a href="${subHref}">${escapeHtml(sub.label[locale])}</a></li>`;
            })
            .join('\n              ')
        : '';
      return `<section>
          <h2><a href="${colHref}">${escapeHtml(col.title[locale])}</a></h2>
          <p>${escapeHtml(col.description[locale])}</p>
          ${subLinks ? `<ul>\n              ${subLinks}\n            </ul>` : ''}
        </section>`;
    })
    .join('\n        ');

  return `
      <main data-prerendered="true">
        ${renderBreadcrumbNav([{ label: homeLabel, href: homePath }, { label: categoriesLabel }])}
        <p><a href="${otherPath}">${escapeHtml(otherLabel)}</a></p>
        <h1>${escapeHtml(heading)}</h1>
        <p>${escapeHtml(intro)}</p>
        ${sections}
      </main>`;
}

function buildCollectionRootHtml(locale, collection, books) {
  const isEn = locale === 'en';
  const homePath = isEn ? '/en' : '/';
  const homeLabel = isEn ? 'Home' : 'Beranda';
  const categoriesPath = isEn ? '/en/categories' : '/categories';
  const categoriesLabel = isEn ? 'Categories' : 'Kategori';
  const otherPath = isEn
    ? `/collection/${encodeURIComponent(collection.id)}`
    : `/en/collection/${encodeURIComponent(collection.id)}`;
  const otherLabel = isEn ? 'Baca dalam Bahasa Indonesia' : 'Read in English';
  const intro = collection.editorial_intro?.[locale] ?? collection.description[locale];

  const shortCount = books.filter((b) => b.duration_bucket === 'short').length;
  const medCount = books.filter((b) => b.duration_bucket === 'medium').length;
  const longCount = books.filter((b) => b.duration_bucket === 'long').length;

  const durationGuideText = isEn
    ? `This curated shelf includes ${books.length} verified public-domain works (${shortCount} short reads under 120 pages, ${medCount} medium editions, and ${longCount} long-form volumes).`
    : `Rak kurasi ini menghimpun ${books.length} karya domain publik terverifikasi (${shortCount} bacaan ringkas di bawah 120 halaman, ${medCount} edisi sedang, dan ${longCount} jilid panjang).`;

  const subtopicItems = Array.isArray(collection.subtopics)
    ? collection.subtopics
        .map((sub) => {
          const href = isEn
            ? `/en/subject/${encodeURIComponent(sub.slug)}`
            : `/subject/${encodeURIComponent(sub.slug)}`;
          return `<li><a href="${href}">${escapeHtml(sub.label[locale])}</a></li>`;
        })
        .join('\n          ')
    : '';

  const bookItems = books
    .map((book) => {
      const href = isEn
        ? `/en/book/${encodeURIComponent(book.ocaid)}`
        : `/book/${encodeURIComponent(book.ocaid)}`;
      const authors = Array.isArray(book.authors) ? book.authors.join(', ') : '';
      return `<li><a href="${href}">${escapeHtml(book.title)}</a>${authors ? ` — ${escapeHtml(authors)}` : ''}</li>`;
    })
    .join('\n          ');

  return `
      <main data-prerendered="true">
        ${renderBreadcrumbNav([
          { label: homeLabel, href: homePath },
          { label: categoriesLabel, href: categoriesPath },
          { label: collection.title[locale] },
        ])}
        <p><a href="${otherPath}">${escapeHtml(otherLabel)}</a></p>
        <article>
          <h1>${escapeHtml(collection.title[locale])}</h1>
          <p>${escapeHtml(intro)}</p>
          <section>
            <h2>${escapeHtml(isEn ? 'Reading Duration Guide' : 'Panduan Durasi Baca')}</h2>
            <p>${escapeHtml(durationGuideText)}</p>
          </section>
          ${subtopicItems ? `<section>\n            <h2>${escapeHtml(isEn ? 'Sub-topics' : 'Sub-topik')}</h2>\n            <ul>\n          ${subtopicItems}\n            </ul>\n          </section>` : ''}
          <section>
            <h2>${escapeHtml(isEn ? 'Curated Works in This Collection' : 'Buku Kurasi dalam Koleksi Ini')}</h2>
            <ul>
          ${bookItems}
            </ul>
          </section>
        </article>
      </main>`;
}

function buildPathRootHtml(locale, readingPath, booksMap) {
  const isEn = locale === 'en';
  const homePath = isEn ? '/en' : '/';
  const homeLabel = isEn ? 'Home' : 'Beranda';
  const otherPath = isEn
    ? `/path/${encodeURIComponent(readingPath.slug)}`
    : `/en/path/${encodeURIComponent(readingPath.slug)}`;
  const otherLabel = isEn ? 'Baca dalam Bahasa Indonesia' : 'Read in English';
  const audienceNote = readingPath.audience_note?.[locale] ?? null;

  const stepItems = readingPath.steps
    .map((step) => {
      const book = booksMap.get(step.ocaid);
      if (!book) {
        return '';
      }
      const href = isEn
        ? `/en/book/${encodeURIComponent(book.ocaid)}`
        : `/book/${encodeURIComponent(book.ocaid)}`;
      return `<li><a href="${href}">${escapeHtml(book.title)}</a> — ${escapeHtml(step.step_note[locale])}</li>`;
    })
    .filter(Boolean)
    .join('\n          ');

  return `
      <main data-prerendered="true">
        ${renderBreadcrumbNav([{ label: homeLabel, href: homePath }, { label: readingPath.title[locale] }])}
        <p><a href="${otherPath}">${escapeHtml(otherLabel)}</a></p>
        <article>
          <h1>${escapeHtml(readingPath.title[locale])}</h1>
          <p>${escapeHtml(readingPath.summary[locale])}</p>
          <p>${escapeHtml(isEn ? `Estimated total reading time: ±${readingPath.estimated_total_hours} hrs` : `Estimasi total waktu baca: ±${readingPath.estimated_total_hours} jam`)}</p>
          ${
            audienceNote
              ? `<section>\n            <h2>${escapeHtml(isEn ? 'Who This Path Is For' : 'Untuk Siapa Jalur Ini')}</h2>\n            <p>${escapeHtml(audienceNote)}</p>\n          </section>`
              : ''
          }
          <section>
            <h2>${escapeHtml(isEn ? 'Reading Sequence' : 'Urutan Bacaan')}</h2>
            <ol>
          ${stepItems}
            </ol>
          </section>
        </article>
      </main>`;
}

function buildAboutRootHtml(locale, aboutContent) {
  const isEn = locale === 'en';
  const homePath = isEn ? '/en' : '/';
  const homeLabel = isEn ? 'Home' : 'Beranda';
  const aboutLabel = isEn ? 'About' : 'Tentang';
  const otherPath = isEn ? '/about' : '/en/about';
  const otherLabel = isEn ? 'Baca dalam Bahasa Indonesia' : 'Read in English';

  const faqItems = aboutContent.faqs
    .map(
      (faq) =>
        `<dt>${escapeHtml(faq.question)}</dt><dd>${escapeHtml(faq.answer)}</dd>`,
    )
    .join('\n          ');

  return `
      <main data-prerendered="true">
        ${renderBreadcrumbNav([{ label: homeLabel, href: homePath }, { label: aboutLabel }])}
        <p><a href="${otherPath}">${escapeHtml(otherLabel)}</a></p>
        <article>
          <h1>${escapeHtml(aboutContent.title)}</h1>
          <p>${escapeHtml(aboutContent.subtitle)}</p>
          <section>
            <h2>${escapeHtml(aboutContent.publicDomainHeading)}</h2>
            <p>${escapeHtml(aboutContent.publicDomainBody)}</p>
          </section>
          <section>
            <h2>${escapeHtml(aboutContent.sourcesHeading)}</h2>
            <p>${escapeHtml(aboutContent.sourcesBody)}</p>
          </section>
          <section>
            <h2>${escapeHtml(aboutContent.privacyHeading)}</h2>
            <p>${escapeHtml(aboutContent.privacyBody)}</p>
          </section>
          <section>
            <h2>${escapeHtml(aboutContent.faqHeading)}</h2>
            <dl>
              ${faqItems}
            </dl>
          </section>
        </article>
      </main>`;
}

function buildPrivacyRootHtml(locale) {
  const isEn = locale === 'en';
  const homePath = isEn ? '/en' : '/';
  const homeLabel = isEn ? 'Home' : 'Beranda';
  const pageLabel = isEn ? 'Privacy Policy' : 'Kebijakan Privasi';
  const otherPath = isEn ? '/privacy' : '/en/privacy';
  const otherLabel = isEn ? 'Baca dalam Bahasa Indonesia' : 'Read in English';

  const copy = isEn
    ? {
        title: 'Privacy Policy',
        subtitle:
          'Clear details on how Nakamoto keeps reading data local in your browser, connects to open archives, and handles advertising on public catalog pages.',
        lastUpdatedLabel: 'Last updated',
        lastUpdatedDate: 'December 25, 2026',
        localHeading: 'Local browser storage (IndexedDB)',
        localBody:
          'Nakamoto runs completely client-side with no user accounts, login system, or personal Nakamoto database. Your reading shelves, page progress, bookmarks, highlights, margin notes, and typography preferences stay 100% local in your device’s IndexedDB and are never uploaded to any Nakamoto server. You can export or wipe them anytime from My Shelf.',
        apiHeading: 'Direct requests to Open Library and Internet Archive',
        apiBody:
          'When you run a live search, verify a book edition, or open EPUB streams and IIIF page scans, your browser issues standard GET requests directly to Open Library (openlibrary.org) and Internet Archive (archive.org / iiif.archive.org). Those network requests are governed by each archive provider’s own privacy policy.',
        adsHeading: 'Third-party advertising and Google AdSense cookies',
        adsBody:
          'To help cover domain registration and ongoing curation costs, public catalog pages on Nakamoto may display third-party ads served by Google AdSense. Third-party vendors, including Google, use cookies or web beacons to serve ads based on a user’s prior visits to Nakamoto or other websites across the internet.',
        googleLink: 'Manage Google Ads Settings',
        aboutAdsLink: 'YourAdChoices Opt-Out Portal',
        readerNote:
          'Distraction-free Reader guarantee: all Reader routes (/read/*) remain 100% ad-free so your long-form reading stays calm and uninterrupted.',
      }
    : {
        title: 'Kebijakan Privasi Nakamoto',
        subtitle:
          'Penjelasan transparan mengenai penyimpanan lokal di perangkat Anda, akses ke arsip terbuka, dan penayangan iklan pada halaman katalog publik.',
        lastUpdatedLabel: 'Terakhir diperbarui',
        lastUpdatedDate: '25 Desember 2026',
        localHeading: 'Data lokal di browser (IndexedDB)',
        localBody:
          'Nakamoto bekerja sepenuhnya di sisi klien tanpa akun, pendaftaran, maupun database server pribadi. Daftar rak buku, posisi halaman terakhir, bookmark, highlight, catatan tepi, dan preferensi tema bacaan disimpan 100% lokal di IndexedDB browser perangkat Anda. Data tersebut tidak pernah dikirim ke server Nakamoto dan dapat Anda ekspor atau hapus kapan saja melalui menu Rak Saya.',
        apiHeading: 'Permintaan langsung ke Open Library dan Internet Archive',
        apiBody:
          'Saat Anda menelusuri pencarian live, melihat detail buku, atau membuka file EPUB dan scan IIIF, browser Anda menghubungi API publik Open Library (openlibrary.org) dan Internet Archive (archive.org / iiif.archive.org) secara langsung menggunakan permintaan GET standar. Pemrosesan koneksi jaringan tersebut tunduk pada kebijakan privasi masing-masing pengelola arsip terbuka.',
        adsHeading: 'Iklan pihak ketiga dan cookie Google AdSense',
        adsBody:
          'Untuk mendukung biaya operasional domain dan pemeliharaan katalog kurasi, halaman katalog publik di Nakamoto dapat menayangkan iklan dari Google AdSense. Vendor pihak ketiga, termasuk Google, dapat menggunakan cookie atau web beacon untuk menayangkan iklan berdasarkan kunjungan Anda sebelumnya ke Nakamoto maupun situs web lain di internet.',
        googleLink: 'Kelola Preferensi Iklan Google (Ads Settings)',
        aboutAdsLink: 'Pilihan Privasi Iklan YourAdChoices',
        readerNote:
          'Komitmen ruang baca: seluruh rute Ruang Baca (/read/*) dijaga 100% bebas dari iklan agar pengalaman membaca buku klasik tetap tenang dan bebas gangguan.',
      };

  return `
      <main data-prerendered="true">
        ${renderBreadcrumbNav([{ label: homeLabel, href: homePath }, { label: pageLabel }])}
        <p><a href="${otherPath}">${escapeHtml(otherLabel)}</a></p>
        <article>
          <h1>${escapeHtml(copy.title)}</h1>
          <p>${escapeHtml(copy.subtitle)}</p>
          <p>${escapeHtml(copy.lastUpdatedLabel)}: ${escapeHtml(copy.lastUpdatedDate)}</p>
          <section>
            <h2>${escapeHtml(copy.localHeading)}</h2>
            <p>${escapeHtml(copy.localBody)}</p>
          </section>
          <section>
            <h2>${escapeHtml(copy.apiHeading)}</h2>
            <p>${escapeHtml(copy.apiBody)}</p>
          </section>
          <section>
            <h2>${escapeHtml(copy.adsHeading)}</h2>
            <p>${escapeHtml(copy.adsBody)}</p>
            <ul>
              <li><a href="https://adssettings.google.com" rel="noopener noreferrer">${escapeHtml(copy.googleLink)}</a></li>
              <li><a href="https://www.aboutads.info/choices/" rel="noopener noreferrer">${escapeHtml(copy.aboutAdsLink)}</a></li>
            </ul>
            <p>${escapeHtml(copy.readerNote)}</p>
          </section>
        </article>
      </main>`;
}

function buildDisclaimerRootHtml(locale) {
  const isEn = locale === 'en';
  const homePath = isEn ? '/en' : '/';
  const homeLabel = isEn ? 'Home' : 'Beranda';
  const pageLabel = isEn ? 'Disclaimer & Copyright' : 'Penafian & Hak Cipta';
  const otherPath = isEn ? '/disclaimer' : '/en/disclaimer';
  const otherLabel = isEn ? 'Baca dalam Bahasa Indonesia' : 'Read in English';

  const copy = isEn
    ? {
        title: 'Disclaimer & Copyright (DMCA)',
        subtitle:
          'Public domain scope, external file hosting attribution, and copyright removal procedures for Nakamoto.',
        pdHeading: 'Public domain catalog scope',
        pdBody:
          'Nakamoto provides a quiet discovery and reading interface for classic literature, history, philosophy, and science works believed to be in the public domain or openly dedicated to public access. Curated collections and live search queries filter strictly for Open Library ebook_access:public entries and verify against Internet Archive metadata that items are not borrow-restricted.',
        hostHeading: 'External archive hosting and attribution',
        hostBody:
          'Nakamoto does not host, mirror, or redistribute book files (.epub, .pdf, or IIIF scan images) on its own servers. Bibliographic records and cover images come from Open Library, while text streams and page scans load directly in your browser from Internet Archive.',
        dmcaHeading: 'Copyright & takedown procedure (DMCA)',
        dmcaBody:
          'Because copyright terms vary across jurisdictions, an edition may occasionally require review. If you are a copyright owner or authorized representative and believe a title listed in Nakamoto’s curated catalog infringes your rights, please email us directly:',
        requirements: [
          'The exact Nakamoto page URL in question (e.g. https://nakamoto.eu.org/en/book/...).',
          'The Internet Archive item identifier (ocaid) and edition title.',
          'Evidence of copyright ownership or authorization to act on the owner’s behalf.',
          'An active contact name and reply email address.',
        ],
        sla: 'Upon receiving a valid notice, we will remove the work from Nakamoto’s curated catalog and block it from display within 72 hours (3x24 hours). To request removal of the underlying source files from archive storage, please also submit a notice directly to Internet Archive.',
      }
    : {
        title: 'Penafian & Hak Cipta (DMCA)',
        subtitle:
          'Status domain publik katalog Nakamoto, sumber hosting file buku, serta prosedur pengajuan laporan hak cipta atau penghapusan konten.',
        pdHeading: 'Status domain publik koleksi',
        pdBody:
          'Nakamoto menyajikan indeks dan antarmuka baca untuk karya sastra, sejarah, filsafat, dan sains klasik yang diyakini berada di domain publik atau tersedia secara bebas untuk akses publik. Penyusunan katalog kurasi dan pencarian live secara ketat memfilter entri berstatus akses publik terbuka (ebook_access:public) serta menolak item pinjaman terbatas maupun arsip terkunci.',
        hostHeading: 'Sumber file buku dan hosting arsip eksternal',
        hostBody:
          'Nakamoto tidak meng-host atau mendistribusikan file buku (.epub, .pdf, maupun gambar halaman IIIF) di server sendiri. Seluruh metadata bibliografi dan sampul disediakan oleh Open Library, sedangkan file teks dan pindaian halaman diakses langsung oleh browser pengguna dari Internet Archive.',
        dmcaHeading: 'Prosedur laporan hak cipta dan penghapusan (DMCA & Takedown)',
        dmcaBody:
          'Meskipun penyaringan dilakukan secara berlapis, perbedaan yurisdiksi hak cipta dapat menyebabkan kekeliruan status pada edisi tertentu. Jika Anda adalah pemegang hak cipta atau perwakilan sah dan mendapati buku di katalog kurasi Nakamoto yang semestinya tidak ditampilkan, silakan kirim pemberitahuan resmi ke email pengelola:',
        requirements: [
          'URL lengkap halaman Nakamoto yang dilaporkan (misalnya https://nakamoto.eu.org/book/...).',
          'Pengenal item Internet Archive (ocaid) dan judul edisi terkait.',
          'Bukti kepemilikan hak cipta atau surat kuasa perwakilan sah atas karya tersebut.',
          'Informasi kontak aktif (nama dan alamat email balasan).',
        ],
        sla: 'Setelah verifikasi laporan diterima, kami berkomitmen menghapus buku terkait dari katalog kurasi Nakamoto serta memblokir tampilannya dalam waktu maksimal 3x24 jam. Untuk penghapusan file sumber dari server arsip asal, silakan ajukan pula laporan ke pengelola Internet Archive.',
      };

  return `
      <main data-prerendered="true">
        ${renderBreadcrumbNav([{ label: homeLabel, href: homePath }, { label: pageLabel }])}
        <p><a href="${otherPath}">${escapeHtml(otherLabel)}</a></p>
        <article>
          <h1>${escapeHtml(copy.title)}</h1>
          <p>${escapeHtml(copy.subtitle)}</p>
          <section>
            <h2>${escapeHtml(copy.pdHeading)}</h2>
            <p>${escapeHtml(copy.pdBody)}</p>
          </section>
          <section>
            <h2>${escapeHtml(copy.hostHeading)}</h2>
            <p>${escapeHtml(copy.hostBody)}</p>
          </section>
          <section>
            <h2>${escapeHtml(copy.dmcaHeading)}</h2>
            <p>${escapeHtml(copy.dmcaBody)}</p>
            <p><a href="mailto:contact@nakamoto.eu.org">contact@nakamoto.eu.org</a></p>
            <ul>
              ${copy.requirements.map((item) => `<li>${escapeHtml(item)}</li>`).join('\n              ')}
            </ul>
            <p>${escapeHtml(copy.sla)}</p>
          </section>
        </article>
      </main>`;
}

function buildContactRootHtml(locale) {
  const isEn = locale === 'en';
  const homePath = isEn ? '/en' : '/';
  const homeLabel = isEn ? 'Home' : 'Beranda';
  const pageLabel = isEn ? 'Contact' : 'Kontak';
  const otherPath = isEn ? '/contact' : '/en/contact';
  const otherLabel = isEn ? 'Baca dalam Bahasa Indonesia' : 'Read in English';
  const disclaimerHref = isEn ? '/en/disclaimer' : '/disclaimer';

  const copy = isEn
    ? {
        title: 'Contact Nakamoto',
        subtitle:
          'Reach the maintainers to report broken editions, suggest reading paths, or ask general questions without web forms.',
        emailHeading: 'Official maintainer email',
        emailBody:
          'Nakamoto runs zero backend servers and uses no contact form trackers. You can write directly to us at:',
        brokenHeading: 'Report broken or restricted editions',
        brokenBody:
          'If a curated edition fails to load both EPUB and IIIF scans or has flipped to borrow-only status, please share the Nakamoto URL and book ocaid so we can inspect and clean up the catalog.',
        pathHeading: 'Collection & Reading Path suggestions',
        pathBody:
          'Have ideas for public domain classics, Nusantara history editions, or a themed Reading Path? Send title links from Open Library or Internet Archive via email or open an issue on GitHub.',
        dmcaHeading: 'Copyright & DMCA requests',
        dmcaBody:
          'For copyright takedown requests, please follow the complete checklist on our Disclaimer & Copyright page.',
        dmcaLink: 'View Copyright Takedown Procedure',
      }
    : {
        title: 'Kontak Nakamoto',
        subtitle:
          'Hubungi pengelola katalog Nakamoto untuk pelaporan edisi bermasalah, saran jalur bacaan, atau pertanyaan umum tanpa formulir backend.',
        emailHeading: 'Alamat email resmi pengelola',
        emailBody:
          'Nakamoto tidak menjalankan formulir web berbasis server maupun pelacak pesan. Anda dapat menghubungi kami langsung melalui email berikut:',
        brokenHeading: 'Melaporkan file buku rusak atau terkunci',
        brokenBody:
          'Jika Anda menemukan buku kurasi yang gagal memuat EPUB maupun scan IIIF, atau mendapati edisi yang berubah menjadi berstatus pinjaman, sertakan URL halaman Nakamoto dan ocaid buku agar dapat segera diperbaiki atau dikeluarkan dari katalog kurasi.',
        pathHeading: 'Masukan koleksi dan Jalur Bacaan',
        pathBody:
          'Punya usulan buku domain publik bertema Nusantara, sastra klasik, atau susunan Jalur Bacaan baru? Kirimkan judul karya serta tautan Open Library atau Internet Archive-nya melalui email atau issue pada repositori GitHub Nakamoto.',
        dmcaHeading: 'Laporan hak cipta & DMCA',
        dmcaBody:
          'Untuk permohonan penghapusan konten karena hak cipta, ikuti panduan kelengkapan laporan pada halaman Penafian & Hak Cipta.',
        dmcaLink: 'Buka Prosedur Penghapusan Hak Cipta',
      };

  return `
      <main data-prerendered="true">
        ${renderBreadcrumbNav([{ label: homeLabel, href: homePath }, { label: pageLabel }])}
        <p><a href="${otherPath}">${escapeHtml(otherLabel)}</a></p>
        <article>
          <h1>${escapeHtml(copy.title)}</h1>
          <p>${escapeHtml(copy.subtitle)}</p>
          <section>
            <h2>${escapeHtml(copy.emailHeading)}</h2>
            <p>${escapeHtml(copy.emailBody)}</p>
            <p><a href="mailto:contact@nakamoto.eu.org">contact@nakamoto.eu.org</a></p>
          </section>
          <section>
            <h2>${escapeHtml(copy.brokenHeading)}</h2>
            <p>${escapeHtml(copy.brokenBody)}</p>
          </section>
          <section>
            <h2>${escapeHtml(copy.pathHeading)}</h2>
            <p>${escapeHtml(copy.pathBody)}</p>
          </section>
          <section>
            <h2>${escapeHtml(copy.dmcaHeading)}</h2>
            <p>${escapeHtml(copy.dmcaBody)}</p>
            <p><a href="${disclaimerHref}">${escapeHtml(copy.dmcaLink)}</a></p>
          </section>
        </article>
      </main>`;
}

function writeFileEnsureDir(filePath, contents) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, contents, 'utf8');
}

function buildSitemapXml(entries, lastmod) {
  const urlsXml = entries
    .map((entry) => {
      return [
        '  <url>',
        `    <loc>${escapeXml(entry.loc)}</loc>`,
        `    <lastmod>${escapeXml(lastmod)}</lastmod>`,
        `    <xhtml:link rel="alternate" hreflang="id" href="${escapeXml(entry.idUrl)}" />`,
        `    <xhtml:link rel="alternate" hreflang="en" href="${escapeXml(entry.enUrl)}" />`,
        `    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(entry.enUrl)}" />`,
        '  </url>',
      ].join('\n');
    })
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
    '        xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    urlsXml,
    '</urlset>',
    '',
  ].join('\n');
}

function buildAdsTxt(pubId) {
  return `google.com, ${pubId}, DIRECT, f08c47fec0942fa0\n`;
}

function buildRobotsTxt() {
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /read/',
    'Disallow: /en/read/',
    'Disallow: /library',
    'Disallow: /en/library',
    'Disallow: /list',
    'Disallow: /en/list',
    'Disallow: /subject/',
    'Disallow: /en/subject/',
    '',
    `Sitemap: ${SITE_URL}/sitemap.xml`,
    '',
  ].join('\n');
}

function main() {
  const distIndexPath = path.join(DIST_DIR, 'index.html');
  if (!fs.existsSync(distIndexPath)) {
    throw new Error(`Missing ${distIndexPath}. Run vite build first.`);
  }
  if (!fs.existsSync(CURATED_PATH)) {
    throw new Error(`Missing ${CURATED_PATH}.`);
  }

  const baseTemplate = fs.readFileSync(distIndexPath, 'utf8');
  const catalog = JSON.parse(fs.readFileSync(CURATED_PATH, 'utf8'));
  const pathsData = fs.existsSync(PATHS_PATH)
    ? JSON.parse(fs.readFileSync(PATHS_PATH, 'utf8'))
    : { paths: [] };
  const aboutFaq = JSON.parse(fs.readFileSync(ABOUT_FAQ_PATH, 'utf8'));

  const books = Array.isArray(catalog.books) ? catalog.books : [];
  const collections = Array.isArray(catalog.collections) ? catalog.collections : [];
  const readingPaths = Array.isArray(pathsData.paths) ? pathsData.paths : [];
  const booksMap = new Map(books.map((book) => [book.ocaid, book]));

  const lastmod =
    typeof catalog.generated_at === 'string' && catalog.generated_at.length >= 10
      ? catalog.generated_at.slice(0, 10)
      : new Date().toISOString().slice(0, 10);

  const defaultOgImage = books.length > 0 ? getBookCoverLarge(books[0]) : null;
  const sitemapEntries = [];

  // 1. Pre-render ID & EN homepages.
  const idHomeUrl = `${SITE_URL}/`;
  const enHomeUrl = `${SITE_URL}/en`;

  const idHomeTitle = 'Nakamoto — Baca Buku Domain Publik Gratis Tanpa Login';
  const idHomeDesc =
    'Baca buku domain publik dari Open Library dan Internet Archive secara gratis di browser, tersimpan lokal tanpa login.';
  const enHomeTitle = 'Nakamoto — Read Free Public Domain Books Without Login';
  const enHomeDesc =
    'A quiet browser library for public domain editions from Open Library and Internet Archive, saved locally.';

  writeFileEnsureDir(
    distIndexPath,
    renderPageHtml(baseTemplate, {
      lang: 'id',
      title: idHomeTitle,
      description: idHomeDesc,
      canonicalUrl: idHomeUrl,
      idUrl: idHomeUrl,
      enUrl: enHomeUrl,
      ogType: 'website',
      ogLocale: 'id_ID',
      ogAlternateLocale: 'en_US',
      ogImage: defaultOgImage,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'Nakamoto',
        url: idHomeUrl,
        inLanguage: 'id',
        description: idHomeDesc,
      },
      rootHtml: buildHomeRootHtml('id', catalog, readingPaths),
    }),
  );

  writeFileEnsureDir(
    path.join(DIST_DIR, 'en', 'index.html'),
    renderPageHtml(baseTemplate, {
      lang: 'en',
      title: enHomeTitle,
      description: enHomeDesc,
      canonicalUrl: enHomeUrl,
      idUrl: idHomeUrl,
      enUrl: enHomeUrl,
      ogType: 'website',
      ogLocale: 'en_US',
      ogAlternateLocale: 'id_ID',
      ogImage: defaultOgImage,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'Nakamoto',
        url: enHomeUrl,
        inLanguage: 'en',
        description: enHomeDesc,
      },
      rootHtml: buildHomeRootHtml('en', catalog, readingPaths),
    }),
  );

  sitemapEntries.push({ loc: idHomeUrl, idUrl: idHomeUrl, enUrl: enHomeUrl });
  sitemapEntries.push({ loc: enHomeUrl, idUrl: idHomeUrl, enUrl: enHomeUrl });

  // 1b. Pre-render ID & EN Categories Directory pages.
  const idCategoriesUrl = `${SITE_URL}/categories`;
  const enCategoriesUrl = `${SITE_URL}/en/categories`;
  const idCategoriesTitle = 'Direktori Kategori Buku Domain Publik — Nakamoto';
  const idCategoriesDesc =
    'Telusuri 10 kategori besar dan sub-topik buku domain publik di Nakamoto, mulai dari sastra, sejarah, filsafat, hingga sains.';
  const enCategoriesTitle = 'Public Domain Book Categories — Nakamoto';
  const enCategoriesDesc =
    'Browse 10 public domain subject categories and sub-topics on Nakamoto, spanning literature, history, philosophy, science, and more.';

  const makeCategoriesJsonLd = (locale, url, nameText, descText) => [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: nameText,
      description: descText,
      url,
      inLanguage: locale,
      hasPart: collections.map((col) => ({
        '@type': 'Collection',
        name: col.title[locale],
        url:
          locale === 'en'
            ? `${SITE_URL}/en/collection/${encodeURIComponent(col.id)}`
            : `${SITE_URL}/collection/${encodeURIComponent(col.id)}`,
      })),
    },
    buildBreadcrumbListJsonLd([
      { label: locale === 'en' ? 'Home' : 'Beranda', url: locale === 'en' ? enHomeUrl : idHomeUrl },
      { label: locale === 'en' ? 'Categories' : 'Kategori', url },
    ]),
  ];

  writeFileEnsureDir(
    path.join(DIST_DIR, 'categories', 'index.html'),
    renderPageHtml(baseTemplate, {
      lang: 'id',
      title: idCategoriesTitle,
      description: idCategoriesDesc,
      canonicalUrl: idCategoriesUrl,
      idUrl: idCategoriesUrl,
      enUrl: enCategoriesUrl,
      ogType: 'website',
      ogLocale: 'id_ID',
      ogAlternateLocale: 'en_US',
      ogImage: defaultOgImage,
      jsonLd: makeCategoriesJsonLd('id', idCategoriesUrl, idCategoriesTitle, idCategoriesDesc),
      rootHtml: buildCategoriesRootHtml('id', collections),
    }),
  );

  writeFileEnsureDir(
    path.join(DIST_DIR, 'en', 'categories', 'index.html'),
    renderPageHtml(baseTemplate, {
      lang: 'en',
      title: enCategoriesTitle,
      description: enCategoriesDesc,
      canonicalUrl: enCategoriesUrl,
      idUrl: idCategoriesUrl,
      enUrl: enCategoriesUrl,
      ogType: 'website',
      ogLocale: 'en_US',
      ogAlternateLocale: 'id_ID',
      ogImage: defaultOgImage,
      jsonLd: makeCategoriesJsonLd('en', enCategoriesUrl, enCategoriesTitle, enCategoriesDesc),
      rootHtml: buildCategoriesRootHtml('en', collections),
    }),
  );

  sitemapEntries.push({ loc: idCategoriesUrl, idUrl: idCategoriesUrl, enUrl: enCategoriesUrl });
  sitemapEntries.push({ loc: enCategoriesUrl, idUrl: idCategoriesUrl, enUrl: enCategoriesUrl });

  // 2. Pre-render ID & EN collection pages.
  for (const collection of collections) {
    const encodedId = encodeURIComponent(collection.id);
    const idColUrl = `${SITE_URL}/collection/${encodedId}`;
    const enColUrl = `${SITE_URL}/en/collection/${encodedId}`;
    const colBooks = books.filter(
      (b) => Array.isArray(b.collection_ids) && b.collection_ids.includes(collection.id),
    );
    const colOgImage = colBooks.length > 0 ? getBookCoverLarge(colBooks[0]) : defaultOgImage;

    const idTitle = `${collection.title.id} | Koleksi Buku Domain Publik — Nakamoto`;
    const idDesc = (collection.editorial_intro?.id ?? collection.description.id).slice(0, 160);
    const enTitle = `${collection.title.en} | Public Domain Book Collection — Nakamoto`;
    const enDesc = (collection.editorial_intro?.en ?? collection.description.en).slice(0, 160);

    const makeCollectionJsonLd = (locale, url, titleText, descText) => [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: titleText,
        description: descText,
        url,
        inLanguage: locale,
        hasPart: colBooks.map((b) => ({
          '@type': 'Book',
          name: b.title,
          url:
            locale === 'en'
              ? `${SITE_URL}/en/book/${encodeURIComponent(b.ocaid)}`
              : `${SITE_URL}/book/${encodeURIComponent(b.ocaid)}`,
        })),
      },
      buildBreadcrumbListJsonLd([
        { label: locale === 'en' ? 'Home' : 'Beranda', url: locale === 'en' ? enHomeUrl : idHomeUrl },
        {
          label: locale === 'en' ? 'Categories' : 'Kategori',
          url: locale === 'en' ? enCategoriesUrl : idCategoriesUrl,
        },
        { label: titleText, url },
      ]),
    ];

    writeFileEnsureDir(
      path.join(DIST_DIR, 'collection', collection.id, 'index.html'),
      renderPageHtml(baseTemplate, {
        lang: 'id',
        title: idTitle,
        description: idDesc,
        canonicalUrl: idColUrl,
        idUrl: idColUrl,
        enUrl: enColUrl,
        ogType: 'website',
        ogLocale: 'id_ID',
        ogAlternateLocale: 'en_US',
        ogImage: colOgImage,
        jsonLd: makeCollectionJsonLd('id', idColUrl, collection.title.id, collection.description.id),
        rootHtml: buildCollectionRootHtml('id', collection, colBooks),
      }),
    );

    writeFileEnsureDir(
      path.join(DIST_DIR, 'en', 'collection', collection.id, 'index.html'),
      renderPageHtml(baseTemplate, {
        lang: 'en',
        title: enTitle,
        description: enDesc,
        canonicalUrl: enColUrl,
        idUrl: idColUrl,
        enUrl: enColUrl,
        ogType: 'website',
        ogLocale: 'en_US',
        ogAlternateLocale: 'id_ID',
        ogImage: colOgImage,
        jsonLd: makeCollectionJsonLd('en', enColUrl, collection.title.en, collection.description.en),
        rootHtml: buildCollectionRootHtml('en', collection, colBooks),
      }),
    );

    sitemapEntries.push({ loc: idColUrl, idUrl: idColUrl, enUrl: enColUrl });
    sitemapEntries.push({ loc: enColUrl, idUrl: idColUrl, enUrl: enColUrl });
  }

  // 3. Pre-render ID & EN reading path pages.
  for (const readingPath of readingPaths) {
    const encodedSlug = encodeURIComponent(readingPath.slug);
    const idPathUrl = `${SITE_URL}/path/${encodedSlug}`;
    const enPathUrl = `${SITE_URL}/en/path/${encodedSlug}`;
    const resolvedBooks = readingPath.steps
      .map((s) => booksMap.get(s.ocaid))
      .filter(Boolean);
    const pathOgImage = resolvedBooks.length > 0 ? getBookCoverLarge(resolvedBooks[0]) : defaultOgImage;

    const idTitle = `${readingPath.title.id} | Jalur Bacaan — Nakamoto`;
    const idDesc = readingPath.summary.id;
    const enTitle = `${readingPath.title.en} | Reading Path — Nakamoto`;
    const enDesc = readingPath.summary.en;

    const makeItemListJsonLd = (locale, url, titleText, descText) => [
      {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: titleText,
        description: descText,
        url,
        inLanguage: locale,
        numberOfItems: resolvedBooks.length,
        itemListElement: resolvedBooks.map((b, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: b.title,
          url:
            locale === 'en'
              ? `${SITE_URL}/en/book/${encodeURIComponent(b.ocaid)}`
              : `${SITE_URL}/book/${encodeURIComponent(b.ocaid)}`,
        })),
      },
      buildBreadcrumbListJsonLd([
        { label: locale === 'en' ? 'Home' : 'Beranda', url: locale === 'en' ? enHomeUrl : idHomeUrl },
        { label: titleText, url },
      ]),
    ];

    writeFileEnsureDir(
      path.join(DIST_DIR, 'path', readingPath.slug, 'index.html'),
      renderPageHtml(baseTemplate, {
        lang: 'id',
        title: idTitle,
        description: idDesc,
        canonicalUrl: idPathUrl,
        idUrl: idPathUrl,
        enUrl: enPathUrl,
        ogType: 'website',
        ogLocale: 'id_ID',
        ogAlternateLocale: 'en_US',
        ogImage: pathOgImage,
        jsonLd: makeItemListJsonLd('id', idPathUrl, readingPath.title.id, idDesc),
        rootHtml: buildPathRootHtml('id', readingPath, booksMap),
      }),
    );

    writeFileEnsureDir(
      path.join(DIST_DIR, 'en', 'path', readingPath.slug, 'index.html'),
      renderPageHtml(baseTemplate, {
        lang: 'en',
        title: enTitle,
        description: enDesc,
        canonicalUrl: enPathUrl,
        idUrl: idPathUrl,
        enUrl: enPathUrl,
        ogType: 'website',
        ogLocale: 'en_US',
        ogAlternateLocale: 'id_ID',
        ogImage: pathOgImage,
        jsonLd: makeItemListJsonLd('en', enPathUrl, readingPath.title.en, enDesc),
        rootHtml: buildPathRootHtml('en', readingPath, booksMap),
      }),
    );

    sitemapEntries.push({ loc: idPathUrl, idUrl: idPathUrl, enUrl: enPathUrl });
    sitemapEntries.push({ loc: enPathUrl, idUrl: idPathUrl, enUrl: enPathUrl });
  }

  // 4. Pre-render ID & EN About & FAQ pages.
  const idAboutUrl = `${SITE_URL}/about`;
  const enAboutUrl = `${SITE_URL}/en/about`;
  const idAboutTitle = 'Tentang Nakamoto & FAQ Buku Domain Publik';
  const idAboutDesc =
    'Panduan domain publik, sumber arsip Open Library dan Internet Archive, serta arsitektur penyimpanan lokal Nakamoto.';
  const enAboutTitle = 'About Nakamoto & Public Domain Book FAQ';
  const enAboutDesc =
    'Guide to public domain books, Open Library and Internet Archive sources, and local-first IndexedDB storage on Nakamoto.';

  const makeFaqJsonLd = (locale, url, faqs) => [
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      url,
      inLanguage: locale,
      mainEntity: faqs.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.answer,
        },
      })),
    },
    buildBreadcrumbListJsonLd([
      { label: locale === 'en' ? 'Home' : 'Beranda', url: locale === 'en' ? enHomeUrl : idHomeUrl },
      { label: locale === 'en' ? 'About' : 'Tentang', url },
    ]),
  ];

  writeFileEnsureDir(
    path.join(DIST_DIR, 'about', 'index.html'),
    renderPageHtml(baseTemplate, {
      lang: 'id',
      title: idAboutTitle,
      description: idAboutDesc,
      canonicalUrl: idAboutUrl,
      idUrl: idAboutUrl,
      enUrl: enAboutUrl,
      ogType: 'website',
      ogLocale: 'id_ID',
      ogAlternateLocale: 'en_US',
      ogImage: defaultOgImage,
      jsonLd: makeFaqJsonLd('id', idAboutUrl, aboutFaq.id.faqs),
      rootHtml: buildAboutRootHtml('id', aboutFaq.id),
    }),
  );

  writeFileEnsureDir(
    path.join(DIST_DIR, 'en', 'about', 'index.html'),
    renderPageHtml(baseTemplate, {
      lang: 'en',
      title: enAboutTitle,
      description: enAboutDesc,
      canonicalUrl: enAboutUrl,
      idUrl: idAboutUrl,
      enUrl: enAboutUrl,
      ogType: 'website',
      ogLocale: 'en_US',
      ogAlternateLocale: 'id_ID',
      ogImage: defaultOgImage,
      jsonLd: makeFaqJsonLd('en', enAboutUrl, aboutFaq.en.faqs),
      rootHtml: buildAboutRootHtml('en', aboutFaq.en),
    }),
  );

  sitemapEntries.push({ loc: idAboutUrl, idUrl: idAboutUrl, enUrl: enAboutUrl });
  sitemapEntries.push({ loc: enAboutUrl, idUrl: idAboutUrl, enUrl: enAboutUrl });

  // 4b. Pre-render ID & EN Privacy Policy pages.
  const idPrivacyUrl = `${SITE_URL}/privacy`;
  const enPrivacyUrl = `${SITE_URL}/en/privacy`;
  const idPrivacyTitle = 'Kebijakan Privasi — Nakamoto';
  const idPrivacyDesc =
    'Penjelasan penyimpanan lokal IndexedDB di perangkat Anda, akses API Open Library & Internet Archive, dan kebijakan iklan Google AdSense di Nakamoto.';
  const enPrivacyTitle = 'Privacy Policy — Nakamoto';
  const enPrivacyDesc =
    'How Nakamoto keeps reading data 100% local in IndexedDB, queries Open Library & Internet Archive directly, and handles Google AdSense cookies.';

  const makeStaticWebPageJsonLd = (schemaType, locale, url, name, description, crumbLabel) => [
    {
      '@context': 'https://schema.org',
      '@type': schemaType,
      name,
      description,
      url,
      inLanguage: locale,
    },
    buildBreadcrumbListJsonLd([
      { label: locale === 'en' ? 'Home' : 'Beranda', url: locale === 'en' ? enHomeUrl : idHomeUrl },
      { label: crumbLabel, url },
    ]),
  ];

  writeFileEnsureDir(
    path.join(DIST_DIR, 'privacy', 'index.html'),
    renderPageHtml(baseTemplate, {
      lang: 'id',
      title: idPrivacyTitle,
      description: idPrivacyDesc,
      canonicalUrl: idPrivacyUrl,
      idUrl: idPrivacyUrl,
      enUrl: enPrivacyUrl,
      ogType: 'website',
      ogLocale: 'id_ID',
      ogAlternateLocale: 'en_US',
      ogImage: defaultOgImage,
      jsonLd: makeStaticWebPageJsonLd(
        'WebPage',
        'id',
        idPrivacyUrl,
        'Kebijakan Privasi Nakamoto',
        idPrivacyDesc,
        'Kebijakan Privasi',
      ),
      rootHtml: buildPrivacyRootHtml('id'),
    }),
  );

  writeFileEnsureDir(
    path.join(DIST_DIR, 'en', 'privacy', 'index.html'),
    renderPageHtml(baseTemplate, {
      lang: 'en',
      title: enPrivacyTitle,
      description: enPrivacyDesc,
      canonicalUrl: enPrivacyUrl,
      idUrl: idPrivacyUrl,
      enUrl: enPrivacyUrl,
      ogType: 'website',
      ogLocale: 'en_US',
      ogAlternateLocale: 'id_ID',
      ogImage: defaultOgImage,
      jsonLd: makeStaticWebPageJsonLd(
        'WebPage',
        'en',
        enPrivacyUrl,
        'Privacy Policy',
        enPrivacyDesc,
        'Privacy Policy',
      ),
      rootHtml: buildPrivacyRootHtml('en'),
    }),
  );

  sitemapEntries.push({ loc: idPrivacyUrl, idUrl: idPrivacyUrl, enUrl: enPrivacyUrl });
  sitemapEntries.push({ loc: enPrivacyUrl, idUrl: idPrivacyUrl, enUrl: enPrivacyUrl });

  // 4c. Pre-render ID & EN Disclaimer / Copyright pages.
  const idDisclaimerUrl = `${SITE_URL}/disclaimer`;
  const enDisclaimerUrl = `${SITE_URL}/en/disclaimer`;
  const idDisclaimerTitle = 'Penafian & Prosedur Hak Cipta (DMCA) — Nakamoto';
  const idDisclaimerDesc =
    'Informasi status domain publik, sumber file Open Library & Internet Archive, dan prosedur takedown hak cipta maksimal 3x24 jam di Nakamoto.';
  const enDisclaimerTitle = 'Disclaimer & Copyright (DMCA) — Nakamoto';
  const enDisclaimerDesc =
    'Public domain scope, Internet Archive external file hosting notice, and 72-hour copyright takedown procedure for Nakamoto.';

  writeFileEnsureDir(
    path.join(DIST_DIR, 'disclaimer', 'index.html'),
    renderPageHtml(baseTemplate, {
      lang: 'id',
      title: idDisclaimerTitle,
      description: idDisclaimerDesc,
      canonicalUrl: idDisclaimerUrl,
      idUrl: idDisclaimerUrl,
      enUrl: enDisclaimerUrl,
      ogType: 'website',
      ogLocale: 'id_ID',
      ogAlternateLocale: 'en_US',
      ogImage: defaultOgImage,
      jsonLd: makeStaticWebPageJsonLd(
        'WebPage',
        'id',
        idDisclaimerUrl,
        'Penafian & Hak Cipta (DMCA)',
        idDisclaimerDesc,
        'Penafian & Hak Cipta',
      ),
      rootHtml: buildDisclaimerRootHtml('id'),
    }),
  );

  writeFileEnsureDir(
    path.join(DIST_DIR, 'en', 'disclaimer', 'index.html'),
    renderPageHtml(baseTemplate, {
      lang: 'en',
      title: enDisclaimerTitle,
      description: enDisclaimerDesc,
      canonicalUrl: enDisclaimerUrl,
      idUrl: idDisclaimerUrl,
      enUrl: enDisclaimerUrl,
      ogType: 'website',
      ogLocale: 'en_US',
      ogAlternateLocale: 'id_ID',
      ogImage: defaultOgImage,
      jsonLd: makeStaticWebPageJsonLd(
        'WebPage',
        'en',
        enDisclaimerUrl,
        'Disclaimer & Copyright (DMCA)',
        enDisclaimerDesc,
        'Disclaimer & Copyright',
      ),
      rootHtml: buildDisclaimerRootHtml('en'),
    }),
  );

  sitemapEntries.push({ loc: idDisclaimerUrl, idUrl: idDisclaimerUrl, enUrl: enDisclaimerUrl });
  sitemapEntries.push({ loc: enDisclaimerUrl, idUrl: idDisclaimerUrl, enUrl: enDisclaimerUrl });

  // 4d. Pre-render ID & EN Contact pages.
  const idContactUrl = `${SITE_URL}/contact`;
  const enContactUrl = `${SITE_URL}/en/contact`;
  const idContactTitle = 'Kontak Pengelola — Nakamoto';
  const idContactDesc =
    'Hubungi Nakamoto via contact@nakamoto.eu.org untuk pelaporan buku rusak, masukan jalur bacaan, atau pertanyaan katalog.';
  const enContactTitle = 'Contact — Nakamoto';
  const enContactDesc =
    'Contact Nakamoto at contact@nakamoto.eu.org for broken book reports, reading path suggestions, or general inquiries.';

  writeFileEnsureDir(
    path.join(DIST_DIR, 'contact', 'index.html'),
    renderPageHtml(baseTemplate, {
      lang: 'id',
      title: idContactTitle,
      description: idContactDesc,
      canonicalUrl: idContactUrl,
      idUrl: idContactUrl,
      enUrl: enContactUrl,
      ogType: 'website',
      ogLocale: 'id_ID',
      ogAlternateLocale: 'en_US',
      ogImage: defaultOgImage,
      jsonLd: makeStaticWebPageJsonLd(
        'ContactPage',
        'id',
        idContactUrl,
        'Kontak Nakamoto',
        idContactDesc,
        'Kontak',
      ),
      rootHtml: buildContactRootHtml('id'),
    }),
  );

  writeFileEnsureDir(
    path.join(DIST_DIR, 'en', 'contact', 'index.html'),
    renderPageHtml(baseTemplate, {
      lang: 'en',
      title: enContactTitle,
      description: enContactDesc,
      canonicalUrl: enContactUrl,
      idUrl: idContactUrl,
      enUrl: enContactUrl,
      ogType: 'website',
      ogLocale: 'en_US',
      ogAlternateLocale: 'id_ID',
      ogImage: defaultOgImage,
      jsonLd: makeStaticWebPageJsonLd(
        'ContactPage',
        'en',
        enContactUrl,
        'Contact Nakamoto',
        enContactDesc,
        'Contact',
      ),
      rootHtml: buildContactRootHtml('en'),
    }),
  );

  sitemapEntries.push({ loc: idContactUrl, idUrl: idContactUrl, enUrl: enContactUrl });
  sitemapEntries.push({ loc: enContactUrl, idUrl: idContactUrl, enUrl: enContactUrl });

  // 5. Pre-render ID & EN book pages for every curated book.
  for (const book of books) {
    const ocaid = book.ocaid;
    const encodedOcaid = encodeURIComponent(ocaid);
    const idBookUrl = `${SITE_URL}/book/${encodedOcaid}`;
    const enBookUrl = `${SITE_URL}/en/book/${encodedOcaid}`;
    const coverImage = getBookCoverLarge(book);
    const authorsList =
      Array.isArray(book.authors) && book.authors.length > 0 ? book.authors : ['Unknown'];
    const authorsText = authorsList.join(', ');
    const yearSuffix = book.first_publish_year ? ` (${book.first_publish_year})` : '';

    const hasEpub = Boolean(book.assets?.epub_file);
    const hasPdf = Boolean(book.assets?.pdf_file);

    const idBookTitle = hasEpub && hasPdf
      ? `${book.title} — ${authorsText} | Baca Online (EPUB) & Unduh PDF Gratis — Nakamoto`
      : hasEpub
        ? `${book.title} — ${authorsText} | Baca Online (EPUB) Gratis — Nakamoto`
        : `${book.title} — ${authorsText} | Baca Pindaian Asli Online Gratis — Nakamoto`;

    const enBookTitle = hasEpub && hasPdf
      ? `${book.title} by ${authorsText} | Read Free Online (EPUB) & PDF — Nakamoto`
      : hasEpub
        ? `${book.title} by ${authorsText} | Read Free Online (EPUB) — Nakamoto`
        : `${book.title} by ${authorsText} | Read Original Scans Free Online — Nakamoto`;

    const idFormatsShort = hasEpub && hasPdf
      ? 'EPUB & PDF'
      : hasEpub
        ? 'EPUB'
        : 'Pindaian Asli IIIF';
    const enFormatsShort = hasEpub && hasPdf
      ? 'EPUB & PDF'
      : hasEpub
        ? 'EPUB'
        : 'Original IIIF Scans';

    const idBookDesc =
      typeof book.description_i18n?.id === 'string' && book.description_i18n.id.trim()
        ? `${book.description_i18n.id.slice(0, 128).trim()} (${idFormatsShort}).`
        : typeof book.description === 'string' && book.description.trim()
          ? book.description.slice(0, 160)
          : `Baca gratis tanpa login: ${book.title} karya ${authorsText}${yearSuffix} (${idFormatsShort}). Edisi domain publik di Nakamoto.`;

    const enBookDesc =
      typeof book.description_i18n?.en === 'string' && book.description_i18n.en.trim()
        ? `${book.description_i18n.en.slice(0, 128).trim()} (${enFormatsShort}).`
        : typeof book.description === 'string' && book.description.trim()
          ? book.description.slice(0, 160)
          : `Read free without login: ${book.title} by ${authorsText}${yearSuffix} (${enFormatsShort}). Public domain edition on Nakamoto.`;

    const sameAs = [getArchiveUrl(ocaid), getOpenLibraryUrl(book.work_key)];
    const primaryCol = collections.find(
      (c) => Array.isArray(book.collection_ids) && book.collection_ids.includes(c.id),
    );

    const makeBookJsonLd = (locale, url) => {
      const descValue =
        book.description_i18n?.[locale] ??
        (typeof book.description === 'string' && book.description.trim()
          ? book.description.trim()
          : null);
      const bookSchema = {
        '@context': 'https://schema.org',
        '@type': 'Book',
        name: book.title,
        author: authorsList.map((name) => ({ '@type': 'Person', name })),
        isAccessibleForFree: true,
        inLanguage: Array.isArray(book.language) && book.language[0] ? book.language[0] : locale,
        url,
        image: coverImage,
        sameAs,
        ...(descValue ? { description: descValue } : {}),
        ...(typeof book.page_count === 'number' && book.page_count > 0
          ? { numberOfPages: book.page_count }
          : {}),
        ...(book.first_publish_year ? { datePublished: String(book.first_publish_year) } : {}),
      };

      const crumbItems = [
        { label: locale === 'en' ? 'Home' : 'Beranda', url: locale === 'en' ? enHomeUrl : idHomeUrl },
        ...(primaryCol
          ? [
              {
                label: locale === 'en' ? 'Categories' : 'Kategori',
                url: locale === 'en' ? enCategoriesUrl : idCategoriesUrl,
              },
              {
                label: primaryCol.title[locale],
                url:
                  locale === 'en'
                    ? `${SITE_URL}/en/collection/${encodeURIComponent(primaryCol.id)}`
                    : `${SITE_URL}/collection/${encodeURIComponent(primaryCol.id)}`,
              },
            ]
          : []),
        { label: book.title, url },
      ];

      return [bookSchema, buildBreadcrumbListJsonLd(crumbItems)];
    };

    writeFileEnsureDir(
      path.join(DIST_DIR, 'book', ocaid, 'index.html'),
      renderPageHtml(baseTemplate, {
        lang: 'id',
        title: idBookTitle,
        description: idBookDesc,
        canonicalUrl: idBookUrl,
        idUrl: idBookUrl,
        enUrl: enBookUrl,
        ogType: 'book',
        ogLocale: 'id_ID',
        ogAlternateLocale: 'en_US',
        ogImage: coverImage,
        jsonLd: makeBookJsonLd('id', idBookUrl),
        rootHtml: buildBookRootHtml('id', book, catalog, readingPaths),
      }),
    );

    writeFileEnsureDir(
      path.join(DIST_DIR, 'en', 'book', ocaid, 'index.html'),
      renderPageHtml(baseTemplate, {
        lang: 'en',
        title: enBookTitle,
        description: enBookDesc,
        canonicalUrl: enBookUrl,
        idUrl: idBookUrl,
        enUrl: enBookUrl,
        ogType: 'book',
        ogLocale: 'en_US',
        ogAlternateLocale: 'id_ID',
        ogImage: coverImage,
        jsonLd: makeBookJsonLd('en', enBookUrl),
        rootHtml: buildBookRootHtml('en', book, catalog, readingPaths),
      }),
    );

    sitemapEntries.push({ loc: idBookUrl, idUrl: idBookUrl, enUrl: enBookUrl });
    sitemapEntries.push({ loc: enBookUrl, idUrl: idBookUrl, enUrl: enBookUrl });
  }

  // 6. Write bilingual sitemap.xml, robots.txt, and ads.txt (if AdSense client ID is configured).
  writeFileEnsureDir(path.join(DIST_DIR, 'sitemap.xml'), buildSitemapXml(sitemapEntries, lastmod));
  writeFileEnsureDir(path.join(DIST_DIR, 'robots.txt'), buildRobotsTxt());
  if (ADSENSE_PUB_ID) {
    writeFileEnsureDir(path.join(DIST_DIR, 'ads.txt'), buildAdsTxt(ADSENSE_PUB_ID));
  }

  console.log(
    `Pre-rendered 2 homepages, 2 categories pages, ${collections.length * 2} collection pages, ${readingPaths.length * 2} path pages, 2 about pages, 6 compliance pages (privacy, disclaimer, contact), ${books.length * 2} book pages, sitemap.xml (${sitemapEntries.length} URLs), robots.txt${ADSENSE_PUB_ID ? `, and ads.txt (${ADSENSE_PUB_ID})` : ''} for ${SITE_URL}.`,
  );
}

main();
