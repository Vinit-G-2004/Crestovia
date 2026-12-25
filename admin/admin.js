/* Crestovia admin panel */
(() => {
'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slugify = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 80);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const igId = u => { const m = String(u || '').match(/instagram\.com\/(?:[\w.]+\/)?(?:reel|reels|p|tv)\/([\w-]+)/); return m ? m[1] : ''; };
const vidOk = u => !!(igId(u) || ytId(u));
const ytId = u => { const m = String(u || '').match(/(?:shorts\/|youtu\.be\/|v=|embed\/|live\/)([\w-]{11})/); return m ? m[1] : (/^[\w-]{11}$/.test(String(u).trim()) ? String(u).trim() : ''); };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

let data = null, saved = '', leads = [], tab = 'dashboard', storage = 'local';

async function api(path, opt = {}) {
  const r = await fetch('/api/' + path, { credentials: 'same-origin', ...opt });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && path !== 'login') { showLogin(); throw new Error('Signed out'); }
  if (!r.ok) throw new Error(j.error || 'Request failed');
  return j;
}
function toast(msg, bad) { const t = $('#toast'); t.textContent = msg; t.className = 'toast show' + (bad ? ' bad' : ''); clearTimeout(t._h); t._h = setTimeout(() => t.className = 'toast', 3200); }
const dirty = () => JSON.stringify(data) !== saved;
function markDirty() { const d = dirty(); $('#dirty').hidden = !d; $('#publish').disabled = !d; }
addEventListener('beforeunload', e => { if (data && dirty()) { e.preventDefault(); e.returnValue = ''; } });

/* ---------- auth ---------- */
function showLogin() { $('#app').hidden = true; $('#login').hidden = false; $('#pw').focus(); }
$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault(); $('#loginMsg').textContent = '';
  try { await api('login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: $('#pw').value }) }); $('#pw').value = ''; boot(); }
  catch (err) { $('#loginMsg').textContent = err.message; }
});
$('#logout').addEventListener('click', async () => { if (dirty() && !confirm('You have unpublished changes. Sign out anyway?')) return; await api('logout', { method: 'POST' }); location.reload(); });

async function boot() {
  const me = await api('me'); storage = me.storage;
  if (!me.authed) return showLogin();
  data = await api('admin/content'); saved = JSON.stringify(data);
  for (const k of ['services', 'industries', 'clients', 'caseStudies', 'videos', 'posts', 'faqs', 'stats']) data[k] ||= [];
  data.about ||= {}; data.settings.sections ||= {};
  $('#login').hidden = true; $('#app').hidden = false;
  try { leads = await api('admin/leads'); } catch { leads = []; }
  go(location.hash.slice(1) || 'dashboard');
}
$('#publish').addEventListener('click', async () => {
  const b = $('#publish'); b.disabled = true; b.textContent = 'Publishing…';
  try { await api('admin/content', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }); saved = JSON.stringify(data); toast('Published. Your site updates within about a minute.'); }
  catch (e) { toast(e.message, true); }
  b.textContent = 'Publish changes'; markDirty();
});

