// Пререндер маршрутов SPA в статический HTML + sitemap.xml.
// Запускается после `vite build` (клиент) и `vite build --ssr` (dist/server).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(root, 'dist/public');
const serverDir = path.join(root, 'dist/server');

const server = await import(pathToFileURL(path.join(serverDir, 'entry-server.js')).href);
const { routes, render, NOT_FOUND_META, ORGANIZATION_JSON_LD, FAQ_JSON_LD, canonicalUrl, SITE_URL } = server;

// Кириллица основных шрифтов нужна на первом экране — грузим её до CSS.
const fontPreloads = fs
  .readdirSync(path.join(distDir, 'assets'))
  .filter((name) => /^(manrope|unbounded)-cyrillic-wght-normal-.+\.woff2$/.test(name))
  .map((name) => `<link rel="preload" href="/assets/${name}" as="font" type="font/woff2" crossorigin />`)
  .join('\n    ');
const template = fs
  .readFileSync(path.join(distDir, 'index.html'), 'utf8')
  .replace('</head>', () => `  ${fontPreloads}\n  </head>`);
const SEO_BLOCK = /<!--seo:start-->[\s\S]*?<!--seo:end-->/;
const ROOT_DIV = '<div id="root"></div>';
if (!SEO_BLOCK.test(template) || !template.includes(ROOT_DIV)) {
  throw new Error('prerender: в index.html нет <!--seo:start/end--> или пустого #root');
}

const esc = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const jsonLd = (data) => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;

function headFor(meta, { noindex = false } = {}) {
  const url = canonicalUrl(meta.path);
  return [
    `<title>${esc(meta.title)}</title>`,
    `<meta name="description" content="${esc(meta.description)}" />`,
    `<meta name="robots" content="${noindex ? 'noindex, follow' : 'index, follow'}" />`,
    noindex ? '' : `<link rel="canonical" href="${url}" />`,
    `<meta property="og:title" content="${esc(meta.title)}" />`,
    `<meta property="og:description" content="${esc(meta.description)}" />`,
    noindex ? '' : `<meta property="og:url" content="${url}" />`,
    `<meta name="twitter:title" content="${esc(meta.title)}" />`,
    `<meta name="twitter:description" content="${esc(meta.description)}" />`,
    jsonLd(ORGANIZATION_JSON_LD),
    meta.path === '/' ? jsonLd(FAQ_JSON_LD) : '',
    ...(meta.jsonLd ?? []).map(jsonLd),
  ]
    .filter(Boolean)
    .join('\n    ');
}

function page(meta, renderPath, options) {
  return template
    .replace(SEO_BLOCK, () => headFor(meta, options))
    .replace(ROOT_DIV, () => `<div id="root">${render(renderPath)}</div>`);
}

function writePage(relFile, html) {
  const file = path.join(distDir, relFile);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
}

for (const meta of routes) {
  const rel = meta.path === '/' ? 'index.html' : path.join(meta.path.slice(1), 'index.html');
  writePage(rel, page(meta, meta.path));
  console.log(`prerender: ${meta.path}`);
}
writePage('404.html', page(NOT_FOUND_META, '/__not-found__', { noindex: true }));

const lastmod = new Date().toISOString().slice(0, 10);
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${routes
  .map(
    (meta) =>
      `  <url><loc>${canonicalUrl(meta.path)}</loc><lastmod>${lastmod}</lastmod><priority>${meta.path === '/' ? '1.0' : meta.jsonLd ? '0.9' : '0.7'}</priority></url>`,
  )
  .join('\n')}
</urlset>
`;
fs.writeFileSync(path.join(distDir, 'sitemap.xml'), sitemap);
console.log(`prerender: sitemap.xml (${routes.length} URL, ${SITE_URL})`);

fs.rmSync(serverDir, { recursive: true, force: true });
