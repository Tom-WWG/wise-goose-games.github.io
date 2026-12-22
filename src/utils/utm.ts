// src/utils/utm.ts
// Platform-aware UTM link builder for store page tracking.
//
// Steam: five UTM query params in the site format (see utmFormat.ts)
// Apple App Store: ct (campaign token) + mt=8 (iOS app media type)
// Google Play: UTM params URL-encoded inside a `referrer` query param

import { steamParams } from './utmFormat';
import type { InboundUtms } from './utmSession';

const UTM_SOURCE = 'wgg_website';

export type StoreUrlOptions = {
  /** The button placement (e.g. 'hero-cta', 'game-card') */
  placement: string;
  /** The page path tag (e.g. 'site-home', 'site-game') */
  path: string;
  /** Inbound UTMs from sessionStorage, if any (Steam passthrough) */
  inbound?: InboundUtms | null;
  /** Experiment tag for the term, e.g. 'x01-a' (Steam). Default: the inbound term's experiment part, if any. */
  experiment?: string;
  /** Inbound campaign name (Apple and Google Play only) */
  campaign?: string;
};

/**
 * Detect platform from URL and append the correct tracking parameters.
 */
export function buildTrackedUrl(baseUrl: string, opts: StoreUrlOptions): string {
  const { placement: content, campaign } = opts;
  const enc = encodeURIComponent;

  // Steam
  if (baseUrl.includes('store.steampowered.com')) {
    const sep = baseUrl.includes('?') ? '&' : '?';
    const params = steamParams(opts.inbound ?? null, opts.placement, opts.path, opts.experiment);
    const query = Object.entries(params).map(([k, v]) => `${k}=${enc(v)}`).join('&');
    return `${baseUrl}${sep}${query}`;
  }

  // Apple App Store: ct (campaign token, max 40 chars) + mt=8
  if (baseUrl.includes('apps.apple.com')) {
    const ctRaw = campaign
      ? `${UTM_SOURCE}_${campaign}_${content}`
      : `${UTM_SOURCE}_${content}`;
    const ct = ctRaw.slice(0, 40);
    const sep = baseUrl.includes('?') ? '&' : '?';
    return `${baseUrl}${sep}ct=${enc(ct)}&mt=8`;
  }

  // Google Play: UTMs inside URL-encoded `referrer` param
  if (baseUrl.includes('play.google.com')) {
    const parts = [
      `utm_source=${enc(UTM_SOURCE)}`,
      `utm_medium=web`,
      ...(campaign ? [`utm_campaign=${enc(campaign)}`] : []),
      `utm_content=${enc(content)}`,
    ];
    const referrer = parts.join('&');
    const encoded = encodeURIComponent(referrer);
    const sep = baseUrl.includes('?') ? '&' : '?';
    return `${baseUrl}${sep}referrer=${encoded}`;
  }

  // Unknown platform: return as-is
  return baseUrl;
}
