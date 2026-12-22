/* TripBuddy app: places / food / hotels, platform price comparison, BN-EN + BDT-USD, owner-only admin (Firebase Auth + Firestore). */
(function () {
'use strict';
const $ = s => document.querySelector(s);
const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; };
const FB = window.TB_FIREBASE || {}, CFG = FB.config || {}, HAS = !!(CFG.apiKey && CFG.projectId);
const S = { lang: ls('tb:lang') === 'en' ? 'en' : 'bn', cur: ls('tb:cur') === 'USD' ? 'USD' : 'BDT', tab: 'places', cmp: 'ride', q: '', bud: { foods: null, hotels: null }, rd: null, pick: {}, D: null, P: null, C: null, inst: null, tripEl: null, photos: {}, user: null };
const t = (b, e) => S.lang === 'bn' ? b : e;
const h = (tag, a, ...k) => { const e = document.createElement(tag); for (const x in a || {}) { const v = a[x]; if (x === 'class') e.className = v; else if (x.slice(0, 2) === 'on') e.addEventListener(x.slice(2), v); else if (v != null && v !== false) e.setAttribute(x, v === true ? '' : v); } k.flat().forEach(c => c != null && e.append(c)); return e; };
const N = n => new Intl.NumberFormat(S.lang === 'bn' ? 'bn-BD' : 'en-US', { maximumFractionDigits: 0 }).format(n);
const money = n => { if (S.cur === 'USD') { const u = n / S.D.fx.usdBdt; return '$' + u.toLocaleString('en-US', { minimumFractionDigits: u < 10 ? 2 : 0, maximumFractionDigits: u < 10 ? 2 : 0 }); } return '৳' + N(n); };
const dt = s => { const d = new Date(s + 'T00:00:00'); return isNaN(d) ? String(s) : d.toLocaleDateString(S.lang === 'bn' ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); };
const enc = encodeURIComponent, nm = o => (o && (o[S.lang] || o.en)) || '';
const fare = (m, km) => Math.max(m.min || 0, Math.round((m.base || 0) + (m.perKm || 0) * km));
const ICON = { places: '🏛️', foods: '🍽️', hotels: '🏨' };
const TABS = [['places', '🏛️', 'দর্শনীয় স্থান', 'Places'], ['foods', '🍽️', 'খাবার', 'Food'], ['hotels', '🏨', 'হোটেল', 'Hotels'], ['compare', '🧭', 'তুলনা', 'Compare']];

/* ---------- Data: seed JSON + Firestore (public REST read, no SDK) ---------- */
/* The database id is "(default)" on most projects but "default" on some newer ones; detect it once and remember. */
let fsB;
function fsBase() {
  if (!fsB) fsB = (async () => {
    const mk = id => 'https://firestore.googleapis.com/v1/projects/' + CFG.projectId + '/databases/' + id + '/documents/', saved = ls('tb:dbid');
    const ids = FB.databaseId ? [FB.databaseId] : saved ? [saved] : ['(default)', 'default'];
    for (const id of ids) { try { const r = await fetch(mk(id) + 'places?pageSize=1&key=' + CFG.apiKey); if (r.status !== 404) { ls('tb:dbid', id); return mk(id); } } catch (e) { fsB = null; return mk(ids[0]); } }
    ls('tb:dbid', ''); return mk(ids[0]);
  })();
  return fsB;
}
const dec = v => 'stringValue' in v ? v.stringValue : 'integerValue' in v ? +v.integerValue : 'doubleValue' in v ? v.doubleValue : 'booleanValue' in v ? v.booleanValue : v.mapValue ? decMap(v.mapValue.fields || {}) : v.arrayValue ? (v.arrayValue.values || []).map(dec) : null;
const decMap = f => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, dec(v)]));
async function fsGet(path) {
  const base = await fsBase(), u = base + path + (path.includes('?') ? '&' : '?') + 'key=' + CFG.apiKey;
  let r = await fetch(u);
  if (r.status === 403 && S.user) { try { r = await fetch(u, { headers: { Authorization: 'Bearer ' + await S.user.getIdToken() } }); } catch (e) {} }
  return r;
}
async function fsList(col) { const r = await fsGet(col + '?pageSize=300'); if (!r.ok) { const er = new Error(col + ' ' + r.status); er.status = r.status; throw er; } const j = await r.json(); return (j.documents || []).map(x => Object.assign(decMap(x.fields || {}), { id: x.name.split('/').pop() })); }
function merge(seed, docs) { const m = new Map(seed.map(x => [x.id, x])); docs.forEach(d => { if (d.del) m.delete(d.id); else m.set(d.id, Object.assign({}, m.get(d.id) || {}, d)); }); return [...m.values()]; }
const getJ = async u => { const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw new Error(u); return r.json(); };
async function loadAll() {
  try {
    const [D, P, C] = await Promise.all([getJ('/data.json'), getJ('/platforms.json'), getJ('/tb-compare.json')]);
    ls('tb:seed', JSON.stringify({ D, P, C }));
    return { D, P, C };
  } catch (e) { try { const c = JSON.parse(ls('tb:seed')); if (c && c.D) return c; } catch (x) {} throw e; }
}
async function withDb(x) { if (HAS) for (const k of ['places', 'foods', 'hotels']) { try { x.D[k] = merge(x.D[k], await fsList(k)); } catch (e) { S.dbFail = true; } } return x; }
async function reloadDb() { S.dbFail = false; for (const k of ['places', 'foods', 'hotels']) { try { S.D[k] = merge(S.D[k], await fsList(k)); } catch (e) { S.dbFail = true; } } paint(); }
const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); const im = e.target.querySelector('img[data-k]'); if (im) photo(im); } }), { rootMargin: '250px' }) : null;
async function photo(img) {
  const k = img.dataset.k; if (S.photos[k]) { img.src = S.photos[k]; img.hidden = false; return; }
  try { const r = await fsGet('photos/' + k); const j = await r.json(), d = j.fields && j.fields.d && j.fields.d.stringValue; if (d) { S.photos[k] = d; img.src = d; img.hidden = false; } } catch (e) {}
}

