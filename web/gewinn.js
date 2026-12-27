// Shop-Cockpit – Gewinn nach allen Abzügen (eBay-Gebühren, Versand, Verpackung, Einkauf, Fixkosten, ggf. Umsatzsteuer).
'use strict';

let gewinnTage = 30;

function kosten() {
  const k = S.kosten || (S.kosten = {});
  const std = { versandProPaket: 4.50, verpackung: 0.30, gebuehrProzent: 11, gebuehrFix: 0.35, fixMonat: 0, ust: false, ek: {}, verp: {}, lief: {} };
  for (const [n, w] of Object.entries(std)) if (k[n] === undefined) k[n] = w;
  return k;
}
function ekVon(sku) {
  const k = kosten();
  if (k.ek[sku] !== undefined && k.ek[sku] !== '') return Number(k.ek[sku]);
  const a = S.daten.artikel.find(x => x.sku === sku);
  return a && a.ek !== undefined ? a.ek : null;
}

// Verkäufe seit 1. Januar (Jahresgewinn) – vom Server geladen, 1 Std. gemerkt
let jahrDaten = null, jahrLaedt = false, jahrFehler = 0;
// ---------- eBay-Guthaben (Kachel in der Übersicht + eigene Seite, nur lesen) ----------
let ebayGeld = null, geldLaedt = false, geldVersuch = 0;
const geldDemo = () => { const t = n => new Date(Date.now() - n * 864e5).toISOString(); return { gesamt: 412.8, verfuegbar: 268.35, auszahlung: 114.5, einbehalten: 29.95, zeit: t(0),
  auszahlungen: [[1, 114.5, 'INITIATED'], [8, 386.2, 'SUCCEEDED'], [15, 421.75, 'SUCCEEDED'], [22, 298.4, 'SUCCEEDED']].map(([n, betrag, status]) => ({ datum: t(n), betrag, status, konto: '1234' })) }; };
