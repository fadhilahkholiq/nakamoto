#!/usr/bin/env python3
"""Automated enriched public-domain catalog builder for Nakamoto (curated.json v3).

Queries Open Library Search API (ebook_access:public, sort=readinglog), merges
optional pinned books from public/pinned_books.json, verifies candidates via
Internet Archive Metadata API (including imagecount for page/duration metrics),
enriches books via Open Library Works API and deduplicated Authors API, enforces
a minimum sanity gate, and writes deterministic sorted JSON to public/curated.json.
"""

from __future__ import annotations

import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

USER_AGENT = "NakamotoCatalogBot/1.0 (+https://nakamoto.eu.org; contact@nakamoto.eu.org)"
POLITE_SLEEP_SECONDS = 0.55
MIN_VERIFIED_BOOKS = 20
REQUEST_TIMEOUT_SECONDS = 20

MAX_DESCRIPTION_LEN = 500
MAX_BIO_LEN = 420
MAX_FIRST_SENTENCE_LEN = 320

ROOT_DIR = Path(__file__).resolve().parent.parent
CURATED_PATH = ROOT_DIR / "public" / "curated.json"
PINNED_PATH = ROOT_DIR / "public" / "pinned_books.json"

COLLECTIONS: list[dict[str, Any]] = [
    {
        "id": "sastra-fiksi",
        "title": {"id": "Sastra & Fiksi", "en": "Literature & Fiction"},
        "description": {
            "id": "Novel klasik, cerita pendek, puisi, drama, dan fiksi spekulatif domain publik.",
            "en": "Classic novels, short stories, poetry, drama, and public domain speculative fiction.",
        },
        "editorial_intro": {
            "id": "Himpunan novel, kumpulan cerita, dan karya imajinatif dari abad ke-18 hingga awal abad ke-20 yang terus menjadi tolok ukur sastra dunia. Setiap edisi terverifikasi terbuka untuk dibaca langsung di browser.",
            "en": "Novels, short fiction, and imaginative classics from the 18th to early 20th century that remain cornerstones of world literature. Every edition is verified open-access for browser reading.",
        },
        "openlibrary_query": "classic literature",
        "subtopics": [
            {"slug": "classic-literature", "label": {"id": "Sastra Klasik", "en": "Classic Literature"}, "query": "classic literature"},
            {"slug": "short-stories", "label": {"id": "Cerita Pendek", "en": "Short Stories"}, "query": "short stories"},
            {"slug": "poetry", "label": {"id": "Puisi", "en": "Poetry"}, "query": "poetry"},
            {"slug": "drama", "label": {"id": "Drama", "en": "Drama"}, "query": "drama"},
            {"slug": "science-fiction", "label": {"id": "Fiksi Ilmiah", "en": "Science Fiction"}, "query": "science fiction"},
            {"slug": "mystery", "label": {"id": "Misteri & Detektif", "en": "Mystery"}, "query": "mystery"},
        ],
    },
    {
        "id": "sejarah",
        "title": {"id": "Sejarah", "en": "History"},
        "description": {
            "id": "Catatan peradaban kuno, kronik modern, dan historiografi Asia serta Nusantara.",
            "en": "Ancient civilizations, modern chronicles, and Asian and Indonesian historical records.",
        },
        "editorial_intro": {
            "id": "Karya historiografi dunia, kronik kerajaan, serta catatan peristiwa masa lalu yang merangkai pemahaman kita tentang perubahan masyarakat lintas zaman.",
            "en": "Foundational historical chronicles, ancient surveys, and regional histories documenting how civilizations evolved across centuries.",
        },
        "openlibrary_query": "world history",
        "subtopics": [
            {"slug": "world-history", "label": {"id": "Sejarah Dunia", "en": "World History"}, "query": "world history"},
            {"slug": "ancient-history", "label": {"id": "Sejarah Kuno", "en": "Ancient History"}, "query": "ancient history"},
            {"slug": "modern-history", "label": {"id": "Sejarah Modern", "en": "Modern History"}, "query": "modern history"},
            {"slug": "indonesia", "label": {"id": "Sejarah Indonesia", "en": "Indonesia"}, "query": "indonesia"},
            {"slug": "asia", "label": {"id": "Sejarah Asia", "en": "Asia"}, "query": "asia"},
        ],
    },
    {
        "id": "filsafat",
        "title": {"id": "Filsafat & Pemikiran", "en": "Philosophy"},
        "description": {
            "id": "Dialog klasik, etika, logika, filsafat politik, dan refleksi Stoa.",
            "en": "Classical dialogues, ethics, logic, political philosophy, and Stoic notebooks.",
        },
        "editorial_intro": {
            "id": "Dari dialog Yunani Kuno hingga refleksi Stoa Romawi dan risalah etika pencerahan. Bacaan reflektif yang dirancang untuk dinikmati perlahan satu bab setiap waktu.",
            "en": "From Athenian dialogues to Roman Stoicism and Enlightenment treatises on ethics and civic life, suited to unhurried reading.",
        },
        "openlibrary_query": "philosophy",
        "subtopics": [
            {"slug": "philosophy", "label": {"id": "Filsafat Umum", "en": "Philosophy"}, "query": "philosophy"},
            {"slug": "ethics", "label": {"id": "Etika", "en": "Ethics"}, "query": "ethics"},
            {"slug": "logic", "label": {"id": "Logika", "en": "Logic"}, "query": "logic"},
            {"slug": "political-philosophy", "label": {"id": "Filsafat Politik", "en": "Political Philosophy"}, "query": "political philosophy"},
            {"slug": "stoicism", "label": {"id": "Stoikisme", "en": "Stoicism"}, "query": "stoicism"},
        ],
    },
    {
        "id": "biografi",
        "title": {"id": "Biografi & Memoar", "en": "Biography & Memoir"},
        "description": {
            "id": "Riwayat hidup, autobiografi, himpunan surat, dan catatan harian tokoh bersejarah.",
            "en": "Biographies, autobiographies, collected letters, and personal diaries of historical figures.",
        },
        "editorial_intro": {
            "id": "Kesaksian langsung berupa memoar, surat pribadi, dan catatan harian yang memperlihatkan pergulatan pikiran serta keseharian para pemikir dan penjelajah masa lampau.",
            "en": "Firsthand accounts, letters, and personal journals revealing the daily thoughts and turning points of historical figures.",
        },
        "openlibrary_query": "biography",
        "subtopics": [
            {"slug": "biography", "label": {"id": "Biografi", "en": "Biography"}, "query": "biography"},
            {"slug": "autobiography", "label": {"id": "Autobiografi", "en": "Autobiography"}, "query": "autobiography"},
            {"slug": "letters", "label": {"id": "Kumpulan Surat", "en": "Letters"}, "query": "letters"},
            {"slug": "diaries", "label": {"id": "Catatan Harian", "en": "Diaries"}, "query": "diaries"},
        ],
    },
    {
        "id": "sains-alam",
        "title": {"id": "Sains & Alam", "en": "Science & Nature"},
        "description": {
            "id": "Sejarah alam, fisika klasik, astronomi, biologi evolusioner, dan matematika.",
            "en": "Natural history, classical physics, astronomy, evolutionary biology, and mathematics.",
        },
        "editorial_intro": {
            "id": "Risalah dan observasi lapangan yang mengubah cara manusia membaca alam semesta, dari asal-usul spesies hingga hukum gerak dan pengamatan bintang.",
            "en": "Landmark treatises and field observations that transformed how humanity understands life, matter, and the cosmos.",
        },
        "openlibrary_query": "natural history",
        "subtopics": [
            {"slug": "natural-history", "label": {"id": "Sejarah Alam", "en": "Natural History"}, "query": "natural history"},
            {"slug": "physics", "label": {"id": "Fisika", "en": "Physics"}, "query": "physics"},
            {"slug": "astronomy", "label": {"id": "Astronomi", "en": "Astronomy"}, "query": "astronomy"},
            {"slug": "biology", "label": {"id": "Biologi", "en": "Biology"}, "query": "biology"},
            {"slug": "mathematics", "label": {"id": "Matematika", "en": "Mathematics"}, "query": "mathematics"},
        ],
    },
    {
        "id": "seni-arsitektur",
        "title": {"id": "Seni & Arsitektur", "en": "Arts & Architecture"},
        "description": {
            "id": "Estetika seni rupa, teori arsitektur, musik klasik, desain, dan fotografi awal.",
            "en": "Fine arts history, architectural theory, music, design principles, and early photography.",
        },
        "editorial_intro": {
            "id": "Buku bergambar dan risalah estetika klasik tentang proporsi bangunan, sejarah seni lukis, partitur musik, serta teknik cetak dan fotografi awal.",
            "en": "Illustrated editions and classical aesthetics on architectural proportion, painting history, music, and early craft.",
        },
        "openlibrary_query": "art",
        "subtopics": [
            {"slug": "art", "label": {"id": "Seni Rupa", "en": "Art"}, "query": "art"},
            {"slug": "architecture", "label": {"id": "Arsitektur", "en": "Architecture"}, "query": "architecture"},
            {"slug": "music", "label": {"id": "Musik", "en": "Music"}, "query": "music"},
            {"slug": "design", "label": {"id": "Desain", "en": "Design"}, "query": "design"},
            {"slug": "photography", "label": {"id": "Fotografi Awal", "en": "Photography"}, "query": "photography"},
        ],
    },
    {
        "id": "ilmu-sosial",
        "title": {"id": "Ilmu Sosial & Hukum", "en": "Social Sciences & Law"},
        "description": {
            "id": "Pemikiran ekonomi klasik, sosiologi, antropologi, ilmu politik, dan tata hukum.",
            "en": "Classical economics, sociology, anthropology, political science, and jurisprudence.",
        },
        "editorial_intro": {
            "id": "Karya rujukan awal yang membahas struktur masyarakat, ekonomi politik, tradisi budaya, dan gagasan keadilan serta hukum publik.",
            "en": "Foundational texts examining economic exchange, social organization, cultural anthropology, and constitutional law.",
        },
        "openlibrary_query": "political science",
        "subtopics": [
            {"slug": "economics", "label": {"id": "Ekonomi", "en": "Economics"}, "query": "economics"},
            {"slug": "sociology", "label": {"id": "Sosiologi", "en": "Sociology"}, "query": "sociology"},
            {"slug": "anthropology", "label": {"id": "Antropologi", "en": "Anthropology"}, "query": "anthropology"},
            {"slug": "political-science", "label": {"id": "Ilmu Politik", "en": "Political Science"}, "query": "political science"},
            {"slug": "law", "label": {"id": "Hukum", "en": "Law"}, "query": "law"},
        ],
    },
    {
        "id": "anak-dongeng",
        "title": {"id": "Anak & Dongeng", "en": "Children & Folklore"},
        "description": {
            "id": "Fiksi anak klasik, himpunan dongeng, cerita rakyat, dan mitologi dunia.",
            "en": "Classic children’s fiction, fairy tales, folklore collections, and world mythology.",
        },
        "editorial_intro": {
            "id": "Kisah fantasi, dongeng lintas budaya, dan mitologi klasik yang kerap hadir disertai ilustrasi cukil kayu asli dari edisi cetakan abad ke-19.",
            "en": "Imaginative children’s classics, fairy tales, and myths, many accompanied by the original illustrations of their first printings.",
        },
        "openlibrary_query": "fairy tales",
        "subtopics": [
            {"slug": "juvenile-fiction", "label": {"id": "Fiksi Anak", "en": "Children’s Fiction"}, "query": "juvenile fiction"},
            {"slug": "fairy-tales", "label": {"id": "Dongeng Klasik", "en": "Fairy Tales"}, "query": "fairy tales"},
            {"slug": "folklore", "label": {"id": "Cerita Rakyat", "en": "Folklore"}, "query": "folklore"},
            {"slug": "mythology", "label": {"id": "Mitologi", "en": "Mythology"}, "query": "mythology"},
        ],
    },
    {
        "id": "perjalanan",
        "title": {"id": "Perjalanan & Geografi", "en": "Travel & Geography"},
        "description": {
            "id": "Catatan pelayaran samudra, ekspedisi darat, peta lama, dan laporan geografis.",
            "en": "Ocean voyages, overland expeditions, historical geography, and travel narratives.",
        },
        "editorial_intro": {
            "id": "Narasi penjelajahan laut dan ekspedisi lintas benua yang merekam bentang alam, pelabuhan, serta pertemuan antarbudaya di era pelayaran layar hingga uap.",
            "en": "Narratives of sea voyages and overland expeditions recording landscapes, ports, and cross-cultural encounters.",
        },
        "openlibrary_query": "voyages and travels",
        "subtopics": [
            {"slug": "voyages-and-travels", "label": {"id": "Pelayaran & Ekspedisi", "en": "Voyages and Travels"}, "query": "voyages and travels"},
            {"slug": "geography", "label": {"id": "Geografi", "en": "Geography"}, "query": "geography"},
            {"slug": "description-and-travel", "label": {"id": "Catatan Perjalanan", "en": "Travel Writing"}, "query": "description and travel"},
            {"slug": "southeast-asia", "label": {"id": "Asia Tenggara", "en": "Southeast Asia"}, "query": "southeast asia"},
        ],
    },
    {
        "id": "agama-spiritualitas",
        "title": {"id": "Agama & Spiritualitas", "en": "Religion & Spirituality"},
        "description": {
            "id": "Kajian agama dunia, teks keagamaan bersejarah, teologi, dan perbandingan iman.",
            "en": "World religions, historical sacred texts, theology, and comparative religion.",
        },
        "editorial_intro": {
            "id": "Naskah kajian keagamaan, sejarah tradisi rohani dunia, serta studi perbandingan agama dari koleksi perpustakaan publik terbuka.",
            "en": "Historical studies of world spiritual traditions, theological essays, and comparative religion in open library archives.",
        },
        "openlibrary_query": "religion",
        "subtopics": [
            {"slug": "religion", "label": {"id": "Agama", "en": "Religion"}, "query": "religion"},
            {"slug": "theology", "label": {"id": "Teologi", "en": "Theology"}, "query": "theology"},
            {"slug": "comparative-religion", "label": {"id": "Perbandingan Agama", "en": "Comparative Religion"}, "query": "comparative religion"},
            {"slug": "myth-and-religion", "label": {"id": "Tradisi & Kepercayaan", "en": "Tradition & Belief"}, "query": "religious thought"},
        ],
    },
]

