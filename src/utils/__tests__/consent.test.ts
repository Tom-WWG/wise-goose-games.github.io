import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { CONSENT_REGIONS, consentDefaults, onConsentChange } from '../consent';
import { readFileSync } from 'node:fs';
import { loadMetaPixel, loadPinterestTag, trackAd, resetAdTagsForTests, revokeAdConsent, adPageSwap, MAX_PENDING_AD_EVENTS } from '../adTags';

describe('consentDefaults', () => {
  it('defaults deny in consent regions and grant elsewhere', () => {
    const [denied, granted] = consentDefaults();
    const keys = ['ad_storage', 'ad_user_data', 'ad_personalization', 'analytics_storage'];
    for (const k of keys) {
      expect(denied[k]).toBe('denied');
      expect(granted[k]).toBe('granted');
    }
    expect(denied.region).toEqual(CONSENT_REGIONS);
    expect(granted.region).toBeUndefined();
    expect(denied.wait_for_update).toBe(500);
    // A region-less granted default has no pending update to wait for; waiting
    // would hold every first-time visitor's hits (and lose /go/pp's go_assign).
    expect('wait_for_update' in granted).toBe(false);
    for (const code of ['DE', 'FR', 'IE', 'GB', 'CH']) expect(CONSENT_REGIONS).toContain(code);
    expect(CONSENT_REGIONS).not.toContain('US');
  });
});

describe('onConsentChange', () => {
  it("ad tags don't load without ads consent", () => {
    const deps = { gtag: vi.fn(), loadMeta: vi.fn(), loadPinterest: vi.fn() };
    onConsentChange({ analytics: true, ads: false }, deps);
    expect(deps.loadMeta).not.toHaveBeenCalled();
    expect(deps.loadPinterest).not.toHaveBeenCalled();
    expect(deps.gtag).toHaveBeenCalledWith('consent', 'update', {
      analytics_storage: 'granted',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    });
  });

  it('ads consent loads both tags', () => {
    const deps = { gtag: vi.fn(), loadMeta: vi.fn(), loadPinterest: vi.fn() };
    onConsentChange({ analytics: false, ads: true }, deps);
    expect(deps.loadMeta).toHaveBeenCalledTimes(1);
    expect(deps.loadPinterest).toHaveBeenCalledTimes(1);
    expect(deps.gtag).toHaveBeenCalledWith('consent', 'update', expect.objectContaining({ ad_storage: 'granted', analytics_storage: 'denied' }));
  });

  it('ads withdrawal calls revokeAds and loads no tag', () => {
    const deps = { gtag: vi.fn(), loadMeta: vi.fn(), loadPinterest: vi.fn(), revokeAds: vi.fn() };
    onConsentChange({ analytics: true, ads: false }, deps);
    expect(deps.revokeAds).toHaveBeenCalledTimes(1);
    expect(deps.loadMeta).not.toHaveBeenCalled();
    onConsentChange({ analytics: true, ads: true }, deps);
    expect(deps.revokeAds).toHaveBeenCalledTimes(1);
  });

  it("with gtag undefined, onConsentChange doesn't throw", () => {
    expect(() =>
      onConsentChange({ analytics: true, ads: true }, { gtag: undefined, loadMeta: () => {}, loadPinterest: () => {} }),
    ).not.toThrow();
  });
});

