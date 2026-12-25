import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { getAlternatePaths, getLocaleFromPathname } from '../i18n/locale';

export type JsonLdNode = Record<string, unknown>;

export interface PageMetaOptions {
  title: string;
  description: string;
  indexable: boolean;
  ogType?: 'website' | 'book';
  ogImage?: string | null;
  jsonLd?: JsonLdNode | JsonLdNode[] | null;
}

export function getSiteUrl(): string {
  const raw = import.meta.env.VITE_SITE_URL || 'https://nakamoto.eu.org';
  return raw.replace(/\/+$/, '');
}

function upsertMetaTag(
  selectorAttr: 'name' | 'property',
  attrValue: string,
  content: string,
): void {
  let el = document.head.querySelector<HTMLMetaElement>(
    `meta[${selectorAttr}="${attrValue}"]`,
  );
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(selectorAttr, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function removeMetaTag(selectorAttr: 'name' | 'property', attrValue: string): void {
  const el = document.head.querySelector(`meta[${selectorAttr}="${attrValue}"]`);
  el?.remove();
}

function upsertLinkTag(rel: string, href: string, hreflang?: string): void {
  const selector = hreflang
    ? `link[rel="${rel}"][hreflang="${hreflang}"]`
    : `link[rel="${rel}"]:not([hreflang])`;
  let el = document.head.querySelector<HTMLLinkElement>(selector);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    if (hreflang) {
      el.setAttribute('hreflang', hreflang);
    }
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function removeHreflangLinks(): void {
  const links = document.head.querySelectorAll('link[rel="alternate"][hreflang]');
  links.forEach((node) => node.remove());
}

function removeCanonicalLink(): void {
  const canonical = document.head.querySelector('link[rel="canonical"]');
  canonical?.remove();
}

function upsertJsonLd(data: JsonLdNode | JsonLdNode[] | null | undefined): void {
  const existingPrimary = document.getElementById('susunan-jsonld');
  existingPrimary?.remove();
  document.head
    .querySelectorAll('script[data-susunan-jsonld="true"]')
    .forEach((node) => node.remove());

  if (!data) {
    return;
  }

  const list = Array.isArray(data) ? data : [data];
  list.forEach((schema, idx) => {
    const script = document.createElement('script');
    if (idx === 0) {
      script.id = 'susunan-jsonld';
    }
    script.setAttribute('data-susunan-jsonld', 'true');
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(schema);
    document.head.appendChild(script);
  });
}

export function usePageMeta({
  title,
  description,
  indexable,
  ogType = 'website',
  ogImage = null,
  jsonLd = null,
}: PageMetaOptions): void {
  const { pathname } = useLocation();
  const locale = getLocaleFromPathname(pathname);
  const serializedJsonLd = jsonLd ? JSON.stringify(jsonLd) : '';

  useEffect(() => {
    const siteUrl = getSiteUrl();
    const alternates = getAlternatePaths(pathname);
    const idUrl = `${siteUrl}${alternates.id}`;
    const enUrl = `${siteUrl}${alternates.en}`;
    const canonicalUrl = locale === 'en' ? enUrl : idUrl;

    document.documentElement.lang = locale;
    document.title = title;

    upsertMetaTag('name', 'description', description);
    upsertMetaTag('name', 'robots', indexable ? 'index, follow' : 'noindex, nofollow');

    if (indexable) {
      upsertLinkTag('canonical', canonicalUrl);
      upsertLinkTag('alternate', idUrl, 'id');
      upsertLinkTag('alternate', enUrl, 'en');
      upsertLinkTag('alternate', enUrl, 'x-default');

      upsertMetaTag('property', 'og:title', title);
      upsertMetaTag('property', 'og:description', description);
      upsertMetaTag('property', 'og:type', ogType);
      upsertMetaTag('property', 'og:url', canonicalUrl);
      upsertMetaTag('property', 'og:locale', locale === 'en' ? 'en_US' : 'id_ID');
      upsertMetaTag(
        'property',
        'og:locale:alternate',
        locale === 'en' ? 'id_ID' : 'en_US',
      );
      if (ogImage) {
        upsertMetaTag('property', 'og:image', ogImage);
      } else {
        removeMetaTag('property', 'og:image');
      }

      upsertJsonLd(
        serializedJsonLd
          ? (JSON.parse(serializedJsonLd) as JsonLdNode | JsonLdNode[])
          : null,
      );
    } else {
      removeHreflangLinks();
      removeCanonicalLink();
      removeMetaTag('property', 'og:image');
      removeMetaTag('property', 'og:url');
      removeMetaTag('property', 'og:title');
      removeMetaTag('property', 'og:description');
      removeMetaTag('property', 'og:type');
      removeMetaTag('property', 'og:locale');
      removeMetaTag('property', 'og:locale:alternate');
      removeMetaTag('name', 'twitter:card');
      removeMetaTag('name', 'twitter:title');
      removeMetaTag('name', 'twitter:description');
      removeMetaTag('name', 'twitter:image');
      upsertJsonLd(null);
    }
  }, [pathname, locale, title, description, indexable, ogType, ogImage, serializedJsonLd]);
}
