/* Trip Buddy BD – Comparison module (no API keys; data from /comparison.json).
   Usage: <script src="/comparison.js" defer></script>
          TripBuddyComparison.init();  // or init({mount:'#x', nav:'#bottom-nav', getLang:()=>'bn'}) */
(function (root, f) { const a = f(); if (typeof module === 'object' && module.exports) module.exports = a; else root.TripBuddyComparison = a; })(typeof self !== 'undefined' ? self : this, function () {
'use strict';
/* ---------- Data layer: swap/extend adapters (serverless, Supabase, Firebase) without touching the UI ---------- */
async function getJson(u) { const c = new AbortController(), t = setTimeout(() => c.abort(), 8000); try { const r = await fetch(u, { cache: 'no-cache', signal: c.signal }); if (!r.ok) throw new Error(r.status); return await r.json(); } finally { clearTimeout(t); } }
const adapters = { json: c => getJson(c.url || '/comparison.json'), endpoint: c => getJson(c.url) }; // later: registerAdapter('supabase', async cfg => ...) via your own serverless endpoint
const valid = d => d && typeof d === 'object' && d.destinations && typeof d.destinations === 'object';
const KEY = 'tbc:data:v1';
async function load(src) {
  let err;
  try { const d = await (adapters[src.type || 'json'] || adapters.json)(src); if (!valid(d)) throw new Error('bad data'); try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} return { data: d, cached: false }; } catch (e) { err = e; }
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (valid(d)) return { data: d, cached: true }; } catch (e) {}
  throw err;
}
/* ---------- Pure calculators ---------- */
const rnd = Math.round;
const fare = (m, km) => Math.max(m.min || 0, rnd((m.base || 0) + (m.perKm || 0) * km));
function ride(m, km, n, p, v) { v = v || [0.9, 1.2]; const f = fare(m, km), veh = Math.max(1, Math.ceil(p / (m.cap || 1))), t = f * veh * n; return { fare: f, veh, low: rnd(t * v[0]), typ: t, high: rnd(t * v[1]) }; }
const span = (t, q) => ({ low: rnd(t.min * q), typ: rnd(t.typ * q), high: rnd(t.max * q) });
function trip(o) {
  const hotel = span(o.hotel, o.rooms * o.nights), food = span(o.food, o.persons * (o.nights + 1)), r = o.ride, parts = { hotel, ride: r, food }, sub = {}, disc = {}, tot = {};
  ['low', 'typ', 'high'].forEach(k => {
    sub[k] = hotel[k] + r[k] + food[k]; let e = 0; const of = o.offer;
    if (of && of.percent) { (of.applies || []).forEach(a => e += parts[a][k]); e = Math.min(of.max || Infinity, rnd(e * of.percent / 100)); }
    disc[k] = e; tot[k] = sub[k] - e;
  });
  return { hotel, ride: r, food, sub, disc, tot };
}
/* ---------- UI ---------- */
const h = (t, a, ...k) => { const e = document.createElement(t); for (const x in a || {}) { const v = a[x]; if (x === 'class') e.className = v; else if (x.slice(0, 2) === 'on') e.addEventListener(x.slice(2), v); else if (v != null && v !== false) e.setAttribute(x, v === true ? '' : v); } k.flat().forEach(c => c != null && e.append(c)); return e; };
const CSS = `.tbc{--bg:#f4f8f5;--card:#fff;--bd:#d3e4da;--tx:#10281f;--mu:#587264;--ac:#0b6b4b;--wn:#b45309;color:var(--tx);background:var(--bg);font-size:15px;line-height:1.45;font-family:inherit;box-sizing:border-box;padding:12px 12px calc(24px + env(safe-area-inset-bottom));min-height:100%}
.tbc *{box-sizing:border-box}.tbc h2{font-size:18px;margin:0}.tbc h3{font-size:15px;margin:0 0 4px}
.tbc-ov{position:fixed;inset:0;z-index:9999;overflow-y:auto;-webkit-overflow-scrolling:touch;background:#0a2a21;padding-top:env(safe-area-inset-top)}.tbc-ov[hidden]{display:none}
.tbc-fab{position:fixed;right:12px;bottom:calc(76px + env(safe-area-inset-bottom));z-index:9998;min-height:44px;padding:0 16px;border:0;border-radius:22px;background:#d4af37;color:#1a1405;font-weight:700;font-family:inherit;box-shadow:0 4px 14px rgba(0,0,0,.4)}
.tbc-top,.tbc-row{display:flex;gap:8px;align-items:center;justify-content:space-between}.tbc-top{margin-bottom:10px}
.tbc-chips,.tbc-tabs{display:flex;gap:8px;overflow-x:auto;margin:8px 0;padding-bottom:2px}
.tbc button,.tbc select,.tbc input{font:inherit;min-height:44px;border-radius:12px;border:1px solid var(--bd);background:var(--card);color:var(--tx);padding:0 12px}
.tbc select option{color:#000}.tbc input,.tbc select{width:100%;font-size:16px}
.tbc button[aria-pressed=true],.tbc button[aria-selected=true]{background:var(--ac);color:#fff;font-weight:700;border-color:var(--ac)}.tbc button:disabled{opacity:.55}
.tbc-chips button,.tbc-tabs button{white-space:nowrap;flex:0 0 auto}
.tbc-card{background:var(--card);border:1px solid var(--bd);border-radius:14px;padding:12px;margin:10px 0}
.tbc-grid{display:grid;gap:10px}.tbc-meta{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:8px;font-size:12px;color:var(--mu)}
.tbc-badge{border:1px solid var(--wn);color:var(--wn);border-radius:99px;padding:1px 8px;font-weight:700}.tbc-warn{color:var(--wn)}
.tbc-price{font-size:19px;font-weight:700;color:var(--ac)}.tbc-mu{color:var(--mu);font-size:13px}
.tbc-links{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.tbc a.tbc-link{display:inline-flex;align-items:center;min-height:40px;padding:0 12px;border:1px solid var(--ac);border-radius:20px;color:var(--ac);text-decoration:none;font-size:14px}
.tbc label{display:block;font-size:13px;color:var(--mu);margin:8px 0 3px}.tbc-two{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.tbc-sk{height:70px;border-radius:14px;margin:10px 0;background:linear-gradient(90deg,rgba(11,107,75,.06),rgba(11,107,75,.15),rgba(11,107,75,.06));background-size:200% 100%;animation:tbcs 1.2s infinite}@keyframes tbcs{to{background-position:-200% 0}}
.tbc-big{font-size:24px;font-weight:800;color:var(--ac)}.tbc-sum{display:flex;justify-content:space-between;gap:8px;padding:4px 0;border-bottom:1px dashed var(--bd)}
@media(min-width:720px){.tbc{max-width:900px;margin:0 auto}.tbc-grid{grid-template-columns:1fr 1fr 1fr}}`;

