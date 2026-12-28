// Shop-Cockpit – Versand auswählen: vor dem Etikett-Kauf den Preis der Deutschen Post / DHL wählen. Gekauft wird weiter bei eBay.
'use strict';

// Preise innerhalb Deutschlands (online) laut deutschepost.de/dhl.de, je [bis 31.12.2026, ab 1.1.2027]; Text ebenso, wenn sich Maße ändern
const VERSANDARTEN = [
  { id: 'standard', gruppe: 'Deutsche Post', name: 'Standardbrief', preis: [0.95, 1.15], text: ['bis 20 g · 23 × 12 × 0,5 cm'] },
  { id: 'kompakt', gruppe: 'Deutsche Post', name: 'Kompaktbrief', preis: [1.10, 1.25], text: ['bis 50 g · 23 × 12 × 1 cm'] },
  { id: 'gross', gruppe: 'Deutsche Post', name: 'Großbrief', preis: [1.80, 2.35], text: ['bis 500 g · 35 × 25 × 2 cm', 'bis 1 kg · 35 × 25 × 3 cm'] },
  { id: 'waren1', gruppe: 'Deutsche Post', name: 'Warensendung', preis: [2.70, 3.10], text: ['bis 1 kg · 35 × 25 × 5 cm'] },
  { id: 'maxi', gruppe: 'Deutsche Post', name: 'Maxibrief', preis: [2.90, 5.00], text: ['bis 1 kg · 35 × 25 × 5 cm', 'bis 2 kg · 38 × 30 × 3 cm'] },
  { id: 'waren2', gruppe: 'Deutsche Post', name: 'Warensendung 2 kg', preis: [3.55, 4.00], text: ['bis 2 kg · 35 × 25 × 5 cm'] },
  { id: 'paeckS', gruppe: 'DHL', name: 'Päckchen S', preis: [4.19, 4.49], text: ['bis 2 kg · 35 × 25 × 10 cm', 'bis 1 kg · 35 × 25 × 5 cm'], verfolgt: [false, true] },
  { id: 'paeckM', gruppe: 'DHL', name: 'Päckchen M', preis: [5.19, 5.19], text: ['bis 2 kg · 60 × 30 × 15 cm', 'bis 1 kg · 60 × 30 × 15 cm'], verfolgt: [false, true] },
  { id: 'paket2', gruppe: 'DHL', name: 'Paket 2 kg', preis: [6.19, 6.19], text: ['60 × 30 × 15 cm'], verfolgt: [true, true] },
  { id: 'paket5', gruppe: 'DHL', name: 'Paket 5 kg', preis: [7.69, 7.69], text: ['120 × 60 × 60 cm'], verfolgt: [true, true] },
  { id: 'paket10', gruppe: 'DHL', name: 'Paket 10 kg', preis: [10.49, 11.49], text: ['120 × 60 × 60 cm'], verfolgt: [true, true] },
];
const versandarten = (am = heute()) => { const i = am >= new Date(2027, 0, 1) ? 1 : 0; return VERSANDARTEN.map(a => ({ ...a, preis: a.preis[i], text: a.text[i] || a.text[0], verfolgt: !!a.verfolgt?.[i] })); };

// Größte erlaubte Maße je Versand (cm absteigend, g) – stehen in den Texten der Liste. Der Standardbrief fehlt: eBay kennt nur ganze cm.
function versandMasse() {
  return versandarten().sort((x, y) => x.preis - y.preis).map(a => {
    const m = a.text.match(/(\d+) × (\d+) × (\d+) cm/), w = (a.text + ' ' + a.name).match(/(\d+) (kg|g)\b/);
    return m && w && { name: a.name, preis: a.preis, l: +m[1], b: +m[2], h: +m[3], g: w[1] * (w[2] === 'kg' ? 1000 : 1) };
  }).filter(Boolean);
}
// Passende eBay-Versandart zu einem Namen aus der Liste oben (liste = [{ code, name }] von eBay); undefined, wenn eBay keine eindeutige hat
const VERSAND_EBAY = { Standardbrief: /brief.*standard|standardbrief/, Kompaktbrief: /brief.*kompakt|kompaktbrief/, Großbrief: /brief.*gross|grossbrief/, Maxibrief: /brief.*maxi|maxibrief/,
  Warensendung: /warensendung(?!.*\b2 ?(kg|000))/, 'Warensendung 2 kg': /warensendung.*\b2 ?(kg|000)/, 'Päckchen S': /packchen.*\bs\b/, 'Päckchen M': /packchen.*\bm\b/,
  'Paket 2 kg': /dhl.*paket.*\b2 ?kg/, 'Paket 5 kg': /dhl.*paket.*\b5 ?kg/, 'Paket 10 kg': /dhl.*paket.*\b10 ?kg/ };
function versandDienst(liste, name) {
  const glatt = s => s.toLowerCase().replace(/ß/g, 'ss').replace(/ä|ae/g, 'a');
  return liste.filter(v => { const n = glatt(v.name); return VERSAND_EBAY[name]?.test(n) && !/international|einschreib|express|nachnahme|versichert|sperrgut|abhol|ausland/.test(n); }).sort((a, b) => a.name.length - b.name.length)[0];
}
// Günstigster Versand, in den das Paket passt
function versandPasst({ l, b, h, g }) {
  const s = [l, b, h].map(Number).sort((x, y) => y - x);
  return versandMasse().find(a => s[0] <= a.l && s[1] <= a.b && s[2] <= a.h && g <= a.g) || null;
}

