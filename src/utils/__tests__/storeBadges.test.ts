import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const read = (f: string) => readFileSync(resolve(process.cwd(), f), 'utf8');

describe('Steam link components emit data-placement', () => {
  it('StoreBadges anchor carries data-placement={utmContent} and no dead data-utm-enhanced', () => {
    const src = read('src/components/StoreBadges.tsx');
    expect(src).toContain('data-placement={utmContent}');
    expect(src).not.toContain('data-utm-enhanced');
  });

  it('GameCard anchor carries the same placement it builds the href with', () => {
    const src = read('src/components/GameCard.astro');
    expect(src).toContain("placement: 'game-card'");
    expect(src).toContain('data-placement="game-card"');
  });
});

describe('Steam link components emit data-path (so React and the enhancer agree)', () => {
  it('StoreBadges anchor carries data-path={path}', () => {
    expect(read('src/components/StoreBadges.tsx')).toContain('data-path={path}');
  });

  it('GameCard anchor carries data-path="site-games", the path it builds the href with', () => {
    const src = read('src/components/GameCard.astro');
    expect(src).toContain("path: 'site-games'");
    expect(src).toContain('data-path="site-games"');
  });

  it('the /pp Steam button carries data-path="lp-pp", the path it builds the href with', () => {
    const src = read('src/pages/pp.astro');
    expect(src).toContain("path: 'lp-pp'");
    expect(src).toContain('data-path="lp-pp"');
  });
});

import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import sharp from 'sharp';
import StoreBadges from '../../components/StoreBadges';
import SocialProof from '../../components/SocialProof';
import ScreenshotLightbox from '../../components/ScreenshotLightbox';
import { games } from '../../data/games';
import { getVideoGameSchema } from '../seo';

const pp = games.find((g) => g.id === 'pathways-poltergeists')!;

// The legal pages keep their wording for past buyers, and dated posts stay as written.
const EXCEPTIONS = ['src/pages/terms.astro', 'src/pages/privacy.astro', 'src/content/', '__tests__'];
const MOBILE_STORE = /\biOS\b|\bAndroid\b|\biPhone\b|\biPad\b|App Store|Google Play|apps\.apple\.com|play\.google\.com/i;

function siteFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (EXCEPTIONS.some((e) => path.includes(e))) return [];
    if (entry.isDirectory()) return siteFiles(path);
    return /\.(astro|tsx?|jsx?|mdx?|css|txt|html)$/.test(entry.name) ? [path] : [];
  });
}

describe('Pathways & Poltergeists is sold on Steam only', () => {
  it('lists Steam as the only store', () => {
    expect(Object.keys(pp.platforms)).toEqual(['steam']);
  });

  it('the store button row is one tracked Steam link', () => {
    const html = renderToStaticMarkup(createElement(StoreBadges, { game: pp, utmContent: 'detail-top-cta', path: 'site-game' }));
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const links = [...doc.querySelectorAll('a')];
    expect(links.map((a) => a.getAttribute('aria-label'))).toEqual(['Available on Steam']);
    const url = new URL(links[0].href);
    expect(url.origin + url.pathname).toBe(pp.platforms.steam.url);
    expect(url.searchParams.get('utm_content')).toBe('detail-top-cta_button_a');
    expect(url.searchParams.get('utm_term')).toBe('site-game_none');
  });

  it('structured data offers Windows and macOS through Steam only', () => {
    const schema = getVideoGameSchema(pp);
    expect(schema.operatingSystem).toEqual(['Windows', 'macOS']);
    expect(schema.offers.map((o) => o.url)).toEqual([pp.platforms.steam.url]);
    expect(schema.sameAs).toEqual([pp.platforms.steam.url]);
  });

  it('no page, component or AI-facing text file mentions a mobile store or device', () => {
    const hits = [...siteFiles('src'), ...siteFiles('public')].flatMap((file) =>
      read(file)
        .split('\n')
        .flatMap((line, i) => (MOBILE_STORE.test(line) ? [`${file}:${i + 1}`] : [])),
    );
    expect(hits).toEqual([]);
  });
});