/* ---------- schemas ---------- */
const ICONS = ['building', 'target', 'search', 'chat', 'pen', 'play', 'spark', 'code', 'phone', 'chart'];
const indOpts = () => data.industries.map(i => [i.id, i.title]);
const F = {
  services: [['title', 'Title', 'text'], ['id', 'URL id', 'slug', { from: 'title' }], ['icon', 'Icon', 'select', { options: () => ICONS.map(i => [i, i]) }], ['summary', 'Card text', 'textarea', { full: 1 }], ['detail', 'Detail (shown when opened)', 'textarea', { full: 1 }], ['points', 'What you get', 'text', { full: 1, help: 'Separate with commas' }]],
  industries: [['title', 'Industry name', 'text'], ['id', 'URL id', 'slug', { from: 'title' }], ['summary', 'Description', 'textarea', { full: 1 }], ['visible', 'Show on website', 'bool', { def: true }]],
  clients: [['name', 'Client name', 'text'], ['industry', 'Industry', 'select', { options: indOpts }], ['logo', 'Logo', 'image', { full: 1, help: 'PNG with transparent background works best' }], ['url', 'Website (optional)', 'text', { full: 1 }], ['visible', 'Show on website', 'bool', { def: true }]],
  caseStudies: [['title', 'Project title', 'text'], ['id', 'URL id', 'slug', { from: 'title' }], ['client', 'Client', 'text'], ['industry', 'Industry', 'select', { options: indOpts }], ['location', 'Location', 'text'], ['tags', 'Tags', 'text', { help: 'Separate with commas' }], ['image', 'Cover image', 'image', { full: 1 }], ['summary', 'Card summary', 'textarea', { full: 1 }], ['metrics', 'Results', 'pairs', { full: 1, a: 'Number', b: 'Label', help: 'e.g. 1,700 → Leads generated' }], ['challenge', 'The challenge', 'textarea', { full: 1 }], ['solution', 'What we did', 'textarea', { full: 1 }], ['body', 'Full story (optional)', 'md', { full: 1 }], ['featured', 'Featured (shows first)', 'bool'], ['visible', 'Show on website', 'bool', { def: true }]],
  videos: [['url', 'Instagram Reel or YouTube Shorts link', 'yt', { full: 1 }], ['title', 'Title', 'text', { full: 1 }], ['cover', 'Cover image (recommended for Instagram)', 'image', { full: 1, help: 'Instagram does not share thumbnails, so upload a screenshot of the reel’s first frame (9:16). YouTube thumbnails are added automatically.' }], ['category', 'Category', 'text', { help: 'e.g. Real Estate, Reels, Client stories — creates filter buttons' }], ['visible', 'Show on website', 'bool', { def: true }]],
  posts: [['title', 'Title', 'text', { full: 1 }], ['slug', 'URL slug', 'slug', { from: 'title', help: 'crestovia.in/blog/…' }], ['category', 'Category', 'text'], ['date', 'Date', 'date'], ['author', 'Author', 'text'], ['cover', 'Cover image', 'image', { full: 1 }], ['excerpt', 'Excerpt / meta description', 'textarea', { full: 1, help: 'About 150 characters — used by Google' }], ['body', 'Article', 'md', { full: 1 }], ['published', 'Published', 'bool', { def: true }]],
  faqs: [['q', 'Question', 'text', { full: 1 }], ['a', 'Answer', 'textarea', { full: 1 }]],
  stats: [['value', 'Number', 'text'], ['label', 'Label', 'text']]
};
const COLS = {
  services: { label: 'Services', one: 'service', title: x => x.title, sub: x => x.summary, icon: 1 },
  industries: { label: 'Industries', one: 'industry', title: x => x.title, sub: x => `${data.clients.filter(c => c.industry === x.id).length} clients · ${x.summary || ''}`, hidden: x => x.visible === false },
  clients: { label: 'Clients', one: 'client', title: x => x.name, sub: x => data.industries.find(i => i.id === x.industry)?.title || 'No industry', thumb: x => x.logo, hidden: x => x.visible === false, filter: 'industry' },
  caseStudies: { label: 'Case studies', one: 'case study', title: x => x.title, sub: x => x.summary, thumb: x => x.image, hidden: x => x.visible === false, star: x => x.featured },
  videos: { label: 'Videos', one: 'video', title: x => x.title || '(untitled)', sub: x => [x.category, x.url].filter(Boolean).join(' · '), thumb: x => x.cover || (ytId(x.url) && !igId(x.url) ? `https://i.ytimg.com/vi/${ytId(x.url)}/hqdefault.jpg` : ''), v: 1, hidden: x => x.visible === false },
  posts: { label: 'Blog posts', one: 'post', title: x => x.title, sub: x => `${x.date || ''} · ${x.category || ''} · /blog/${x.slug || ''}`, thumb: x => x.cover, hidden: x => x.published === false, hiddenLabel: 'Draft', sort: (a, b) => (a.date < b.date ? 1 : -1) },
  faqs: { label: 'FAQs', one: 'question', title: x => x.q, sub: x => x.a },
  stats: { label: 'Hero stats', one: 'stat', title: x => x.value, sub: x => x.label }
};
const SETTINGS = [
  ['Brand & hero', [['siteName', 'Brand name'], ['heroTitle', 'Hero headline', 'text', { help: 'Splits onto two lines automatically' }], ['heroSubtitle', 'Hero paragraph', 'textarea', { full: 1 }], ['heroRotating', '“We specialize in” words', 'text', { full: 1, help: 'Separate with commas' }], ['heroCtaText', 'Main button text'], ['heroVideo', 'Hero background video (optional)', 'video', { help: 'An .mp4 link, an upload under 4 MB, or a YouTube link. Leave empty to show the 3D growth chart.' }], ['footerText', 'Footer text', 'textarea', { full: 1 }]]],
  ['Contact details', [['phone', 'Phone (display)'], ['email', 'Email'], ['address', 'Address'], ['hours', 'Business hours'], ['mapUrl', 'Google Maps link', 'text', { full: 1 }]]],
  ['WhatsApp', [['whatsappNumber', 'WhatsApp number', 'text', { help: 'Country code + number, digits only. e.g. 918830815380' }], ['whatsappLabel', 'Button label'], ['whatsappMessage', 'Pre-filled message', 'textarea', { full: 1 }], ['whatsappFloat', 'Show floating WhatsApp button', 'bool']]],
  ['Leads', [['leadWebhook', 'Send each new lead to a webhook (optional)', 'text', { full: 1, help: 'Paste a Zapier / Make / CRM / Google Apps Script webhook URL to forward enquiries automatically. Kept private.' }]], { root: [['contactServices', 'Service options in the form', 'text', { full: 1, help: 'Separate with commas' }], ['budgets', 'Budget options in the form', 'text', { full: 1, help: 'Separate with commas' }]] }],
  ['Social links', [['instagram', 'Instagram'], ['linkedin', 'LinkedIn'], ['facebook', 'Facebook'], ['youtube', 'YouTube channel']]],
  ['SEO & tracking', [['metaTitle', 'Page title (Google)', 'text', { full: 1 }], ['metaDescription', 'Meta description', 'textarea', { full: 1 }], ['siteUrl', 'Website address', 'text', { help: 'https://crestovia.in — used for sitemap and share links' }], ['ogImage', 'Share image (1200×630)', 'image'], ['googleVerification', 'Google Search Console code'], ['ga4Id', 'Google Analytics 4 ID', 'text', { help: 'G-XXXXXXX' }], ['metaPixelId', 'Meta Pixel ID']]],
  ['Experience', [['show3d', 'Show 3D animated logo', 'bool'], ['soundEnabled', 'Enable sound design', 'bool'], ['soundDefaultOn', 'Sound on by default (starts after first click)', 'bool'], ['soundVolume', 'Sound volume (0–1)', 'number', { step: .1, min: 0, max: 1 }], ['navy', 'Brand navy', 'color'], ['orange', 'Brand orange', 'color']]]
];
const SECTIONS = [['services', 'Services'], ['industries', 'Industries & clients'], ['work', 'Our work'], ['videos', 'Video gallery'], ['about', 'About us'], ['blogs', 'Blogs'], ['faq', 'FAQ'], ['contact', 'Contact']];
const ABOUT = [['headline', 'Headline', 'text', { full: 1 }], ['body', 'About text', 'textarea', { full: 1, help: 'Leave an empty line between paragraphs' }], ['image', 'Image', 'image', { full: 1 }], ['vision', 'Vision', 'textarea'], ['mission', 'Mission', 'textarea'], ['values', 'Values', 'pairs', { full: 1, a: 'Value', b: 'Description' }], ['founders', 'Founders / team', 'pairs', { full: 1, a: 'Name', b: 'Role' }]];

