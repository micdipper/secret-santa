// Service worker: riceve le notifiche push e le mostra; al tocco apre la pagina giusta.
// Non fa cache e non intercetta le richieste: serve solo alle notifiche.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let dati = {};
  try { dati = event.data ? event.data.json() : {}; } catch { /* testo non valido: notifica generica */ }
  event.waitUntil(
    self.registration.showNotification(dati.titolo || "Secret Santa", {
      body: dati.corpo || "",
      icon: "/icona-192.png",
      badge: "/icona-192.png",
      tag: dati.tag || undefined,
      renotify: Boolean(dati.tag),
      data: { url: dati.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || "/", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((finestre) => {
      for (const f of finestre) {
        if (f.url.startsWith(self.location.origin) && "navigate" in f) return f.focus().then(() => f.navigate(url));
      }
      return self.clients.openWindow(url);
    }),
  );
});
