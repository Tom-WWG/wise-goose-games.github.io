import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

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

import { visiblePlatforms, type Game } from '../../data/games';

const plat = (url: string) => ({ url });
const gameWith = (extra: Partial<Game>): Game =>
  ({
    platforms: { steam: plat('https://s'), ios: plat('https://i'), android: plat('https://a') },
    ...extra,
  }) as Game;

describe('visiblePlatforms', () => {
  it('returns all three platforms when hiddenPlatforms is absent', () => {
    expect(visiblePlatforms(gameWith({})).map(([k]) => k)).toEqual(['steam', 'ios', 'android']);
  });

  it('drops ios and android when they are listed in hiddenPlatforms', () => {
    const g = gameWith({ hiddenPlatforms: ['ios', 'android'] });
    expect(visiblePlatforms(g).map(([k]) => k)).toEqual(['steam']);
  });

  it('StoreBadges builds its badges from visiblePlatforms', () => {
    expect(read('src/components/StoreBadges.tsx')).toContain('visiblePlatforms(game)');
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