/* ---------- field rendering ---------- */
function field(obj, [key, label, type = 'text', o = {}], onChange) {
  const wrap = document.createElement('div'); wrap.className = 'fld' + (o.full || ['image', 'md', 'pairs', 'yt', 'video'].includes(type) && o.full !== 0 ? ' full' : '');
  const id = 'f_' + key + '_' + uid();
  const set = v => { obj[key] = v; onChange?.(key, v); };
  if (obj[key] === undefined && o.def !== undefined) obj[key] = o.def;
  const v = obj[key] ?? '';
  const help = o.help ? `<span class="help">${esc(o.help)}</span>` : '';
  if (type === 'bool') {
    wrap.innerHTML = `<label class="chk"><input type="checkbox" id="${id}" ${v ? 'checked' : ''}> ${esc(label)}</label>${help}`;
    wrap.querySelector('input').onchange = e => set(e.target.checked);
  } else if (type === 'select') {
    wrap.innerHTML = `<label for="${id}">${esc(label)}</label><select id="${id}"><option value="">—</option>${o.options().map(([a, b]) => `<option value="${esc(a)}" ${a === v ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select>${help}`;
    wrap.querySelector('select').onchange = e => set(e.target.value);
  } else if (type === 'textarea') {
    wrap.innerHTML = `<label for="${id}">${esc(label)}</label><textarea id="${id}">${esc(v)}</textarea>${help}`;
    wrap.querySelector('textarea').oninput = e => set(e.target.value);
  } else if (type === 'md') {
    wrap.innerHTML = `<label for="${id}">${esc(label)}</label><div class="mdtools">${[['B', '**', '**'], ['I', '_', '_'], ['H2', '\n## ', ''], ['H3', '\n### ', ''], ['• List', '\n- ', ''], ['Link', '[', '](https://)'], ['Quote', '\n> ', '']].map(([t, a, b]) => `<button type="button" class="btn sm" data-a="${esc(a)}" data-b="${esc(b)}">${t}</button>`).join('')}<button type="button" class="btn sm" data-img>Image</button></div>
      <div class="mdwrap"><textarea class="md" id="${id}">${esc(v)}</textarea><div class="mdprev"></div></div><span class="help">Markdown: **bold**, ## heading, - list, [link](url). Preview on the right.</span>`;
    const ta = wrap.querySelector('textarea'), pv = wrap.querySelector('.mdprev');
    const draw = () => pv.innerHTML = window.marked ? marked.parse(ta.value) : esc(ta.value);
    const ins = (a, b) => { const s = ta.selectionStart, e = ta.selectionEnd; ta.setRangeText(a + ta.value.slice(s, e) + b, s, e, 'end'); ta.focus(); set(ta.value); draw(); };
    ta.oninput = () => { set(ta.value); draw(); }; draw();
    wrap.querySelectorAll('[data-a]').forEach(b => b.onclick = () => ins(b.dataset.a, b.dataset.b));
    wrap.querySelector('[data-img]').onclick = () => pickFile('image/*', async f => { const url = await upload(f); ins(`\n![](${url})\n`, ''); });
  } else if (type === 'image' || type === 'video') {
    wrap.innerHTML = `<label for="${id}">${esc(label)}</label><div class="imgf"><div class="pv"></div><div class="c"><input id="${id}" value="${esc(v)}" placeholder="Paste a link or upload"><div class="row"><button type="button" class="btn sm navy" data-up>Upload</button><button type="button" class="btn sm" data-imp hidden>Copy into my storage</button><button type="button" class="btn sm danger" data-clr>Remove</button></div></div></div>${help}`;
    const inp = wrap.querySelector('input'), pv = wrap.querySelector('.pv'), imp = wrap.querySelector('[data-imp]');
    const show = () => { let u = inp.value.trim(); if (u && !/^(https?:|\/|data:)/.test(u)) u = '/' + u; pv.style.backgroundImage = u && type === 'image' ? `url("${u.replace(/"/g, '%22')}")` : ''; pv.textContent = type === 'video' && u ? '▶' : ''; pv.style.cssText += ';display:grid;place-items:center;font-size:24px'; imp.hidden = type !== 'image' || !/^https?:/.test(u) || /blob\.vercel-storage\.com/.test(u); };
    inp.oninput = () => { set(inp.value.trim()); show(); }; show();
    wrap.querySelector('[data-up]').onclick = () => pickFile(type === 'image' ? 'image/*' : 'video/mp4,video/webm', async f => { inp.value = await upload(f); set(inp.value); show(); });
    wrap.querySelector('[data-clr]').onclick = () => { inp.value = ''; set(''); show(); };
    imp.onclick = async () => { imp.textContent = 'Copying…'; try { const r = await api('admin/import-image', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ src: inp.value.trim() }) }); inp.value = r.url; set(r.url); show(); toast('Image copied into your storage'); } catch (e) { toast(e.message, true); } imp.textContent = 'Copy into my storage'; };
  } else if (type === 'pairs') {
    const parse = s => String(s || '').split(/\s*;\s*/).filter(Boolean).map(x => { const [a, ...b] = x.split('|'); return [a.trim(), b.join('|').trim()]; });
    let rows = parse(v);
    wrap.innerHTML = `<label>${esc(label)}</label><div class="pairs"></div><button type="button" class="btn sm" style="align-self:flex-start" data-add>+ Add row</button>${help}`;
    const box = wrap.querySelector('.pairs');
    const save = () => set(rows.filter(r => r[0] || r[1]).map(r => `${r[0].replace(/[|;]/g, ' ')} | ${r[1].replace(/[|;]/g, ' ')}`).join('; '));
    const draw = () => { box.innerHTML = rows.map((r, i) => `<div class="pr"><input value="${esc(r[0])}" placeholder="${esc(o.a)}" data-i="${i}" data-k="0" aria-label="${esc(o.a)}"><input value="${esc(r[1])}" placeholder="${esc(o.b)}" data-i="${i}" data-k="1" aria-label="${esc(o.b)}"><button type="button" class="ghost-btn" data-del="${i}" aria-label="Remove row">✕</button></div>`).join(''); };
    box.oninput = e => { const t = e.target; rows[t.dataset.i][t.dataset.k] = t.value; save(); };
    box.onclick = e => { const d = e.target.closest('[data-del]'); if (d) { rows.splice(+d.dataset.del, 1); draw(); save(); } };
    wrap.querySelector('[data-add]').onclick = () => { rows.push(['', '']); draw(); box.lastChild.querySelector('input').focus(); };
    draw();
  } else if (type === 'yt') {
    wrap.innerHTML = `<label for="${id}">${esc(label)}</label><div class="yt"><img alt=""><input id="${id}" value="${esc(v)}" placeholder="https://www.instagram.com/reel/… or https://youtube.com/shorts/…" style="flex:1"></div><span class="help">Paste an Instagram Reel link or any YouTube Shorts / watch / youtu.be link.</span>`;
    const inp = wrap.querySelector('input'), im = wrap.querySelector('img');
    const show = () => { const g = igId(inp.value), i = g ? '' : ytId(inp.value); im.src = i ? `https://i.ytimg.com/vi/${i}/hqdefault.jpg` : ''; im.style.visibility = i ? 'visible' : 'hidden'; inp.style.borderColor = inp.value && !g && !i ? '#C63A1E' : ''; im.title = g ? 'Instagram Reel' : ''; };
    inp.oninput = () => { set(inp.value.trim()); show(); }; show();
  } else {
    const t = type === 'slug' ? 'text' : type;
    wrap.innerHTML = `<label for="${id}">${esc(label)}</label><input id="${id}" type="${t}" value="${esc(v)}" ${o.step ? `step="${o.step}"` : ''} ${o.min !== undefined ? `min="${o.min}"` : ''} ${o.max !== undefined ? `max="${o.max}"` : ''}>${help}`;
    const inp = wrap.querySelector('input');
    inp.oninput = () => set(type === 'number' ? Number(inp.value) : type === 'slug' ? slugify(inp.value) : inp.value);
    if (type === 'slug') { inp.onblur = () => inp.value = slugify(inp.value); wrap._slugFrom = o.from; wrap._inp = inp; }
  }
  return wrap;
}
function pickFile(accept, cb) { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = () => i.files[0] && cb(i.files[0]).catch(e => toast(e.message, true)); i.click(); }
async function shrink(file) {
  if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) return file;
  const bmp = await createImageBitmap(file); const max = 1800; const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  if (k === 1 && file.size < 600e3) return file;
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise(r => c.toBlob(r, 'image/webp', .85));
  return new File([blob], file.name.replace(/\.\w+$/, '') + '.webp', { type: 'image/webp' });
}
async function upload(file) {
  toast('Uploading…');
  const f = await shrink(file);
  if (f.size > 4.3e6) throw new Error('File is over 4 MB. Compress it first, or paste a link instead.');
  const r = await api(`admin/upload?name=${encodeURIComponent(f.name)}&type=${encodeURIComponent(f.type)}`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: f });
  toast('Uploaded'); return r.url;
}

