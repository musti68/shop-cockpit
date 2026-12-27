// Shop-Cockpit – Nächste Sendung: Nach dem Etikett-Kauf bei eBay liegt in der App schon die nächste offene Bestellung bereit.
'use strict';

const ER_PAUSE = 60 * 60e3; // so lange gilt eine Runde
// { t, offen: Fenster soll da sein, letzte, dran: [schon bei eBay geöffnet], spaeter: [übersprungen] } – je Bestellung
function etikettRunde() {
  if (!S.etikettRunde || Date.now() - S.etikettRunde.t > ER_PAUSE) S.etikettRunde = { t: Date.now(), offen: false, letzte: null, dran: [], spaeter: [] };
  return S.etikettRunde;
}
const erOffene = () => { const m = new Map(); offeneVerkaeufe().forEach(v => { const b = bestellSchl(v); if (!m.has(b)) m.set(b, []); m.get(b).push(v); }); return m; };
const erName = l => (l[0].adresse || '').split('\n')[0] || l[0].kaeufer || 'Käufer';

// Direkt nach dem Öffnen von eBay aufrufen – das Fenster liegt dann schon da, wenn man zurückkommt
function etikettGeoeffnet(v) {
  const r = etikettRunde(), b = bestellSchl(v);
  r.t = Date.now(); r.offen = true; r.letzte = { b, id: v.id, name: erName([v]) };
  if (!r.dran.includes(b)) r.dran.push(b);
  r.spaeter = r.spaeter.filter(x => x !== b);
  speichern(); naechsteSendung();
}
function erLetzteText() {
  const r = etikettRunde(); if (!r.letzte) return '';
  const da = erOffene().has(r.letzte.b);
  return `<span>${da ? '🕐' : '✅'} <b>${esc(r.letzte.name)}</b><small>${da ? 'eBay meldet noch nicht „verschickt“' : 'Verschickt laut eBay'}</small></span>${da ? '<button type="button" class="btn klein ghost" id="er-nochmal">Nochmal</button>' : ''}`;
}
function erLetzteZeigen() {
  const el = document.getElementById('er-letzte'); if (!el) return;
  el.innerHTML = erLetzteText();
  const n = document.getElementById('er-nochmal'); if (n) n.onclick = () => etikettOeffnen(etikettRunde().letzte.id);
}
function naechsteSendung() {
  const d = document.getElementById('dialog');
  if (d.open) { if (!d.classList.contains('zu')) d.close(); return setTimeout(naechsteSendung, 40); }
  const r = etikettRunde(); if (!r.offen) return;
  const alle = erOffene(), rest = [...alle].filter(([b]) => !r.dran.includes(b)), warten = rest.filter(([b]) => !r.spaeter.includes(b));
  const oben = r.letzte ? '<div class="er-letzte" id="er-letzte"></div>' : '';
  const ende = () => { r.offen = false; speichern(); };
  if (!warten.length) {
    const ungemeldet = r.dran.filter(b => alle.has(b)).length;
    dialog(`<h3 data-er>🎉 Alle Sendungen durch</h3>${oben}
      ${rest.length ? `<p>${mzahl(rest.length, 'Sendung', 'Sendungen')} übersprungen.</p>` : ''}${ungemeldet ? `<p class="hinweis">Bei ${mzahl(ungemeldet, 'Sendung', 'Sendungen')} meldet eBay noch nicht „verschickt“. Das kann ein paar Minuten dauern.</p>` : ''}
      ${rest.length ? '<button type="button" class="btn" id="er-wieder" style="width:100%;margin-bottom:8px">Übersprungene zeigen</button>' : ''}<button class="btn ${rest.length ? 'ghost' : ''}" value="nein" style="width:100%">Fertig</button>`);
    const w = document.getElementById('er-wieder'); if (w) w.onclick = () => { r.spaeter = []; speichern(); naechsteSendung(); };
  } else {
    const [b, l] = warten[0], v = l[0];
    dialog(`${oben}<h3 data-er style="margin-top:4px">Nächste Sendung <span class="hinweis">noch ${warten.length}</span></h3>
      <div class="er-karte">${l.map(x => titelZelle(`${x.menge > 1 ? x.menge + '× ' : ''}${x.titel}`, bildVon(x), [x.variante ? esc(x.variante) : '', x.sku && x.sku !== x.artikelNr ? 'Art.-Nr. ' + esc(x.sku) : ''].filter(Boolean).join(' · '))).join('')}
        ${marken(v)}
        <p style="white-space:pre-line;margin:10px 0 0">${v.adresse ? esc(v.adresse) : esc(v.kaeufer || '')}</p>
        ${v.notiz ? `<div class="blase" style="margin:10px 0 0">💬 ${esc(v.notiz)}</div>` : ''}</div>
      <button type="button" class="btn" id="er-kaufen" data-b="${esc(b)}" style="width:100%">🏷️ Etikett kaufen</button>
      <div class="zeile" style="gap:8px;margin-top:8px;flex-wrap:nowrap"><button type="button" class="btn ghost" id="er-spaeter" style="flex:1">Überspringen</button><button class="btn ghost" value="nein" style="flex:1">Aufhören</button></div>`);
    document.getElementById('er-kaufen').onclick = () => etikettOeffnen(v.id);
    document.getElementById('er-spaeter').onclick = () => { r.spaeter.push(b); speichern(); naechsteSendung(); };
  }
  document.querySelector('#dialog-inhalt [value=nein]').onclick = ende;
  erLetzteZeigen();
}
// Zurück in der App: gleich bei eBay nachsehen, ob das Etikett gekauft wurde
let erGeprueft = 0;
async function etikettZurueck() {
  if (document.visibilityState !== 'visible' || !S.etikettRunde?.offen || Date.now() - S.etikettRunde.t > ER_PAUSE) return;
  if (!document.getElementById('dialog').open) naechsteSendung();
  if (!live() || Date.now() - erGeprueft < 15e3) return;
  erGeprueft = Date.now();
  await synchronisieren(true);
  if (!document.querySelector('dialog[open] [data-er]')) return;
  const k = document.getElementById('er-kaufen'); // gezeigte Sendung ist inzwischen verschickt oder storniert, oder die Schluss-Seite zeigt alte Zahlen
  if (!k || !erOffene().has(k.dataset.b)) naechsteSendung(); else erLetzteZeigen();
}
document.addEventListener('visibilitychange', () => setTimeout(etikettZurueck, 500));
window.addEventListener('pageshow', () => setTimeout(etikettZurueck, 1200)); // iPhone hat die App inzwischen neu geladen
