// src/utils/consent.ts
// GA4 consent mode defaults and the consent-change handler.
// Google applies `region` itself, so the site does no geolocation. The banner
// still shows to every first-time visitor; ad tags never load before ads consent.

export const CONSENT_REGIONS: string[] = [
  // EU member states
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE',
  // EEA non-EU
  'IS', 'LI', 'NO',
  // UK and Switzerland
  'GB', 'CH',
];

const CONSENT_KEYS = ['ad_storage', 'ad_user_data', 'ad_personalization', 'analytics_storage'] as const;

function allKeys(value: 'granted' | 'denied'): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of CONSENT_KEYS) out[k] = value;
  return out;
}

/**
 * Two `gtag('consent', 'default', ...)` payloads: denied in the regions, granted elsewhere.
 * Only the denied default waits for the banner's update; the granted one has nothing
 * pending, and waiting there would hold every first-time visitor's hits for 500 ms.
 */
export function consentDefaults(): Array<Record<string, unknown>> {
  return [
    { ...allKeys('denied'), region: CONSENT_REGIONS, wait_for_update: 500 },
    { ...allKeys('granted') },
  ];
}

export type ConsentCategories = { analytics: boolean; ads: boolean };
export type ConsentDeps = {
  gtag?: (...args: unknown[]) => void;
  loadMeta: () => void;
  loadPinterest: () => void;
  /** Ads consent withdrawn (or not given): revoke and stop forwarding to loaded tags. */
  revokeAds?: () => void;
};

export function onConsentChange(categories: ConsentCategories, deps: ConsentDeps): void {
  const state = (on: boolean) => (on ? 'granted' : 'denied');
  if (typeof deps.gtag === 'function') {
    deps.gtag('consent', 'update', {
      analytics_storage: state(categories.analytics),
      ad_storage: state(categories.ads),
      ad_user_data: state(categories.ads),
      ad_personalization: state(categories.ads),
    });
  }
  if (categories.ads) {
    deps.loadMeta();
    deps.loadPinterest();
  } else {
    deps.revokeAds?.();
  }
}
