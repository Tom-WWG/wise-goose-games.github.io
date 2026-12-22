import { describe, it, expect, vi, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { assignArm, goTarget, resolveInbound, runRedirect } from '../experiment';

function memStorage(initial: Record<string, string> = {}) {
  const m = { ...initial };
  return {
    getItem: (k: string) => (k in m ? m[k] : null),
    setItem: (k: string, v: string) => { m[k] = v; },
    m,
  };
}

describe('assignArm', () => {
  it('assignArm is sticky within a session', () => {
    const s = memStorage();
    const first = assignArm(s, () => 0.1);
    expect(first).toBe('a');
    expect(s.m['wgg_x01']).toBe('a');
    expect(assignArm(s, () => 0.9)).toBe('a');
  });

  it('assignArm splits ~50/50 over 10,000 draws', () => {
    let a = 0;
    for (let i = 0; i < 10000; i++) if (assignArm(memStorage(), Math.random) === 'a') a++;
    expect(a / 10000).toBeGreaterThan(0.48);
    expect(a / 10000).toBeLessThan(0.52);
  });

  it('throwing storage still returns an arm', () => {
    const bad = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
    expect(assignArm(bad, () => 0.7)).toBe('b');
    expect(assignArm(null, () => 0.2)).toBe('a');
  });

  it('ignores an invalid stored value', () => {
    expect(assignArm(memStorage({ wgg_x01: 'zzz' }), () => 0.9)).toBe('b');
  });
});

const inbound = {
  utm_source: 'ig',
  utm_medium: 'social',
  utm_campaign: '2611_relaunch',
  utm_content: 'story_video_a',
  utm_term: 'bio_none',
};

describe('goTarget', () => {
  it('goTarget a carries go-direct_x01-a and the inbound fields', () => {
    const u = new URL(goTarget('a', inbound));
    expect(u.origin + u.pathname).toBe('https://store.steampowered.com/app/4085150/');
    expect(u.searchParams.get('utm_source')).toBe('ig');
    expect(u.searchParams.get('utm_content')).toBe('story_video_a');
    expect(u.searchParams.get('utm_term')).toBe('go-direct_x01-a');
  });

  it('goTarget a falls back to site defaults without inbound', () => {
    const u = new URL(goTarget('a', null));
    expect(u.searchParams.get('utm_source')).toBe('wgg-website');
    expect(u.searchParams.get('utm_content')).toBe('go_button_a');
    expect(u.searchParams.get('utm_term')).toBe('go-direct_x01-a');
  });

  it('goTarget b keeps the inbound fields for /pp/ (trailing slash: no 301 hop)', () => {
    expect(goTarget('b', inbound)).toBe(
      '/pp/?utm_source=ig&utm_medium=social&utm_campaign=2611_relaunch&utm_content=story_video_a&utm_term=lp-pp_x01-b',
    );
  });

  it('goTarget b keeps only present fields, in order, and drops inbound term', () => {
    expect(goTarget('b', { utm_medium: 'social', utm_term: 'x_y' })).toBe(
      '/pp/?utm_medium=social&utm_term=lp-pp_x01-b',
    );
    expect(goTarget('b', null)).toBe('/pp/?utm_term=lp-pp_x01-b');
  });
});

describe('resolveInbound', () => {
  afterEach(() => sessionStorage.clear());
  it('prefers stored session UTMs over the location', () => {
    sessionStorage.setItem('wgg_utm', JSON.stringify({ utm_source: 'stored' }));
    expect(resolveInbound('https://x.test/go/pp/?utm_source=loc')).toEqual({ utm_source: 'stored' });
  });
  it('falls back to the location when nothing is stored', () => {
    expect(resolveInbound('https://x.test/go/pp/?utm_source=loc')).toEqual({ utm_source: 'loc' });
  });
  it('returns null with neither', () => {
    expect(resolveInbound('https://x.test/go/pp/')).toBeNull();
  });
});

describe('page source', () => {
  it('the page uses location.replace, not href assignment, and passes the page-start time', () => {
    const page = readFileSync(resolve(process.cwd(), 'src/pages/go/pp.astro'), 'utf8');
    const lib = readFileSync(resolve(process.cwd(), 'src/utils/experiment.ts'), 'utf8');
    expect(page).toContain('location.replace');
    expect(page).not.toMatch(/location\.href\s*=/);
    expect(lib).not.toMatch(/location\.href\s*=/);
    expect(page).toContain('noindex');
    expect(page).toContain('startedAt: performance.now()');
    expect(page).toContain('href="/pp/"');
    expect(page).not.toContain('href="/pp"');
  });
});

describe('runRedirect', () => {
  afterEach(() => { vi.useRealTimers(); sessionStorage.clear(); });

  it('with gtag missing, redirect fires within 400 ms', () => {
    vi.useFakeTimers();
    const replace = vi.fn();
    expect(() => runRedirect({ storage: null, rand: () => 0.9, gtag: undefined, replace, href: 'https://x.test/go/pp/' })).not.toThrow();
    vi.advanceTimersByTime(399);
    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledWith('/pp/?utm_term=lp-pp_x01-b');
  });

  it('loaded path: polls for gtag.js every 50 ms, sends go_assign once it is present, and the callback wins', () => {
    vi.useFakeTimers();
    const replace = vi.fn();
    let loaded = false;
    let callback: (() => void) | undefined;
    const gtag = vi.fn((_c: string, _n: string, p: any) => { callback = p.event_callback; });
    runRedirect({
      storage: null, rand: () => 0.1, gtag, replace,
      href: 'https://x.test/go/pp/?utm_source=ig',
      isGtagLoaded: () => loaded,
    });
    vi.advanceTimersByTime(200);
    expect(gtag).not.toHaveBeenCalled();
    loaded = true;
    vi.advanceTimersByTime(50);
    expect(gtag).toHaveBeenCalledTimes(1);
    const [command, name, params] = gtag.mock.calls[0];
    expect(command).toBe('event');
    expect(name).toBe('go_assign');
    expect(params.arm).toBe('a');
    expect(params.transport_type).toBe('beacon');
    expect(params.campaign_source).toBe('ig');
    expect(typeof params.event_callback).toBe('function');
    expect(replace).not.toHaveBeenCalled();
    callback!();
    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace.mock.calls[0][0]).toContain('https://store.steampowered.com/app/4085150/');
    // neither the cap nor a late second callback redirects again, and polling has stopped
    vi.advanceTimersByTime(3000);
    callback!();
    expect(replace).toHaveBeenCalledTimes(1);
    expect(gtag).toHaveBeenCalledTimes(1);
  });

  it('sends go_assign at once when gtag.js is already loaded', () => {
    vi.useFakeTimers();
    const replace = vi.fn();
    const gtag = vi.fn((_c: string, _n: string, p: any) => p.event_callback());
    runRedirect({ storage: null, rand: () => 0.1, gtag, replace, href: 'https://x.test/go/pp/', isGtagLoaded: () => true });
    expect(gtag).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(2000);
    expect(replace).toHaveBeenCalledTimes(1);
  });

  it('never-loads path: redirects at the 1,500 ms cap, exactly once, without sending go_assign', () => {
    vi.useFakeTimers();
    const replace = vi.fn();
    const gtag = vi.fn();
    runRedirect({ storage: null, rand: () => 0.1, gtag, replace, href: 'https://x.test/go/pp/', isGtagLoaded: () => false });
    vi.advanceTimersByTime(1499);
    expect(replace).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(replace).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(3000);
    expect(replace).toHaveBeenCalledTimes(1);
    expect(gtag).not.toHaveBeenCalled();
  });

  it('the cap counts from page start', () => {
    vi.useFakeTimers();
    const replace = vi.fn();
    runRedirect({ storage: null, rand: () => 0.1, gtag: vi.fn(), replace, href: 'https://x.test/go/pp/', isGtagLoaded: () => false, startedAt: 400 });
    vi.advanceTimersByTime(1099);
    expect(replace).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(replace).toHaveBeenCalledTimes(1);
  });

  it('by default, gtag.js counts as loaded when window.google_tag_manager exists', () => {
    vi.useFakeTimers();
    const replace = vi.fn();
    const gtag = vi.fn();
    runRedirect({ storage: null, rand: () => 0.1, gtag, replace, href: 'https://x.test/go/pp/' });
    vi.advanceTimersByTime(100);
    expect(gtag).not.toHaveBeenCalled();
    (window as any).google_tag_manager = {};
    try {
      vi.advanceTimersByTime(50);
      expect(gtag).toHaveBeenCalledTimes(1);
    } finally {
      delete (window as any).google_tag_manager;
    }
  });

  it('still redirects at the cap when gtag throws', () => {
    vi.useFakeTimers();
    const replace = vi.fn();
    runRedirect({ storage: null, rand: () => 0.1, gtag: () => { throw new Error('x'); }, replace, href: 'https://x.test/go/pp/', isGtagLoaded: () => true });
    vi.advanceTimersByTime(1500);
    expect(replace).toHaveBeenCalledTimes(1);
  });
});
