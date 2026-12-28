// Service-Worker: zeigt Meldungen an, auch wenn die App geschlossen ist.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

// Rote Zahl am App-Symbol: neue Bestellung oder Nachricht = eins mehr. Beim Öffnen setzt die App die genaue Zahl (helfer.js, symbolZahl).
let zahlKette = Promise.resolve();
function symbolPlusEins(tag) {
  if (!('setAppBadge' in self.navigator) || !/^(verkauf|bestellung|nachricht)-/.test(tag || '')) return Promise.resolve();
  return zahlKette = zahlKette.then(async () => {
    const c = await caches.open('symbolzahl'), alt = await c.match('/symbolzahl'), s = alt ? await alt.json() : { n: 0, tags: [] };
    if (s.tags.includes(tag)) return; // dieselbe Meldung nur einmal zählen
    s.n++; s.tags.push(tag);
    await c.put('/symbolzahl', new Response(JSON.stringify(s)));
    await self.navigator.setAppBadge(s.n);
  }).catch(() => {});
}

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { titel: 'Enba Store', text: e.data ? e.data.text() : '' }; }
  e.waitUntil(Promise.all([symbolPlusEins(d.tag), self.registration.showNotification(d.titel || 'Enba Store', {
    body: d.text || '', icon: '/icon-512.png', badge: '/icon-180.png', tag: d.tag, data: { ziel: d.ziel || '/' },
  })]));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const ziel = (e.notification.data && e.notification.data.ziel) || '/';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(fenster => {
    for (const f of fenster) if ('focus' in f) { f.navigate(ziel); return f.focus(); }
    return self.clients.openWindow(ziel);
  }));
});
