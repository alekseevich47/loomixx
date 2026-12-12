// Пререндер одностраничного резюме в статический HTML.
// Запускается после `vite build` (клиент) и `vite build --ssr` (dist/server).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(root, 'dist/public');
const serverDir = path.join(root, 'dist/server');

const server = await import(pathToFileURL(path.join(serverDir, 'entry-server.js')).href);
const { render } = server;

const templatePath = path.join(distDir, 'index.html');
const template = fs.readFileSync(templatePath, 'utf8');
const ROOT_DIV = '<div id="root"></div>';
if (!template.includes(ROOT_DIV)) {
  throw new Error('prerender: в index.html нет пустого #root');
}

// React 19 при SSR может вставить <link rel="preload"> перед деревом — убираем,
// чтобы не дублировать preload из <head> внутри #root.
const body = String(render()).replace(/<link\b[^>]*\brel=["']preload["'][^>]*>/gi, '');
const html = template.replace(ROOT_DIV, () => `<div id="root">${body}</div>`);
fs.writeFileSync(templatePath, html);
console.log('prerender: / (resume.loomixx.ru)');

fs.rmSync(serverDir, { recursive: true, force: true });