COLLECTION_QUERIES: list[tuple[str, str, int]] = [
    ("sastra-fiksi", 'subject:"classic literature" ebook_access:public', 15),
    ("sejarah", 'subject:"world history" ebook_access:public', 15),
    ("sejarah", '(Indonesia OR Java OR Nusantara) ebook_access:public', 10),
    ("filsafat", 'subject:"philosophy" ebook_access:public', 15),
    ("biografi", 'subject:"biography" ebook_access:public', 15),
    ("sains-alam", 'subject:"natural history" ebook_access:public', 15),
    ("seni-arsitektur", 'subject:"art" ebook_access:public', 15),
    ("ilmu-sosial", 'subject:"political science" ebook_access:public', 15),
    ("anak-dongeng", 'subject:"fairy tales" ebook_access:public', 15),
    ("perjalanan", 'subject:"voyages and travels" ebook_access:public', 15),
    ("agama-spiritualitas", 'subject:"religion" ebook_access:public', 15),
]


def http_get_json(url: str) -> dict[str, Any]:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT}, method="GET")
    with urllib.request.urlopen(req, timeout=REQUEST_TIMEOUT_SECONDS) as resp:
        raw = resp.read().decode("utf-8")
        return json.loads(raw)


def http_head_ok(url: str) -> bool:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT}, method="HEAD")
    try:
        with urllib.request.urlopen(req, timeout=REQUEST_TIMEOUT_SECONDS) as resp:
            return 200 <= resp.status < 300
    except urllib.error.HTTPError:
        return False
    except urllib.error.URLError:
        return False


