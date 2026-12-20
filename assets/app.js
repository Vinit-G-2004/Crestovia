/* Crestovia — site script: content rendering, 3D stage, scroll choreography and sound design */
(async () => {
'use strict';
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const list = s => String(s || '').split(/\s*,\s*/).filter(Boolean);
const pairs = s => String(s || '').split(/\s*;\s*/).filter(Boolean).map(x => { const [a, ...b] = x.split('|'); return [a.trim(), b.join('|').trim()]; });
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = matchMedia('(max-width: 900px)').matches;
// if an animation library fails to load, the site still works without motion
if (!window.gsap) { const tl = { to() { return tl; }, from() { return tl; }, fromTo() { return tl; } }; window.gsap = { ...tl, timeline: () => tl, registerPlugin() {}, ticker: { add() {}, lagSmoothing() {} } }; window.ScrollTrigger = { create() {}, batch() {}, refresh() {}, update() {} }; document.documentElement.classList.add('reduced'); }

/* ---------- 1. content ---------- */
let D, preview = false;
const inline = document.getElementById('cv-data');
if (inline) D = JSON.parse(inline.textContent);
else {
  try { const r = await fetch('/api/content'); if (!r.ok) throw 0; D = await r.json(); }
  catch { preview = true; D = await (await fetch('data/seed.json')).json(); }
}
const S = D.settings;
if (S.navy) document.documentElement.style.setProperty('--navy', S.navy);
if (S.orange) document.documentElement.style.setProperty('--orange', S.orange);
const waLink = (msg) => `https://wa.me/${String(S.whatsappNumber || '').replace(/\D/g, '')}?text=${encodeURIComponent(msg || S.whatsappMessage || '')}`;
const igId = u => { const m = String(u || '').match(/instagram\.com\/(?:[\w.]+\/)?(?:reel|reels|p|tv)\/([\w-]+)/); return m ? m[1] : ''; };
const ytId = u => { const m = String(u || '').match(/(?:shorts\/|youtu\.be\/|v=|embed\/|live\/)([\w-]{11})/); return m ? m[1] : (/^[\w-]{11}$/.test(u) ? u : ''); };
const initials = n => String(n || '?').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
const img = (src, alt, cls = '') => src ? `<img src="${esc(src)}" alt="${esc(alt)}" loading="lazy" class="${cls}" onerror="this.outerHTML='<div class=ph>${esc(initials(alt))}</div>'">` : `<div class="ph">${esc(initials(alt))}</div>`;

const ICONS = {
  building: '<path d="M4 21V7l8-4 8 4v14M9 21v-5h6v5M8 10h.01M12 10h.01M16 10h.01M8 13h.01M12 13h.01M16 13h.01"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
  pen: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4z"/>',
  play: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3z"/>',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
  code: '<path d="m8 8-4 4 4 4M16 8l4 4-4 4M14 4l-4 16"/>',
  phone: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'
};
const icon = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[k] || ICONS.chart}</svg>`;
const SOC = {
  instagram: '<path d="M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm0 8.2a3.2 3.2 0 1 1 0-6.4 3.2 3.2 0 0 1 0 6.4zM17.3 5.5a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4zM12 2c-2.7 0-3 0-4.1.1C4.3 2.3 2.3 4.3 2.1 7.9 2 9 2 9.3 2 12s0 3 .1 4.1c.2 3.6 2.2 5.6 5.8 5.8 1.1.1 1.4.1 4.1.1s3 0 4.1-.1c3.6-.2 5.6-2.2 5.8-5.8.1-1.1.1-1.4.1-4.1s0-3-.1-4.1c-.2-3.6-2.2-5.6-5.8-5.8C15 2 14.7 2 12 2z"/>',
  linkedin: '<path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9h4v12H3zM9 9h3.8v1.7h.1c.5-1 1.8-2 3.8-2 4 0 4.8 2.6 4.8 6V21h-4v-5.6c0-1.3 0-3-1.9-3s-2.1 1.4-2.1 2.9V21H9z"/>',
  facebook: '<path d="M14 9h3V5h-3c-2.8 0-4 1.7-4 4.3V11H7v4h3v7h4v-7h3l1-4h-4V9.5c0-.3.2-.5.5-.5z"/>',
  youtube: '<path d="M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12a31 31 0 0 0 .5 4.8 3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8zM9.8 15.1V8.9l5.8 3.1z"/>'
};

/* ---------- 2. render ---------- */
const sec = S.sections || {};
for (const k of Object.keys(sec)) if (sec[k] === false) $('#' + k)?.remove();

// hero
const words = String(S.heroTitle || '').trim().split(/\s+/);
if (words.length) {
  const cut = Math.ceil(words.length / 2);
  $('#heroTitle').innerHTML = [words.slice(0, cut), words.slice(cut)].filter(w => w.length).map(w => `<span class="line"><span>${esc(w.join(' '))}</span></span>`).join('');
}
$('#heroSub').textContent = S.heroSubtitle || '';
if (S.heroCtaText) $('#heroCta').firstChild.textContent = S.heroCtaText + ' ';
if (S.heroVideo) {
  const hv = $('#heroVideo'); hv.hidden = false;
  const id = ytId(S.heroVideo);
  hv.innerHTML = id && !/\.mp4|\.webm/i.test(S.heroVideo)
    ? `<iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&loop=1&playlist=${id}&controls=0&playsinline=1" allow="autoplay" style="position:absolute;top:50%;left:50%;width:177.8vh;min-width:100%;height:56.25vw;min-height:100%;transform:translate(-50%,-50%);border:0;pointer-events:none" title="Background video"></iframe>`
    : `<video src="${esc(S.heroVideo)}" autoplay muted loop playsinline></video>`;
  $('#home').classList.add('has-video'); $('#home').dataset.tone = 'dark';
}
$('#stats').innerHTML = (D.stats || []).map(s => `<div class="stat"><b>${esc(s.value)}</b><span>${esc(s.label)}</span></div>`).join('');

// services
$('#svcGrid').innerHTML = (D.services || []).map((s, i) => `<button class="svc reveal" data-svc="${esc(s.id)}">
  <span class="num">${String(i + 1).padStart(2, '0')}</span><span class="ico">${icon(s.icon)}</span>
  <h3>${esc(s.title)}</h3><p>${esc(s.summary)}</p><span class="more">Explore <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span></button>`).join('');

