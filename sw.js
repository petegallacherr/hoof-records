const RELEASE = "2.5.7";
const CACHE_PREFIX = `hoof-records-shell:${self.registration.scope}:`;
const CACHE = CACHE_PREFIX + RELEASE;
const FONT_STYLESHEET_URL = "https://fonts.googleapis.com/css2?family=Archivo:wght@400..900&family=Archivo+Narrow:wght@700&family=IBM+Plex+Mono:wght@400;700&display=swap";
const CORE_FILES = [
  "./index.html", `./styles.css?v=${RELEASE}`, `./report.css?v=${RELEASE}`,
  `./config.js?v=${RELEASE}`, `./app.js?v=${RELEASE}`,
  "./manifest.webmanifest", "./vetlife-logo.jpg", "./icon-192.png",
  "./icon-512.png", "./icon-maskable-512.png", "./apple-touch-icon.png"
];
const scoped = path => new URL(path, self.registration.scope).href;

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

// Stage a complete release before making it available; never activate mid-recording automatically.
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const version = await fetch(scoped("./VERSION"), { cache: "no-store" });
    if (!version.ok || (await version.text()).trim() !== RELEASE) throw new Error("Release not fully published");
    const cache = await caches.open(CACHE);
    try {
      await cache.addAll(CORE_FILES.map(path => new Request(scoped(path), { cache: "reload" })));
      const html = await (await cache.match(scoped("./index.html"))).text();
      const config = await (await cache.match(scoped(`./config.js?v=${RELEASE}`))).text();
      if (!html.includes(`./app.js?v=${RELEASE}`) || !html.includes(`./styles.css?v=${RELEASE}`) || !config.includes(`appVersion: "${RELEASE}"`)) {
        throw new Error("Release assets do not match");
      }
      await warmBrandFonts(cache);
    } catch (error) {
      await caches.delete(CACHE);
      throw error;
    }
  })());
});

self.addEventListener("message", event => {
  if (event.data?.type === "ACTIVATE_UPDATE") event.waitUntil(self.skipWaiting());
  if (event.data?.type === "GET_RELEASE" && event.ports[0]) event.ports[0].postMessage(RELEASE);
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    // Retain one previous scoped shell for older open tabs. Never touch localStorage or IndexedDB.
    const previous = (await caches.keys()).filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE);
    await Promise.all(previous.slice(0, -1).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (isBrandFontUrl(url.href)) {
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
  if (!url.href.startsWith(self.registration.scope)) return;
  if (url.pathname === new URL(scoped("./VERSION")).pathname || url.pathname === new URL(scoped("./sw.js")).pathname) return;
  if (event.request.mode === "navigate") {
    // Serve the HTML from the same installed release as its CSS/JS, including online.
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      return (await cache.match(scoped("./index.html"))) || fetch(event.request);
    })());
    return;
  }
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(event.request);
    if (cached) return cached;
    if (url.searchParams.has("v")) {
      for (const key of (await caches.keys()).filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE)) {
        const previous = await (await caches.open(key)).match(event.request);
        if (previous) return previous;
      }
    }
    return fetch(event.request);
  })());
});
