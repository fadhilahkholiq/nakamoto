import { localizePath } from '../i18n/locale';
import type { Locale } from '../types/book';

export interface ShareListPayload {
  v: 1;
  t: string;
  n?: string;
  b: string[];
}

export const MAX_SHARE_LIST_BOOKS = 12;
export const MAX_SHARE_TITLE_LENGTH = 100;
export const MAX_SHARE_NOTE_LENGTH = 240;

const OCAID_PATTERN = /^[A-Za-z0-9._-]{2,120}$/;

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i] as number);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(encoded: string): string {
  if (!/^[A-Za-z0-9\-_]+$/.test(encoded)) {
    throw new Error('Invalid base64url characters');
  }
  const padded = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const padLength = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLength));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function normalizeShareListPayload(input: {
  title: string;
  note?: string;
  ocaids: string[];
}): ShareListPayload {
  const title = input.title.trim().slice(0, MAX_SHARE_TITLE_LENGTH);
  if (!title) {
    throw new Error('Share list title is required');
  }

  const seen = new Set<string>();
  const books: string[] = [];
  for (const raw of input.ocaids) {
    const trimmed = raw.trim();
    if (!OCAID_PATTERN.test(trimmed) || seen.has(trimmed)) {
      continue;
    }
    seen.add(trimmed);
    books.push(trimmed);
    if (books.length >= MAX_SHARE_LIST_BOOKS) {
      break;
    }
  }

  if (books.length === 0) {
    throw new Error('At least one valid ocaid is required');
  }

  const trimmedNote = input.note?.trim().slice(0, MAX_SHARE_NOTE_LENGTH);
  return trimmedNote
    ? { v: 1, t: title, n: trimmedNote, b: books }
    : { v: 1, t: title, b: books };
}

export function encodeShareListFragment(input: {
  title: string;
  note?: string;
  ocaids: string[];
}): string {
  const normalized = normalizeShareListPayload(input);
  return `#v1=${toBase64Url(JSON.stringify(normalized))}`;
}

export function buildShareListUrl(
  siteUrl: string,
  locale: Locale,
  input: { title: string; note?: string; ocaids: string[] },
): string {
  const base = siteUrl.replace(/\/+$/, '');
  const path = localizePath('/list', locale);
  const fragment = encodeShareListFragment(input);
  return `${base}${path}${fragment}`;
}

export function decodeShareListFragment(hash: string): ShareListPayload | null {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!raw.startsWith('v1=')) {
    return null;
  }

  const encoded = raw.slice(3).trim();
  if (!encoded || encoded.length > 4096) {
    return null;
  }

  try {
    const json = fromBase64Url(encoded);
    const parsed: unknown = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object') {
      return null;
    }

    const record = parsed as Record<string, unknown>;
    if (record.v !== 1 || typeof record.t !== 'string' || !Array.isArray(record.b)) {
      return null;
    }

    if (record.n !== undefined && typeof record.n !== 'string') {
      return null;
    }

    const rawOcaids = record.b.filter(
      (item): item is string => typeof item === 'string' && OCAID_PATTERN.test(item.trim()),
    );

    if (rawOcaids.length === 0) {
      return null;
    }

    return normalizeShareListPayload({
      title: record.t,
      note: typeof record.n === 'string' ? record.n : undefined,
      ocaids: rawOcaids,
    });
  } catch {
    return null;
  }
}