// industries + clients
const inds = (D.industries || []).filter(i => i.visible !== false);
const clients = D.clients || [];
$('#indTabs').innerHTML = inds.map((d, i) => `<button class="ind-tab" role="tab" id="tab-${esc(d.id)}" aria-selected="${i === 0}" data-ind="${esc(d.id)}">${esc(d.title)}<small>${(n => n ? n + (n === 1 ? ' brand' : ' brands') : '')(clients.filter(c => c.industry === d.id).length)}</small></button>`).join('');
function showInd(id) {
  const d = inds.find(x => x.id === id) || inds[0]; if (!d) return;
  $$('.ind-tab').forEach(t => t.setAttribute('aria-selected', t.dataset.ind === d.id));
  const cs = clients.filter(c => c.industry === d.id);
  $('#indPanel').innerHTML = `<h3>${esc(d.title)}</h3><p>${esc(d.summary)}</p><div class="client-grid">${cs.map(c => {
    const inner = c.logo ? `<img src="${esc(c.logo)}" alt="${esc(c.name)}" data-name="${esc(c.name)}" loading="lazy" onerror="this.parentNode.classList.add('nologo');this.replaceWith(this.dataset.name)">` : esc(c.name);
    return c.url ? `<a class="client${c.logo ? '' : ' nologo'}" href="${esc(c.url)}" target="_blank" rel="noopener" title="${esc(c.name)}">${inner}</a>` : `<div class="client${c.logo ? '' : ' nologo'}" title="${esc(c.name)}">${inner}</div>`;
  }).join('') || '<p>Client stories coming soon.</p>'}</div>`;
  $('#indPanel').setAttribute('aria-labelledby', 'tab-' + d.id);
}
if (inds.length) showInd(inds[0].id);
$('#indTabs')?.addEventListener('click', e => { const t = e.target.closest('.ind-tab'); if (t) { showInd(t.dataset.ind); sfx('click'); gsap.fromTo('#indPanel', { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: .5 }); } });
const mq = clients.map(c => `<span>${esc(c.name)}</span>`).join('');
if ($('#marquee')) $('#marquee').innerHTML = mq + mq;

