/*
 * Service worker des notifications push (FCM). Il n'affiche que le texte générique envoyé par le serveur
 * (jamais le contenu d'un commentaire) et ouvre l'application au clic.
 */
self.addEventListener("push", event => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (e) {
    payload = {};
  }
  const n = payload.notification || payload.data || {};
  const title = n.title || "Liste de mes envies";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: n.body || "Du nouveau dans vos listes.",
      icon: "/assets/pwa/icon-192.png",
      badge: "/assets/pwa/icon-192.png",
      data: { url: (payload.fcmOptions && payload.fcmOptions.link) || "/" }
    })
  );
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(clients => {
      for (const c of clients) {
        if ("focus" in c) {
          // Fenêtre déjà ouverte : on la mène à l'URL de la notification, puis on lui donne le focus.
          if ("navigate" in c) return c.navigate(url).then(() => c.focus());
          return c.focus();
        }
      }
      return self.clients.openWindow(url);
    })
  );
});
