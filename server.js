// Production server for Hostinger (or any Node.js host): `npm start`.
// Serves the website, admin panel and API from one process, using the same routes as vercel.json.
import http from 'node:http';
import { readFileSync } from "node:fs";
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import handler from './api/index.js';
import { dataDir } from './lib/store.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const conf = JSON.parse(readFileSync(path.join(ROOT, "vercel.json"), 'utf8'));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.json': 'application/json', '.mp4': 'video/mp4', '.webm': 'video/webm', '.pdf': 'application/pdf' };
// only these folders are ever served as files — code, data and settings stay private
const PUBLIC = ['/assets/', '/admin/'];

const toRe = src => {
  const names = [];
  const re = '^' + src.replace(/:(\w+)\(([^)]+)\)/g, (_, n, alt) => (names.push(n), `(${alt})`))
    .replace(/:(\w+)\*/g, (_, n) => (names.push(n), '(.*)'))
    .replace(/:(\w+)/g, (_, n) => (names.push(n), '([^/]+)')) + '$';
  return { re: new RegExp(re), names };
};
const fill = (dest, names, m) => names.reduce((d, n, i) => d.replace(':' + n + '*', m[i + 1]).replace(':' + n, m[i + 1]), dest);
const redirects = conf.redirects.map(r => ({ ...r, ...toRe(r.source) }));
const rewrites = conf.rewrites.map(r => ({ ...r, ...toRe(r.source) }));

async function sendFile(res, file, cache) {
  try {
    const st = await fs.stat(file); if (!st.isFile()) throw 0;
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff' });
    res.end(await fs.readFile(file)); return true;
  } catch { return false; }
}

http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, 'http://localhost');
    let p = decodeURIComponent(u.pathname);
    if (p.includes('..')) { res.writeHead(400); return res.end(); }
    for (const r of redirects) { const m = r.re.exec(p); if (m) { res.writeHead(r.permanent ? 301 : 302, { Location: fill(r.destination, r.names, m) }); return res.end(); } }
    // uploaded files live in the data folder
    if (p.startsWith('/media/')) {
      if (await sendFile(res, path.join(dataDir, 'media', p.slice(7).replace(/^media\//, '')), 'public, max-age=31536000, immutable')) return;
    }
    for (const r of rewrites) {
      const m = r.re.exec(p); if (!m) continue;
      const dest = fill(r.destination, r.names, m);
      if (dest.startsWith('/api/')) { const d = new URL(dest, 'http://localhost'); u.searchParams.forEach((v, k) => d.searchParams.set(k, v)); req.url = d.pathname + d.search; return handler(req, res); }
      p = dest; break;
    }
    if (PUBLIC.some(d => p.startsWith(d))) {
      const f = path.join(ROOT, p.endsWith('/') ? p + 'index.html' : p);
      const headers = p.startsWith('/admin/') ? 'no-cache' : 'public, max-age=86400';
      if (p.startsWith('/admin/')) res.setHeader('X-Robots-Tag', 'noindex');
      if (await sendFile(res, f, headers)) return;
    }
    if (p === '/favicon.ico' && await sendFile(res, path.join(ROOT, 'assets/favicon.png'), 'public, max-age=86400')) return;
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end('<!doctype html><meta charset="utf-8"><title>Not found</title><p style="font-family:sans-serif;padding:40px">Page not found. <a href="/">Go to the homepage</a></p>');
  } catch (e) { console.error(e); if (!res.headersSent) res.writeHead(500); res.end('Server error'); }
}).listen(process.env.PORT || 3000, () => console.log(`Crestovia live on port ${process.env.PORT || 3000} · data folder: ${dataDir}`));
