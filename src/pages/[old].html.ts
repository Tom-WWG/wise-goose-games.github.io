// Keeps the old site's .html addresses working. GitHub Pages has no server redirects, so each
// old address is a small file that sends the visitor on. (Astro's `redirects` setting would write
// /contact.html/index.html, a folder, instead of a file at the exact old address.)
import { SITE_URL } from '../utils/seo';

const REDIRECTS: Record<string, string> = {
  about: '/about/',
  contact: '/contact/',
  games: '/games/',
  privacy: '/privacy/',
  terms: '/terms/',
};

export function getStaticPaths() {
  return Object.entries(REDIRECTS).map(([old, to]) => ({ params: { old }, props: { to } }));
}

// The script keeps any campaign tags on the link; the refresh covers visitors without scripts.
export function GET({ props: { to } }: { props: { to: string } }) {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Wise Goose Games</title>
<script>location.replace('${to}' + location.search + location.hash)</script>
<meta http-equiv="refresh" content="0;url=${to}">
<link rel="canonical" href="${SITE_URL}${to}">
</head>
<body><a href="${to}">Continue to Wise Goose Games</a></body>
</html>
`;
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
