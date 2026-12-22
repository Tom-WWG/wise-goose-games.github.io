import { describe, it, expect, afterEach, vi } from 'vitest';
import { buildTrackedUrl } from '../utm';

const STEAM = 'https://store.steampowered.com/app/123/Game/';

describe('buildTrackedUrl: Steam', () => {
  it('untagged visitor gets site defaults', () => {
    expect(buildTrackedUrl(STEAM, { placement: 'hero-cta', path: 'site-home' })).toBe(
      `${STEAM}?utm_source=wgg-website&utm_medium=web&utm_campaign=2611_evergreen&utm_content=hero-cta_button_a&utm_term=site-home_none`,
    );
  });

  it('passes our-format inbound through and sets the term', () => {
    const url = buildTrackedUrl(STEAM, {
      placement: 'pp-hero',
      path: 'lp-pp',
      experiment: 'x01-b',
      inbound: { utm_source: 'instagram', utm_medium: 'story', utm_campaign: '2612_winter-sale', utm_content: 'c07_vert_a' },
    });
    expect(url).toBe(
      `${STEAM}?utm_source=instagram&utm_medium=story&utm_campaign=2612_winter-sale&utm_content=c07_vert_a&utm_term=lp-pp_x01-b`,
    );
  });

  it('foreign or partial inbound falls back to defaults', () => {
    const url = buildTrackedUrl(STEAM, { placement: 'hero-cta', path: 'site-home', inbound: { utm_source: 'steamdb' } });
    expect(url).toContain('utm_source=wgg-website');
    expect(url).toContain('utm_term=site-home_none');
  });

  it('carries the inbound experiment whatever the link path', () => {
    const url = buildTrackedUrl(STEAM, { placement: 'detail-top-cta', path: 'site-game', inbound: { utm_term: 'lp-pp_x01-b' } });
    expect(url).toContain('utm_term=site-game_x01-b');
  });

  it('existing query params on the base URL are kept', () => {
    const url = buildTrackedUrl(`${STEAM}?snr=1_5`, { placement: 'hero-cta', path: 'site-home' });
    expect(url.startsWith(`${STEAM}?snr=1_5&utm_source=wgg-website`)).toBe(true);
  });
});

describe('buildTrackedUrl: Apple and Google', () => {
  it('Apple uses ct and mt=8', () => {
    expect(buildTrackedUrl('https://apps.apple.com/app/id1', { placement: 'hero_cta', path: 'site-home' })).toBe(
      'https://apps.apple.com/app/id1?ct=wgg_website_hero_cta&mt=8',
    );
  });

  it('Apple includes campaign when given', () => {
    expect(buildTrackedUrl('https://apps.apple.com/app/id1', { placement: 'hero_cta', path: 'site-home', campaign: 'spring' })).toContain(
      'ct=wgg_website_spring_hero_cta',
    );
  });

  it('Google Play puts UTMs in an encoded referrer', () => {
    const url = buildTrackedUrl('https://play.google.com/store/apps/details?id=x', { placement: 'hero_cta', path: 'site-home' });
    expect(url).toBe(
      `https://play.google.com/store/apps/details?id=x&referrer=${encodeURIComponent('utm_source=wgg_website&utm_medium=web&utm_content=hero_cta')}`,
    );
  });

  it('unknown platform is returned as-is', () => {
    expect(buildTrackedUrl('https://example.com/', { placement: 'x', path: 'site-home' })).toBe('https://example.com/');
  });
});
