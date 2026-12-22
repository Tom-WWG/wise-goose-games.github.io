import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import EmailSignup from '../../components/EmailSignup';
import { GET, getStaticPaths } from '../../pages/[old].html';

const page = readFileSync('src/pages/pp.astro', 'utf8');
const signup = readFileSync('src/components/EmailSignup.tsx', 'utf8');

describe('/pp source', () => {
  it('has noindex and the canonical to the game page', () => {
    expect(page).toContain('noindex: true');
    expect(page).toContain("canonicalPath: '/games/pathways-poltergeists'");
  });

  it('contains no App Store, Google Play or StoreBadges usage', () => {
    for (const src of [page, signup]) {
      expect(src).not.toMatch(/apps\.apple\.com|play\.google\.com|StoreBadges/);
    }
  });

  it('copy has no em-dash or --', () => {
    for (const src of [page, signup]) {
      expect(src).not.toContain('—');
      const body = src.replace(/^---[\s\S]*?\n---\n/, '').replace(/<!--[\s\S]*?-->/g, '');
      expect(body).not.toMatch(/--(?![a-z])/);
    }
  });
});

describe('EmailSignup', () => {
  it('renders nothing with an empty action', () => {
    expect(EmailSignup({ action: '', placement: 'pp-email' })).toBeNull();
  });
});

describe('sitemap', () => {
  it('leaves out the noindex /pp/ and /go/pp/ pages', () => {
    const config = readFileSync('astro.config.mjs', 'utf8');
    const filter = config.slice(config.indexOf('filter:'), config.indexOf('serialize('));
    expect(filter).toContain("page !== 'https://wisegoosegames.com/pp/'");
    expect(filter).toContain("page !== 'https://wisegoosegames.com/go/pp/'");
  });
});

describe('old .html addresses', () => {
  const paths = getStaticPaths();

  it('covers the five old pages, each pointing at a page that exists', () => {
    expect(paths.map((p) => p.params.old).sort()).toEqual(['about', 'contact', 'games', 'privacy', 'terms']);
    for (const { props } of paths) {
      const name = props.to.replaceAll('/', '');
      expect(existsSync(`src/pages/${name}.astro`) || existsSync(`src/pages/${name}/index.astro`)).toBe(true);
    }
  });

  it('sends the visitor on at once and names the new address for search engines', async () => {
    const html = await GET({ props: { to: '/contact/' } } as never).text();
    expect(html).toContain('<meta http-equiv="refresh" content="0;url=/contact/">');
    expect(html).toContain('<link rel="canonical" href="https://wisegoosegames.com/contact/">');
    expect(html).toContain('<a href="/contact/">');
  });
});

describe('/pp trailer size', () => {
  it('caps the trailer width on desktop and sizes it 16:9 from that width', () => {
    expect(page).toMatch(/<div class="max-w-3xl mx-auto">\s*<MuxTrailer[^>]*\bcontained\b/);
    const trailer = readFileSync('src/components/MuxTrailer.astro', 'utf8');
    expect(trailer).toMatch(/\.mux-trailer-wrap\.is-contained\s*\{[^}]*aspect-ratio:\s*16\s*\/\s*9/);
    expect(trailer).toContain("{ 'is-contained': contained }");
  });

  it('the game page trailer keeps its full-width, viewport-height sizing', () => {
    const gamePage = readFileSync('src/pages/games/[slug].astro', 'utf8');
    expect(gamePage).toMatch(/<MuxTrailer(?![^>]*contained)[^>]*\/>/);
  });
});
