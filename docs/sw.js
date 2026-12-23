// Crystal Heimdall Showcase Service Worker (v9 Liquid Glass)
const CACHE_NAME = "crystal-heimdall-docs-v9-liquid-glass";
const STATIC_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./favicon.svg",
  "./favicon.ico",
  "./logo.svg",
  "./icon-192.png",
  "./icon-192.svg",
  "./icon-192-maskable.png",
  "./icon-192-maskable.svg",
  "./icon-512.png",
  "./icon-512.svg",
  "./icon-512-maskable.png",
  "./icon-512-maskable.svg",
  "./apple-touch-icon.png",
  "./og-image.png",
  "./splash-screen.png",
  "./llms.txt"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch(() => {});
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") {
    return;
  }

  // Never cache API routes or telemetry conduits - always live network
  if (event.request.url.includes("/api/")) {
    return;
  }

  const url = new URL(event.request.url);

  // Cache-First for static assets, fonts, icons, SVGs & PNGs
  if (
    url.pathname.includes("/assets/") ||
    url.hostname.includes("fonts.g") ||
    url.pathname.endsWith(".svg") ||
    url.pathname.endsWith(".png") ||
    url.pathname.endsWith(".ico")
  ) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const clone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return networkResponse;
        });
      })
    );
    return;
  }

  // Network-First with offline fallback for navigation and HTML documents
  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
        }
        return networkResponse;
      })
      .catch(() => {
        return caches.match(event.request).then((cachedResponse) => {
          if (cachedResponse) return cachedResponse;
          if (event.request.headers.get("accept")?.includes("text/html")) {
            return caches.match("./index.html");
          }
        });
      })
  );
});

// Push & In-App Notification Handler for Showcase Sentinel Preview
self.addEventListener("push", (event) => {
  let data = { title: "Telemetry Alert", body: "Service outage detected" };
  if (event.data) {
    try {
      data = event.data.json();
    } catch {
      data.body = event.data.text();
    }
  }

  const options = {
    body: data.body || "A monitored system dropped offline. Tap to triage.",
    icon: "./icon-192.png",
    badge: "./icon-192.png",
    vibrate: [600, 200, 600, 200, 1000, 300, 800],
    tag: data.tag || "heimdall-outage-alert",
    renotify: true,
    requireInteraction: true,
    data: { url: data.url || "./", timestamp: Date.now() },
    actions: [
      { action: "explore", title: "[VIEW SENTINEL]" },
      { action: "silence", title: "[SILENCE ALARM]" }
    ]
  };

  event.waitUntil(
    self.registration.showNotification(data.title || "CRITICAL OUTAGE DETECTED", options)
  );
});

self.addEventListener("message", (event) => {
  if (event.data && (event.data.type === "TRIGGER_OUTAGE_NOTIFICATION" || event.data.type === "TEST_NOTIFICATION")) {
    const data = event.data;
    const options = {
      body: data.body || "A monitored service dropped offline. Tap to triage.",
      icon: "./icon-192.png",
      badge: "./icon-192.png",
      vibrate: data.vibrate || [600, 200, 600, 200, 1000, 300, 800],
      tag: data.tag || "heimdall-outage-alert",
      renotify: true,
      requireInteraction: true,
      data: { url: data.url || "./", timestamp: Date.now() },
      actions: [
        { action: "explore", title: "[VIEW SENTINEL]" },
        { action: "silence", title: "[SILENCE ALARM]" }
      ]
    };

    event.waitUntil(
      self.registration.showNotification(data.title || "CRITICAL OUTAGE DETECTED", options)
    );
  }
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const urlToOpen = event.notification.data?.url || "./";

  if (event.action === "silence") {
    event.waitUntil(
      self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
        windowClients.forEach((client) => {
          client.postMessage({ type: "SILENCE_AUDIO_ALARM" });
        });
      })
    );
    return;
  }

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.startsWith(self.registration.scope) && "focus" in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(urlToOpen);
      }
    })
  );
});