// case studies
const cases = D.caseStudies || [];
const indName = id => (D.industries || []).find(i => i.id === id)?.title || '';
const caseInds = [...new Set(cases.map(c => c.industry))];
if ($('#caseChips')) $('#caseChips').innerHTML = (caseInds.length > 1 ? ['all', ...caseInds] : []).map((k, i) => `<button class="chip" aria-pressed="${i === 0}" data-f="${esc(k)}">${k === 'all' ? 'All work' : esc(indName(k))}</button>`).join('');
function drawCases(f = 'all') {
  const rows = cases.filter(c => f === 'all' || c.industry === f).sort((a, b) => (b.featured === true) - (a.featured === true));
  $('#caseRail').innerHTML = rows.map(c => `<button class="case" data-case="${esc(c.id)}">
    <div class="img">${img(c.image, c.title)}<span class="tag">${esc(indName(c.industry) || 'Project')}</span></div>
    <div class="body"><h3>${esc(c.title)}</h3><p>${esc(c.summary)}</p>
    <div class="metrics">${pairs(c.metrics).slice(0, 3).map(([v, l]) => `<div class="metric"><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join('')}</div></div></button>`).join('');
}
if ($('#caseRail')) drawCases();
$('#caseChips')?.addEventListener('click', e => { const c = e.target.closest('.chip'); if (!c) return; $$('#caseChips .chip').forEach(x => x.setAttribute('aria-pressed', x === c)); drawCases(c.dataset.f); sfx('click'); });

// videos
// videos can be YouTube Shorts or Instagram Reels
const vInfo = v => { const ig = igId(v.url); if (ig) return { src: 'ig', id: ig }; const yt = ytId(v.url); return yt ? { src: 'yt', id: yt } : null; };
const vids = (D.videos || []).filter(vInfo);
const vcats = [...new Set(vids.map(v => v.category).filter(Boolean))];
if ($('#vidChips')) $('#vidChips').innerHTML = (vcats.length > 1 ? ['All', ...vcats] : []).map((k, i) => `<button class="chip" aria-pressed="${i === 0}" data-f="${esc(k)}">${esc(k)}</button>`).join('');
const IGLOGO = '<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="#fff" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.3" cy="6.7" r="1" fill="#fff" stroke="none"/></svg>';
function drawVids(f = 'All') {
  const rows = vids.filter(v => f === 'All' || v.category === f);
  $('#shortRail').innerHTML = rows.length ? rows.map(v => { const { src, id } = vInfo(v);
    const cover = v.cover ? `<img src="${esc(v.cover)}" alt="" loading="lazy">`
      : src === 'yt' ? `<img src="https://i.ytimg.com/vi/${id}/oar2.jpg" onerror="this.onerror=null;this.src='https://i.ytimg.com/vi/${id}/hqdefault.jpg'" alt="" loading="lazy">`
      : `<span class="ig-ph">${IGLOGO}</span>`;
    return `<button class="short" data-vid="${esc(id)}" data-src="${src}" data-title="${esc(v.title)}">${cover}
    <span class="play"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span>
    <span class="cap"><small>${esc(v.category || (src === 'ig' ? 'Reel' : 'Short'))}</small><b>${esc(v.title)}</b></span></button>`; }).join('')
    : [1, 2, 3, 4].map(() => `<div class="short empty">Your Instagram Reels & YouTube Shorts appear here.<br>Add links in Admin → Videos.</div>`).join('');
}
if ($('#shortRail')) { if (!vids.length && !preview) $('#videos').remove(); else drawVids(); }
$('#vidChips')?.addEventListener('click', e => { const c = e.target.closest('.chip'); if (!c) return; $$('#vidChips .chip').forEach(x => x.setAttribute('aria-pressed', x === c)); drawVids(c.dataset.f); sfx('click'); });

// about
const A = D.about || {};
if ($('#about')) {
  $('#aboutHead').textContent = A.headline || '';
  $('#aboutBody').innerHTML = String(A.body || '').split(/\n\s*\n/).map(p => `<p>${esc(p)}</p>`).join('');
  $('#aboutImg').innerHTML = img(A.image, 'Crestovia team');
  $('#founders').innerHTML = pairs(A.founders).map(([n, r]) => `<div class="founder"><i>${esc(initials(n))}</i><span><b>${esc(n)}</b><small>${esc(r)}</small></span></div>`).join('');
  const vmCard = (t, txt, im) => `<div>${im ? `<span class="vm-img">${img(im, t)}</span>` : ''}<h3>${t}</h3><p>${esc(txt)}</p></div>`;
  $('#vm').innerHTML = vmCard('Our vision', A.vision, A.visionImage) + vmCard('Our mission', A.mission, A.missionImage);
  $('#values').innerHTML = pairs(A.values).map(([t, d]) => `<div><b>${esc(t)}</b><p>${esc(d)}</p></div>`).join('');
}

// posts
const posts = (D.posts || []).filter(p => p.published !== false).sort((a, b) => a.date < b.date ? 1 : -1);
const postCard = p => `<a class="post reveal" href="/blog/${esc(p.slug)}" data-post="${esc(p.slug)}"><div class="img">${p.cover ? img(p.cover, p.title) : `<div class="ph">${esc(p.category || 'Insight')}</div>`}</div>
  <div class="b"><small>${esc(p.category)}</small><h3>${esc(p.title)}</h3><p>${esc(p.excerpt)}</p><span class="meta">${esc(p.date)} · ${Math.max(2, Math.round(String(p.body).split(/\s+/).length / 200))} min read</span></div></a>`;
if ($('#posts')) { $('#posts').innerHTML = posts.slice(0, 3).map(postCard).join(''); if (posts.length <= 3) $('#allPosts').style.display = 'none'; if (!posts.length) $('#blogs').remove(); }

// faq
if ($('#faqList')) $('#faqList').innerHTML = (D.faqs || []).map((f, i) => `<div class="qa"${i === 0 ? ' open' : ''}><button aria-expanded="${i === 0}">${esc(f.q)}<i>+</i></button><div class="a"><p>${esc(f.a)}</p></div></div>`).join('');
$('#faqList')?.addEventListener('click', e => { const b = e.target.closest('.qa button'); if (!b) return; const q = b.parentNode; const o = !q.hasAttribute('open'); q.toggleAttribute('open', o); b.setAttribute('aria-expanded', o); sfx('click'); setTimeout(() => ScrollTrigger.refresh(), 500); });

// contact
const tel = String(S.phone || '').replace(/[^\d+]/g, '');
const I = { mail: '<path d="M4 6h16v12H4z"/><path d="m4 7 8 6 8-6"/>', tel: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.4 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>', pin: '<path d="M12 21s-7-6.3-7-11a7 7 0 0 1 14 0c0 4.7-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', wa: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>' };
const ic = k => `<i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">${I[k]}</svg></i>`;
if ($('#info')) $('#info').innerHTML = [
  S.whatsappNumber && `<a href="${waLink()}" target="_blank" rel="noopener">${ic('wa')}<span><small>WhatsApp</small><b>Chat with us now</b></span></a>`,
  S.phone && `<a href="tel:${esc(tel)}">${ic('tel')}<span><small>Phone</small><b>${esc(S.phone)}</b></span></a>`,
  S.email && `<a href="mailto:${esc(S.email)}">${ic('mail')}<span><small>Email</small><b>${esc(S.email)}</b></span></a>`,
  S.address && `<a href="${esc(S.mapUrl || '#')}" target="_blank" rel="noopener">${ic('pin')}<span><small>Office</small><b>${esc(S.address)}</b></span></a>`,
  S.hours && `<div>${ic('clock')}<span><small>Business hours</small><b>${esc(S.hours)}</b></span></div>`
].filter(Boolean).join('');
const opt = (arr, first) => `<option value="">${first}</option>` + arr.map(x => `<option>${esc(x)}</option>`).join('');
if ($('#fService')) { $('#fService').innerHTML = opt(list(D.contactServices), 'Select a service'); $('#fBudget').innerHTML = opt(list(D.budgets), 'Select a range'); }
$('#footText').textContent = S.footerText || '';
$('#year').textContent = new Date().getFullYear();
$('#socials').innerHTML = ['instagram', 'linkedin', 'facebook', 'youtube'].filter(k => S[k]).map(k => `<a href="${esc(S[k])}" target="_blank" rel="noopener" aria-label="${k}"><svg viewBox="0 0 24 24">${SOC[k]}</svg></a>`).join('');
$('#footContact').innerHTML = [S.phone && `<li><a href="tel:${esc(tel)}">${esc(S.phone)}</a></li>`, S.email && `<li><a href="mailto:${esc(S.email)}">${esc(S.email)}</a></li>`, S.address && `<li><a href="${esc(S.mapUrl || '#')}" target="_blank" rel="noopener">${esc(S.address)}</a></li>`].filter(Boolean).join('');

// WhatsApp float
if (S.whatsappNumber && S.whatsappFloat !== false) {
  const w = $('#wa'); w.hidden = false; w.href = waLink(); $('#waLbl').textContent = S.whatsappLabel || 'Chat with us';
  setTimeout(() => { w.classList.add('peek'); setTimeout(() => w.classList.remove('peek'), 4000); }, 6000);
}

/* ---------- 3. sound design (synthesised, no files) ---------- */
let ac, master, ambient, soundOn = false;
const VOL = Number(S.soundVolume ?? .5);
function audio() {
  if (ac) return ac;
  ac = new (window.AudioContext || window.webkitAudioContext)();
  master = ac.createGain(); master.gain.value = 0; master.connect(ac.destination);
  const comp = ac.createDynamicsCompressor(); comp.connect(master); master._in = comp;
  return ac;
}
function env(node, t, a, peak, d) { node.gain.setValueAtTime(0.0001, t); node.gain.exponentialRampToValueAtTime(peak, t + a); node.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
let lastSfx = 0;
function sfx(kind) {
  if (!soundOn || !ac) return;
  const now = ac.currentTime; if (kind === 'hover' && now - lastSfx < .06) return; lastSfx = now;
  const out = master._in;
  if (kind === 'hover' || kind === 'click') {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(kind === 'hover' ? 1250 : 660, now);
    if (kind === 'click') o.frequency.exponentialRampToValueAtTime(990, now + .08);
    env(g, now, .004, kind === 'hover' ? .035 : .09, kind === 'hover' ? .05 : .14);
    o.connect(g).connect(out); o.start(now); o.stop(now + .25);
  } else if (kind === 'whoosh') {
    const len = .9, buf = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const n = ac.createBufferSource(); n.buffer = buf;
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.4;
    f.frequency.setValueAtTime(300, now); f.frequency.exponentialRampToValueAtTime(2400, now + .45); f.frequency.exponentialRampToValueAtTime(500, now + len);
    const g = ac.createGain(); env(g, now, .25, .07, .6);
    n.connect(f).connect(g).connect(out); n.start(now);
    const o = ac.createOscillator(), og = ac.createGain(); o.type = 'sine';
    o.frequency.setValueAtTime(220, now); o.frequency.exponentialRampToValueAtTime(440, now + .5);
    env(og, now, .2, .025, .6); o.connect(og).connect(out); o.start(now); o.stop(now + 1);
  } else if (kind === 'open') {
    [523.25, 783.99].forEach((fr, i) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = fr; env(g, now + i * .07, .01, .05, .35); o.connect(g).connect(out); o.start(now + i * .07); o.stop(now + .6); });
  } else if (kind === 'success') {
    [523.25, 659.25, 783.99, 1046.5].forEach((fr, i) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = fr; env(g, now + i * .09, .01, .07, .5); o.connect(g).connect(out); o.start(now + i * .09); o.stop(now + 1.2); });
  }
}
function startAmbient() {
  if (ambient) return;
  const g = ac.createGain(); g.gain.value = 0; g.connect(master._in);
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; lp.connect(g);
  const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = .07; lg.gain.value = 380; lfo.connect(lg).connect(lp.frequency); lfo.start();
  const oscs = [110, 164.81, 220.5, 329.63].map((fr, i) => { const o = ac.createOscillator(); o.type = i % 2 ? 'triangle' : 'sine'; o.frequency.value = fr; o.detune.value = (i - 1.5) * 6; const og = ac.createGain(); og.gain.value = i === 0 ? .5 : .22; o.connect(og).connect(lp); o.start(); return o; });
  g.gain.linearRampToValueAtTime(.05, ac.currentTime + 3);
  ambient = { g, oscs, lfo };
}
function setSound(on) {
  soundOn = on;
  document.body.classList.toggle('sound-on', on);
  $('#soundBtn').setAttribute('aria-label', on ? 'Turn sound off' : 'Turn sound on');
  try { localStorage.setItem('cv-sound', on ? '1' : '0'); } catch {}
  if (on) { audio(); ac.resume(); master.gain.cancelScheduledValues(ac.currentTime); master.gain.linearRampToValueAtTime(VOL, ac.currentTime + .4); startAmbient(); sfx('open'); }
  else if (ac) master.gain.linearRampToValueAtTime(0, ac.currentTime + .4);
}
if (S.soundEnabled === false) { $('#soundBtn').remove(); $('#hint').remove(); }
else {
  $('#soundBtn').addEventListener('click', () => { setSound(!soundOn); $('#hint').classList.remove('show'); });
  let pref = null; try { pref = localStorage.getItem('cv-sound'); } catch {}
  const wantOn = pref === '1' || (pref === null && S.soundDefaultOn);
  // browsers only allow audio after a gesture: arm it, or ask
  if (wantOn) addEventListener('pointerdown', () => setSound(true), { once: true });
  else if (pref === null) setTimeout(() => $('#hint').classList.add('show'), 4200);
  $('#hintOn').addEventListener('click', () => { setSound(true); $('#hint').classList.remove('show'); });
  $('#hintX').addEventListener('click', () => { $('#hint').classList.remove('show'); try { localStorage.setItem('cv-sound', '0'); } catch {} });
}
document.addEventListener('pointerover', e => { if (e.target.closest('a,button,.svc,.case,.short')) sfx('hover'); });
document.addEventListener('click', e => { if (e.target.closest('a,button')) sfx('click'); });

