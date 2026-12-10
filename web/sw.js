// Service-Worker: zeigt Meldungen an, auch wenn die App geschlossen ist.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { titel: 'Shop-Cockpit', text: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.titel || 'Shop-Cockpit', {
    body: d.text || '', icon: '/icon-512.png', badge: '/icon-180.png', tag: d.tag, data: { ziel: d.ziel || '/' },
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const ziel = (e.notification.data && e.notification.data.ziel) || '/';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(fenster => {
    for (const f of fenster) if ('focus' in f) { f.navigate(ziel); return f.focus(); }
    return self.clients.openWindow(ziel);
  }));
});
