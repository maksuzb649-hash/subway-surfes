// Oflayn ishlash: internet bo'lsa yangisini oladi, bo'lmasa saqlab qo'yilganini ochadi.
const CACHE = 'toshkent-runner-2.2.0';
// Viloyatlar o'yin davomida navbat bilan yuklanadi. Oflayn ham o'ynash uchun ular oldindan saqlab qo'yiladi (~110 KB).
// MULTIDUNYO ning 10 ta dunyosi ham (dunyo tanlanganda yuklanadi) oflayn uchun saqlab qo'yiladi.
const REGIONS = ['samarqand', 'buxoro', 'xorazm', 'fargona', 'andijon', 'namangan', 'toshkent', 'jizzax', 'navoiy', 'qashqadaryo', 'surxondaryo', 'sirdaryo']
  .map((k) => `./js/render/regions/${k}.js`)
  .concat(['galaktika', 'osmon', 'lava', 'muz', 'kelajak', 'suvosti', 'begona', 'saturn', 'portal', 'sehrli'].map((k) => `./js/multi/render/worlds/${k}.js`));

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(REGIONS.map((u) => c.add(u).catch(() => {})))));
});
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(req);
      if (res.ok) cache.put(req, res.clone());
      return res;
    } catch {
      return (await cache.match(req, { ignoreSearch: true })) || (await cache.match('./index.html')) || Response.error();
    }
  })());
});
