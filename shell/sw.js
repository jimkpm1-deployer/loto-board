// Opens app.enc on this device and serves the app from it. Only the locked file is kept for offline use.
importScripts('lock.js');
const CACHE = 'box-1', BASE = registration.scope, SHELL = ['./', 'lock.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
const TYPE = {html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', csv: 'text/csv'};
let app = null, tag = null;
addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, {cache: 'reload'})))).then(() => skipWaiting())));
// Removes the copies of the older, unlocked app. 'loto-mine' holds your own sets and stays.
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => /^loto-\d+$/.test(x) || (/^box-/.test(x) && x !== CACHE)).map(x => caches.delete(x)))).then(() => clients.claim())));
const net = (u, ms) => fetch(u, {cache: 'no-cache', signal: AbortSignal.timeout(ms)}).then(r => { if (!r.ok) throw Error(r.status); return r; });
async function load(fresh) {
  if (app && !fresh) return app;
  const k = await Lock.get(); if (!k) return app = null;
  const c = await caches.open(CACHE), use = async r => { const b = await r.arrayBuffer(), h = [...new Uint8Array(b.slice(0, 12))].join(); if (!app || h !== tag) { app = await Lock.open(k, b); tag = h; } return app; };
  if (fresh || !(await c.match('app.enc'))) try { const r = await net('app.enc', 8000), copy = r.clone(); await use(r); await c.put('app.enc', copy); return app; } catch {}
  const old = await c.match('app.enc'); if (!old) return app;
  try { return await use(old); } catch { return app = null; }
}
const shell = async (u, req) => { const c = await caches.open(CACHE); try { const r = await net(u, 8000); await c.put(u, r.clone()); return r; } catch { return await c.match(u) || fetch(req); } };
addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || !u.href.startsWith(BASE)) return;
  const nav = e.request.mode === 'navigate', f = u.href.slice(BASE.length).replace(/[?#].*/, '') || 'index.html';
  e.respondWith((async () => {
    const a = await load(nav), v = a && a['site/' + f];
    if (typeof v === 'string') return new Response(v, {headers: {'Content-Type': (TYPE[f.split('.').pop()] || 'text/plain') + '; charset=utf-8', 'Cache-Control': 'no-store'}});
    return f === 'index.html' ? shell('./', e.request) : SHELL.includes(f) ? shell(f, e.request) : fetch(e.request);
  })());
});
// Looks for prizes while the app is closed. Your sets are read here, on the device.
async function check(always) {
  try {
    const a = await load(true), {Core, Prize, Money, Wins} = new Function(['core', 'money', 'score', 'wins'].map(f => a[`site/${f}.js`]).join('\n') + '\nreturn {Core, Prize, Money, Wins}')();
    const draws = Core.parse(a['site/draws.csv']), mine = await Wins.get('mine', {sets: []});
    for (const p of JSON.parse(a['site/prizes.json'])) Prize.all.set(p.n, p);
    const m = JSON.parse(a['site/rate.json']); Money.official = m.lbpPerUsd; if (m.tax) Money.tax = m.tax; Money.rules = m.rules || []; if (mine.money) Money.set = mine.money;
    await Wins.tell(registration, mine.sets, draws, always);
  } catch { if (always) await registration.showNotification('New result', {body: 'Open the app to check your sets.', tag: 'draw', icon: 'icon-192.png', data: 'wins'}); }
}
addEventListener('push', e => e.waitUntil(check(true)));
addEventListener('periodicsync', e => { if (e.tag === 'wins') e.waitUntil(check(false)); });
addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(clients.matchAll({type: 'window', includeUncontrolled: true}).then(async a => { if (!a[0]) return clients.openWindow('./#wins'); await a[0].focus(); a[0].postMessage('wins'); })); });
