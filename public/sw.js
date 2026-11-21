/* Mimi service worker: web push + notification actions + light offline shell. */
const CACHE = "mimi-shell-v1";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch {}
  const actions = d.reminderId
    ? [
        { action: "done", title: "Done" },
        { action: "snooze10", title: "10 min" },
        { action: "snooze60", title: "1 hr" },
      ]
    : [];
  event.waitUntil(
    self.registration.showNotification(d.title || "Mimi", {
      body: d.body || "",
      tag: d.reminderId || "mimi",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      data: d,
      actions, // not shown on iOS; tapping opens /reminders where the same buttons exist
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const d = event.notification.data || {};
  const map = { done: { action: "done" }, snooze10: { action: "snooze", minutes: 10 }, snooze60: { action: "snooze", minutes: 60 } };
  if (d.reminderId && map[event.action]) {
    event.waitUntil(
      fetch(`/api/reminders/${d.reminderId}/action`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(map[event.action]),
      }),
    );
    return;
  }
  event.waitUntil(self.clients.openWindow(d.url || "/reminders"));
});

// Offline: cache static assets, and the Lists page so it can be viewed offline.
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.open(CACHE).then(async (c) => (await c.match(req)) || fetch(req).then((r) => { c.put(req, r.clone()); return r; })),
    );
    return;
  }
  if (req.mode === "navigate" && url.pathname === "/lists") {
    event.respondWith(
      fetch(req)
        .then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return r; })
        .catch(() => caches.match(req)),
    );
  }
});
