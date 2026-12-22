// src/scripts/tracking.ts
// Bundled by Astro. Enhance Steam links once at setup (module scripts run after
// parse, so a tap before window load already carries the inbound experiment) and
// again on every astro:page-load (including View Transitions swaps); one
// document-level click listener sends store_click.

import { enhanceStoreLinks, trackStoreClicks } from '../utils/utmCapture';
import { getStoredUtms } from '../utils/utmSession';
import { trackAd, type AdEvent } from '../utils/adTags';

type Deps = {
  send: (name: string, params: object) => void;
  getPath: () => string;
  /** Ad event alongside store_click (buffered or dropped by adTags without ads consent). */
  trackAd?: (event: AdEvent, params?: Record<string, unknown>) => void;
};

const wired = new WeakSet<Document>();

export function setupTracking(doc: Document, deps: Deps): void {
  if (wired.has(doc)) return;
  wired.add(doc);
  trackStoreClicks(doc, (name, params) => {
    deps.send(name, params);
    if (name === 'store_click') deps.trackAd?.('StoreClick', { platform: (params as { platform?: string }).platform });
  });
  const enhance = () => enhanceStoreLinks(doc, getStoredUtms(), deps.getPath());
  enhance();
  doc.addEventListener('astro:page-load', enhance);
}

if (typeof document !== 'undefined' && typeof window !== 'undefined') {
  setupTracking(document, {
    send: (name, params) => {
      const g = (window as unknown as { gtag?: (...a: unknown[]) => void }).gtag;
      if (typeof g === 'function') g('event', name, params);
    },
    getPath: () => window.location.pathname,
    trackAd,
  });
}
