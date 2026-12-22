// src/utils/experiment.ts
// Experiment x01: /go/pp splits visitors 50/50 between the Steam store (arm a)
// and the /pp landing page (arm b). The arm is kept in sessionStorage.

import { steamParams } from './utmFormat';
import { captureFromLocation, ga4CampaignFields } from './utmCapture';
import { getStoredUtms, type InboundUtms } from './utmSession';

export type Arm = 'a' | 'b';

export const ARM_KEY = 'wgg_x01';
export const STEAM_URL = 'https://store.steampowered.com/app/4085150/';
/** Redirect delay when gtag is not a function (blocked or never defined). */
export const REDIRECT_TIMEOUT_MS = 300;
/** How often /go/pp checks whether gtag.js has loaded. */
export const GTAG_POLL_MS = 50;
/** Latest redirect, counted from page start, when gtag exists but gtag.js is slow or never loads. */
export const REDIRECT_CAP_MS = 1500;

const KEEP = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'] as const;

export function assignArm(storage: Pick<Storage, 'getItem' | 'setItem'> | null, rand: () => number): Arm {
  try {
    const stored = storage?.getItem(ARM_KEY);
    if (stored === 'a' || stored === 'b') return stored;
  } catch {
    // unreadable storage: draw without storing
  }
  const arm: Arm = rand() < 0.5 ? 'a' : 'b';
  try {
    storage?.setItem(ARM_KEY, arm);
  } catch {
    // unwritable storage: the arm just is not remembered
  }
  return arm;
}

export function goTarget(arm: Arm, inbound: InboundUtms | null): string {
  if (arm === 'a') {
    const qs = new URLSearchParams(steamParams(inbound, 'go', 'go-direct', 'x01-a'));
    return `${STEAM_URL}?${qs.toString()}`;
  }
  const qs = new URLSearchParams();
  for (const key of KEEP) {
    const val = inbound?.[key];
    if (val) qs.set(key, val);
  }
  qs.set('utm_term', 'lp-pp_x01-b');
  return `/pp/?${qs.toString()}`;
}

/** The layout's inline script strips UTMs from the URL, so the stored ones win. */
export function resolveInbound(href: string): InboundUtms | null {
  return getStoredUtms() ?? captureFromLocation(href).utms;
}

type GtagFn = (command: string, name: string, params: Record<string, unknown>) => void;

export interface RedirectDeps {
  storage: Pick<Storage, 'getItem' | 'setItem'> | null;
  rand: () => number;
  gtag: GtagFn | undefined;
  replace: (url: string) => void;
  href: string;
  /** True once gtag.js has loaded (default: window.google_tag_manager exists). */
  isGtagLoaded?: () => boolean;
  /** Milliseconds since page start when this runs (the page passes performance.now()). */
  startedAt?: number;
}

function gtagJsLoaded(): boolean {
  return typeof (globalThis as { google_tag_manager?: unknown }).google_tag_manager !== 'undefined';
}

/**
 * Assign an arm, report it, then redirect exactly once.
 * - gtag is a function: wait for gtag.js (checked every 50 ms), send go_assign with an
 *   event_callback, and redirect on the callback or at 1,500 ms from page start,
 *   whichever comes first. Before gtag.js loads, a queued hit's callback cannot fire.
 * - gtag is not a function: redirect after 300 ms.
 */
export function runRedirect({
  storage,
  rand,
  gtag,
  replace,
  href,
  isGtagLoaded = gtagJsLoaded,
  startedAt = 0,
}: RedirectDeps): void {
  const inbound = resolveInbound(href);
  const arm = assignArm(storage, rand);
  const target = goTarget(arm, inbound);

  let done = false;
  let poll: ReturnType<typeof setInterval> | undefined;
  let cap: ReturnType<typeof setTimeout> | undefined;
  const go = () => {
    if (done) return;
    done = true;
    if (poll !== undefined) clearInterval(poll);
    if (cap !== undefined) clearTimeout(cap);
    replace(target);
  };

  if (typeof gtag !== 'function') {
    setTimeout(go, REDIRECT_TIMEOUT_MS);
    return;
  }

  cap = setTimeout(go, Math.max(0, REDIRECT_CAP_MS - startedAt));

  let sent = false;
  const send = () => {
    if (sent || done) return;
    sent = true;
    try {
      gtag('event', 'go_assign', {
        arm,
        ...ga4CampaignFields(inbound ?? {}),
        transport_type: 'beacon',
        event_callback: go,
      });
    } catch {
      // the cap still redirects
    }
  };

  const loaded = () => {
    try {
      return isGtagLoaded();
    } catch {
      return false;
    }
  };

  if (loaded()) {
    send();
    return;
  }
  poll = setInterval(() => {
    if (done) return;
    if (loaded()) {
      clearInterval(poll);
      poll = undefined;
      send();
    }
  }, GTAG_POLL_MS);
}
