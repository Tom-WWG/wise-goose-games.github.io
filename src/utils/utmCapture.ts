// src/utils/utmCapture.ts
// Pure helpers for inbound UTM capture, GA4 campaign fields, Steam link
// enhancement and store-click tracking. The inline script in BaseLayout.astro
// duplicates only the ga4CampaignFields mapping (a test keeps them in sync).

import { buildTrackedUrl } from './utm';
import { isOurFormat } from './utmFormat';
import type { InboundUtms } from './utmSession';

const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as const;

const GA4_FIELDS: Record<(typeof UTM_KEYS)[number], string> = {
  utm_source: 'campaign_source',
  utm_medium: 'campaign_medium',
  utm_campaign: 'campaign_name',
  utm_content: 'campaign_content',
  utm_term: 'campaign_term',
};

/** Read utm_* from a URL; return them plus the same URL (path, query, hash) without utm_*. */
export function captureFromLocation(href: string): { utms: InboundUtms | null; cleanUrl: string } {
  const url = new URL(href);
  const utms: InboundUtms = {};
  let found = false;
  for (const key of UTM_KEYS) {
    const val = url.searchParams.get(key);
    if (val) {
      utms[key] = val;
      found = true;
    }
  }
  for (const key of UTM_KEYS) url.searchParams.delete(key);
  const qs = url.searchParams.toString();
  return { utms: found ? utms : null, cleanUrl: url.pathname + (qs ? `?${qs}` : '') + url.hash };
}

export function ga4CampaignFields(utms: InboundUtms): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of UTM_KEYS) {
    const val = utms[key];
    if (val) out[GA4_FIELDS[key]] = val;
  }
  return out;
}

function pathTag(pagePath: string): string {
  const first = pagePath.split('/').filter(Boolean)[0];
  return `site-${first || 'home'}`;
}

/**
 * Rewrite Steam links with the tracked params. A link's data-path overrides the
 * page path tag; the inbound experiment (if any) is carried by buildTrackedUrl,
 * exactly as the components do. Returns how many hrefs changed. */
export function enhanceStoreLinks(doc: Document, inbound: InboundUtms | null, pagePath: string): number {
  let changed = 0;
  const pagePathTag = pathTag(pagePath);
  doc.querySelectorAll<HTMLAnchorElement>('a[href*="store.steampowered.com"]').forEach((a) => {
    try {
      const url = new URL(a.href);
      if (url.hostname !== 'store.steampowered.com') return;
      const path = a.getAttribute('data-path') || pagePathTag;
      const existing = url.searchParams.get('utm_content') ?? '';
      const fromHref = existing && isOurFormat('content', existing) ? existing.split('_')[0] : '';
      for (const key of UTM_KEYS) url.searchParams.delete(key);
      const base = url.toString();
      const next = buildTrackedUrl(base, {
        placement: a.getAttribute('data-placement') || fromHref || 'link',
        path,
        inbound,
      });
      if (next !== a.href) {
        a.href = next;
        changed++;
      }
    } catch {
      // unparsable href: leave it alone
    }
  });
  return changed;
}

function platformOf(href: string): string | null {
  return href.includes('store.steampowered.com') ? 'steam' : null;
}

function fromHref(href: string): { utm_content: string; utm_term: string } {
  try {
    const url = new URL(href);
    return {
      utm_content: url.searchParams.get('utm_content') || '',
      utm_term: url.searchParams.get('utm_term') || '',
    };
  } catch {
    return { utm_content: '', utm_term: '' };
  }
}

/**
 * One delegated click listener on the document; sends store_click for store links.
 * `path` is always the page's pathname (the link's path tag is in utm_term). */
export function trackStoreClicks(doc: Document, send: (name: string, params: object) => void): void {
  doc.addEventListener('click', (e) => {
    let el = e.target as Element | null;
    while (el && el.tagName !== 'A') el = el.parentElement;
    if (!el) return;
    const href = (el as HTMLAnchorElement).href || '';
    const platform = platformOf(href);
    if (!platform) return;
    const { utm_content, utm_term } = fromHref(href);
    const path = (doc.defaultView ?? globalThis).location?.pathname || '';
    send('store_click', { platform, utm_content, utm_term, path });
  });
}
