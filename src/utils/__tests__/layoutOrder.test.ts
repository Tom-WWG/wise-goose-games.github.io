import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ga4CampaignFields } from '../utmCapture';

const src = readFileSync(resolve(process.cwd(), 'src/layouts/BaseLayout.astro'), 'utf8');

describe('BaseLayout GA4 order', () => {
  it("sets campaign fields before config, and cleans the URL after config", () => {
    const set = src.indexOf("gtag('set'");
    const config = src.indexOf("gtag('config'");
    const replace = src.indexOf('history.replaceState');
    expect(set).toBeGreaterThan(-1);
    expect(set).toBeLessThan(config);
    expect(config).toBeLessThan(replace);
  });

  it('inline mapping matches ga4CampaignFields keys and values', () => {
    const all = {
      utm_source: 'a', utm_medium: 'b', utm_campaign: 'c', utm_content: 'd', utm_term: 'e',
    };
    const expected = ga4CampaignFields(all);
    const pairs: Record<string, string> = { utm_source: 'campaign_source', utm_medium: 'campaign_medium', utm_campaign: 'campaign_name', utm_content: 'campaign_content', utm_term: 'campaign_term' };
    for (const [utmKey, gaKey] of Object.entries(pairs)) {
      expect(expected[gaKey]).toBe(all[utmKey as keyof typeof all]);
      expect(src).toMatch(new RegExp(`${utmKey}\\s*:\\s*'${gaKey}'`));
    }
    expect(Object.keys(expected).sort()).toEqual(Object.values(pairs).sort());
  });

  it('consent defaults come before the gtag loader and the set/config script', () => {
    const defaults = src.indexOf("gtag('consent'");
    const loader = src.indexOf('googletagmanager.com/gtag/js');
    expect(defaults).toBeGreaterThan(-1);
    expect(defaults).toBeLessThan(loader);
    expect(defaults).toBeLessThan(src.indexOf("gtag('set'"));
    expect(defaults).toBeLessThan(src.indexOf("gtag('config'"));
  });

  it('CSP allows the Meta and Pinterest script origins', () => {
    expect(src).toMatch(/script-src[^;]*https:\/\/connect\.facebook\.net/);
    expect(src).toMatch(/script-src[^;]*https:\/\/s\.pinimg\.com/);
  });

  it("sends no manual page_view (config sends the landing one; GA4 history tracking covers swaps)", () => {
    expect(src).not.toMatch(/['"]page_view['"]/);
    expect(src).not.toMatch(/gtag\(\s*['"]event['"]/);
  });
});
