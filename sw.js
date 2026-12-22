const RELEASE = "2.5.18";
importScripts(`./report-config.js?v=${RELEASE}`);
const reportSettings = globalThis.HOOF_RECORDS_REPORT_CONFIG;
if (reportSettings.release !== RELEASE || !reportSettings.profiles[reportSettings.activeProfile]) throw new Error("Report profile release mismatch");
const reportLogos = Object.values(reportSettings.profiles).map(profile => profile.logoPath);
if (reportLogos.some(path => typeof path !== "string" || !/^\.\/[a-zA-Z0-9_./-]+\.jpe?g$/i.test(path) || path.split("/").includes(".."))) throw new Error("Report logos must be local JPEG assets");
const CACHE_PREFIX = `hoof-records-shell:${self.registration.scope}:`;
const CACHE = CACHE_PREFIX + RELEASE;
const CORE_FILES = [
  `./brand-fonts.css?v=${RELEASE}`,
  "./index.html", `./styles.css?v=${RELEASE}`, `./report.css?v=${RELEASE}`,
  `./config.js?v=${RELEASE}`, `./app.js?v=${RELEASE}`, `./followup.js?v=${RELEASE}`,
  ...["report-config", "report-data", "report", "report-pdf"].map(name => `./${name}.js?v=${RELEASE}`),
  ...new Set(reportLogos), "./manifest.webmanifest", "./icon-192.png", `./icon-192.png?v=${RELEASE}`,
  "./icon-512.png", `./icon-512.png?v=${RELEASE}`, "./icon-maskable-512.png", `./icon-maskable-512.png?v=${RELEASE}`, "./apple-touch-icon.png", `./apple-touch-icon.png?v=${RELEASE}`
];
const scoped = path => new URL(path, self.registration.scope).href;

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
      if (!["report-config", "report-data", "report", "report-pdf"].every(name => html.includes(`./${name}.js?v=${RELEASE}`))) throw new Error("Report scripts do not match release");
      if (!html.includes(`./followup.js?v=${RELEASE}`)) throw new Error("Missing follow-up script");
      if (!html.includes(`./brand-fonts.css?v=${RELEASE}`)) throw new Error("Missing typography stylesheet");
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
