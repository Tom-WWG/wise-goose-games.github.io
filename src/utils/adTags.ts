// src/utils/adTags.ts
// Meta Pixel and Pinterest Tag, injected from bundled code (no inline vendor
// snippets). Loaders are idempotent and no-ops on an empty id, so they are safe
// to call on every consent event and across View Transitions navigations.
// The stubs mirror the vendors' standard base code.

type Fn = (...args: unknown[]) => void;
type FbqStub = Fn & {
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[];
  push: unknown;
  loaded: boolean;
  version: string;
};
type PintrkStub = Fn & { queue: unknown[]; version: string };
type AdWindow = Window & { fbq?: FbqStub | Fn; _fbq?: unknown; pintrk?: PintrkStub | Fn };

export type AdEvent = 'PageView' | 'ViewContent' | 'Lead' | 'StoreClick';

/** trackAd calls kept while no tag has loaded on this page (flushed if ads consent arrives). */
export const MAX_PENDING_AD_EVENTS = 20;

let metaLoaded = false;
let pinterestLoaded = false;
/** False after ads consent is withdrawn, until it is given again. */
let forwarding = true;
/** fbq('consent', 'revoke') was sent and not yet followed by a grant. */
let metaRevoked = false;
let pending: Array<[AdEvent, Record<string, unknown>]> = [];

export function resetAdTagsForTests(): void {
  metaLoaded = false;
  pinterestLoaded = false;
  forwarding = true;
  metaRevoked = false;
  pending = [];
}

function inject(src: string): void {
  const s = document.createElement('script');
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
}

const PINTEREST_EVENTS: Record<AdEvent, string> = {
  PageView: 'pagevisit',
  ViewContent: 'pagevisit',
  Lead: 'lead',
  StoreClick: 'custom',
};

function sendMeta(w: AdWindow, event: AdEvent, params: Record<string, unknown>): void {
  if (typeof w.fbq !== 'function') return;
  if (event === 'StoreClick') w.fbq('trackCustom', event, params);
  else w.fbq('track', event, params);
}

function sendPinterest(w: AdWindow, event: AdEvent, params: Record<string, unknown>): void {
  if (typeof w.pintrk !== 'function') return;
  w.pintrk('track', PINTEREST_EVENTS[event], params);
}

export function loadMetaPixel(id: string): void {
  if (!id || typeof window === 'undefined') return;
  const w = window as AdWindow;
  forwarding = true;
  if (metaLoaded) {
    if (metaRevoked && typeof w.fbq === 'function') w.fbq('consent', 'grant');
    metaRevoked = false;
    return;
  }
  metaLoaded = true;
  if (!w.fbq) {
    // Meta's base code: n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments)
    const n = function (this: unknown) {
      const args = arguments;
      if (n.callMethod) n.callMethod.apply(n, args as unknown as unknown[]);
      else n.queue.push(args);
    } as unknown as FbqStub;
    w.fbq = n;
    if (!w._fbq) w._fbq = n;
    n.push = n;
    n.loaded = true;
    n.version = '2.0';
    n.queue = [];
  }
  inject('https://connect.facebook.net/en_US/fbevents.js');
  // Before init: stops automatic configuration (and its form-field scraping).
  w.fbq!('set', 'autoConfig', false, id);
  w.fbq!('init', id);
  w.fbq!('track', 'PageView');
  for (const [event, params] of pending) sendMeta(w, event, params);
}

export function loadPinterestTag(id: string): void {
  if (!id || typeof window === 'undefined') return;
  forwarding = true;
  if (pinterestLoaded) return;
  pinterestLoaded = true;
  const w = window as AdWindow;
  if (!w.pintrk) {
    // Pinterest's base code: window.pintrk.queue.push(Array.prototype.slice.call(arguments))
    w.pintrk = function () {
      ((window as AdWindow).pintrk as PintrkStub).queue.push(Array.prototype.slice.call(arguments));
    } as unknown as PintrkStub;
    const n = w.pintrk as PintrkStub;
    n.queue = [];
    n.version = '3.0';
  }
  inject('https://s.pinimg.com/ct/core.js');
  w.pintrk!('load', id);
  w.pintrk!('page');
  for (const [event, params] of pending) sendPinterest(w, event, params);
}

/**
 * Forwards to whichever tags are loaded. Before any tag has loaded on this page,
 * calls are kept (up to MAX_PENDING_AD_EVENTS) and flushed to each tag as it
 * loads, which only happens if ads consent arrives during this page view.
 */
export function trackAd(event: AdEvent, params: Record<string, unknown> = {}): void {
  if (typeof window === 'undefined') return;
  const w = window as AdWindow;
  if (!metaLoaded && !pinterestLoaded) {
    if (pending.length < MAX_PENDING_AD_EVENTS) pending.push([event, params]);
    return;
  }
  if (!forwarding) return;
  if (metaLoaded) sendMeta(w, event, params);
  if (pinterestLoaded) sendPinterest(w, event, params);
}

/**
 * Ads consent withdrawn (or not given): revoke Meta consent if it loaded, and stop
 * forwarding to both tags. Calls buffered before any tag loaded stay buffered; only
 * a loader (ads consent during this page view) ever flushes them.
 */
export function revokeAdConsent(): void {
  forwarding = false;
  if (typeof window === 'undefined') return;
  const w = window as AdWindow;
  if (metaLoaded && !metaRevoked && typeof w.fbq === 'function') {
    w.fbq('consent', 'revoke');
    metaRevoked = true;
  }
}

/**
 * A View Transitions navigation (astro:after-swap) starts a new page view: drop
 * the previous page's buffered calls, and send Meta PageView and Pinterest
 * pagevisit to the tags already loaded.
 */
export function adPageSwap(): void {
  pending = [];
  if (typeof window === 'undefined' || !forwarding) return;
  const w = window as AdWindow;
  if (metaLoaded && typeof w.fbq === 'function') w.fbq('track', 'PageView');
  if (pinterestLoaded && typeof w.pintrk === 'function') w.pintrk('track', 'pagevisit');
}