/* ---------- 4. 3D stage ---------- */
const stage = { pos: new (window.THREE?.Vector3 || Object)(), rotY: 0, s: 1, tone: 0 };
let three = null;
if (window.THREE && S.show3d !== false && !reduced) three = buildStage();
function buildStage() {
  const canvas = $('#gl');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch { return null; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(35, 1, .1, 100); cam.position.set(0, 0, 9);

  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x0a1f4d, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 2.6); key.position.set(4, 6, 6); scene.add(key);
  const rim = new THREE.PointLight(0xff8a1f, 40, 20); rim.position.set(-4, -2, 3); scene.add(rim);
  const fill = new THREE.PointLight(0x4f7dff, 30, 20); fill.position.set(3, -3, -2); scene.add(fill);

  const navy = new THREE.Color(S.navy || '#0A1F4D'), orange = new THREE.Color(S.orange || '#FF7A00');
  const mark = new THREE.Group(); scene.add(mark);
  // ---- marketing scene: a 3D growth chart, a trend line carrying a stream of leads, floating channel badges
  const chart = new THREE.Group(); mark.add(chart); chart.rotation.y = -.5; chart.position.set(-.45, -.4, 0);
  const H = [.55, .85, 1.15, 1.5, 1.95, 2.55], GAP = .62, BASE = -1.25;
  const barMat = new THREE.MeshPhysicalMaterial({ color: navy, metalness: .2, roughness: .25, clearcoat: 1, clearcoatRoughness: .1 });
  const hotMat = new THREE.MeshPhysicalMaterial({ color: orange, emissive: orange, emissiveIntensity: .35, metalness: .1, roughness: .28, clearcoat: 1 });
  const barGeo = new THREE.BoxGeometry(.42, 1, .42); barGeo.translate(0, .5, 0);
  const bars = H.map((h, i) => {
    const m = new THREE.Mesh(barGeo, i === H.length - 1 ? hotMat : barMat);
    m.position.set((i - (H.length - 1) / 2) * GAP, BASE, 0); m.scale.y = .001; m.userData.h = h; chart.add(m); return m;
  });
  const plate = new THREE.Mesh(new THREE.BoxGeometry(H.length * GAP + .5, .06, 1.3), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .15, metalness: 0, clearcoat: 1, transparent: true, opacity: .55 }));
  plate.position.y = BASE - .03; chart.add(plate);
  const gridMat = new THREE.LineBasicMaterial({ color: navy, transparent: true, opacity: .18 });
  for (let k = 1; k <= 4; k++) { const y = BASE + k * .65; const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-H.length * GAP / 2 - .1, y, -.4), new THREE.Vector3(H.length * GAP / 2 + .1, y, -.4)]); chart.add(new THREE.Line(g, gridMat)); }
  // trend line rising over the bar tops, ending in an arrow
  const tops = bars.map(m => new THREE.Vector3(m.position.x, BASE + m.userData.h + .32, .34));
  tops.push(new THREE.Vector3(tops.at(-1).x + .55, tops.at(-1).y + .55, .34));
  const trend = new THREE.CatmullRomCurve3(tops, false, 'catmullrom', .3);
  const lineGeo = new THREE.TubeGeometry(trend, 200, .055, 16, false);
  const lineMat = new THREE.MeshPhysicalMaterial({ color: orange, emissive: orange, emissiveIntensity: .6, roughness: .3, clearcoat: 1 });
  const line = new THREE.Mesh(lineGeo, lineMat); chart.add(line);
  const head = new THREE.Mesh(new THREE.ConeGeometry(.17, .36, 32), lineMat);
  const tEnd = trend.getTangent(1).normalize(); head.position.copy(trend.getPoint(1)).addScaledVector(tEnd, .14);
  head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tEnd); chart.add(head);
  const nodes = tops.slice(0, -1).map(v => { const n = new THREE.Mesh(new THREE.SphereGeometry(.1, 24, 16), new THREE.MeshPhysicalMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: .25, clearcoat: 1 })); n.position.copy(v); n.scale.setScalar(.001); chart.add(n); return n; });
  // leads flowing up the trend line
  const LEADS = 46, leadPos = new Float32Array(LEADS * 3), leadT = Float32Array.from({ length: LEADS }, () => Math.random());
  const leadGeo = new THREE.BufferGeometry(); leadGeo.setAttribute('position', new THREE.BufferAttribute(leadPos, 3));
  // channel badges orbiting the chart
  function badge(draw, bg) {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
    x.beginPath(); x.arc(128, 128, 112, 0, Math.PI * 2); x.fillStyle = bg; x.fill();
    x.lineWidth = 6; x.strokeStyle = 'rgba(255,255,255,.35)'; x.stroke();
    x.fillStyle = '#fff'; x.strokeStyle = '#fff'; x.lineWidth = 16; x.lineCap = 'round'; x.lineJoin = 'round'; draw(x);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  }
  const NAVY = S.navy || '#0A1F4D', ORG = S.orange || '#FF7A00';
  const ICONS3D = [
    [x => { x.beginPath(); x.moveTo(128, 182); x.bezierCurveTo(60, 135, 66, 78, 104, 78); x.bezierCurveTo(118, 78, 126, 88, 128, 98); x.bezierCurveTo(130, 88, 138, 78, 152, 78); x.bezierCurveTo(190, 78, 196, 135, 128, 182); x.fill(); }, ORG],
    [x => { x.beginPath(); x.moveTo(104, 78); x.lineTo(104, 178); x.lineTo(186, 128); x.closePath(); x.fill(); }, NAVY],
    [x => { x.beginPath(); x.arc(116, 116, 38, 0, Math.PI * 2); x.stroke(); x.beginPath(); x.moveTo(144, 144); x.lineTo(180, 180); x.stroke(); }, NAVY],
    [x => { [52, 34, 14].forEach((r, i) => { x.beginPath(); x.arc(128, 128, r, 0, Math.PI * 2); i < 2 ? x.stroke() : x.fill(); }); }, ORG],
    [x => { x.beginPath(); x.moveTo(78, 112); x.lineTo(78, 146); x.lineTo(104, 146); x.lineTo(168, 182); x.lineTo(168, 76); x.lineTo(104, 112); x.closePath(); x.fill(); x.beginPath(); x.moveTo(96, 150); x.lineTo(108, 190); x.stroke(); }, NAVY],
    [x => { x.font = '700 120px Outfit, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('@', 128, 136); }, ORG]
  ];
  const badges = ICONS3D.map(([d, bg], i) => { const sp = badge(d, bg); sp.scale.setScalar(.001); sp.userData = { a: i / ICONS3D.length * Math.PI * 2, r: 2.35 + (i % 2) * .35, y: (i % 3 - 1) * .9 }; mark.add(sp); return sp; });
  // orbit ring + particle field (the "data" around the brand)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.45, .006, 8, 220), new THREE.MeshBasicMaterial({ color: orange, transparent: true, opacity: .55 }));
  ring.rotation.x = 1.25; mark.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.9, .004, 8, 220), new THREE.MeshBasicMaterial({ color: navy, transparent: true, opacity: .35 }));
  ring2.rotation.set(1.1, .5, 0); mark.add(ring2);
  const dotOnRing = new THREE.Mesh(new THREE.SphereGeometry(.07, 16, 16), new THREE.MeshBasicMaterial({ color: orange })); ring.add(dotOnRing);

  const N = mobile ? 900 : 2200, pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const r = 4 + Math.random() * 9, th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
    pos.set([r * Math.sin(ph) * Math.cos(th), r * Math.sin(ph) * Math.sin(th) * .6, Math.min(r * Math.cos(ph) - 4, 2)], i * 3);
    const c = Math.random() < .18 ? orange : navy; col.set([c.r, c.g, c.b], i * 3);
  }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const dot = document.createElement('canvas'); dot.width = dot.height = 64; const dc = dot.getContext('2d');
  const grd = dc.createRadialGradient(32, 32, 0, 32, 32, 32); grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(.45, 'rgba(255,255,255,.9)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  dc.fillStyle = grd; dc.fillRect(0, 0, 64, 64);
  const pmat = new THREE.PointsMaterial({ map: new THREE.CanvasTexture(dot), alphaTest: .01, size: .06, vertexColors: true, transparent: true, opacity: .7, depthWrite: false, sizeAttenuation: true });
  const points = new THREE.Points(pg, pmat); scene.add(points);
  const leads = new THREE.Points(leadGeo, new THREE.PointsMaterial({ map: pmat.map, color: orange, size: .13, transparent: true, depthWrite: false, alphaTest: .01 })); chart.add(leads);

  // intro: bars grow (c), then the trend line draws and badges pop in (a)
  lineGeo.setDrawRange(0, 0); head.scale.setScalar(.001);
  const intro = { c: 0, a: 0 };
  const ltotal = lineGeo.index.count, tmp = new THREE.Vector3();

  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener('pointermove', e => { mouse.tx = e.clientX / innerWidth - .5; mouse.ty = e.clientY / innerHeight - .5; });
  function size() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  size(); addEventListener('resize', size);

  let vel = 0, running = true, t0 = performance.now();
  document.addEventListener('visibilitychange', () => { running = !document.hidden; if (running) loop(); });
  function loop() {
    if (!running) return;
    requestAnimationFrame(loop);
    if (api3d.paused) return;
    const t = (performance.now() - t0) / 1000;
    bars.forEach((m, i) => { const k = Math.min(1, Math.max(0, intro.c * 1.6 - i * .12)); const e = 1 - (1 - k) ** 3; m.scale.y = Math.max(.001, m.userData.h * e * (1 + Math.sin(t * 1.4 + i) * .025)); });
    lineGeo.setDrawRange(0, Math.floor(ltotal * intro.a / 6) * 6);
    head.scale.setScalar(Math.max(.001, Math.min(1, (intro.a - .9) / .1)));
    nodes.forEach((n, i) => n.scale.setScalar(Math.max(.001, Math.min(1, (intro.a * (nodes.length + 1) - i) * .8)) * (1 + Math.sin(t * 3 + i) * .08)));
    for (let i = 0; i < LEADS; i++) { leadT[i] = (leadT[i] + .0025 + (i % 5) * .0004) % 1; const tt = leadT[i] * intro.a; trend.getPoint(tt, tmp); leadPos.set([tmp.x + Math.sin(i * 7.1 + t * 2) * .06, tmp.y + Math.cos(i * 3.3 + t * 2) * .06, tmp.z], i * 3); }
    leadGeo.attributes.position.needsUpdate = true; leads.material.opacity = intro.a;
    badges.forEach((b, i) => { const u = b.userData, a = u.a + t * .22; b.position.set(Math.cos(a) * u.r, u.y + Math.sin(t * 1.1 + i) * .15, Math.sin(a) * u.r * .55); b.scale.setScalar(.62 * Math.min(1, Math.max(.001, intro.a * 2 - i * .15))); });
    mouse.x += (mouse.tx - mouse.x) * .05; mouse.y += (mouse.ty - mouse.y) * .05;
    vel *= .92;
    mark.position.lerp(stage.pos, .06);
    const s = mark.scale.x + (stage.s - mark.scale.x) * .06; mark.scale.setScalar(s);
    mark.rotation.y += ((stage.rotY + mouse.x * .6 + Math.sin(t * .4) * .18) - mark.rotation.y) * .06 + vel * .002;
    mark.rotation.x += ((mouse.y * .35 + Math.sin(t * .3) * .08) - mark.rotation.x) * .06;
    ring.rotation.z = t * .25; ring2.rotation.z = -t * .15;
    dotOnRing.position.set(Math.cos(t * 1.2) * 2.45, Math.sin(t * 1.2) * 2.45, 0);
    points.rotation.y = t * .02 + stage.rotY * .15; points.rotation.x = mouse.y * .1;
    // tone: brighter, additive particles on dark bands
    pmat.opacity = .55 + stage.tone * .35; pmat.size = .06 + stage.tone * .03;
    ring2.material.color.lerpColors(navy, new THREE.Color('#9fb7ff'), stage.tone);
    cam.position.x = mouse.x * .4; cam.position.y = -mouse.y * .3; cam.lookAt(0, 0, 0);
    renderer.render(scene, cam);
  }
  const api3d = { intro, kick: v => { vel += v; }, mark, paused: false };
  loop();
  return api3d;
}