async function geldLaden(neu) {
  if (geldLaedt || (!neu && Date.now() - geldVersuch < 5 * 60e3)) return;
  geldLaedt = true; geldVersuch = Date.now();
  try { ebayGeld = live() ? await api('/api/guthaben' + (neu ? '?neu=1' : '')) : geldDemo(); }
  catch (e) { ebayGeld = { ...(ebayGeld || {}), fehler: fehlerText(e) }; }
  geldLaedt = false;
  const k = document.getElementById('eg-kachel'); if (k) k.innerHTML = geldKachelInhalt();
  if (tab === 'uebersicht' && offenesDetail === 'ebaygeld') zeichnen();
}
function geldKachelInhalt() {
  const g = ebayGeld, da = g && g.gesamt != null;
  return `<div class="lbl">eBay-Guthaben</div><div class="wert" style="color:${da ? (g.gesamt < 0 ? 'var(--rot)' : 'var(--gruen)') : 'inherit'}">${da ? euro(g.gesamt) : g?.fehler ? '?' : '…'}</div><div class="lbl">${da ? euro(g.verfuegbar) + ' verfügbar' : g?.fehler ? 'nicht geladen' : 'lade …'}</div>`;
}
function geldDetail() {
  const g = ebayGeld, da = g && g.gesamt != null;
  const ST = { INITIATED: ['wird überwiesen', 'gelb-text'], SUCCEEDED: ['überwiesen ✓', 'gruen-text'], REVERSED: ['von der Bank abgelehnt', 'rot-text'], RETRYABLE_FAILED: ['neuer Versuch folgt', 'gelb-text'], TERMINAL_FAILED: ['fehlgeschlagen', 'rot-text'] };
  const reihe = (t, u, b) => `<tr><td>${t}<br><small class="hinweis">${u}</small></td><td class="zahl"><b>${euro(b)}</b></td></tr>`;
  $inhalt.innerHTML = `${zurueckKnopf()}<h2 style="margin-top:12px">eBay-Guthaben</h2>
    ${g?.fehler ? `<div class="karte" style="background:rgba(255,159,10,.1)"><b>⚠️ Guthaben konnte nicht geladen werden</b><p class="hinweis" style="margin:4px 0 0">${esc(g.fehler)}</p></div>` : ''}
    ${!da ? (g?.fehler ? '' : '<div class="karte"><span class="hinweis">Lade Guthaben von eBay …</span></div>') : `
    <div class="karte"><div class="hinweis">Gesamt</div><div class="eg-gross ${g.gesamt < 0 ? 'rot-text' : 'gruen-text'}">${euro(g.gesamt)}</div>
      <table>${reihe('Verfügbar', 'wird mit der nächsten Auszahlung überwiesen', g.verfuegbar)}${reihe('In Auszahlung', 'ist auf dem Weg zu deiner Bank', g.auszahlung)}${reihe('Einbehalten', 'gibt eBay später frei', g.einbehalten)}</table>
      <a class="btn ${g.verfuegbar > 0 ? 'gruen' : 'ghost'}" id="eg-auszahlen" href="https://www.ebay.de/sh/fin" target="_blank" rel="noopener" style="display:block;text-align:center;margin-top:14px">💶 ${g.verfuegbar > 0 ? `${euro(g.verfuegbar)} auszahlen` : 'Auszahlungen'} bei eBay ↗</a>
      <p class="hinweis" style="margin:8px 0 0;text-align:center">${g.verfuegbar > 0 ? 'Öffnet eBay. Dort wählst du den Betrag und bestätigst.' : 'Gerade ist nichts zum Auszahlen verfügbar.'}</p></div>
    <div class="karte"><h3>Letzte Auszahlungen</h3>${g.auszahlungenFehler ? `<p class="hinweis">Konnten nicht geladen werden: ${esc(g.auszahlungenFehler)}</p>` : g.auszahlungen.length ? `<table>${g.auszahlungen.map(a => { const [t, k] = ST[a.status] || [a.status, 'hinweis'];
      return `<tr><td>${a.datum ? datum(a.datum) : '–'}${a.konto ? ` <span class="hinweis">· Konto …${esc(a.konto)}</span>` : ''}<br><small class="${k}">${esc(t)}</small></td><td class="zahl"><b>${euro(a.betrag)}</b></td></tr>`; }).join('')}</table>` : '<div class="leer">Noch keine Auszahlungen</div>'}</div>`}
    <p class="hinweis">Nur zum Ansehen${da ? ` · Stand: ${zeit(g.zeit)}` : ''}</p>
    <div class="zeile" style="gap:8px;flex-wrap:wrap"><button class="btn ghost klein" id="eg-neu">↻ Neu laden</button>${da ? '' : '<a class="btn ghost klein" href="https://www.ebay.de/sh/fin" target="_blank" rel="noopener">Bei eBay ansehen ↗</a>'}</div>`;
  zurueckVerbinden();
  document.getElementById('eg-neu').onclick = ev => { ev.target.disabled = true; ev.target.textContent = 'Lädt …'; geldLaden(true); };
  // Zurück von eBay → Guthaben gleich neu laden
  const az = document.getElementById('eg-auszahlen');
  if (az) az.onclick = () => { const zurueck = () => { if (document.visibilityState !== 'visible') return; document.removeEventListener('visibilitychange', zurueck); geldLaden(true); }; document.addEventListener('visibilitychange', zurueck); };
  geldLaden();
}

async function jahrLaden() {
  if (jahrLaedt || Date.now() - jahrFehler < 60e3) return; // nach einem Fehler 1 Min. warten (sonst Dauerschleife beim Neuzeichnen)
  jahrLaedt = true;
  try { const j = await api('/api/jahr'); jahrDaten = { ...j, zeit: Date.now() }; jahrFehler = 0; }
  catch (e) { jahrFehler = Date.now(); toast('Jahresdaten nicht geladen: ' + e.message); }
  jahrLaedt = false;
  if (['uebersicht', 'quote', 'zeiten'].includes(tab)) zeichnen();
}