/* ---------- drawer editor ---------- */
let drawerSave = null;
function openDrawer(title, build, onSave) {
  $('#dTitle').textContent = title; const b = $('#dBody'); b.innerHTML = ''; build(b);
  drawerSave = onSave; $('#drawer').classList.add('open'); $('#drawer').setAttribute('aria-hidden', 'false');
  setTimeout(() => b.querySelector('input,textarea,select')?.focus(), 50);
}
function closeDrawer() { $('#drawer').classList.remove('open'); $('#drawer').setAttribute('aria-hidden', 'true'); }
$('#drawer').addEventListener('click', e => { if (e.target.closest('[data-x]')) closeDrawer(); });
$('#dSave').addEventListener('click', () => { if (drawerSave?.() !== false) closeDrawer(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && $('#drawer').classList.contains('open')) closeDrawer(); });

function editItem(col, idx) {
  const arr = data[col], isNew = idx === -1;
  const item = isNew ? { id: uid() } : structuredClone(arr[idx]);
  if (col === 'posts' && isNew) Object.assign(item, { date: today(), author: 'Crestovia Team', published: true });
  if (col === 'clients' && isNew && view.filter) item.industry = view.filter;
  openDrawer((isNew ? 'New ' : 'Edit ') + COLS[col].one, body => {
    const form = document.createElement('div'); form.className = 'form';
    const grp = document.createElement('div'); grp.className = 'grp';
    const slugs = [];
    for (const f of F[col]) { const w = field(item, f, (k, v) => { slugs.forEach(s => { if (s._slugFrom === k && !s._touched) { s._inp.value = slugify(v); item[s._key] = s._inp.value; } }); }); if (w._inp) { w._key = f[0]; w._touched = !isNew && !!item[f[0]]; w._inp.addEventListener('input', () => w._touched = true); slugs.push(w); } grp.append(w); }
    form.append(grp); body.append(form);
  }, () => {
    const t = COLS[col].title(item);
    if (!t || !String(t).trim()) { toast('Please fill in the title first', true); return false; }
    if (col === 'posts' && !item.slug) item.slug = slugify(item.title);
    if (col === 'videos' && !vidOk(item.url)) { toast('That does not look like an Instagram Reel or YouTube link', true); return false; }
    const key = col === 'posts' ? 'slug' : 'id';
    if (['posts', 'caseStudies', 'services', 'industries'].includes(col) && arr.some((x, i) => i !== idx && x[key] === item[key])) item[key] += '-' + uid().slice(-3);
    if (isNew) arr.unshift(item); else arr[idx] = item;
    markDirty(); render(); toast('Saved to draft — press Publish to go live');
  });
}

