// Storage layer. On Vercel it uses Vercel Blob (connect a Blob store to the project).
// Locally (no Blob credentials) it writes to the .data folder.
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Vercel Blob credentials: new projects get BLOB_STORE_ID (+ an automatic OIDC token); older ones get a
// BLOB_READ_WRITE_TOKEN (or <PREFIX>_READ_WRITE_TOKEN with a custom prefix). Either works.
const TOKEN_KEY = process.env.BLOB_READ_WRITE_TOKEN ? 'BLOB_READ_WRITE_TOKEN'
  : Object.keys(process.env).find(k => /READ_WRITE_TOKEN$/.test(k) && String(process.env[k]).startsWith('vercel_blob_rw_'));
const TOKEN = TOKEN_KEY ? process.env[TOKEN_KEY] : '';
const STORE_KEY = process.env.BLOB_STORE_ID ? 'BLOB_STORE_ID' : Object.keys(process.env).find(k => /_STORE_ID$/.test(k) && /BLOB/.test(k) && process.env[k]);
const STORE_ID = STORE_KEY ? process.env[STORE_KEY] : '';
// Disk storage (Hostinger / any Node host / local dev). Kept OUTSIDE the app folder in production so
// redeploys never wipe saved content, uploads or leads. Override with DATA_DIR.
const LOCAL_DIR = process.env.DATA_DIR || (process.env.CV_DEV ? path.join(ROOT, '.data') : path.join(os.homedir(), 'crestovia-data'));
export const dataDir = LOCAL_DIR;
const SEED = path.join(ROOT, 'data', 'seed.json');
export const usingBlob = !!(STORE_ID || TOKEN);
export const tokenName = STORE_KEY || TOKEN_KEY || null;
const NO_STORE = 'Storage is not connected. In Vercel open your project → Storage → create a Blob store → connect it to this project, then redeploy.';

let blob;
async function b() { if (!blob) blob = await import('@vercel/blob'); return blob; }
// only pass the static token when OIDC isn't available; otherwise the SDK signs requests itself
const auth = () => (STORE_ID ? (STORE_KEY !== 'BLOB_STORE_ID' ? { storeId: STORE_ID } : {}) : { token: TOKEN });

// public store → files are served straight from Blob; private store → served through /media/...
let access = process.env.BLOB_ACCESS || null;
async function putBlob(name, body, contentType, cacheSeconds) {
  const { put } = await b();
  const opts = a => ({ ...auth(), access: a, addRandomSuffix: false, allowOverwrite: true, contentType, cacheControlMaxAge: cacheSeconds ?? 31536000 });
  if (access) return put(name, body, opts(access));
  try { const r = await put(name, body, opts('public')); access = 'public'; return r; }
  catch (e) {
    if (!/private|access/i.test(e.message || '')) throw e;
    const r = await put(name, body, opts('private')); access = 'private'; return r;
  }
}

async function putFile(name, body, contentType, cacheSeconds) {
  if (!usingBlob && process.env.VERCEL) throw new Error(NO_STORE);
  if (!usingBlob) {
    const p = path.join(LOCAL_DIR, name);
    await fs.mkdir(path.dirname(p), { recursive: true });
    await fs.writeFile(p, body);
    return '/media/' + name; // served by dev server
  }
  const r = await putBlob(name, body, contentType, cacheSeconds);
  return access === 'private' ? '/media/' + name.replace(/^media\//, '') : r.url;
}

async function readBuf(name, fresh) {
  if (!usingBlob) {
    try { return { buf: await fs.readFile(path.join(LOCAL_DIR, name)) }; } catch { return null; }
  }
  const { get } = await b();
  for (const a of access ? [access] : ['public', 'private']) {
    try {
      const r = await get(name, { ...auth(), access: a, useCache: !fresh });
      if (!r || r.statusCode !== 200 || !r.stream) continue;
      access ||= a;
      return { buf: Buffer.from(await new Response(r.stream).arrayBuffer()), type: r.blob?.contentType };
    } catch { /* not found, or the other access type */ }
  }
  return null;
}
async function readText(name, fresh) { const r = await readBuf(name, fresh); return r ? r.buf.toString('utf8') : null; }
export async function readMedia(name) {
  if (!/^media\/[\w.\-]+$/.test(name)) return null;
  return readBuf(name, false);
}

async function listFiles(prefix) {
  if (!usingBlob && process.env.VERCEL) return [];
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
    const r = await list({ ...auth(), prefix, cursor, limit: 1000 });
    out = out.concat(r.blobs); cursor = r.cursor;
  } while (cursor);
  return out;
}

async function removeFiles(names) {
  if (!names.length) return;
  if (!usingBlob) { for (const n of names) await fs.rm(path.join(LOCAL_DIR, n), { force: true }); return; }
  const { del } = await b();
  await del(names, auth());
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
