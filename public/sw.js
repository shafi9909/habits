/* Service Worker für die Habit-App.
 * - Seiten (HTML): zuerst Netzwerk, offline aus dem Cache
 * - Build-Dateien (/_next/static) und Icons: zuerst Cache (sie ändern sich nie)
 * - Supabase-Anfragen werden nicht angefasst; die Daten cached die App selbst im localStorage.
 */
const VERSION = "v2";
const PAGES = `habits-pages-${VERSION}`;
const ASSETS = `habits-assets-${VERSION}`;

const APP_ROUTES = ["/", "/kalender", "/statistik", "/habits", "/profil", "/premium", "/login"];

// Seiten vorab laden und alle darin referenzierten JS/CSS-Dateien gleich mit cachen,
// damit die App auch offline startet, wenn eine Seite noch nie besucht wurde.
async function precache() {
  const pages = await caches.open(PAGES);
  const assets = await caches.open(ASSETS);
  const found = new Set();
  await Promise.allSettled(
    APP_ROUTES.map(async (path) => {
      const res = await fetch(path, { cache: "no-store" });
      if (!res.ok) return;
      const html = await res.clone().text();
      for (const m of html.matchAll(/\/_next\/static\/[^"'\s\\)]+/g)) found.add(m[0]);
      await pages.put(path, res);
    }),
  );
  await Promise.allSettled([...found].map((u) => assets.add(u)));
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

function fetchWithTimeout(req, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timeout")), ms);
    fetch(req).then(
      (r) => {
        clearTimeout(t);
        resolve(r);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== PAGES && k !== ASSETS).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

function isAsset(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/manifest.webmanifest"
  );
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Seitenaufrufe (App-Start, Neuladen)
  if (req.mode === "navigate") {
    event.respondWith(
      fetchWithTimeout(req, 5000)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(PAGES).then((c) => c.put(url.pathname, copy));
          }
          return res;
        })
        .catch(async () => {
          const cache = await caches.open(PAGES);
          return (
            (await cache.match(url.pathname)) ||
            (await cache.match("/")) ||
            new Response("Offline", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } })
          );
        }),
    );
    return;
  }

  if (isAsset(url)) {
    event.respondWith(
      caches.open(ASSETS).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone());
        return res;
      }),
    );
  }
});
