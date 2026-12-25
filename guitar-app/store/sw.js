// Keeps the whole app on the phone, so it opens without a connection.
const CACHE = 'school-{VERSION}', FILES = ['{FILES}'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('school-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const home = u.href.split(/[?#]/)[0] === self.registration.scope;
  e.respondWith(caches.open(CACHE).then(c => c.match(home ? 'index.html' : e.request, {ignoreSearch: true})).then(hit => hit || fetch(e.request)));
});
