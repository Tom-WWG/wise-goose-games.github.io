import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { buildTrackedUrl } from '../utm';
import { captureFromLocation, ga4CampaignFields, enhanceStoreLinks, trackStoreClicks } from '../utmCapture';
import { setupTracking } from '../../scripts/tracking';

describe('captureFromLocation', () => {
  it('strips only utm_* and keeps other params and the hash', () => {
    const { utms, cleanUrl } = captureFromLocation(
      'https://example.com/games/x?ref=a&utm_source=instagram&utm_medium=story&b=2#top',
    );
    expect(utms).toEqual({ utm_source: 'instagram', utm_medium: 'story' });
    expect(cleanUrl).toBe('/games/x?ref=a&b=2#top');
  });

  it('returns null utms and an unchanged path when no utm params exist', () => {
    const { utms, cleanUrl } = captureFromLocation('https://example.com/?a=1#h');
    expect(utms).toBeNull();
    expect(cleanUrl).toBe('/?a=1#h');
  });
});

describe('ga4CampaignFields', () => {
  it('maps all five', () => {
    expect(
      ga4CampaignFields({
        utm_source: 's', utm_medium: 'm', utm_campaign: 'c', utm_content: 'x', utm_term: 't',
      }),
    ).toEqual({
      campaign_source: 's', campaign_medium: 'm', campaign_name: 'c',
      campaign_content: 'x', campaign_term: 't',
    });
  });
});

function pageWith(html: string): Document {
  const doc = document.implementation.createHTMLDocument('t');
  doc.body.innerHTML = html;
  return doc;
}

describe('enhanceStoreLinks', () => {
  it('rewrites Steam links and skips others', () => {
    const doc = pageWith(`
      <a id="s" data-placement="hero-cta" href="https://store.steampowered.com/app/1?utm_source=old">Steam</a>
      <a id="d" href="https://store.steampowered.com/app/1">Default</a>
      <a id="o" href="https://example.com/x">Other</a>`);
    const n = enhanceStoreLinks(doc, null, '/games/foo');
    expect(n).toBe(2);
    const s = new URL((doc.getElementById('s') as HTMLAnchorElement).href);
    expect(s.searchParams.get('utm_source')).toBe('wgg-website');
    expect(s.searchParams.get('utm_content')).toBe('hero-cta_button_a');
    expect(s.searchParams.get('utm_term')).toBe('site-games_none');
    expect(s.searchParams.getAll('utm_source')).toHaveLength(1);
    const d = new URL((doc.getElementById('d') as HTMLAnchorElement).href);
    expect(d.searchParams.get('utm_content')).toBe('link_button_a');
    expect((doc.getElementById('o') as HTMLAnchorElement).href).toBe('https://example.com/x');
  });

  it('uses site-home for the root path and passes inbound values through', () => {
    const doc = pageWith(`<a id="s" href="https://store.steampowered.com/app/1">Steam</a>`);
    enhanceStoreLinks(doc, {
      utm_source: 'instagram', utm_medium: 'story', utm_campaign: '2612_winter-sale', utm_content: 'c07_vert_a',
    }, '/');
    const s = new URL((doc.getElementById('s') as HTMLAnchorElement).href);
    expect(s.searchParams.get('utm_source')).toBe('instagram');
    expect(s.searchParams.get('utm_term')).toBe('site-home_none');
  });

  it('keeps the placement already in utm_content when there is no data-placement', () => {
    const doc = pageWith(`<a id="s" href="https://store.steampowered.com/app/1?utm_source=wgg-website&utm_medium=web&utm_campaign=2611_evergreen&utm_content=hero-cta_button_a&utm_term=site-home_none">S</a>`);
    enhanceStoreLinks(doc, null, '/games/x');
    const s = new URL((doc.getElementById('s') as HTMLAnchorElement).href);
    expect(s.searchParams.get('utm_content')).toBe('hero-cta_button_a');
    expect(s.searchParams.get('utm_term')).toBe('site-games_none');
  });

  it('is idempotent', () => {
    const doc = pageWith(`<a href="https://store.steampowered.com/app/1">Steam</a>`);
    enhanceStoreLinks(doc, null, '/');
    expect(enhanceStoreLinks(doc, null, '/')).toBe(0);
  });
});