function init(o) {
  o = Object.assign({ source: { type: 'json', url: '/comparison.json' }, fab: true }, o || {});
  if (!document.getElementById('tbc-style')) document.head.append(h('style', { id: 'tbc-style' }, CSS));
  const rootEl = h('section', { class: 'tbc', id: 'tb-compare' });
  let ov = null, D = null, cached = false, started = false, bodyOv = '';
  const S = { lang: 'bn', dest: null, tab: o.only || 'hotel', c: {} };
  try { S.lang = localStorage.getItem('tbc:lang') || ((document.documentElement.lang || 'bn').slice(0, 2) === 'en' ? 'en' : 'bn'); } catch (e) {}
  const lang = () => { try { return o.getLang ? o.getLang() : S.lang; } catch (e) { return S.lang; } };
  const t = (b, e) => lang() === 'bn' ? b : e;
  const nm = x => (x && x.name && (x.name[lang()] || x.name.en)) || '';
  const lb = x => (x.label && (x.label[lang()] || x.label.en)) || '';
  const N = n => new Intl.NumberFormat(lang() === 'bn' ? 'bn-BD' : 'en-BD', { maximumFractionDigits: 0 }).format(n);
  const M = n => o.fmt ? o.fmt(n) : '৳' + N(n), R = (a, b) => M(a) + ' – ' + M(b);
  const dt = s => { const d = new Date(s + 'T00:00:00'); return isNaN(d) ? String(s || '—') : d.toLocaleDateString(lang() === 'bn' ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); };
  const dest = () => D.destinations[S.dest];
  const upd = d => d.updated || D.updated;

  function meta(u) {
    const old = u && (Date.now() - new Date(u + 'T00:00:00')) / 864e5 > 45;
    return h('div', { class: 'tbc-meta' }, h('span', { class: 'tbc-badge' }, t('আনুমানিক', 'Estimated')), h('span', null, t('সর্বশেষ আপডেট: ', 'Last updated: ') + dt(u)), old ? h('span', { class: 'tbc-warn' }, t('⚠ পুরনো হতে পারে', '⚠ may be outdated')) : null);
  }
  const links = (list, extra) => h('div', null, h('div', { class: 'tbc-mu' }, t('তুলনা করুন ও খুলুন', 'Compare & Open')), h('div', { class: 'tbc-links' }, (extra || []).concat(list || []).filter(l => /^https:\/\//.test(l.url)).map(l => h('a', { class: 'tbc-link', href: l.url, target: '_blank', rel: 'noopener noreferrer' }, l.label + ' ↗'))));

  function resetCalc() {
    const d = dest(), r = d.ride || {}, rt = (r.routes || [])[0];
    S.c = { nights: 2, persons: 2, rooms: 1, roomsSet: false, hotel: ((d.hotels || [])[1] || (d.hotels || [])[0] || {}).id, mode: ((r.modes || [])[0] || {}).id, route: rt && rt.id, km: rt ? rt.km : 5, rides: 2, food: (((d.food || {}).tiers || [])[1] || ((d.food || {}).tiers || [])[0] || {}).id, offer: 'none' };
  }
  const num = (v, lo, hi) => Math.min(hi, Math.max(lo, parseFloat(v) || lo));
  const field = (l, el) => h('div', null, h('label', null, l), el);
  const sel = (items, val, fn) => h('select', { onchange: e => fn(e.target.value) }, items.map(([v, l]) => h('option', { value: v, selected: v === val }, l)));
  const numIn = (val, lo, hi, fn, step) => h('input', { type: 'number', inputmode: step ? 'decimal' : 'numeric', min: lo, max: hi, step: step || 1, value: val, oninput: e => fn(num(e.target.value, lo, hi)) });

  function hotelsView() {
    const d = dest();
    return h('div', null, h('div', { class: 'tbc-grid' }, (d.hotels || []).map(x => h('div', { class: 'tbc-card' }, h('h3', null, nm(x)), h('div', { class: 'tbc-price' }, R(x.min, x.max)), h('div', { class: 'tbc-mu' }, t('প্রতি রাত · সাধারণত ', 'per night · typical ') + M(x.typ)), meta(upd(d))))), links(d.hotelLinks));
  }
  function foodView() {
    const d = dest(), f = d.food || {};
    return h('div', null, h('div', { class: 'tbc-grid' }, (f.tiers || []).map(x => h('div', { class: 'tbc-card' }, h('h3', null, nm(x)), h('div', { class: 'tbc-price' }, R(x.min, x.max)), h('div', { class: 'tbc-mu' }, t('জনপ্রতি প্রতিদিন · সাধারণত ', 'per person / day · typical ') + M(x.typ)), meta(upd(d))))), links(f.links));
  }
  const hav = (a, b) => { const R = 6371, q = x => x * Math.PI / 180, dA = q(b.lat - a.lat), dO = q(b.lng - a.lng), s = Math.sin(dA / 2) ** 2 + Math.cos(q(a.lat)) * Math.cos(q(b.lat)) * Math.sin(dO / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(s)); };
  function placeSel(d, after) {
    const L = (d.ride || {}).locations || [], rf = (d.ride || {}).roadFactor || 1.4;
    if (!L.length) return field(t('রুট', 'Route'), routeSel(d, after));
    if (!S.c.from) { S.c.from = 'airport'; S.c.to = 'gulshan2'; }
    const km = () => { const a = L.find(x => x.id === S.c.from), b = L.find(x => x.id === S.c.to); return a && b && a.id !== b.id ? Math.max(0.5, Math.round(hav(a, b) * rf * 10) / 10) : 0.5; };
    const info = h('div', { class: 'tbc-mu' }), upd2 = () => { info.textContent = t('আনুমানিক দূরত্ব: ', 'Approx. distance: ') + N(S.c.km) + ' km'; };
    S.c.km = km(); upd2();
    const mk = key => h('select', { onchange: e => { S.c[key] = e.target.value; S.c.km = km(); upd2(); after(); } }, L.map(x => h('option', { value: x.id, selected: x.id === S.c[key] }, x[lang()] || x.en)));
    return h('div', null, field(t('কোথা থেকে', 'From'), mk('from')), field(t('কোথায়', 'To'), mk('to')), info);
  }
  function routeSel(d, after) {
    const rs = (d.ride || {}).routes || [];
    return sel(rs.map(r => [r.id, lb(r) + ' (~' + N(r.km) + ' km)']).concat([['custom', t('নিজের দূরত্ব দিন', 'Custom distance')]]), S.c.route, v => { S.c.route = v; const r = rs.find(x => x.id === v); if (r) S.c.km = r.km; after(); });
  }
  function rideView() {
    const d = dest(), rd = d.ride || {}, out = h('div'), kmIn = numIn(S.c.km, 0.5, 500, v => { S.c.km = v; S.c.route = 'custom'; paint(); }, 0.5);
    const rsel = routeSel(d, () => { kmIn.value = S.c.km; paint(); });
    function paint() {
      const rs = rd.routes || [], r = rs.find(x => x.id === S.c.route), kmv = S.c.km;
      rsel.value = S.c.route;
      const mapUrl = r ? 'https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=' + encodeURIComponent(r.from) + '&destination=' + encodeURIComponent(r.to) : 'https://www.google.com/maps';
      out.replaceChildren(h('div', { class: 'tbc-grid' }, (rd.modes || []).map(m => { const e = ride(m, kmv, 1, 1, rd.variance); return h('div', { class: 'tbc-card' }, h('h3', null, nm(m)), h('div', { class: 'tbc-price' }, R(e.low, e.high)), h('div', { class: 'tbc-mu' }, t('প্রতি যাত্রা (একটি গাড়ি) · ', 'per ride (one vehicle) · ') + M(m.base) + ' + ' + M(m.perKm) + '/km'), h('div', { class: 'tbc-mu' }, t('সর্বনিম্ন ভাড়া ', 'Min fare ') + M(m.min || 0) + t(' · ধারণক্ষমতা ', ' · seats ') + N(m.cap || 1)), meta(upd(d))); })), links(rd.links, [{ label: t('গুগল ম্যাপে রুট', 'Route on Google Maps'), url: mapUrl }]));
    }
    paint();
    return h('div', null, h('div', { class: 'tbc-card' }, field(t('রুট', 'Route'), rsel), field(t('দূরত্ব (কি.মি.)', 'Distance (km)'), kmIn), h('div', { class: 'tbc-mu' }, t('ভাড়া = বেস ভাড়া + (প্রতি কি.মি. রেট × দূরত্ব)। দূরত্ব আনুমানিক, ম্যাপে যাচাই করুন।', 'Fare = base fare + (per-km rate × distance). Distance is approximate; verify on the map.'))), out);
  }
  function tripView() {
    const d = dest(), c = S.c, rd = d.ride || {}, out = h('div'), roomsIn = numIn(c.rooms, 1, 20, v => { c.rooms = v; c.roomsSet = true; paint(); });
    const offers = D.offers || [{ id: 'none', name: { bn: 'কোনো অফার নয়', en: 'No offer' }, percent: 0, applies: [] }];
    function paint() {
      const hotel = (d.hotels || []).find(x => x.id === c.hotel), food = ((d.food || {}).tiers || []).find(x => x.id === c.food), mode = (rd.modes || []).find(x => x.id === c.mode);
      if (!hotel || !food || !mode) { out.replaceChildren(h('div', { class: 'tbc-card tbc-warn' }, t('এই গন্তব্যের ডেটা অসম্পূর্ণ।', 'Data for this destination is incomplete.'))); return; }
      const of = offers.find(x => x.id === c.offer), r = trip({ hotel, food, nights: c.nights, persons: c.persons, rooms: c.rooms, ride: ride(mode, c.km, c.rides, c.persons, rd.variance), offer: of }), row = (l, v) => h('div', { class: 'tbc-sum' }, h('span', null, l), h('b', null, R(v.low, v.high)));
      out.replaceChildren(h('div', { class: 'tbc-card' }, h('h3', null, t('আনুমানিক মোট খরচ', 'Estimated full-trip cost')), row(t('হোটেল', 'Hotel') + ` (${N(c.rooms)}×${N(c.nights)})`, r.hotel), row(t('রাইড', 'Rides') + ` (${N(r.ride.veh)} ${t('গাড়ি', 'veh')} × ${N(c.rides)})`, r.ride), row(t('খাবার', 'Food'), r.food), row(t('উপমোট', 'Subtotal'), { low: r.sub.low, high: r.sub.high }),
        r.disc.typ ? h('div', { class: 'tbc-sum' }, h('span', null, t('অফার ছাড় (আনুমানিক) – ', 'Offer discount (est.) – ') + nm(of)), h('b', null, '− ' + M(r.disc.typ))) : null,
        h('div', { class: 'tbc-big' }, R(r.tot.low, r.tot.high)), h('div', { class: 'tbc-mu' }, t('সাধারণত ≈ ', 'Typical ≈ ') + M(r.tot.typ) + t(' · জনপ্রতি ≈ ', ' · per person ≈ ') + M(r.tot.typ / c.persons)), meta(upd(d)),
        h('div', { class: 'tbc-mu' }, t('অফারের হার সময়ভেদে বদলায়; পেমেন্টের আগে অ্যাপে যাচাই করুন।', 'Offer rates change; verify in the payment app before paying.'))),
        links([].concat((d.hotelLinks || []).slice(0, 2), (rd.links || []).slice(0, 1), ((d.food || {}).links || []).slice(0, 1))));
    }
    return h('div', null, h('div', { class: 'tbc-card' },
      h('div', { class: 'tbc-two' }, field(t('রাত', 'Nights'), numIn(c.nights, 1, 30, v => { c.nights = v; paint(); })), field(t('ভ্রমণকারী', 'Travellers'), numIn(c.persons, 1, 40, v => { c.persons = v; if (!c.roomsSet) { c.rooms = Math.ceil(v / 2); roomsIn.value = c.rooms; } paint(); }))),
      h('div', { class: 'tbc-two' }, field(t('রুম', 'Rooms'), roomsIn), field(t('রাইড সংখ্যা (একমুখী)', 'Rides (one-way)'), numIn(c.rides, 0, 40, v => { c.rides = v; paint(); }))),
      field(t('হোটেল ধরন', 'Hotel tier'), sel((d.hotels || []).map(x => [x.id, nm(x)]), c.hotel, v => { c.hotel = v; paint(); })),
      field(t('রাইডের ধরন', 'Ride type'), sel((rd.modes || []).map(x => [x.id, nm(x)]), c.mode, v => { c.mode = v; paint(); })),
      placeSel(d, paint),
      field(t('খাবারের ধরন', 'Food tier'), sel(((d.food || {}).tiers || []).map(x => [x.id, nm(x)]), c.food, v => { c.food = v; paint(); })),
      field(t('পেমেন্ট অফার (আনুমানিক)', 'Payment offer (estimate)'), sel(offers.map(x => [x.id, nm(x) + (x.percent ? ` ${N(x.percent)}%` : '')]), c.offer, v => { c.offer = v; paint(); }))), (paint(), out));
  }

  function render() {
    const T = [['hotel', t('হোটেল', 'Hotels')], ['ride', t('রাইড', 'Rides')], ['food', t('খাবার', 'Food')], ['trip', t('মোট খরচ', 'Trip Cost')]];
    const top = h('div', { class: 'tbc-top' }, h('h2', null, t('🧭 তুলনা: হোটেল · রাইড · খাবার', '🧭 Compare: Hotel · Ride · Food')), h('div', { class: 'tbc-row' },
      o.getLang ? null : h('button', { 'aria-label': 'Language', onclick: () => { S.lang = lang() === 'bn' ? 'en' : 'bn'; try { localStorage.setItem('tbc:lang', S.lang); } catch (e) {} render(); } }, lang() === 'bn' ? 'EN' : 'বাং'),
      ov ? h('button', { 'aria-label': t('বন্ধ', 'Close'), onclick: close }, '✕') : null));
    const body = h('div');
    if (!D) { rootEl.replaceChildren(top, h('div', { 'aria-busy': 'true' }, h('div', { class: 'tbc-sk' }), h('div', { class: 'tbc-sk' }), h('div', { class: 'tbc-sk' }), h('div', { class: 'tbc-mu' }, t('লোড হচ্ছে…', 'Loading…')))); return; }
    const chips = h('div', { class: 'tbc-chips' }, Object.keys(D.destinations).map(k => { const d = D.destinations[k], on = d.status === 'active'; return h('button', { 'aria-pressed': k === S.dest, disabled: !on, onclick: () => { S.dest = k; resetCalc(); render(); } }, nm(d) + (on ? '' : ' · ' + t('শীঘ্রই', 'Soon'))); }));
    const tabs = h('div', { class: 'tbc-tabs', role: 'tablist' }, T.map(([k, l]) => h('button', { role: 'tab', 'aria-selected': S.tab === k, onclick: () => { S.tab = k; render(); } }, l)));
    body.append({ hotel: hotelsView, ride: rideView, food: foodView, trip: tripView }[S.tab]());
    rootEl.replaceChildren(...[o.only ? null : top, cached ? h('div', { class: 'tbc-card tbc-warn' }, t('সংরক্ষিত কপি দেখানো হচ্ছে (অফলাইন/লোড ব্যর্থ)।', 'Showing a saved copy (offline / load failed).')) : null, o.only ? null : chips, o.only ? null : tabs, body, h('p', { class: 'tbc-mu' }, (D.disclaimer && (D.disclaimer[lang()] || D.disclaimer.en)) || '')].filter(Boolean));
  }
  function fail() {
    rootEl.replaceChildren(h('div', { class: 'tbc-card' }, h('h3', null, t('ডেটা লোড করা যায়নি', 'Could not load comparison data')), h('p', { class: 'tbc-mu' }, t('ইন্টারনেট চেক করে আবার চেষ্টা করুন। ততক্ষণ সরাসরি খুলে দেখতে পারেন:', 'Check your connection and retry. Meanwhile you can open these directly:')), h('button', { onclick: start }, t('আবার চেষ্টা', 'Retry')), links([{ label: 'Google Maps', url: 'https://www.google.com/maps' }, { label: 'Booking.com', url: 'https://www.booking.com/' }, { label: 'Pathao', url: 'https://pathao.com/' }])));
  }
  function start() {
    started = true; D = null; render();
    load(o.source).then(r => { D = r.data; cached = r.cached; if (!D.destinations[S.dest] || D.destinations[S.dest].status !== 'active') S.dest = Object.keys(D.destinations).find(k => D.destinations[k].status === 'active'); if (!S.dest) throw new Error('no active destination'); resetCalc(); render(); }).catch(() => fail());
  }
  function open() { if (ov) { ov.hidden = false; bodyOv = document.body.style.overflow; document.body.style.overflow = 'hidden'; } if (!started) start(); }
  function close() { if (ov) { ov.hidden = true; document.body.style.overflow = bodyOv; } }

  if (o.mount) { (typeof o.mount === 'string' ? document.querySelector(o.mount) : o.mount).append(rootEl); start(); }
  else {
    ov = h('div', { class: 'tbc-ov', hidden: true }, rootEl); document.body.append(ov);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    if (o.fab) document.body.append(h('button', { class: 'tbc-fab', onclick: open }, '🧭 ' + t('তুলনা', 'Compare')));
  }
  if (o.nav) { const n = typeof o.nav === 'string' ? document.querySelector(o.nav) : o.nav; if (n) n.append(h('button', { class: o.navClass || '', onclick: () => (o.mount ? rootEl.scrollIntoView() : open()) }, t('তুলনা', 'Compare'))); }
  return { open, close, reload: start, tab: function (k) { S.tab = k; if (D) render(); }, refresh: function () { if (D) render(); } };
}
return { init, registerAdapter: (n, fn) => { adapters[n] = fn; }, calc: { fare, ride, trip } };
});
