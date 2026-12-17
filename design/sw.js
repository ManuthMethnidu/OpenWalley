const cacheName = 'openwalley-shell-v17';
const files = [
  '404.html','system.html','system.css','system.js','record-patterns.html','quick-add.js','planning.js','screens/backup.js','screens/stat-image.js',
  'privacy-lock.js','consent.js','cookies.html','screens/vendor/ledger-ui.js','index.html','home.html','screens.html','sync.html','quick-settings.html','feedback-settings.html',
  'home.css','onboarding.css','tokens.css','screens/screens.css','manifest.webmanifest',
  'brand/icon-192.png','brand/icon-512.png','brand/mark.svg','brand/app-icon.svg',
  'fonts/bricolage.ttf','fonts/dm-sans.ttf','trial-config.js','brand-intro.js','onboarding.js','import-records.js',
  'theme.js','scroll-row.js','ledger-data.js','analytics.js','category-icons.js','quick-links.js','device-feedback.js',
  'hosted-api.js','ledger-sync.js','screens/accounts.js','entry.js','home.js','sync.js','quick-settings.js','screens/app.js','screens/catalog.js',
  'screens/loans.js','screens/categories.js','screens/receipts.js','screens/vendor/chart-geometry.js','screens/vendor/qrcode.js','screens/vendor/barcode-scanner.js'
];
const assets = new Set(files.map(path => new URL(path,self.registration.scope).href));
self.addEventListener('install', event => {
  event.waitUntil((async()=>{
    const cache=await caches.open(cacheName);
    await cache.addAll([...assets].map(url=>new Request(url,{cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('openwalley-shell-') && key !== cacheName) await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener('message', event=>{
  if(event.data==='ow-release')event.source?.postMessage({release:cacheName.slice('openwalley-shell-'.length)});
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  url.search = '';
  url.hash = '';
  if(url.href===self.registration.scope)url.pathname+='index.html';
  if (event.request.method !== 'GET' || !assets.has(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    // Versioned shell caches own static fonts and icons; ledger and API data stay out.
    if (/\/(fonts|brand)\//.test(url.pathname)) {
      const cached = await cache.match(url.href);
      if (cached) return cached;
    }
    try {
      // Never mix a partially deployed release into the last complete offline shell.
      const response = await fetch(event.request,{cache:'no-cache'});
      if(response.status>=500)return await cache.match(url.href)||response;
      return response;
    } catch {
      return await cache.match(url.href) || Response.error();
    }
  })());
});