describe('ad tag loaders', () => {
  afterEach(() => vi.restoreAllMocks());

  let appended: HTMLScriptElement[] = [];
  beforeEach(() => {
    appended = [];
    // Record injected scripts without letting happy-dom try to fetch them.
    vi.spyOn(document.head, 'appendChild').mockImplementation(((el: HTMLScriptElement) => {
      appended.push(el);
      return el;
    }) as typeof document.head.appendChild);
    resetAdTagsForTests();
    delete (window as any).fbq;
    delete (window as any)._fbq;
    delete (window as any).pintrk;
  });

  const srcs = () => appended.map((s) => s.src);

  it('ads consent loads both tags once (calling twice loads once)', () => {
    loadMetaPixel('123');
    loadMetaPixel('123');
    loadPinterestTag('456');
    loadPinterestTag('456');
    expect(srcs().filter((s) => s.includes('connect.facebook.net'))).toHaveLength(1);
    expect(srcs().filter((s) => s.includes('s.pinimg.com'))).toHaveLength(1);
  });

  it('loaders are no-ops on an empty id', () => {
    loadMetaPixel('');
    loadPinterestTag('');
    expect(srcs()).toHaveLength(0);
    expect((window as any).fbq).toBeUndefined();
  });

  it('trackAd forwards only to loaded tags', () => {
    expect(() => trackAd('Lead')).not.toThrow();
    loadMetaPixel('123');
    loadPinterestTag('456');
    const fbq = vi.fn();
    const pintrk = vi.fn();
    (window as any).fbq = fbq;
    (window as any).pintrk = pintrk;
    trackAd('StoreClick', { x: 1 });
    expect(fbq).toHaveBeenCalledWith('trackCustom', 'StoreClick', { x: 1 });
    expect(pintrk).toHaveBeenCalledWith('track', 'custom', { x: 1 });
    trackAd('ViewContent');
    expect(fbq).toHaveBeenCalledWith('track', 'ViewContent', {});
  });

  const fbqCalls = () => ((window as any).fbq.queue as ArrayLike<unknown>[]).map((a) => Array.from(a));
  const pintrkCalls = () => ((window as any).pintrk.queue as unknown[][]).map((a) => Array.from(a));

  it('Meta stub matches the vendor snippet (push, loaded, version, queue, _fbq)', () => {
    delete (window as any)._fbq;
    loadMetaPixel('123');
    const fbq = (window as any).fbq;
    expect(fbq.push).toBe(fbq);
    expect(fbq.loaded).toBe(true);
    expect(fbq.version).toBe('2.0');
    expect(Array.isArray(fbq.queue)).toBe(true);
    expect((window as any)._fbq).toBe(fbq);
  });

  it('Pinterest stub matches the vendor snippet (version 3.0, array queue)', () => {
    loadPinterestTag('456');
    const pintrk = (window as any).pintrk;
    expect(pintrk.version).toBe('3.0');
    expect(Array.isArray(pintrk.queue)).toBe(true);
    expect(pintrkCalls()).toEqual([['load', '456'], ['page']]);
  });

  it("sets Meta autoConfig off before init, so Meta can't scrape the email field", () => {
    loadMetaPixel('123');
    const calls = fbqCalls();
    const autoConfig = calls.findIndex((c) => c[0] === 'set' && c[1] === 'autoConfig');
    const init = calls.findIndex((c) => c[0] === 'init');
    expect(calls[autoConfig]).toEqual(['set', 'autoConfig', false, '123']);
    expect(autoConfig).toBeGreaterThan(-1);
    expect(autoConfig).toBeLessThan(init);
    expect(calls).toEqual([['set', 'autoConfig', false, '123'], ['init', '123'], ['track', 'PageView']]);
  });

  it('buffers trackAd calls made before any tag loads and flushes them to each tag when it loads', () => {
    trackAd('ViewContent');
    trackAd('StoreClick', { platform: 'steam' });
    expect((window as any).fbq).toBeUndefined();
    loadMetaPixel('123');
    expect(fbqCalls().slice(3)).toEqual([['track', 'ViewContent', {}], ['trackCustom', 'StoreClick', { platform: 'steam' }]]);
    loadPinterestTag('456');
    expect(pintrkCalls().slice(2)).toEqual([['track', 'pagevisit', {}], ['track', 'custom', { platform: 'steam' }]]);
    // later calls go straight to the loaded tags, not to the buffer
    trackAd('Lead');
    expect(fbqCalls().at(-1)).toEqual(['track', 'Lead', {}]);
    expect(pintrkCalls().at(-1)).toEqual(['track', 'lead', {}]);
  });

  it('the buffer is bounded', () => {
    for (let i = 0; i < MAX_PENDING_AD_EVENTS + 50; i++) trackAd('StoreClick', { i });
    loadMetaPixel('123');
    expect(fbqCalls().slice(3)).toHaveLength(MAX_PENDING_AD_EVENTS);
    expect(MAX_PENDING_AD_EVENTS).toBeLessThanOrEqual(50);
  });

  it("a navigation drops the previous page's buffered calls", () => {
    trackAd('ViewContent');
    adPageSwap();
    loadMetaPixel('123');
    expect(fbqCalls()).toEqual([['set', 'autoConfig', false, '123'], ['init', '123'], ['track', 'PageView']]);
  });

  it('on a client navigation, loaded tags get Meta PageView and Pinterest pagevisit', () => {
    adPageSwap();
    expect((window as any).fbq).toBeUndefined();
    loadMetaPixel('123');
    loadPinterestTag('456');
    const fbq = vi.fn();
    const pintrk = vi.fn();
    (window as any).fbq = fbq;
    (window as any).pintrk = pintrk;
    adPageSwap();
    expect(fbq).toHaveBeenCalledWith('track', 'PageView');
    expect(pintrk).toHaveBeenCalledWith('track', 'pagevisit');
  });

  it('ads withdrawal revokes Meta consent and stops forwarding to both tags', () => {
    loadMetaPixel('123');
    loadPinterestTag('456');
    const fbq = vi.fn();
    const pintrk = vi.fn();
    (window as any).fbq = fbq;
    (window as any).pintrk = pintrk;
    revokeAdConsent();
    expect(fbq).toHaveBeenCalledWith('consent', 'revoke');
    fbq.mockClear();
    trackAd('StoreClick', { platform: 'steam' });
    trackAd('Lead');
    adPageSwap();
    expect(fbq).not.toHaveBeenCalled();
    expect(pintrk).not.toHaveBeenCalled();
  });

  it("an 'Only necessary' choice loads nothing; ads consent later in the same page view still flushes the buffer", () => {
    trackAd('ViewContent');
    revokeAdConsent();
    expect((window as any).fbq).toBeUndefined();
    expect((window as any).pintrk).toBeUndefined();
    loadMetaPixel('123');
    expect(fbqCalls()).toEqual([['set', 'autoConfig', false, '123'], ['init', '123'], ['track', 'PageView'], ['track', 'ViewContent', {}]]);
  });

  it('consent given again after a withdrawal grants Meta again and resumes forwarding', () => {
    loadMetaPixel('123');
    const fbq = vi.fn();
    (window as any).fbq = fbq;
    revokeAdConsent();
    loadMetaPixel('123');
    expect(fbq).toHaveBeenCalledWith('consent', 'grant');
    trackAd('Lead');
    expect(fbq).toHaveBeenCalledWith('track', 'Lead', {});
  });
});

