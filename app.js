/* TripBuddy app: places / food / hotels lists, BN-EN + BDT-USD toggles, compare tab, owner-only admin (Firebase Auth). */
(function () {
'use strict';
const KEY = 'tb:data:v1', $ = s => document.querySelector(s);
const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; };
const S = { lang: ls('tb:lang') === 'en' ? 'en' : 'bn', cur: ls('tb:cur') === 'USD' ? 'USD' : 'BDT', tab: 'places', q: '', D: null, inst: null };
const t = (b, e) => S.lang === 'bn' ? b : e;
const h = (tag, a, ...k) => { const e = document.createElement(tag); for (const x in a || {}) { const v = a[x]; if (x === 'class') e.className = v; else if (x.slice(0, 2) === 'on') e.addEventListener(x.slice(2), v); else if (v != null && v !== false) e.setAttribute(x, v === true ? '' : v); } k.flat().forEach(c => c != null && e.append(c)); return e; };
const N = n => new Intl.NumberFormat(S.lang === 'bn' ? 'bn-BD' : 'en-US', { maximumFractionDigits: 0 }).format(n);
const money = n => { if (S.cur === 'USD') { const u = n / S.D.fx.usdBdt; return '$' + u.toLocaleString('en-US', { minimumFractionDigits: u < 10 ? 2 : 0, maximumFractionDigits: u < 10 ? 2 : 0 }); } return '৳' + N(n); };
const dt = s => { const d = new Date(s + 'T00:00:00'); return isNaN(d) ? String(s) : d.toLocaleDateString(S.lang === 'bn' ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); };
const enc = encodeURIComponent;
const TABS = [['places', '🏛️', 'দর্শনীয় স্থান', 'Places'], ['foods', '🍽️', 'খাবার', 'Food'], ['hotels', '🏨', 'হোটেল', 'Hotels'], ['compare', '🧭', 'খরচ তুলনা', 'Compare']];

async function loadData() {
  try { const r = await fetch('/data.json', { cache: 'no-cache' }); if (!r.ok) throw 0; const d = await r.json(); if (!d.places || !d.foods || !d.hotels || !d.fx) throw 0; ls(KEY, JSON.stringify(d)); return d; }
  catch (e) { try { const d = JSON.parse(ls(KEY)); if (d && d.places) return d; } catch (x) {} throw e; }
}
function build() {
  $('#app').replaceChildren(
    h('header', null, h('img', { src: '/logo.png', alt: '', width: 36, height: 36 }), h('span', { class: 'brand' }, 'Trip', h('b', null, 'Buddy')), h('div', { class: 'ctl', id: 'ctl' })),
    h('main', null, h('div', { id: 'bar', class: 'bar' }), h('div', { id: 'list', class: 'list' }), h('div', { id: 'compare', hidden: true })),
    h('nav', { id: 'nav', 'aria-label': 'Main' }));
  paint();
}
function paint() {
  document.documentElement.lang = S.lang;
  $('#ctl').replaceChildren(
    h('button', { 'aria-label': 'Language', onclick: () => { S.lang = S.lang === 'bn' ? 'en' : 'bn'; ls('tb:lang', S.lang); paint(); S.inst && S.inst.refresh(); } }, S.lang === 'bn' ? 'EN' : 'বাং'),
    h('button', { 'aria-label': 'Currency', onclick: () => { S.cur = S.cur === 'BDT' ? 'USD' : 'BDT'; ls('tb:cur', S.cur); paint(); S.inst && S.inst.refresh(); } }, S.cur === 'BDT' ? '৳ → $' : '$ → ৳'),
    h('button', { 'aria-label': 'Admin', onclick: adminModal }, '🔐'));
  $('#nav').replaceChildren(...TABS.map(([k, ic, b, e]) => h('button', { 'aria-current': String(S.tab === k), onclick: () => { S.tab = k; paint(); window.scrollTo(0, 0); } }, h('span', null, ic), t(b, e))));
  const cmp = S.tab === 'compare';
  $('#bar').hidden = cmp; $('#list').hidden = cmp; $('#compare').hidden = !cmp;
  if (cmp) { if (!S.inst) { if (window.TripBuddyComparison) S.inst = TripBuddyComparison.init({ mount: '#compare', fab: false, getLang: () => S.lang, fmt: money }); else $('#compare').textContent = t('তুলনা মডিউল লোড হয়নি। রিলোড করুন।', 'Comparison module failed to load. Reload.'); } return; }
  const inp = h('input', { type: 'search', value: S.q, placeholder: t('নাম বা এলাকা দিয়ে খুঁজুন…', 'Search by name or area…'), 'aria-label': 'Search', oninput: e => { S.q = e.target.value; paintList(); } });
  $('#bar').replaceChildren(inp, h('div', { class: 'fx' }, t('সব দাম আনুমানিক · ', 'All prices are estimates · ') + '1 USD ≈ ৳' + N(S.D.fx.usdBdt) + t(' (আপডেট: ', ' (updated ') + dt(S.D.fx.updated) + ')'));
  paintList();
}
function paintList() {
  const kind = S.tab, q = S.q.trim().toLowerCase(), all = S.D[kind];
  const rows = all.filter(x => !q || (x[0] + ' ' + x[1] + ' ' + x[2] + ' ' + x[3]).toLowerCase().includes(q));
  const list = $('#list');
  if (!rows.length) { list.replaceChildren(h('p', { class: 'empty' }, t('কিছু পাওয়া যায়নি।', 'Nothing found.'))); return; }
  list.replaceChildren(...rows.map((x, i) => card(kind, x, all.indexOf(x))));
}
function card(kind, x, i) {
  const name = t(x[0], x[1]), area = t(x[2], x[3]), q = enc(x[1] + ' Dhaka');
  let price, note = null, extra = null;
  if (kind === 'places') { price = x[4] === null ? t('প্রবেশ ফি ভিন্ন হতে পারে', 'Entry fee may vary') : x[4] === 0 ? t('প্রবেশ: বিনামূল্যে', 'Entry: free') : t('প্রবেশ: ', 'Entry: ') + money(x[4]); note = t(x[5], x[6]); }
  else if (kind === 'foods') { price = t('জনপ্রতি ≈ ', 'Per person ≈ ') + money(x[4]); note = t(x[5], x[6]); }
  else { price = money(x[4]) + ' – ' + money(x[5]) + t(' / রাত', ' / night'); extra = h('span', { class: 'stars', 'aria-label': x[6] + ' star' }, '★'.repeat(x[6])); }
  const hue = 150 + (i % 8) * 9, ic = { places: '🏛️', foods: '🍽️', hotels: '🏨' }[kind];
  const lnk = (u, l) => h('a', { class: 'lk', href: u, target: '_blank', rel: 'noopener noreferrer' }, l + ' ↗');
  return h('article', { class: 'pc' },
    h('div', { class: 'ph', style: `background:linear-gradient(135deg,hsl(${hue} 48% 24%),hsl(${hue} 55% 11%))` }, h('span', null, ic), h('i', null, N(i + 1))),
    h('div', { class: 'pb' }, h('h3', null, name, ' ', extra), h('div', { class: 'ar' }, '📍 ' + area), note ? h('p', null, note) : null, h('div', { class: 'pr' }, price),
      h('div', { class: 'mt' }, h('span', { class: 'bd' }, t('আনুমানিক', 'Estimated')), h('span', null, t('সর্বশেষ আপডেট: ', 'Last updated: ') + dt(S.D.updated))),
      h('div', { class: 'lks' }, lnk('https://www.google.com/maps/search/?api=1&query=' + q, t('ম্যাপে দেখুন', 'View on map')), kind === 'hotels' ? lnk('https://www.booking.com/searchresults.html?ss=' + q, 'Booking.com') : null)));
}
/* ---------- Admin (owner-only) ---------- */
let fbP;
function loadFb() {
  if (!fbP) fbP = (async () => { const b = 'https://www.gstatic.com/firebasejs/10.12.2/'; for (const f of ['firebase-app-compat.js', 'firebase-auth-compat.js']) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = b + f; s.onload = ok; s.onerror = no; document.head.append(s); }); if (!firebase.apps.length) firebase.initializeApp(window.TB_FIREBASE.config); })();
  return fbP;
}
function adminModal() {
  let unsub = null;
  const close = () => { if (unsub) unsub(); ov.remove(); };
  const body = h('div', { class: 'mb' });
  const ov = h('div', { class: 'modal', onclick: e => { if (e.target === ov) close(); } }, h('div', { class: 'mbox', role: 'dialog', 'aria-label': 'Admin' }, h('div', { class: 'mh' }, h('b', null, '🔐 ' + t('অ্যাডমিন প্যানেল', 'Admin panel')), h('button', { onclick: close, 'aria-label': 'Close' }, '✕')), body));
  document.body.append(ov);
  const C = window.TB_FIREBASE || {};
  if (!(C.config && C.config.apiKey && C.ownerEmail)) { body.append(h('p', null, t('অ্যাডমিন লগইন এখনো চালু হয়নি। firebase-config.js ফাইলে Firebase তথ্য ও মালিকের ইমেইল বসান (ধাপগুলো README-তে আছে)।', 'Admin login is not enabled yet. Add your Firebase details and owner email in firebase-config.js (steps in README).'))); return; }
  body.append(h('p', null, t('লোড হচ্ছে…', 'Loading…')));
  loadFb().then(() => {
    const auth = firebase.auth(), out = () => auth.signOut();
    unsub = auth.onAuthStateChanged(u => {
      if (!u) { body.replaceChildren(h('p', null, t('মালিকের Google অ্যাকাউন্ট দিয়ে লগইন করুন।', 'Sign in with the owner Google account.')), h('button', { class: 'btn', onclick: () => { const p = new firebase.auth.GoogleAuthProvider(); auth.signInWithPopup(p).catch(() => auth.signInWithRedirect(p)); } }, t('Google দিয়ে লগইন', 'Sign in with Google'))); return; }
      /* UI gating only. Protect any future writable data with Firebase security rules. */
      const owner = u.emailVerified && (u.email || '').toLowerCase() === C.ownerEmail.toLowerCase();
      if (!owner) { body.replaceChildren(h('p', null, t('এই অ্যাকাউন্টের অ্যাডমিন অনুমতি নেই।', 'This account has no admin access.')), h('button', { class: 'btn ghost', onclick: out }, t('লগআউট', 'Sign out'))); return; }
      const st = (l, v) => h('div', { class: 'st' }, h('b', null, v), h('span', null, l));
      body.replaceChildren(h('p', null, t('স্বাগতম, ', 'Welcome, ') + (u.displayName || u.email)),
        h('div', { class: 'sts' }, st(t('স্থান', 'Places'), N(S.D.places.length)), st(t('খাবার', 'Food'), N(S.D.foods.length)), st(t('হোটেল', 'Hotels'), N(S.D.hotels.length)), st('USD→BDT', '৳' + N(S.D.fx.usdBdt))),
        h('p', { class: 'mu' }, t('ডেটা আপডেট: ', 'Data updated: ') + dt(S.D.updated)),
        h('p', { class: 'mu' }, t('এখন ডেটা বদলাতে রিপোজিটরির data.json ও comparison.json এডিট করুন। অনলাইন এডিটর পরের ধাপে।', 'To change data now, edit data.json and comparison.json in the repository. An online editor comes in the next stage.')),
        h('button', { class: 'btn ghost', onclick: out }, t('লগআউট', 'Sign out')));
    });
  }).catch(() => body.replaceChildren(h('p', null, t('লগইন সিস্টেম লোড হয়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।', 'Could not load sign-in. Check your connection and retry.'))));
}
/* ---------- Boot ---------- */
const splash = $('#splash'), hide = () => splash.classList.add('gone');
$('#skip').addEventListener('click', hide); setTimeout(hide, 7000);
loadData().then(d => { S.D = d; build(); }).catch(() => {
  $('#app').replaceChildren(h('div', { class: 'fail' }, h('p', null, 'ডেটা লোড করা যায়নি / Could not load data.'), h('button', { class: 'btn', onclick: () => location.reload() }, 'আবার চেষ্টা / Retry')));
});
})();
