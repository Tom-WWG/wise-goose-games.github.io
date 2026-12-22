import { describe, it, expect } from 'vitest';
import { steamParams, formatContent, formatTerm, isOurFormat, SITE_DEFAULTS } from '../utmFormat';

const qs = (p: Record<string, string>) => new URLSearchParams(p).toString();

describe('steamParams', () => {
  it('passes our-format inbound through and sets the term', () => {
    const p = steamParams(
      { utm_source: 'instagram', utm_medium: 'story', utm_campaign: '2612_winter-sale', utm_content: 'c07_vert_a' },
      'pp-hero',
      'lp-pp',
      'x01-b',
    );
    expect(qs(p)).toBe(
      'utm_source=instagram&utm_medium=story&utm_campaign=2612_winter-sale&utm_content=c07_vert_a&utm_term=lp-pp_x01-b',
    );
  });

  it('untagged visitor gets site defaults', () => {
    expect(qs(steamParams(null, 'hero-cta', 'site-home'))).toBe(
      'utm_source=wgg-website&utm_medium=web&utm_campaign=2611_evergreen&utm_content=hero-cta_button_a&utm_term=site-home_none',
    );
  });

  it('foreign or partial inbound falls back to defaults', () => {
    expect(qs(steamParams({ utm_source: 'steamdb' }, 'hero-cta', 'site-home'))).toBe(
      'utm_source=wgg-website&utm_medium=web&utm_campaign=2611_evergreen&utm_content=hero-cta_button_a&utm_term=site-home_none',
    );
  });
});

describe('steamParams carries the inbound experiment', () => {
  const tagged = { utm_source: 'instagram', utm_medium: 'social', utm_campaign: '2611_ink-launch', utm_content: 'reel_video_a' };

  it('carries an x01-b inbound term onto any path', () => {
    expect(steamParams({ ...tagged, utm_term: 'lp-pp_x01-b' }, 'detail-top-cta', 'site-game').utm_term).toBe('site-game_x01-b');
    expect(steamParams({ ...tagged, utm_term: 'lp-pp_x01-b' }, 'hero-cta', 'site-home').utm_term).toBe('site-home_x01-b');
  });

  it('carries it even when the other inbound fields fall back to site defaults', () => {
    const p = steamParams({ utm_term: 'lp-pp_x01-b' }, 'hero-cta', 'site-home');
    expect(p.utm_source).toBe('wgg-website');
    expect(p.utm_term).toBe('site-home_x01-b');
  });

  it('only carries experiment parts that match x<2 digits>-<a..e>', () => {
    for (const term of ['bio_none', 'lp-pp_x1-b', 'lp-pp_x01-f', 'lp-pp_X01-B', 'x01-b', 'a_b_x01-b', 'lp-pp_x01-bb']) {
      expect(steamParams({ ...tagged, utm_term: term }, 'hero-cta', 'site-home').utm_term).toBe('site-home_none');
    }
    expect(steamParams({ ...tagged, utm_term: 'go-direct_x12-e' }, 'hero-cta', 'site-home').utm_term).toBe('site-home_x12-e');
  });

  it('an explicit experiment wins over the inbound one', () => {
    expect(steamParams({ ...tagged, utm_term: 'lp-pp_x01-b' }, 'go', 'go-direct', 'x01-a').utm_term).toBe('go-direct_x01-a');
  });
});

describe('format helpers', () => {
  it('formats content and term', () => {
    expect(formatContent('hero-cta', 'button')).toBe('hero-cta_button_a');
    expect(formatContent('hero-cta', 'button', 'b')).toBe('hero-cta_button_b');
    expect(formatTerm('site-home')).toBe('site-home_none');
  });
  it('site defaults are themselves in our format', () => {
    expect(SITE_DEFAULTS).toEqual({ source: 'wgg-website', medium: 'web', campaign: '2611_evergreen' });
    expect(isOurFormat('medium', SITE_DEFAULTS.medium)).toBe(true);
    expect(isOurFormat('campaign', SITE_DEFAULTS.campaign)).toBe(true);
  });
  it('isOurFormat checks part counts and characters', () => {
    expect(isOurFormat('source', 'instagram')).toBe(true);
    expect(isOurFormat('source', 'a_b')).toBe(false);
    expect(isOurFormat('campaign', '2612_winter-sale')).toBe(true);
    expect(isOurFormat('campaign', 'winter')).toBe(false);
    expect(isOurFormat('content', 'c07_vert_a')).toBe(true);
    expect(isOurFormat('content', 'c07_vert')).toBe(false);
    expect(isOurFormat('term', 'lp-pp_x01-b')).toBe(true);
    expect(isOurFormat('content', 'C07_vert_a')).toBe(false);
    expect(isOurFormat('medium', '')).toBe(false);
  });
});
