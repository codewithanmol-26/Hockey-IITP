// Makes the page installable and able to show alerts. Only the app files are cached; /api (the data) is never cached.
const V = "hk-v140",
  SHELL = [
    "./",
    "index.html",
    "favicon.ico",
    "style.css?v=140",
    "app.js?v=140",
    "public.js?v=140",
    "extras.js?v=140",
    "help.js?v=83",
    "icons.js?v=89",
    "config.js",
    "chat.js?v=85",
    "manifest.json",
    "icons/iitp-sports-crest.png",
    "icons/iitp-hockey-crest.svg",
    "icons/favicon-32.png",
    "icons/favicon-32.webp",
    "icons/icon-192.png",
    "icons/icon-192.webp",
    "icons/icon-512.png",
    "icons/icon-512.webp",
    "icons/icon-scan.svg",
    "icons/icon-scan.png",
    "icons/icon-scan.webp",
    "icons/icon-settings.svg",
    "icons/icon-settings.png",
    "icons/icon-settings.webp",
    "icons/bot-icon.png",
    "icons/bot-icon.webp",
  ];
self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(V)
      .then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => {}))))
      .catch(() => {}),
  );
  self.skipWaiting();
});
self.addEventListener("activate", (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((k) =>
        Promise.all(k.filter((x) => x !== V).map((x) => caches.delete(x))),
      )
      .then(() => self.clients.claim())
      .then(() =>
        self.clients.matchAll({ type: "window" }).then((clients) => {
          clients.forEach((c) =>
            c.postMessage({ type: "SW_UPDATED", version: V }),
          );
        }),
      ),
  ),
);
self.addEventListener("fetch", (e) => {
  const r = e.request,
    u = new URL(r.url);
  if (
    r.method !== "GET" ||
    u.origin !== location.origin ||
    u.pathname.startsWith("/api")
  )
    return;

  // Network first for HTML navigation requests so users always receive latest app shell
  const isNav =
    r.mode === "navigate" ||
    r.destination === "document" ||
    u.pathname === "/" ||
    u.pathname.endsWith("/index.html");
  if (isNav) {
    e.respondWith(
      (async () => {
        try {
          const res = await fetch(r);
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(V).then((h) => h.put(r, copy));
          }
          return res;
        } catch (err) {
          return (
            (await caches.match(r)) ||
            (await caches.match(r, { ignoreSearch: true })) ||
            (await caches.match("index.html")) ||
            (await caches.match("./")) ||
            new Response(
              '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>IITP Hockey</title><body style="font-family:system-ui,sans-serif;text-align:center;padding:48px 20px;background:#0b2a4a;color:#fff"><h2>You appear to be offline</h2><p>Check your internet connection and tap Retry.</p><button onclick="location.reload()" style="padding:10px 20px;border-radius:10px;border:0;font-weight:700;cursor:pointer">Retry</button></body>',
              { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } },
            )
          );
        }
      })(),
    );
    return;
  }

  // Stale-while-revalidate for versioned static assets
  e.respondWith(
    (async () => {
      const cached =
        (await caches.match(r)) ||
        (await caches.match(r, { ignoreSearch: true }));
      const net = fetch(r)
        .then((x) => {
          if (x && x.ok) {
            const c = x.clone();
            caches.open(V).then((h) => h.put(r, c));
          }
          return x;
        })
        .catch(() => cached || Response.error());

      return cached || net;
    })(),
  );
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const targetUrl = (e.notification.data && e.notification.data.url) || "./";
  e.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((l) => {
        if (l.length) {
          l[0].focus();
          return;
        }
        return self.clients.openWindow(targetUrl);
      }),
  );
});

// Push from the server: a playing day was scheduled or cancelled, or new announcement
self.addEventListener("push", (e) => {
  let d = {};
  try {
    d = e.data.json();
  } catch (x) {
    d = { body: e.data ? e.data.text() : "" };
  }
  e.waitUntil(
    self.registration.showNotification(d.title || "🏑 IITP Hockey", {
      body: d.body || "",
      tag: d.tag || "hk-plan",
      renotify: true,
      icon: "icons/icon-192.png",
      badge: "icons/favicon-32.png",
      vibrate: [250, 100, 250, 100, 250],
      data: { url: d.url || "./" },
    }),
  );
});