def to_str_list(value: Any) -> list[str]:
    if isinstance(value, str):
        stripped = value.strip()
        return [stripped] if stripped else []
    if isinstance(value, list):
        out: list[str] = []
        for item in value:
            if isinstance(item, str) and item.strip():
                out.append(item.strip())
        return out
    return []


def extract_text_field(raw: Any) -> str | None:
    if isinstance(raw, str):
        return raw
    if isinstance(raw, dict):
        val = raw.get("value")
        if isinstance(val, str):
            return val
    return None


def clean_and_trim(raw: str | None, max_len: int) -> str | None:
    if not raw:
        return None
    text = raw
    # Strip HTML tags.
    text = re.sub(r"<[^>]+>", " ", text)
    # Remove Open Library boilerplate source citations.
    text = re.sub(r"\(\s*\[?Source\]?(?:\[[^\]]+\])?\.?\s*\)", " ", text, flags=re.IGNORECASE)
    text = re.sub(r"[-–—]?\s*\[?Wikipedia\]?(?:\[[^\]]+\])?", " ", text, flags=re.IGNORECASE)
    # Convert Markdown links [label](url) and reference links [label][ref] -> label.
    text = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", text)
    text = re.sub(r"\[([^\]]+)\]\[[^\]]*\]", r"\1", text)
    # Remove reference-style link definitions.
    text = re.sub(r"\[[^\]]+\]:\s*\S+", " ", text)
    # Strip common Markdown formatting symbols.
    text = re.sub(r"[*_`#>]+", " ", text)
    # Collapse whitespace.
    text = re.sub(r"\s+", " ", text).strip()
    if not text:
        return None
    if len(text) <= max_len:
        return text
    truncated = text[: max_len - 1].rsplit(" ", 1)[0].rstrip(",;:-")
    return f"{truncated}…"


