// One serverless function that routes every /api/* request (keeps you well under Vercel's function limit).
import fs from 'node:fs/promises';
import path from 'node:path';
import { marked } from 'marked';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
import * as store from '../lib/store.js';
import { checkPassword, makeCookie, clearCookie, isAuthed, requireAuth, send, readBody } from '../lib/auth.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tries = new Map(); // simple login throttle per instance

export default async function handler(req, res) {
  const url = new URL(req.url, 'http://x');
  const route = (url.searchParams.get('route') || url.pathname.replace(/^\/api\/?/, '')).replace(/\/$/, '');
  try {
    switch (`${req.method} ${route}`) {
      case 'GET content': {
        const data = await store.getContent();
        return send(res, 200, publicView(data), { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=86400' });
      }
      case 'GET admin/content': {
        if (!requireAuth(req, res)) return;
        return send(res, 200, await store.getContent({ fresh: true }), { 'Cache-Control': 'no-store' });
      }
      case 'PUT admin/content': {
        if (!requireAuth(req, res)) return;
        const body = await readBody(req);
        if (!body || !body.settings) return send(res, 400, { error: 'Invalid content' });
        const at = await store.saveContent(body);
        return send(res, 200, { ok: true, updatedAt: at });
      }
      case 'POST login': {
        const ip = req.headers['x-forwarded-for'] || 'x';
        const t = tries.get(ip) || { n: 0, at: Date.now() };
        if (Date.now() - t.at > 15 * 60e3) { t.n = 0; t.at = Date.now(); }
        if (t.n >= 8) return send(res, 429, { error: 'Too many attempts. Try again in 15 minutes.' });
        const { password } = await readBody(req);
        if (!checkPassword(password)) { t.n++; tries.set(ip, t); return send(res, 401, { error: 'Wrong password' }); }
        tries.delete(ip);
        return send(res, 200, { ok: true }, { 'Set-Cookie': makeCookie() });
      }
      case 'POST logout': return send(res, 200, { ok: true }, { 'Set-Cookie': clearCookie });
      case 'GET me': return send(res, 200, { authed: isAuthed(req), storage: store.usingBlob ? 'blob' : (process.env.VERCEL ? 'missing' : process.env.CV_DEV ? 'local' : 'disk'), tokenName: store.tokenName, passwordSet: !!process.env.ADMIN_PASSWORD || !process.env.VERCEL }, { 'Cache-Control': 'no-store' });
      case 'POST admin/upload': {
        if (!requireAuth(req, res)) return;
        const name = url.searchParams.get('name') || 'file';
        const type = url.searchParams.get('type') || 'application/octet-stream';
        const buf = await readBody(req, 4.4e6);
        const u = await store.saveMedia(name, buf, type);
        return send(res, 200, { url: u });
      }
      case 'POST admin/import-image': {
        // copies an image from an outside URL (e.g. the old website) into your own storage
        if (!requireAuth(req, res)) return;
        const { src } = await readBody(req);
        const r = await fetch(src);
        if (!r.ok) return send(res, 400, { error: `Could not download (${r.status})` });
        const type = r.headers.get('content-type') || 'image/jpeg';
        const buf = Buffer.from(await r.arrayBuffer());
        const name = decodeURIComponent(new URL(src).pathname.split('/').pop() || 'image');
        return send(res, 200, { url: await store.saveMedia(name, buf, type) });
      }
      case 'GET admin/history': {
        if (!requireAuth(req, res)) return;
        return send(res, 200, await store.listHistory(), { 'Cache-Control': 'no-store' });
      }
      case 'GET admin/history-item': {
        if (!requireAuth(req, res)) return;
        return send(res, 200, await store.readHistory(url.searchParams.get('name')), { 'Cache-Control': 'no-store' });
      }
      case 'POST lead': {
        const b = await readBody(req, 2e4);
        if (b.website) return send(res, 200, { ok: true }); // honeypot
        const lead = {};
        for (const k of ['name', 'email', 'phone', 'service', 'company', 'budget', 'message', 'page']) lead[k] = String(b[k] || '').slice(0, 2000);
        if (!lead.name || !(lead.email || lead.phone)) return send(res, 400, { error: 'Please add your name and a phone number or email.' });
        const saved = await store.saveLead(lead);
        const { settings } = await store.getContent();
        if (settings.leadWebhook) {
          try { await fetch(settings.leadWebhook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(saved) }); } catch {}
        }
        return send(res, 200, { ok: true });
      }
      case 'GET admin/leads': {
        if (!requireAuth(req, res)) return;
        return send(res, 200, await store.listLeads(), { 'Cache-Control': 'no-store' });
      }
      case 'PATCH admin/leads': {
        if (!requireAuth(req, res)) return;
        const { id, ...patch } = await readBody(req);
        return send(res, 200, await store.updateLead(id, { status: patch.status, note: patch.note }));
      }
      case 'DELETE admin/leads': {
        if (!requireAuth(req, res)) return;
        await store.deleteLead(url.searchParams.get('id'));
        return send(res, 200, { ok: true });
      }
      case 'GET media': {
        // only used when the Blob store is private: streams the file to visitors
        const f = await store.readMedia('media/' + (url.searchParams.get('p') || ''));
        if (!f) { res.statusCode = 404; return res.end('Not found'); }
        res.setHeader('Content-Type', f.type || 'application/octet-stream');
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        return res.end(f.buf);
      }
      case 'GET home': return renderHome(req, res);
      case 'GET blog': return renderPost(req, res, url.searchParams.get('slug'));
      case 'GET sitemap': return renderSitemap(req, res);
      case 'GET robots': {
        const { settings } = await store.getContent();
        res.setHeader('Content-Type', 'text/plain');
        return res.end(`User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: ${settings.siteUrl}/sitemap.xml\n`);
      }
      default: return send(res, 404, { error: 'Not found' });
    }
  } catch (e) {
    console.error(e);
    return send(res, 500, { error: e.message || 'Server error' });
  }
}

// strip private settings before sending to visitors
function publicView(d) {
  const { leadWebhook, ...settings } = d.settings;
  return {
    ...d, settings,
    posts: (d.posts || []).filter(p => p.published !== false),
    caseStudies: (d.caseStudies || []).filter(c => c.visible !== false),
    clients: (d.clients || []).filter(c => c.visible !== false),
    videos: (d.videos || []).filter(v => v.visible !== false)
  };
}

async function template(name) {
  return fs.readFile(path.join(ROOT, name), 'utf8');
}

function headTags(s, { title, description, image, url, type = 'website' }) {
  const img = image?.startsWith('http') ? image : s.siteUrl + (image || s.ogImage);
  let t = `<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="${type}"><meta property="og:site_name" content="${esc(s.siteName)}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}"><meta property="og:image" content="${esc(img)}"><meta property="og:locale" content="en_IN">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}"><meta name="twitter:image" content="${esc(img)}">`;
  if (s.googleVerification) t += `\n<meta name="google-site-verification" content="${esc(s.googleVerification)}">`;
  if (s.ga4Id) t += `\n<script async src="https://www.googletagmanager.com/gtag/js?id=${esc(s.ga4Id)}"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${esc(s.ga4Id)}');</script>`;
  if (s.metaPixelId) t += `\n<script>!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${esc(s.metaPixelId)}');fbq('track','PageView');</script>`;
  return t;
}

const json = o => JSON.stringify(o).replace(/</g, '\\u003c');

async function renderHome(req, res) {
  const data = publicView(await store.getContent());
  const s = data.settings;
  let html = await template('site.html');
  const ld = [{
    '@context': 'https://schema.org', '@type': 'ProfessionalService', name: s.siteName, url: s.siteUrl,
    logo: s.siteUrl + '/assets/logo.png', email: s.email, telephone: s.phone,
    address: { '@type': 'PostalAddress', streetAddress: s.address, addressLocality: 'Pune', addressRegion: 'Maharashtra', addressCountry: 'IN' },
    sameAs: [s.instagram, s.linkedin, s.facebook, s.youtube].filter(Boolean)
  }, {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: (data.faqs || []).map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } }))
  }];
  html = html.replace(/<!--HEAD-->[\s\S]*?<!--\/HEAD-->/, headTags(s, { title: s.metaTitle, description: s.metaDescription, url: s.siteUrl + '/' }) +
    `\n<script type="application/ld+json">${json(ld)}</script>`)
    .replace('<!--DATA-->', `<script id="cv-data" type="application/json">${json(data)}</script>`);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=86400');
  res.end(html);
}

