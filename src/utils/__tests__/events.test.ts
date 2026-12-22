import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { lpViewParams, emailSignupParams, trailerPlayParams, trackTrailerUnmute } from '../events';

const inbound = {
  utm_source: 'instagram', utm_medium: 'social', utm_campaign: '2611_ink-launch',
  utm_content: 'reel_video_a', utm_term: 'lp-pp_x01-b',
};

describe('events params', () => {
  it('email_signup params carry the inbound campaign', () => {
    const p = emailSignupParams(inbound) as Record<string, string>;
    expect(p.campaign_name).toBe('2611_ink-launch');
    expect(p.campaign_source).toBe('instagram');
    expect(p.placement).toBe('pp-email');
  });

  it('email_signup params never include an email address', () => {
    expect(JSON.stringify(emailSignupParams(inbound))).not.toContain('@');
    expect(emailSignupParams(null)).toEqual({ placement: 'pp-email' });
  });

  it('lp_view params carry campaign fields and the term', () => {
    expect(lpViewParams(inbound, 'lp-pp_x01-b')).toMatchObject({
      campaign_name: '2611_ink-launch', term: 'lp-pp_x01-b',
    });
    expect(lpViewParams(null, null)).toEqual({});
  });

  it('trailer_play params carry the page', () => {
    expect(trailerPlayParams('pp')).toEqual({ page: 'pp' });
  });
});

describe('trailer_play on the first unmute', () => {
  function player(muted = true) {
    const el = document.createElement('div') as unknown as HTMLElement & { muted: boolean };
    el.muted = muted;
    return el;
  }
  const fire = (el: HTMLElement, type: string) => el.dispatchEvent(new Event(type));

  it('sends nothing for the muted autoplay or a muted volume change', () => {
    const el = player();
    const send = vi.fn();
    trackTrailerUnmute(el, 'pp', send);
    fire(el, 'play');
    fire(el, 'volumechange');
    expect(send).not.toHaveBeenCalled();
  });

  it('sends trailer_play once on the first unmute, never again on re-mute, replay or re-binding', () => {
    const el = player();
    const send = vi.fn();
    trackTrailerUnmute(el, 'pp', send);
    el.muted = false;
    fire(el, 'volumechange');
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith('trailer_play', { page: 'pp' });
    el.muted = true;
    fire(el, 'volumechange');
    fire(el, 'ended');
    fire(el, 'play');
    el.muted = false;
    fire(el, 'volumechange');
    trackTrailerUnmute(el, 'pp', send);
    fire(el, 'volumechange');
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('a new page view (a new player element after navigation) can send again', () => {
    const send = vi.fn();
    const first = player();
    trackTrailerUnmute(first, 'pp', send);
    first.muted = false;
    fire(first, 'volumechange');
    const next = player();
    trackTrailerUnmute(next, 'games/pathways-poltergeists', send);
    next.muted = false;
    fire(next, 'volumechange');
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[1][1]).toEqual({ page: 'games/pathways-poltergeists' });
  });

  it('MuxTrailer uses the unmute tracker, not a play listener', () => {
    const src = readFileSync('src/components/MuxTrailer.astro', 'utf8');
    expect(src).toContain('trackTrailerUnmute(');
    expect(src).not.toMatch(/addEventListener\(\s*'play'/);
  });
});