/* ---------- Shell ---------- */
function build() {
  $('#app').replaceChildren(
    h('header', null, h('img', { src: '/logo.png', alt: '', width: 38, height: 38 }), h('span', { class: 'brand' }, h('i', { class: 't' }, 'Trip'), ' ', h('i', { class: 'b' }, 'Buddy'), ' ', h('i', { class: 't' }, 'BD')), h('div', { class: 'ctl', id: 'ctl' })),
    h('main', null, h('div', { id: 'bar', class: 'bar' }), h('div', { id: 'list', class: 'list' }), h('div', { id: 'compare', hidden: true })),
    h('nav', { id: 'nav', 'aria-label': 'Main' }));
  paint();
}
function paintCtl() {
  const u = S.user;
  $('#ctl').replaceChildren(
    h('button', { 'aria-label': 'Language', onclick: () => { S.lang = S.lang === 'bn' ? 'en' : 'bn'; ls('tb:lang', S.lang); paint(); } }, S.lang === 'bn' ? 'EN' : 'বাং'),
    h('button', { 'aria-label': 'Currency', onclick: () => { S.cur = S.cur === 'BDT' ? 'USD' : 'BDT'; ls('tb:cur', S.cur); paint(); } }, S.cur === 'BDT' ? '৳ → $' : '$ → ৳'),
    h('button', { class: 'acct', 'aria-label': 'Account', onclick: acctOpen }, u ? ((u.displayName || u.email || '?')[0] || '?').toUpperCase() : '👤'));
}
function paint() {
  document.documentElement.lang = S.lang;
  paintCtl();
  $('#nav').replaceChildren(...TABS.map(([k, ic, b, e]) => h('button', { 'aria-current': String(S.tab === k), onclick: () => { S.tab = k; S.q = ''; paint(); window.scrollTo(0, 0); } }, h('span', null, ic), t(b, e))));
  const cmp = S.tab === 'compare';
  $('#bar').hidden = cmp; $('#list').hidden = cmp; $('#compare').hidden = !cmp;
  if (cmp) { paintCompare(); S.inst && S.inst.refresh(); return; }
  paintBar(); paintList();
}
function paintBar() {
  const kind = S.tab, kids = [h('input', { type: 'search', value: S.q, placeholder: t('নাম বা এলাকা দিয়ে খুঁজুন…', 'Search by name or area…'), 'aria-label': 'Search', oninput: e => { S.q = e.target.value; paintList(); } })];
  if (kind !== 'places') {
    const mx = Math.max(...S.D[kind].map(x => kind === 'foods' ? x.price : x.min)), cur = S.bud[kind] == null ? mx : Math.min(S.bud[kind], mx), lab = h('span');
    const setLab = v => { lab.textContent = t('সর্বোচ্চ বাজেট: ', 'Max budget: ') + money(v); };
    setLab(cur);
    kids.push(h('div', { class: 'bud' }, lab, h('input', { type: 'range', min: 0, max: mx, step: 50, value: cur, 'aria-label': 'Budget', oninput: e => { S.bud[kind] = +e.target.value; setLab(S.bud[kind]); paintList(); } })));
  }
  kids.push(h('div', { class: 'fx' }, t('সব দাম আনুমানিক · ', 'All prices are estimates · ') + '1 USD ≈ ৳' + N(S.D.fx.usdBdt) + t(' (আপডেট: ', ' (updated ') + dt(S.D.fx.updated) + ')'));
  $('#bar').replaceChildren(...kids);
}
function paintList() {
  const kind = S.tab, q = S.q.trim().toLowerCase(), b = S.bud[kind];
  const rows = S.D[kind].map((x, i) => [x, i]).filter(([x]) => (!q || [x.bn, x.en, x.ab, x.ae].join(' ').toLowerCase().includes(q)) && (b == null || (kind === 'foods' ? x.price : x.min) <= b));
  $('#list').replaceChildren(rows.length ? h('div', { class: 'cnt' }, t(N(rows.length) + 'টি ফলাফল', rows.length + ' results')) : h('p', { class: 'empty' }, t('কিছু পাওয়া যায়নি।', 'Nothing found.')), ...rows.map(([x, i]) => card(kind, x, i)));
}
const feeTxt = v => v == null ? '—' : v === 0 ? t('বিনামূল্যে', 'Free') : money(v);
const mapUrl = x => 'https://www.google.com/maps/search/?api=1&query=' + enc(x.en + ' Dhaka');
const lnk = (u, l) => h('a', { class: 'lk', href: u, target: '_blank', rel: 'noopener noreferrer' }, l + ' ↗');
const metaEl = u => h('div', { class: 'mt' }, h('span', { class: 'bd' }, t('আনুমানিক', 'Estimated')), h('span', null, t('সর্বশেষ আপডেট: ', 'Last updated: ') + dt(u)));
function card(kind, x, i) {
  const name = t(x.bn, x.en), note = t(x.nb || '', x.ne || ''), hue = 150 + (i % 8) * 9;
  const media = h('div', { class: 'ph', style: `background:linear-gradient(135deg,hsl(${hue} 40% 86%),hsl(${hue} 45% 72%))` }, h('span', null, ICON[kind]), h('i', null, N(i + 1)));
  if (x.img) media.append(h('img', { src: x.img, alt: name, loading: 'lazy' }));
  else if (x.ph) { const im = h('img', { alt: name, hidden: true, 'data-k': kind + '_' + x.id }); media.append(im); io ? io.observe(media) : photo(im); }
  const body = [h('h3', null, name, kind === 'hotels' ? h('span', { class: 'stars' }, ' ' + '★'.repeat(x.stars || 0)) : null), h('div', { class: 'ar' }, '📍 ' + t(x.ab, x.ae))];
  const btns = [];
  if (kind === 'places') {
    const f = x.fee || {};
    body.push(note ? h('p', null, note) : null, h('div', { class: 'fees' }, [['প্রাপ্তবয়স্ক', 'Adult', f.a], ['শিশু', 'Child', f.c], ['বিদেশি পর্যটক', 'Tourist', f.t]].map(([b, e, v]) => h('div', null, h('small', null, t(b, e)), h('b', null, feeTxt(v))))));
    btns.push(lnk(mapUrl(x), t('ম্যাপে দেখুন', 'View on map')));
  } else if (kind === 'foods') {
    body.push(note ? h('p', null, note) : null, h('div', { class: 'pr' }, t('জনপ্রতি ≈ ', 'Per person ≈ ') + money(x.price)));
    if (x.rest) btns.push(lnk(mapUrl(x), t('ম্যাপে দেখুন', 'View on map')));
    if (x.rest || x.ord) btns.push(h('button', { class: 'lk fill', onclick: () => openCmp('foods', x) }, '⚖ ' + t('তুলনা করুন', 'Compare')));
  } else {
    body.push(h('div', { class: 'pr' }, money(x.min) + ' – ' + money(x.max) + t(' / রাত', ' / night')));
    btns.push(lnk(mapUrl(x), t('ম্যাপে দেখুন', 'View on map')), h('button', { class: 'lk fill', onclick: () => openCmp('hotels', x) }, '⚖ ' + t('তুলনা করুন', 'Compare')));
  }
  return h('article', { class: 'pc' }, media, h('div', { class: 'pb' }, ...body, metaEl(S.D.updated), h('div', { class: 'lks' }, ...btns)));
}
/* ---------- Platform comparison (estimates; cheapest is suggested automatically) ---------- */
function plat(list, calc, q, unit) {
  const arr = list.filter(p => p.enabled !== false).map(p => Object.assign({ p }, calc(p))).sort((a, b) => a.typ - b.typ);
  return h('div', { class: 'prow' }, arr.map((r, i) => { const p = r.p, u = (p.url || '').replace('{q}', enc(q || ''));
    return h('div', { class: 'pl' + (i ? '' : ' best') }, h('img', { src: p.logo, alt: '', width: 44, height: 44 }),
      h('div', { class: 'pn' }, h('b', null, p.name), i ? null : h('em', null, '✔ ' + t('সবচেয়ে কম (আনুমানিক)', 'Lowest (estimated)')), p.nb ? h('small', null, t(p.nb, p.ne)) : null),
      h('div', { class: 'pp' }, h('b', null, money(r.lo) + ' – ' + money(r.hi)), unit ? h('small', null, unit) : null),
      /^https:\/\//.test(u) ? h('a', { class: 'lk', href: u, target: '_blank', rel: 'noopener noreferrer' }, t('খুলুন', 'Open') + ' ↗') : null); }));
}
const cmpNote = () => h('div', null, metaEl(S.P.updated), h('p', { class: 'mu' }, t('প্ল্যাটফর্মভেদে আনুমানিক হিসাব, লাইভ নয়। বুকিং বা অর্ডারের আগে সংশ্লিষ্ট অ্যাপে দাম যাচাই করুন।', 'Estimated per-platform figures, not live. Verify prices in the app before booking or ordering.')));
const calcFor = (kind, x) => kind === 'hotels' ? p => ({ typ: (x.min + x.max) / 2 * p.factor, lo: Math.round(x.min * p.factor), hi: Math.round(x.max * p.factor) }) : p => { const typ = x.price * p.factor; return { typ, lo: Math.round(typ * .95), hi: Math.round(typ * 1.1) }; };
const platKey = kind => kind === 'hotels' ? 'hotel' : 'food';
function modal(title) {
  let onClose = null; const body = h('div', { class: 'mb' }), close = () => { ov.remove(); onClose && onClose(); };
  const ov = h('div', { class: 'modal', onclick: e => { if (e.target === ov) close(); } }, h('div', { class: 'mbox', role: 'dialog', 'aria-label': title }, h('div', { class: 'mh' }, h('b', null, title), h('button', { onclick: close, 'aria-label': 'Close' }, '✕')), body));
  document.body.append(ov); return { body, close, onClose: f => { onClose = f; } };
}
function openCmp(kind, x) { const m = modal('⚖ ' + t(x.bn, x.en)); m.body.append(h('p', { class: 'mu' }, kind === 'hotels' ? t('রাতপ্রতি আনুমানিক ভাড়া', 'Estimated per night') : t('জনপ্রতি আনুমানিক খরচ (ডেলিভারিসহ)', 'Estimated per person (incl. delivery)')), plat(S.P[platKey(kind)], calcFor(kind, x), x.en + ' Dhaka'), cmpNote()); }
function paintCompare() {
  const box = $('#compare'), body = h('div');
  const subs = [['ride', '🚖', 'রাইড', 'Rides'], ['hotel', '🏨', 'হোটেল', 'Hotels'], ['food', '🍽️', 'খাবার', 'Food'], ['trip', '🧮', 'মোট খরচ', 'Trip cost']];
  box.replaceChildren(h('div', { class: 'tabs' }, subs.map(([k, ic, b, e]) => h('button', { 'aria-pressed': String(S.cmp === k), onclick: () => { S.cmp = k; paintCompare(); } }, ic + ' ' + t(b, e)))), body);
  if (S.cmp === 'ride') rideView(body); else if (S.cmp === 'trip') tripView(body); else pickView(body, S.cmp === 'hotel' ? 'hotels' : 'foods');
}
const fld = (l, el) => h('div', { class: 'fld' }, h('label', null, l), el);
const opts = (arr, val) => arr.map(([v, l]) => h('option', { value: v, selected: String(v) === String(val) }, l));
const hav = (p, q) => { const R = 6371, r = x => x * Math.PI / 180, dA = r(q.lat - p.lat), dO = r(q.lng - p.lng), s = Math.sin(dA / 2) ** 2 + Math.cos(r(p.lat)) * Math.cos(r(q.lat)) * Math.sin(dO / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(s)); };
function rideView(box) {
  const r = S.C.destinations.dhaka.ride, L = r.locations || [], rf = r.roadFactor || 1.4, ms = r.modes, out = h('div');
  const km2 = () => { const p = L.find(x => x.id === S.rd.from), q = L.find(x => x.id === S.rd.to); return p && q && p.id !== q.id ? Math.max(0.5, Math.round(hav(p, q) * rf * 10) / 10) : 0; };
  S.rd = S.rd || { from: 'airport', to: 'gulshan2', mode: ms[0].id, km: null };
  if (S.rd.km == null) S.rd.km = km2();
  const grp = { t: ['ট্রানজিট (স্টেশন/টার্মিনাল)', 'Transit (stations / terminals)'], a: ['এলাকা', 'Areas'], l: ['দর্শনীয় স্থান', 'Landmarks'] };
  const sel = key => h('select', { 'aria-label': key, onchange: e => { S.rd[key] = e.target.value; S.rd.km = km2(); km.value = S.rd.km || ''; draw(); } }, Object.keys(grp).map(g => h('optgroup', { label: t(grp[g][0], grp[g][1]) }, L.filter(x => x.g === g).map(x => h('option', { value: x.id, selected: x.id === S.rd[key] }, nm(x))))));
  const fromSel = sel('from'), toSel = sel('to');
  const km = h('input', { type: 'number', inputmode: 'decimal', min: 0.5, max: 500, step: 0.5, value: S.rd.km || '', oninput: e => { S.rd.km = Math.max(0, parseFloat(e.target.value) || 0); draw(); } });
  const msel = h('select', { onchange: e => { S.rd.mode = e.target.value; draw(); } }, opts(ms.map(m => [m.id, nm(m.name)]), S.rd.mode));
  const swap = h('button', { class: 'lk', type: 'button', 'aria-label': 'Swap', onclick: () => { [S.rd.from, S.rd.to] = [S.rd.to, S.rd.from]; fromSel.value = S.rd.from; toSel.value = S.rd.to; draw(); } }, '⇅ ' + t('অদলবদল', 'Swap'));
  function draw() {
    const m = ms.find(x => x.id === S.rd.mode) || ms[0], p = L.find(x => x.id === S.rd.from), q = L.find(x => x.id === S.rd.to);
    if (!(S.rd.km > 0)) { out.replaceChildren(h('p', { class: 'mu' }, t('দুটি আলাদা স্থান বেছে নিন, অথবা দূরত্ব লিখুন।', 'Pick two different places, or enter a distance.'))); return; }
    const f = fare(m, S.rd.km), mapU = p && q ? 'https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=' + p.lat + ',' + p.lng + '&destination=' + q.lat + ',' + q.lng : null;
    out.replaceChildren(h('p', { class: 'mu' }, t('ভাড়া = বেস + (প্রতি কি.মি. × দূরত্ব), তারপর প্ল্যাটফর্মের আনুমানিক হার। দূরত্ব আনুমানিক (সরল দূরত্ব × সড়ক ফ্যাক্টর), তাই ম্যাপে যাচাই করুন।', 'Fare = base + (per-km × distance), then each platform\'s estimated rate. Distance is approximate (straight line × road factor); verify on the map.')),
      plat(S.P.ride, pl => { const typ = f * pl.factor; return { typ, lo: Math.round(typ * r.variance[0]), hi: Math.round(typ * r.variance[1]) }; }, '', t('একটি গাড়ি', 'per vehicle')),
      ...(mapU ? [h('div', { class: 'lks', style: 'padding:0 16px' }, lnk(mapU, t('গুগল ম্যাপে রুট ও দূরত্ব যাচাই', 'Check route & distance on Google Maps')))] : []), cmpNote());
  }
  box.append(h('div', { class: 'cardx' }, fld(t('কোথা থেকে', 'From'), fromSel), h('div', { class: 'row' }, swap), fld(t('কোথায়', 'To'), toSel), fld(t('আনুমানিক দূরত্ব (কি.মি.)', 'Approx. distance (km)'), km), fld(t('যানবাহন', 'Vehicle'), msel)), out); draw();
}
function pickView(box, kind) {
  const items = S.D[kind].filter(x => kind === 'hotels' || x.rest || x.ord), out = h('div');
  if (!items.length) { box.append(h('p', { class: 'empty' }, t('কিছু নেই।', 'Nothing here.'))); return; }
  const cur = S.pick[kind] && items.find(x => x.id === S.pick[kind]) ? S.pick[kind] : items[0].id;
  const sel = h('select', { onchange: e => { S.pick[kind] = e.target.value; draw(); } }, opts(items.map(x => [x.id, t(x.bn, x.en)]), cur));
  function draw() { const x = items.find(y => y.id === sel.value) || items[0]; S.pick[kind] = x.id; out.replaceChildren(h('p', { class: 'mu' }, kind === 'hotels' ? t('রাতপ্রতি আনুমানিক ভাড়া', 'Estimated per night') : t('জনপ্রতি আনুমানিক খরচ (ডেলিভারিসহ)', 'Estimated per person (incl. delivery)')), plat(S.P[platKey(kind)], calcFor(kind, x), x.en + ' Dhaka'), cmpNote()); }
  box.append(h('div', { class: 'cardx' }, fld(kind === 'hotels' ? t('হোটেল', 'Hotel') : t('খাবার / রেস্টুরেন্ট', 'Food / restaurant'), sel)), out); draw();
}
function tripView(box) {
  if (!S.tripEl) { S.tripEl = h('div'); if (window.TripBuddyComparison) S.inst = TripBuddyComparison.init({ mount: S.tripEl, fab: false, getLang: () => S.lang, fmt: money, only: 'trip', source: { type: 'json', url: '/tb-compare.json' } }); else S.tripEl.textContent = t('মডিউল লোড হয়নি। রিলোড করুন।', 'Module failed to load. Reload.'); }
  box.append(S.tripEl);
}
/* ---------- Accounts (everyone can sign in) & Admin (owner only) ---------- */
const A = { kind: 'places', auth: null, db: null }; let fbP, fsP;
const gateSeen = () => { try { return sessionStorage.getItem('tb:gate') === '1'; } catch (e) { return false; } };
const gateSet = () => { try { sessionStorage.setItem('tb:gate', '1'); } catch (e) {} };
const jsLoad = u => new Promise((ok, no) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = no; document.head.append(s); });
const FBU = 'https://www.gstatic.com/firebasejs/10.12.2/';
function loadFb() { if (!fbP) fbP = (async () => { await jsLoad(FBU + 'firebase-app-compat.js'); await jsLoad(FBU + 'firebase-auth-compat.js'); if (!firebase.apps.length) firebase.initializeApp(CFG); A.auth = firebase.auth(); })(); return fbP; }
const enc2 = v => v === null || v === undefined ? { nullValue: null } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }) : typeof v === 'string' ? { stringValue: v } : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc2(x)])) } };
/* Writes go straight to the Firestore REST API with the signed-in user's token: fast, never hangs, and returns a clear error. */
async function fsSet(col, id, obj) {
  const tok = await S.user.getIdToken(true), ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 25000);
  try {
    const r = await fetch((await fsBase()) + col + '/' + enc(id) + '?' + Object.keys(obj).map(k => 'updateMask.fieldPaths=' + enc(k)).join('&') + '&key=' + CFG.apiKey, { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify({ fields: Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, enc2(v)])) }), signal: ctl.signal });
    if (!r.ok) { let j = {}; try { j = await r.json(); } catch (x) {} const er = new Error((j.error && j.error.message) || String(r.status)); er.code = String((j.error && j.error.status) || r.status).toLowerCase().replace(/_/g, '-'); throw er; }
  } finally { clearTimeout(to); }
}
const isOwner = u => !!(u && u.email && FB.ownerEmail && u.email.toLowerCase() === FB.ownerEmail.toLowerCase());
function openGate() {
  if ($('.gate')) return;
  const err = h('p', { class: 'err' }), em = h('input', { type: 'email', placeholder: 'Email', autocomplete: 'username' }), pw = h('input', { type: 'password', placeholder: t('পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)', 'Password (min 6 chars)'), autocomplete: 'current-password' });
  const msg = x => { const c = (x && x.code) || ''; err.textContent = c.includes('email-already') ? t('এই ইমেইলে অ্যাকাউন্ট আছে, লগইন করুন।', 'Account exists, please sign in.') : c.includes('weak') ? t('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের দিন।', 'Use at least 6 characters.') : c.includes('invalid-email') ? t('ইমেইল ঠিক নয়।', 'Invalid email.') : t('ইমেইল বা পাসওয়ার্ড ভুল।', 'Wrong email or password.'); };
  const go = fn => async ev => { ev.preventDefault(); err.textContent = ''; if (!em.value.trim() || !pw.value) { err.textContent = t('ইমেইল ও পাসওয়ার্ড দিন।', 'Enter email and password.'); return; } try { await fn(em.value.trim(), pw.value); } catch (x) { msg(x); } };
  const google = () => { const p = new firebase.auth.GoogleAuthProvider(); A.auth.signInWithPopup(p).catch(x => { if (x.code !== 'auth/popup-closed-by-user') A.auth.signInWithRedirect(p); }); };
  const g = h('div', { class: 'gate' }, h('div', { class: 'gbox' }, h('img', { src: '/logo.png', alt: '', width: 72, height: 72 }), h('h2', null, t('Trip Buddy BD-তে স্বাগতম', 'Welcome to Trip Buddy BD')), h('p', { class: 'mu' }, t('লগইন করুন অথবা এমনিই দেখুন।', 'Sign in, or just browse.')),
    h('button', { class: 'btn', type: 'button', onclick: google }, t('Google দিয়ে লগইন', 'Sign in with Google')), h('div', { class: 'or' }, t('অথবা', 'or')),
    h('form', { onsubmit: go((e, p) => A.auth.signInWithEmailAndPassword(e, p)) }, fld('Email', em), fld(t('পাসওয়ার্ড', 'Password'), pw), err,
      h('div', { class: 'row' }, h('button', { class: 'btn', type: 'submit' }, t('লগইন', 'Sign in')), h('button', { class: 'btn ghost', type: 'button', onclick: go((e, p) => A.auth.createUserWithEmailAndPassword(e, p)) }, t('নতুন অ্যাকাউন্ট', 'Sign up')))),
    h('button', { class: 'skipg', type: 'button', onclick: () => { gateSet(); g.remove(); } }, t('লগইন ছাড়া চালিয়ে যান →', 'Continue without login →'))));
  document.body.append(g);
}
function acctOpen() {
  if (!HAS) { modal(t('অ্যাকাউন্ট', 'Account')).body.append(h('p', null, t('লগইন চালু করতে firebase-config.js-এ Firebase তথ্য বসান (README দেখুন)।', 'To enable login, add your Firebase details in firebase-config.js (see README).'))); return; }
  if (!S.user) { if (A.auth) openGate(); return; }
  const u = S.user, m = modal(t('আমার অ্যাকাউন্ট', 'My account')), kids = [h('p', null, u.email || u.displayName)];
  if (isOwner(u)) {
    if (u.emailVerified) kids.push(h('button', { class: 'btn', onclick: () => { m.close(); adminOpen(); } }, '🛠 ' + t('অ্যাডমিন প্যানেল', 'Admin panel')));
    else kids.push(h('p', { class: 'mu' }, t('অ্যাডমিন চালু করতে ইমেইল ভেরিফাই করুন: লিংক পাঠান, ইনবক্সে ক্লিক করুন, তারপর "ভেরিফাই করেছি" চাপুন।', 'To enable admin, verify your email: send the link, click it in your inbox, then press "I verified".')), h('div', { class: 'row' }, h('button', { class: 'btn ghost', onclick: () => u.sendEmailVerification() }, t('লিংক পাঠান', 'Send link')), h('button', { class: 'btn', onclick: async () => { await u.reload(); await u.getIdToken(true); S.user = A.auth.currentUser; m.close(); acctOpen(); } }, t('ভেরিফাই করেছি', 'I verified'))));
  }
  m.body.append(...kids, h('div', { class: 'row' }, h('button', { class: 'btn ghost', onclick: () => { m.close(); A.auth.signOut(); } }, t('লগআউট', 'Sign out'))));
}
const fbErr = er => { const c = (er && er.code) || ''; if (er && er.name === 'AbortError') return t('সার্ভার সাড়া দিচ্ছে না (২৫ সেকেন্ড)। ইন্টারনেট দেখে আবার চেষ্টা করুন।', 'The server did not respond (25 s). Check your internet and try again.'); if (er && /Failed to fetch|NetworkError/i.test(er.message || '')) return t('ইন্টারনেট সংযোগ সমস্যা। নেট দেখে আবার চেষ্টা করুন।', 'Internet connection problem. Check your network and try again.'); return c.includes('permission') || c === '403' ? t('অনুমতি নেই (permission-denied): Firestore Rules-এর ইমেইল আর লগইনের ইমেইল মেলেনি, অথবা ইমেইল ভেরিফাই হয়নি। লগআউট করে Google দিয়ে আবার লগইন করুন।', 'Permission denied: the Firestore Rules email does not match your login, or the email is not verified. Sign out and sign in with Google again.') : c.includes('not-found') || c === '404' ? t('Firestore ডাটাবেস পাওয়া যায়নি। কনসোলে Create database করেছেন কি না দেখুন।', 'Firestore database not found. Check that you created it in the console.') : (c.includes('unavailable') || c.includes('network')) ? t('নেটওয়ার্ক সমস্যা, আবার চেষ্টা করুন।', 'Network problem, try again.') : (c.includes('invalid-argument') || c.includes('resource-exhausted') || c === '400' || c === '413') ? t('ছবি বা ডেটা বেশি বড়। ছোট ছবি দিন।', 'Photo or data is too large. Use a smaller photo.') : t('সেভ হয়নি: ', 'Save failed: ') + (c ? c + ' ' : '') + ((er && er.message) || ''); };
const toast = m => { const e = h('div', { class: 'toast' }, m); document.body.append(e); setTimeout(() => e.remove(), 2600); };
function adminOpen() {
  const u = S.user, m = modal('🛠 ' + t('অ্যাডমিন প্যানেল', 'Admin panel')), b = m.body;
  /* UI gating only: real protection is the Firestore rule in README. */
  if (!isOwner(u) || !u.emailVerified) { b.append(h('p', null, t('এই অ্যাকাউন্টের অ্যাডমিন অনুমতি নেই।', 'This account has no admin access.'))); return; }
  b.append(h('p', null, t('লোড হচ্ছে…', 'Loading…')));
  u.getIdToken(true).then(() => panel(b, u)).catch(() => b.replaceChildren(h('p', null, t('অ্যাডমিন লোড হয়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।', 'Could not load admin. Check your connection.'))));
}
async function diag(box) {
  box.replaceChildren(h('p', { class: 'mu' }, t('পরীক্ষা চলছে…', 'Testing…')));
  const base = await fsBase(), id = base.split('/databases/')[1].split('/')[0], L = [t('ডাটাবেস আইডি: ', 'Database id: ') + id];
  const call = async (p, hdr) => { try { return await fetch(base + p + (p.includes('?') ? '&' : '?') + 'key=' + CFG.apiKey, hdr ? { headers: hdr } : {}); } catch (e) { return null; } };
  const why = async r => { try { const j = await r.clone().json(); return (j.error && (j.error.message || j.error.status)) || ''; } catch (e) { return ''; } };
  const st = r => r ? r.status + (r.ok ? ' ✓' : ' ✗') : t('নেটওয়ার্ক সমস্যা ✗', 'network error ✗');
  const a = await call('places?pageSize=300&mask.fieldPaths=ph'), ja = a && a.ok ? await a.json() : {}, docs = ja.documents || [];
  L.push(t('১) সবার জন্য ডেটা পড়া: ', '1) Public read: ') + st(a) + (a && a.ok ? ' · ' + docs.length + t(' টি সেভ করা, ছবির ফ্ল্যাগ ', ' saved, photo flag ') + docs.filter(d => d.fields && d.fields.ph && d.fields.ph.booleanValue).length : ''));
  if (a && !a.ok) L.push('   ' + (await why(a)).slice(0, 140));
  const tok = S.user ? await S.user.getIdToken(true).catch(() => null) : null;
  const tr = tok ? await call('places?pageSize=1', { Authorization: 'Bearer ' + tok }) : null;
  L.push(t('২) লগইন অবস্থায় পড়া: ', '2) Read when signed in: ') + st(tr));
  let wok = false, wmsg = '';
  try { await fsSet('diag', 'ping', { t: String(Date.now()) }); wok = true; } catch (e) { wmsg = (e.code || '') + ' ' + (e.message || ''); }
  L.push(t('৩) পরীক্ষামূলক লেখা: ', '3) Test write: ') + (wok ? 'OK ✓' : '✗ ' + wmsg.slice(0, 120)));
  const p = await call('photos?pageSize=100&mask.fieldPaths=zz'), jp = p && p.ok ? await p.json() : {}, names = (jp.documents || []).map(d => d.name.split('/').pop());
  L.push(t('৪) ছবির রেকর্ড: ', '4) Photo records: ') + st(p) + (p && p.ok ? ' · ' + names.length + (names.length ? ' (' + names.join(', ') + ')' : '') : ''));
  const pubDenied = a && a.status === 403;
  const hint = !a ? t('→ ইন্টারনেট দেখুন।', '→ Check your internet.')
    : a.status === 404 ? t('→ ডাটাবেস আইডি ভুল বা ডাটাবেস নেই।', '→ Wrong database id or no database.')
    : pubDenied && wok ? t('→ লেখা চলছে, কিন্তু সবার জন্য পড়া বন্ধ। Rules-এ "allow read: if true;" লাইনটি যোগ করে Publish করুন। এই কারণেই রিফ্রেশে ছবি হারাচ্ছে।', '→ Writes work but public reads are blocked. Add "allow read: if true;" to the Rules and Publish. This is why photos vanish on refresh.')
    : pubDenied && tr && tr.ok ? t('→ লগইন করলে পড়া যায়, লেখা যায় না: Rules-এর ইমেইল লগইনের ইমেইলের সঙ্গে মিলছে না, অথবা ইমেইল ভেরিফাই নেই; আর সবার জন্য পড়াও বন্ধ।', '→ Signed-in reads work but writes do not: the Rules email does not match, or the email is not verified; public reads are also blocked.')
    : pubDenied ? t('→ পড়া-লেখা সবই বন্ধ। মনে হচ্ছে Rules Publish হয়নি, অথবা অন্য ডাটাবেসে বসেছে।', '→ Everything is blocked. The Rules were probably not published, or were saved on another database.')
    : (a.ok && docs.length && !names.length) ? t('→ ডেটা আছে কিন্তু ছবির রেকর্ড নেই: ছবি সেভ হয়নি, আবার চেষ্টা করুন।', '→ Data exists but no photo records: the photo was not saved, try again.')
    : t('→ সব ঠিক আছে ✓', '→ All good ✓');
  box.replaceChildren(...L.map(x => h('p', { class: x.startsWith('   ') ? 'err' : 'mu' }, x)), h('p', { class: hint.includes('ঠিক আছে') || hint.includes('All good') ? 'mu' : 'err' }, hint));
}
function panel(b, u) {
  const list = h('div', { class: 'alist' }), dbox = h('div');
  S.D[A.kind].forEach(x => list.append(h('div', { class: 'ai' }, h('span', null, t(x.bn, x.en)), h('div', null,
    h('button', { class: 'lk', onclick: () => form(b, u, x) }, '✏️'),
    h('button', { class: 'lk', 'aria-label': 'Delete', onclick: async () => { if (!confirm(t('মুছে ফেলবেন?', 'Delete this item?'))) return; try { await fsSet(A.kind, x.id, { del: true }); S.D[A.kind] = merge(S.D[A.kind], [{ id: x.id, del: true }]); paint(); panel(b, u); toast('✓ ' + t('মোছা হয়েছে', 'Deleted')); } catch (e) { alert(fbErr(e)); } } }, '🗑️')))));
  b.replaceChildren(h('div', { class: 'row sp' }, h('small', null, u.email)),
    h('div', { class: 'tabs' }, [['places', 'স্থান', 'Places'], ['foods', 'খাবার', 'Food'], ['hotels', 'হোটেল', 'Hotels']].map(([k, bn, en]) => h('button', { 'aria-pressed': String(A.kind === k), onclick: () => { A.kind = k; panel(b, u); } }, t(bn, en)))),
    h('button', { class: 'btn', onclick: () => form(b, u, null) }, '+ ' + t('নতুন যোগ করুন', 'Add new')), h('button', { class: 'lk', style: 'margin-top:8px', onclick: () => diag(dbox) }, '🔎 ' + t('সংযোগ পরীক্ষা', 'Connection test')), dbox, list);
}
function shrink(file) {
  return new Promise((ok, no) => { const fr = new FileReader(); fr.onerror = no; fr.onload = () => { const im = new Image(); im.onerror = no; im.onload = () => { const s = Math.min(1, 900 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); let q = .72, d = c.toDataURL('image/jpeg', q); while (d.length > 700000 && q > .35) { q -= .1; d = c.toDataURL('image/jpeg', q); } ok(d); }; im.src = fr.result; }; fr.readAsDataURL(file); });
}
function form(b, u, it) {
  const k = A.kind, x = it || {}, F = {}; let newPhoto = null;
  const inp = (key, label, type, val) => { const el = h('input', { type: type || 'text', value: val == null ? (x[key] == null ? '' : x[key]) : val, inputmode: type === 'number' ? 'numeric' : null }); F[key] = el; return fld(label, el); };
  const num = el => el.value.trim() === '' ? null : Math.max(0, +el.value);
  const prev = h('img', { class: 'prev', alt: '', hidden: true }), cur = x.img || S.photos[k + '_' + x.id]; if (cur) { prev.src = cur; prev.hidden = false; }
  const file = h('input', { type: 'file', accept: 'image/*', onchange: async e => { const f = e.target.files[0]; if (!f) return; try { newPhoto = await shrink(f); prev.src = newPhoto; prev.hidden = false; } catch (er) { err.textContent = t('ছবি পড়া যায়নি।', 'Could not read the image.'); } } });
  const err = h('p', { class: 'err' }), kids = [inp('bn', t('নাম (বাংলা)', 'Name (Bangla)')), inp('en', t('নাম (English)', 'Name (English)')), inp('ab', t('এলাকা (বাংলা)', 'Area (Bangla)')), inp('ae', t('এলাকা (English)', 'Area (English)')), inp('nb', t('বিবরণ (বাংলা)', 'Note (Bangla)')), inp('ne', t('বিবরণ (English)', 'Note (English)'))];
  if (k === 'places') kids.push(h('div', { class: 'tri' }, fld(t('প্রাপ্তবয়স্ক ৳', 'Adult ৳'), (F.a = h('input', { type: 'number', inputmode: 'numeric', value: (x.fee || {}).a == null ? '' : x.fee.a }))), fld(t('শিশু ৳', 'Child ৳'), (F.c = h('input', { type: 'number', inputmode: 'numeric', value: (x.fee || {}).c == null ? '' : x.fee.c }))), fld(t('বিদেশি পর্যটক ৳', 'Tourist ৳'), (F.t = h('input', { type: 'number', inputmode: 'numeric', value: (x.fee || {}).t == null ? '' : x.fee.t })))));
  if (k === 'foods') { F.rest = h('input', { type: 'checkbox', checked: !!x.rest }); F.ord = h('input', { type: 'checkbox', checked: !!x.ord }); kids.push(inp('price', t('জনপ্রতি দাম ৳', 'Price per person ৳'), 'number'), h('label', { class: 'chk' }, F.rest, t('রেস্টুরেন্টের নাম (ম্যাপ বাটন দেখাবে)', 'Named restaurant (shows map button)')), h('label', { class: 'chk' }, F.ord, t('অ্যাপে অর্ডার/তুলনা করা যায়', 'Orderable on apps (shows Compare)'))); }
  if (k === 'hotels') kids.push(inp('min', t('সর্বনিম্ন ভাড়া ৳', 'Min per night ৳'), 'number'), inp('max', t('সর্বোচ্চ ভাড়া ৳', 'Max per night ৳'), 'number'), inp('stars', t('তারকা (১–৫)', 'Stars (1–5)'), 'number'));
  const save = h('button', { class: 'btn', type: 'submit' }, t('সেভ', 'Save'));
  b.replaceChildren(h('form', { onsubmit: async e => {
    e.preventDefault(); err.textContent = '';
    if (!F.bn.value.trim() && !F.en.value.trim()) { err.textContent = t('একটি নাম দিন।', 'Enter a name.'); return; }
    const id = x.id || 'n' + Date.now().toString(36), o = { bn: F.bn.value.trim() || F.en.value.trim(), en: F.en.value.trim() || F.bn.value.trim(), ab: F.ab.value.trim(), ae: F.ae.value.trim() || F.ab.value.trim(), nb: F.nb.value.trim(), ne: F.ne.value.trim() };
    if (k === 'places') o.fee = { a: num(F.a), c: num(F.c), t: num(F.t) };
    if (k === 'foods') { o.price = num(F.price) || 0; o.rest = F.rest.checked; o.ord = F.ord.checked; }
    if (k === 'hotels') { o.min = num(F.min) || 0; o.max = Math.max(num(F.max) || 0, o.min); o.stars = Math.min(5, Math.max(1, num(F.stars) || 3)); }
    if (newPhoto) o.ph = true;
    save.disabled = true; err.textContent = t('সেভ হচ্ছে…', 'Saving…');
    try {
      await S.user.getIdToken(true);
      await fsSet(k, id, o);
      if (newPhoto) { await fsSet('photos', k + '_' + id, { d: newPhoto }); S.photos[k + '_' + id] = newPhoto; }
      S.D[k] = merge(S.D[k], [Object.assign({ id }, o)]); paint(); panel(b, u); toast('✓ ' + t('সেভ হয়েছে', 'Saved'));
    } catch (er) { save.disabled = false; err.textContent = fbErr(er); err.scrollIntoView({ block: 'center' }); }
  } }, h('b', null, it ? t('সম্পাদনা', 'Edit') : t('নতুন যোগ', 'Add new')), ...kids, fld(t('ছবি', 'Photo'), file), prev, err, h('div', { class: 'row' }, save, h('button', { class: 'btn ghost', type: 'button', onclick: () => panel(b, u) }, t('বাতিল', 'Cancel')))));
}
/* ---------- Boot ---------- */
const splash = $('#splash'), hide = () => splash.classList.add('gone');
$('#skip').addEventListener('click', hide); setTimeout(hide, 7000);
loadAll().then(withDb).then(x => { S.D = x.D; S.P = x.P; S.C = x.C; build(); if (HAS) loadFb().then(() => A.auth.onAuthStateChanged(u => { S.user = u; paintCtl(); if (u && S.dbFail) reloadDb(); if (u) { const g = $('.gate'); if (g) g.remove(); } else if (!gateSeen()) openGate(); })).catch(() => {}); }).catch(() => {
  $('#app').replaceChildren(h('div', { class: 'fail' }, h('p', null, 'ডেটা লোড করা যায়নি / Could not load data.'), h('button', { class: 'btn', onclick: () => location.reload() }, 'আবার চেষ্টা / Retry')));
});
})();