// tage: Zahl (letzte X Tage), 'monat' (seit dem 1. des Monats) oder 'jahr' (seit 1. Januar)
// Gewinn eines einzelnen Verkaufs (gleiche Rechnung wie pro Artikel): Verkauf + Versand − Gebühr − Einkauf − Etikett − Verpackung
// eBay-Gebühr eines Verkaufs: echte Gebühr von eBay, sonst (fehlt oder noch 0 € bei frischen Bestellungen) geschätzt
function gebuehrEcht(v) { return typeof v.gebuehr === 'number' && v.gebuehr > 0; }
function gebuehrVon(v, k = kosten()) { return gebuehrEcht(v) ? v.gebuehr : (v.preis * v.menge + Number(v.versandEin || 0)) * k.gebuehrProzent / 100 + k.gebuehrFix; }
// Anzeigen-/Werbegebühren, die zu diesem Verkauf gehören (über Bestellnummer, sonst gleicher Artikel am gleichen Tag)
// Nur zur Anzeige je Verkauf – in den Tages-/Zeitraumsummen stecken sie schon als „sonstige Gebühren“.
const KEINE_ANZEIGE = /SUBSCRIPTION|STORE|^REFUND$|^DISPUTE$|^CREDIT$|^ADJUSTMENT$|^SHIPPING_LABEL$/i;
function werbungVon(v) {
  const tag = new Date(v.datum).toDateString(), alle = alleVerkaeufe();
  return alleSonstigen().filter(g => !KEINE_ANZEIGE.test(g.art)).reduce((s, g) => {
    let gruppe;
    if (g.bestellnr) { if (g.bestellnr !== v.bestellnr) return s; gruppe = alle.filter(x => x.bestellnr === v.bestellnr && (!g.itemId || x.artikelNr === g.itemId)); }
    else { if (!g.itemId || g.itemId !== v.artikelNr || new Date(g.datum).toDateString() !== tag) return s; gruppe = alle.filter(x => x.artikelNr === g.itemId && new Date(x.datum).toDateString() === tag); }
    if (!gruppe.some(x => x.id === v.id)) return s;
    const summe = gruppe.reduce((t, x) => t + x.preis * x.menge, 0) || 1;
    return s + g.betrag * (v.preis * v.menge) / summe;
  }, 0);
}
function gewinnVonVerkauf(v, k = kosten()) {
  const wert = v.preis * v.menge, vEin = Number(v.versandEin || 0);
  const geb = gebuehrVon(v, k);
  const ek = ekVon(v.sku) || 0;
  const verp = k.verp[v.sku] !== undefined ? Number(k.verp[v.sku]) : k.verpackung;
  const etik = versandKosten(v, k);
  return wert + vEin - geb - ek * v.menge - etik - verp;
}
// Aufstellung eines Verkaufs mit Herkunft jedes Betrags:
// 'echt' = von eBay oder deine eigene Angabe · 'geschaetzt' = Standardwert · 'fehlt' = keine Angabe (mit 0 € gerechnet)
const HERKUNFT = { echt: ['✅', 'Tatsächlich'], geschaetzt: ['🟡', 'Geschätzt'], fehlt: ['❗', 'Fehlt'] };
function gewinnPosten(v, k = kosten()) {
  const wert = v.preis * v.menge, vEin = Number(v.versandEin || 0), ek = ekVon(v.sku), werb = werbungVon(v);
  const eigeneVerp = k.verp[v.sku] !== undefined && k.verp[v.sku] !== '';
  const posten = [
    { name: `Verkaufspreis${v.menge > 1 ? ` (${v.menge} × ${euro(v.preis)})` : ''}`, betrag: wert, art: 'echt' },
    ...(vEin ? [{ name: 'Versand vom Käufer', betrag: vEin, art: 'echt' }] : []),
    { name: 'Einkaufspreis', betrag: -(ek || 0) * v.menge, art: ek === null ? 'fehlt' : 'echt', hinweis: ek === null ? 'nicht eingetragen' : 'deine Angabe', ekFehlt: ek === null },
    { name: 'eBay-Gebühren', betrag: -gebuehrVon(v, k), art: gebuehrEcht(v) ? 'echt' : 'geschaetzt', hinweis: gebuehrEcht(v) ? 'laut eBay' : `${String(k.gebuehrProzent).replace('.', ',')} % + ${euro(k.gebuehrFix)} (eBay rechnet noch ab)` },
    ...(werb ? [{ name: 'Anzeigen-Gebühr (Werbung)', betrag: -werb, art: 'echt', hinweis: 'laut eBay' }] : []),
    { name: 'Versand (Etikett)', betrag: -versandKosten(v, k), art: typeof v.etikett === 'number' || portoVon(v.bestellnr || v.id) !== null ? 'echt' : 'geschaetzt', hinweis: typeof v.etikett === 'number' ? 'laut eBay' : portoVon(v.bestellnr || v.id) !== null ? 'von dir ausgewählt' : 'Standardwert aus den Kosten' },
    { name: 'Verpackung', betrag: -(eigeneVerp ? Number(k.verp[v.sku]) : k.verpackung), art: eigeneVerp ? 'echt' : 'geschaetzt', hinweis: eigeneVerp ? 'deine Angabe für diesen Artikel' : 'Standardwert' },
  ];
  const gewinn = posten.reduce((s, p) => s + p.betrag, 0);
  const sicher = posten.some(p => p.art === 'fehlt') ? 'fehlt' : posten.some(p => p.art === 'geschaetzt') ? 'geschaetzt' : 'echt';
  return { posten, gewinn, sicher };
}
const herkunftLegende = () => `<p class="hinweis herkunft-legende">${Object.values(HERKUNFT).map(([z, n]) => `${z} ${n}`).join(' · ')}${''}</p>`;