/* ---------- 5. scroll choreography ---------- */
gsap.registerPlugin(ScrollTrigger);
let lenis = null;
if (!reduced && window.Lenis) {
  lenis = new Lenis({ lerp: .09, smoothWheel: true });
  lenis.on('scroll', e => { ScrollTrigger.update(); three?.kick(e.velocity); });
  gsap.ticker.add(t => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0);
}
const goTo = (h) => { const el = document.querySelector(h); if (!el) return; lenis ? lenis.scrollTo(el, { offset: -70, duration: 1.4 }) : el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }); };
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  const h = a.getAttribute('href'); if (h.length < 2) return;
  e.preventDefault(); goTo(h); $('#nav').classList.remove('open'); $('#menuBtn').setAttribute('aria-expanded', 'false');
});
$('#menuBtn').addEventListener('click', () => { const o = $('#nav').classList.toggle('open'); $('#menuBtn').setAttribute('aria-expanded', o); });

// per-section pose of the 3D mark: [x as share of half the screen width, y, rotY, scale]
// outside the hero the mark peeks in from the screen edge so it never sits on headings
const POSE = {
  home: [mobile ? .14 : .52, mobile ? 1.1 : -.3, -.35, mobile ? .54 : 1.04], services: [1.02, 1.9, .9, .62], industries: [1.04, 2.05, 2.2, .6],
  work: [1.03, 2.1, 3.4, .55], videos: [-1.03, 1.7, 4.6, .62], about: [1.04, -1.6, 5.8, .7],
  blogs: [-1.03, 1.9, 7, .55], faq: [1.03, -1.4, 7.6, .6], contact: [1.0, 1.7, 8.8, .8]
};
const halfW = () => 2.84 * innerWidth / innerHeight;
const PAPER = [245, 247, 251], NIGHT = [6, 18, 46];
const sections = $$('main section');
const toneOf = s => s.dataset.tone === 'dark' ? 1 : 0;
let current = null, toneNow = toneOf(sections[0] || document.body);
let poseId = 'home';
function setPose(id) {
  poseId = id; const p = POSE[id] || POSE.home; if (!stage.pos.set) return;
  if (id === 'home' && $('#heroVisual')) {
    // fit the scene inside the empty box reserved for it in the hero (works on every screen shape)
    const r = $('#heroVisual').getBoundingClientRect(), top = r.top + scrollY, W = innerWidth, H = innerHeight, hh = 2.84, hw = halfW();
    const cx = (r.left + r.width / 2) / W * 2 - 1, cy = 1 - (top + r.height / 2) / H * 2;
    const sc = Math.min(r.width / W * 2 * hw / 3.6, r.height / H * 2 * hh / 4.2);
    stage.pos.set(cx * hw, cy * hh - .25 * sc, 0); stage.rotY = p[2]; stage.s = Math.max(.2, sc); return;
  }
  stage.pos.set(p[0] * halfW(), p[1], 0); stage.rotY = p[2]; stage.s = p[3] * (mobile ? .7 : 1);
}
addEventListener('resize', () => setPose(poseId));
setPose('home');