def parse_year(meta: dict[str, Any]) -> int | None:
    for field in ("year", "date"):
        values = to_str_list(meta.get(field))
        for val in values:
            match = re.search(r"\b(\d{4})\b", val)
            if match:
                yr = int(match.group(1))
                if 1000 <= yr <= 2100:
                    return yr
    return None


def parse_positive_int(raw: Any) -> int | None:
    if isinstance(raw, int) and raw > 0:
        return raw
    if isinstance(raw, str) and raw.strip().isdigit():
        parsed = int(raw.strip())
        return parsed if parsed > 0 else None
    return None


def classify_duration(page_count: int | None) -> tuple[int | None, str]:
    if page_count is None or page_count <= 0:
        return None, "unknown"
    reading_minutes = max(15, round(page_count * 1.8))
    if page_count < 120:
        bucket = "short"
    elif page_count <= 350:
        bucket = "medium"
    else:
        bucket = "long"
    return reading_minutes, bucket


def classify_era(year: int | None) -> str:
    if year is None or year <= 0:
        return "unknown"
    if year < 1800:
        return "pre-1800"
    if year <= 1849:
        return "1800-1849"
    if year <= 1899:
        return "1850-1899"
    if year <= 1929:
        return "1900-1929"
    return "1930-plus"


def verify_ia_item(ocaid: str) -> dict[str, Any] | None:
    url = f"https://archive.org/metadata/{urllib.parse.quote(ocaid)}"
    data = http_get_json(url)
    time.sleep(POLITE_SLEEP_SECONDS)

    if not isinstance(data, dict) or data.get("is_dark") is True:
        return None

    meta = data.get("metadata")
    if not isinstance(meta, dict):
        return None
    if meta.get("access-restricted-item") == "true":
        return None

    collections = to_str_list(meta.get("collection"))
    if "inlibrary" in collections or "printdisabled" in collections:
        return None

    files = data.get("files")
    if not isinstance(files, list):
        return None

    public_files = [
        f
        for f in files
        if isinstance(f, dict)
        and f.get("private") != "true"
        and isinstance(f.get("name"), str)
    ]

    epub_file = next(
        (f["name"] for f in public_files if f["name"].lower().endswith(".epub")),
        None,
    )
    pdf_file = next(
        (f["name"] for f in public_files if f["name"].lower().endswith(".pdf")),
        None,
    )
    has_iiif = any(
        f["name"].endswith("_scandata.xml")
        or f["name"].endswith("_jp2.zip")
        or f["name"].endswith("_djvu.xml")
        or f.get("format") == "Single Page Processed JP2 ZIP"
        for f in public_files
    )

    if not has_iiif:
        manifest_url = f"https://iiif.archive.org/iiif/{urllib.parse.quote(ocaid)}/manifest.json"
        has_iiif = http_head_ok(manifest_url)
        time.sleep(POLITE_SLEEP_SECONDS)

    if not epub_file and not has_iiif:
        return None

    page_count = parse_positive_int(meta.get("imagecount"))
    reading_minutes, duration_bucket = classify_duration(page_count)
    title_list = to_str_list(meta.get("title"))

    return {
        "title": title_list[0] if title_list else ocaid,
        "authors": to_str_list(meta.get("creator")),
        "year": parse_year(meta),
        "language": to_str_list(meta.get("language"))[:3],
        "subjects": to_str_list(meta.get("subject"))[:6],
        "description": clean_and_trim(extract_text_field(meta.get("description")), MAX_DESCRIPTION_LEN),
        "page_count": page_count,
        "reading_minutes": reading_minutes,
        "duration_bucket": duration_bucket,
        "assets": {
            "epub_file": epub_file,
            "pdf_file": pdf_file,
            "has_iiif": has_iiif,
        },
    }


