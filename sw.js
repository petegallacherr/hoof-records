const CACHE = "hoof-records-2.5.5-mobile-readability-20261127";
const FONT_STYLESHEET_URL = "https://fonts.googleapis.com/css2?family=Archivo:wght@400..900&family=Archivo+Narrow:wght@700&family=IBM+Plex+Mono:wght@400;700&display=swap";
const CORE_FILES = [
  "./",
  "./index.html",
  "./styles.css",
  "./report.css",
  "./config.js",
  "./app.js",
  "./manifest.webmanifest",
  "./vetlife-logo.jpg",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png",
  "./apple-touch-icon.png"
];

function isBrandFontUrl(value) {
  const url = new URL(value);
  return url.href === FONT_STYLESHEET_URL ||
    (url.origin === "https://fonts.gstatic.com" && url.pathname.startsWith("/s/"));
}

// Best-effort only: a blocked font provider must not prevent offline installation.
async function warmBrandFonts(cache) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  const options = { mode: "cors", credentials: "omit", referrerPolicy: "no-referrer", signal: controller.signal };
  try {
    const css = await fetch(FONT_STYLESHEET_URL, options);
    if (!css.ok) return;
    const source = await css.clone().text();
    await cache.put(FONT_STYLESHEET_URL, css);
    const urls = [...new Set([...source.matchAll(/url\(\s*["']?(https:\/\/fonts\.gstatic\.com\/[^)"'\s]+)["']?\s*\)/g)].map(match => match[1]))];
    await Promise.allSettled(urls.filter(isBrandFontUrl).map(async url => {
      const response = await fetch(url, options);
      if (response.ok) await cache.put(url, response);
    }));
  } catch (error) {
    // System fonts remain available; retry on subsequent online requests.
  } finally {
    clearTimeout(timeout);
  }
}

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(async cache => {
        await cache.addAll(CORE_FILES);
        await warmBrandFonts(cache);
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith("hoof-records-") && key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;

  if (isBrandFontUrl(event.request.url)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(event.request);
      if (cached) return cached;
      const response = await fetch(event.request);
      if (response.ok || response.type === "opaque") {
        try { await cache.put(event.request, response.clone()); } catch (error) { /* optional cache */ }
      }
      return response;
    })());
    return;
  }

  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then(response => {
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put("./index.html", copy));
          return response;
        })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;
      return fetch(event.request).then(response => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put(event.request, copy));
        }
        return response;
      });
    })
  );
});