$('#dots').innerHTML = sections.map(s => `<a href="#${s.id}" aria-label="${esc(s.dataset.label)}"><span>${esc(s.dataset.label)}</span></a>`).join('');
sections.forEach(s => ScrollTrigger.create({
  trigger: s, start: 'top 55%', end: 'bottom 55%',
  onToggle: self => { if (self.isActive) activate(s); }
}));
function activate(s) {
  if (current === s) return;
  const first = current === null; current = s;
  if (!first) sfx('whoosh');
  $$('#navlinks a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + s.id));
  $$('#dots a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + s.id));
  const to = toneOf(s);
  gsap.to({ v: toneNow }, { v: to, duration: 1, ease: 'power2.inOut', onUpdate() { toneNow = this.targets()[0].v; paint(toneNow); } });
}
function paint(v) {
  const c = PAPER.map((p, i) => Math.round(p + (NIGHT[i] - p) * v));
  document.body.style.background = `rgb(${c})`;
  document.body.classList.toggle('is-dark', v > .5);
  stage.tone = v;
}
// footer is always night
ScrollTrigger.create({ trigger: 'footer', start: 'top 80%', onEnter: () => paint(1), onLeaveBack: () => current && paint(toneOf(current)) });
// the 3D scene belongs to the hero only: it fades and stops rendering once the hero scrolls away
if (three) gsap.to('#gl', { opacity: 0, ease: 'none', scrollTrigger: { trigger: '#home', start: 'bottom 90%', end: 'bottom 35%', scrub: true, onUpdate: st => { three.paused = st.progress >= 1; } } });
gsap.to('#bar', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: .3 } });

