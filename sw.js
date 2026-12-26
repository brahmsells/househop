/* Home Sweet YEG app: works like an app once added to a phone's home screen.
   Pages and listings always come fresh from the network first; a saved copy is used only when offline. */
const CACHE = "hsy-v1";
const OFFLINE = "/offline.html";
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll([OFFLINE, "/assets/icon-192.png"])).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin) return;
  if (/^\/(account|login)\.html/.test(u.pathname)) return;       // never keep account pages
  e.respondWith(fetch(r).then(res => {
    if (res.ok && (r.mode === "navigate" || /\.(css|js|woff2?|png|svg|jpg)$/.test(u.pathname))) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(r, copy)); }
    return res;
  }).catch(async () => (await caches.match(r)) || (r.mode === "navigate" ? caches.match(OFFLINE) : Response.error())));
});
