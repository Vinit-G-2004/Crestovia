// Storage layer. On Vercel it uses Vercel Blob (connect a Blob store to the project).
// Locally (no BLOB_READ_WRITE_TOKEN) it writes to the .data folder.
import fs from 'node:fs/promises';
import path from 'node:path';

const TOKEN = process.env.BLOB_READ_WRITE_TOKEN;
const LOCAL_DIR = path.join(process.cwd(), '.data');
const SEED = path.join(process.cwd(), 'data', 'seed.json');
export const usingBlob = !!TOKEN;

let blob;
async function b() { if (!blob) blob = await import('@vercel/blob'); return blob; }

// Public base URL of the Blob store, derived from the token (vercel_blob_rw_<storeId>_<secret>)
function blobBase() {
  if (process.env.BLOB_BASE_URL) return process.env.BLOB_BASE_URL.replace(/\/$/, '');
  const id = (TOKEN || '').split('_')[3];
  return `https://${id.toLowerCase()}.public.blob.vercel-storage.com`;
}

async function putFile(name, body, contentType, cacheSeconds) {
  if (!usingBlob) {
    const p = path.join(LOCAL_DIR, name);
    await fs.mkdir(path.dirname(p), { recursive: true });
    await fs.writeFile(p, body);
    return '/media/' + name; // served by dev server
  }
  const { put } = await b();
  const r = await put(name, body, {
    access: 'public', addRandomSuffix: false, allowOverwrite: true,
    contentType, cacheControlMaxAge: cacheSeconds ?? 31536000
  });
  return r.url;
}

async function readText(name, fresh) {
  if (!usingBlob) {
    try { return await fs.readFile(path.join(LOCAL_DIR, name), 'utf8'); } catch { return null; }
  }
  let url = `${blobBase()}/${name}`;
  if (fresh) {
    const { head } = await b();
    try { const h = await head(url); url = h.url + '?v=' + Date.now(); } catch { return null; }
  }
  const r = await fetch(url, { cache: 'no-store' });
  return r.ok ? r.text() : null;
}

async function listFiles(prefix) {
  if (!usingBlob) {
    const dir = path.join(LOCAL_DIR, prefix);
    try {
      const names = await fs.readdir(dir);
      const out = [];
      for (const n of names) {
        const st = await fs.stat(path.join(dir, n));
        out.push({ pathname: prefix + n, url: '/media/' + prefix + n, uploadedAt: st.mtime.toISOString(), size: st.size });
      }
      return out;
    } catch { return []; }
  }
  const { list } = await b();
  let cursor, out = [];
  do {
    const r = await list({ prefix, cursor, limit: 1000 });
    out = out.concat(r.blobs); cursor = r.cursor;
  } while (cursor);
  return out;
}

async function removeFiles(names) {
  if (!names.length) return;
  if (!usingBlob) { for (const n of names) await fs.rm(path.join(LOCAL_DIR, n), { force: true }); return; }
  const { del } = await b();
  await del(names.map(n => n.startsWith('http') ? n : `${blobBase()}/${n}`));
}

// ---------- content ----------
export async function getContent({ fresh = false } = {}) {
  if (fresh && usingBlob) {
    // history files have unique names, so they are never served stale from the CDN
    const latest = (await listHistory())[0];
    if (latest) { try { return await readHistory(latest.name); } catch {} }
  }
  const t = await readText('content/current.json', fresh);
  if (t) { try { return JSON.parse(t); } catch {} }
  return JSON.parse(await fs.readFile(SEED, 'utf8'));
}

export async function saveContent(data) {
  data.updatedAt = new Date().toISOString();
  const json = JSON.stringify(data);
  await putFile('content/current.json', json, 'application/json', 60);
  const stamp = data.updatedAt.replace(/[:.]/g, '-');
  await putFile(`history/${stamp}.json`, json, 'application/json');
  // keep the 30 most recent versions
  const hist = (await listFiles('history/')).sort((a, b) => a.pathname < b.pathname ? 1 : -1);
  await removeFiles(hist.slice(30).map(h => h.pathname));
  return data.updatedAt;
}

export async function listHistory() {
  return (await listFiles('history/')).map(h => ({ name: h.pathname, size: h.size, at: h.uploadedAt }))
    .sort((a, b) => a.name < b.name ? 1 : -1);
}
export async function readHistory(name) {
  if (!/^history\/[\w-]+\.json$/.test(name)) throw new Error('bad name');
  return JSON.parse(await readText(name));
}

// ---------- media ----------
export async function saveMedia(filename, buf, contentType) {
  const safe = filename.toLowerCase().replace(/[^a-z0-9.\-]+/g, '-').replace(/-+/g, '-').slice(-60);
  return putFile(`media/${Date.now().toString(36)}-${safe}`, buf, contentType);
}

// ---------- leads ----------
export async function saveLead(lead) {
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  lead.id = id; lead.at = new Date().toISOString(); lead.status = 'new';
  await putFile(`leads/${id}.json`, JSON.stringify(lead), 'application/json', 60);
  return lead;
}
export async function listLeads() {
  const files = await listFiles('leads/');
  const out = await Promise.all(files.map(async f => {
    const t = await readText(f.pathname, true);
    try { return JSON.parse(t); } catch { return null; }
  }));
  return out.filter(Boolean).sort((a, b) => a.at < b.at ? 1 : -1);
}
export async function updateLead(id, patch) {
  if (!/^\w+$/.test(id)) throw new Error('bad id');
  const t = await readText(`leads/${id}.json`, true);
  if (!t) throw new Error('not found');
  const lead = { ...JSON.parse(t), ...patch, id };
  await putFile(`leads/${id}.json`, JSON.stringify(lead), 'application/json', 60);
  return lead;
}
export async function deleteLead(id) {
  if (!/^\w+$/.test(id)) throw new Error('bad id');
  await removeFiles([`leads/${id}.json`]);
}