// reveals
if (!reduced) {
  ScrollTrigger.batch('.reveal', { start: 'top 88%', onEnter: els => gsap.to(els, { opacity: 1, y: 0, duration: 1, ease: 'power3.out', stagger: .08 }) });
  // parallax drift on case + video rails
  $$('.rail').forEach(r => gsap.fromTo(r, { x: 60 }, { x: -20, ease: 'none', scrollTrigger: { trigger: r, start: 'top bottom', end: 'bottom top', scrub: true } }));
  // 3D tilt on service cards
  $$('.svc').forEach(c => {
    c.addEventListener('pointermove', e => { const b = c.getBoundingClientRect(); const x = (e.clientX - b.left) / b.width - .5, y = (e.clientY - b.top) / b.height - .5; c.style.transform = `rotateY(${x * 10}deg) rotateX(${-y * 10}deg) translateY(-4px)`; });
    c.addEventListener('pointerleave', () => { c.style.transform = ''; });
  });
}
if (reduced || document.documentElement.classList.contains('reduced')) $$('.reveal').forEach(e => { e.style.opacity = 1; e.style.transform = 'none'; });

// hero rotator
const rot = list(S.heroRotating); let ri = 0;
if (rot.length) {
  $('#rot').textContent = rot[0];
  if (!reduced && rot.length > 1) setInterval(() => {
    ri = (ri + 1) % rot.length; const el = $('#rot'); const w = rot[ri]; let i = 0;
    const del = setInterval(() => { el.textContent = el.textContent.slice(0, -1); if (!el.textContent) { clearInterval(del); const add = setInterval(() => { el.textContent = w.slice(0, ++i); if (i >= w.length) clearInterval(add); }, 45); } }, 25);
  }, 3200);
}

// intro sequence
function playIntro() {
  $('#intro').classList.add('done');
  const tl = gsap.timeline();
  if (three) tl.to(three.intro, { c: 1, duration: 1.6, ease: 'power3.inOut' }, 0).to(three.intro, { a: 1, duration: 1.1, ease: 'power2.out' }, 1.1);
  tl.from('#heroTitle .line span', { yPercent: 110, duration: 1.1, ease: 'power4.out', stagger: .12 }, .2)
    .from('#home .lead, #home .rot, #home .ctas, #home .stat', { opacity: 0, y: 24, duration: .9, stagger: .1, ease: 'power3.out' }, .55)
    .from('header', { y: -90, opacity: 0, duration: .9, ease: 'power3.out' }, .3);
}
const seen = (() => { try { return sessionStorage.getItem('cv-intro'); } catch { return null; } })();
if (reduced) { $('#intro').classList.add('done'); if (three) { three.intro.c = 1; three.intro.a = 1; } }
else setTimeout(playIntro, seen ? 200 : 1500);
try { sessionStorage.setItem('cv-intro', '1'); } catch {}

// rails: buttons + arrow keys
$$('[data-rail]').forEach(b => b.addEventListener('click', () => { const r = document.getElementById(b.dataset.rail); r.scrollBy({ left: b.dataset.dir * r.clientWidth * .8, behavior: 'smooth' }); }));
$$('.rail').forEach(r => r.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); r.scrollBy({ left: (e.key === 'ArrowRight' ? 1 : -1) * r.clientWidth * .8, behavior: 'smooth' }); } }));

// custom cursor
if (matchMedia('(hover:hover)').matches && !reduced) {
  const cur = $('#cursor'); let cx = 0, cy = 0, x = 0, y = 0;
  addEventListener('pointermove', e => { cx = e.clientX; cy = e.clientY; cur.classList.toggle('big', !!e.target.closest('a,button,.case,.short,.svc')); });
  gsap.ticker.add(() => { x += (cx - x) * .25; y += (cy - y) * .25; cur.style.transform = `translate(${x}px,${y}px)`; });
} else $('#cursor').remove();

/* ---------- 6. detail sheet ---------- */
const sheet = $('#sheet'), body = $('#sheetBody');
let lastFocus = null;
function openSheet(html, cls = '') {
  lastFocus = document.activeElement;
  body.innerHTML = html; sheet.className = 'open ' + cls; sheet.setAttribute('aria-hidden', 'false');
  requestAnimationFrame(() => sheet.classList.add('show'));
  sheet.querySelector('.panel').scrollTop = 0; lenis?.stop(); document.body.style.overflow = 'hidden';
  sheet.querySelector('.close').focus(); sfx('open');
}
function closeSheet() {
  sheet.classList.remove('show'); sheet.setAttribute('aria-hidden', 'true');
  setTimeout(() => { sheet.className = ''; body.innerHTML = ''; }, 500);
  lenis?.start(); document.body.style.overflow = ''; lastFocus?.focus?.();
}
sheet.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeSheet(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && sheet.classList.contains('open')) closeSheet(); });
const waBtn = msg => S.whatsappNumber ? `<a class="btn wa" href="${waLink(msg)}" target="_blank" rel="noopener">Discuss on WhatsApp</a>` : '';
const contactBtn = `<a class="btn primary" href="#contact" data-close>Get a free audit</a>`;