// Alle bekannten Verkäufe: die aktuellen (letzte 30 Tage) + die Jahresdaten (seit 1. Januar), ohne doppelte
function alleVerkaeufe() {
  const l = [...S.daten.verkaeufe], ids = new Set(l.map(v => v.id));
  if (live() && jahrDaten) (jahrDaten.verkaeufe || []).forEach(v => { if (!ids.has(v.id)) { ids.add(v.id); l.push(v); } });
  return l;
}
function alleSonstigen() {
  const l = [...(S.daten.sonstigeGebuehren || [])], s = new Set(l.map(g => g.datum + '|' + g.betrag + '|' + g.art));
  if (live() && jahrDaten) (jahrDaten.sonstigeGebuehren || []).forEach(g => { const k = g.datum + '|' + g.betrag + '|' + g.art; if (!s.has(k)) { s.add(k); l.push(g); } });
  return l;
}
// Verkäufe/Umsatz/Gewinn je Kalendertag (schnell: einmal gruppieren)
function tageswerte() {
  const k = kosten(), m = new Map(), tag = iso => new Date(iso).toDateString();
  alleVerkaeufe().forEach(v => { const t = tag(v.datum), x = m.get(t) || { u: 0, g: 0, n: 0 }; x.u += v.preis * v.menge; x.g += gewinnVonVerkauf(v, k); x.n++; m.set(t, x); });
  alleSonstigen().forEach(g => { const t = tag(g.datum), x = m.get(t) || { u: 0, g: 0, n: 0 }; x.g -= g.betrag; m.set(t, x); });
  return m;
}
// Gewinn eines Tages (Verkäufe minus sonstige eBay-Gebühren dieses Tages, z. B. Werbung)
function gewinnVomTag(d) { return (tageswerte().get(d.toDateString()) || { g: 0 }).g; }

