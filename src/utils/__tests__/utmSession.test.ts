import { describe, it, expect, vi, afterEach } from 'vitest';
import { getStoredUtms } from '../utmSession';
import { buildTrackedUrl } from '../utm';

describe('getStoredUtms when sessionStorage throws', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('returns null and Steam links fall back to site defaults', () => {
    vi.stubGlobal('sessionStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
    });
    const inbound = getStoredUtms();
    expect(inbound).toBeNull();
    const url = buildTrackedUrl('https://store.steampowered.com/app/1/', { placement: 'hero-cta', path: 'site-home', inbound });
    expect(url).toContain('utm_source=wgg-website&utm_medium=web&utm_campaign=2611_evergreen');
  });
});