describe('trackStoreClicks', () => {
  it('sends store_click with platform, content, term and path', () => {
    const doc = pageWith(`<a id="s" href="https://store.steampowered.com/app/1?utm_content=a_button_a&utm_term=site-home_none"><span id="in">x</span></a>`);
    const send = vi.fn();
    trackStoreClicks(doc, send);
    doc.getElementById('in')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0]).toBe('store_click');
    expect(send.mock.calls[0][1]).toMatchObject({
      platform: 'steam', utm_content: 'a_button_a', utm_term: 'site-home_none',
    });
  });
});

describe('trackStoreClicks path', () => {
  afterEach(() => history.replaceState(null, '', '/'));

  it('store_click path is location.pathname, even on a link with data-path', () => {
    history.replaceState(null, '', '/pp/');
    const doc = pageWith(`<a id="s" data-path="lp-pp" href="https://store.steampowered.com/app/1?utm_content=pp-hero_button_a&utm_term=lp-pp_x01-b">S</a>`);
    const send = vi.fn();
    trackStoreClicks(doc, send);
    doc.getElementById('s')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(send.mock.calls[0][1]).toMatchObject({ path: '/pp/', utm_term: 'lp-pp_x01-b' });
  });
});

describe('setupTracking', () => {
  beforeEach(() => { vi.restoreAllMocks(); });
  afterEach(() => sessionStorage.clear());

  it('enhances links once at setup, before any astro:page-load', () => {
    sessionStorage.setItem('wgg_utm', JSON.stringify({ utm_term: 'lp-pp_x01-b' }));
    const doc = pageWith(`<a id="a" data-path="lp-pp" data-placement="pp-hero" href="https://store.steampowered.com/app/1?utm_term=lp-pp_none">A</a>`);
    setupTracking(doc, { send: () => {}, getPath: () => '/pp/' });
    expect(new URL((doc.getElementById('a') as HTMLAnchorElement).href).searchParams.get('utm_term')).toBe('lp-pp_x01-b');
  });

  it('enhancement runs again on astro:page-load', () => {
    const doc = pageWith(`<a id="a" href="https://store.steampowered.com/app/1">A</a>`);
    setupTracking(doc, { send: () => {}, getPath: () => '/' });
    doc.dispatchEvent(new Event('astro:page-load'));
    expect(new URL((doc.getElementById('a') as HTMLAnchorElement).href).searchParams.get('utm_term')).toBe('site-home_none');
    doc.body.insertAdjacentHTML('beforeend', `<a id="b" href="https://store.steampowered.com/app/2">B</a>`);
    doc.dispatchEvent(new Event('astro:page-load'));
    expect(new URL((doc.getElementById('b') as HTMLAnchorElement).href).searchParams.get('utm_source')).toBe('wgg-website');
  });

  it('sends trackAd StoreClick alongside store_click', () => {
    const doc = pageWith(`<a id="a" href="https://store.steampowered.com/app/1">A</a><a id="o" href="https://example.com/">O</a>`);
    const send = vi.fn();
    const trackAd = vi.fn();
    setupTracking(doc, { send, getPath: () => '/', trackAd });
    doc.getElementById('o')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(trackAd).not.toHaveBeenCalled();
    doc.getElementById('a')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(send).toHaveBeenCalledWith('store_click', expect.objectContaining({ platform: 'steam' }));
    expect(trackAd).toHaveBeenCalledTimes(1);
    expect(trackAd).toHaveBeenCalledWith('StoreClick', { platform: 'steam' });
  });

  it('attaches one click listener across repeated page loads', () => {
    const doc = pageWith(`<a id="a" href="https://store.steampowered.com/app/1">A</a>`);
    const send = vi.fn();
    setupTracking(doc, { send, getPath: () => '/' });
    for (let i = 0; i < 3; i++) doc.dispatchEvent(new Event('astro:page-load'));
    doc.getElementById('a')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(send).toHaveBeenCalledTimes(1);
  });
});

