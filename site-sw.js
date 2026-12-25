/* Makes epinava.org installable as an app (Chrome: "Install Epinava") and lets pages you have opened
   before load without internet. Always tries the site first, so people never see an old page when online.
   The calculators (calc/) keep their own offline helper; this one leaves them alone. */
const NAME = 'epinava-site-v2', OFFLINE = '/offline.html';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(NAME).then(c => c.addAll([OFFLINE, '/site.webmanifest', '/images/app/site-192.png']).catch(() => {}))); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('epinava-site') && k !== NAME) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/calc/')) return;
  const page = r.mode === 'navigate';
  if (!page && !/\.(css|js|svg|png|jpg|webp|woff2?|json)$/.test(u.pathname)) return;
  e.respondWith((async () => {
    try {
      const res = await fetch(r);
      if (res.ok && (page || !u.pathname.startsWith('/data/'))) { const c = await caches.open(NAME); c.put(r, res.clone()); }
      return res;
    } catch (x) {
      const hit = await caches.match(r);
      if (hit) return hit;
      if (page) return (await caches.match(OFFLINE)) || new Response('You are offline.', {headers: {'content-type': 'text/plain'}});
      throw x;
    }
  })());
});
