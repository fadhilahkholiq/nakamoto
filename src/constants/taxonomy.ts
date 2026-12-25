import type { CategorySubtopic, CuratedCollection, Locale } from '../types/book';

export const TAXONOMY_CATEGORIES: CuratedCollection[] = [
  {
    id: 'sastra-fiksi',
    title: {
      id: 'Sastra & Fiksi',
      en: 'Literature & Fiction',
    },
    description: {
      id: 'Novel klasik, cerita pendek, puisi, drama, dan fiksi spekulatif domain publik.',
      en: 'Classic novels, short stories, poetry, drama, and public domain speculative fiction.',
    },
    editorial_intro: {
      id: 'Himpunan novel, kumpulan cerita, dan karya imajinatif dari abad ke-18 hingga awal abad ke-20 yang terus menjadi tolok ukur sastra dunia. Setiap edisi terverifikasi terbuka untuk dibaca langsung di browser.',
      en: 'Novels, short fiction, and imaginative classics from the 18th to early 20th century that remain cornerstones of world literature. Every edition is verified open-access for browser reading.',
    },
    openlibrary_query: 'classic literature',
    subtopics: [
      { slug: 'classic-literature', label: { id: 'Sastra Klasik', en: 'Classic Literature' }, query: 'classic literature' },
      { slug: 'short-stories', label: { id: 'Cerita Pendek', en: 'Short Stories' }, query: 'short stories' },
      { slug: 'poetry', label: { id: 'Puisi', en: 'Poetry' }, query: 'poetry' },
      { slug: 'drama', label: { id: 'Drama', en: 'Drama' }, query: 'drama' },
      { slug: 'science-fiction', label: { id: 'Fiksi Ilmiah', en: 'Science Fiction' }, query: 'science fiction' },
      { slug: 'mystery', label: { id: 'Misteri & Detektif', en: 'Mystery' }, query: 'mystery' },
    ],
  },
  {
    id: 'sejarah',
    title: {
      id: 'Sejarah',
      en: 'History',
    },
    description: {
      id: 'Catatan peradaban kuno, kronik modern, dan historiografi Asia serta Nusantara.',
      en: 'Ancient civilizations, modern chronicles, and Asian and Indonesian historical records.',
    },
    editorial_intro: {
      id: 'Karya historiografi dunia, kronik kerajaan, serta catatan peristiwa masa lalu yang merangkai pemahaman kita tentang perubahan masyarakat lintas zaman.',
      en: 'Foundational historical chronicles, ancient surveys, and regional histories documenting how civilizations evolved across centuries.',
    },
    openlibrary_query: 'world history',
    subtopics: [
      { slug: 'world-history', label: { id: 'Sejarah Dunia', en: 'World History' }, query: 'world history' },
      { slug: 'ancient-history', label: { id: 'Sejarah Kuno', en: 'Ancient History' }, query: 'ancient history' },
      { slug: 'modern-history', label: { id: 'Sejarah Modern', en: 'Modern History' }, query: 'modern history' },
      { slug: 'indonesia', label: { id: 'Sejarah Indonesia', en: 'Indonesia' }, query: 'indonesia' },
      { slug: 'asia', label: { id: 'Sejarah Asia', en: 'Asia' }, query: 'asia' },
    ],
  },
  {
    id: 'filsafat',
    title: {
      id: 'Filsafat & Pemikiran',
      en: 'Philosophy',
    },
    description: {
      id: 'Dialog klasik, etika, logika, filsafat politik, dan refleksi Stoa.',
      en: 'Classical dialogues, ethics, logic, political philosophy, and Stoic notebooks.',
    },
    editorial_intro: {
      id: 'Dari dialog Yunani Kuno hingga refleksi Stoa Romawi dan risalah etika pencerahan. Bacaan reflektif yang dirancang untuk dinikmati perlahan satu bab setiap waktu.',
      en: 'From Athenian dialogues to Roman Stoicism and Enlightenment treatises on ethics and civic life, suited to unhurried reading.',
    },
    openlibrary_query: 'philosophy',
    subtopics: [
      { slug: 'philosophy', label: { id: 'Filsafat Umum', en: 'Philosophy' }, query: 'philosophy' },
      { slug: 'ethics', label: { id: 'Etika', en: 'Ethics' }, query: 'ethics' },
      { slug: 'logic', label: { id: 'Logika', en: 'Logic' }, query: 'logic' },
      { slug: 'political-philosophy', label: { id: 'Filsafat Politik', en: 'Political Philosophy' }, query: 'political philosophy' },
      { slug: 'stoicism', label: { id: 'Stoikisme', en: 'Stoicism' }, query: 'stoicism' },
    ],
  },
  {
    id: 'biografi',
    title: {
      id: 'Biografi & Memoar',
      en: 'Biography & Memoir',
    },
    description: {
      id: 'Riwayat hidup, autobiografi, himpunan surat, dan catatan harian tokoh bersejarah.',
      en: 'Biographies, autobiographies, collected letters, and personal diaries of historical figures.',
    },
    editorial_intro: {
      id: 'Kesaksian langsung berupa memoar, surat pribadi, dan catatan harian yang memperlihatkan pergulatan pikiran serta keseharian para pemikir dan penjelajah masa lampau.',
      en: 'Firsthand accounts, letters, and personal journals revealing the daily thoughts and turning points of historical figures.',
    },
    openlibrary_query: 'biography',
    subtopics: [
      { slug: 'biography', label: { id: 'Biografi', en: 'Biography' }, query: 'biography' },
      { slug: 'autobiography', label: { id: 'Autobiografi', en: 'Autobiography' }, query: 'autobiography' },
      { slug: 'letters', label: { id: 'Kumpulan Surat', en: 'Letters' }, query: 'letters' },
      { slug: 'diaries', label: { id: 'Catatan Harian', en: 'Diaries' }, query: 'diaries' },
    ],
  },
  {
    id: 'sains-alam',
    title: {
      id: 'Sains & Alam',
      en: 'Science & Nature',
    },
    description: {
      id: 'Sejarah alam, fisika klasik, astronomi, biologi evolusioner, dan matematika.',
      en: 'Natural history, classical physics, astronomy, evolutionary biology, and mathematics.',
    },
    editorial_intro: {
      id: 'Risalah dan observasi lapangan yang mengubah cara manusia membaca alam semesta, dari asal-usul spesies hingga hukum gerak dan pengamatan bintang.',
      en: 'Landmark treatises and field observations that transformed how humanity understands life, matter, and the cosmos.',
    },
    openlibrary_query: 'natural history',
    subtopics: [
      { slug: 'natural-history', label: { id: 'Sejarah Alam', en: 'Natural History' }, query: 'natural history' },
      { slug: 'physics', label: { id: 'Fisika', en: 'Physics' }, query: 'physics' },
      { slug: 'astronomy', label: { id: 'Astronomi', en: 'Astronomy' }, query: 'astronomy' },
      { slug: 'biology', label: { id: 'Biologi', en: 'Biology' }, query: 'biology' },
      { slug: 'mathematics', label: { id: 'Matematika', en: 'Mathematics' }, query: 'mathematics' },
    ],
  },
  {
    id: 'seni-arsitektur',
    title: {
      id: 'Seni & Arsitektur',
      en: 'Arts & Architecture',
    },
    description: {
      id: 'Estetika seni rupa, teori arsitektur, musik klasik, desain, dan fotografi awal.',
      en: 'Fine arts history, architectural theory, music, design principles, and early photography.',
    },
    editorial_intro: {
      id: 'Buku bergambar dan risalah estetika klasik tentang proporsi bangunan, sejarah seni lukis, partitur musik, serta teknik cetak dan fotografi awal.',
      en: 'Illustrated editions and classical aesthetics on architectural proportion, painting history, music, and early craft.',
    },
    openlibrary_query: 'art',
    subtopics: [
      { slug: 'art', label: { id: 'Seni Rupa', en: 'Art' }, query: 'art' },
      { slug: 'architecture', label: { id: 'Arsitektur', en: 'Architecture' }, query: 'architecture' },
      { slug: 'music', label: { id: 'Musik', en: 'Music' }, query: 'music' },
      { slug: 'design', label: { id: 'Desain', en: 'Design' }, query: 'design' },
      { slug: 'photography', label: { id: 'Fotografi Awal', en: 'Photography' }, query: 'photography' },
    ],
  },
  {
    id: 'ilmu-sosial',
    title: {
      id: 'Ilmu Sosial & Hukum',
      en: 'Social Sciences & Law',
    },
    description: {
      id: 'Pemikiran ekonomi klasik, sosiologi, antropologi, ilmu politik, dan tata hukum.',
      en: 'Classical economics, sociology, anthropology, political science, and jurisprudence.',
    },
    editorial_intro: {
      id: 'Karya rujukan awal yang membahas struktur masyarakat, ekonomi politik, tradisi budaya, dan gagasan keadilan serta hukum publik.',
      en: 'Foundational texts examining economic exchange, social organization, cultural anthropology, and constitutional law.',
    },
    openlibrary_query: 'political science',
    subtopics: [
      { slug: 'economics', label: { id: 'Ekonomi', en: 'Economics' }, query: 'economics' },
      { slug: 'sociology', label: { id: 'Sosiologi', en: 'Sociology' }, query: 'sociology' },
      { slug: 'anthropology', label: { id: 'Antropologi', en: 'Anthropology' }, query: 'anthropology' },
      { slug: 'political-science', label: { id: 'Ilmu Politik', en: 'Political Science' }, query: 'political science' },
      { slug: 'law', label: { id: 'Hukum', en: 'Law' }, query: 'law' },
    ],
  },
  {
    id: 'anak-dongeng',
    title: {
      id: 'Anak & Dongeng',
      en: 'Children & Folklore',
    },
    description: {
      id: 'Fiksi anak klasik, himpunan dongeng, cerita rakyat, dan mitologi dunia.',
      en: 'Classic children’s fiction, fairy tales, folklore collections, and world mythology.',
    },
    editorial_intro: {
      id: 'Kisah fantasi, dongeng lintas budaya, dan mitologi klasik yang kerap hadir disertai ilustrasi cukil kayu asli dari edisi cetakan abad ke-19.',
      en: 'Imaginative children’s classics, fairy tales, and myths, many accompanied by the original illustrations of their first printings.',
    },
    openlibrary_query: 'fairy tales',
    subtopics: [
      { slug: 'juvenile-fiction', label: { id: 'Fiksi Anak', en: 'Children’s Fiction' }, query: 'juvenile fiction' },
      { slug: 'fairy-tales', label: { id: 'Dongeng Klasik', en: 'Fairy Tales' }, query: 'fairy tales' },
      { slug: 'folklore', label: { id: 'Cerita Rakyat', en: 'Folklore' }, query: 'folklore' },
      { slug: 'mythology', label: { id: 'Mitologi', en: 'Mythology' }, query: 'mythology' },
    ],
  },
  {
    id: 'perjalanan',
    title: {
      id: 'Perjalanan & Geografi',
      en: 'Travel & Geography',
    },
    description: {
      id: 'Catatan pelayaran samudra, ekspedisi darat, peta lama, dan laporan geografis.',
      en: 'Ocean voyages, overland expeditions, historical geography, and travel narratives.',
    },
    editorial_intro: {
      id: 'Narasi penjelajahan laut dan ekspedisi lintas benua yang merekam bentang alam, pelabuhan, serta pertemuan antarbudaya di era pelayaran layar hingga uap.',
      en: 'Narratives of sea voyages and overland expeditions recording landscapes, ports, and cross-cultural encounters.',
    },
    openlibrary_query: 'voyages and travels',
    subtopics: [
      { slug: 'voyages-and-travels', label: { id: 'Pelayaran & Ekspedisi', en: 'Voyages and Travels' }, query: 'voyages and travels' },
      { slug: 'geography', label: { id: 'Geografi', en: 'Geography' }, query: 'geography' },
      { slug: 'description-and-travel', label: { id: 'Catatan Perjalanan', en: 'Travel Writing' }, query: 'description and travel' },
      { slug: 'southeast-asia', label: { id: 'Asia Tenggara', en: 'Southeast Asia' }, query: 'southeast asia' },
    ],
  },
  {
    id: 'agama-spiritualitas',
    title: {
      id: 'Agama & Spiritualitas',
      en: 'Religion & Spirituality',
    },
    description: {
      id: 'Kajian agama dunia, teks keagamaan bersejarah, teologi, dan perbandingan iman.',
      en: 'World religions, historical sacred texts, theology, and comparative religion.',
    },
    editorial_intro: {
      id: 'Naskah kajian keagamaan, sejarah tradisi rohani dunia, serta studi perbandingan agama dari koleksi perpustakaan publik terbuka.',
      en: 'Historical studies of world spiritual traditions, theological essays, and comparative religion in open library archives.',
    },
    openlibrary_query: 'religion',
    subtopics: [
      { slug: 'religion', label: { id: 'Agama', en: 'Religion' }, query: 'religion' },
      { slug: 'theology', label: { id: 'Teologi', en: 'Theology' }, query: 'theology' },
      { slug: 'comparative-religion', label: { id: 'Perbandingan Agama', en: 'Comparative Religion' }, query: 'comparative religion' },
      { slug: 'myth-and-religion', label: { id: 'Tradisi & Kepercayaan', en: 'Tradition & Belief' }, query: 'religious thought' },
    ],
  },
];

export function slugifySubject(subject: string): string {
  const normalized = subject
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized || 'subject';
}

export function unslugifySubject(slug: string): string {
  const decoded = decodeURIComponent(slug).replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
  return decoded;
}

export function formatSubjectDisplayTitle(subject: string): string {
  return subject
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function findTaxonomySubtopicBySlug(
  slug: string,
): { category: CuratedCollection; subtopic: CategorySubtopic } | null {
  const normalized = slug.toLowerCase().trim();
  for (const category of TAXONOMY_CATEGORIES) {
    const match = category.subtopics.find((item) => item.slug === normalized);
    if (match) {
      return { category, subtopic: match };
    }
  }
  return null;
}

export function resolveSubjectQueryAndLabel(
  slug: string,
  locale: Locale,
): {
  query: string;
  label: string;
  parentCategory: CuratedCollection | null;
} {
  const matched = findTaxonomySubtopicBySlug(slug);
  if (matched) {
    return {
      query: matched.subtopic.query,
      label: matched.subtopic.label[locale],
      parentCategory: matched.category,
    };
  }

  const rawPhrase = unslugifySubject(slug);
  return {
    query: rawPhrase,
    label: formatSubjectDisplayTitle(rawPhrase),
    parentCategory: null,
  };
}
