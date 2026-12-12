// Service worker for the new Yaver: keeps a copy so it opens instantly and works offline.
// Network first, cache as the fallback. Bump VERSION whenever the app's files change.
// The name starts with 'yaver-m3-next-' so the older apps on this site leave it alone.
const VERSION = 'yaver-m3-next-v4';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css', 'fonts/space-grotesk.woff2', 'fonts/inter.woff2', 'fonts/jetbrains-mono.woff2',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/apple-touch-icon.png',
  'js/ai.js', 'js/app.js', 'js/composer.js', 'js/dates.js', 'js/demo.js', 'js/game.js', 'js/logo.js', 'js/planner.js',
  'js/rows.js', 'js/store.js', 'js/telegram.js', 'js/ui.js',
  'js/views/me.js', 'js/views/plan.js', 'js/views/settings.js', 'js/views/today.js',
  'vendor/anthropic-sdk.js',
];

self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('yaver-m3-next-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async cache => {
    try { const res = await fetch(e.request); if (res.ok) cache.put(e.request, res.clone()); return res; }
    catch { return (await cache.match(e.request, { ignoreSearch: true })) || (await cache.match('index.html')); }
  }));
});