// Gewählter Versandpreis einer Bestellung, auf ihre Artikel verteilt (null = nichts gewählt). Der echte Preis von eBay geht immer vor.
const portoVon = b => { const p = kosten().porto?.[b]; return typeof p === 'number' ? p : null; };
function versandKosten(v, k = kosten()) {
  if (typeof v.etikett === 'number') return v.etikett;
  const b = v.bestellnr || v.id, p = portoVon(b);
  if (p === null) return k.versandProPaket;
  return p / Math.max(1, alleVerkaeufe().filter(x => (x.bestellnr || x.id) === b).length);
}

// Artikel, Adresse und alle Preise einer Bestellung – ein Tipp auf einen Preis öffnet eBay
function preisListe(l) {
  const k = kosten(), v = l[0], arten = versandarten(), zuletzt = arten.find(a => a.id === k.portoArt?.[v.sku]);
  const vorVersand = l.reduce((s, x) => s + gewinnVonVerkauf(x, k) + versandKosten(x, k), 0), ekFehlt = l.some(x => ekVon(x.sku) === null);
  const bezahlt = l.reduce((s, x) => s + Number(x.versandEin || 0), 0), land = /\n\s*([A-Z]{2})\s*$/.exec(v.adresse || '')?.[1], ausland = land && land !== 'DE';
  const zeile = a => { const g = vorVersand - a.preis; return `<button type="button" class="vw-zeile" data-vw="${a.id}"><span class="vw-text"><b>${a.name}</b><small>${a.text}</small>${a.verfolgt ? '<small class="vw-ja">✓ mit Verfolgung</small>' : ''}</span>
    <span class="vw-preis"><b>${euro(a.preis)}</b><small style="color:${g < 0 ? 'var(--rot)' : 'var(--gruen)'}">bleibt ${euro(g)}</small></span><i>›</i></button>`; };
  const gruppe = (name, liste) => liste.length ? `<h4 class="vari-h">${name}</h4>${liste.map(zeile).join('')}` : '', rest = arten.filter(a => a !== zuletzt);
  return `<div class="vw-liste"><div class="er-karte">${l.map(x => titelZelle(`${x.menge > 1 ? x.menge + '× ' : ''}${x.titel}`, bildVon(x), [x.variante ? esc(x.variante) : '', x.sku && x.sku !== x.artikelNr ? 'Art.-Nr. ' + esc(x.sku) : ''].filter(Boolean).join(' · '))).join('')}
      ${marken(v)}<p>${esc((v.adresse || v.kaeufer || '').split('\n').map(z => z.trim()).filter(Boolean).join(', '))}</p>
      ${v.notiz ? `<div class="blase" style="margin:8px 0 0">💬 ${esc(v.notiz)}</div>` : ''}
      <p class="hinweis">Käufer zahlt Versand: <b>${euro(bezahlt)}</b>${ekFehlt ? '<br>❗ Einkaufspreis fehlt, „bleibt“ ist zu hoch' : ''}</p></div>
    ${ausland ? `<p class="hinweis" style="color:var(--rot)">⚠️ Lieferung ins Ausland (${esc(land)}) – die Preise unten gelten nur in Deutschland.</p>` : ''}
    ${zuletzt ? gruppe('Zuletzt bei diesem Artikel', [zuletzt]) : ''}${gruppe('Deutsche Post', rest.filter(a => a.gruppe === 'Deutsche Post'))}${gruppe('DHL', rest.filter(a => a.gruppe === 'DHL'))}
    <h4 class="vari-h">Anderer Versand</h4><button type="button" class="vw-zeile" data-vw=""><span class="vw-text"><b>Bei eBay aussuchen</b><small>z. B. Hermes oder DPD</small></span><i>›</i></button></div>
    <p class="hinweis" style="margin:10px 0">Preis antippen, dann bei eBay denselben Versand wählen und Kauf bestätigen.</p>`;
}
function preisListeVerbinden(v) {
  document.querySelectorAll('#dialog-inhalt [data-vw]').forEach(z => z.onclick = () => {
    const a = versandarten().find(x => x.id === z.dataset.vw), k = kosten(), b = v.bestellnr || v.id;
    if (a) {
      (k.porto = k.porto || {})[b] = a.preis; kostenGeaendert('porto:' + b);
      (k.portoArt = k.portoArt || {})[v.sku] = a.id; kostenGeaendert('portoArt:' + v.sku);
    }
    etikettKaufen(v.id, a ? `${a.name} · ${euro(a.preis)}` : '');
  });
}
// „🏷️ Etikett“ angetippt: Preise dieser Bestellung zeigen
function etikettOeffnen(vid) {
  const d = document.getElementById('dialog');
  if (d.open) { if (!d.classList.contains('zu')) d.close(); return setTimeout(() => etikettOeffnen(vid), 40); }
  const v = S.daten.verkaeufe.find(x => x.id === vid); if (!v) return;
  dialog(`<h3 data-er="einzeln">🏷️ Etikett kaufen</h3>${preisListe(S.daten.verkaeufe.filter(x => bestellSchl(x) === bestellSchl(v)))}
    <button class="btn ghost" value="nein" style="width:100%">Abbrechen</button>`);
  preisListeVerbinden(v);
  document.querySelector('#dialog-inhalt [value=nein]').onclick = () => { if (etikettRunde().offen) setTimeout(naechsteSendung, 60); }; // „Nochmal“ abgebrochen → zurück zur nächsten Sendung
}