function gewinnRechnung(tage) {
  const k = kosten();
  const grenze = heute(); grenze.setHours(0, 0, 0, 0);
  if (tage === 'jahr') grenze.setMonth(0, 1); else if (tage === 'monat') grenze.setDate(1); else grenze.setDate(grenze.getDate() - tage + 1);
  const quelle = tage === 'jahr' && live() ? (jahrDaten?.verkaeufe || []) : tage === 'monat' ? alleVerkaeufe() : S.daten.verkaeufe;
  const l = quelle.filter(v => new Date(v.datum) >= grenze);
  const tageAnzahl = Math.max(1, Math.round((heute() - grenze) / 864e5));
  const r = { anzahl: l.length, umsatz: 0, versandEin: 0, gebuehren: 0, geschaetzt: false, einkauf: 0, verpackung: 0, ekFehlt: new Set(), proArtikel: {} };
  // Sonstige eBay-Gebühren (Anzeige-, Werbegebühren …) im Zeitraum
  const sonst = ((tage === 'monat' ? alleSonstigen() : tage === 'jahr' && live() ? jahrDaten?.sonstigeGebuehren : S.daten.sonstigeGebuehren) || []).filter(g => new Date(g.datum) >= grenze);
  r.sonstige = sonst.reduce((s, g) => s + g.betrag, 0);
  r.sonstigeArten = {};
  sonst.forEach(g => { r.sonstigeArten[g.art] = (r.sonstigeArten[g.art] || 0) + g.betrag; });
  const pakete = {}; // Bestellung → echte Etikett-Kosten von eBay (oder null = geschätzt)
  l.forEach(v => {
    const wert = v.preis * v.menge, vEin = Number(v.versandEin || 0);
    const geb = gebuehrEcht(v) ? v.gebuehr : (r.geschaetzt = true, gebuehrVon(v, k));
    const ek = ekVon(v.sku);
    const verp = k.verp[v.sku] !== undefined ? Number(k.verp[v.sku]) : k.verpackung;
    const echt = typeof v.etikett === 'number';
    if (ek === null) r.ekFehlt.add(v.titel);
    r.umsatz += wert; r.versandEin += vEin; r.gebuehren += geb; r.einkauf += (ek || 0) * v.menge; r.verpackung += verp;
    const b = v.bestellnr || v.id;
    if (!(b in pakete)) pakete[b] = null;
    if (echt) pakete[b] = (pakete[b] || 0) + v.etikett;
    const p = r.proArtikel[v.sku] || (r.proArtikel[v.sku] = { sku: v.sku, titel: v.titel, menge: 0, umsatz: 0, gewinn: 0, ekFehlt: ek === null,
      verkauf: 0, versandEin: 0, geb: 0, gebGeschaetzt: false, etikett: 0, etikettGeschaetzt: false, verp: 0, ek: 0, ust: 0, verkaeufe: [] });
    const etik = versandKosten(v, k);
    p.menge += v.menge; p.umsatz += wert + vEin;
    p.verkauf += wert; p.versandEin += vEin; p.geb += geb; p.etikett += etik; p.verp += verp; p.ek += (ek || 0) * v.menge;
    if (!gebuehrEcht(v)) p.gebGeschaetzt = true;
    if (!echt) p.etikettGeschaetzt = true;
    p.verkaeufe.push(v);
    // Echter Etikett-Preis von eBay (anteilig); fehlt er, grob 1 Paket pro Verkauf zum Standardpreis
    p.gewinn += wert + vEin - geb - (ek || 0) * v.menge - etik - verp;
  });
  // Werbe-/Anzeigengebühren dem passenden Artikel zuordnen (über die eBay-Artikelnummer)
  const nrZuSku = {};
  (S.daten.artikel || []).forEach(a => { if (a.id) nrZuSku[a.id] = a.sku; });
  l.forEach(v => { if (v.artikelNr) nrZuSku[v.artikelNr] = v.sku; });
  sonst.forEach(g => {
    const p = r.proArtikel[nrZuSku[g.itemId]]; if (!p) return;
    p.werbung = (p.werbung || 0) + g.betrag; p.werbArten = p.werbArten || {};
    p.werbArten[g.art] = (p.werbArten[g.art] || 0) + g.betrag; p.gewinn -= g.betrag;
  });
  const werte = Object.values(pakete), gewaehlt = Object.keys(pakete).filter(b => pakete[b] === null && portoVon(b) !== null);
  r.pakete = werte.length;
  r.etikettEcht = werte.filter(x => x !== null).length;
  r.versand = Object.entries(pakete).reduce((s, [b, x]) => s + (x ?? portoVon(b) ?? k.versandProPaket), 0);
  r.etikettGewaehlt = gewaehlt.length;
  r.fix = k.fixMonat * tageAnzahl / 30;
  r.ust = k.ust ? (r.umsatz + r.versandEin) * 19 / 119 : 0;
  if (k.ust) Object.values(r.proArtikel).forEach(p => { p.ust = p.umsatz * 19 / 119; p.gewinn -= p.ust; });
  r.gewinn = r.umsatz + r.versandEin - r.gebuehren - r.sonstige - r.versand - r.verpackung - r.einkauf - r.fix - r.ust;
  r.ekFehlt = [...r.ekFehlt];
  return r;
}

