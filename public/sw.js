// ديرتي: يحفظ آخر نسخة من التطبيق والصور حتى يفتح بدون إنترنت
const SHELL = "deerti-shell-v1";
const IMAGES = "deerti-images-v1";
const MAX_IMAGES = 250;

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(SHELL)
      .then((cache) => cache.addAll(["/", "/manifest.json", "/icons/icon-192-v2.png"]))
      .catch(() => {})
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== SHELL && k !== IMAGES).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function networkFirst(request, key) {
  const cache = await caches.open(SHELL);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(key, response.clone()).catch(() => {});
    return response;
  } catch (error) {
    const cached = await cache.match(key);
    if (cached) return cached;
    throw error;
  }
}

async function cachedImage(url) {
  const cache = await caches.open(IMAGES);
  const cached = await cache.match(url);
  if (cached) return cached;
  const response = await fetch(url, { mode: "cors", credentials: "omit" });
  if (response.ok) {
    cache.put(url, response.clone())
      .then(() => cache.keys())
      .then((keys) => Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_IMAGES)).map((k) => cache.delete(k))))
      .catch(() => {});
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || request.headers.has("range")) return; // الفيديو يروح للشبكة مباشرة
  const url = new URL(request.url);
  if (request.mode === "navigate" && url.origin === self.location.origin && url.pathname === "/") {
    event.respondWith(networkFirst(request, "/"));
  } else if (url.origin === self.location.origin && (url.pathname.startsWith("/places/") || url.pathname.startsWith("/img/"))) {
    event.respondWith(cachedImage(request.url).catch(() => fetch(request)));
  } else if (url.origin === self.location.origin) {
    event.respondWith(networkFirst(request, url.pathname));
  } else if (request.destination === "image" && url.pathname.includes("/storage/v1/object/public/Places/")) {
    event.respondWith(cachedImage(request.url).catch(() => fetch(request)));
  }
});

// إشعارات الأدمن
self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data.json(); } catch {}
  event.waitUntil(self.registration.showNotification(data.title || "ديرتي", {
    body: data.body || "",
    icon: "/icons/icon-192-v2.png",
    badge: "/icons/badge-192.png",
    tag: data.tag,
    lang: "ar",
    dir: "rtl",
    data: { url: data.url || "/" }
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      try {
        await client.navigate(url);
        await client.focus();
        return;
      } catch {}
    }
    await self.clients.openWindow(url);
  })());
});