document.addEventListener('click', e => {
  const s = e.target.closest('[data-svc]');
  if (s) { const v = D.services.find(x => x.id === s.dataset.svc); return openSheet(`<div class="kicker" style="margin-top:40px">Service</div><h2 id="sheetTitle">${esc(v.title)}</h2>
    <div class="prose"><p>${esc(v.detail || v.summary)}</p></div>${list(v.points).length ? `<h4>What you get</h4><div class="tags">${list(v.points).map(p => `<span>${esc(p)}</span>`).join('')}</div>` : ''}
    <div class="ctas" style="margin-top:34px">${contactBtn}${waBtn(`Hi Crestovia, I'm interested in ${v.title}.`)}</div>`); }
  const c = e.target.closest('[data-case]');
  if (c) { const v = cases.find(x => x.id === c.dataset.case); return openSheet(`<div class="hero-img">${img(v.image, v.title)}</div>
    <div class="tags">${list(v.tags).map(p => `<span>${esc(p)}</span>`).join('')}</div><h2 id="sheetTitle">${esc(v.title)}</h2>
    <p class="lead">${esc([v.location, indName(v.industry)].filter(Boolean).join(' · '))}</p>
    ${pairs(v.metrics).length ? `<div class="metrics" style="margin-top:24px">${pairs(v.metrics).map(([a, b]) => `<div class="metric"><b>${esc(a)}</b><span>${esc(b)}</span></div>`).join('')}</div>` : ''}
    ${v.challenge ? `<h4>The challenge</h4><div class="prose"><p>${esc(v.challenge)}</p></div>` : ''}${v.solution ? `<h4>What we did</h4><div class="prose"><p>${esc(v.solution)}</p></div>` : ''}
    ${v.body ? `<div class="prose">${window.marked ? marked.parse(v.body) : esc(v.body)}</div>` : ''}
    <div class="ctas" style="margin-top:34px">${contactBtn}${waBtn(`Hi Crestovia, I saw your ${v.title} case study and want similar results.`)}</div>`); }
  const vd = e.target.closest('[data-vid]');
  if (vd) { const id = vd.dataset.vid, ig = vd.dataset.src === 'ig';
    const frame = ig ? `<iframe src="https://www.instagram.com/reel/${id}/embed/" title="${esc(vd.dataset.title)}" allow="autoplay; encrypted-media; picture-in-picture; clipboard-write" allowfullscreen scrolling="no"></iframe>`
      : `<iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0" title="${esc(vd.dataset.title)}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
    const link = ig ? `https://www.instagram.com/reel/${id}/` : `https://www.youtube.com/shorts/${id}`;
    return openSheet(`<div class="player${ig ? ' ig' : ''}">${frame}</div>
    <h2 id="sheetTitle" style="font-size:26px;margin-top:24px">${esc(vd.dataset.title)}</h2><p><a href="${link}" target="_blank" rel="noopener" style="color:var(--orange)">Open on ${ig ? 'Instagram' : 'YouTube'} ↗</a></p>`, 'video'); }
  const p = e.target.closest('[data-post]');
  if (p && !e.metaKey && !e.ctrlKey) { e.preventDefault(); const v = posts.find(x => x.slug === p.dataset.post); return openSheet(`${v.cover ? `<div class="hero-img">${img(v.cover, v.title)}</div>` : '<div style="height:40px"></div>'}
    <div class="kicker">${esc(v.category)}</div><h2 id="sheetTitle">${esc(v.title)}</h2><p class="lead" style="margin-bottom:26px">${esc(v.author || 'Crestovia Team')} · ${esc(v.date)}</p>
    <div class="prose">${window.marked ? marked.parse(v.body || '') : esc(v.body)}</div><div class="ctas" style="margin-top:34px">${contactBtn}${waBtn()}</div>`); }
});
$('#allPosts')?.addEventListener('click', () => {
  openSheet(`<div style="height:40px"></div><div class="kicker">Insights</div><h2 id="sheetTitle">All articles</h2><input class="search" id="postSearch" type="search" placeholder="Search articles" aria-label="Search articles"><div class="list" id="postList"></div>`);
  const draw = q => $('#postList').innerHTML = posts.filter(p => (p.title + p.excerpt + p.category).toLowerCase().includes(q)).map(p => `<a href="/blog/${esc(p.slug)}" data-post="${esc(p.slug)}"><small>${esc(p.category)} · ${esc(p.date)}</small><b>${esc(p.title)}</b><p>${esc(p.excerpt)}</p></a>`).join('') || '<p>No articles match.</p>';
  draw(''); $('#postSearch').addEventListener('input', e => draw(e.target.value.toLowerCase().trim()));
});

/* ---------- 7. lead form ---------- */
const form = $('#leadForm');
if (form) {
  const msgFromForm = () => { const f = new FormData(form); return `Hi Crestovia, I'm ${f.get('name') || ''}${f.get('company') ? ' from ' + f.get('company') : ''}. ${f.get('service') ? 'Interested in ' + f.get('service') + '. ' : ''}${f.get('budget') ? 'Budget: ' + f.get('budget') + '. ' : ''}${f.get('message') || ''}`.trim(); };
  const wa = $('#formWa');
  if (!S.whatsappNumber) wa.remove(); else { wa.href = waLink(); form.addEventListener('input', () => wa.href = waLink(msgFromForm())); }
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const out = $('#formMsg'); const f = Object.fromEntries(new FormData(form)); f.page = location.href;
    if (!f.name || !(f.phone || f.email)) { out.className = 'form-msg err'; out.textContent = 'Please add your name and phone number.'; return; }
    if (preview) { out.className = 'form-msg'; out.textContent = 'This is a preview, so nothing was sent. On your live site this saves the enquiry to your admin panel.'; return; }
    const btn = form.querySelector('[type=submit]'); btn.disabled = true; out.className = 'form-msg'; out.textContent = 'Sending…';
    try {
      const r = await fetch('/api/lead', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error);
      out.className = 'form-msg ok'; out.textContent = 'Thank you! We\'ll be in touch within 24 hours.'; sfx('success');
      window.gtag?.('event', 'generate_lead'); window.fbq?.('track', 'Lead');
      form.reset();
    } catch (err) { out.className = 'form-msg err'; out.textContent = (err.message || 'Something went wrong.') + ' You can also reach us on WhatsApp.'; }
    btn.disabled = false;
  });
}
if (preview) { const n = document.createElement('p'); n.className = 'preview-note'; n.textContent = 'Preview: images from your current site and YouTube load once this is deployed.'; $('#info')?.after(n); }

addEventListener('load', () => ScrollTrigger.refresh());
})();