/* ---------- views ---------- */
const view = { filter: '', q: '' };
const TABS = [['dashboard', 'Dashboard'], ['leads', 'Leads'], ['services', 'Services'], ['industries', 'Industries'], ['clients', 'Clients'], ['caseStudies', 'Case studies'], ['videos', 'Videos'], ['posts', 'Blog posts'], ['about', 'About & FAQ'], ['stats', 'Hero stats'], ['settings', 'Settings'], ['history', 'Version history']];
function drawTabs() {
  const n = { leads: leads.filter(l => l.status === 'new').length };
  for (const k of Object.keys(COLS)) n[k] = data[k].length;
  $('#tabs').innerHTML = TABS.map(([k, l]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${l}${n[k] ? `<span class="count${k === 'leads' ? ' hot' : ''}">${n[k]}</span>` : ''}</button>`).join('');
}
$('#tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { go(b.dataset.tab); $('.app').classList.remove('nav-open'); } });
$('#menu').addEventListener('click', () => $('.app').classList.toggle('nav-open'));
function go(t) { tab = TABS.some(x => x[0] === t) ? t : 'dashboard'; location.hash = tab; view.filter = ''; view.q = ''; render(); scrollTo(0, 0); }
function render() {
  drawTabs(); markDirty();
  $('#title').textContent = TABS.find(x => x[0] === tab)[1];
  const v = $('#view'); v.innerHTML = '';
  if (COLS[tab]) return listView(v, tab);
  ({ dashboard, leads: leadsView, about: aboutView, settings: settingsView, history: historyView })[tab](v);
}

function listView(v, col) {
  const C = COLS[col];
  const bar = document.createElement('div'); bar.className = 'bar';
  bar.innerHTML = `<input type="search" placeholder="Search ${esc(C.label.toLowerCase())}" value="${esc(view.q)}" aria-label="Search">${C.filter ? `<select aria-label="Filter by industry" class="btn"><option value="">All industries</option>${data.industries.map(i => `<option value="${esc(i.id)}" ${view.filter === i.id ? 'selected' : ''}>${esc(i.title)}</option>`).join('')}</select>` : ''}${col === 'videos' ? '<button class="btn" data-bulk>Paste many links</button>' : ''}<button class="btn primary" data-new>+ Add ${esc(C.one)}</button>`;
  v.append(bar);
  if (col === 'videos') v.insertAdjacentHTML('beforeend', `<p class="hint" style="margin:-6px 0 14px">Paste Instagram Reel or YouTube Shorts links. For Instagram, add a cover image with Edit. Order here is the order on the website — use ↑ ↓ to arrange.</p>`);
  if (col === 'clients') v.insertAdjacentHTML('beforeend', `<p class="hint" style="margin:-6px 0 14px">Clients appear under their industry in the Industries section, and in the scrolling name strip.</p>`);
  const box = document.createElement('div'); box.className = 'items'; v.append(box);
  const draw = () => {
    let rows = data[col].map((x, i) => [x, i]);
    if (view.filter) rows = rows.filter(([x]) => x.industry === view.filter);
    if (view.q) rows = rows.filter(([x]) => JSON.stringify(x).toLowerCase().includes(view.q));
    box.innerHTML = rows.length ? rows.map(([x, i]) => { const th = C.thumb?.(x); return `<div class="item">
      <div class="th${C.v ? ' v' : ''}">${th ? `<img src="${esc(/^(https?:|\/)/.test(th) ? th : '/' + th)}" alt="" loading="lazy" onerror="this.remove()">` : esc(String(C.title(x) || '?').slice(0, 2).toUpperCase())}</div>
      <div class="tx"><b>${esc(C.title(x))}${C.hidden?.(x) ? `<span class="pill off">${C.hiddenLabel || 'Hidden'}</span>` : ''}${C.star?.(x) ? '<span class="pill star">Featured</span>' : ''}</b><small>${esc(C.sub(x))}</small></div>
      <div class="acts"><button class="ghost-btn" data-up="${i}" aria-label="Move up">↑</button><button class="ghost-btn" data-dn="${i}" aria-label="Move down">↓</button><button class="btn sm" data-ed="${i}">Edit</button><button class="ghost-btn" data-dup="${i}" aria-label="Duplicate" title="Duplicate">⧉</button><button class="ghost-btn" data-del="${i}" aria-label="Delete" title="Delete">🗑</button></div></div>`; }).join('')
      : `<div class="empty">Nothing here yet. <button class="btn primary" data-new style="margin-left:8px">+ Add ${esc(C.one)}</button></div>`;
  };
  draw();
  bar.querySelector('input').oninput = e => { view.q = e.target.value.toLowerCase(); draw(); };
  bar.querySelector('select')?.addEventListener('change', e => { view.filter = e.target.value; draw(); });
  v.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    const arr = data[col];
    if (b.dataset.new !== undefined) return editItem(col, -1);
    if (b.dataset.bulk !== undefined) return bulkVideos();
    const i = +(b.dataset.ed ?? b.dataset.up ?? b.dataset.dn ?? b.dataset.dup ?? b.dataset.del);
    if (b.dataset.ed) return editItem(col, i);
    if (b.dataset.up && i > 0) [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
    if (b.dataset.dn && i < arr.length - 1) [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]];
    if (b.dataset.dup) { const c = structuredClone(arr[i]); c.id = uid(); if (c.slug) c.slug += '-copy'; if (c.title) c.title += ' (copy)'; arr.splice(i + 1, 0, c); }
    if (b.dataset.del) { if (!confirm(`Delete “${C.title(arr[i])}”? You can undo by not publishing, or from Version history.`)) return; arr.splice(i, 1); }
    markDirty(); drawTabs(); draw();
  };
}
function bulkVideos() {
  openDrawer('Add many videos', b => {
    b.innerHTML = `<div class="form"><div class="grp"><div class="fld full"><label for="bulk">One link per line</label><textarea id="bulk" style="min-height:220px" placeholder="https://www.instagram.com/reel/…&#10;https://youtube.com/shorts/…"></textarea></div><div class="fld"><label for="bulkCat">Category for all</label><input id="bulkCat"></div></div></div>`;
  }, () => {
    const lines = $('#bulk').value.split(/\s+/).filter(Boolean); let n = 0;
    const key = x => igId(x) ? 'ig:' + igId(x) : ytId(x) ? 'yt:' + ytId(x) : '';
    for (const l of lines) { const k = key(l); if (!k || data.videos.some(v => key(v.url) === k)) continue; const url = k.startsWith('ig:') ? `https://www.instagram.com/reel/${igId(l)}/` : `https://youtube.com/shorts/${ytId(l)}`; data.videos.push({ id: uid(), url, title: '', category: $('#bulkCat').value.trim(), visible: true }); n++; }
    markDirty(); render(); toast(`${n} video${n === 1 ? '' : 's'} added. Add titles with Edit, then Publish.`);
  });
}

