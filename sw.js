/* Level Book service worker. Opens instantly from the phone's saved copy and refreshes it in the background when there is signal.
   v13: copies of redirected pages are cleaned (Cloudflare redirects /index.html to /, and a redirected copy cannot open a page offline);
   any page address opens the saved app when there is no signal; the background refresh is allowed to finish;
   a request with cache 'reload' (the Update button) always goes to the network, so "do I have signal" is answered honestly. */
var CACHE = 'levelbook-v13';
var FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
function clean(r) {   // a response that followed a redirect cannot be used to answer a page request, so make a plain copy
  if (!r.redirected) return Promise.resolve(r);
  return r.blob().then(function (b) { return new Response(b, { status: r.status, statusText: r.statusText, headers: r.headers }); });
}
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(FILES.map(function (f) { return fetch(new Request(f, { cache: 'reload', credentials: 'same-origin' })).then(function (r) { if (!r.ok) throw new Error(f); return clean(r); }).then(function (r) { return c.put(f, r); }); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); })); });
var OFFLINE = '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Level Book</title><body style="font:17px system-ui;padding:28px 20px;max-width:460px;margin:auto"><h2>Level Book is not saved on this phone yet</h2><p>Open it once with signal. After that it opens without signal.</p><p>Your entries are not affected.</p></body>';
self.addEventListener('fetch', function (e) {
  var req = e.request, u = new URL(req.url), scope = new URL(self.registration.scope).pathname, rel = '/' + u.pathname.slice(scope.length);
  if (req.method !== 'GET' || u.origin !== location.origin || req.cache === 'reload' || /^\/(api|admin|a)(\/|$)/.test(u.pathname) || /^\/(api|admin|a)(\/|$)/.test(rel)) return;   // never cache the licence check, the admin page or activation links
  e.respondWith(caches.open(CACHE).then(function (cache) {
    return cache.match(req, { ignoreSearch: true }).then(function (hit) {
      if (!hit && req.mode === 'navigate') return cache.match('./', { ignoreSearch: true });   // any page address opens the saved app
      return hit;
    }).then(function (hit) {
      var net = fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then(function (r) {
        if (r && r.ok) return clean(r.clone()).then(function (c2) { return cache.put(req, c2); }).then(function () { return r; });
        return r;
      });
      if (hit) { e.waitUntil(net.catch(function () {})); return hit; }
      return net.catch(function () { return req.mode === 'navigate' ? new Response(OFFLINE, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }) : Response.error(); });
    });
  }));
});