def fetch_open_library_work(work_key: str) -> dict[str, Any]:
    if not work_key.startswith("/works/"):
        return {}
    clean_key = work_key.removesuffix(".json")
    url = f"https://openlibrary.org{clean_key}.json"
    data = http_get_json(url)
    time.sleep(POLITE_SLEEP_SECONDS)
    if not isinstance(data, dict):
        return {}

    author_keys: list[str] = []
    raw_authors = data.get("authors")
    if isinstance(raw_authors, list):
        for entry in raw_authors:
            if isinstance(entry, dict):
                author_ref = entry.get("author")
                if isinstance(author_ref, dict) and isinstance(author_ref.get("key"), str):
                    author_keys.append(author_ref["key"].strip())

    return {
        "description": clean_and_trim(extract_text_field(data.get("description")), MAX_DESCRIPTION_LEN),
        "first_sentence": clean_and_trim(
            extract_text_field(data.get("first_sentence")), MAX_FIRST_SENTENCE_LEN
        ),
        "subject_places": to_str_list(data.get("subject_places"))[:6],
        "subject_times": to_str_list(data.get("subject_times"))[:6],
        "subjects": to_str_list(data.get("subjects"))[:6],
        "author_keys": list(dict.fromkeys(author_keys))[:4],
    }


def fetch_open_library_author(author_key: str) -> dict[str, Any] | None:
    if not author_key.startswith("/authors/"):
        return None
    clean_key = author_key.removesuffix(".json")
    url = f"https://openlibrary.org{clean_key}.json"
    data = http_get_json(url)
    time.sleep(POLITE_SLEEP_SECONDS)
    if not isinstance(data, dict):
        return None

    name = data.get("name")
    if not isinstance(name, str) or not name.strip():
        return None

    birth = data.get("birth_date")
    death = data.get("death_date")

    return {
        "key": clean_key,
        "name": name.strip(),
        "birth_date": birth.strip() if isinstance(birth, str) and birth.strip() else None,
        "death_date": death.strip() if isinstance(death, str) and death.strip() else None,
        "bio": clean_and_trim(extract_text_field(data.get("bio")), MAX_BIO_LEN),
    }


