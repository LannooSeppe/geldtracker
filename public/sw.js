// Only immutable, public offline UI. Never store authenticated HTML, RSC or API traffic.
const version = "gt-offline-v1",
  files = ["/offline.html", "/offline.js", "/offline.css"];
self.addEventListener("install", (e) =>
  e.waitUntil(
    (async () => {
      const cache = await caches.open(version);
      for (const file of files) {
        const r = await fetch(file, {
          cache: "reload",
          credentials: "omit",
          redirect: "error",
        });
        if (!r.ok) throw Error("Offlineversie ontbreekt");
        await cache.put(file, r);
      }
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith("gt-offline-") && key !== version)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (e) => {
  const r = e.request,
    u = new URL(r.url);
  if (u.origin !== location.origin || r.method !== "GET") return;
  if (files.includes(u.pathname)) {
    e.respondWith(
      caches
        .open(version)
        .then(async (c) => (await c.match(u.pathname)) || fetch(r)),
    );
    return;
  }
  if (
    r.mode === "navigate" &&
    (u.pathname === "/" || u.pathname.startsWith("/protected"))
  ) {
    e.respondWith(
      fetch(r).catch(async () =>
        Response.redirect(new URL("/offline.html", location.origin).href),
      ),
    );
  }
});
self.addEventListener("push", (e) => {
  let data = {};
  try {
    data = e.data.json();
  } catch {}
  e.waitUntil(
    self.registration.showNotification(data.title || "Geldtracker", {
      body: data.body || "",
      icon: "/icons/geldtracker-192.png",
      badge: "/icons/geldtracker-192.png",
      lang: "nl-BE",
      data: { url: data.url },
    }),
  );
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || "/protected", location.origin);
  if (url.origin !== location.origin) return;
  e.waitUntil(
    (async () => {
      const open = await self.clients.matchAll({ type: "window" });
      for (const client of open) {
        try {
          await client.focus();
          await client.navigate(url.href);
          return;
        } catch {}
      }
      await self.clients.openWindow(url.href);
    })(),
  );
});
