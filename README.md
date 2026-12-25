# Nakamoto

Portal perpustakaan digital dan ruang baca buku domain publik bilingual (**Indonesia & English**) berbasis static web (*zero-backend*) di [https://nakamoto.eu.org](https://nakamoto.eu.org).

Nakamoto mengambil katalog dan teks buku dari arsip terbuka **Open Library** serta **Internet Archive**, lalu menyimpan rak baca pribadi, reading progress, bookmark, highlight, catatan, dan pengaturan tampilan 100% lokal di browser menggunakan **IndexedDB** tanpa login maupun backend server.

---

## Preview Aplikasi

### Beranda & Curated Feed
Menampilkan strip *Lanjutkan Membaca*, editorial spotlight, live search Open Library, filter durasi baca & era terbit, serta masonry feed kurasi yang diperbarui otomatis setiap 3 hari.

<kbd><img src="docs/screenshots/home.png" alt="" /></kbd>

### Direktori Kategori & Sub-topics
Sepuluh kategori utama domain publik lengkap dengan sub-topics yang terhubung ke halaman koleksi hybrid dan subject explorer Open Library.

<kbd><img src="docs/screenshots/categories.png" alt="" /></kbd>

### Halaman Detail Buku
Menyajikan informasi ketersediaan format baca (EPUB, IIIF scan, dan download PDF), preview halaman asli (*Intip Halaman Asli*), profil penulis, buku terkait, serta citation generator APA 7, MLA 9, Chicago, dan BibTeX sekali klik.

<kbd><img src="docs/screenshots/book-detail.png" alt="" /></kbd>

### Distraction-Free Reader (Text Mode & Scan Mode)
Mendukung pembacaan EPUB secara native lewat `epubjs` lengkap dengan pengaturan tema (*Light*, *Sepia*, *Dark*), font family, ukuran huruf, lebar kolom, serta highlight 4 warna dan catatan. Jika EPUB tidak tersedia atau gagal dimuat, Reader otomatis beralih ke IIIF Scan Mode.

<kbd><img src="docs/screenshots/reader-epub.png" alt="" /></kbd>

### Rak Saya, Statistik & Data Portability
Mengelola daftar bacaan (*Sedang Dibaca*, *Ingin Dibaca*, *Selesai*), statistik baca lokal, export/import backup JSON (*Merge* / *Replace*), export catatan ke Markdown, Quote Card PNG generator (`1080×1350` & `1080×1920`), serta fitur share reading list langsung via URL fragment (`/list#v1=...`).

<kbd><img src="docs/screenshots/library.png" alt="" /></kbd>

---

## Fitur Utama

- **100% Static & Local-First:** Tanpa akun, login, atau database server pribadi; data tersimpan di IndexedDB (`Dexie`) dan tetap utuh saat berganti bahasa `ID ↔ EN`.
- **Sumber Terbuka Terverifikasi:** Query Open Library difilter ketat dengan `ebook_access:public`, lalu diverifikasi lewat Internet Archive Metadata API sebelum dibuka di Reader.
- **Dual-Mode Reader Tangguh:** Text Mode (EPUB) dengan auto-sanitizer untuk struktur EPUB bermasalah serta automatic fallback ke IIIF scan resolusi tinggi, tanpa `<iframe>` eksternal.
- **Bilingual SEO & Pre-Rendering:** Rute simetris `/` & `/en` dengan static HTML pre-rendered saat build (`scripts/prerender_seo.mjs`), self-referencing `canonical`, tag `hreflang`, JSON-LD (`WebSite`, `Book`, `CollectionPage`, `ItemList`, `FAQPage`, `BreadcrumbList`), `sitemap.xml`, dan `robots.txt`.
- **Update Katalog Terjadwal:** GitHub Actions menjalankan `scripts/update_catalog.py` setiap 3 hari (`0 2 */3 * *`) untuk memperbarui `public/curated.json`.

---

## Tech Stack

- **Frontend:** Vite 6, React 18, TypeScript (strict mode), React Router v6, Tailwind CSS
- **Typography:** `@fontsource/ibm-plex-sans`, `@fontsource/newsreader`, `@fontsource/jetbrains-mono`
- **Storage & Reader:** Dexie 4 (IndexedDB), `epubjs`, `jszip`, `lucide-react`
- **SEO & Catalog:** Node ESM (`scripts/prerender_seo.mjs`), Python 3.12+ (`scripts/update_catalog.py`)
- **Deployment Target:** Cloudflare Pages (`public/_redirects`)

---

## Project Structure

```text
.
├── .github/workflows/
│   └── update-catalog.yml     # Workflow cron pembaruan curated.json setiap 3 hari
├── docs/screenshots/          # Screenshot UI untuk dokumentasi
├── public/
│   ├── _redirects             # SPA fallback rule Cloudflare Pages
│   ├── ads.txt                # Placeholder ads.txt
│   ├── curated.json           # Curated catalog v3 (buku, koleksi, profil penulis)
│   ├── favicon.svg            # Ikon SVG Nakamoto
│   ├── paths.json             # Reading Paths bilingual terstruktur
│   └── pinned_books.json      # Daftar pinned books dan curatorial notes manual
├── scripts/
│   ├── prerender_seo.mjs      # Pre-render HTML bilingual, sitemap.xml, dan robots.txt
│   └── update_catalog.py      # Skrip Python kurasi & verifikasi Open Library / IA
└── src/
    ├── components/            # Komponen umum, Hub, Detail, My Shelf, dan Reader
    ├── constants/             # Taksonomi kategori dan pemetaan subjek Open Library
    ├── db/                    # Skema IndexedDB (SusunanDB), repo, dan portability
    ├── hooks/                 # Hook search, book verification, settings, dan page meta
    ├── i18n/                  # Kamus terjemahan Indonesia & English serta FAQ
    ├── pages/                 # Halaman rute publik, Rak Saya, dan Reader (lazy-loaded)
    ├── services/              # Integrasi Open Library, IA, IIIF, sitasi, dan quote card
    └── types/                 # Definisi TypeScript untuk katalog dan local storage
```

---

## Local Development

### Prerequisites
- Node.js 18+ & npm
- Python 3.12+ *(opsional, hanya untuk menjalankan update katalog manual)*

### Menjalankan Secara Lokal

```bash
# 1. Install dependencies
npm install

# 2. Jalankan dev server
npm run dev

# 3. Typecheck TypeScript
npm run typecheck

# 4. Production build + pre-render SEO ke folder dist/
npm run build

# 5. Preview hasil production build
npm run preview
```

### Update Curated Catalog Secara Manual

```bash
python scripts/update_catalog.py
```

---

## Environment Variables (Opsional)

| Variabel | Default | Keterangan |
| :--- | :--- | :--- |
| `VITE_SITE_URL` | `https://nakamoto.eu.org` | Canonical origin untuk pre-rendering, `canonical`, `hreflang`, dan `sitemap.xml` |
| `VITE_ADSENSE_ENABLED` | `undefined` (`false`) | Set `'true'` untuk mengaktifkan ad slot pada halaman katalog Hub (`/read/*` selalu bebas iklan) |
| `VITE_ADSENSE_CLIENT` | `undefined` | Publisher ID Google AdSense (`ca-pub-...`) |
| `VITE_ADSENSE_SLOT_HOME` | `'1000000001'` | Ad slot ID untuk Beranda |
| `VITE_ADSENSE_SLOT_COLLECTION` | `'2000000001'` | Ad slot ID untuk Halaman Koleksi |
| `VITE_ADSENSE_SLOT_PATH` | `'3000000001'` | Ad slot ID untuk Halaman Jalur Bacaan |
| `VITE_ADSENSE_SLOT_DETAIL` | `'4000000001'` | Ad slot ID untuk Halaman Detail Buku |

---

## Atribusi & Sumber Data

- Katalog buku, cover, dan profil penulis disediakan oleh [Open Library](https://openlibrary.org).
- File EPUB, PDF, dan IIIF page scan resolusi tinggi disediakan oleh [Internet Archive](https://archive.org).