describe('Pathways & Poltergeists facts match the Steam page', () => {
  const answer = (q: RegExp) => pp.faq!.find((f) => q.test(f.question))!.answer;
  const llms = read('public/llms.txt') + read('public/llms-full.txt');
  const copy = JSON.stringify(pp) + llms;

  it('lists the 16 languages Steam lists, and no others', () => {
    const steam = [
      'English', 'French', 'German', 'Spanish (Spain)', 'Spanish (Latin America)', 'Portuguese (Brazil)', 'Japanese', 'Korean',
      'Simplified Chinese', 'Traditional Chinese', 'Russian', 'Ukrainian', 'Norwegian', 'Swedish', 'Romanian', 'Thai',
    ];
    const listed = answer(/languages/).split(': ')[1].replace(/\.$/, '').split(/, | and /);
    expect([...listed].sort()).toEqual([...steam].sort());
    expect(getVideoGameSchema(pp).inLanguage).toHaveLength(16);
  });

  it('says single-player, with leaderboards and Steam Cloud', () => {
    expect(answer(/multiplayer/)).toMatch(/single-player/);
    expect(answer(/multiplayer/)).toMatch(/leaderboard/);
    expect(answer(/multiplayer/)).toMatch(/Steam Cloud/);
    expect(copy).not.toMatch(/no online features|online features of any kind/i);
  });

  it('does not deny the level timer, claim a playtester percentage or list blocks by letter', () => {
    expect(copy).not.toMatch(/no timers/i);
    expect(copy).not.toMatch(/100%/);
    expect(copy).not.toMatch(/S\/Z|\b[ILTO]-pieces/);
  });
});

describe('game page screenshots', () => {
  const { screenshots = [], screenshotAlts = [] } = pp.steamAssets;

  it('every screenshot has its own description', () => {
    expect(screenshots.length).toBeGreaterThanOrEqual(3);
    expect(new Set(screenshotAlts).size).toBe(screenshots.length);
  });

  it('every file is 1920x1080, the size the page declares', async () => {
    for (const src of screenshots) {
      const { width, height } = await sharp(resolve(process.cwd(), `public${src}`)).metadata();
      expect([src, width, height]).toEqual([src, 1920, 1080]);
    }
    expect(read('src/components/GameDetail.astro')).not.toMatch(/2560|16\/10/);
  });
});

describe('enlarged screenshot view', () => {
  it('starts on page load, because it is empty until a click and so never becomes visible', () => {
    expect(renderToStaticMarkup(createElement(ScreenshotLightbox, { screenshots: ['/a.webp'], gameTitle: 'x' }))).toBe('');
    expect(read('src/components/GameDetail.astro')).toMatch(/<ScreenshotLightbox client:load\b/);
  });
});

describe('trailer search data', () => {
  it('uses the length and date stored with the trailer', () => {
    const video = getVideoGameSchema({ ...pp, muxPlaybackId: 'abc', trailerDuration: 'PT33S', trailerUploadDate: '2026-11-27' }).video;
    expect(video).toMatchObject({ duration: 'PT33S', uploadDate: '2026-11-27', contentUrl: 'https://stream.mux.com/abc/highest.mp4' });
  });
});

describe('playtester quotes', () => {
  it('shows each quote as a playtester quote, with no star or percentage', () => {
    const html = renderToStaticMarkup(createElement(SocialProof, { socialProof: pp.socialProof! }));
    const doc = new DOMParser().parseFromString(html, 'text/html');
    expect(doc.querySelectorAll('blockquote')).toHaveLength(5);
    expect([...doc.querySelectorAll('cite')].map((c) => c.textContent)).toEqual(Array(5).fill('Professional Playtester'));
    expect(doc.querySelector('svg')).toBeNull();
    expect(doc.body.textContent).not.toContain('%');
  });
});

describe('Footer cookie settings link', () => {
  const footer = read('src/components/Footer.astro');

  it('renders a Cookie settings button', () => {
    expect(footer).toMatch(/<button[^>]*data-cookie-settings[^>]*>\s*Cookie settings\s*<\/button>/);
  });

  it('opens the preferences modal through a delegated listener that survives page swaps', () => {
    expect(footer).toContain('showPreferences');
    expect(footer).toContain("document.addEventListener('click'");
  });
});
