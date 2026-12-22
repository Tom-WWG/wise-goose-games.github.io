// src/utils/utm.ts
// UTM link builder for Steam store page tracking: five UTM query params in
// the site format (see utmFormat.ts).

import { steamParams } from './utmFormat';
import type { InboundUtms } from './utmSession';

export type StoreUrlOptions = {
  /** The button placement (e.g. 'hero-cta', 'game-card') */
  placement: string;
  /** The page path tag (e.g. 'site-home', 'site-game') */
  path: string;
  /** Inbound UTMs from sessionStorage, if any (passed through) */
  inbound?: InboundUtms | null;
  /** Experiment tag for the term, e.g. 'x01-a'. Default: the inbound term's experiment part, if any. */
  experiment?: string;
};

/**
 * Append the tracking parameters to a Steam store URL. Any other URL is returned as-is.
 */
export function buildTrackedUrl(baseUrl: string, opts: StoreUrlOptions): string {
  if (!baseUrl.includes('store.steampowered.com')) return baseUrl;

  const sep = baseUrl.includes('?') ? '&' : '?';
  const params = steamParams(opts.inbound ?? null, opts.placement, opts.path, opts.experiment);
  const query = Object.entries(params).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
  return `${baseUrl}${sep}${query}`;
}