const GEBUEHR_NAMEN = { INSERTION_FEE: 'Einstellgebühren', AD_FEE: 'Werbegebühren (Anzeigen hervorheben)', PROMOTED_LISTING_FEE: 'Werbegebühren (Anzeigen hervorheben)',
  SUBSCRIPTION_FEE: 'Shop-Abo', FINAL_VALUE_FEE: 'Verkaufsprovision', FINAL_VALUE_FEE_FIXED_PER_ORDER: 'Verkaufsprovision (fest)', INTERNATIONAL_FEE: 'Auslandsgebühr',
  OTHER_FEES: 'Sonstige Gebühren', REFUND: 'Rückerstattungen an Käufer', DISPUTE: 'Zahlungsstreit / Rückbuchung', CREDIT: 'Gutschriften von eBay', ADJUSTMENT: 'Korrekturen von eBay', SHIPPING_LABEL: 'Versandetiketten (ohne Bestellung)', SHOP_SUBSCRIPTION_FEE: 'Shop-Abo', STORE_SUBSCRIPTION_FEE: 'Shop-Abo', AD_FEE_STANDARD: 'Werbegebühren (Anzeigen hervorheben)', REGULATORY_OPERATING_FEE: 'Regulierungsgebühr', BELOW_STANDARD_FEE: 'Aufschlag (unter Standard)' };
const gebuehrName = a => GEBUEHR_NAMEN[a] || String(a).replace(/_/g, ' ').toLowerCase().replace(/^./, c => c.toUpperCase());

// Antippen einer Zeile in „Gewinn pro Artikel“: alles im Detail
function artikelGewinnDetail(sku) {
  const p = gewinnRechnung(gewinnTage).proArtikel[sku]; if (!p) return;
  const z = (name, betrag, hinweis = '', stark = false) => `<tr${stark ? ' style="font-weight:700"' : ''}><td>${name}${hinweis ? `<div class="hinweis">${hinweis}</div>` : ''}</td><td class="zahl"${betrag < 0 ? ' style="color:var(--rot)"' : ''}>${betrag < 0 ? '− ' + euro(-betrag) : euro(betrag)}</td></tr>`;
  dialog(`<h3>${esc(p.titel)}</h3>
    <p class="hinweis" style="margin-top:0">${p.menge} Stück verkauft · Ø ${euro(p.verkauf / p.menge)} pro Stück</p>
    <table>
      ${z('Verkauft für', p.verkauf)}
      ${p.versandEin ? z('Versand, vom Käufer bezahlt', p.versandEin) : ''}
      ${z('eBay-Gebühren', -p.geb, p.gebGeschaetzt ? 'teils geschätzt' : 'laut eBay')}
      ${Object.entries(p.werbArten || {}).filter(([, b]) => Math.abs(b) >= 0.005).map(([a, b]) => z(gebuehrName(a), -b, 'laut eBay')).join('')}
      ${z('Versandetikett', -p.etikett, p.etikettGeschaetzt ? 'teils geschätzt' : 'laut eBay')}
      ${z('Verpackung & Sonstiges', -p.verp)}
      ${z('Einkauf', -p.ek, p.ekFehlt ? '⚠️ EK fehlt' : `${p.menge} × ${euro(p.ek / p.menge)}`)}
      ${p.ust ? z('Umsatzsteuer (19 %)', -p.ust) : ''}
      ${z('Gewinn', p.gewinn, `${euro(p.gewinn / p.menge)} pro Stück`, true)}
    </table>
    <h3 style="margin-top:14px">Einzelne Verkäufe</h3>
    <table>${p.verkaeufe.sort((a, b) => b.datum.localeCompare(a.datum)).map(v => `<tr><td>${datum(v.datum)} · ${esc(v.kaeufer)}${v.menge > 1 ? ` · ${v.menge} Stück` : ''}
      <div class="hinweis">Gebühr ${gebuehrEcht(v) ? euro(v.gebuehr) : 'ca. ' + euro(gebuehrVon(v))} · Etikett ${typeof v.etikett === 'number' ? euro(v.etikett) : '?'}</div></td>
      <td class="zahl">${euro(v.preis * v.menge)}</td></tr>`).join('')}</table>
    <div class="zeile rechts" style="margin-top:14px"><button class="btn" value="nein">Schließen</button></div>`);
}