function dashboard(v) {
  const nl = leads.filter(l => l.status === 'new').length;
  const ext = externalImages();
  v.innerHTML = `<div class="grid g4">
    ${[[nl, 'New leads'], [data.caseStudies.length, 'Case studies'], [data.videos.length, 'Videos'], [data.posts.filter(p => p.published !== false).length, 'Published posts']].map(([n, l]) => `<div class="card kpi"><b>${n}</b><span>${l}</span></div>`).join('')}</div>
    <div class="grid g2" style="margin-top:16px">
      <div class="card"><h3>Quick actions</h3><p class="hint">Changes are saved as a draft. Press <b>Publish changes</b> (top right) to update the live website.</p>
        <div class="bar" style="margin-top:14px">${[['posts', '+ New blog post'], ['videos', '+ Add videos'], ['caseStudies', '+ New case study'], ['clients', '+ New client']].map(([t, l]) => `<button class="btn" data-q="${t}">${l}</button>`).join('')}</div></div>
      <div class="card"><h3>Storage</h3><p class="hint">${storage === 'blob' ? 'Connected to Vercel Blob — uploads and changes are stored safely.' : storage === 'disk' ? 'Saved on your server (crestovia-data folder, outside the app) — redeploys keep your content, uploads and leads.' : location.hostname === 'localhost' ? 'Local mode — changes are saved on this computer only.' : '<b style="color:#C63A1E">Storage is not connected.</b> In Vercel: Storage → create a Blob store (Public) → connect it to this project → redeploy. Until then, changes cannot be saved.'}</p>
        ${ext.length ? `<p class="hint" style="margin-top:12px"><b>${ext.length} images</b> still load from your old website. Copy them into your own storage before you point crestovia.in at the new site.</p><button class="btn navy" id="migrate" style="margin-top:10px">Copy ${ext.length} images now</button>` : '<p class="hint" style="margin-top:12px">All images are stored on your own storage.</p>'}</div>
    </div>
    <div class="card" style="margin-top:16px"><h3>Latest leads</h3>${leads.length ? leadTable(leads.slice(0, 5)) : '<p class="hint">No enquiries yet. They appear here when someone uses the contact form.</p>'}</div>`;
  v.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { go(b.dataset.q); editItem(b.dataset.q, -1); });
  $('#migrate')?.addEventListener('click', migrate);
  bindLeadTable(v);
}
function externalImages() {
  const out = [];
  const chk = (o, k) => { const u = o?.[k]; if (u && /^https?:/.test(u) && !/blob\.vercel-storage\.com|ytimg\.com/.test(u)) out.push([o, k]); };
  data.clients.forEach(c => chk(c, 'logo')); data.caseStudies.forEach(c => chk(c, 'image')); data.posts.forEach(p => chk(p, 'cover')); chk(data.about, 'image');
  return out;
}
async function migrate() {
  const list = externalImages(); const b = $('#migrate'); let ok = 0, fail = 0;
  for (const [o, k] of list) {
    b.textContent = `Copying ${ok + fail + 1} of ${list.length}…`;
    try { const r = await api('admin/import-image', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ src: o[k] }) }); o[k] = r.url; ok++; } catch { fail++; }
  }
  markDirty(); toast(`${ok} copied${fail ? `, ${fail} failed` : ''}. Press Publish to save.`, !!fail); render();
}