def search_open_library(query: str, limit: int) -> list[dict[str, Any]]:
    encoded_q = urllib.parse.quote(query)
    fields = "key,title,author_name,author_key,first_publish_year,cover_i,ia,language,ebook_access,subject"
    url = (
        f"https://openlibrary.org/search.json?q={encoded_q}"
        f"&sort=readinglog&fields={fields}&limit={limit}"
    )
    payload = http_get_json(url)
    time.sleep(POLITE_SLEEP_SECONDS)
    docs = payload.get("docs")
    return docs if isinstance(docs, list) else []


def lookup_open_library_by_ia(ocaid: str) -> dict[str, Any] | None:
    encoded_q = urllib.parse.quote(f"ia:{ocaid} ebook_access:public")
    fields = "key,title,author_name,author_key,first_publish_year,cover_i,ia,language,ebook_access,subject"
    url = f"https://openlibrary.org/search.json?q={encoded_q}&fields={fields}&limit=3"
    payload = http_get_json(url)
    time.sleep(POLITE_SLEEP_SECONDS)
    docs = payload.get("docs")
    if isinstance(docs, list) and docs:
        return docs[0]
    return None


def parse_localized_text(raw: Any) -> dict[str, str] | None:
    if not isinstance(raw, dict):
        return None
    id_val = raw.get("id")
    en_val = raw.get("en")
    if isinstance(id_val, str) and id_val.strip() and isinstance(en_val, str) and en_val.strip():
        return {"id": id_val.strip(), "en": en_val.strip()}
    return None


def enrich_book_record(
    ocaid: str,
    work_key: str,
    title: str,
    authors: list[str],
    fallback_author_keys: list[str],
    year: int | None,
    cover_id: int | None,
    language: list[str],
    subjects: list[str],
    collection_ids: list[str],
    ia_info: dict[str, Any],
    description_i18n: dict[str, str] | None = None,
    editorial_note: dict[str, str] | None = None,
) -> dict[str, Any]:
    work_info: dict[str, Any] = {}
    if work_key.startswith("/works/"):
        try:
            work_info = fetch_open_library_work(work_key)
        except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError) as exc:
            print(f"WARN: Works API {work_key} failed: {exc}", file=sys.stderr)

    author_keys = work_info.get("author_keys") or fallback_author_keys
    description = work_info.get("description") or ia_info.get("description")
    first_sentence = work_info.get("first_sentence")
    subject_places = work_info.get("subject_places") or []
    subject_times = work_info.get("subject_times") or []
    merged_subjects = subjects or work_info.get("subjects") or ia_info["subjects"] or ["Public Domain"]

    record: dict[str, Any] = {
        "ocaid": ocaid,
        "work_key": work_key,
        "author_keys": author_keys,
        "title": title,
        "authors": authors,
        "first_publish_year": year,
        "era": classify_era(year),
        "language": language,
        "cover_id": cover_id,
        "subjects": merged_subjects[:6],
        "subject_places": subject_places,
        "subject_times": subject_times,
        "collection_ids": sorted(set(collection_ids)),
        "description": description,
        "first_sentence": first_sentence,
        "page_count": ia_info["page_count"],
        "reading_minutes": ia_info["reading_minutes"],
        "duration_bucket": ia_info["duration_bucket"],
        "assets": ia_info["assets"],
    }
    if description_i18n:
        record["description_i18n"] = description_i18n
    if editorial_note:
        record["editorial_note"] = editorial_note
    return record


