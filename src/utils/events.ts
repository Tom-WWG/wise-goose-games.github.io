// src/utils/events.ts
// GA4 event parameter builders for the /pp landing page. Never include an
// email address or any other personal data here.

import { ga4CampaignFields } from './utmCapture';
import type { InboundUtms } from './utmSession';

export function lpViewParams(inbound: InboundUtms | null, term: string | null): Record<string, string> {
  return { ...ga4CampaignFields(inbound ?? {}), ...(term ? { term } : {}) };
}

export function emailSignupParams(inbound: InboundUtms | null, placement = 'pp-email'): Record<string, string> {
  return { ...ga4CampaignFields(inbound ?? {}), placement };
}

export function trailerPlayParams(page: string): Record<string, string> {
  return { page };
}

type Player = HTMLElement & { muted?: boolean };

/**
 * trailer_play measures interest: it is sent on the player's first volumechange
 * that leaves it unmuted, at most once per player element (one element per page
 * view; a View Transitions navigation renders a new one). The muted autoplay's
 * play, a replay, or a later mute and unmute send nothing.
 */
export function trackTrailerUnmute(
  player: Player,
  page: string,
  send: (name: string, params: object) => void = sendGa4,
): void {
  if (player.dataset.unmuteTracked) return;
  player.dataset.unmuteTracked = '1';
  const onVolumeChange = () => {
    if (player.muted) return;
    player.removeEventListener('volumechange', onVolumeChange);
    send('trailer_play', trailerPlayParams(page));
  };
  player.addEventListener('volumechange', onVolumeChange);
}

/** Sends a GA4 event; a no-op when gtag is not loaded. */
export function sendGa4(name: string, params: object): void {
  if (typeof window === 'undefined') return;
  const g = (window as unknown as { gtag?: (...a: unknown[]) => void }).gtag;
  if (typeof g === 'function') g('event', name, params);
}
