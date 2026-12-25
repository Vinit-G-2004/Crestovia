import crypto from 'node:crypto';

// the 'admin' fallback exists only for `npm run dev` on your own computer
const PASS = process.env.ADMIN_PASSWORD || (process.env.CV_DEV ? 'admin' : '');
const SECRET = process.env.ADMIN_SECRET || crypto.createHash('sha256').update('crestovia:' + PASS).digest('hex');
const DAYS = 7;

function sign(payload) {
  return crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
}

export function checkPassword(p) {
  if (!PASS) return false;
  const a = Buffer.from(String(p || '')), b = Buffer.from(PASS);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function makeCookie() {
  const exp = Date.now() + DAYS * 864e5;
  const token = `${exp}.${sign(String(exp))}`;
  const secure = process.env.CV_DEV ? '' : '; Secure';
  return `cv_admin=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${DAYS * 86400}${secure}`;
}
export const clearCookie = 'cv_admin=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0';

export function isAuthed(req) {
  const m = /(?:^|;\s*)cv_admin=([^;]+)/.exec(req.headers.cookie || '');
  if (!m) return false;
  const [exp, sig] = m[1].split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const good = sign(exp);
  return sig.length === good.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good));
}

export function requireAuth(req, res) {
  if (isAuthed(req)) return true;
  send(res, 401, { error: 'Please sign in again.' });
  return false;
}

export function send(res, status, data, headers = {}) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  res.end(JSON.stringify(data));
}

export async function readBody(req, limit = 5e6) {
  if (Buffer.isBuffer(req.body)) return req.body; // Vercel pre-parsed binary
  if (req.body !== undefined && req.body !== null && req.body !== '') {
    return typeof req.body === 'string' ? JSON.parse(req.body) : req.body; // Vercel pre-parsed JSON
  }
  const chunks = []; let size = 0;
  for await (const c of req) { size += c.length; if (size > limit) throw new Error('Body too large'); chunks.push(c); }
  const buf = Buffer.concat(chunks);
  if ((req.headers['content-type'] || '').includes('application/json')) return JSON.parse(buf.toString() || '{}');
  return buf;
}
