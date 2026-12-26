// This script writes one HTML file for each page, so that every address has its own title and preview text.
// It also writes robots.txt and sitemap.xml from the same list.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const site = process.env.SITE_URL ?? 'https://pocket-c9a.pages.dev';
const docSource = readFileSync(resolve(root, 'src/docs-content.tsx'), 'utf8');
const docs = [...docSource.matchAll(/slug: '([^']*)', group: '[^']*', title: '([^']*)', lede: '([^']*)'/g)].map(([, slug, title, lede]) => ({
  file: slug ? `docs/${slug}/index.html` : 'docs/index.html', entry: 'docs', title: `${title} | Pocket docs`, text: lede,
}));

export const pages = [
  { file: 'index.html', entry: 'main', title: 'Pocket is a first wallet for children', text: 'Pocket is a wallet for children that a parent helps to control. Children earn, save and spend, and parents set the limits.' },
  { file: 'app/index.html', entry: 'app', title: 'Open the app | Pocket', text: 'Try Pocket with a demo family on the Stellar test network, or in your browser with pretend money. You can be the parent or the child, and you do not need an account.' },
  { file: 'design-system/index.html', entry: 'system', title: 'The Pocket design system', text: 'This page documents the colours, type, components, illustrations and motion that Pocket is built from.' },
  { file: 'passkey/index.html', entry: 'passkey', title: 'Try a passkey on Stellar | Pocket', text: 'Create a passkey, sign in with it and approve a call that a contract on the Stellar test network checks.' },
  { file: 'privacy/index.html', entry: 'legal', title: 'Privacy policy | Pocket', text: 'This page explains what Pocket stores in your browser and on Stellar, what it does not collect, and how you can delete it.' },
  { file: 'terms/index.html', entry: 'legal', title: 'Terms of service | Pocket', text: 'These terms explain what you can expect from the Pocket preview, which uses testnet USDC and pretend money that have no real value.' },
  { file: '404.html', entry: 'notfound', title: 'This page is missing | Pocket', text: 'The page you asked for could not be found. You can go back to the Pocket home page from here.', hidden: true },
  { file: 'og/index.html', entry: 'og', title: 'Open Graph image | Pocket', text: 'This page is the source of the sharing image.', hidden: true },
  ...docs,
];

const html = (p) => {
  const url = `${site}/${p.file.replace(/index\.html$/, '')}`;
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="theme-color" content="#ffffff" />
    <title>${p.title}</title>
    <meta name="description" content="${p.text}" />
${p.hidden ? '    <meta name="robots" content="noindex" />' : `    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Pocket" />
    <meta property="og:title" content="${p.title}" />
    <meta property="og:description" content="${p.text}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:image" content="${site}/og.png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="Pip the pocket walks beside the words: Give your child their first wallet." />
    <meta name="twitter:card" content="summary_large_image" />`}
    <link rel="icon" href="/favicon.ico" sizes="32x32" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <link rel="manifest" href="/site.webmanifest" />
    <style>
      .boot { min-height: 100vh; min-height: 100dvh; display: grid; place-content: center; justify-items: center; gap: 16px; font: 500 16px/24px system-ui, sans-serif; color: #6b6b6b; }
      @media (prefers-reduced-motion: no-preference) {
        .boot { animation: boot-in 200ms 250ms backwards; }
        .boot svg { animation: boot-hop 900ms cubic-bezier(.4, 0, .2, 1) infinite alternate; transform-origin: 50% 100%; }
      }
      @keyframes boot-in { from { opacity: 0; } }
      @keyframes boot-hop { from { transform: scale(1.06, .94); } to { transform: translateY(-14px) scale(.98, 1.03); } }
    </style>
  </head>
  <body>
    <div id="root"><div class="boot" role="status"><svg width="72" height="72" viewBox="0 0 32 32" aria-hidden="true"><path d="M7 7h18v12l-9 7-9-7z" fill="#6ccbff" stroke="#6ccbff" stroke-width="6" stroke-linejoin="round"/><circle cx="12.5" cy="14" r="2" fill="#333"/><circle cx="19.5" cy="14" r="2" fill="#333"/><path d="M14 18q2 2 4 0" fill="none" stroke="#333" stroke-linecap="round"/></svg><span>Pocket is loading.</span></div></div>
    <noscript>Pocket needs JavaScript. Please turn it on and reload the page.</noscript>
    <script type="module" src="/src/${p.entry}.tsx"></script>
  </body>
</html>
`;
};
for (const p of pages) {
  const path = resolve(root, p.file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, html(p));
}

const open = pages.filter((p) => !p.hidden).map((p) => `  <url><loc>${site}/${p.file.replace(/index\.html$/, '')}</loc></url>`);
writeFileSync(resolve(root, 'public/sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${open.join('\n')}
</urlset>
`);
writeFileSync(resolve(root, 'public/robots.txt'), `User-agent: *
Allow: /

Sitemap: ${site}/sitemap.xml
`);