function gewinnDetail() {
  if (gewinnTage === 'jahr' && live() && (!jahrDaten || Date.now() - jahrDaten.zeit > 36e5)) jahrLaden();
  const r = gewinnRechnung(gewinnTage), k = kosten();
  const einnahmen = r.umsatz + r.versandEin;
  const marge = einnahmen ? Math.round(100 * r.gewinn / einnahmen) : 0;
  const zeile = (name, betrag, hinweis = '', stark = false, art = '') => `<tr${stark ? ' style="font-weight:700"' : ''}><td>${art ? `<span class="herkunft" title="${HERKUNFT[art][1]}">${HERKUNFT[art][0]}</span> ` : ''}${name}${hinweis ? `<div class="hinweis">${hinweis}</div>` : ''}</td><td class="zahl"${betrag < 0 ? ' style="color:var(--rot)"' : ''}>${betrag < 0 ? '− ' + euro(-betrag) : euro(betrag)}</td></tr>`;
  const artikel = Object.values(r.proArtikel).sort((a, b) => b.gewinn - a.gewinn);
  const qVerk = Object.values(r.proArtikel).flatMap(p => p.verkaeufe), qual = { echt: 0, geschaetzt: 0, fehlt: 0 };
  qVerk.forEach(v => qual[gewinnPosten(v, k).sicher]++);
  const verpEcht = qVerk.length && qVerk.every(v => k.verp[v.sku] !== undefined && k.verp[v.sku] !== '');
  $inhalt.innerHTML = `${zurueckKnopf()}
    <h2 style="margin-top:12px">Gewinn</h2>
    <div class="segment">${[[1, 'Heute'], [7, '7 Tage'], [30, '30 Tage'], ['jahr', String(heute().getFullYear())]].map(([t, n]) => `<button data-tage="${t}" class="${gewinnTage === t ? 'aktiv' : ''}">${n}</button>`).join('')}</div>
    ${gewinnTage === 'jahr' && live() && !jahrDaten ? '<div class="karte"><span class="hinweis">Lade alle Verkäufe seit 1. Januar von eBay …</span></div>' : ''}
    <div class="kacheln">
      <button class="kachel" data-ziel="g-zusammen"><div class="lbl">Gewinn nach allen Abzügen</div><div class="wert" style="color:${r.gewinn >= 0 ? 'var(--gruen)' : 'var(--rot)'}">${euro(r.gewinn)}</div><div class="lbl">${marge} % vom Umsatz</div></button>
      <button class="kachel" data-ziel="g-artikel"><div class="lbl">Ø Gewinn pro Verkauf</div><div class="wert">${euro(r.anzahl ? r.gewinn / r.anzahl : 0)}</div><div class="lbl">${r.anzahl} Verkäufe</div></button>
    </div>
    ${r.ekFehlt.length ? `<div class="karte" style="background:rgba(255,149,0,.1)"><b>⚠️ Einkaufspreis fehlt</b> bei: ${r.ekFehlt.map(esc).join(', ')}.<br><span class="hinweis">Gewinn dadurch zu hoch – EK im Bestand eintragen.</span></div>` : ''}
    ${live() && S.daten.etikettFehler === 'zugriff' ? '<div class="karte"><b>🏷️ Echte Etikett-Preise</b><p class="hinweis">Einmal eBay neu verbinden, dann sieht die App die Etikett-Preise.</p><button class="btn" id="g-neu-verbinden">eBay neu verbinden</button></div>' : ''}
    <div class="karte" id="g-zusammen"><h3>So setzt sich der Gewinn zusammen</h3><table>
      ${zeile('Verkaufspreise', r.umsatz, '', false, 'echt')}
      ${zeile('Versand, vom Käufer bezahlt', r.versandEin, '', false, 'echt')}
      ${zeile('eBay-Gebühren für Verkäufe', -r.gebuehren, r.geschaetzt ? `teils geschätzt (${k.gebuehrProzent} % + ${euro(k.gebuehrFix)})` : 'laut eBay', false, r.geschaetzt ? 'geschaetzt' : 'echt')}
      ${Object.entries(r.sonstigeArten).filter(([, b]) => Math.abs(b) >= 0.005).map(([a, b]) => zeile(gebuehrName(a), -b, 'laut eBay', false, 'echt')).join('')}
      ${zeile('Versandetiketten', -r.versand, r.etikettEcht === r.pakete ? `${r.pakete} Pakete, Preise laut eBay` : r.etikettEcht ? `${r.etikettEcht} von ${r.pakete} laut eBay, Rest je ${euro(k.versandProPaket)}` : `${r.pakete} Pakete × ${euro(k.versandProPaket)} (geschätzt)`, false, r.etikettEcht === r.pakete ? 'echt' : 'geschaetzt')}
      ${zeile('Verpackung & Sonstiges', -r.verpackung, verpEcht ? 'deine Angaben je Artikel' : 'teils Standardwert', false, verpEcht ? 'echt' : 'geschaetzt')}
      ${zeile('Einkauf der Ware', -r.einkauf, r.ekFehlt.length ? `bei ${r.ekFehlt.length} Artikel${r.ekFehlt.length === 1 ? '' : 'n'} fehlt der EK (mit 0 € gerechnet)` : 'deine Angaben', false, r.ekFehlt.length ? 'fehlt' : 'echt')}
      ${k.fixMonat ? zeile('Fixkosten (anteilig)', -r.fix, `${euro(k.fixMonat)} pro Monat`, false, 'echt') : ''}
      ${k.ust ? zeile('Umsatzsteuer (19 %)', -r.ust, '', false, 'echt') : ''}
      ${zeile(qual.geschaetzt || qual.fehlt ? 'Geschätzter Gewinn' : 'Gewinn', r.gewinn, '', true)}
    </table>
    ${herkunftLegende()}
    ${qVerk.length ? `<div class="daten-qualitaet"><b>Wie genau ist die Zahl?</b> Von ${qVerk.length} Verkäufen: <span>✅ ${qual.echt} mit tatsächlichen Kosten</span> · <span>🟡 ${qual.geschaetzt} mit Schätzungen</span>${qual.fehlt ? ` · <span class="rot-text">❗ ${qual.fehlt} mit fehlendem EK</span>` : ''}</div>` : ''}
    <p class="hinweis" style="margin-bottom:0">Ohne Einkommensteuer</p></div>
    <div class="karte" id="g-artikel"><h3>Gewinn pro Artikel</h3>
      ${artikel.length ? `<table>
      ${artikel.map(p => `<tr data-artikel-gewinn="${esc(p.sku)}" style="cursor:pointer"><td>${titelZelle(p.titel, bildVon({ sku: p.sku, titel: p.titel }), `${p.menge} Stück · ${euro(p.gewinn / p.menge)} pro Stück${p.ekFehlt ? ' · <span class="gelb-text">EK fehlt</span>' : ''}`)}</td>
        <td class="zahl"><b style="color:${p.gewinn >= 0 ? 'var(--gruen)' : 'var(--rot)'}">${euro(p.gewinn)}</b> <span class="hinweis">›</span></td></tr>`).join('')}</table>`
      : '<div class="leer">Keine Verkäufe in diesem Zeitraum</div>'}
    </div>`;
  zurueckVerbinden(); kachelZieleVerbinden();
  const gn = document.getElementById('g-neu-verbinden'); if (gn) gn.onclick = aufrufeOeffnen;
  $inhalt.querySelectorAll('[data-tage]').forEach(b => b.onclick = () => { gewinnTage = b.dataset.tage === 'jahr' ? 'jahr' : Number(b.dataset.tage); gewinnDetail(); });
  $inhalt.querySelectorAll('[data-artikel-gewinn]').forEach(z => z.onclick = () => artikelGewinnDetail(z.dataset.artikelGewinn));
}

