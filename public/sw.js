const cacheName = "openwalley-shell-v2";
const shellUrls = [
  "/",
  "/index.html",
  "/home.html",
  "/screens.html",
  "/sync.html",
  "/cookies.html",
  "/system.html",
  "/404.html",
  "/manifest.webmanifest",
  "/brand/app-icon.svg",
  "/brand/icon-192.png",
  "/brand/icon-512.png",
  "/brand/mark.svg",
  "/fonts/bricolage.ttf",
  "/fonts/dm-sans.ttf",
  "/vendor/barcode-scanner.js",
  "/vendor/qrcode.js",
];

// Full precache list is injected at build time by scripts/build-vercel.mjs.
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      // Batch precache writes so every route, chunk, font, icon, and RSC payload is stored offline on first install.
      const batchSize = 8;
      for (let i = 0; i < shellUrls.length; i += batchSize) {
        await Promise.allSettled(
          shellUrls.slice(i, i + batchSize).map((url) =>
            fetch(new Request(url, { cache: "reload" }))
              .then((res) => (res.ok ? cache.put(url, res) : null))
              .catch(() => null),
          ),
        );
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith("openwalley-shell-") && key !== cacheName) {
          await caches.delete(key);
        }
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "ow-release") {
    event.source?.postMessage({ release: cacheName.slice("openwalley-shell-".length) });
  }
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/_vercel/")) return;

  // Content-hashed Next.js static chunks, fonts, brand icons, and vendor libs are cache-first.
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/fonts/") ||
    url.pathname.startsWith("/brand/") ||
    url.pathname.startsWith("/vendor/")
  ) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(cacheName);
        const cached = await cache.match(url.pathname);
        if (cached) return cached;
        try {
          const res = await fetch(req);
          if (res.ok) cache.put(url.pathname, res.clone());
          return res;
        } catch {
          return Response.error();
        }
      })(),
    );
    return;
  }

  // Next.js RSC `.txt` payloads use network-first with offline cache fallback for smooth SPA navigation offline.
  if (url.pathname.endsWith(".txt")) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(cacheName);
        try {
          const res = await fetch(req, { cache: "no-cache" });
          if (res.ok) cache.put(url.pathname, res.clone());
          return res;
        } catch {
          return (await cache.match(url.pathname)) || Response.error();
        }
      })(),
    );
    return;
  }

  // HTML documents & manifest use network-first so online users get fresh builds and offline PWA users open instantly.
  const accept = req.headers.get("accept") || "";
  if (accept.includes("text/html") || url.pathname.endsWith(".html") || url.pathname === "/" || url.pathname === "/manifest.webmanifest" || url.pathname === "/trial-config.js") {
    const key = url.pathname === "/" ? "/" : url.pathname;
    event.respondWith(
      (async () => {
        const cache = await caches.open(cacheName);
        try {
          const res = await fetch(req, { cache: "no-cache" });
          if (res.ok) cache.put(key, res.clone());
          if (res.status >= 500) return (await cache.match(key)) || (await cache.match(`${key}.html`)) || res;
          return res;
        } catch {
          return (
            (await cache.match(key)) ||
            (await cache.match(`${key}.html`)) ||
            (await cache.match("/index.html")) ||
            Response.error()
          );
        }
      })(),
    );
  }
});
