// Local preview: `npm install` then `npm run dev` → http://localhost:3000 (admin password: "admin" unless ADMIN_PASSWORD is set)
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
process.env.CV_DEV ||= '1'; // must be set before the API loads
const { default: handler } = await import('./api/index.js');

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json', '.mp4': 'video/mp4' };
const conf = JSON.parse(await fs.readFile('vercel.json', 'utf8'));

http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost');
  let p = u.pathname;
  for (const r of conf.redirects) {
    const re = new RegExp('^' + r.source.replace(/:\w+\(([^)]+)\)/g, '($1)').replace(/:(\w+)/g, '([^/]+)') + '$');
    if (re.test(p)) { res.writeHead(301, { Location: r.destination }); return res.end(); }
  }
  for (const r of conf.rewrites) {
    const names = [];
    const re = new RegExp('^' + r.source.replace(/:(\w+)\*/g, (_, n) => (names.push(n), '(.*)')).replace(/:(\w+)/g, (_, n) => (names.push(n), '([^/]+)')) + '$');
    const m = re.exec(p);
    if (m) {
      let dest = r.destination; names.forEach((n, i) => dest = dest.replace(':' + n + '*', m[i + 1]).replace(':' + n, m[i + 1]));
      if (dest.startsWith('/api/')) { const d = new URL(dest, 'http://localhost'); u.searchParams.forEach((v, k) => d.searchParams.set(k, v)); req.url = d.pathname + d.search; return handler(req, res); }
      p = dest; break;
    }
  }
  if (p.startsWith('/media/')) p = '/.data/' + p.slice(7);
  let f = path.join(process.cwd(), decodeURIComponent(p));
  try { if ((await fs.stat(f)).isDirectory()) f = path.join(f, 'index.html'); } catch {}
  try {
    const buf = await fs.readFile(f);
    res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); res.end(buf);
  } catch { res.writeHead(404); res.end('Not found'); }
}).listen(process.env.PORT || 3000, () => console.log('Crestovia running on http://localhost:' + (process.env.PORT || 3000)));