describe('ad events are wired', () => {
  const read = (f: string) => readFileSync(f, 'utf8');

  it("/pp sends ViewContent alongside lp_view", () => {
    const page = read('src/pages/pp.astro');
    const lpView = page.indexOf("sendGa4('lp_view'");
    expect(lpView).toBeGreaterThan(-1);
    expect(page.slice(lpView)).toMatch(/^[^\n]*\n\s*trackAd\('ViewContent'\)/);
  });

  it('the banner revokes ads on withdrawal and sends ad page views on client navigation', () => {
    const banner = read('src/components/ConsentBanner.astro');
    expect(banner).toContain('revokeAds: revokeAdConsent');
    expect(banner).toMatch(/astro:after-swap[\s\S]*adPageSwap\(\)/);
  });
});

describe('ConsentBanner copy', () => {
  const banner = readFileSync('src/components/ConsentBanner.astro', 'utf8');

  it('the consent modal has a footer link to the privacy policy', () => {
    expect(banner).toMatch(/consentModal:\s*\{[\s\S]*?footer:\s*'<a href="\/privacy\/">Privacy policy<\/a>'/);
  });

  it('the preferences modal explains each category in one visible line', () => {
    // A section with linkedCategory hides its description behind an expander,
    // so the explanations live in a plain (unlinked) section shown above the toggles.
    const intro = banner.match(/sections:\s*\[\s*\{\s*description:\s*([\s\S]*?)\n\s*\},/);
    expect(intro).not.toBeNull();
    const text = intro![1];
    expect(text).toContain('Necessary');
    expect(text).toContain('remembers your cookie choice');
    expect(text).toContain('Analytics');
    expect(text).toContain('Google Analytics counts visits and which posts bring people here');
    expect(text).toContain('Ads');
    expect(text).toContain('Meta and Pinterest measure our ads');
    expect(text).not.toContain('linkedCategory');
  });

  it('copy has no em-dash or --', () => {
    const script = banner.slice(banner.indexOf('translations'));
    expect(script).not.toContain('—');
    expect(script).not.toMatch(/[^<!]--[^>]/);
  });
});
