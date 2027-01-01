// Keeps the app itself on the phone, so that it opens without a connection. Sounds are in the database, not here.
const FILES = __FILES__, SHELL = 'shell-__VERSION__';
self.addEventListener('install', e => e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== SHELL).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  // First what is here: an update is fetched as a whole, with the next version of this file.
  e.respondWith(caches.match(u.pathname === '/index.html' ? '/' : u.pathname).then(r => r ?? fetch(e.request)));
});
