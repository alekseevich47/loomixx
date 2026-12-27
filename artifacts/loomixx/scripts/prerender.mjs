// Пререндер маршрутов SPA в статический HTML + sitemap.xml.
// Запускается после `vite build` (клиент) и `vite build --ssr` (dist/server).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import Beasties from 'beasties';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(root, 'dist/public');
const serverDir = path.join(root, 'dist/server');

const server = await import(pathToFileURL(path.join(serverDir, 'entry-server.js')).href);
const { routes, render, NOT_FOUND_META, ORGANIZATION_JSON_LD, FAQ_JSON_LD, canonicalUrl, SITE_URL } = server;

// Первый экран: кириллица + latin (loomixx / IT / пунктуация) + DM Mono шапки.
// latin-ext не preload: на / он нужен только для «₽» в FAQ второго экрана.
const FONT_PRELOAD_RE =
  /^(?:manrope-(?:cyrillic|latin)-wght-normal-.+|unbounded-(?:cyrillic|latin)-wght-normal-.+|dm-mono-latin-(?:400|500)-normal-.+)\.woff2$/;
const FONT_PRELOAD_LINK_RE =
  /\s*<link rel="preload" href="\/assets\/[^"]+\.woff2" as="font" type="font\/woff2" crossorigin\s*\/?>/g;
const LATIN_EXT_FACE_RE = /@font-face\{[^}]*latin-ext[^}]*\}/g;

const fontPreloads = fs
  .readdirSync(path.join(distDir, 'assets'))
  .filter((name) => FONT_PRELOAD_RE.test(name))
  .sort()
  .map((name) => `<link rel="preload" href="/assets/${name}" as="font" type="font/woff2" crossorigin />`)
  .join('\n    ');
if (!fontPreloads.includes('manrope-latin-wght') || !fontPreloads.includes('unbounded-latin-wght')) {
  throw new Error('prerender: нет latin woff2 для preload первого экрана');
}
const template = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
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

// Splash, cookie, FAB Люмика и слой selection-brush рисует клиент — в SSR их нет,
// а без этих узлов beasties не возьмёт их CSS в инлайн. Классы на <html> тоже ставит рантайм.
const CRITICAL_STUB = [
  '<div id="critical-stub" hidden>',
  '<!--critical-stub-->',
  '<div class="splash">',
  '<div class="splash-inner">',
  '<div class="splash-mark-wrap"><span class="splash-mark ai-brand-mark ai-brand-mark--slime">l</span></div>',
  '<div class="splash-word"><p class="blur-text"><span class="blur-text__seg">l</span></p></div>',
  '</div></div>',
  '<div class="cookie-banner">',
  '<p class="cookie-banner__text">cookie</p>',
  '<div class="cookie-banner__actions">',
  '<button type="button" class="cookie-banner__btn cookie-banner__btn--ghost">x</button>',
  '<button type="button" class="cookie-banner__btn">x</button>',
  '</div></div>',
  '<div class="ai-dock ai-dock--center ai-dock--home">',
  '<button type="button" class="ai-fab"><span class="ai-fab-disk"><span class="ai-brand-mark ai-brand-mark--slime">l</span></span></button>',
  '</div>',
  '<svg class="selection-brush-layer" aria-hidden="true"></svg>',
  '<!--/critical-stub-->',
  '</div>',
].join('');

const beasties = new Beasties({
  path: distDir,
  publicPath: '/',
  preload: 'swap',
  pruneSource: false,
  noscriptFallback: true,
  inlineFonts: true,
  preloadFonts: false,
  compress: true,
  logLevel: 'warn',
  allowRules: [/^:root$/, /^\.dark$/, /\.selection-brush-layer/],
});

function withCriticalContext(html) {
  return html
    .replace(/<html\b([^>]*)>/, '<html$1 class="splash-active dark">')
    .replace('</body>', `${CRITICAL_STUB}</body>`);
}

function removeCriticalStub(html) {
  const start = html.search(/<div id="critical-stub"/);
  if (start < 0) return html.replace(/<!--critical-stub-->[\s\S]*?<!--\/critical-stub-->/, '');
  const tag = /<\/?div\b[^>]*>/gi;
  tag.lastIndex = start;
  let depth = 0;
  let match;
  while ((match = tag.exec(html))) {
    depth += match[0].startsWith('</') ? -1 : 1;
    if (depth === 0) return html.slice(0, start) + html.slice(match.index + match[0].length);
  }
  return html;
}

function stripCriticalContext(html) {
  return removeCriticalStub(html)
    .replace(/\sclass="splash-active dark"/, '')
    .replace(/\sdata-beasties-container(?:="[^"]*")?/, '');
}

function hoistFontPreloads(html) {
  const stripped = html.replace(FONT_PRELOAD_LINK_RE, '');
  if (!/<meta name="viewport"[^>]*>/.test(stripped)) {
    throw new Error('prerender: нет viewport для вставки font preload');
  }
  return stripped.replace(/<meta name="viewport"[^>]*>/, (meta) => `${meta}\n    ${fontPreloads}`);
}

function deferLatinExtFaces(html) {
  return html.replace(/<style\b[^>]*>[\s\S]*?<\/style>/g, (block) => block.replace(LATIN_EXT_FACE_RE, ''));
}

function listHtmlFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listHtmlFiles(full));
    else if (entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

async function applyCriticalCss() {
  const files = listHtmlFiles(distDir);
  for (const file of files) {
    const original = fs.readFileSync(file, 'utf8');
    const processed = await beasties.process(withCriticalContext(original));
    fs.writeFileSync(file, hoistFontPreloads(deferLatinExtFaces(stripCriticalContext(processed))));
  }
  console.log(`prerender: critical CSS (${files.length} HTML)`);
}

for (const meta of routes) {
  const rel = meta.path === '/' ? 'index.html' : path.join(meta.path.slice(1), 'index.html');
  writePage(rel, page(meta, meta.path));
  console.log(`prerender: ${meta.path}`);
}
writePage('404.html', page(NOT_FOUND_META, '/__not-found__', { noindex: true }));
await applyCriticalCss();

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