/* leads */
const STAT = ['new', 'contacted', 'qualified', 'won', 'lost'];
const waNum = p => { let d = String(p || '').replace(/\D/g, ''); if (d.length === 10) d = '91' + d; return d; };
function leadTable(rows) {
  return `<div class="scroll" style="margin-top:12px"><table><thead><tr><th>Received</th><th>Name</th><th>Contact</th><th>Interest</th><th>Message</th><th>Status</th><th></th></tr></thead><tbody>${rows.map(l => `<tr>
    <td><small>${esc(new Date(l.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }))}</small></td>
    <td><b>${esc(l.name)}</b><br><small>${esc(l.company)}</small></td>
    <td>${l.phone ? `<a href="tel:${esc(l.phone)}">${esc(l.phone)}</a><br><a href="https://wa.me/${waNum(l.phone)}" target="_blank" rel="noopener">WhatsApp ↗</a><br>` : ''}${l.email ? `<a href="mailto:${esc(l.email)}">${esc(l.email)}</a>` : ''}</td>
    <td>${esc(l.service)}<br><small>${esc(l.budget)}</small></td><td><small>${esc(l.message)}</small></td>
    <td><select data-st="${esc(l.id)}" aria-label="Status">${STAT.map(s => `<option ${s === l.status ? 'selected' : ''}>${s}</option>`).join('')}</select></td>
    <td><button class="ghost-btn" data-ld="${esc(l.id)}" aria-label="Delete lead">🗑</button></td></tr>`).join('')}</tbody></table></div>`;
}
function bindLeadTable(v) {
  v.querySelectorAll('[data-st]').forEach(s => s.onchange = async () => { try { await api('admin/leads', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: s.dataset.st, status: s.value }) }); leads.find(l => l.id === s.dataset.st).status = s.value; drawTabs(); toast('Status updated'); } catch (e) { toast(e.message, true); } });
  v.querySelectorAll('[data-ld]').forEach(b => b.onclick = async () => { if (!confirm('Delete this lead permanently?')) return; try { await api('admin/leads?id=' + b.dataset.ld, { method: 'DELETE' }); leads = leads.filter(l => l.id !== b.dataset.ld); render(); } catch (e) { toast(e.message, true); } });
}
function leadsView(v) {
  v.innerHTML = `<div class="bar"><select class="btn" id="lf" aria-label="Filter by status"><option value="">All statuses</option>${STAT.map(s => `<option>${s}</option>`).join('')}</select><button class="btn" id="lr">Refresh</button><button class="btn navy" id="lcsv">Download CSV</button></div><div id="lt"></div>`;
  const draw = () => { const f = $('#lf').value; const rows = leads.filter(l => !f || l.status === f); $('#lt').innerHTML = rows.length ? leadTable(rows) : '<div class="empty">No leads yet.</div>'; bindLeadTable($('#lt')); };
  draw(); $('#lf').onchange = draw;
  $('#lr').onclick = async () => { leads = await api('admin/leads'); drawTabs(); draw(); toast('Up to date'); };
  $('#lcsv').onclick = () => {
    const cols = ['at', 'name', 'phone', 'email', 'company', 'service', 'budget', 'message', 'status', 'page'];
    const csv = [cols.join(',')].concat(leads.map(l => cols.map(c => `"${String(l[c] ?? '').replace(/"/g, '""')}"`).join(','))).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' })); a.download = `crestovia-leads-${today()}.csv`; a.click();
  };
}