async function renderPost(req, res, slug) {
  const data = publicView(await store.getContent());
  const s = data.settings;
  const p = data.posts.find(x => x.slug === slug);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  if (!p) { res.statusCode = 404; return res.end(`<!doctype html><meta charset="utf-8"><title>Not found</title><p style="font-family:sans-serif;padding:40px">Article not found. <a href="/#blogs">See all articles</a></p>`); }
  const url = `${s.siteUrl}/blog/${p.slug}`;
  const more = data.posts.filter(x => x.slug !== slug).slice(0, 3);
  const ld = { '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.title, datePublished: p.date, author: { '@type': 'Organization', name: p.author || s.siteName }, image: p.cover || undefined, publisher: { '@type': 'Organization', name: s.siteName, logo: { '@type': 'ImageObject', url: s.siteUrl + '/assets/logo.png' } }, mainEntityOfPage: url, description: p.excerpt };
  const wa = `https://wa.me/${s.whatsappNumber}?text=${encodeURIComponent(s.whatsappMessage)}`;
  let html = await template('blog.html');
  html = html.replace(/<!--HEAD-->[\s\S]*?<!--\/HEAD-->/, headTags(s, { title: `${p.title} | ${s.siteName}`, description: p.excerpt, image: p.cover, url, type: 'article' }) + `\n<script type="application/ld+json">${json(ld)}</script>`)
    .replaceAll('{{category}}', esc(p.category)).replaceAll('{{title}}', esc(p.title))
    .replace('{{meta}}', esc(`${p.author || 'Crestovia Team'} · ${p.date}`))
    .replace('{{cover}}', p.cover ? `<img class="cover" src="${esc(p.cover)}" alt="${esc(p.title)}">` : '')
    .replace('{{body}}', marked.parse(p.body || ''))
    .replace('{{more}}', more.map(m => `<a href="/blog/${esc(m.slug)}"><small>${esc(m.category)}</small><b>${esc(m.title)}</b></a>`).join(''))
    .replaceAll('{{wa}}', esc(wa)).replaceAll('{{phone}}', esc(s.phone));
  res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=86400');
  res.end(html);
}

async function renderSitemap(req, res) {
  const data = publicView(await store.getContent());
  const base = data.settings.siteUrl;
  const urls = [`<url><loc>${base}/</loc><changefreq>weekly</changefreq><priority>1.0</priority></url>`]
    .concat(data.posts.map(p => `<url><loc>${base}/blog/${esc(p.slug)}</loc><lastmod>${esc(p.date)}</lastmod></url>`));
  res.setHeader('Content-Type', 'application/xml');
  res.setHeader('Cache-Control', 'public, s-maxage=3600');
  res.end(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>`);
}