def main() -> int:
    verified_books: dict[str, dict[str, Any]] = {}
    network_errors = 0

    # 1. Process pinned books first so favorites are always preserved.
    if PINNED_PATH.exists():
        try:
            pinned_entries = json.loads(PINNED_PATH.read_text(encoding="utf-8"))
        except Exception as exc:  # noqa: BLE001
            print(f"ERROR: Failed to parse {PINNED_PATH}: {exc}", file=sys.stderr)
            return 1

        if isinstance(pinned_entries, list):
            for entry in pinned_entries:
                if not isinstance(entry, dict):
                    continue
                ocaid = entry.get("ocaid")
                col_ids = to_str_list(entry.get("collection_ids"))
                if not isinstance(ocaid, str) or not ocaid.strip() or not col_ids:
                    continue
                ocaid = ocaid.strip()
                try:
                    ia_info = verify_ia_item(ocaid)
                    if not ia_info:
                        continue
                    ol_doc = lookup_open_library_by_ia(ocaid)
                    work_key = (
                        ol_doc.get("key")
                        if isinstance(ol_doc, dict) and isinstance(ol_doc.get("key"), str)
                        else f"/works/{ocaid}"
                    )
                    title = (
                        ol_doc.get("title")
                        if isinstance(ol_doc, dict) and isinstance(ol_doc.get("title"), str)
                        else ia_info["title"]
                    )
                    authors = (
                        to_str_list(ol_doc.get("author_name"))
                        if isinstance(ol_doc, dict)
                        else []
                    ) or ia_info["authors"] or ["Unknown"]
                    raw_ak = (
                        to_str_list(ol_doc.get("author_key"))
                        if isinstance(ol_doc, dict)
                        else []
                    )
                    fallback_author_keys = [
                        k if k.startswith("/authors/") else f"/authors/{k}" for k in raw_ak
                    ]
                    year = (
                        ol_doc.get("first_publish_year")
                        if isinstance(ol_doc, dict)
                        and isinstance(ol_doc.get("first_publish_year"), int)
                        and ol_doc["first_publish_year"] > 0
                        else ia_info["year"]
                    )
                    cover_id = (
                        ol_doc.get("cover_i")
                        if isinstance(ol_doc, dict) and isinstance(ol_doc.get("cover_i"), int)
                        else None
                    )
                    language = ia_info["language"] or (
                        to_str_list(ol_doc.get("language"))[:3]
                        if isinstance(ol_doc, dict)
                        else []
                    ) or ["eng"]
                    subjects = to_str_list(entry.get("subjects"))

                    verified_books[ocaid] = enrich_book_record(
                        ocaid=ocaid,
                        work_key=work_key,
                        title=title,
                        authors=authors,
                        fallback_author_keys=fallback_author_keys,
                        year=year,
                        cover_id=cover_id,
                        language=language,
                        subjects=subjects,
                        collection_ids=col_ids,
                        ia_info=ia_info,
                        description_i18n=parse_localized_text(entry.get("description_i18n")),
                        editorial_note=parse_localized_text(entry.get("editorial_note")),
                    )
                except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError) as exc:
                    network_errors += 1
                    print(f"WARN: Pinned item {ocaid} failed: {exc}", file=sys.stderr)

    # 2. Query Open Library collections and verify candidates against IA.
    for collection_id, query, limit in COLLECTION_QUERIES:
        try:
            docs = search_open_library(query, limit)
        except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError) as exc:
            network_errors += 1
            print(f"WARN: Open Library query '{collection_id}' failed: {exc}", file=sys.stderr)
            continue

        added_for_collection = 0
        for doc in docs:
            if added_for_collection >= 8:
                break
            if doc.get("ebook_access") != "public":
                continue
            cover_id = doc.get("cover_i")
            ia_list = to_str_list(doc.get("ia"))
            work_key = doc.get("key")
            title = doc.get("title")
            if (
                not isinstance(cover_id, int)
                or not ia_list
                or not isinstance(work_key, str)
                or not isinstance(title, str)
            ):
                continue

            for ocaid in ia_list[:4]:
                if ocaid in verified_books:
                    existing_cols = set(verified_books[ocaid]["collection_ids"])
                    existing_cols.add(collection_id)
                    verified_books[ocaid]["collection_ids"] = sorted(existing_cols)
                    added_for_collection += 1
                    break

                try:
                    ia_info = verify_ia_item(ocaid)
                except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError) as exc:
                    network_errors += 1
                    print(f"WARN: IA verify {ocaid} failed: {exc}", file=sys.stderr)
                    continue

                if not ia_info:
                    continue

                authors = to_str_list(doc.get("author_name")) or ia_info["authors"] or ["Unknown"]
                raw_ak = to_str_list(doc.get("author_key"))
                fallback_author_keys = [
                    k if k.startswith("/authors/") else f"/authors/{k}" for k in raw_ak
                ]
                year = (
                    doc["first_publish_year"]
                    if isinstance(doc.get("first_publish_year"), int)
                    and doc["first_publish_year"] > 0
                    else ia_info["year"]
                )
                language = ia_info["language"] or to_str_list(doc.get("language"))[:3] or ["eng"]
                subjects = to_str_list(doc.get("subject"))[:5]

                verified_books[ocaid] = enrich_book_record(
                    ocaid=ocaid,
                    work_key=work_key,
                    title=title,
                    authors=authors,
                    fallback_author_keys=fallback_author_keys,
                    year=year,
                    cover_id=cover_id,
                    language=language,
                    subjects=subjects,
                    collection_ids=[collection_id],
                    ia_info=ia_info,
                )
                added_for_collection += 1
                break

    # 3. Sanity gate: refuse to overwrite curated.json if count < 20.
    if len(verified_books) < MIN_VERIFIED_BOOKS:
        print(
            f"ERROR: Sanity gate failed — only {len(verified_books)} verified books "
            f"(minimum {MIN_VERIFIED_BOOKS}, network errors: {network_errors}). "
            "Leaving public/curated.json untouched.",
            file=sys.stderr,
        )
        return 1

    # 4. Deduplicate author_keys and fetch Open Library Authors API profiles.
    unique_author_keys = sorted(
        {
            ak
            for book in verified_books.values()
            for ak in book.get("author_keys", [])
            if isinstance(ak, str) and ak.startswith("/authors/")
        }
    )
    authors_map: dict[str, dict[str, Any]] = {}
    for author_key in unique_author_keys:
        try:
            profile = fetch_open_library_author(author_key)
            if profile:
                authors_map[author_key] = profile
        except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError) as exc:
            print(f"WARN: Authors API {author_key} failed: {exc}", file=sys.stderr)

    sorted_books = sorted(
        verified_books.values(),
        key=lambda item: (item["collection_ids"][0], item["ocaid"]),
    )

    spotlight_ocaids = [
        book["ocaid"]
        for book in sorted_books
        if book["assets"].get("epub_file") and book.get("first_sentence")
    ][:3]
    if not spotlight_ocaids:
        spotlight_ocaids = [book["ocaid"] for book in sorted_books[:3]]

    generated_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    if CURATED_PATH.exists():
        try:
            previous = json.loads(CURATED_PATH.read_text(encoding="utf-8"))
            if (
                isinstance(previous, dict)
                and previous.get("version") == 3
                and previous.get("collections") == COLLECTIONS
                and previous.get("authors") == authors_map
                and previous.get("books") == sorted_books
                and isinstance(previous.get("generated_at"), str)
            ):
                generated_at = previous["generated_at"]
        except Exception:  # noqa: BLE001
            pass

    catalog = {
        "generated_at": generated_at,
        "version": 3,
        "spotlight_ocaids": spotlight_ocaids,
        "collections": COLLECTIONS,
        "authors": authors_map,
        "books": sorted_books,
    }

    CURATED_PATH.write_text(
        json.dumps(catalog, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    print(
        f"Updated {CURATED_PATH} (v3) with {len(sorted_books)} books "
        f"and {len(authors_map)} author profiles."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
