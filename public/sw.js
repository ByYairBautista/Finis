/* Service Worker de Finis
 * - Precarga la app (HTML + JS/CSS de /_next/static) para que abra 100 % sin conexión.
 * - Navegaciones: red primero, caché como respaldo (modo avión).
 * - Recursos estáticos: caché primero.
 * - Recibe mensajes de la página y muestra notificaciones nativas del sistema.
 */
const VERSION = "finis-v3";
const STATIC_CACHE = `${VERSION}-static`;
const PAGES_CACHE = `${VERSION}-pages`;

const CORE_URLS = [
  "/",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/badge-96.png",
  "/icons/apple-touch-icon.png",
];

// Extrae los recursos /_next/static referenciados por el HTML para precargarlos
function assetsFromHtml(html) {
  const urls = new Set();
  const re = /(?:src|href)="(\/_next\/static\/[^"]+)"/g;
  let m;
  while ((m = re.exec(html))) urls.add(m[1].replace(/&amp;/g, "&"));
  // Chunks citados dentro de los scripts inline del payload RSC
  const re2 = /\\?"(\/_next\/static\/[^"\\]+\.(?:js|css))\\?"/g;
  while ((m = re2.exec(html))) urls.add(m[1]);
  return [...urls];
}

async function cacheOne(cache, rawUrl, seen, base) {
  let url;
  try {
    url = new URL(rawUrl, base || self.location.origin);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (seen.has(url.href)) return;
  seen.add(url.href);

  try {
    const res = await fetch(url.href, { cache: "no-cache" });
    if (!res.ok) return;
    await cache.put(url.href, res.clone());

    const type = res.headers.get("content-type") || "";
    if (!type.includes("text/css") && !/\.css(?:\?|$)/.test(url.pathname)) return;

    const css = await res.text();
    const re = /url\(\s*(['"]?)([^)'"]+)\1\s*\)/g;
    let m;
    while ((m = re.exec(css))) {
      const ref = m[2].trim();
      if (!ref || ref.startsWith("data:") || ref.startsWith("#")) continue;
      await cacheOne(cache, ref, seen, url.href);
    }
  } catch {}
}

async function precache() {
  const pages = await caches.open(PAGES_CACHE);
  const statics = await caches.open(STATIC_CACHE);
  const seen = new Set();

  try {
    const res = await fetch("/", { cache: "no-store" });
    if (res.ok) {
      await pages.put("/", res.clone());
      const html = await res.text();
      await Promise.allSettled(assetsFromHtml(html).map((u) => cacheOne(statics, u, seen)));
    }
  } catch {}

  await Promise.allSettled(CORE_URLS.filter((u) => u !== "/").map((u) => cacheOne(statics, u, seen)));
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))
      );
      await self.clients.claim();
    })()
  );
});

function isRscRequest(request) {
  const url = new URL(request.url);
  return (
    request.headers.get("RSC") === "1" ||
    request.headers.has("Next-Router-Prefetch") ||
    url.searchParams.has("_rsc")
  );
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return; // HEAD/POST van directo a la red
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (isRscRequest(request)) return; // Next.js gestiona estos reintentos con useOffline

  // Navegaciones (abrir la app): red primero, caché si no hay conexión
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(PAGES_CACHE);
        try {
          const fresh = await fetch(request);
          if (fresh.ok) cache.put(url.pathname === "/" ? "/" : request, fresh.clone());
          return fresh;
        } catch {
          return (
            (await cache.match(request, { ignoreSearch: true })) ||
            (await cache.match("/")) ||
            new Response("<h1>Sin conexión</h1>", {
              status: 503,
              headers: { "Content-Type": "text/html; charset=utf-8" },
            })
          );
        }
      })()
    );
    return;
  }

  // Recursos estáticos: caché primero, y se guardan al vuelo
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/manifest.webmanifest" ||
    url.pathname === "/favicon.ico"
  ) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(STATIC_CACHE);
        const hit = await cache.match(request);
        if (hit) return hit;
        try {
          const res = await fetch(request);
          if (res.ok) cache.put(request, res.clone());
          return res;
        } catch {
          return Response.error();
        }
      })()
    );
  }
});

// La página pide al SW que muestre la alerta de presupuesto
self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type === "CACHE_URLS" && Array.isArray(data.urls)) {
    event.waitUntil(
      caches.open(STATIC_CACHE).then((cache) => {
        const seen = new Set();
        return Promise.allSettled(
          data.urls
            .filter((u) => typeof u === "string" && u.startsWith("/_next/static/"))
            .map((u) => cacheOne(cache, u, seen))
        );
      })
    );
  }
  if (data.type === "BUDGET_ALERT") {
    const pct = Math.round(data.percent || 0);
    const over = data.level === 2 || pct >= 100;
    const title = over ? "Presupuesto agotado" : "Tu presupuesto está por agotarse";
    const body = over
      ? `Ya gastaste ${data.spent} de ${data.budget} (${pct} %). Revisa tus gastos.`
      : `Llevas ${data.spent} de ${data.budget} (${pct} %). Te quedan ${data.remaining}.`;
    event.waitUntil(show(title, body));
  }
  if (data.type === "TEST_NOTIFICATION") {
    event.waitUntil(show("Finis", "Las alertas de presupuesto están funcionando."));
  }
});

function show(title, body) {
  return self.registration.showNotification(title, {
    body,
    icon: "/icons/icon-192.png",
    badge: "/icons/badge-96.png",
    tag: "finis-budget",
    renotify: true,
    vibrate: [120, 60, 120],
    data: { url: "/" },
  });
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of all) {
        if ("focus" in client) return client.focus();
      }
      return self.clients.openWindow("/");
    })()
  );
});
