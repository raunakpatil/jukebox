// Run before publishing: npm run ready
// 1. Every script gets its own fingerprint in its address, so a visitor never has half of the old site and half of the new one.
// 2. Every record gets a small page of its own, so a shared link shows that song's name and picture.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const docs = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs');
const SITE = 'https://raunakpatil.com/jukebox/';
const read = (f) => readFileSync(path.join(docs, f), 'utf8').replace(/\r\n/g, '\n');
const print = (f) => `${f}?v=${createHash('sha256').update(read(f)).digest('hex').slice(0, 10)}`;
const safe = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); // the same as in app.js

const imports = { three: './vendor/three.module.js' };
for (const f of readdirSync(docs).filter((f) => f.endsWith('.js')).sort()) imports[`./${f}`] = `./${print(f)}`;
let page = read('index.html');
const swap = (what, to) => { if (!what.test(page)) throw new Error(`index.html has no ${what}`); page = page.replace(what, to); };
swap(/<script type="importmap">.*?<\/script>/s, `<script type="importmap">${JSON.stringify({ imports })}</script>`);
swap(/src="app\.js[^"]*"/, `src="${print('app.js')}"`);
swap(/href="style\.css[^"]*"/, `href="${print('style.css')}"`);
writeFileSync(path.join(docs, 'index.html'), page);

const songs = JSON.parse(read('songs.json'));
for (const { title, artist, about } of songs) {
  const name = slug(title);
  const picture = existsSync(path.join(docs, 'share', `${name}.jpg`)) ? `share/${name}.jpg` : 'share.jpg';
  if (picture === 'share.jpg') console.warn(`${title}: no picture in docs/share yet, using the usual one`);
  const head = safe(`${title} · ${artist}`);
  mkdirSync(path.join(docs, name), { recursive: true });
  writeFileSync(path.join(docs, name, 'index.html'), `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${head} · Jukebox</title>
<meta name="description" content="${safe(about ?? '')}">
<meta property="og:title" content="${head}">
<meta property="og:description" content="${safe(about ?? '')}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Jukebox">
<meta property="og:url" content="${SITE}${name}/">
<meta property="og:image" content="${SITE}${picture}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${safe(about ?? '')}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="../icon.svg" type="image/svg+xml">
<style>body { margin: 0; background: #05040a; color: #8389a3; font: 13px monospace; display: grid; place-items: center; height: 100vh; } a { color: inherit; }</style>
<script>location.replace('../#${name}');</script>
<a href="../#${name}">${head}</a>
</html>
`);
}
console.log(`${Object.keys(imports).length - 1} scripts stamped, ${songs.length} song pages written.`);
