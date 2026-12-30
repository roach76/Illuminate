/* Offline support for the installed app. Network first, so an online visit always gets the latest
   published files; the cache is only used when the network is unavailable. The lottery results URL
   (raw.githubusercontent.com) is deliberately not handled: it is always fetched live. */
var CACHE = 'illuminate-v1';
var APP_FILES = ['./', 'index.html', 'styles.css', 'engine-core.js', 'engine-metaphysics.js',
  'engine-predictions.js', 'auth.js', 'app.js', 'classics-data.js', 'manifest.webmanifest', 'icons/icon-192.png'];

self.addEventListener('install', function (event) {
  event.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(APP_FILES); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (event) {
  // Only remove this app's own old caches: a github.io origin is shared by all of an account's sites.
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('illuminate-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  var own = url.origin === self.location.origin;
  if (!own && url.hostname !== 'cdnjs.cloudflare.com') return;
  event.respondWith(
    // 'no-cache' revalidates with the server, so the browser's HTTP cache cannot serve a stale app file.
    (own ? fetch(req.url, { cache: 'no-cache' }) : fetch(req)).then(function (res) {
      if (res.ok || res.type === 'opaque') {
        var copy = res.clone();
        event.waitUntil(caches.open(CACHE).then(function (c) { return c.put(req, copy); }));
      }
      return res;
    }).catch(function () {
      return caches.match(req, { ignoreSearch: own }).then(function (hit) { return hit || Response.error(); });
    })
  );
});
