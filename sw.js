// Pré-carrega o app para abrir offline; depois network-first (atualiza sozinho online, cai no cache offline).
const V = 'fin';
const SHELL = ['./', 'index.html', 'core.js', 'app.js', 'manifest.webmanifest', 'icon.png',
  'vendor/framework7-bundle.min.css', 'vendor/framework7-bundle.min.js', 'vendor/framework7-icons.css', 'vendor/fonts/Framework7Icons-Regular.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); return r; })
    .catch(() => caches.match(e.request)));
});