describe('enhanceStoreLinks data-path override', () => {
  const inboundB = {
    utm_source: 'instagram', utm_medium: 'social', utm_campaign: '2611_ink-launch',
    utm_content: 'reel_video_a', utm_term: 'lp-pp_x01-b',
  };

  it('uses data-path and the inbound experiment when the term path matches', () => {
    const doc = pageWith(`<a id="a" data-path="lp-pp" data-placement="pp-hero" href="https://store.steampowered.com/app/1">A</a>`);
    enhanceStoreLinks(doc, inboundB, '/pp');
    expect(new URL((doc.getElementById('a') as HTMLAnchorElement).href).searchParams.get('utm_term')).toBe('lp-pp_x01-b');
  });

  it('carries the inbound experiment even when the inbound term is for another path', () => {
    const doc = pageWith(`<a id="a" data-path="lp-pp" data-placement="pp-hero" href="https://store.steampowered.com/app/1">A</a>`);
    enhanceStoreLinks(doc, { ...inboundB, utm_term: 'go-direct_x01-a' }, '/pp');
    expect(new URL((doc.getElementById('a') as HTMLAnchorElement).href).searchParams.get('utm_term')).toBe('lp-pp_x01-a');
  });

  it('uses data-path with _none when there is no inbound experiment', () => {
    const doc = pageWith(`<a id="a" data-path="lp-pp" data-placement="pp-hero" href="https://store.steampowered.com/app/1">A</a>`);
    enhanceStoreLinks(doc, { ...inboundB, utm_term: 'bio_none' }, '/pp');
    expect(new URL((doc.getElementById('a') as HTMLAnchorElement).href).searchParams.get('utm_term')).toBe('lp-pp_none');
    const doc2 = pageWith(`<a id="a" data-path="lp-pp" href="https://store.steampowered.com/app/1">A</a>`);
    enhanceStoreLinks(doc2, null, '/pp');
    expect(new URL((doc2.getElementById('a') as HTMLAnchorElement).href).searchParams.get('utm_term')).toBe('lp-pp_none');
  });
});

describe('game page Steam links (I3, I4)', () => {
  const inboundB = { utm_term: 'lp-pp_x01-b' };

  it('the game page anchor keeps site-game (its data-path), not the page-derived site-games', () => {
    const doc = pageWith(`<a id="a" data-path="site-game" data-placement="detail-top-cta" href="https://store.steampowered.com/app/1?utm_term=site-game_none">A</a>`);
    enhanceStoreLinks(doc, null, '/games/pathways-poltergeists/');
    expect(new URL((doc.getElementById('a') as HTMLAnchorElement).href).searchParams.get('utm_term')).toBe('site-game_none');
  });

  it("an arm-b visitor's game page Steam click keeps x01-b", () => {
    const doc = pageWith(`<a id="a" data-path="site-game" data-placement="detail-top-cta" href="https://store.steampowered.com/app/1">A</a>`);
    enhanceStoreLinks(doc, inboundB, '/games/pathways-poltergeists/');
    expect(new URL((doc.getElementById('a') as HTMLAnchorElement).href).searchParams.get('utm_term')).toBe('site-game_x01-b');
  });

  it('the enhancer and buildTrackedUrl (StoreBadges) produce the same href', () => {
    const base = 'https://store.steampowered.com/app/1/';
    const inbound = { utm_source: 'instagram', utm_medium: 'social', utm_campaign: '2611_ink-launch', utm_content: 'reel_video_a', utm_term: 'lp-pp_x01-b' };
    const fromComponent = buildTrackedUrl(base, { placement: 'detail-top-cta', path: 'site-game', inbound });
    const doc = pageWith(`<a id="a" data-path="site-game" data-placement="detail-top-cta" href="${buildTrackedUrl(base, { placement: 'detail-top-cta', path: 'site-game' })}">A</a>`);
    enhanceStoreLinks(doc, inbound, '/games/pathways-poltergeists/');
    expect((doc.getElementById('a') as HTMLAnchorElement).href).toBe(fromComponent);
  });
});
