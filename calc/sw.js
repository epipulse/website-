/* Lets the calculators open without internet. It looks after calc/ only, not the rest of the website.
   Rule: every time the app opens, the whole set of files is checked on the site first, and the saved copy is
   replaced as a set. The saved copy is used only when the site does not answer in time. So a corrected table or
   price index reaches people the next time they open the app with internet. No version number to remember. */
const NAME = 'epinava-calc', WAIT = 3500;
const PAGE = new URL('./', self.location).href;
const FILES = ['./', 'app.css', 'app.js', 'manifest.webmanifest', 'icon-192.png', '../health-tools/tools.css', '../health-tools/common.js', '../health-tools/quick.js',
  '../health-tools/growth-ref.js', '../health-tools/growth-calc.js', '../health-tools/growth-page.js', '../health-tools/ses-calc.js', '../health-tools/ses-page.js',
  '../health-tools/more-calc.js', '../health-tools/more-page.js', '../health-tools/work-page.js'].map((f) => new URL(f, self.location).href);

const same = (a, b) => { const x = new Uint8Array(a), y = new Uint8Array(b); return x.length === y.length && x.every((v, i) => v === y[i]); };
// All files or none. Answers whether anything is different from the saved copy.
// The saved copy is marked no-cache, so that the browser asks here each time and never reuses an older one by itself.
async function getAll() {
  const got = await Promise.all(FILES.map(async (f) => {
    const r = await fetch(f, { cache: 'no-cache' });
    if (!r.ok || r.redirected) throw new Error(f);
    return [f, r.headers.get('content-type') || '', await r.arrayBuffer()];
  }));
  const c = await caches.open(NAME);
  let changed = false;
  for (const [f, , body] of got) { const old = await c.match(f); if (!old || !same(await old.arrayBuffer(), body)) { changed = true; break; } }
  return { changed, save: () => Promise.all(got.map(([f, type, body]) => c.put(f, new Response(body.slice(0), { headers: { 'content-type': type, 'cache-control': 'no-cache' } })))) };
}
const tell = async () => { for (const w of await self.clients.matchAll()) w.postMessage('newer'); };

self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(getAll().then((n) => n.save())); });
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith(NAME) && k !== NAME) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message', (e) => { if (e.data === 'look') e.waitUntil(getAll().then(async (n) => { if (n.changed) { await n.save(); await tell(); } }, () => {})); });

self.addEventListener('fetch', (e) => {
  const u = e.request.url.split(/[?#]/)[0];
  if (e.request.method !== 'GET') return;
  if (e.request.mode === 'navigate' && (u === PAGE || u === PAGE + 'index.html')) {
    const fresh = getAll();
    e.respondWith((async () => {
      const first = await Promise.race([fresh.then((n) => n, () => null), new Promise((ok) => setTimeout(ok, WAIT, 'slow'))]);
      if (first && first !== 'slow') await first.save();
      const hit = await (await caches.open(NAME)).match(PAGE);
      return hit || fetch(e.request);
    })());
    // The site answered late: keep the new files for next time, once this page has finished loading, and say so
    e.waitUntil((async () => {
      const t = Date.now(), n = await fresh.catch(() => null);
      if (!n || Date.now() - t < WAIT) return;
      await new Promise((ok) => setTimeout(ok, 4000));
      if (n.changed) { await n.save(); await tell(); }
    })());
    return;
  }
  if (FILES.includes(u)) e.respondWith(caches.open(NAME).then((c) => c.match(u)).then((hit) => hit || fetch(e.request)));
});
