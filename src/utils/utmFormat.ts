// src/utils/utmFormat.ts
// The site's UTM naming format. Each field is made of lowercase alphanumeric
// parts (hyphens inside a part) joined by underscores:
//   source (1 part), medium (1), campaign (2), content (3), term (2).
// Inbound values in this format pass through to Steam; anything else is replaced
// by the site defaults so analytics stays consistent.

import type { InboundUtms } from './utmSession';

export const PART_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** An experiment arm in a term's second part, e.g. `x01-b`. */
export const EXPERIMENT_RE = /^x\d{2}-[a-e]$/;

export const SITE_DEFAULTS = { source: 'wgg-website', medium: 'web', campaign: '2611_evergreen' };

type Field = 'source' | 'medium' | 'campaign' | 'content' | 'term';

const PART_COUNTS: Record<Field, number> = { source: 1, medium: 1, campaign: 2, content: 3, term: 2 };

export function isOurFormat(field: Field, value: string): boolean {
  const parts = value.split('_');
  return parts.length === PART_COUNTS[field] && parts.every((p) => PART_RE.test(p));
}

export function formatContent(asset: string, format: string, variant = 'a'): string {
  return `${asset}_${format}_${variant}`;
}

export function formatTerm(path: string, experiment = 'none'): string {
  return `${path}_${experiment}`;
}

/** The inbound term's experiment part (`lp-pp_x01-b` gives `x01-b`), or undefined. */
export function inboundExperiment(inbound: InboundUtms | null): string | undefined {
  const parts = (inbound?.utm_term ?? '').split('_');
  return parts.length === 2 && EXPERIMENT_RE.test(parts[1]) ? parts[1] : undefined;
}

/**
 * The five Steam UTM params. The term is `<path>_<experiment>`: an explicit
 * experiment wins; otherwise the inbound term's experiment part is carried onto
 * every link, whatever its path (an arm-b visitor stays x01-b all session).
 */
export function steamParams(
  inbound: InboundUtms | null,
  placement: string,
  path: string,
  experiment?: string,
): Record<string, string> {
  const term = formatTerm(path, experiment ?? inboundExperiment(inbound));
  const { utm_source, utm_medium, utm_campaign, utm_content } = inbound ?? {};
  if (
    utm_source && isOurFormat('source', utm_source) &&
    utm_medium && isOurFormat('medium', utm_medium) &&
    utm_campaign && isOurFormat('campaign', utm_campaign) &&
    utm_content && isOurFormat('content', utm_content)
  ) {
    return { utm_source, utm_medium, utm_campaign, utm_content, utm_term: term };
  }
  return {
    utm_source: SITE_DEFAULTS.source,
    utm_medium: SITE_DEFAULTS.medium,
    utm_campaign: SITE_DEFAULTS.campaign,
    utm_content: formatContent(placement, 'button'),
    utm_term: term,
  };
}