function formGroup(title, obj, fields, hint) {
  const g = document.createElement('div'); g.className = 'grp'; g.innerHTML = `<h3>${esc(title)}</h3>${hint ? `<p class="hint">${esc(hint)}</p>` : ''}`;
  for (const f of fields) g.append(field(obj, f, () => markDirty()));
  return g;
}
function aboutView(v) {
  const form = document.createElement('div'); form.className = 'form';
  form.append(formGroup('About us', data.about, ABOUT));
  const fq = document.createElement('div'); fq.className = 'grp'; fq.innerHTML = '<h3>FAQs</h3>'; const inner = document.createElement('div'); inner.className = 'fld full'; fq.append(inner);
  form.append(fq); v.append(form); listView(inner, 'faqs');
}
function settingsView(v) {
  const form = document.createElement('div'); form.className = 'form';
  for (const [t, fields, extra] of SETTINGS) {
    const g = formGroup(t, data.settings, fields);
    if (extra?.root) for (const f of extra.root) g.append(field(data, f, () => markDirty()));
    form.append(g);
  }
  form.append(formGroup('Sections on the page', data.settings.sections, SECTIONS.map(([k, l]) => [k, l, 'bool', { def: true }]), 'Untick a section to hide it from the website.'));
  const pw = document.createElement('div'); pw.className = 'grp'; pw.innerHTML = `<h3>Admin password</h3><p class="hint">Your password is the <b>ADMIN_PASSWORD</b> environment variable in Vercel → Project → Settings → Environment Variables. Change it there and redeploy.</p>`;
  form.append(pw); v.append(form);
}
async function historyView(v) {
  v.innerHTML = '<p class="hint">Every publish keeps a copy (last 30). Restoring loads that version as a draft — press Publish to make it live.</p><div class="items" id="hl" style="margin-top:14px"><div class="empty">Loading…</div></div>';
  try {
    const h = await api('admin/history');
    $('#hl').innerHTML = h.length ? h.map((x, i) => `<div class="item"><div class="tx"><b>${esc(new Date(x.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }))}${i === 0 ? '<span class="pill star">Live</span>' : ''}</b><small>${(x.size / 1024).toFixed(1)} KB</small></div><div class="acts"><button class="btn sm" data-rs="${esc(x.name)}">Restore as draft</button></div></div>`).join('') : '<div class="empty">No versions yet — your first publish creates one.</div>';
    $('#hl').onclick = async e => { const b = e.target.closest('[data-rs]'); if (!b) return; if (dirty() && !confirm('Replace your unpublished changes with this version?')) return; data = await api('admin/history-item?name=' + encodeURIComponent(b.dataset.rs)); markDirty(); toast('Version loaded as draft. Press Publish to make it live.'); };
  } catch (e) { $('#hl').innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
}

boot().catch(() => showLogin());
})();
