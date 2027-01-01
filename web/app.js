// Shop-Cockpit – eBay-Verkäufe, Bestand und Nachrichten im Blick.
// Demo-Modus: Testdaten im Browser. Live-Modus: Daten kommen vom eigenen Cloudflare-Worker (worker/worker.js).
'use strict';

const SPEICHER = 'shopcockpit-v1';
const heute = () => new Date();
const tageZurueck = (n, h = 10) => { const d = heute(); d.setDate(d.getDate() - n); d.setHours(h, 0, 0, 0); return d.toISOString(); };
const euro = n => (Number(n) || 0).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
const datum = iso => new Date(iso).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
const zeit = iso => new Date(iso).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const id = () => Math.random().toString(36).slice(2, 10);

// ---------- Testdaten ----------
function demoDaten() {
  const artikel = [
    { id: 'a1', sku: 'TS-001', titel: 'Bluetooth-Kopfhörer Pro', bestand: 14, mindest: 5, preis: 39.90, ek: 16.50 },
    { id: 'a2', sku: 'TS-002', titel: 'USB-C Ladekabel 2 m (3er-Pack)', bestand: 3, mindest: 10, preis: 12.99, ek: 3.20 },
    { id: 'a3', sku: 'TS-003', titel: 'Handyhülle Leder schwarz', bestand: 22, mindest: 6, preis: 17.50, ek: 4.80 },
    { id: 'a4', sku: 'TS-004', titel: 'Powerbank 20.000 mAh', bestand: 2, mindest: 4, preis: 29.95, ek: 12.90 },
    { id: 'a5', sku: 'TS-005', titel: 'Displayschutzfolie (2 Stück)', bestand: 48, mindest: 15, preis: 7.99, ek: 1.10 },
  ];
  const namen = ['max_m84', 'sabine.k', 'tom-handel', 'lisa2020', 'kunde_4711', 'j.weber', 'anna_shop'];
  const verkaeufe = [];
  for (let t = 0; t < 30; t++) {
    const anzahl = Math.floor(Math.random() * 3) + (t < 7 ? 1 : 0);
    for (let i = 0; i < anzahl; i++) {
      const a = artikel[Math.floor(Math.random() * artikel.length)];
      verkaeufe.push({ id: 'v' + id(), datum: tageZurueck(t, 8 + i * 3), sku: a.sku, titel: a.titel, menge: 1, preis: a.preis, versandEin: a.preis < 15 ? 1.95 : 0,
        kaeufer: namen[Math.floor(Math.random() * namen.length)], status: t > 2 ? 'versendet' : 'bezahlt', versandBis: tageZurueck(t - 1, 23),
        ...(t > 2 ? { versendetAm: tageZurueck(t - 1, 15), sendungsnr: '00340434' + String(100000000000 + Math.floor(Math.random() * 9e11)).slice(0, 12), versender: i % 3 === 2 ? 'Hermes' : 'DHL', ...(t > 5 ? { zugestellt: tageZurueck(t - 3, 11) } : { lieferungBis: tageZurueck(t - 4, 18) }) } : {}) });
    }
  }
  const nachrichten = [
    { id: 'n1', datum: tageZurueck(0, 9), kaeufer: 'sabine.k', betreff: 'Frage zu Powerbank 20.000 mAh', sku: 'TS-004', status: 'neu',
      verlauf: [{ von: 'kunde', text: 'Hallo, kann man mit der Powerbank auch ein Laptop laden? Und wie schnell ist der Versand?', datum: tageZurueck(0, 9) }] },
    { id: 'n2', datum: tageZurueck(0, 7), kaeufer: 'tom-handel', betreff: 'Wo bleibt meine Bestellung?', sku: 'TS-001', status: 'neu',
      verlauf: [{ von: 'kunde', text: 'Guten Tag, ich habe vor 3 Tagen bestellt und noch keine Sendungsnummer bekommen. Können Sie nachsehen?', datum: tageZurueck(0, 7) }] },
    { id: 'n3', datum: tageZurueck(2, 15), kaeufer: 'lisa2020', betreff: 'Preisvorschlag Handyhülle', sku: 'TS-003', status: 'beantwortet',
      verlauf: [{ von: 'kunde', text: 'Würden Sie 2 Stück für 30 € abgeben?', datum: tageZurueck(2, 15) },
                { von: 'ich', text: 'Hallo, gerne mache ich Ihnen 2 Stück für 32 € inkl. Versand. Viele Grüße', datum: tageZurueck(2, 17) }] },
  ];
  return { artikel, verkaeufe, nachrichten };
}


const STANDARD_PLZ = '42857';
let S = laden();
function laden() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(SPEICHER)); } catch (e) {}
  if (!s || !s.daten) s = { einst: { modus: 'demo', workerUrl: '', appSchluessel: '', ton: 'freundlich', signatur: 'Viele Grüße', benachrichtigen: true, mindestStandard: 3 },
           daten: demoDaten(), mindestLive: {}, gemeldet: {} };
  if (!s.gesehen) s.gesehen = s.daten.verkaeufe.map(v => v.id); // alte Bestellungen nicht als neu melden
  if (!s.neu) s.neu = [];
  if (!s.entwuerfeLeer) { (s.daten.nachrichten || []).forEach(n => { n.entwurf = ''; }); s.entwuerfeLeer = true; } // einmalig: alte (KI-)Texte aus den Antwortfeldern entfernen
  if (!s.einst.plz) s.einst.plz = STANDARD_PLZ; // Artikelstandort für alle Angebote (änderbar in den Einstellungen)
  return s;
}
function speichern() { localStorage.setItem(SPEICHER, JSON.stringify(S)); if (typeof bilderMerken === "function") bilderMerken(); sicherungPlanen(); }

// ---------- Was kostet die KI? Schätzwerte in Cent; sobald echte Werte da sind, zählt deren Durchschnitt ----------
const KI_ARTEN = { antwort: ['✨ KI-Vorschlag', 1], hintergrund: ['✉️ Antworten im Hintergrund', 1], verbessern: ['🪄 Verbessern', 1], angebot: ['🚀 Angebot schreiben', 8], merkmale: ['✨ Merkmale ausfüllen', 2], anpassen: ['🔄 Text anpassen', 5], titel: ['✨ Neuer Titel', 1], loeschung: ['🛡 Löschung prüfen', 2], sprache: ['🎤 Sprechen', 0.1] };
const KI_FREI = '<small class="ki-ct">kostenlos</small>';
function kiCent(art) { const x = S.kiKosten?.schnitt?.[art]; return x?.n >= 3 ? x.ct / x.n : KI_ARTEN[art][1]; }
function kiPreis(...arten) { const c = arten.reduce((s, a) => s + kiCent(a), 0); return `<small class="ki-ct">${c < 0.95 ? 'unter 1 ct' : 'ca. ' + Math.round(c) + ' ct'}</small>`; }
function kiKostenKarte() {
  const monat = new Date().toLocaleDateString('sv-SE').slice(0, 7), l = Object.entries(S.kiKosten?.monat === monat ? S.kiKosten.arten : {}).filter(([k, x]) => KI_ARTEN[k] && k !== 'sprache' && x.n).sort((a, b) => b[1].ct - a[1].ct);
  const claude = l.reduce((s, [, x]) => s + x.ct, 0) / 100, google = (guthaben().liste || []).filter(e => e.art !== 'aufladen' && new Date(e.zeit).toLocaleDateString('sv-SE').slice(0, 7) === monat).reduce((s, e) => s + e.kosten, 0);
  const zeile = (n, k, frei) => `<div class="kk-zeile"><span>${n}</span>${frei ? '<b class="ki-frei">kostenlos</b>' : `<b>${k}</b>`}</div>`;
  return `<div class="karte" id="e-kikosten"><h3>🤖 Was kostet die KI?</h3>
    <p class="hinweis" style="margin:0">${new Date().toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}, ungefähr</p>
    <div class="kk-summe">${euro(claude + google)}</div>
    <h4 class="vari-h">Claude (Texte) <span>${euro(claude)}</span></h4>
    ${l.map(([k, x]) => zeile(`${KI_ARTEN[k][0]} <small class="hinweis">× ${x.n}</small>`, euro(x.ct / 100))).join('') || '<p class="hinweis" style="margin:6px 0 0">Noch nichts verbraucht.</p>'}
    <h4 class="vari-h" style="margin-top:14px">Google (Bilder und Sprechen) <span>${euro(google)}</span></h4>
    <p class="hinweis" style="margin:4px 0 0">Google zählt nur, was du auf diesem Gerät machst.</p>
    <h4 class="vari-h" style="margin-top:14px">Cloudflare</h4>
    ${zeile('🪄 Nachricht verbessern', 0, 1)}${zeile('🎙 Siri-Fragen', 0, 1)}${zeile('🇩🇪 Bewertungen übersetzen', 0, 1)}
    <label class="kk-schalter"><input type="checkbox" id="e-kihinter" ${S.einst.kiHintergrund === false ? '' : 'checked'}><span><b>Antworten im Hintergrund vorbereiten</b><small class="hinweis">Kostet auch, wenn du den Vorschlag nicht nutzt. Aus: Die KI schreibt erst, wenn du auf KI-Vorschlag tippst.</small></span></label></div>`;
}

// ---------- Google-Guthaben (geschätzt): Betrag selbst eintragen, App zieht die Kosten jedes KI-Bilds/Diktats ab ----------
const GUTHABEN_WARNUNG = 2;
function guthaben() { if (!S.einst.google) S.einst.google = { betrag: null, seit: null, verbraucht: 0, bilder: 0, sprache: 0, leer: false }; return S.einst.google; }
// Was wurde gemacht? (für die Verbrauchsliste)
const SZENE_NAME = { freisteller: 'Freisteller', benutzung: 'In Benutzung', wohnraum: 'Im Wohnraum', perspektive: 'Andere Perspektive', detail: 'Nahaufnahme', studio: 'Studio-Look', eigen: 'Eigene Idee' };
function googleInfo(pfad, b) {
  b = b || {};
  if (pfad === '/api/sprache') return { was: '🎤 Diktat – ' + (b.zweck || 'Text'), wofuer: '' };
  if (pfad === '/api/ki-szene') return { was: b.aendern ? (b.art === 'werbung' ? '✨ Werbebild verbessert' : '🤖 Bild verbessert') : '🤖 KI-Bild – ' + (SZENE_NAME[b.szene] || (b.eigen ? 'Eigene Idee' : 'Szene')), wofuer: String(b.titel || '').slice(0, 60) };
  return { was: 'Google', wofuer: '' };
}
function googleVerbrauch(betrag, art, info) {
  const g = guthaben(), vorher = guthabenRest(); g.verbraucht = Math.round((g.verbraucht + betrag) * 10000) / 10000;
  if (art === 'bild') g.bilder++; else if (art === 'sprache') g.sprache++;
  if (!g.liste) g.liste = [];
  g.liste.unshift({ zeit: new Date().toISOString(), art, kosten: betrag, was: info?.was || art, wofuer: info?.wofuer || '' });
  if (g.liste.length > 300) g.liste.length = 300;
  g.leer = false; speichern();
  const r = guthabenRest();
  if (vorher != null && vorher >= GUTHABEN_WARNUNG && r < GUTHABEN_WARNUNG) setTimeout(() => toast(`⚠️ Google-Guthaben fast leer: noch ca. ${euro(r)} – bitte bald aufladen`), 1500);
}
function guthabenRest() { const g = guthaben(); return g.betrag == null ? null : (g.leer ? 0 : Math.max(0, g.betrag - g.verbraucht)); }
function guthabenSetzen(betrag) {
  const g = guthaben(); Object.assign(g, { betrag, seit: new Date().toISOString(), verbraucht: 0, bilder: 0, sprache: 0, leer: false });
  if (!g.liste) g.liste = []; g.liste.unshift({ zeit: g.seit, art: 'aufladen', kosten: 0, was: '💳 Guthaben eingetragen: ' + euro(betrag), wofuer: '' });
  speichern();
}
// Verbrauchsliste: Summen je Art seit dem letzten Eintragen + die letzten Einträge
function verbrauchListe() {
  const g = guthaben(), l = g.liste || [];
  if (!l.length) return '<p class="hinweis" style="margin:8px 0 0">Noch nichts verbraucht.</p>';
  const seit = g.seit || '', neu = l.filter(e => e.art !== 'aufladen' && e.zeit >= seit), summe = {};
  neu.forEach(e => { const x = summe[e.was] || (summe[e.was] = { n: 0, k: 0 }); x.n++; x.k += e.kosten; });
  const ct = k => k < 0.01 ? '< 1 ct' : euro(k);
  return `<details style="margin-top:10px"><summary><b>Verbrauch ansehen</b></summary>
    ${neu.length ? `<h4 class="vari-h" style="margin-top:10px">Seit dem Eintragen</h4><table>${Object.entries(summe).sort((a, b) => b[1].k - a[1].k).map(([w, x]) => `<tr><td>${esc(w)} <span class="hinweis">× ${x.n}</span></td><td class="zahl">${ct(x.k)}</td></tr>`).join('')}
      <tr><td><b>Zusammen</b></td><td class="zahl"><b>${ct(neu.reduce((s, e) => s + e.kosten, 0))}</b></td></tr></table>` : ''}
    <h4 class="vari-h" style="margin-top:12px">Einzeln (neueste zuerst)</h4>
    <table>${l.slice(0, 100).map(e => `<tr><td>${esc(e.was)}${e.wofuer ? `<div class="hinweis">${esc(e.wofuer)}</div>` : ''}<div class="hinweis">${new Date(e.zeit).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })}</div></td><td class="zahl">${e.art === 'aufladen' ? '' : ct(e.kosten)}</td></tr>`).join('')}</table>
    <p class="hinweis">Ungefähre Werte. Claude (Texte, Antworten) läuft über ein anderes Konto und ist hier nicht enthalten.</p></details>`;
}

let syncLauf = null;
async function synchronisieren(still) {
  if (!live()) { pruefeBestand(); zeichnen(); toast('Demo-Daten geladen'); return; }
  // Nie zwei Abrufe gleichzeitig: still → mitbenutzen, von Hand → danach nochmal frisch laden
  while (syncLauf) { await syncLauf; if (still === true) return; }
  syncVersucht = Date.now();
  syncLauf = datenLaden(still);
  try { await syncLauf; } finally { syncLauf = null; }
}
async function datenLaden(still) {
  try {
    if (still !== true) toast('Lade Daten von eBay …');
    const d = await api('/api/daten');
    if (still === true && nutzerBeschaeftigt()) return; // inzwischen wird geschrieben → nicht stören, der Takt holt es gleich nach
    const vorher = datenStand();
    // Angefangene Antworten behalten (die stehen nur in der App, nicht bei eBay)
    const texte = new Map(S.daten.nachrichten.filter(n => n.entwurf || n.kiEntwurfGenutzt).map(n => [n.id, n]));
    d.nachrichten.forEach(n => { const a = texte.get(n.id); if (!a) return; if (a.entwurf) n.entwurf = a.entwurf; if (a.kiEntwurfGenutzt) n.kiEntwurfGenutzt = true; });
    geraeteAbgleich(d); rabattAbgleich(d); waechterAbgleich(d);
    d.artikel.forEach(a => { a.mindest = S.mindestLive[a.sku] ?? S.einst.mindestStandard; });
    // Gelesen-Status mit dem Server abgleichen (gilt für alle Geräte)
    const server = d.gelesen || [], lokal = S.gelesen || [];
    S.gelesen = [...new Set([...lokal, ...server])].slice(-1000);
    if (d.ungelesenM) S.ungelesenM = d.ungelesenM;
    if (d.geloescht) S.geloescht = d.geloescht;
    S.gelesen = S.gelesen.filter(id => !(S.ungelesenM || []).includes(id));
    delete d.ungelesenM; delete d.geloescht;
    const fehlt = lokal.filter(id => !server.includes(id));
    if (fehlt.length) nachreichen('/api/gelesen', { ids: fehlt.slice(-500) });
    delete d.gelesen;
    S.daten = d; speichern(); pruefeBestand(); pruefeBestellungen();
    if (still !== true) { zeichnen(); toast('Daten aktualisiert'); }
    // Im Hintergrund nur neu zeichnen, wenn sich etwas geändert hat – und nie mitten in einem Formular
    else if (['anbieten', 'einstellungen', 'urlaub'].includes(tab) || bearbeitenOffen()) zaehlerSetzen();
    else if (datenStand() !== vorher) zeichnen();
    else zaehlerSetzen(); // Zahl am App-Symbol geraderücken
    if (!jahrDaten || Date.now() - jahrDaten.zeit > 36e5) jahrLaden();
    syncS().versuche = 0; clearTimeout(syncWiederTimer); syncOk('daten');
    sicherungPruefen(); nachholen(); zustandLaden(); geldLaden(still !== true);
    rgLaden(still !== true).then(() => { if (!nutzerBeschaeftigt() && tab === 'nachrichten' && !offeneNachricht && nachrReiter !== 'chats') nachrichten(); });
  } catch (e) {
    syncFehler('daten', e); syncWiederPlanen();
    if (still !== true) toast('Verbindung fehlgeschlagen: ' + fehlerText(e));
  }
}

// ---------- Bestand prüfen + Benachrichtigung ----------
function niedrig() { return S.daten.artikel.filter(a => a.bestand <= a.mindest); }
// Warnleiste „Wenig Bestand“ wird nicht mehr gezeigt – steht im Reiter Bestand (Kachel „Wenig Bestand“)
function leisteZeigen() {
  document.getElementById('warnleiste').classList.add('hidden');
}
function pruefeBestand() {
  const liste = niedrig();
  const leiste = document.getElementById('warnleiste');
  if (liste.length) {
    leiste.textContent = `⚠️ ${liste.length} Artikel mit wenig Bestand ›`;
  }
  leisteZeigen();
  speichern();
}

// ---------- Neue Bestellungen melden ----------
function pruefeBestellungen() {
  // Nach einem Moduswechsel: vorhandene Bestellungen still übernehmen, nur danach neue melden.
  if (!S.gesehen) { S.gesehen = S.daten.verkaeufe.map(v => v.id); speichern(); return; }
  const gesehen = new Set(S.gesehen);
  const neu = S.daten.verkaeufe.filter(v => !gesehen.has(v.id));
  if (!neu.length) return;
  neu.forEach(v => {
    S.gesehen.push(v.id);
    if (v.status !== 'bezahlt') return;
    S.neu.push(v.id);
    const text = `${v.titel}${v.menge > 1 ? ' ×' + v.menge : ''} an ${v.kaeufer} (${euro(v.preis * v.menge)})`;
    toast('🛒 Verkauft! ' + text);
  });
  if (S.gesehen.length > 2000) S.gesehen = S.gesehen.slice(-1000);
  speichern();
}

// Öffnet die eBay-Bestellseite, dort gibt es „Versandetikett erstellen“.
// Balkendiagramm mit Euro-Beträgen an der Y-Achse (oben runder Höchstwert, Mitte, 0)
// Mit t.g (Gewinn) je Tag zwei Balken: Umsatz (blau) und Gewinn (grün, Verlust rot)
// Diagramm Startseite: Tageswerte der letzten n Tage (ältester zuerst)
let diagrammStand = null;
function diagrammTage(n, tw = tageswerte()) {
  const l = [];
  for (let t = n - 1; t >= 0; t--) {
    const d = heute(); d.setDate(d.getDate() - t); d.setHours(12, 0, 0, 0);
    const x = tw.get(d.toDateString()) || { u: 0, g: 0, n: 0 };
    l.push({ d, u: x.u, g: x.g, n: x.n });
  }
  return l;
}
// Summen unter dem Diagramm für die Tage von Index a bis b (inkl.), mit Vergleich zum gleich langen Zeitraum davor
function diagrammLegende(a, b) {
  const st = diagrammStand, l = st.tage.slice(Math.max(0, a), b + 1), n = st.sicht;
  if (!l.length) return '';
  const summeU = l.reduce((s, t) => s + t.u, 0), summeG = l.reduce((s, t) => s + t.g, 0);
  // Vergleich nur, wenn die Daten so weit zurückreichen (Demo/ohne Jahresdaten: 30 Tage)
  const vorherL = a - n >= 0 ? st.tage.slice(a - n, a) : null;
  const grenze = live() && jahrDaten ? new Date(heute().getFullYear(), 0, 1) : (() => { const d = heute(); d.setDate(d.getDate() - 29); d.setHours(0, 0, 0, 0); return d; })();
  const vorher = vorherL && vorherL[0].d >= grenze ? vorherL.reduce((s, t) => s + t.u, 0) : null;
  const trend = vorher ? Math.round((summeU - vorher) / vorher * 100) : null;
  const dm = d => d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
  const zeitraum = b === st.tage.length - 1 ? `letzte ${n} Tage` : `${dm(l[0].d)} – ${dm(l[l.length - 1].d)}`;
  return `<span><i class="blau"></i>Umsatz <b>${euro(summeU)}</b>${trend !== null ? ` <span class="trend ${trend >= 0 ? 'hoch' : 'runter'}" title="im Vergleich zu den ${n} Tagen davor">${trend >= 0 ? '▲' : '▼'} ${Math.abs(trend)} %</span>` : ''}</span>
    <span><i class="gruen"></i>Gewinn <b style="color:${summeG < 0 ? 'var(--rot)' : 'inherit'}">${euro(summeG)}</b></span>
    <span class="hinweis">${b === st.tage.length - 1 ? '' : '<b>' + zeitraum + '</b> · '}Ø ${euro(summeU / n)} pro Tag${b === st.tage.length - 1 ? ' · ' + zeitraum : ''}${vorher !== null ? ` · die ${n} Tage davor: ${euro(vorher)}` : ''}</span>`;
}
function balkenMitAchse(werte, tipp, sicht = werte.length) {
  const mitGewinn = werte.some(t => typeof t.g === 'number');
  const roh = Math.max(1, ...werte.map(t => Math.max(t.u, mitGewinn ? Math.abs(t.g || 0) : 0)));
  const stufe = 10 ** Math.floor(Math.log10(roh));
  const max = [1, 2, 2.5, 5, 10].map(f => f * stufe).find(x => x >= roh);
  const zahl = x => Math.round(x).toLocaleString('de-DE') + ' €';
  if (mitGewinn) {
    // Feste Balkenbreite: bei vielen Tagen wird seitwärts gewischt (startet bei heute), die Euro-Achse bleibt stehen
    const heuteS = heute().toDateString(), n = werte.length;
    // Sichtbar sind „sicht“ Tage (bei 30/90 mind. 22 px je Tag); ältere Tage liegen links, seitenweise wischbar
    const wischbar = n > sicht || sicht > 14, seitenweise = sicht <= 14 && n > sicht;
    const breite = n > sicht ? (sicht > 14 ? `width:max(${n / sicht * 100}%, ${n * 22}px)` : `width:${n / sicht * 100}%`) : sicht > 14 ? `width:${n * 22}px` : '';
    // Datum unter den Balken, von heute aus zurückgezählt: bei 7 Tagen jeder Tag, bei 14 jeder 2., sonst jede Woche
    const schritt = sicht <= 7 ? 1 : sicht <= 14 ? 2 : 7;
    const marke = (t, i) => t.d.toDateString() === heuteS ? 'heute' : (n - 1 - i) % schritt === 0 && i < n - schritt && !(seitenweise && schritt > 1 && (i + 1) % sicht === 0) ? t.d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }) : '';
    return `<div class="diagramm scroll-diagramm">
    <div class="y-achse"><span>${zahl(max)}</span><span>${zahl(max / 2)}</span><span>0 €</span></div>
    <div class="balken-scroll${wischbar ? ' wischbar' : ''}${seitenweise ? ' seitenweise' : ''}"><div class="balken-innen" style="${breite}">
      <div class="balken doppelt">${werte.map((t, i) => `<div class="gruppe${t.d.toDateString() === heuteS ? ' heute' : ''}${seitenweise && i % sicht === 0 ? ' seite' : ''}" data-tag="${t.d.toISOString()}"><div style="height:${(t.u / max) * 100}%" data-t="${esc(tipp(t))}"></div><div class="${t.g < 0 ? 'verlust' : 'gewinn'}" style="height:${(Math.abs(t.g) / max) * 100}%" data-t="${esc(datum(t.d.toISOString()) + ': ' + (t.g < 0 ? 'Verlust ' : 'Gewinn ') + euro(t.g))}"></div></div>`).join('')}</div>
      <div class="tag-marken">${werte.map((t, i) => `<span>${marke(t, i)}</span>`).join('')}</div>
    </div></div></div>`;
  }
  return `<div class="diagramm">
    <div class="y-achse"><span>${zahl(max)}</span><span>${zahl(max / 2)}</span><span>0 €</span></div>
    <div class="balken">${werte.map(t => `<div style="height:${(t.u / max) * 100}%" data-t="${esc(tipp(t))}" data-tag="${t.d.toISOString()}"></div>`).join('')}</div></div>`;
}
// Antippen eines Balkens: Verkäufe dieses Tages anzeigen
function tagDetails(iso) {
  const d = new Date(iso);
  const l = alleVerkaeufe().filter(v => new Date(v.datum).toDateString() === d.toDateString()).sort((a, b) => new Date(a.datum) - new Date(b.datum));
  const summe = l.reduce((s, v) => s + v.preis * v.menge, 0), k = kosten();
  const werbSumme = l.reduce((s, v) => s + werbungVon(v), 0), gebSumme = l.reduce((s, v) => s + gebuehrVon(v, k), 0), geschaetzt = l.some(v => !gebuehrEcht(v));
  const tag = d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
  dialog(`<h3>${esc(tag)}</h3>
    <p class="hinweis" style="margin-top:0">${l.length} Verkäufe · ${l.reduce((s, v) => s + v.menge, 0)} Stück · <b>${euro(summe)}</b> · <span style="white-space:nowrap">eBay-Gebühren ${geschaetzt ? 'ca. ' : ''}<b>− ${euro(gebSumme)}</b></span>${werbSumme ? ` · <span style="white-space:nowrap">Anzeigen <b>− ${euro(werbSumme)}</b></span>` : ''} · Gewinn ca. <b style="color:${gewinnVomTag(d) < 0 ? 'var(--rot)' : 'var(--gruen)'}">${euro(gewinnVomTag(d))}</b></p>
    ${l.length ? `<table>${l.map(v => `<tr class="verkauf-zeile" data-verkauf="${esc(v.id)}"><td>${titelZelle(v.titel, bildVon(v), `${new Date(v.datum).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr${v.kaeufer ? ' · ' + esc(v.kaeufer) : ''} · ${v.zugestellt ? 'zugestellt' : v.status === 'versendet' ? 'unterwegs' : 'offen'}`)}</td>
      <td class="zahl" style="white-space:nowrap">${v.menge > 1 ? v.menge + '× ' : ''}<b>${euro(v.preis * v.menge)}</b>
        <div class="hinweis">Gebühr ${gebuehrEcht(v) ? '' : 'ca. '}− ${euro(gebuehrVon(v, k))}</div>
        ${werbungVon(v) ? `<div class="hinweis">Anzeige − ${euro(werbungVon(v))}</div>` : ''}
        <div class="hinweis">${(gp => `${HERKUNFT[gp.sicher][0]} Gewinn ${gp.sicher === 'echt' ? '' : 'ca. '}<b style="color:${gp.gewinn < 0 ? 'var(--rot)' : 'var(--gruen)'}">${euro(gp.gewinn)}</b>`)(gewinnPosten(v, k))}</div></td></tr>`).join('')}</table>` : '<div class="leer">An diesem Tag nichts verkauft</div>'}
    <div class="zeile rechts" style="margin-top:14px"><button class="btn" value="nein">Schließen</button></div>`);
}
document.addEventListener('click', ev => { const b = ev.target.closest('.balken [data-tag]'); if (b) tagDetails(b.dataset.tag); });
// Verkauf antippen (nicht auf Knöpfe/Links) → alle Details zu dieser Bestellung
document.addEventListener('click', ev => {
  if (ev.target.closest('button, a, input, select, textarea')) return;
  const z = ev.target.closest('[data-verkauf]'); if (z) verkaufDetails(z.dataset.verkauf);
});
function verkaufDetails(vid) {
  const quelle = alleVerkaeufe();
  const v = quelle.find(x => x.id === vid); if (!v) return;
  const alle = quelle.filter(x => v.bestellnr ? x.bestellnr === v.bestellnr : x.id === v.id);
  const k = kosten(), zeile = (n, w, extra = '') => `<tr><td>${n}</td><td class="zahl"${extra}>${w}</td></tr>`;
  const datumZeit = iso => new Date(iso).toLocaleString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const chat = S.daten.nachrichten.find(n => (n.kaeufer || '').toLowerCase() === (v.kaeufer || '').toLowerCase() && !n.angebot);
  const posten = alle.map(x => {
    const gp = gewinnPosten(x, k), g = gp.gewinn;
    return `<div class="karte" style="margin:10px 0;padding:12px">${titelZelle(x.titel, bildVon(x), [x.variante ? esc(x.variante) : '', x.sku && x.sku !== x.artikelNr ? 'Art.-Nr. ' + esc(x.sku) : ''].filter(Boolean).join(' · '))}
      <table class="gewinn-posten" style="margin-top:8px">${gp.posten.map(p => `<tr class="${p.art}"><td><span class="herkunft" title="${HERKUNFT[p.art][1]}">${HERKUNFT[p.art][0]}</span> ${esc(p.name)}${p.hinweis ? `<div class="hinweis">${esc(p.hinweis)}</div>` : ''}${p.ekFehlt ? `<div class="ek-schnell"><input type="number" min="0" step="0.01" inputmode="decimal" placeholder="EK pro Stück" data-ek-schnell="${esc(x.sku)}"><span>€</span></div>` : ''}</td><td class="zahl">${p.art === 'fehlt' ? '?' : p.betrag < 0 ? '− ' + euro(-p.betrag) : euro(p.betrag)}</td></tr>`).join('')}
        <tr class="summe"><td><b>${gp.sicher === 'echt' ? 'Gewinn' : 'Geschätzter Gewinn'}</b></td><td class="zahl"><b style="color:${g < 0 ? 'var(--rot)' : 'var(--gruen)'}">${euro(g)}</b></td></tr></table></div>`;
  }).join('') + herkunftLegende();
  dialog(`<h3>Verkauf an ${esc(v.kaeufer || 'Käufer')}</h3>
    <p class="hinweis" style="margin-top:0">${datumZeit(v.datum)}${v.bestellnr ? ' · Bestellung ' + esc(v.bestellnr) : ''}</p>
    ${paketWeg(v)}${marken(v)}
    ${v.sendungsnr ? `<div class="sendung-box"><span><small class="hinweis">${esc(sendungLink(v).name)} · Sendungsnummer</small><b id="vd-nr">${esc(v.sendungsnr)}</b></span>
      <span class="zeile" style="gap:6px;flex-wrap:nowrap"><button type="button" class="btn ghost klein" id="vd-nr-kopie" aria-label="Nummer kopieren">📋</button>${sendungKnopf(v, false)}</span></div>`
      : v.status === 'versendet' && live() ? '<p class="hinweis" style="margin:0 0 6px">Keine Sendungsnummer bei eBay hinterlegt.</p>' : ''}
    <div class="vd-liste">${posten}
      ${alle.length > 1 ? `<p style="margin:4px 0"><b>Bestellung gesamt: ${euro(alle.reduce((s, x) => s + x.preis * x.menge + Number(x.versandEin || 0), 0))}</b></p>` : ''}
      ${v.adresse ? `<h4 class="vari-h">📍 Lieferadresse</h4><p style="white-space:pre-line;margin:4px 0 8px">${esc(v.adresse)}</p>` : ''}
      ${v.versandart ? `<p class="hinweis" style="margin:0 0 6px">Versandart: ${esc(v.versandart)}</p>` : ''}
      ${v.notiz ? `<h4 class="vari-h">💬 Notiz vom Käufer</h4><div class="blase">${esc(v.notiz)}</div>` : ''}
      ${v.bezahlt ? `<p class="hinweis">Bezahlt am ${datumZeit(v.bezahlt)}</p>` : ''}
    </div>
    <div class="zeile" style="margin-top:12px;gap:8px;flex-wrap:wrap">
      ${v.status === 'bezahlt' ? `<button type="button" class="btn klein" id="vd-etikett">🏷️ Etikett</button><button type="button" class="btn klein ghost" id="vd-versand">✓ Verschickt</button>` : ''}
      ${chat ? `<button type="button" class="btn klein ghost" id="vd-chat">💬 Chat${(() => { const n = S.daten.nachrichten.filter(x => kundeSchl(x) === kundeSchl(chat) && ungelesen(x)).length; return n ? ` <span class="tag rot">${n} neu</span>` : ''; })()}</button>` : `<button type="button" class="btn klein ghost" id="vd-schreiben">✉️ Nachricht schreiben</button>`}
      ${v.bestellnr && live() ? `<a class="btn klein ghost" href="https://www.ebay.de/sh/ord/details?orderid=${encodeURIComponent(v.bestellnr)}" target="_blank" rel="noopener">Bei eBay ↗</a>` : ''}
      <button class="btn" value="nein" style="margin-left:auto">Schließen</button></div>`);
  const zu = () => document.getElementById('dialog').close();
  const e = document.getElementById('vd-etikett'); if (e) e.onclick = () => { zu(); etikettOeffnen(v.id); };
  const vs = document.getElementById('vd-versand'); if (vs) vs.onclick = () => { zu(); setTimeout(() => versendetMarkieren(v.id), 50); };
  const c = document.getElementById('vd-chat'); if (c) c.onclick = () => { zu(); offenesDetail = null; tab = 'nachrichten'; offeneNachricht = chat.id; zeichnen(); window.scrollTo(0, 0); };
  const sw = document.getElementById('vd-schreiben'); if (sw) sw.onclick = () => { zu(); setTimeout(() => nachrichtAnKaeufer(v), 50); };
  // Fehlenden Einkaufspreis gleich hier eintragen → Gewinn wird sofort neu gerechnet
  document.querySelectorAll('[data-ek-schnell]').forEach(i => i.onchange = () => {
    const w = parseFloat(String(i.value).replace(',', '.')); if (!(w >= 0)) return;
    kosten().ek[i.dataset.ekSchnell] = w; kostenGeaendert('ek:' + i.dataset.ekSchnell);
    toast('✓ EK ' + euro(w) + ' gespeichert'); verkaufDetails(vid);
  });
  const nk = document.getElementById('vd-nr-kopie');
  if (nk) nk.onclick = async () => { try { await navigator.clipboard.writeText(v.sendungsnr); toast('✓ Sendungsnummer kopiert'); } catch { toast(v.sendungsnr); } };
}
// Käufer zu einem Verkauf anschreiben (wenn es noch keinen Chat gibt) – nur nach Bestätigung
function nachrichtAnKaeufer(v) {
  dialog(`<h3>✉️ Nachricht an ${esc(v.kaeufer)}</h3>
    <p class="hinweis" style="margin-top:0">Zum Kauf: ${esc(v.titel)} (${datum(v.datum)})</p>
    <label>Betreff</label><input name="betreff" maxlength="80" value="Ihre Bestellung: ${esc(v.titel.slice(0, 50))}">
    <label>Text</label><textarea name="text" required placeholder="z. B. Vielen Dank für Ihren Kauf! Das Paket geht morgen raus.">Hallo ${esc(v.kaeufer)},



${esc(unterschrift())}</textarea>
    <div class="zeile rechts" style="margin-top:14px"><button class="btn ghost" value="nein" formnovalidate>Abbrechen</button><button class="btn gruen" value="ja">Weiter …</button></div>`,
    f => {
      const text = String(f.text || '').trim(); if (!text) return toast('Bitte einen Text eingeben');
      setTimeout(() => bestaetigen(`Diese Nachricht an ${esc(v.kaeufer)} senden?`, text, async () => {
        try {
          if (live()) await api('/api/nachricht-neu', { artikelId: v.artikelNr || v.itemId || v.sku, kaeufer: v.kaeufer, betreff: f.betreff, text });
          // gleich im Chat zeigen
          const jetzt = new Date().toISOString();
          S.daten.nachrichten.unshift({ id: 'lokal:' + Date.now(), datum: jetzt, kaeufer: v.kaeufer, betreff: f.betreff || 'Nachricht', sku: v.sku, artikelId: v.artikelNr, status: 'beantwortet', verlauf: [{ von: 'ich', text, datum: jetzt }] });
          speichern(); toast('✓ Nachricht gesendet');
        } catch (e) { toast('Senden fehlgeschlagen: ' + e.message); }
      }), 50);
    });
}
// Preis gewählt (versandwahl.js): weiter zum Etikett-Kauf bei eBay
function etikettKaufen(vid, versand) {
  const v = S.daten.verkaeufe.find(x => x.id === vid);
  if (!v) return;
  S.neu = S.neu.filter(x => x !== vid); speichern();
  if (!live() || !v.bestellnr) { toast('Demo: Im Live-Modus öffnet sich hier die eBay-Seite zum Etikett-Kauf'); zeichnen(); etikettGeoeffnet(v, versand); return; }
  // Direkt die eBay-Seite „Versandetikett erstellen“ für diese Bestellung (die eBay-App hat dafür keinen Direktlink)
  // Erst alles merken, dann zu eBay wechseln (beim Zurückkommen liegt die nächste Sendung bereit)
  zeichnen(); etikettGeoeffnet(v, versand);
  ebayFensterAuf('https://www.ebay.de/ship/single/' + encodeURIComponent(v.bestellnr));
}
const etikettKnopf = v => `<div class="versand-knoepfe"><button class="btn klein" data-etikett="${v.id}">🏷️ Etikett</button><button class="btn klein ghost" data-versand="${v.id}">✓ Verschickt</button></div>`;
// Bestellung als verschickt markieren – wird auch bei eBay übernommen (optional mit Sendungsnummer)
function versendetMarkieren(vid) {
  const v = S.daten.verkaeufe.find(x => x.id === vid);
  if (!v) return;
  const alle = S.daten.verkaeufe.filter(x => v.bestellnr ? x.bestellnr === v.bestellnr : x.id === v.id);
  dialog(`<h3>Als verschickt markieren</h3>
    <p class="hinweis" style="margin-top:0">${alle.map(x => esc(x.titel) + (x.menge > 1 ? ' ×' + x.menge : '')).join('<br>')}<br>an <b>${esc(v.kaeufer)}</b></p>
    <label>Sendungsnummer (freiwillig)</label><input name="nr" autocomplete="off" placeholder="z. B. 00340434…">
    <label>Versand mit</label><select name="firma">${['DHL', 'Deutsche Post', 'Hermes', 'DPD', 'GLS', 'UPS', 'Sonstige'].map(f => `<option>${f}</option>`).join('')}</select>
    <p class="hinweis">Mit Etikett über eBay gekauft? Dann ist die Nummer schon bei eBay – einfach leer lassen.</p>
    <div class="zeile rechts" style="margin-top:14px"><button class="btn ghost" value="nein" formnovalidate>Abbrechen</button><button class="btn gruen" value="ja">${live() ? 'Bei eBay melden' : 'Verschickt'}</button></div>`,
  async f => {
    try {
      if (live()) {
        if (!v.bestellnr) throw new Error('Bestellnummer fehlt');
        await api('/api/versendet', { bestellnr: v.bestellnr, nr: f.nr.trim(), firma: f.firma });
      }
      alle.forEach(x => { x.status = 'versendet'; });
      S.neu = S.neu.filter(x => !alle.some(a => a.id === x)); speichern(); zeichnen();
      toast(live() ? 'Bei eBay als verschickt gemeldet ✓' : 'Als verschickt markiert');
    } catch (e) { toast('Fehlgeschlagen: ' + e.message); }
  });
}
// Kompakte Artikel-Zelle: kleines Produktbild + Titel (max. 2 Zeilen) + Zusatzzeile
function bildVon(x) {
  const a = S.daten.artikel.find(a => (x.sku && a.sku === x.sku) || (x.artikelNr && a.id === x.artikelNr) || (x.itemId && a.id === x.itemId) || (x.titel && a.titel === x.titel));
  return a?.bild || '';
}
function titelZelle(titel, bild, unter = '') {
  return `<div class="tz">${bild ? `<img class="tz-bild" src="${esc(bild)}" alt="" loading="lazy">` : '<div class="tz-bild">📦</div>'}<div class="tz-text"><div class="tz-titel">${esc(titel)}</div>${unter ? `<div class="hinweis">${unter}</div>` : ''}</div></div>`;
}
function etikettKnoepfeVerbinden() {
  $inhalt.querySelectorAll('[data-etikett]').forEach(b => b.onclick = () => etikettOeffnen(b.dataset.etikett));
  $inhalt.querySelectorAll('[data-versand]').forEach(b => b.onclick = () => versendetMarkieren(b.dataset.versand));
}

// ---------- Ansichten ----------
let tab = 'uebersicht';
let offeneNachricht = null;
const $inhalt = document.getElementById('inhalt');

// Ungelesen = noch nicht beantwortet UND noch nie geöffnet (gemerkt in S.gelesen, bleibt auch nach dem Aktualisieren)
function ungelesen(n) { return (S.ungelesenM || []).includes(n.id) || (n.status === 'neu' && !n.gelesenEbay && !(S.gelesen || []).includes(n.id)); }
// Farbe in der Nachrichtenliste: Preisvorschlag gelb, Rückgabe/Fall rot, sonst normal
function kategorie(n) {
  if (n.angebot) return 'kat-angebot';
  if (/r(ü|ue)ckgabe|r(ü|ue)cksendung|r(ü|ue)ckerstattung|fall nr|nicht erhalten|widerruf/i.test(n.betreff || '')) return 'kat-rueckgabe';
  return '';
}
function alsGelesen(ids) {
  ids = ids.filter(id => !(S.gelesen || []).includes(id) || (S.ungelesenM || []).includes(id));
  if (!ids.length) return;
  S.ungelesenM = (S.ungelesenM || []).filter(id => !ids.includes(id));
  S.gelesen = [...new Set([...(S.gelesen || []), ...ids])].slice(-1000); speichern(); zaehlerSetzen();
  // eBay-Nachrichtennummern mitschicken → dort ebenfalls als gelesen markieren
  const mids = S.daten.nachrichten.filter(n => ids.includes(n.id) && n.mid).map(n => n.mid);
  nachreichen('/api/gelesen', { ids, mids });
}
// Wischen nach rechts: Chat wieder als ungelesen markieren (auch bei eBay)
function alsUngelesen(n) {
  S.ungelesenM = [...new Set([...(S.ungelesenM || []), n.id])].slice(-300);
  S.gelesen = (S.gelesen || []).filter(id => id !== n.id); speichern(); zaehlerSetzen();
  nachreichen('/api/gelesen', { ids: [], ungelesen: [n.id], ungelesenMids: n.mid ? [n.mid] : [] });
}
// Wischen nach links: Chat löschen – nur in der App ausblenden oder zusätzlich im eBay-Postfach löschen
function chatLoeschen(c) {
  const ids = c.liste.map(n => n.id), mids = c.liste.map(n => n.mid).filter(Boolean), name = esc(c.neueste.kaeufer);
  const ebayGeht = live() && mids.length;
  dialog(`<h3>🗑 Chat mit ${name} löschen?</h3>
    <p class="hinweis" style="margin-top:0">${ids.length} Nachricht${ids.length === 1 ? '' : 'en'} · ${esc(c.neueste.betreff || '')}</p>
    ${ebayGeht ? `<p><b>Auch bei eBay löschen</b> entfernt ${mids.length === 1 ? 'die Nachricht' : 'die Nachrichten'} aus deinem eBay-Postfach – das kann man nicht rückgängig machen.${mids.length < ids.length ? ' Fragen zum Artikel ohne Postfach-Eintrag werden nur ausgeblendet.' : ''}</p>` : '<p>Der Chat wird in der App ausgeblendet (auf allen Geräten). Bei eBay bleibt er erhalten.</p>'}
    <div class="loesch-knoepfe">
      ${ebayGeht ? '<button class="btn rot" value="ebay">Auch bei eBay löschen</button>' : ''}
      <button class="btn ${ebayGeht ? 'ghost' : 'rot'}" value="ja">${ebayGeht ? 'Nur in der App ausblenden' : 'Ausblenden'}</button>
      <button class="btn ghost" value="nein" formnovalidate>Abbrechen</button></div>`, () => {});
  const d = document.getElementById('dialog');
  d.addEventListener('close', async () => {
    const wahl = d.returnValue; if (wahl !== 'ja' && wahl !== 'ebay') return;
    S.geloescht = [...new Set([...(S.geloescht || []), ...ids])].slice(-3000);
    S.daten.nachrichten = S.daten.nachrichten.filter(n => !ids.includes(n.id)); speichern(); zaehlerSetzen();
    if (tab === 'nachrichten' && !offeneNachricht) nachrichten();
    if (!live()) return toastAktion('Chat ausgeblendet', 'Rückgängig', () => wiederherstellen(c));
    try {
      const r = await api('/api/nachricht-loeschen', { ids, mids, ebay: wahl === 'ebay' });
      if (r.fehler) toast('Bei eBay nicht alles gelöscht: ' + r.fehler);
      else if (wahl === 'ebay') toast(`✓ Gelöscht${r.ebayGeloescht ? ' – auch bei eBay' : ''}`);
      else toastAktion('Chat ausgeblendet', 'Rückgängig', () => wiederherstellen(c));
    } catch (e) { toast('Löschen fehlgeschlagen: ' + e.message); }
  }, { once: true });
}
function wiederherstellen(c) {
  const ids = c.liste.map(n => n.id);
  S.geloescht = (S.geloescht || []).filter(id => !ids.includes(id));
  S.daten.nachrichten = [...S.daten.nachrichten, ...c.liste.filter(n => !S.daten.nachrichten.some(x => x.id === n.id))]; speichern(); zaehlerSetzen();
  if (tab === 'nachrichten' && !offeneNachricht) nachrichten();
  nachreichen('/api/nachricht-loeschen', { ids: [], wiederherstellen: ids });
  toast('Chat wiederhergestellt');
}
// Wisch-Gesten auf einer Zeile: nach rechts = Aktion sofort, nach links = Löschen-Knopf aufdecken
let wischZu = null;
function wischVerbinden(box, beiRechts, beiLinks) {
  const k = box.querySelector('.nachr'), KNOPF = 88;
  let x0 = null, y0 = 0, dx = 0, richtung = null, offen = false, pid = null, breite = 0, schwelle = false, gewischt = false;
  const setze = (x, weich) => {
    k.style.transition = weich ? 'transform .35s var(--weich)' : 'none';
    k.style.transform = x ? `translateX(${x}px)` : '';
    box.dataset.richtung = x > 0 ? 'rechts' : x < 0 ? 'links' : '';
    box.style.setProperty('--w', Math.abs(x) + 'px');
  };
  const zu = () => { offen = false; setze(0, true); if (wischZu === zu) wischZu = null; };
  k.addEventListener('pointerdown', e => {
    if (e.button || e.clientX < 28) return; // linker Rand = Zurück-Geste
    if (wischZu && wischZu !== zu) wischZu();
    x0 = e.clientX; y0 = e.clientY; dx = 0; richtung = null; pid = e.pointerId; breite = box.offsetWidth; schwelle = false; gewischt = false;
  });
  k.addEventListener('pointermove', e => {
    if (x0 === null || e.pointerId !== pid) return;
    const mx = e.clientX - x0, my = e.clientY - y0;
    if (richtung === null) {
      if (Math.abs(mx) < 10 && Math.abs(my) < 10) return;
      richtung = Math.abs(mx) > Math.abs(my) * 1.2 ? 'quer' : 'hoch';
      if (richtung === 'quer') { try { k.setPointerCapture(pid); } catch {} box.classList.add('wischt'); }
    }
    if (richtung !== 'quer') return;
    gewischt = true;
    dx = mx + (offen ? -KNOPF : 0);
    if (dx > 0) dx = Math.min(dx, breite * 0.7);
    else if (dx < -breite * 0.55) dx = -breite * 0.55 + (dx + breite * 0.55) * 0.3; // Gummiband
    setze(dx);
    const weit = dx > 80 || dx < -breite * 0.45;
    if (weit !== schwelle) { schwelle = weit; box.classList.toggle('weit', weit); if (weit && navigator.vibrate) navigator.vibrate(8); }
  });
  const ende = () => {
    if (x0 === null) return; x0 = null; box.classList.remove('wischt', 'weit');
    if (richtung !== 'quer') return;
    if (dx > 80) { setze(0, true); beiRechts(); }
    else if (dx < -breite * 0.45) { setze(0, true); offen = false; beiLinks(); }
    else if (dx < -40) { offen = true; setze(-KNOPF, true); wischZu = zu; }
    else zu();
  };
  k.addEventListener('pointerup', ende); k.addEventListener('pointercancel', ende);
  // Nach dem Wischen kein Öffnen des Chats; ist der Knopf offen, schließt ein Tipp ihn wieder
  box.addEventListener('click', e => {
    if (gewischt) { gewischt = false; e.stopPropagation(); e.preventDefault(); return; }
    if (offen && !e.target.closest('.wisch-loeschen')) { e.stopPropagation(); e.preventDefault(); zu(); }
  }, true);
  box.querySelector('.wisch-loeschen').onclick = () => { zu(); beiLinks(); };
}
function toastAktion(text, knopf, fn) {
  toast(text); const el = document.getElementById('toast');
  const b = document.createElement('button'); b.className = 'toast-knopf'; b.textContent = knopf;
  b.onclick = () => { el.classList.add('hidden'); fn(); }; el.append(' ', b);
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.classList.add('raus'); toastTimer = setTimeout(() => el.classList.add('hidden'), 260); }, 6000);
}
function zaehlerSetzen() {
  const neu = S.daten.nachrichten.filter(ungelesen).length;
  const z = document.getElementById('nachr-zahl'); z.textContent = neu; z.classList.toggle('hidden', !neu);
  symbolZahl(offeneVerkaeufe().length);
  grussZahlen();
}
// Animation beim Seitenwechsel: neuer Reiter = einblenden, Detail öffnen = von rechts, zurück = von links.
// Läuft nur, wenn sich die Ansicht wirklich ändert (nicht beim automatischen Aktualisieren).
let letzteAnsicht = null;
const scrollMerk = {}; // Scroll-Position je Ansicht, damit „Zurück“ wieder an derselben Stelle landet
const ansichtSchluessel = () => tab + '|' + (offenesDetail || '') + '|' + (offeneNachricht || '');
// Vor dem Neuzeichnen aufrufen: merkt, wo man in der alten Ansicht war
function scrollMerken() {
  if (letzteAnsicht && letzteAnsicht.schluessel !== ansichtSchluessel()) scrollMerk[letzteAnsicht.schluessel] = window.scrollY;
}
// Zurück wie beim iPhone: die alte Ansicht bleibt als Bild liegen und gleitet nach rechts weg,
// die neue kommt leicht von links darunter hervor (kein Ausblenden → kein schwarzes Aufblitzen)
function zurueckSchnappschuss() {
  const alt = letzteAnsicht;
  if (!alt || alt.tab !== tab || ansichtTiefe() >= alt.tiefe || wenigBewegung() || ohneAnimation || !$inhalt.firstElementChild) return null;
  document.querySelectorAll('.zurueck-schicht').forEach(x => x.remove());
  const schicht = schnappschuss();
  // Aus einer Bestand-Kachel zurück: Seite schrumpft wieder in ihre Kachel
  if (tab === 'bestand' && !offenesDetail) schicht.dataset.kachel = alt.schluessel.split('|')[1];
  return schicht;
}
// Bild der aktuellen Ansicht als eigene Ebene (für die Übergänge)
function schnappschuss() {
  const r = $inhalt.getBoundingClientRect(), cs = getComputedStyle(document.body), hs = getComputedStyle(document.documentElement);
  const schicht = document.createElement('div'); schicht.className = 'zurueck-schicht'; schicht.setAttribute('aria-hidden', 'true');
  Object.assign(schicht.style, { backgroundColor: cs.backgroundColor !== 'rgba(0, 0, 0, 0)' ? cs.backgroundColor : hs.backgroundColor, backgroundImage: cs.backgroundImage, backgroundSize: cs.backgroundSize, backgroundAttachment: 'fixed' });
  const klon = $inhalt.cloneNode(true); klon.removeAttribute('id'); klon.classList.remove('anim-tab', 'anim-vor', 'anim-zurueck');
  Object.assign(klon.style, { position: 'absolute', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', margin: '0', boxSizing: 'border-box', animation: 'none' });
  klon.querySelectorAll('input,textarea,select,button').forEach(e => { e.tabIndex = -1; });
  schicht.append(klon);
  return schicht;
}
const ansichtTiefe = () => (offenesDetail ? (bearbeitenOffen() ? 2 : 1) : 0) + (offeneNachricht ? 1 : 0);
// Ausschnitt einer Kachel auf dem Bildschirm (für das Auf- und Zuklappen)
function kachelAusschnitt(el) {
  const r = (el.closest('.rabatt-lauf') || el).getBoundingClientRect();
  return `inset(${Math.max(0, r.top)}px ${Math.max(0, innerWidth - r.right)}px ${Math.max(0, innerHeight - r.bottom)}px ${Math.max(0, r.left)}px round 20px)`;
}
const GANZ = 'inset(0px 0px 0px 0px round 0px)';
// Kachel antippen: sie wächst zur ganzen Seite auf
function kachelOeffnen(el, ziel) {
  const ruhig = wenigBewegung(), von = kachelAusschnitt(el), r = el.getBoundingClientRect();
  document.querySelectorAll('.zurueck-schicht').forEach(x => x.remove());
  const alt = ruhig ? null : schnappschuss();
  offenesDetail = ziel; ohneAnimation = true;
  try { zeichnen(); } finally { ohneAnimation = false; }
  window.scrollTo(0, 0);
  if (ruhig) return;
  const neu = schnappschuss(), dauer = 480, kurve = 'cubic-bezier(.4,0,.1,1)';
  $inhalt.after(alt, neu);
  const seite = neu.firstElementChild;
  seite.style.transformOrigin = `${r.left + r.width / 2 - parseFloat(seite.style.left)}px ${r.top + r.height / 2 - parseFloat(seite.style.top)}px`;
  alt.animate([{ transform: 'none', filter: 'none' }, { transform: 'scale(1.05)', filter: 'brightness(.93)' }], { duration: dauer, easing: kurve, fill: 'forwards' });
  seite.animate([{ transform: 'scale(.55)', opacity: 0 }, { opacity: 1, offset: .45 }, { transform: 'none', opacity: 1 }], { duration: dauer, easing: kurve, fill: 'backwards' });
  const auf = neu.animate([{ clipPath: von }, { clipPath: GANZ }], { duration: dauer, easing: kurve, fill: 'forwards' });
  const weg = () => { alt.remove(); neu.remove(); }; auf.onfinish = weg; auf.oncancel = weg; setTimeout(weg, dauer + 200);
}
function zurueckGleiten(schicht) {
  $inhalt.after(schicht);
  const kachel = schicht.dataset.kachel && $inhalt.querySelector(`[data-blatt="${schicht.dataset.kachel}"]`);
  if (kachel) {
    const zu = schicht.animate([{ clipPath: GANZ, opacity: 1 }, { opacity: 1, offset: .6 }, { clipPath: kachelAusschnitt(kachel), opacity: 0 }], { duration: 420, easing: 'cubic-bezier(.4,0,.1,1)', fill: 'forwards' });
    $inhalt.animate([{ transform: 'scale(1.04)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.4,0,.1,1)' });
    const fertig = () => schicht.remove(); zu.onfinish = fertig; zu.oncancel = fertig; setTimeout(fertig, 620);
    return;
  }
  const dauer = 360, kurve = 'cubic-bezier(.32,.72,0,1)'; // wie iOS
  const raus = schicht.animate([{ transform: 'translateX(0)', boxShadow: '-6px 0 24px rgba(0,0,0,.18)' }, { transform: 'translateX(100%)', boxShadow: '-6px 0 24px rgba(0,0,0,0)' }], { duration: dauer, easing: kurve, fill: 'forwards' });
  $inhalt.animate([{ transform: 'translateX(-28%)', filter: 'brightness(.94)' }, { transform: 'none', filter: 'none' }], { duration: dauer, easing: kurve });
  const weg = () => schicht.remove(); raus.onfinish = weg; raus.oncancel = weg; setTimeout(weg, dauer + 200);
}
function ansichtAnimieren() {
  const tiefe = ansichtTiefe();
  const ansicht = { tab, schluessel: ansichtSchluessel(), tiefe };
  const alt = letzteAnsicht; letzteAnsicht = ansicht;
  if (!alt) return erstesZaehlen();
  if (alt.schluessel === ansicht.schluessel) return;
  if (ohneAnimation) { if (tiefe < alt.tiefe) window.scrollTo(0, scrollMerk[ansicht.schluessel] || 0); $inhalt.classList.remove('anim-tab', 'anim-vor', 'anim-zurueck'); return; }
  const art = alt.tab !== tab ? 'anim-tab' : tiefe > alt.tiefe ? 'anim-vor' : 'anim-zurueck';
  // Zurück: an die gemerkte Stelle springen, sonst nach oben
  if (art === 'anim-zurueck') window.scrollTo(0, scrollMerk[ansicht.schluessel] || 0);
  $inhalt.classList.remove('anim-tab', 'anim-vor', 'anim-zurueck');
  void $inhalt.offsetWidth; // Animation neu starten
  $inhalt.classList.add(art);
  staffeln(); if (art !== 'anim-zurueck') zahlenHochzaehlen();
  // Danach wieder entfernen, sonst würden Kacheln beim automatischen Aktualisieren erneut einfliegen
  clearTimeout(ansichtAnimieren.t);
  ansichtAnimieren.t = setTimeout(() => $inhalt.classList.remove('anim-tab', 'anim-vor', 'anim-zurueck'), 900);
}
// Bausteine nacheinander einblenden (nur die ersten auf dem Bildschirm, äußere Ebene)
const STAFFEL = '.kachel,.karte,.wisch,.nachr,.liste-zeile,.ad-verkauf,.segment,.unter-reiter,table';
function staffeln() {
  let i = 0; const h = innerHeight;
  $inhalt.querySelectorAll(STAFFEL).forEach(el => {
    el.classList.remove('staffel');
    const oben = el.parentElement.closest(STAFFEL); if (oben && $inhalt.contains(oben) && !oben.classList.contains('kacheln')) return;
    const r = el.getBoundingClientRect(); if (r.top > h + 40 || i > 14) return;
    el.style.setProperty('--i', i++); el.classList.add('staffel');
  });
}
const wenigBewegung = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// Zahlen in Kacheln kurz hochzählen lassen (z. B. „1.234,50 €“)
// Beim Öffnen der App: erst zählen, wenn die Begrüßung weg ist
function erstesZaehlen() {
  const g = document.getElementById('begruessung'); if (!g) return zahlenHochzaehlen();
  const w = new MutationObserver(() => { if (!g.isConnected) { w.disconnect(); if (tab === 'uebersicht' && !offenesDetail) zahlenHochzaehlen(); } }); w.observe(document.body, { childList: true });
}
function zahlenHochzaehlen() {
  if (wenigBewegung()) return;
  $inhalt.querySelectorAll('.kachel .wert,.umsatz-feld>b,.uf-gewinn').forEach(el => {
    if (el.classList.contains('uf-gewinn')) el = el.lastChild; // nur die Zahl, nicht das Wort „Gewinn“
    if (el.children?.length) return;
    const t = el.textContent, m = t.match(/-?\d{1,3}(?:\.\d{3})*(?:,\d+)?|-?\d+(?:,\d+)?/); if (!m) return;
    const ziel = Number(m[0].replace(/\./g, '').replace(',', '.')); if (!ziel || Math.abs(ziel) < 2) return;
    const nk = (m[0].split(',')[1] || '').length, vor = t.slice(0, m.index), nach = t.slice(m.index + m[0].length);
    const fmt = z => vor + z.toLocaleString('de-DE', { minimumFractionDigits: nk, maximumFractionDigits: nk, useGrouping: m[0].includes('.') || Math.abs(ziel) >= 10000 }) + nach;
    const start = performance.now(), dauer = 650;
    const schritt = jetzt => { if (!el.isConnected) return; const p = Math.min(1, (jetzt - start) / dauer), e = 1 - Math.pow(1 - p, 3);
      el.textContent = p < 1 ? fmt(ziel * e) : t; if (p < 1) requestAnimationFrame(schritt); };
    el.textContent = fmt(0); requestAnimationFrame(schritt);
  });
}
// Leuchtender „Pillen“-Hintergrund gleitet in der Leiste unten zum aktiven Reiter
function tabPille() {
  const leiste = document.querySelector('.tabs'); if (!leiste) return;
  let p = leiste.querySelector('.tab-pille'); const akt = leiste.querySelector('button.aktiv');
  if (!p) { p = document.createElement('i'); p.className = 'tab-pille'; leiste.prepend(p); }
  if (!akt) { p.style.opacity = 0; return; }
  leiste.classList.remove('mit-pille'); const cs = getComputedStyle(akt);
  const farbe = cs.backgroundImage !== 'none' ? cs.backgroundImage : cs.backgroundColor;
  leiste.classList.add('mit-pille');
  Object.assign(p.style, { background: farbe, boxShadow: cs.boxShadow, borderRadius: cs.borderRadius, opacity: farbe === 'rgba(0, 0, 0, 0)' ? 0 : 1,
    width: akt.offsetWidth + 'px', height: akt.offsetHeight + 'px', transform: `translate(${akt.offsetLeft}px,${akt.offsetTop}px)` });
  if (!p.dataset.bereit) requestAnimationFrame(() => { p.dataset.bereit = 1; });
}
addEventListener('resize', () => tabPille());
$inhalt.addEventListener('animationend', ev => { if (ev.target === $inhalt) $inhalt.classList.remove('anim-tab', 'anim-vor', 'anim-zurueck'); });
let chatGescrollt = null; // zu welchem Chat schon nach unten gesprungen wurde
function zeichnen() {
  document.getElementById('modus-badge').textContent = live() ? 'Live' : 'Demo';
  document.getElementById('modus-badge').className = 'badge' + (live() ? ' live' : '');
  scrollMerken();
  if (tab !== 'nachrichten' || !offeneNachricht) chatGescrollt = null;
  zaehlerSetzen(); leisteZeigen(); syncLeiste();
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('aktiv', b.dataset.tab === tab || (b.dataset.tab === 'mehr' && MEHR.some(m => m[0] === tab)))); tabPille();
  const altesBild = zurueckSchnappschuss();
  ({ uebersicht, bestand, anbieten, verkaeufe, nachrichten, einstellungen, mehr, steuer: steuerSeite, steuerzurueck: steuerZurueckSeite, preise: preisSeite, markt: marktSeite, schwach: schwachSeite, nachbestellen: nachbestellSeite, quote: quoteSeite, saison: saisonSeite, gutschein: gutscheinSeite, urlaub: urlaubSeite, einkaeufe: einkaeufeSeite, verpackung: verpackungSeite, zeiten: zeitenSeite })[tab]();
  statusAuffrischen();
  ansichtAnimieren();
  if (altesBild) zurueckGleiten(altesBild);
  if (MEHR.some(m => m[0] === tab)) {
    $inhalt.insertAdjacentHTML('afterbegin', '<button class="zurueck-mehr" id="zurueck-mehr">‹ Mehr</button>');
    document.getElementById('zurueck-mehr').onclick = () => { tab = 'mehr'; zeichnen(); window.scrollTo(0, 0); };
  }  verlaufMerken(); schimmerZahlen();
}

// ---------- Wie in anderen Apps gewohnt (Jakob's Law) ----------
// 1) Zurück-Taste (Android) und Wischen vom linken Rand (iPhone) gehen eine Ansicht zurück
let verlaufStapel = [], verlaufIntern = false, verlaufWiederher = false;
// Die Ansicht steht nicht in der Adresse: Das iPhone öffnet sonst nach dem Schließen wieder die letzte Seite statt der Übersicht
const ansichtHash = () => location.pathname + location.search;
function verlaufMerken() {
  if (verlaufWiederher) return;
  const s = ansichtSchluessel(), oben = verlaufStapel.length - 1;
  if (verlaufStapel[oben] === s) return;
  const hash = ansichtHash();
  const zustand = { ansicht: s, tab, detail: offenesDetail, nachricht: offeneNachricht, tiefe: verlaufStapel.length };
  if (!verlaufStapel.length) { verlaufStapel.push(s); history.replaceState({ ...zustand, tiefe: 0 }, '', hash); return; }
  // Eigener „Zurück“-Knopf führt zur vorigen Ansicht → im Verlauf zurück statt neuen Eintrag
  if (verlaufStapel[oben - 1] === s) { verlaufStapel.pop(); verlaufIntern = true; history.back(); return; }
  verlaufStapel.push(s); history.pushState(zustand, '', hash);
}
// Schutz gegen doppeltes Zurück: Handy-Geste (Android/Safari) und eigene Rand-Geste lösen zusammen aus
let letzterPop = 0, gesteOffen = false, gesteSchritt = 0, randBeruehrt = 0, ohneAnimation = false;
// Scroll-Position setzt die App selbst – sonst springt der Browser zuerst woanders hin und dann nochmal
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
// Berührung am linken Rand merken: kommt danach ein „Zurück“, war es die Wisch-Geste des Handys (iPhone/Android).
// Die hat schon selbst animiert → App zeichnet dann ohne eigene Animation, sonst flackert/springt es doppelt.
document.addEventListener('touchstart', e => { if (e.touches[0] && e.touches[0].clientX < 40) randBeruehrt = Date.now(); }, { passive: true, capture: true });
window.addEventListener('popstate', e => {
  if (verlaufIntern) { verlaufIntern = false; return; }
  const handyGeste = !gesteOffen && Date.now() - randBeruehrt < 2500;
  const jetzt = Date.now(); letzterPop = jetzt;
  if (gesteOffen) { gesteOffen = false; gesteSchritt = jetzt; } // erster Schritt nach der eigenen Geste = gewollt
  else if (jetzt - gesteSchritt < 900) { gesteSchritt = 0; verlaufIntern = true; history.forward(); return; } // zweiter direkt danach = doppelt → zurücknehmen
  const dlg = document.getElementById('dialog');
  if (dlg.open) { // offenes Fenster: Zurück schließt nur das Fenster
    dlg.close(); history.pushState({ ansicht: verlaufStapel[verlaufStapel.length - 1], tab, detail: offenesDetail, nachricht: offeneNachricht, tiefe: verlaufStapel.length - 1 }, '', ansichtHash());
    return;
  }
  const st = e.state; if (!st || !st.ansicht) return;
  tab = st.tab; offenesDetail = st.detail || null; offeneNachricht = st.nachricht || null;
  verlaufStapel.length = st.tiefe; verlaufStapel.push(st.ansicht);
  verlaufWiederher = true; ohneAnimation = handyGeste; zeichnen(); ohneAnimation = false; verlaufWiederher = false;
});
// Wischen vom linken Bildschirmrand nach rechts = zurück (in der Home-Bildschirm-App hat das iPhone dafür keine eigene Geste)
(() => {
  let start = null;
  document.addEventListener('touchstart', e => { const t = e.touches[0]; start = e.touches.length === 1 && t.clientX < 24 && verlaufStapel.length > 1 && !document.getElementById('dialog').open ? { x: t.clientX, y: t.clientY, zeit: Date.now() } : null; }, { passive: true });
  document.addEventListener('touchend', e => {
    if (!start) return; const t = e.changedTouches[0], dx = t.clientX - start.x, dy = Math.abs(t.clientY - start.y), seit = start.zeit; start = null;
    if (!(dx > 80 && dy < 60)) return;
    if (letzterPop > seit) return; // das Handy ist schon selbst zurückgegangen
    gesteOffen = true; setTimeout(() => { gesteOffen = false; }, 1000); history.back();
  }, { passive: true });
  document.addEventListener('touchcancel', () => { start = null; }, { passive: true });
})();
// Kein Zoomen mit zwei Fingern (iPhone beachtet die Seiten-Einstellung dafür nicht immer)
['gesturestart', 'gesturechange', 'gestureend'].forEach(t => document.addEventListener(t, e => e.preventDefault(), { passive: false }));
document.addEventListener('touchmove', e => { if (e.touches.length > 1 || (typeof e.scale === 'number' && e.scale !== 1)) e.preventDefault(); }, { passive: false });
// 2) Oben runterziehen = aktualisieren
(() => {
  const anz = document.createElement('div'); anz.id = 'ziehen'; anz.innerHTML = '<span>↻</span>'; document.body.appendChild(anz);
  let y0 = null, weg = 0;
  const darf = e => window.scrollY <= 0 && !document.getElementById('dialog').open && !(e.target.closest && e.target.closest('input,textarea,select,.balken-scroll,.foto-reihe'));
  document.addEventListener('touchstart', e => { y0 = e.touches.length === 1 && darf(e) ? e.touches[0].clientY : null; weg = 0; }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (y0 === null) return; weg = e.touches[0].clientY - y0;
    if (weg <= 0 || window.scrollY > 0) { anz.style.cssText = ''; return; }
    const z = Math.min(weg, 110);
    anz.style.cssText = `opacity:${Math.min(1, z / 70)};transform:translate(-50%,${z * 0.6}px) rotate(${z * 3}deg)`;
    anz.classList.toggle('bereit', weg > 75);
  }, { passive: true });
  document.addEventListener('touchend', () => {
    if (y0 === null) return; y0 = null;
    const los = weg > 75 && window.scrollY <= 0; anz.classList.remove('bereit');
    if (los) { anz.classList.add('dreht'); Promise.resolve(synchronisieren()).finally(() => { anz.classList.remove('dreht'); anz.style.cssText = ''; }); }
    else anz.style.cssText = '';
  }, { passive: true });
})();


// Reiter, die unter „Mehr“ liegen: [tab, Name, Beschreibung, Farbe, Symbol]
const MEHR = [
  ['verkaeufe', 'Verkäufe', 'Alle Bestellungen der letzten 30 Tage', '#ff9500', '<path d="M7 3h10v18l-2.5-1.5L12 21l-2.5-1.5L7 21z"/><path d="M10 8h4M10 12h4"/>'],
  ['einkaeufe', 'Einkäufe', 'Alibaba & Co.: was unterwegs ist, mit Sendungsverfolgung', '#ff6a00', '<path d="M3 5h2.5l2 11h10l2-8H6.5"/><circle cx="9" cy="19.5" r="1.3"/><circle cx="16" cy="19.5" r="1.3"/>'],
  ['verpackung', 'Verpackung', 'Wie viele Kartons und Taschen noch da sind', '#a2743b', '<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v8"/>'],
  ['steuer', 'Steuer-Export', 'Monats- und Jahresbericht als Excel oder PDF', '#5856d6', '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 16h5"/>'],
  ['steuerzurueck', 'Steuer zurückholen', 'Was du am Jahresende vom Finanzamt zurückbekommst', '#1f9d6b', '<path d="M9 7L4 12l5 5"/><path d="M4 12h9a6 6 0 0 1 6 6"/><path d="M19 5h-4a2 2 0 0 0 0 4h2"/>'],
  ['markt', 'Gut verkauft', 'Was bei eBay in den letzten 30 Tagen gut lief – Ideen für neue Artikel', '#34c759', '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>'],
  ['preise', 'Preis-Assistent', 'Deine Preise im Vergleich zur Konkurrenz', '#ff2d55', '<path d="M3 12l9-9h8v8l-9 9z"/><circle cx="15.5" cy="8.5" r="1.5"/>'],
  ['schwach', 'Ladenhüter', 'Lange ohne Verkauf – Tipps, neuer Titel, Preis, Angebot', '#af52de', '<path d="M12 3v9l5 3"/><circle cx="12" cy="12" r="9"/>'],
  ['nachbestellen', 'Nachbestell-Liste', 'Bestell-Liste nach Lieferanten', '#30b0c7', '<path d="M4 5h16M4 12h16M4 19h10"/>'],
  ['zeiten', 'Beste Verkaufszeiten', 'An welchen Tagen und Uhrzeiten du am meisten verkaufst', '#ff6b35', '<path d="M5 20v-7M12 20V5M19 20v-10"/>'],
  ['saison', 'Saison-Kalender', 'Wann du für Ostern, Weihnachten & Co. bestellen musst', '#ff9f0a', '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>'],
  ['gutschein', 'Gutscheine', 'Rabatt-Codes für deine Kunden', '#00a3a3', '<path d="M3 8h18v3a1.5 1.5 0 0 0 0 3v3H3v-3a1.5 1.5 0 0 0 0-3z"/><path d="M14 8v9"/>'],
  ['urlaub', 'Urlaubs-Modus', 'Was vor dem Urlaub zu tun ist, mit fertigem Antwort-Text', '#ff7a59', '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>'],
  ['quote', 'Rückgabe-Quote', 'Welche Artikel oft zurückkommen und warum', '#e0453a', '<path d="M9 7L4 12l5 5"/><path d="M4 12h10a5 5 0 0 1 5 5v2"/>'],
  ['einstellungen', 'Einstellungen', 'Design, Modus, Meldungen', '#8e8e93', '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/>'],
];
function mehr() {
  $inhalt.innerHTML = `<h2>Mehr</h2>
    <div class="liste">${MEHR.map(([t, name, text, farbe, svg]) => `
      <button class="liste-zeile" data-ziel="${t}">
        <span class="liste-symbol" style="background:${farbe}"><svg viewBox="0 0 24 24">${svg}</svg></span>
        <span class="liste-text"><b>${name}</b><small>${text}</small></span><span class="liste-pfeil">›</span>
      </button>`).join('')}</div>`;
  $inhalt.querySelectorAll('[data-ziel]').forEach(b => b.onclick = () => { tab = b.dataset.ziel; zeichnen(); window.scrollTo(0, 0); });
}

function summe(tage) {
  const grenze = heute(); grenze.setDate(grenze.getDate() - tage + 1); grenze.setHours(0, 0, 0, 0);
  const l = S.daten.verkaeufe.filter(v => new Date(v.datum) >= grenze);
  return { anzahl: l.length, umsatz: l.reduce((s, v) => s + v.preis * v.menge, 0) };
}

function uebersicht() {
  if (offenesDetail) return uebersichtDetail(offenesDetail);
  const h = summe(1), w = summe(7), m = summe(30), g = gewinnRechnung(30);
  const zuVersenden = offeneVerkaeufe(); // dringendste zuerst
  const offen = zuVersenden.length;
  const neu = S.daten.nachrichten.filter(n => ungelesen(n) && !n.angebot).length;
  const angebote = S.daten.nachrichten.filter(n => n.angebot && n.status === 'neu').sort((a, b) => String(a.angebot.ablauf).localeCompare(String(b.angebot.ablauf)));
  const dTage = [7, 14, 30, 90].includes(S.einst.diagrammTage) ? S.einst.diagrammTage : 14; // sichtbarer Zeitraum im Diagramm (wählbar)
  const tw = tageswerte();
  // So weit zurück, wie Verkäufe bekannt sind (höchstens 1 Jahr) – in ganzen Seiten zu dTage Tagen, damit man seitenweise zurückwischt
  const ersterTag = alleVerkaeufe().reduce((m, v) => Math.min(m, new Date(v.datum).getTime()), Date.now());
  const verfuegbar = Math.min(366, Math.max(dTage, Math.ceil((Date.now() - ersterTag) / 864e5) + 1));
  const tage = diagrammTage(Math.ceil(verfuegbar / dTage) * dTage, tw);
  diagrammStand = { tage, sicht: dTage, frueh: ersterTag };
  const laedtAlt = live() && !jahrDaten;
  if (laedtAlt && dTage > 30) jahrLaden();
  const top = {};
  S.daten.verkaeufe.forEach(v => { top[v.titel] = (top[v.titel] || 0) + v.menge; });
  const topListe = Object.entries(top).sort((a, b) => b[1] - a[1]).slice(0, 3);
  $inhalt.innerHTML = `
    <h2>Übersicht</h2>${live() ? '<button class="sync-stand" id="sync-stand"></button>' : ''}
    ${urlaubLeiste()}
    <div class="karte umsatz-karte"><h3>💶 Umsatz</h3>
      <div class="umsatz-reihe">
        ${[['1', 'Heute', h], ['7', '7 Tage', w], ['30', '30 Tage', m]].map(([d, t, x]) => `<button class="umsatz-feld" data-detail="${d}"><span class="lbl uf-kopf">${t}${umsatzPfeil(+d, x.umsatz)}</span><b class="${euro(x.umsatz).length > 9 ? 'lang' : ''}">${euro(x.umsatz)}</b><span class="lbl">${x.anzahl} ${x.anzahl === 1 ? 'Verkauf' : 'Verkäufe'}</span>${umsatzGewinn(+d, tw)}</button>`).join('')}
      </div>
      <div class="umsatz-diagramm">
        <div class="tage-wahl">${[7, 14, 30, 90].map(n => `<button data-dtage="${n}" class="${n === dTage ? 'an' : ''}">${n} T.</button>`).join('')}</div>
        ${laedtAlt && dTage > 30 ? '<p class="hinweis" style="margin:0 0 6px">Lade ältere Verkäufe von eBay …</p>' : ''}
        ${balkenMitAchse(tage, t => `${datum(t.d.toISOString())}: ${euro(t.u)}`, dTage)}
        <div class="legende" id="d-legende">${diagrammLegende(tage.length - dTage, tage.length - 1)}</div></div>
    </div>
    ${monatszielKarte()}
    <div class="kacheln start-wischen">
      <button class="kachel ${offen ? 'warn' : ''}" data-detail="versand"><div class="lbl">Zu versenden</div><div class="wert">${offen}</div><div class="lbl">${fristKurz(zuVersenden)}</div></button>
      <button class="kachel" id="eg-kachel" data-detail="ebaygeld">${geldKachelInhalt()}</button>
      ${statusKachel()}
      <button class="kachel ${angebote.length ? 'warn' : ''}" data-detail="angebote"><div class="lbl">Preisvorschläge</div><div class="wert">${angebote.length}</div><div class="lbl">${S.daten.angebotFehler ? '⚠️ nicht geladen' : 'offen'} · ${S.daten.nachrichten.filter(n => n.angebot && n.status !== 'neu').length} erledigt</div></button>
      ${(() => { const j = live() && !jahrDaten ? null : gewinnRechnung('jahr'); return `<button class="kachel" data-detail="gewinn" data-jahr="1"><div class="lbl">Gewinn ${heute().getFullYear()}</div><div class="wert" style="color:${!j || j.gewinn >= 0 ? 'var(--gruen)' : 'var(--rot)'}">${j ? euro(j.gewinn) : '…'}</div><div class="lbl">seit 1. Januar</div></button>`; })()}
      ${(() => { const r = guthabenRest(), g = guthaben(); if (!live() && r == null) return ''; const knapp = g.leer || (r != null && r < GUTHABEN_WARNUNG);
        return `<button class="kachel ${knapp ? 'warn' : ''}" id="g-kachel"><div class="lbl">Google-Guthaben</div><div class="wert">${g.leer ? 'leer' : r == null ? '?' : 'ca. ' + euro(r)}</div><div class="lbl">${g.leer ? 'bitte aufladen' : r == null ? 'antippen zum Eintragen' : 'für KI-Bilder & Sprache'}</div></button>`; })()}
      <button class="kachel" data-detail="versendet"><div class="lbl">Versendet</div><div class="wert">${S.daten.verkaeufe.filter(v => v.status === 'versendet').length}</div><div class="lbl">letzte 30 Tage</div></button>
    </div>
    ${angebote.length ? `<div class="karte"><h3>💶 Preisvorschläge (${angebote.length})</h3><table>
      ${angebote.map(n => `<tr class="angebot-zeile" data-angebot="${esc(n.id)}" style="cursor:pointer"><td>${titelZelle(n.angebot.titel || n.betreff, bildVon({ itemId: n.angebot.itemId, titel: n.angebot.titel }), `${esc(n.kaeufer)}${n.angebot.ablauf ? ' · bis ' + zeit(n.angebot.ablauf) : ''}`)}</td>
        <td class="zahl"><b>${euro(n.angebot.preis)}${n.angebot.menge > 1 ? ' ×' + n.angebot.menge : ''}</b>${n.angebot.sofort ? `<div class="hinweis">statt ${euro(n.angebot.sofort)}</div>` : ''}</td></tr>`).join('')}
    </table></div>` : ''}
    ${(() => { const ia = S.daten.artikel.filter(a => a.interessenten); return ia.length ? `<div class="karte"><h3>💌 Interessenten (${ia.length})</h3><table>
      ${ia.map(a => `<tr><td>${titelZelle(a.titel, a.bild, `${euro(a.preis)}${a.beobachter ? ` · ★ ${a.beobachter}` : ''}`)}</td>
        <td class="zahl"><button class="btn klein" data-interessenten="${a.id}">💌 Angebot</button></td></tr>`).join('')}</table>${ia.length > 1 ? '<button class="btn" id="ia-alle" style="width:100%;margin-top:10px">💌 An alle auf einmal senden</button>' : ''}</div>` : ''; })()}
    <div class="karte"><h3>Meistverkauft</h3>
      ${topListe.length ? `<table>${topListe.map(([t, n]) => `<tr><td>${titelZelle(t, bildVon({ titel: t }))}</td><td class="zahl"><b>${n}×</b></td></tr>`).join('')}</table>` : '<div class="leer">Noch keine Verkäufe</div>'}
    </div>
    ${!live() ? `<div class="karte"><h3>Ausprobieren</h3><p class="hinweis">Verkauf oder Nachricht simulieren.</p>
      <div class="zeile"><button class="btn" id="sim-verkauf">Testverkauf</button><button class="btn ghost" id="sim-nachricht">Test-Nachricht</button></div></div>` : ''}`;
  monatszielVerbinden();
  geldLaden(); statusLaden();
  const iaA = document.getElementById('ia-alle'); if (iaA) iaA.onclick = () => { offenesDetail = 'interessenten'; zeichnen(); window.scrollTo(0, 0); };
  const ul = $inhalt.querySelector('[data-url]'); if (ul) ul.onclick = () => { tab = 'urlaub'; zeichnen(); window.scrollTo(0, 0); };
  const sv = document.getElementById('sim-verkauf'); if (sv) sv.onclick = simVerkauf;
  const sn = document.getElementById('sim-nachricht'); if (sn) sn.onclick = simNachricht;
  $inhalt.querySelectorAll('[data-dtage]').forEach(b => b.onclick = () => { S.einst.diagrammTage = +b.dataset.dtage; speichern(); zeichnen(); });
  $inhalt.querySelectorAll('.balken-scroll.wischbar').forEach(el => {
    el.scrollLeft = el.scrollWidth;
    // Beim Wischen: Summen unter dem Diagramm für den sichtbaren Zeitraum
    let warte;
    el.addEventListener('scroll', () => { clearTimeout(warte); warte = setTimeout(() => {
      if (!el.isConnected) return; // inzwischen neu gezeichnet
      const st = diagrammStand, n = st.tage.length, tagB = el.scrollWidth / n;
      const ende = Math.min(n - 1, Math.max(st.sicht - 1, Math.round((el.scrollLeft + el.clientWidth) / tagB) - 1));
      const lg = document.getElementById('d-legende'); if (lg) lg.innerHTML = diagrammLegende(ende - st.sicht + 1, ende);
    }, 120); }, { passive: true });
  });
  const gk = document.getElementById('g-kachel'); if (gk) gk.onclick = () => { tab = 'einstellungen'; zeichnen(); document.getElementById('e-google')?.scrollIntoView({ block: 'center' }); };
  $inhalt.querySelectorAll('[data-detail]').forEach(b => b.onclick = () => {
    if (b.dataset.detail === 'gewinn') gewinnTage = b.dataset.jahr ? 'jahr' : 30;
    offenesDetail = b.dataset.detail; zeichnen(); window.scrollTo(0, 0);
  });
  $inhalt.querySelectorAll('[data-interessenten]').forEach(b => b.onclick = () => interessentenAngebot(b.dataset.interessenten));
  $inhalt.querySelectorAll('[data-angebot]').forEach(z => z.onclick = () => { offenesDetail = null; tab = 'nachrichten'; offeneNachricht = z.dataset.angebot; zeichnen(); window.scrollTo(0, 0); });
  etikettKnoepfeVerbinden();
}

// ---------- Detailansichten der Übersichts-Kacheln ----------
let offenesDetail = null;
function zurueckKnopf() { return '<button class="btn ghost klein" id="zurueck">← Zurück zur Übersicht</button>'; }
function zurueckVerbinden() { document.getElementById('zurueck').onclick = () => { offenesDetail = null; zeichnen(); }; }

function uebersichtDetail(art) {
  if (art === 'versand') return versandDetail();
  if (art === 'packliste') return packlisteSeite();
  if (art === 'nachrichten') return nachrichtenDetail();
  if (art === 'bestand') return bestandDetail();
  if (art === 'gewinn') return gewinnDetail();
  if (art === 'ebaygeld') return geldDetail();
  if (art === 'vstatus') return statusDetail();
  if (art === 'interessenten') return interessentenSeite();
  if (art === 'versendet') return versendetDetail();
  if (art === 'angebote') return angeboteDetail();
  const tage = Number(art);
  const grenze = heute(); grenze.setDate(grenze.getDate() - tage + 1); grenze.setHours(0, 0, 0, 0);
  const l = S.daten.verkaeufe.filter(v => new Date(v.datum) >= grenze).sort((a, b) => b.datum.localeCompare(a.datum));
  const umsatz = l.reduce((s, v) => s + v.preis * v.menge, 0);
  const stueck = l.reduce((s, v) => s + v.menge, 0);
  const kaeufer = new Set(l.map(v => v.kaeufer)).size;
  const titel = tage === 1 ? 'Umsatz heute' : `Umsatz der letzten ${tage} Tage`;
  // nach Artikel
  const proArtikel = {};
  l.forEach(v => { const p = proArtikel[v.titel] || (proArtikel[v.titel] = { n: 0, u: 0 }); p.n += v.menge; p.u += v.preis * v.menge; });
  const artikelListe = Object.entries(proArtikel).sort((a, b) => b[1].u - a[1].u);
  // nach Tag
  const proTag = [];
  if (tage > 1) for (let t = tage - 1; t >= 0; t--) {
    const d = heute(); d.setDate(d.getDate() - t);
    const tl = l.filter(v => new Date(v.datum).toDateString() === d.toDateString());
    proTag.push({ d, n: tl.length, u: tl.reduce((s, v) => s + v.preis * v.menge, 0) });
  }
  const max = Math.max(1, ...proTag.map(t => t.u));
  const bester = proTag.reduce((b, t) => (t.u > (b ? b.u : -1) ? t : b), null);
  $inhalt.innerHTML = `${zurueckKnopf()}
    <h2 style="margin-top:12px">${titel}</h2>
    <div class="kacheln">
      <button class="kachel" data-ziel="u-artikel"><div class="lbl">Umsatz</div><div class="wert">${euro(umsatz)}</div><div class="lbl">nach Artikel</div></button>
      <button class="kachel" data-ziel="u-alle"><div class="lbl">Verkäufe</div><div class="wert">${l.length}</div><div class="lbl">${stueck} Stück</div></button>
      <button class="kachel" data-ziel="u-alle"><div class="lbl">Ø pro Verkauf</div><div class="wert">${euro(l.length ? umsatz / l.length : 0)}</div></button>
      <button class="kachel" id="u-kaeufer"><div class="lbl">Käufer</div><div class="wert">${kaeufer}</div><div class="lbl">wer kauft am meisten</div></button>
      ${tage > 1 ? `<button class="kachel" data-ziel="u-tage"><div class="lbl">Ø pro Tag</div><div class="wert">${euro(umsatz / tage)}</div></button>
      <button class="kachel" id="u-bester"><div class="lbl">Bester Tag</div><div class="wert">${bester && bester.u ? euro(bester.u) : '–'}</div><div class="lbl">${bester && bester.u ? datum(bester.d.toISOString()) : ''}</div></button>` : ''}
    </div>
    ${tage > 1 ? `<div class="karte" id="u-tage"><h3>Umsatz pro Tag</h3>
      ${balkenMitAchse(proTag, t => `${datum(t.d.toISOString())}: ${euro(t.u)} (${t.n})`)}
      <div class="achse"><span>${datum(proTag[0].d.toISOString())}</span><span>heute</span></div></div>` : ''}
    <div class="karte" id="u-artikel"><h3>Nach Artikel</h3>
      ${artikelListe.length ? `<table>
      ${artikelListe.map(([t, p]) => `<tr><td>${titelZelle(t, bildVon({ titel: t }), `${p.n} Stück · ${Math.round(p.u / umsatz * 100)} %`)}</td><td class="zahl"><b>${euro(p.u)}</b></td></tr>`).join('')}</table>` : '<div class="leer">Keine Verkäufe in diesem Zeitraum</div>'}
    </div>
    <div class="karte" id="u-alle"><h3>Alle Verkäufe (${l.length})</h3>
      ${l.length ? `<table>
      ${l.map(v => `<tr class="verkauf-zeile" data-verkauf="${esc(v.id)}"><td>${titelZelle(v.titel + (v.menge > 1 ? ` ×${v.menge}` : ''), bildVon(v), `${zeit(v.datum)} · ${esc(v.kaeufer)}`)}</td>
        <td class="zahl"><div style="margin-bottom:6px">${euro(v.preis * v.menge)}</div>${v.status === 'bezahlt' ? etikettKnopf(v) : versandTag(v, true)}</td></tr>`).join('')}</table>` : '<div class="leer">Keine Verkäufe in diesem Zeitraum</div>'}
    </div>`;
  zurueckVerbinden(); etikettKnoepfeVerbinden(); kachelZieleVerbinden();
  const bt = document.getElementById('u-bester'); if (bt) bt.onclick = () => { if (bester && bester.u) tagDetails(bester.d.toISOString()); };
  document.getElementById('u-kaeufer').onclick = () => {
    const pro = {}; l.forEach(v => { const k = v.kaeufer || '?'; const p = pro[k] || (pro[k] = { n: 0, u: 0, letzte: v }); p.n++; p.u += v.preis * v.menge; });
    const liste = Object.entries(pro).sort((a, b) => b[1].u - a[1].u);
    dialog(`<h3>👥 Käufer – ${tage === 1 ? 'heute' : `letzte ${tage} Tage`}</h3>
      <p class="hinweis" style="margin-top:0">${liste.length} Käufer · ${liste.filter(([, p]) => p.n > 1).length} haben mehrmals gekauft</p>
      <div class="vd-liste">${liste.map(([k, p]) => `<button type="button" class="ad-verkauf" data-kvk="${esc(p.letzte.id)}"><span>${esc(k)}${p.n > 1 ? ` <span class="tag">${p.n}×</span>` : ''}</span><b>${euro(p.u)}</b></button>`).join('') || '<div class="leer">Keine Käufer</div>'}</div>
      <div class="zeile rechts" style="margin-top:12px"><button class="btn" value="nein">Schließen</button></div>`);
    document.querySelectorAll('[data-kvk]').forEach(b => b.onclick = () => { document.getElementById('dialog').close(); setTimeout(() => verkaufDetails(b.dataset.kvk), 50); });
  };
}
// Kachel mit data-ziel antippen: zum passenden Abschnitt der Seite springen und ihn kurz hervorheben
function kachelZieleVerbinden() {
  $inhalt.querySelectorAll('[data-ziel]').forEach(b => b.onclick = () => {
    const z = document.getElementById(b.dataset.ziel); if (!z) return;
    const y = z.getBoundingClientRect().top + window.scrollY - (parseInt(getComputedStyle(document.documentElement).getPropertyValue('--kopf-h')) || 56) - 60;
    window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
    z.classList.remove('aufblitzen'); void z.offsetWidth; z.classList.add('aufblitzen');
  });
}

function versandDetail() {
  const l = offeneVerkaeufe(), fz = fristZahlen(l), aelteste = [...l].sort((a, b) => a.datum.localeCompare(b.datum))[0];
  const wert = l.reduce((s, v) => s + v.preis * v.menge, 0);
  const alt = l.length ? Math.floor((heute() - new Date(aelteste.datum)) / 86400000) : 0;
  $inhalt.innerHTML = `${zurueckKnopf()}
    <h2 style="margin-top:12px">Noch zu versenden</h2>
    <div class="kacheln">
      <button class="kachel ${l.length ? 'warn' : ''}" data-ziel="v-liste"><div class="lbl">Offene Bestellungen</div><div class="wert">${new Set(l.map(bestellSchl)).size}</div></button>
      <button class="kachel ${fz.ueber ? 'warn' : ''}" data-ziel="v-liste"><div class="lbl">Heute fällig</div><div class="wert">${fz.heute + fz.ueber}</div><div class="lbl">${fz.ueber ? `davon ${fz.ueber} überfällig` : 'laut eBay-Frist'}</div></button>
      <button class="kachel" data-ziel="v-liste"><div class="lbl">Warenwert</div><div class="wert">${euro(wert)}</div></button>
      <button class="kachel ${alt >= 2 ? 'warn' : ''}" id="v-aelteste"><div class="lbl">Älteste wartet seit</div><div class="wert">${l.length ? (alt ? alt + ' Tag' + (alt > 1 ? 'en' : '') : 'heute') : '–'}</div></button>
    </div>
    ${l.length ? '<button class="btn" id="v-pack" style="margin-bottom:16px">📋 Packliste öffnen</button>' : ''}
    <div class="karte" id="v-liste">${l.length ? `<table>
      ${l.map(v => { const t = Math.floor((heute() - new Date(v.datum)) / 86400000); return `<tr class="verkauf-zeile" data-verkauf="${esc(v.id)}"><td>${titelZelle(v.titel + (v.menge > 1 ? ` ×${v.menge}` : ''), bildVon(v), `${esc(v.kaeufer)} · ${zeit(v.datum)}${!v.versandBis && t >= 2 ? ' · <span class="rot-text">' + t + ' Tage</span>' : ''}${marken(v)}`)}</td>
        <td class="zahl"><div style="margin-bottom:6px">${euro(v.preis * v.menge)}</div>${etikettKnopf(v)}</td></tr>`; }).join('')}</table>` : '<div class="leer">Alles versendet 🎉</div>'}
    </div>
    <p class="hinweis">Dringendste oben · Fristen kommen von eBay</p>`;
  zurueckVerbinden(); etikettKnoepfeVerbinden();
  kachelZieleVerbinden();
  document.getElementById('v-aelteste').onclick = () => { if (aelteste) verkaufDetails(aelteste.id); };
  const vp = document.getElementById('v-pack'); if (vp) vp.onclick = () => { offenesDetail = 'packliste'; zeichnen(); window.scrollTo(0, 0); };
}

// Bereits versendete Bestellungen (neueste oben)
// Versand-Status von eBay: zugestellt (mit Datum) oder unterwegs
// Käufe des Kunden für die KI (Versandstatus + Sendungsverfolgung), damit „Wo bleibt mein Paket?“ richtig beantwortet wird
function kiBestellungen(kaeufer) {
  const k = String(kaeufer || '').toLowerCase();
  return alleVerkaeufe().filter(v => (v.kaeufer || '').toLowerCase() === k).sort((x, y) => y.datum.localeCompare(x.datum)).slice(0, 4).map(v => {
    return { datum: v.datum.slice(0, 10), artikel: v.titel, status: v.zugestellt ? 'zugestellt am ' + v.zugestellt.slice(0, 10) : v.status === 'versendet' ? 'verschickt' + (v.versendetAm ? ' am ' + v.versendetAm.slice(0, 10) : '') : 'noch nicht verschickt',
      ankunftBis: !v.zugestellt && v.lieferungBis ? v.lieferungBis.slice(0, 10) : null };
  });
}
// ---------- Sendungsverfolgung ----------
// Link zur Verfolgungsseite des Paketdienstes (aus Versender-Name oder Nummernformat erkannt)
function sendungLink(v) {
  const nr = String(v?.sendungsnr || '').replace(/\s/g, ''); if (!nr) return null;
  const f = String(v.versender || '').toLowerCase(), q = encodeURIComponent(nr);
  if (/hermes/.test(f) || (/^\d{14}$/.test(nr) && !f)) return { name: 'Hermes', url: `https://www.myhermes.de/empfangen/sendungsverfolgung/sendungsinformation#${q}` };
  if (/dpd/.test(f)) return { name: 'DPD', url: `https://tracking.dpd.de/status/de_DE/parcel/${q}` };
  if (/gls/.test(f)) return { name: 'GLS', url: `https://gls-group.com/DE/de/paketverfolgung?match=${q}` };
  if (/ups/.test(f) || /^1Z/i.test(nr)) return { name: 'UPS', url: `https://www.ups.com/track?loc=de_DE&tracknum=${q}` };
  if (/post|dhl/.test(f) || /^(00340|JJD|JV|[A-Z]{2}\d{9}DE$)/i.test(nr) || /^\d{12,20}$/.test(nr)) return { name: /post/.test(f) ? 'Deutsche Post' : 'DHL', url: `https://www.dhl.de/de/privatkunden/pakete-empfangen/verfolgen.html?piececode=${q}` };
  return { name: v.versender || 'Paketdienst', url: `https://www.google.com/search?q=${encodeURIComponent('Sendungsverfolgung ' + (v.versender || '') + ' ' + nr)}` };
}
function sendungKnopf(v, klein = true) {
  const l = sendungLink(v); if (!l) return '';
  return `<a class="sendung-link${klein ? ' klein' : ''}" href="${esc(l.url)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">📦 ${klein ? 'Verfolgen' : esc(l.name) + ' verfolgen'} ›</a>`;
}
// Text für eine Antwort an den Käufer
function sendungText(v) {
  const l = sendungLink(v); if (!l) return '';
  return `Ihre Sendungsnummer (${l.name}): ${v.sendungsnr}\nSendungsverfolgung: ${l.url}`;
}
// kurz = für die schmale Preis-Spalte rechts: Status und „Verfolgen“ untereinander, damit der Titel Platz behält
function versandTag(v, kurz) {
  if (kurz) return `<span class="tag${v.zugestellt ? ' gruen' : ''}">${v.zugestellt ? '📬 ' + datum(v.zugestellt) : '🚚 ' + (v.lieferungBis ? 'bis ' + datum(v.lieferungBis) : 'unterwegs')}</span>${sendungLink(v) ? `<div class="sendung-spalte">${sendungKnopf(v)}</div>` : ''}`;
  if (v.zugestellt) return `<span class="tag gruen">📬 zugestellt ${datum(v.zugestellt)}</span> ${sendungKnopf(v)}`;
  return `<span class="tag">🚚 unterwegs${v.lieferungBis ? ' · bis ' + datum(v.lieferungBis) : ''}</span> ${sendungKnopf(v)}`;
}
function versendetDetail() {
  const l = S.daten.verkaeufe.filter(v => v.status === 'versendet').sort((a, b) => b.datum.localeCompare(a.datum));
  const zu = l.filter(v => v.zugestellt).length;
  $inhalt.innerHTML = `${zurueckKnopf()}
    <h2 style="margin-top:12px">Versendet (${l.length})</h2>
    ${live() ? `<p class="hinweis">📬 ${zu} zugestellt · 🚚 ${l.length - zu} unterwegs</p>` : ''}
    <div class="karte">${l.length ? `<table>
      ${l.map(v => `<tr class="verkauf-zeile" data-verkauf="${esc(v.id)}"><td>${titelZelle(v.titel + (v.menge > 1 ? ` ×${v.menge}` : ''), bildVon(v), `${esc(v.kaeufer)} · ${zeit(v.datum)}${typeof v.etikett === 'number' ? ' · 🏷️ ' + euro(v.etikett) : ''}`)}<div style="margin-top:4px">${versandTag(v)}</div></td>
        <td class="zahl">${euro(v.preis * v.menge)}${v.bestellnr && live() ? `<div><a class="hinweis" href="https://www.ebay.de/sh/ord/details?orderid=${encodeURIComponent(v.bestellnr)}" target="_blank" rel="noopener">bei eBay ›</a></div>` : ''}</td></tr>`).join('')}</table>`
      : '<div class="leer">In den letzten 30 Tagen nichts versendet</div>'}</div>`;
  zurueckVerbinden();
}

// Alle Preisvorschläge: offene oben, erledigte (angenommen, abgelehnt, Gegenangebot …) darunter
function angeboteDetail() {
  const alle = S.daten.nachrichten.filter(n => n.angebot).sort((a, b) => b.datum.localeCompare(a.datum));
  const offen = alle.filter(n => n.status === 'neu'), fertig = alle.filter(n => n.status !== 'neu');
  const zeile = n => { const e = n.erledigt || n.angebot.erledigt; return `<tr data-angebot="${esc(n.id)}" style="cursor:pointer"><td>${titelZelle(n.angebot.titel || n.betreff, bildVon({ itemId: n.angebot.itemId, titel: n.angebot.titel }), `${esc(n.kaeufer)} · ${zeit(n.datum)}${e ? ` · <span class="${/abgelehnt|abgelaufen|zurück/i.test(e) ? '' : 'gruen-text'}">${esc(e)}</span>` : ''}`)}</td>
    <td class="zahl"><b>${euro(n.angebot.preis)}${n.angebot.menge > 1 ? ' ×' + n.angebot.menge : ''}</b>${n.angebot.sofort ? `<div class="hinweis">statt ${euro(n.angebot.sofort)}</div>` : ''}</td></tr>`; };
  $inhalt.innerHTML = `${zurueckKnopf()}
    <h2 style="margin-top:12px">Preisvorschläge</h2>
    ${S.daten.angebotFehler ? `<div class="abruf-info warn">⚠️ <b>Gerade nicht geladen.</b> Neue Preisvorschläge können fehlen, schau bitte auch bei eBay nach.<br><small>${esc(S.daten.angebotFehler)}</small></div>` : ''}
    <div class="karte"><h3>Offen (${offen.length})</h3>${offen.length ? `<table>${offen.map(zeile).join('')}</table>` : '<div class="leer">Keine offenen Preisvorschläge</div>'}</div>
    <div class="karte"><h3>Erledigt (${fertig.length})</h3>${fertig.length ? `<table>${fertig.map(zeile).join('')}</table>` : '<div class="leer">Noch keine</div>'}</div>
    <p class="hinweis">Erledigte bleiben 30 Tage sichtbar. Hast du selbst ein Angebot verschickt und der Käufer antwortet mit einem anderen Preis, zeigt eBay das nur bei eBay.</p>`;
  zurueckVerbinden();
  $inhalt.querySelectorAll('[data-angebot]').forEach(z => z.onclick = () => { offenesDetail = null; tab = 'nachrichten'; offeneNachricht = z.dataset.angebot; zeichnen(); window.scrollTo(0, 0); });
}

function nachrichtenDetail() {
  const l = kundenChats(S.daten.nachrichten).filter(c => c.ungelesen);
  $inhalt.innerHTML = `${zurueckKnopf()}
    <h2 style="margin-top:12px">Neue Nachrichten (${l.length})</h2>
    ${l.length ? l.map(chatKnopf).join('') : '<div class="karte"><div class="leer">Keine neuen Nachrichten – alles beantwortet ✓</div></div>'}`;
  zurueckVerbinden();
  $inhalt.querySelectorAll('.nachr').forEach(b => b.onclick = () => { offenesDetail = null; tab = 'nachrichten'; offeneNachricht = b.dataset.id; zeichnen(); window.scrollTo(0, 0); });
}

function bestandDetail() {
  const l = niedrig().sort((a, b) => (a.bestand - a.mindest) - (b.bestand - b.mindest));
  const grenze = heute(); grenze.setDate(grenze.getDate() - 29); grenze.setHours(0, 0, 0, 0);
  $inhalt.innerHTML = `${zurueckKnopf()}
    <h2 style="margin-top:12px">Wenig Bestand (${l.length})</h2>
    ${l.length ? `<div class="artikel-liste">${l.map(a => {
        const verkauft = S.daten.verkaeufe.filter(v => v.sku === a.sku && new Date(v.datum) >= grenze).reduce((s, v) => s + v.menge, 0);
        const proTag = verkauft / 30;
        const tage = proTag ? Math.floor(a.bestand / proTag) : null;
        const reicht = a.bestand === 0 ? 'ausverkauft' : tage !== null ? `reicht ~${tage} Tage` : 'kein Verkauf';
        const menge = Math.max(a.mindest * 2 - a.bestand, Math.ceil(proTag * 30) - a.bestand, 1);
        return `<div class="art knapp">
          <div class="art-oben">
            ${a.bild ? `<img class="art-bild" src="${esc(a.bild)}" alt="" loading="lazy">` : '<div class="art-bild leer-bild">📦</div>'}
            <div class="art-text"><div class="art-titel">${esc(a.titel)}</div>
              <div class="art-meta"><b>${euro(a.preis)}</b> · <span class="${a.bestand === 0 || (tage !== null && tage < 7) ? 'rot-text' : 'gelb-text'}">${reicht}</span></div></div>
            <div class="art-bestand">${live() ? `<button data-nach="${a.id}">${a.bestand}<small>Stück ✎</small></button>` : `<button disabled>${a.bestand}<small>Stück</small></button>`}</div>
          </div>
          <div class="art-werte">
            <div><small>Mindest</small><b>${a.mindest}</b></div>
            <div><small>Verkauft 30 T.</small><b>${verkauft}</b></div>
            <div class="nachbestellen"><small>Nachbestellen</small><b>${menge} Stk.</b></div>
          </div></div>`; }).join('')}</div>` : '<div class="karte"><div class="leer">Alle Artikel ausreichend auf Lager ✓</div></div>'}
    <p class="hinweis">Nachbestell-Menge = Vorschlag für ca. 30 Tage</p>
    <button class="btn ghost" id="zum-bestand">Ganzen Bestand anzeigen</button>`;
  zurueckVerbinden();
  $inhalt.querySelectorAll('[data-nach]').forEach(b => b.onclick = () => bestandAendern(b.dataset.nach));
  document.getElementById('zum-bestand').onclick = () => { blattVorbereiten('b:alle'); offenesDetail = 'b:alle'; tab = 'bestand'; zeichnen(); window.scrollTo(0, 0); };
}

// Eingestellten Artikel als Vorlage: neues Angebot mit Titel, Beschreibung, Kategorie, Merkmalen, Preis, Varianten (und Fotos)
// umbau = true: aus einem Angebot ohne Varianten ein neues mit Varianten machen (das alte wird danach auf Wunsch beendet)
async function alsVorlage(aid, umbau) {
  const a = S.daten.artikel.find(x => x.id === aid); if (!a) return;
  const offen = S.angebot && (S.angebot.titel || angebotBilder.length);
  dialog(`<h3>${umbau ? '🎨 Auf Varianten umstellen' : '📋 Als Vorlage nehmen'}</h3><p class="hinweis" style="margin-top:0">${esc(a.titel)}</p>
    ${umbau ? `<p>1. Die App bereitet ein <b>neues Angebot</b> mit allen Angaben vor.<br>2. Du trägst die Varianten ein, z. B. Farben, und stellst es ein.<br>3. Danach fragt die App, ob das alte Angebot beendet werden soll.</p>
    <p class="hinweis">Das neue Angebot startet bei eBay ohne die bisherigen Verkaufszahlen und Beobachter.${bearb && bearb.id === aid && bearb.neu && bearbAenderungen().text.length ? ' Deine nicht gespeicherten Änderungen werden nicht übernommen.' : ''}</p>` : `<p>Ein <b>neues Angebot</b> wird mit Titel, Beschreibung, Kategorie, Merkmalen, Preis und Varianten vorbereitet. Du änderst nur, was anders ist. Bei eBay wird erst etwas eingestellt, wenn du es bestätigst.</p>`}
    <label style="display:flex;gap:8px;align-items:center;color:var(--text)"><input type="checkbox" name="fotos" checked style="width:auto"> Fotos mitnehmen</label>
    ${offen ? '<p class="hinweis" style="color:var(--rot)">Achtung: Dein angefangenes Angebot wird dabei ersetzt.</p>' : ''}
    <div class="zeile rechts" style="margin-top:14px"><button class="btn ghost" value="nein" formnovalidate>Abbrechen</button><button class="btn" value="ja">${umbau ? 'Weiter' : 'Vorlage laden'}</button></div>`,
  async f => {
    toast('Lade Artikel von eBay …');
    let v;
    try {
      v = live() ? await api('/api/vorlage', { itemId: a.id, fotos: !!f.fotos })
        : { titel: a.titel, beschreibung: '<p>' + esc(a.titel) + '</p>', kategorie: { id: '', name: '' }, zustand: '1000', preis: a.preis, menge: 1, sku: '', merkmale: [], varNamen: [], varianten: [], fotos: [] };
    } catch (e) { return toast('Vorlage nicht geladen: ' + e.message); }
    const A = leeresAngebot();
    Object.assign(A, { titel: v.titel || '', beschreibung: htmlSauber(v.beschreibung || ''), kategorie: v.kategorie?.id || '', kategorien: v.kategorie?.id ? [v.kategorie] : [],
      zustand: v.zustand || '1000', preis: v.preis ? String(v.preis) : '', menge: 1, kiMerkmale: v.merkmale || [], merkmale: [], angaben: v.titel || '', ...(paketGanz(v.paket) ? { paket: v.paket } : {}) });
    if ((v.varianten || []).length > 1 && v.varNamen?.length) {
      const liste = v.varianten.map(z => ({ w0: z.werte[0] || '', w1: z.werte[1] || '', preis: String(z.preis || v.preis || ''), menge: String(z.menge || 1), sku: '', aus: false }));
      A.varianten = { an: true, namen: [v.varNamen[0], v.varNamen[1] || ''], liste, fotos: {} };
      A.varianten.werte = [0, 1].map(i => [...new Set(liste.map(z => String(i ? z.w1 : z.w0).trim()).filter(Boolean))]);
    }
    if (umbau) { A.ersetzt = { id: a.id, titel: a.titel }; A.varianten = { an: true, namen: ['Farbe', ''], werte: [[], []], fotos: {}, liste: [] }; }
    S.angebot = A; autoStand = null;
    angebotBilder = (v.fotos || []).map(b => ({ b64: b.b64, typ: b.typ, vorschau: `data:${b.typ};base64,${b.b64}`, ebayUrl: null }));
    speichern(); bilderMerken();
    offenesDetail = null; tab = 'anbieten'; zeichnen(); window.scrollTo(0, 0);
    if (A.kategorie) merkmaleLaden().then(() => { if (tab === 'anbieten') anbieten(); }).catch(() => {});
    if (umbau) { document.querySelector('.vari-box')?.scrollIntoView({ block: 'center' }); return toast('Jetzt die Varianten eintragen, z. B. Schwarz, Weiß'); }
    toast(`Vorlage geladen${v.fotos?.length ? ` mit ${v.fotos.length} Foto${v.fotos.length === 1 ? '' : 's'}` : ''} – bitte anpassen`);
  });
}

// Nach Nachbestellung: Bestand bei eBay ändern (Zugang dazuzählen oder neuen Wert setzen)
function bestandAendern(aid, dazu) {
  const a = S.daten.artikel.find(x => x.id === aid);
  if (!a) return;
  if ((a.varianten || []).length) return variantenBestandAendern(a);
  dialog(`<h3>Bestand ändern</h3><p class="hinweis">${esc(a.titel)}<br>Aktuell bei eBay: <b>${a.bestand} Stück</b></p>
    <label>Neu eingetroffen (Stück dazu)</label><input name="dazu" type="number" min="0" placeholder="z. B. 20" value="${dazu > 0 ? dazu : ''}">
    <label>oder: neuer Bestand insgesamt</label><input name="neu" type="number" min="0" placeholder="${a.bestand}">
    <div class="zeile rechts" style="margin-top:14px"><button class="btn ghost" value="nein" formnovalidate>Abbrechen</button><button class="btn" value="ja">Bei eBay speichern</button></div>`,
  async f => {
    const menge = f.neu !== '' ? parseInt(f.neu, 10) : a.bestand + (parseInt(f.dazu, 10) || 0);
    if (!(menge >= 0) || menge === a.bestand) return toast('Keine Änderung');
    try {
      toast('Ändere Bestand bei eBay …');
      await api('/api/bestand', { itemId: a.id, menge });
      a.bestand = menge; speichern(); pruefeBestand(); if (tab === 'bestand') bestand();
      toast(`✓ Bestand bei eBay jetzt ${menge} Stück`);
    } catch (e) { toast('Nicht geändert: ' + e.message); }
  });
}

// Bestand bei Varianten-Angeboten: je Variante, mit Art.-Nr. einzeln, ohne Art.-Nr. zusammen über den Namen der Variante
function variantenBestandAendern(a) {
  const v = a.varianten;
  dialog(`<h3>Bestand ändern</h3><p class="hinweis">${esc(a.titel)}<br>Bei eBay insgesamt: <b>${a.bestand} Stück</b> in ${v.length} Varianten</p>
    <div class="preis-vari">${v.map((x, i) => `<label>${esc(x.werte || x.sku || 'Variante ' + (i + 1))} <span class="hinweis">(jetzt ${x.bestand})</span></label>${x.sku || x.werte ? `<div class="mit-einheit"><input name="v${i}" type="number" min="0" inputmode="numeric" value="${x.bestand}"><span>Stk.</span></div>` : '<p class="hinweis" style="margin:4px 0 8px">Nicht erkannt – bitte direkt bei eBay ändern</p>'}`).join('')}</div>
    <p style="margin:12px 0 0">Neu insgesamt: <b id="vb-summe">${a.bestand} Stück</b></p>
    <div class="zeile rechts" style="margin-top:14px"><button class="btn ghost" value="nein" formnovalidate>Abbrechen</button><button class="btn" value="ja">Bei eBay speichern</button></div>`,
  async f => {
    const neu = v.map((x, i) => ({ x, menge: f['v' + i] === undefined || f['v' + i] === '' ? null : parseInt(f['v' + i], 10) }))
      .filter(({ x, menge }) => (x.sku || x.werte) && menge !== null && menge >= 0 && menge !== x.bestand);
    if (!neu.length) return toast('Keine Änderung');
    toast('Ändere Bestand bei eBay …');
    let ok = 0; const fehler = [];
    const ohne = neu.filter(n => !n.x.sku);
    if (ohne.length) {
      try { await api('/api/bestand', { itemId: a.id, varianten: ohne.map(n => ({ werte: n.x.werte, menge: n.menge })) }); ohne.forEach(n => { n.x.bestand = n.menge; ok++; }); }
      catch (e) { ohne.forEach(n => fehler.push(n.x.werte + ': ' + e.message)); }
    }
    for (const { x, menge } of neu.filter(n => n.x.sku)) {
      try { await api('/api/bestand', { itemId: a.id, sku: x.sku, menge }); x.bestand = menge; ok++; }
      catch (e) { fehler.push((x.werte || x.sku) + ': ' + e.message); }
    }
    a.bestand = v.reduce((s, x) => s + x.bestand, 0); speichern(); pruefeBestand(); if (tab === 'bestand') bestand();
    toast(fehler.length ? `${ok} geändert, ${fehler.length} nicht: ${fehler[0]}` : `✓ ${ok} Variante${ok === 1 ? '' : 'n'} bei eBay geändert`);
  });
  const felder = [...document.querySelectorAll('#dialog .preis-vari input')];
  felder.forEach(el => el.oninput = () => { document.getElementById('vb-summe').textContent = v.reduce((s, x, i) => { const f = felder.find(y => y.name === 'v' + i); return s + (f && f.value !== '' ? Math.max(0, parseInt(f.value, 10) || 0) : x.bestand); }, 0) + ' Stück'; });
}
// Varianten eines Angebots als kleine Chips (ausverkaufte rot)
function variantenChips(a) {
  const v = a.varianten || []; if (!v.length) return '';
  const aus = v.filter(x => x.bestand === 0).length;
  return `<div class="art-vari"><span class="hinweis">${v.length} Varianten${aus ? ` · <span class="rot-text">${aus} ausverkauft</span>` : ''}:</span> ${v.map(x => `<span class="vari-chip${x.bestand === 0 ? ' aus' : x.bestand <= 1 ? ' knapp' : ''}">${esc(x.werte || x.sku || 'Variante')} <b>${x.bestand}</b></span>`).join('')}</div>`;
}
// Wie vollständig die Angebote von eBay geladen wurden
function artikelAbrufInfo() {
  const i = S.daten.artikelInfo; if (!live() || !i) return '';
  const wann = i.zeit ? ' · aktualisiert ' + vorZeit(Date.parse(i.zeit)) : '';
  if (i.unvollstaendig) return `<div class="abruf-info warn">⚠️ <b>Nicht alle Angebote geladen:</b> ${i.geladen} von ${i.gesamt}. ${esc(i.fehler || '')} Bestand und Warnungen können unvollständig sein.${wann}</div>`;
  return `<div class="abruf-info">✓ Alle ${i.geladen} aktiven Angebote von eBay geladen${wann}</div>`;
}
// Titel eines eingestellten Angebots ändern – geändert wird erst nach „Bei eBay speichern“. entwurf: Text nach einem Fehler wieder anbieten
function titelAendern(aid, entwurf) {
  const a = S.daten.artikel.find(x => x.id === aid); if (!a) return;
  dialog(`<h3>Titel ändern</h3><p class="hinweis" style="margin-top:0">Bisher: ${esc(a.titel)}</p>
    <label>Neuer Titel</label><textarea name="titel" id="t-neu" maxlength="80" required style="min-height:76px">${esc(entwurf ?? a.titel)}</textarea>
    <div class="zeile" style="justify-content:space-between;margin-top:6px"><button type="button" class="btn klein ki-knopf" id="t-ki">✨ KI-Vorschlag${kiPreis('titel')}</button><span class="hinweis" id="t-zahl"></span></div>
    <p class="hinweis" id="t-tipp"></p>
    <div class="zeile rechts" style="margin-top:14px"><button class="btn ghost" value="nein" formnovalidate>Abbrechen</button><button class="btn" value="ja">${live() ? 'Bei eBay speichern' : 'Speichern'}</button></div>`,
  async f => {
    const neu = String(f.titel || '').replace(/\s+/g, ' ').trim();
    if (neu === a.titel) return toast('Keine Änderung');
    if (neu.length < 5) { titelAendern(aid, neu); return toast('Der Titel ist zu kurz (mindestens 5 Zeichen)'); }
    try {
      if (live()) { toast('Ändere Titel bei eBay …'); await api('/api/titel-aendern', { itemId: a.id, titel: neu }); }
      const jetzt = S.daten.artikel.find(x => x.id === aid); if (jetzt) jetzt.titel = neu; // Liste kann inzwischen neu geladen sein
      speichern(); if (tab === 'bestand') bestand();
      toast(live() ? '✓ Titel bei eBay geändert' : '✓ Titel geändert (Demo)');
    } catch (e) { toast('Nicht geändert: ' + e.message); if (!document.getElementById('dialog').open) titelAendern(aid, neu); }
  });
  const ta = document.getElementById('t-neu'), ki = document.getElementById('t-ki'); if (!ta) return;
  const zaehlen = () => { document.getElementById('t-zahl').textContent = `${ta.value.length} / 80 Zeichen`; };
  ta.oninput = zaehlen; zaehlen();
  ki.onclick = async () => {
    ki.disabled = true; ki.textContent = '✨ Überlegt …';
    try {
      const e = await titelKi(a); if (!ta.isConnected) return;
      ta.value = e.titel; zaehlen(); document.getElementById('t-tipp').textContent = e.tipp || '';
    } catch (e) { toast('KI-Vorschlag fehlgeschlagen: ' + e.message); }
    ki.disabled = false; ki.innerHTML = '✨ KI-Vorschlag' + kiPreis('titel');
  };
}
// Preis eines eingestellten Angebots ändern – bei Varianten je Variante; geändert wird erst nach „Bei eBay speichern“
async function preisAendern(aid, vorschlag, danach) {
  const a = S.daten.artikel.find(x => x.id === aid);
  if (!a) return;
  if (rabattVon(a.id)) return toast('Hier läuft ein Rabatt – bitte zuerst beenden');
  let info;
  try { toast('Lade Preise von eBay …'); info = await api('/api/preise-laden', { itemId: a.id }); }
  catch (e) { return toast('Preise nicht geladen: ' + e.message); }
  const vari = info.varianten || [];
  const feld = (name, wert) => `<div class="mit-einheit"><input name="${name}" type="number" min="0.99" step="0.01" inputmode="decimal" value="${(+wert || 0).toFixed(2)}" required><span>€</span></div>`;
  dialog(`<h3>Preis ändern</h3><p class="hinweis">${esc(a.titel)}</p>
    ${vari.length ? `<div class="preis-vari"><span><button type="button" class="btn ghost klein" id="p-alle">Für alle übernehmen →</button></span>${feld('alle', '')}${vari.map((v, i) => `<label>${esc(v.werte.map(w => w.wert).join(' / ') || v.sku || 'Variante ' + (i + 1))} <span class="hinweis">(${v.bestand} Stück)</span></label>${feld('p' + i, v.preis)}`).join('')}</div>`
      : `<label>Neuer Preis (aktuell ${euro(info.preis || a.preis)})</label>${feld('preis', vorschlag ?? info.preis ?? a.preis)}`}
    <div class="zeile rechts" style="margin-top:14px"><button class="btn ghost" value="nein" formnovalidate>Abbrechen</button><button class="btn" value="ja">Bei eBay speichern</button></div>`,
  async f => {
    const zahl = w => Math.round(parseFloat(String(w).replace(',', '.')) * 100) / 100;
    let body, anzeige;
    if (vari.length) {
      const neu = vari.map((v, i) => ({ ...v, preis: zahl(f['p' + i]) }));
      const geaendert = neu.filter((v, i) => v.preis !== vari[i].preis);
      if (!geaendert.length) return toast('Keine Änderung');
      if (geaendert.some(v => !(v.preis >= 0.99))) return toast('Bitte Preise ab 0,99 € angeben');
      body = { itemId: a.id, varianten: geaendert };
      anzeige = Math.min(...neu.map(v => v.preis));
    } else {
      const preis = zahl(f.preis);
      if (!(preis >= 0.99)) return toast('Bitte einen Preis ab 0,99 € angeben');
      if (preis === (info.preis || a.preis)) return toast('Keine Änderung');
      body = { itemId: a.id, preis }; anzeige = preis;
    }
    try {
      toast('Ändere Preis bei eBay …');
      await api('/api/preis', body);
      a.preis = anzeige; speichern(); if (danach) danach(); else bestand();
      toast(vari.length ? `✓ ${body.varianten.length} Variante${body.varianten.length === 1 ? '' : 'n'} bei eBay geändert` : `✓ Preis bei eBay jetzt ${euro(anzeige)}`);
    } catch (e) { toast('Nicht geändert: ' + e.message); }
  });
  const pa = document.getElementById('p-alle');
  if (pa) pa.onclick = () => { const w = document.querySelector('#dialog [name="alle"]').value; if (!w) return; document.querySelectorAll('#dialog .preis-vari input:not([name="alle"])').forEach(i => i.value = w); };
  const alleFeld = document.querySelector('#dialog [name="alle"]'); if (alleFeld) { alleFeld.required = false; alleFeld.placeholder = 'Preis'; alleFeld.value = vorschlag != null ? vorschlag.toFixed(2) : ''; }
}

// Sortierung im Bestand: Spaltenkopf antippen (nochmal = umgekehrt). Standard: dringendste zuerst.
let bestandSort = { feld: 'dringend', auf: true };
const SORT_WERT = {
  dringend: a => a.bestand - a.mindest,
  titel: a => a.titel.toLowerCase(),
  sku: a => String(a.sku).toLowerCase(),
  bestand: a => a.bestand,
  mindest: a => a.mindest,
  ek: a => ekVon(a.sku),
  preis: a => a.preis,
  aufrufe: a => a.aufrufe ?? null,
  beobachter: a => a.beobachter ?? null,
};
// Schwaches Angebot: seit mind. 7 Tagen online und unter 10 Aufrufe in 30 Tagen
function schwach(a) {
  return typeof a.aufrufe === 'number' && a.aufrufe < 10 && (!a.seit || Date.now() - new Date(a.seit) > 7 * 864e5);
}
function aufrufeZeile(a) {
  if (typeof a.aufrufe !== 'number' && !a.beobachter && !a.interessenten) return '';
  const teile = [typeof a.aufrufe === 'number' ? `👁 ${a.aufrufe.toLocaleString('de-DE')} Aufrufe` : '', a.beobachter ? `★ ${a.beobachter} beobachten` : ''].filter(Boolean).join(' · ');
  return `<div class="hinweis" style="margin-top:3px">${teile}${schwach(a) ? ' <span class="tag gelb">kaum angeschaut</span>' : ''}</div>`
    + (a.interessenten ? `<button class="btn klein ghost" data-interessenten="${a.id}" style="margin-top:6px">💌 Angebot an Interessenten</button>` : '');
}
// Sonderangebot an alle, die den Artikel beobachten oder im Warenkorb haben (Rabatt selbst wählen)
function interessentenAngebot(aid) {
  const a = S.daten.artikel.find(x => x.id === aid);
  if (!a) return;
  dialog(`<h3>💌 Angebot an Interessenten</h3>
    <p class="hinweis">${esc(a.titel)}<br>Geht an alle, die den Artikel <b>beobachten oder im Warenkorb</b> haben. Gilt 2 Tage.</p>
    <label>Rabatt in % (5–80)</label><input name="prozent" id="ia-prozent" type="number" min="5" max="80" step="1" value="10" required>
    <p class="hinweis" id="ia-preis" style="margin:6px 0 0"></p>
    <label>Nachricht (freiwillig)</label><textarea name="text" placeholder="z. B. Nur für kurze Zeit günstiger!"></textarea>
    <div class="zeile rechts" style="margin-top:14px"><button class="btn ghost" value="nein" formnovalidate>Abbrechen</button><button class="btn gruen" value="ja">Weiter …</button></div>`,
  f => {
    const p = Math.round(Number(f.prozent));
    if (!(p >= 5 && p <= 80)) return toast('Rabatt muss zwischen 5 und 80 % liegen');
    bestaetigen(`Angebot mit <b>${p} % Rabatt</b> (${euro(a.preis * (1 - p / 100))} statt ${euro(a.preis)}) an alle Interessenten von „${esc(a.titel)}“ senden?`, f.text || '', async () => {
      try {
        if (live()) { const r = await api('/api/interessenten-angebot', { itemId: a.id, prozent: p, text: f.text }); toast(`✓ Angebot an ${r.anzahl || 'die'} Interessenten gesendet`); }
        else toast('Demo: Im Live-Modus geht das Angebot jetzt an die Interessenten');
        a.interessenten = false; speichern(); zeichnen();
      } catch (e) { toast('Nicht gesendet: ' + e.message); }
    });
  });
  const inp = document.getElementById('ia-prozent'), vor = document.getElementById('ia-preis');
  const zeige = () => { const p = Number(inp.value); vor.textContent = p >= 5 && p <= 80 ? `Neuer Preis: ${euro(a.preis * (1 - p / 100))} statt ${euro(a.preis)}` : 'Bitte 5 bis 80 % eingeben'; };
  inp.oninput = zeige; zeige();
}
function aufrufeOeffnen() {
  if (!workerAdresse()) return toast('Bitte zuerst die Worker-Adresse eintragen');
  window.open(workerAdresse() + '/auth/login?key=' + encodeURIComponent(S.einst.appSchluessel), '_blank');
}
function bestandSortiert() {
  const f = SORT_WERT[bestandSort.feld] || SORT_WERT.dringend, r = bestandSort.auf ? 1 : -1;
  return [...S.daten.artikel].sort((a, b) => {
    const x = f(a), y = f(b);
    if (x === null || x === '') return 1; // ohne Wert (z. B. EK fehlt) immer ans Ende
    if (y === null || y === '') return -1;
    return (typeof x === 'string' ? x.localeCompare(y, 'de', { numeric: true }) : x - y) * r;
  });
}
function sortKopf(feld, name, cls = '') {
  const aktiv = bestandSort.feld === feld;
  return `<th class="${cls} sortierbar${aktiv ? ' aktiv' : ''}" data-sort="${feld}">${name}<span class="pfeil">${aktiv ? (bestandSort.auf ? '▲' : '▼') : '↕'}</span></th>`;
}

// Filter über die Kacheln: alle | wenig (wenig Bestand) | schwach (kaum angeschaut)
// Bestand: Startseite zeigt nur Kacheln, jede öffnet ihre eigene Seite („Blatt“). offenesDetail = 'b:…' ist ein Blatt, sonst die Artikel-Nr. in „Bearbeiten“.
const BLATT = { 'b:alle': 'Artikel im Verkauf', 'b:lager': 'Stück auf Lager', 'b:wenig': 'Wenig Bestand', 'b:wert': 'Warenwert', 'b:schwach': 'Kaum angeschaut', 'b:einkauf': 'Einkäufe', 'b:beendet': 'Beendete Angebote', 'b:verpackung': 'Verpackung', 'b:rabatt': 'Rabatte', 'b:mehrere': 'Mehrere ändern' };
const bearbeitenOffen = () => tab === 'bestand' && !!offenesDetail && !BLATT[offenesDetail];
let bearbVon = null, sortVorher = null; // Blatt, aus dem „Bearbeiten“ geöffnet wurde · Sortierung vor „Kaum angeschaut“
function blattVorbereiten(b) {
  bestandSuche = '';
  if (b === 'b:schwach') { sortVorher = sortVorher || bestandSort; bestandSort = { feld: 'aufrufe', auf: true }; }
  else if (sortVorher) { bestandSort = sortVorher; sortVorher = null; }
}
// ---------- Artikel-Details (im Bestand antippen) ----------
async function artikelDetails(aid) {
  const a = S.daten.artikel.find(x => x.id === aid); if (!a) return;
  const k = kosten(), zeile = (n, w, extra = '') => `<tr><td>${n}</td><td class="zahl"${extra}>${w}</td></tr>`;
  const gehoert = v => (a.sku && v.sku === a.sku) || v.artikelNr === a.id || v.itemId === a.id;
  const vk = alleVerkaeufe().filter(gehoert).sort((x, y) => new Date(y.datum) - new Date(x.datum));
  const g30 = Date.now() - 30 * 864e5, vk30 = vk.filter(v => new Date(v.datum) >= g30);
  const stueck = l => l.reduce((s, v) => s + v.menge, 0), umsatz = l => l.reduce((s, v) => s + v.preis * v.menge + Number(v.versandEin || 0), 0);
  const gewinn = l => l.reduce((s, v) => s + gewinnVonVerkauf(v, k) - werbungVon(v), 0);
  const tage = a.seit ? Math.floor((Date.now() - new Date(a.seit)) / 864e5) : null;
  const rw = typeof reichweite === 'function' ? reichweite(a) : null;
  // Was bleibt pro Stück beim aktuellen Preis (Schätzung)
  const ek = ekVon(a.sku), probe = { preis: a.preis, menge: 1, sku: a.sku, versandEin: 0 };
  const geb = gebuehrVon(probe, k), verp = k.verp[a.sku] !== undefined ? Number(k.verp[a.sku]) : k.verpackung, etik = k.versandProPaket;
  const proStueck = a.preis - geb - (ek || 0) - verp - etik;
  const marge = a.preis ? Math.round(proStueck / a.preis * 100) : 0;
  const farbe = w => ` style="color:${w < 0 ? 'var(--rot)' : 'var(--gruen)'}"`;
  dialog(`<div class="ad-kopf gross">${a.bild ? `<img class="ad-bild" src="${esc(a.bild.replace(/s-l\d+\./, 's-l500.'))}" alt="" onerror="this.src='${esc(a.bild)}'">` : '<div class="ad-bild leer-bild">📦</div>'}
      <div><h3 style="margin:0 0 4px">${esc(a.titel)}</h3>
      <p class="hinweis" style="margin:0">${a.sku && a.sku !== a.id ? 'Art.-Nr. ' + esc(a.sku) + ' · ' : ''}${live() ? 'eBay-Nr. ' + esc(a.id) : 'Demo-Artikel'}</p></div></div>
    <div class="ad-werte">
      <div><small>Preis</small><b>${euro(a.preis)}</b></div>
      <div><small>Auf Lager</small><b class="${a.bestand <= a.mindest ? 'rot-text' : ''}">${a.bestand} Stk.</b></div>
      <div><small>Reicht noch</small><b>${a.bestand <= 0 ? 'leer' : rw === null ? '–' : '~' + rw + ' Tage'}</b></div>
      ${typeof a.aufrufe === 'number' ? `<div><small>Aufrufe</small><b>👁 ${a.aufrufe.toLocaleString('de-DE')}</b></div>` : ''}
      <div><small>Beobachter</small><b>★ ${a.beobachter || 0}</b></div>
      <div><small>Online seit</small><b>${tage === null ? '–' : tage + ' Tagen'}</b></div>
    </div>
    <div class="vd-liste">
    <h4 class="vari-h">📈 Verkäufe</h4>
    <table>${zeile('Letzte 30 Tage', `${stueck(vk30)} Stk. · ${euro(umsatz(vk30))}`)}
      ${zeile(live() && jahrDaten && heute().getMonth() > 3 ? 'Seit 1. Januar' : 'Insgesamt bekannt', `${stueck(vk)} Stk. · ${euro(umsatz(vk))}`)}
      ${vk.length ? zeile('Gewinn damit', `<b>${euro(gewinn(vk))}</b>`, farbe(gewinn(vk))) : ''}
      ${zeile('Letzter Verkauf', vk.length ? datum(vk[0].datum) : 'noch keiner')}</table>
    <h4 class="vari-h">💶 Pro Stück beim jetzigen Preis</h4>
    <table>${zeile('Verkaufspreis', euro(a.preis))}${zeile('eBay-Gebühr (geschätzt)', '− ' + euro(geb))}
      ${zeile('Einkauf' + (ek === null ? ' <span class="rot-text">(EK fehlt)</span>' : ''), '− ' + euro(ek || 0))}
      ${zeile('Versandetikett (geschätzt)', '− ' + euro(etik))}${zeile('Verpackung', '− ' + euro(verp))}
      ${zeile('<b>Bleibt dir</b>', `<b>${euro(proStueck)}</b>${ek !== null && a.preis ? ` <small>(${marge} %)</small>` : ''}`, farbe(proStueck))}</table>
    <div id="ad-varianten"></div>
    ${vk.length ? `<h4 class="vari-h">🧾 Letzte Verkäufe</h4>${vk.slice(0, 8).map(v => `<button type="button" class="ad-verkauf" data-advk="${esc(v.id)}"><span>${datum(v.datum)} · ${esc(v.kaeufer || 'Käufer')}${v.variante ? ' · ' + esc(v.variante) : ''}</span><b>${v.menge} × ${euro(v.preis)}</b></button>`).join('')}` : ''}
    </div>
    <div class="zeile" style="margin-top:12px;gap:8px;flex-wrap:wrap">
      ${live() ? '<button type="button" class="btn klein" id="ad-preis">💶 Preis</button><button type="button" class="btn klein ghost" id="ad-bestand">📦 Bestand</button>' : ''}
      <button type="button" class="btn klein ghost" id="ad-anzeige" data-anzeige="${a.id}">${anzeigeText2(a)}</button>
      <button type="button" class="btn klein ghost" id="ad-bearb">🛠 Bearbeiten</button>
      <button type="button" class="btn klein ghost" id="ad-vorlage">📋 Als Vorlage</button>
      ${live() ? `<a class="btn klein ghost" href="https://www.ebay.de/itm/${encodeURIComponent(a.id)}" target="_blank" rel="noopener">Bei eBay ↗</a>` : ''}
      <button class="btn" value="nein" style="margin-left:auto">Schließen</button></div>`);
  fotoFliegt();
  const zu = () => document.getElementById('dialog').close();
  const knopf = (id, f) => { const b = document.getElementById(id); if (b) b.onclick = () => { zu(); setTimeout(f, 50); }; };
  knopf('ad-preis', () => preisAendern(a.id)); knopf('ad-bestand', () => bestandAendern(a.id)); knopf('ad-vorlage', () => alsVorlage(a.id)); knopf('ad-bearb', () => bearbeitenOeffnen(a.id)); knopf('ad-anzeige', () => anzeigeAendern(a.id)); anzeigenLaden();
  document.querySelectorAll('[data-advk]').forEach(b => b.onclick = () => { zu(); setTimeout(() => verkaufDetails(b.dataset.advk), 50); });
  // Varianten (nur live, von eBay nachladen)
  if (live()) {
    const box = document.getElementById('ad-varianten');
    try {
      const info = await api('/api/preise-laden', { itemId: a.id });
      if (box && box.isConnected && info.varianten && info.varianten.length) box.innerHTML = `<h4 class="vari-h">🎨 Varianten</h4><table>${info.varianten.map(v => zeile(esc(v.werte.map(w => w.wert).join(' / ') || v.sku), `${v.bestand} Stk. · ${euro(v.preis)}`, v.bestand === 0 ? ' class="rot-text"' : '')).join('')}</table>`;
    } catch (e) {}
  }
}

// Kachel „Stück auf Lager“ bzw. „Warenwert“ antippen: Aufstellung je Artikel
function lagerUebersicht(art) {
  const alle = S.daten.artikel, wert = art === 'wert';
  const ekWert = a => (ekVon(a.sku) || 0) * a.bestand;
  const gesamtStk = alle.reduce((s, a) => s + a.bestand, 0), gesamtEk = alle.reduce((s, a) => s + ekWert(a), 0);
  const verkaufswert = alle.reduce((s, a) => s + a.preis * a.bestand, 0);
  const ohneEk = alle.filter(a => ekVon(a.sku) === null && a.bestand > 0);
  const liste = alle.filter(a => a.bestand > 0 && (!wert || ekVon(a.sku) !== null)).sort((x, y) => wert ? ekWert(y) - ekWert(x) : y.bestand - x.bestand);
  const max = Math.max(1, ...liste.map(a => wert ? ekWert(a) : a.bestand));
  const zeile = a => { const w = wert ? ekWert(a) : a.bestand;
    return `<button type="button" class="lu-zeile" data-ludetail="${esc(a.id)}">
      ${a.bild ? `<img src="${esc(a.bild)}" alt="" loading="lazy">` : '<span class="lu-leer">📦</span>'}
      <span class="lu-text"><span class="lu-titel">${esc(a.titel)}</span>
        <span class="lu-balken"><i style="width:${Math.max(3, w / max * 100)}%"></i></span>
        <small>${wert ? `${a.bestand} Stk. × ${euro(ekVon(a.sku))} EK` : `${euro(a.preis)} · ${Math.round(a.bestand / Math.max(1, gesamtStk) * 100)} % vom Lager`}</small></span>
      <b>${wert ? euro(w) : w + ' Stk.'}</b></button>`; };
  const leer = alle.filter(a => a.bestand === 0);
  $inhalt.innerHTML = `<button class="btn ghost klein" id="zurueck">‹ Bestand</button>
    <h2 style="margin-top:12px">${wert ? 'Warenwert' : 'Stück auf Lager'}</h2><div class="karte">
    <div class="ad-werte" style="grid-template-columns:repeat(${wert ? 3 : 3},1fr)">
      ${wert ? `<div><small>Einkaufswert</small><b>${euro(gesamtEk)}</b></div><div><small>Verkaufswert</small><b>${euro(verkaufswert)}</b></div><div><small>Möglicher Rohgewinn</small><b class="${verkaufswert - gesamtEk < 0 ? 'rot-text' : 'gruen-text'}">${euro(verkaufswert - gesamtEk)}</b></div>`
        : `<div><small>Stück gesamt</small><b>${gesamtStk.toLocaleString('de-DE')}</b></div><div><small>Artikel</small><b>${alle.length}</b></div><div><small>Ausverkauft</small><b class="${leer.length ? 'rot-text' : ''}">${leer.length}</b></div>`}
    </div>
    ${wert ? '<p class="hinweis" style="margin:4px 0 8px">Verkaufswert = alles zum jetzigen Preis verkauft, Rohgewinn = vor eBay-Gebühren und Versand.</p>' : ''}
    <div>
      ${liste.map(zeile).join('') || '<div class="leer">Nichts auf Lager</div>'}
      ${wert && ohneEk.length ? `<h4 class="vari-h">⚠️ Einkaufspreis fehlt (${ohneEk.length})</h4><p class="hinweis" style="margin:0 0 6px">Nicht im Warenwert enthalten – EK im Bestand eintragen.</p>${ohneEk.map(a => `<button type="button" class="lu-zeile" data-ludetail="${esc(a.id)}">${a.bild ? `<img src="${esc(a.bild)}" alt="" loading="lazy">` : '<span class="lu-leer">📦</span>'}<span class="lu-text"><span class="lu-titel">${esc(a.titel)}</span><small>${a.bestand} Stk.</small></span><b class="rot-text">EK ?</b></button>`).join('')}` : ''}
      ${!wert && leer.length ? `<h4 class="vari-h">Ausverkauft (${leer.length})</h4>${leer.map(a => `<button type="button" class="lu-zeile" data-ludetail="${esc(a.id)}">${a.bild ? `<img src="${esc(a.bild)}" alt="" loading="lazy">` : '<span class="lu-leer">📦</span>'}<span class="lu-text"><span class="lu-titel">${esc(a.titel)}</span></span><b class="rot-text">0 Stk.</b></button>`).join('')}` : ''}
    </div></div>`;
  zurueckVerbinden();
  $inhalt.querySelectorAll('[data-ludetail]').forEach(b => b.onclick = () => artikelDetails(b.dataset.ludetail));
}

// Startseite „Bestand“: nur die Kacheln
function bestandStart() {
  const alleArtikel = bestandSortiert();
  einkaufAuffrischen(); beendetLaden(); vpLaden();
  $inhalt.innerHTML = `
    <div class="zeile" style="justify-content:space-between"><h2>Bestand</h2>${!live() ? '<button class="btn klein" id="neu-artikel">+ Artikel</button>' : ''}</div>
    <div class="kacheln">
      <button class="kachel" data-blatt="b:alle"><div class="lbl">Artikel im Verkauf</div><div class="wert">${alleArtikel.length}</div><div class="lbl">verschiedene Angebote</div></button>
      <button class="kachel" data-blatt="b:lager"><div class="lbl">Stück auf Lager</div><div class="wert">${alleArtikel.reduce((s, a) => s + a.bestand, 0).toLocaleString('de-DE')}</div><div class="lbl">insgesamt</div></button>
      <button class="kachel ${niedrig().length ? 'warn' : ''}" data-blatt="b:wenig"><div class="lbl">Wenig Bestand</div><div class="wert">${niedrig().length}</div><div class="lbl">${alleArtikel.filter(a => a.bestand === 0).length} ausverkauft</div></button>
      <button class="kachel" data-blatt="b:wert"><div class="lbl">Warenwert (Einkauf)</div><div class="wert">${euro(alleArtikel.reduce((s, a) => s + (ekVon(a.sku) || 0) * a.bestand, 0))}</div><div class="lbl">${alleArtikel.filter(a => ekVon(a.sku) === null).length ? 'EK fehlt bei ' + alleArtikel.filter(a => ekVon(a.sku) === null).length : 'alle EK eingetragen'}</div></button>
      ${alleArtikel.some(a => typeof a.aufrufe === 'number') ? `<button class="kachel ${alleArtikel.filter(schwach).length ? 'warn' : ''}" data-blatt="b:schwach"><div class="lbl">Kaum angeschaut</div><div class="wert">${alleArtikel.filter(schwach).length}</div><div class="lbl">unter 10 Aufrufe / 30 Tage</div></button>` : ''}
      ${einkaufKachel()}
      ${beendetKachel()}
      ${verpackungKachel()}
    </div>
    ${artikelAbrufInfo()}
    ${live() && S.daten.aufrufeFehler === 'zugriff' ? '<div class="karte"><b>👁 Aufrufe anzeigen</b><p class="hinweis">Damit die App die Aufrufe deiner Angebote sehen darf, verbinde eBay einmal neu und stimme zu.</p><button class="btn" id="b-neu-verbinden">eBay neu verbinden</button></div>' : ''}
    ${rabattLeiste()}
    <p class="hinweis" style="text-align:center">Kachel antippen, um die Artikel zu sehen</p>`;
  $inhalt.querySelectorAll('[data-blatt]').forEach(b => b.onclick = () => { blattVorbereiten(b.dataset.blatt); kachelOeffnen(b, b.dataset.blatt); });
  rabattVerbinden();
  const bn = document.getElementById('b-neu-verbinden'); if (bn) bn.onclick = aufrufeOeffnen;
  const n = document.getElementById('neu-artikel'); if (n) n.onclick = neuerArtikel;
}

function bestand() {
  if (bearbeitenOffen()) return bearbeitenSeite();
  rabattDemo();
  if (!offenesDetail) return bestandStart();
  if (offenesDetail === 'b:einkauf') return einkaeufeSeite();
  if (offenesDetail === 'b:beendet') return beendetSeite();
  if (offenesDetail === 'b:verpackung') return verpackungSeite();
  if (offenesDetail === 'b:rabatt') return rabattSeite();
  if (offenesDetail === 'b:mehrere') return mehrfachSeite();
  if (offenesDetail === 'b:lager' || offenesDetail === 'b:wert') return lagerUebersicht(offenesDetail === 'b:wert' ? 'wert' : 'stueck');
  const alleArtikel = bestandSortiert(), blatt = offenesDetail;
  const l = blatt === 'b:wenig' ? alleArtikel.filter(a => a.bestand <= a.mindest) : blatt === 'b:schwach' ? alleArtikel.filter(schwach) : alleArtikel;
  $inhalt.innerHTML = `
    <button class="btn ghost klein" id="zurueck">‹ Bestand</button>
    <h2 style="margin-top:12px">${BLATT[blatt]} (${l.length})</h2>
    <div class="suche"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
      <input id="b-suche" type="search" placeholder="Artikel suchen (Name oder Art.-Nr.)" value="${esc(bestandSuche)}" autocomplete="off">
      <button id="b-suche-weg" class="${bestandSuche ? '' : 'hidden'}" title="Suche löschen">✕</button></div>
    <div class="zeile" style="justify-content:space-between;margin-bottom:8px">
      <p class="hinweis" id="b-treffer" style="margin:0"></p>
      <label style="margin:0;display:flex;align-items:center;gap:6px">Sortieren:
        <select id="b-sort" style="width:auto;padding:6px 30px 6px 10px;font-size:14px">
          ${[['dringend:1', 'Dringend zuerst'], ['titel:1', 'Name A–Z'], ['titel:0', 'Name Z–A'], ['bestand:1', 'Bestand ↑'], ['bestand:0', 'Bestand ↓'], ['ek:1', 'EK-Preis ↑'], ['ek:0', 'EK-Preis ↓'], ['preis:1', 'Verkaufspreis ↑'], ['preis:0', 'Verkaufspreis ↓'], ['mindest:1', 'Mindest ↑'], ['sku:1', 'Art.-Nr.'], ['aufrufe:1', 'Aufrufe ↑ (schwache zuerst)'], ['aufrufe:0', 'Aufrufe ↓'], ['beobachter:0', 'Beobachter ↓']]
            .map(([w, t]) => `<option value="${w}"${w === bestandSort.feld + ':' + (bestandSort.auf ? 1 : 0) ? ' selected' : ''}>${t}</option>`).join('')}
        </select></label>
    </div>
    ${rabattLeiste()}
    <p class="hinweis" id="an-zeile" style="margin:0 0 10px"></p>
    <button type="button" class="btn ghost" id="b-mehrere" style="width:100%;margin-bottom:10px">☑️ Mehrere auf einmal ändern</button>
    <div class="artikel-liste">
      ${l.map(a => { const knapp = a.bestand <= a.mindest; return `<div class="art${knapp ? ' knapp' : ''}" data-suche="${esc((a.titel + ' ' + a.sku + ' ' + a.id).toLowerCase())}">
        <div class="art-oben">
          ${a.bild ? `<img class="art-bild art-klick" data-detail="${a.id}" src="${esc(a.bild)}" alt="" loading="lazy">` : `<div class="art-bild leer-bild art-klick" data-detail="${a.id}">📦</div>`}
          <div class="art-text">
            <div class="art-titel art-klick" data-detail="${a.id}">${esc(a.titel)} <span class="art-mehr">›</span></div>
            <div class="art-meta">${live() ? `<button class="preis-knopf" data-preis="${a.id}" title="Preis ändern">${euro(a.preis)} ✎</button>` : `<b>${euro(a.preis)}</b>`}${rabattAlt(a)}${typeof a.aufrufe === 'number' ? ` · 👁 ${a.aufrufe.toLocaleString('de-DE')}` : ''}${a.beobachter ? ` · ★ ${a.beobachter}` : ''}${knapp ? ' · <span class="rot-text">nachbestellen</span>' : schwach(a) ? ' · <span class="gelb-text">kaum angeschaut</span>' : ''}${a.ohneSku ? ' · <span class="hinweis">ohne Art.-Nr.</span>' : ''}</div>
          </div>
          <div class="art-bestand">${live() ? `<button data-nach="${a.id}" title="Bestand ändern">${a.bestand}<small>Stück ✎</small></button>` : `<input class="mini" type="number" min="0" data-feld="bestand" data-id="${a.id}" value="${a.bestand}"><small>Stück</small>`}</div>
        </div>
        <div class="art-felder">
          <label>Mindest<input type="number" min="0" inputmode="numeric" data-feld="mindest" data-id="${a.id}" value="${a.mindest}"></label>
          <label>EK €<input type="number" min="0" step="0.01" inputmode="decimal" data-ek="${esc(a.sku)}" placeholder="?" value="${ekVon(a.sku) ?? ''}"></label>
          <label>Verp. €<input type="number" min="0" step="0.01" inputmode="decimal" data-verp="${esc(a.sku)}" placeholder="${String(kosten().verpackung).replace('.', ',')}" value="${kosten().verp[a.sku] ?? ''}"></label>
        </div>
        ${variantenChips(a)}${rabattZeile(a)}
        <div class="zeile" style="gap:6px;margin-top:8px"><button type="button" class="btn klein" data-bearb="${a.id}">🛠 Bearbeiten</button>${rabattKnopf(a)}${anzeigeKnopf(a)}<button type="button" class="btn klein ghost" data-titel="${a.id}">✎ Titel</button>${a.interessenten ? `<button class="btn klein ghost" data-interessenten="${a.id}">💌 Angebot an Interessenten</button>` : ''}<button class="btn klein ghost" data-vorlage="${a.id}" title="Neues Angebot mit diesen Angaben anlegen">📋 Als Vorlage</button></div>
      </div>`; }).join('')}
      ${l.length ? '' : `<div class="karte"><div class="leer">${blatt === 'b:wenig' ? 'Alle Artikel ausreichend auf Lager ✓' : 'Keine Artikel'}</div></div>`}
    </div>
    <p class="hinweis">EK = was dich ein Stück kostet · Verp. = Verpackung pro Verkauf (leer = Standard)${live() ? ' · Stückzahl antippen zum Ändern bei eBay' : ''}</p>`;
  $inhalt.querySelectorAll('[data-nach]').forEach(b => b.onclick = () => bestandAendern(b.dataset.nach));
  $inhalt.querySelectorAll('[data-preis]').forEach(b => b.onclick = () => preisAendern(b.dataset.preis));
  $inhalt.querySelectorAll('[data-titel]').forEach(b => b.onclick = () => titelAendern(b.dataset.titel));
  $inhalt.querySelectorAll('[data-bearb]').forEach(b => b.onclick = () => bearbeitenOeffnen(b.dataset.bearb));
  $inhalt.querySelectorAll('[data-vorlage]').forEach(b => b.onclick = () => alsVorlage(b.dataset.vorlage));
  $inhalt.querySelectorAll('[data-detail]').forEach(b => b.onclick = () => artikelDetails(b.dataset.detail));
  rabattVerbinden(); anzeigenVerbinden();
  zurueckVerbinden();
  $inhalt.querySelectorAll('[data-interessenten]').forEach(b => b.onclick = () => interessentenAngebot(b.dataset.interessenten));
  $inhalt.querySelectorAll('input[data-feld]').forEach(inp => inp.onchange = () => {
    const a = S.daten.artikel.find(x => x.id === inp.dataset.id);
    a[inp.dataset.feld] = Math.max(0, parseInt(inp.value, 10) || 0);
    if (inp.dataset.feld === 'mindest') { S.mindestLive[a.sku] = a.mindest; einstGeaendert('mindest:' + a.sku); }
    speichern(); pruefeBestand(); bestand();
  });
  $inhalt.querySelectorAll('input[data-ek]').forEach(inp => inp.onchange = () => {
    const w = String(inp.value).trim().replace(',', '.');
    kosten().ek[inp.dataset.ek] = w === '' ? '' : Math.max(0, parseFloat(w) || 0);
    kostenGeaendert('ek:' + inp.dataset.ek);
  });
  $inhalt.querySelectorAll('input[data-verp]').forEach(inp => inp.onchange = () => {
    const w = String(inp.value).trim().replace(',', '.'), k = kosten();
    if (w === '') delete k.verp[inp.dataset.verp]; else k.verp[inp.dataset.verp] = Math.max(0, parseFloat(w) || 0);
    kostenGeaendert('verp:' + inp.dataset.verp);
  });
  document.getElementById('b-mehrere').onclick = () => { mfWahl.clear(); offenesDetail = 'b:mehrere'; zeichnen(); window.scrollTo(0, 0); };
  const such = document.getElementById('b-suche'), weg = document.getElementById('b-suche-weg');
  such.oninput = () => { bestandSuche = such.value; bestandFiltern(); };
  weg.onclick = () => { such.value = ''; bestandSuche = ''; bestandFiltern(); such.focus(); };
  $inhalt.querySelectorAll('th[data-sort]').forEach(th => th.onclick = () => {
    const f = th.dataset.sort;
    bestandSort = bestandSort.feld === f ? { feld: f, auf: !bestandSort.auf } : { feld: f, auf: true };
    bestand();
  });
  document.getElementById('b-sort').onchange = ev => { const [f, a] = ev.target.value.split(':'); bestandSort = { feld: f, auf: a === '1' }; bestand(); };
  bestandFiltern();
}

// Suche im Bestand: Zeilen nur ein-/ausblenden, damit das Suchfeld beim Tippen den Fokus behält.
let bestandSuche = '';
function bestandFiltern() {
  const woerter = bestandSuche.toLowerCase().split(/\s+/).filter(Boolean);
  let treffer = 0;
  $inhalt.querySelectorAll('[data-suche]').forEach(tr => {
    const passt = woerter.every(w => tr.dataset.suche.includes(w));
    tr.classList.toggle('hidden', !passt); if (passt) treffer++;
  });
  const t = document.getElementById('b-treffer');
  t.textContent = !woerter.length ? '' : treffer ? `${treffer} Treffer` : 'Kein Artikel gefunden';
  document.getElementById('b-suche-weg').classList.toggle('hidden', !bestandSuche);
}

// ---------- Anbieten: neuen Artikel bei eBay einstellen ----------
const ZUSTAENDE = [['1000', 'Neu'], ['1500', 'Neu: Sonstige'], ['3000', 'Gebraucht'], ['7000', 'Als Ersatzteil / defekt']];
let angebotBilder = []; // { b64, typ, vorschau, ebayUrl } – liegt zusätzlich in IndexedDB, damit Fotos nach dem Schließen der App erhalten bleiben

// ---------- Fotos des Angebots dauerhaft speichern (IndexedDB – localStorage ist dafür zu klein) ----------
function bilderDb() {
  return new Promise((ok, fehler) => {
    const r = indexedDB.open('shopcockpit-bilder', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('daten');
    r.onsuccess = () => ok(r.result); r.onerror = () => fehler(r.error);
  });
}
let bilderStand = '', bilderTimer = null;
const bilderZeichen = () => angebotBilder.map(b => (b.b64 || '').length + ':' + (b.ebayUrl || '') + ':' + (b.b64 || '').slice(-16)).join('|');
function bilderMerken() {
  clearTimeout(bilderTimer);
  bilderTimer = setTimeout(async () => {
    const z = bilderZeichen();
    if (z === bilderStand) return;
    try {
      const db = await bilderDb();
      const t = db.transaction('daten', 'readwrite');
      t.objectStore('daten').put(angebotBilder.map(b => Object.fromEntries(Object.entries(b).filter(([, v]) => v == null || ['string', 'number', 'boolean'].includes(typeof v)))), 'angebot');
      await new Promise((ok, f) => { t.oncomplete = ok; t.onerror = () => f(t.error); });
      bilderStand = z; db.close();
    } catch (e) { console.warn('Fotos nicht gespeichert', e); }
  }, 400);
}
async function bilderLaden() {
  try {
    const db = await bilderDb();
    const l = await new Promise((ok, f) => { const r = db.transaction('daten').objectStore('daten').get('angebot'); r.onsuccess = () => ok(r.result); r.onerror = () => f(r.error); });
    db.close();
    if (Array.isArray(l) && l.length && !angebotBilder.length) {
      angebotBilder = l; bilderStand = bilderZeichen();
      if (tab === 'anbieten') zeichnen();
    }
  } catch (e) { console.warn('Fotos nicht geladen', e); }
}
let richtlinien = null, richtlinienLeer = null; // Leer-Ergebnis nur zum Anzeigen (wird nicht gemerkt)
let beschrOffen = false, katSuche = false; // nur im Speicher: aufgeklappte Felder beim Anbieten
function leeresAngebot() {
  return { angaben: '', zustand: '1000', preis: '', menge: 1, sku: '', plz: S.einst.plz || (S.angebot && S.angebot.plz) || '', titel: '', beschreibung: '',
    kategorie: '', kategorien: [], merkmale: [], kiMerkmale: [], versand: '', ruecknahme: '', zahlung: '', geprueft: null, ...(S.einst.stilAus ? { stilAn: false } : {}) };
}

// Nur harmlose Formatierung in der Beschreibung zulassen
function htmlSauber(html) {
  const doc = new DOMParser().parseFromString('<div>' + String(html || '') + '</div>', 'text/html');
  const erlaubt = new Set(['P', 'UL', 'OL', 'LI', 'B', 'STRONG', 'I', 'EM', 'BR', 'H3', 'H4']);
  const reinigen = el => [...el.childNodes].forEach(k => {
    if (k.nodeType === 3) return;
    if (k.nodeType !== 1 || ['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'TEMPLATE'].includes(k.tagName)) return k.remove();
    reinigen(k);
    if (!erlaubt.has(k.tagName)) { k.replaceWith(...k.childNodes); return; }
    [...k.attributes].forEach(a => k.removeAttribute(a.name));
  });
  const wurzel = doc.body.firstChild; reinigen(wurzel);
  return wurzel.innerHTML;
}

// Foto verkleinern (max. 1600 px) und als JPEG vorbereiten
function fotoLaden(datei) {
  return new Promise((ok, fehler) => {
    const img = new Image(), u = URL.createObjectURL(datei);
    img.onload = () => {
      const f = Math.min(1, 1600 / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * f); c.height = Math.round(img.height * f);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u);
      const d = c.toDataURL('image/jpeg', 0.85);
      ok({ b64: d.split(',')[1], typ: 'image/jpeg', vorschau: d, ebayUrl: null });
    };
    img.onerror = () => { URL.revokeObjectURL(u); fehler(new Error('Foto konnte nicht gelesen werden')); };
    img.src = u;
  });
}

async function richtlinienLaden() {
  if (richtlinien) return richtlinien;
  if (!live()) richtlinien = {
    versand: [{ id: 'd1', name: 'DHL Paket (Demo)', standard: true }, { id: 'd2', name: 'Warensendung (Demo)', standard: false }],
    ruecknahme: [{ id: 'd3', name: '30 Tage Rücknahme (Demo)', standard: true }],
    zahlung: [{ id: 'd4', name: 'eBay-Zahlungsabwicklung (Demo)', standard: true }] };
  else {
    const r = await api('/api/richtlinien');
    // Leer = nicht merken, damit „Neu laden“ wirklich neu bei eBay fragt
    if (!(r.versand.length && r.ruecknahme.length && r.zahlung.length)) { richtlinien = null; richtlinienLeer = r; return r; }
    richtlinienLeer = null;
    richtlinien = r;
  }
  return richtlinien;
}

// Ohne Geschäftsrichtlinien: Versand & Rücknahme direkt im Angebot (gilt für alle Artikel, wird gemerkt)
let versandListe = null;
function vd() { return S.einst.versandDirekt || (S.einst.versandDirekt = { dienst: '', kosten: '', tage: '1', rueckgabe: '30', rueckPorto: 'Buyer' }); }
const ohneRichtlinien = () => { const R = richtlinien || richtlinienLeer; return !!R && !(R.versand.length && R.ruecknahme.length && R.zahlung.length); };
// Abholung je Artikel: 'aus', 'auch' (zusätzlich zum Versand) oder 'nur' (kein Versand). „auch“ wird für neue Artikel gemerkt.
const ABHOLUNG = [['aus', 'Keine Abholung'], ['auch', 'Versand und Abholung'], ['nur', 'Nur Abholung, kein Versand']];
const abholung = A => ohneRichtlinien() ? A.abholung || S.einst.abholung || 'aus' : 'aus';
async function versandListeLaden() {
  if (versandListe) return versandListe;
  versandListe = !live() ? [{ code: 'DE_DHLPaket', name: 'DHL Paket (Demo)' }, { code: 'DE_HermesPaket', name: 'Hermes Paket (Demo)' }, { code: 'DE_DeutschePostBrief', name: 'Deutsche Post Brief (Demo)' }, { code: 'DE_DHLPackchen', name: 'DHL Päckchen (Demo)' }, { code: 'DE_DeutschePostWarensendung', name: 'Deutsche Post Warensendung (Demo)' }, { code: 'DE_DPD', name: 'DPD (Demo)' }, { code: 'DE_GLS', name: 'GLS (Demo)' }]
    : await api('/api/versandarten');
  return versandListe;
}
function versandDirektForm(teil) {
  const v = vd(), L = versandListe;
  if (teil === 'versand') return `<div class="raster2">
      <div><label for="vd-dienst">Versandservice</label>${L ? `<select id="vd-dienst"><option value="">– bitte wählen –</option>${L.filter(s => s.code !== 'DE_Pickup').map(s => `<option value="${esc(s.code)}" ${s.code === v.dienst ? 'selected' : ''}>${esc(mitPreis(s, S.angebot?.paket))}</option>`).join('')}</select><p class="hinweis" id="gw-dienst" style="margin:6px 0 0"></p>` : '<p class="hinweis" id="vd-laedt">Lade Versandarten von eBay …</p>'}</div>
      <div><label for="vd-kosten">Versandkosten für Käufer (€, 0 = kostenlos)</label><input id="vd-kosten" type="number" min="0" step="0.01" inputmode="decimal" value="${esc(v.kosten)}" placeholder="z. B. 4,99"></div></div>
    <p class="hinweis" style="margin:8px 0 0">Versandservice und Kosten gelten für alle Artikel und werden gemerkt, die Größe nur für diesen. Preise der Dienste: online bezahlt, innerhalb Deutschlands. Bei eBay kann es etwas abweichen.</p>`;
  return `<div class="raster2">
      <div><label for="vd-tage">Bearbeitungszeit (Werktage)</label><select id="vd-tage">${['1', '2', '3', '5'].map(t => `<option ${t === String(v.tage) ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div><label for="vd-rueck">Rücknahme</label><select id="vd-rueck">${[['14', '14 Tage'], ['30', '30 Tage'], ['60', '60 Tage'], ['keine', 'Keine Rücknahme']].map(([w, t]) => `<option value="${w}" ${w === String(v.rueckgabe) ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      ${v.rueckgabe === 'keine' ? '' : `<div><label for="vd-porto">Rückversand zahlt</label><select id="vd-porto"><option value="Buyer" ${v.rueckPorto !== 'Seller' ? 'selected' : ''}>Käufer</option><option value="Seller" ${v.rueckPorto === 'Seller' ? 'selected' : ''}>Ich (Verkäufer)</option></select></div>`}
    </div>
    <p class="hinweis" style="margin:8px 0 0">Bezahlt wird über eBay. Gewerbliche Verkäufer müssen eine Rücknahme anbieten (Widerrufsrecht). Gilt für alle Artikel und wird gemerkt.</p>`;
}
function versandDirektVerbinden() {
  const v = vd(), $ = i => document.getElementById(i);
  const setz = (id, k, neuZeichnen) => { const el = $(id); if (el) el[el.tagName === 'INPUT' ? 'oninput' : 'onchange'] = () => { v[k] = el.value; if (S.angebot) S.angebot.geprueft = null; speichern(); if (neuZeichnen) anbieten(); }; };
  setz('vd-dienst', 'dienst'); setz('vd-kosten', 'kosten'); $('vd-dienst')?.addEventListener('change', () => dienstHinweis(S.angebot)); $('vd-kosten')?.addEventListener('change', () => dienstHinweis(S.angebot)); setz('vd-tage', 'tage'); setz('vd-rueck', 'rueckgabe', true); setz('vd-porto', 'rueckPorto');
  if ($('vd-laedt')) versandListeLaden().then(() => { if (tab === 'anbieten') anbieten(); }).catch(e => { const s = $('vd-laedt'); if (s) s.textContent = 'Versandarten nicht geladen: ' + e.message; });
}

// Einstellgebühr aufgeschlüsselt, z. B. „(Angebotsgebühr 0,50 €)“
const gebuehrAufteilung = g => (g.gebuehren || []).length ? ` <span class="hinweis">(${g.gebuehren.map(f => esc(f.name) + ' ' + euro(f.betrag)).join(' + ')})</span>` : '';
// „Anbieten“ ist aufgebaut wie die Zusammenfassung in der eBay-App: je Bereich Haken, Überschrift, Stift und die Werte darunter
// Mit Versandrichtlinien steht die Abholung in der Richtlinie bei eBay – hier anzeigen und ggf. eine passende anbieten
function abholungRichtlinie(A, R) {
  const p = R.versand.find(x => x.id === A.versand) || {}, andere = p.abholung ? [] : R.versand.filter(x => x.abholung);
  return `<p class="hinweis" style="margin:0">Die Abholung steht in deiner Versandrichtlinie bei eBay${p.name ? ` („${esc(p.name)}“)` : ''}.${p.abholung ? '' : andere.length ? ' Diese Richtlinien erlauben Abholung:' : ' Zum Einschalten dort „Abholung“ anhaken.'}</p>
    ${andere.map(x => `<button type="button" class="btn ghost klein" style="margin-top:8px" data-abh="${esc(x.id)}">${esc(x.name)} nehmen</button>`).join(' ')}`;
}
// Produktsicherheit (EU): Hersteller und – wenn der nicht in der EU sitzt – die verantwortliche Person in der EU
const SI_FELDER = [['name', 'Firma', 100], ['strasse', 'Straße und Nr.', 180], ['plz', 'PLZ', 9], ['ort', 'Ort', 64], ['land', 'Land', 2], ['mail', 'E-Mail', 180]];
const SI_LAENDER = [['CN', 'China'], ['HK', 'Hongkong'], ['TW', 'Taiwan'], ['US', 'USA'], ['GB', 'Großbritannien'], ['TR', 'Türkei'], ['CH', 'Schweiz'], ['JP', 'Japan'], ['KR', 'Südkorea'], ['IN', 'Indien'], ['VN', 'Vietnam']];
const EU_LAENDER = [['DE', 'Deutschland'], ['AT', 'Österreich'], ['BE', 'Belgien'], ['BG', 'Bulgarien'], ['HR', 'Kroatien'], ['CY', 'Zypern'], ['CZ', 'Tschechien'], ['DK', 'Dänemark'], ['EE', 'Estland'], ['FI', 'Finnland'], ['FR', 'Frankreich'], ['GR', 'Griechenland'], ['HU', 'Ungarn'], ['IE', 'Irland'], ['IT', 'Italien'], ['LV', 'Lettland'], ['LT', 'Litauen'], ['LU', 'Luxemburg'], ['MT', 'Malta'], ['NL', 'Niederlande'], ['PL', 'Polen'], ['PT', 'Portugal'], ['RO', 'Rumänien'], ['SK', 'Slowakei'], ['SI', 'Slowenien'], ['ES', 'Spanien'], ['SE', 'Schweden']];
const landName = c => [...EU_LAENDER, ...SI_LAENDER].find(l => l[0] === c)?.[1] || c || '';
function sicherheitStand(A) {
  const s = A.sicherheit || {}, m = s.hersteller || {}, p = s.person || {};
  const leer = o => !SI_FELDER.some(([k]) => k !== 'land' && String(o[k] || '').trim()), voll = o => SI_FELDER.every(([k]) => String(o[k] || '').trim());
  const eu = EU_LAENDER.some(l => l[0] === m.land), personNoetig = !leer(m) && !!m.land && !eu;
  return { m, p, eu, personNoetig, leer: leer(m) && (eu || leer(p)), ok: voll(m) && (!personNoetig || voll(p)) };
}
function sicherheitForm(A) {
  const s = sicherheitStand(A), block = (art, o, laender) => `<div class="raster2">${SI_FELDER.map(([k, n, max]) => `<div><label for="si-${art}-${k}">${n}</label>${k === 'land'
    ? `<select id="si-${art}-land" data-si="${art}:land"><option value="">– wählen –</option>${laender.map(([c, l]) => `<option value="${c}" ${c === o.land ? 'selected' : ''}>${l}</option>`).join('')}</select>`
    : `<input id="si-${art}-${k}" data-si="${art}:${k}" maxlength="${max}" ${k === 'mail' ? 'type="email" autocapitalize="off"' : ''} value="${esc(o[k] || '')}">`}</div>`).join('')}</div>`;
  return `${s.leer && S.einst.sicherheit ? `<button type="button" class="btn ghost klein" id="si-letzte" style="margin-bottom:8px">↩︎ Letzte nehmen: ${esc(S.einst.sicherheit.hersteller?.name || '')}</button>` : ''}
    <b>Hersteller</b>${block('hersteller', s.m, [EU_LAENDER[0], ...SI_LAENDER, ...EU_LAENDER.slice(1)])}
    ${s.eu ? '' : `<b style="display:block;margin-top:16px">Verantwortlich in der EU</b><p class="hinweis" style="margin:2px 0 0">Nötig, wenn der Hersteller nicht in der EU sitzt.</p>${block('person', s.p, EU_LAENDER)}`}
    <p class="hinweis" style="margin:10px 0 0">Steht im Angebot für alle sichtbar. In manchen Kategorien verlangt eBay die Angaben.</p>`;
}
// ---------- Anzeige: Fenster direkt nach dem Einstellen ----------
// Basis-Strategie: Tarif in % vom Verkauf inkl. Versand, eBay erlaubt ab 2 %. Der übliche Tarif kommt von eBay, sobald der Artikel online ist.
const tarifText = t => String(t).replace('.', ',') + ' %';
const tarifZahl = w => Math.round((+String(w).replace(',', '.') || 0) * 10) / 10;
const tarifMax = u => u ? Math.min(100, Math.max(6, Math.ceil(u * 2))) : 20; // Ende des Reglers; mehr geht über das Zahlenfeld
// Empfohlener Bereich rund um den üblichen Tarif, den eBay meldet (eBay selbst gibt nur eine Zahl heraus)
const halbe = x => Math.round(x * 2) / 2;
const tarifBereich = u => { const von = Math.max(2, halbe(u * .85)); return [von, Math.min(100, Math.max(von + .5, halbe(u * 1.25)))]; };
const reglerBereich = u => u ? tarifBereich(u).map(x => (x - 2) / (tarifMax(u) - 2)) : [0, 0];
const sichtbar = (t, u) => t < tarifBereich(u)[0] ? 'Weniger Sichtbarkeit als empfohlen' : t > tarifBereich(u)[1] ? 'Mehr Sichtbarkeit als empfohlen' : 'Empfohlene Sichtbarkeit';
function anzeigeInhalt(z, u) {
  const t = tarifZahl(z.tarif), gut = t >= 2 && t <= 100;
  if (z.da?.dynamisch) return `<p>eBay stellt den Tarif für diesen Artikel automatisch ein. Ändern kannst du das nur bei eBay im Verkäufer-Cockpit unter Marketing.</p>${anzeigeEnde(z)}<div class="ab-knoepfe" style="margin-top:14px"><button type="button" class="btn ghost" id="az-nein">Schließen</button></div>`;
  return `${z.da ? `<p class="az-jetzt">${z.da.status === 'pause' ? 'Kampagne pausiert, Tarif' : z.da.status === 'geplant' ? 'Geplant mit' : 'Läuft gerade mit'} <b>${tarifText(z.jetzt)}</b></p>` : ''}<div class="az-zahl"><button type="button" id="az-minus" aria-label="Weniger">−</button><label><input id="az-tarif" type="number" min="2" max="100" step="0.1" inputmode="decimal" aria-label="Anzeigentarif in Prozent" value="${esc(z.tarif)}"><span>%</span></label><button type="button" id="az-plus" aria-label="Mehr">+</button></div>
    <input id="az-regler" type="range" min="2" max="${tarifMax(u)}" step="0.1" aria-label="Anzeigentarif" value="${t || 2}" style="--von:${reglerBereich(u)[0]};--bis:${reglerBereich(u)[1]}">
    <div class="az-enden"><span>2 %</span><span id="az-sicht">${u && gut ? sichtbar(t, u) : ''}</span><span>${tarifMax(u)} %</span></div>
    <div class="ab-werte az-werte">${u ? `<div><span>Empfohlen</span><p><b>${tarifBereich(u).map(x => String(x).replace('.', ',')).join(' bis ')} %</b>${z.bestand ? '' : '<small>Dunkler Bereich auf dem Regler</small>'}</p></div>` : ''}<div><span>Üblicher Tarif</span><p>${z.laedt ? '⏳ Frage eBay …' : u ? `${tarifText(u)} <button type="button" class="link-knopf" id="az-ueblich" ${t === tarifZahl(u) ? 'hidden' : ''}>übernehmen</button>${z.bestand ? '' : '<small>In deiner Kategorie, laut eBay</small>'}` : `${z.fehler ? esc(z.fehler) : 'Noch keiner von eBay'} <button type="button" class="link-knopf" id="az-nochmal">Nochmal fragen</button>`}</p></div>
      ${z.empfohlen && !z.bestand ? '<div><span>eBay rät</span><p>Artikel bewerben</p></div>' : ''}
      <div><span>Gebühr</span><p id="az-text">${anzeigeText(z)}</p></div>${z.bestand ? `<div><span>Bleibt dir</span><p id="az-bleibt">${anzeigeBleibt(z)}</p></div>` : ''}</div>
    <p class="hinweis" style="margin:12px 0 0">Du zahlst nur bei einem Verkauf, wenn in den 30 Tagen davor jemand auf die Anzeige getippt hat. Das muss nicht der Käufer selbst sein.${z.da ? ' Es gilt der Tarif, der beim Verkauf eingestellt ist.' : ''}</p>
    <p id="az-fehler" style="color:var(--rot)${z.nein ? '' : ';display:none'}">${esc(z.nein || '')}</p>
    <div class="ab-knoepfe" style="margin-top:14px${z.endeFrage ? ';display:none' : ''}"><button type="button" class="btn" id="az-los" ${gut && !z.sendet && t !== z.jetzt ? '' : 'disabled'}>${z.sendet ? '⏳ Moment …' : anzeigeLos(z, t, gut)}</button><button type="button" class="btn ghost" id="az-nein">${z.bestand ? 'Abbrechen' : 'Ohne Anzeige'}</button></div>${anzeigeEnde(z)}`;
}
const anzeigeLos = (z, t, gut) => z.da ? (gut && t === z.jetzt ? 'Tarif unverändert' : `Auf ${gut ? tarifText(t) : '…'} ändern`) : `Mit ${gut ? tarifText(t) : '…'} bewerben`;
const anzeigeEnde = z => !z.da ? '' : z.endeFrage ? `<div class="az-ende"><p>Anzeige wirklich beenden? Der Artikel bleibt online, wird aber nicht mehr beworben.</p><div class="ab-knoepfe"><button type="button" class="btn" id="az-ende-ja" ${z.sendet ? 'disabled' : ''}>Ja, beenden</button><button type="button" class="btn ghost" id="az-ende-nein">Weiter laufen lassen</button></div></div>`
  : `<button type="button" class="link-knopf az-endknopf" id="az-ende" ${z.sendet ? 'disabled' : ''}>Anzeige beenden</button>`;
function anzeigeBleibt(z) {
  if (z.bleibt === null || z.bleibt === undefined) return '<small>Trag den EK ein, dann siehst du es hier.</small>';
  const t = tarifZahl(z.tarif), b = z.bleibt - z.preis * (t >= 2 && t <= 100 ? t : 0) / 100;
  return `<b${b < 0 ? ' style="color:var(--rot)"' : ''}>${b < 0 ? 'Verlust: ' : ''}${euro(Math.abs(b))}</b><small>Ohne Anzeige ${euro(z.bleibt)}</small>`;
}
function anzeigeText(z) {
  const t = tarifZahl(z.tarif);
  if (!(t >= 2 && t <= 100)) return 'eBay erlaubt 2 bis 100 %.';
  return z.preis ? `${z.vari ? 'Ab etwa' : 'Etwa'} <b>${euro((z.preis + z.porto) * t / 100)}</b><small>Je Verkauf über die Anzeige, ${z.bestand ? 'plus Anteil vom Versand' : 'zusätzlich zur normalen Gebühr'}</small>` : `${tarifText(t)} vom Verkaufsbetrag`;
}
// o.bestand = aus dem Bestand geöffnet: vorhandenen Tarif ändern (o.da, o.jetzt), neu bewerben oder beenden
function anzeigeFenster(oben = '', o = S.anzeigeOffen) {
  if (!o) return;
  const z = { preis: o.preis, porto: o.porto, tarif: o.jetzt || 5, selbst: !!o.jetzt, laedt: true, bestand: o.bestand, da: o.da, jetzt: o.jetzt || 0, bleibt: o.bleibt, vari: o.vari }; let u = 0;
  dialog(`${oben || `<h3>📣 Artikel bewerben</h3><p>„${esc(o.titel)}“</p>`}<div id="az">${anzeigeInhalt(z, u)}</div>`);
  const box = () => document.getElementById('az');
  const ende = () => { if (S.anzeigeOffen && (!o.bestand || S.anzeigeOffen.id === o.id)) { S.anzeigeOffen = null; speichern(); } if (tab === 'anbieten') anbieten(); };
  const merken = neu => { if (anzeigen.liste) { if (neu) anzeigen.liste[o.id] = neu; else delete anzeigen.liste[o.id]; } anzeigenZeigen(); };
  const malen = () => {
    const el = box(); if (!el) return;
    el.innerHTML = anzeigeInhalt(z, u);
    const $ = i => document.getElementById(i);
    const zu = () => document.getElementById('dialog').close();
    if ($('az-ende')) $('az-ende').onclick = () => { z.endeFrage = true; malen(); $('az-ende-ja').scrollIntoView({ block: 'nearest' }); };
    if ($('az-ende-nein')) $('az-ende-nein').onclick = () => { z.endeFrage = false; malen(); };
    if ($('az-ende-ja')) $('az-ende-ja').onclick = async () => {
      z.sendet = true; z.nein = ''; malen();
      try { if (live()) await api('/api/anzeige-ende', { itemId: o.id }); else await new Promise(r => setTimeout(r, 500)); }
      catch (e) { z.sendet = false; z.nein = 'Nicht beendet: ' + e.message; malen(); if (!$('az-fehler')) toast(z.nein); return; }
      merken(null); if (box()) zu(); toast('✓ Anzeige beendet');
    };
    if (z.da?.dynamisch) { $('az-nein').onclick = zu; return; }
    const neu = (w, von) => { z.tarif = w; z.selbst = true; const t = tarifZahl(w), gut = t >= 2 && t <= 100;
      if (von !== 'zahl') $('az-tarif').value = t; if (von !== 'regler') $('az-regler').value = t;
      $('az-text').innerHTML = anzeigeText(z); $('az-sicht').textContent = u && gut ? sichtbar(t, u) : ''; if ($('az-ueblich')) $('az-ueblich').hidden = t === tarifZahl(u);
      if ($('az-bleibt')) $('az-bleibt').innerHTML = anzeigeBleibt(z);
      $('az-los').disabled = !gut || t === z.jetzt; $('az-los').textContent = anzeigeLos(z, t, gut); };
    $('az-regler').oninput = e => neu(+e.target.value, 'regler');
    $('az-minus').onclick = () => neu(Math.max(2, tarifZahl(tarifZahl(z.tarif) - .1)));
    $('az-plus').onclick = () => neu(Math.min(100, Math.max(2, tarifZahl(tarifZahl(z.tarif) + .1))));
    if ($('az-ueblich')) $('az-ueblich').onclick = () => neu(Math.max(2, tarifZahl(u)));
    $('az-tarif').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } }; // Enter soll das Fenster nicht schließen
    $('az-tarif').oninput = e => neu(e.target.value, 'zahl');
    if ($('az-nochmal')) $('az-nochmal').onclick = fragen;
    $('az-nein').onclick = () => { if (!o.bestand) ende(); zu(); };
    $('az-los').onclick = async () => {
      const t = tarifZahl(z.tarif); z.sendet = true; z.nein = ''; malen();
      try { if (live()) await api('/api/anzeige', { itemId: o.id, tarif: t }); else await new Promise(r => setTimeout(r, 500)); }
      catch (e) { z.sendet = false; z.nein = 'Hat nicht geklappt: ' + e.message; return malen(); }
      ende(); merken({ tarif: t, status: z.da?.status || 'laeuft' });
      if (o.bestand) { if (box()) zu(); return toast(z.da ? `✓ Anzeigentarif ist jetzt ${tarifText(t)}` : `✓ Anzeige läuft mit ${tarifText(t)}`); }
      if (box()) box().innerHTML = `<p>✅ Anzeige läuft mit <b>${tarifText(t)}</b>.</p><p class="hinweis">Ändern oder beenden kannst du sie im Bestand beim Artikel mit „📣“.</p><div class="ab-knoepfe"><button class="btn" value="ok">Fertig</button></div>`;
    };
  };
  // Ein ganz neuer Artikel ist bei eBay manchmal erst nach ein paar Sekunden bekannt → bis zu 3-mal fragen
  const fragen = async () => {
    if (z.da?.dynamisch) return malen();
    z.laedt = true; z.fehler = ''; malen();
    for (let i = 0; i < (o.bestand ? 1 : 3); i++) {
      if (i) await new Promise(r => setTimeout(r, 4000));
      if (i && !box()) return;
      try { const r = live() ? await api('/api/anzeige-tarif', { itemId: o.id }) : { tarif: 6.5, empfohlen: true }; u = +r.tarif || 0; z.empfohlen = !!r.empfohlen; z.fehler = ''; }
      catch (e) { z.fehler = 'Üblicher Tarif nicht geladen: ' + e.message; break; }
      if (u) break;
    }
    z.laedt = false; if (u && !z.selbst) z.tarif = Math.max(2, tarifZahl(u)); if (!z.sendet && box() && document.getElementById('az-los')) malen();
  };
  const warten = () => box() ? fragen() : setTimeout(warten, 40); // Fenster öffnet nach der Schließ-Animation des vorigen
  warten();
}
const abOffen = new Set(); // Bereiche, die gerade bearbeitet werden (nur im Speicher)
function angebotStand(A, R) {
  extrasStand(A); if (!A.werbung) A.werbung = leereWerbung();
  const vari = variAn(A), V = vari ? variNorm(A) : null, akt = vari ? variAktiv(V) : [], v = vd(), eu = w => +String(w).replace(',', '.');
  const richtl = R && R.versand.length && R.ruecknahme.length && R.zahlung.length, name = (l, i) => l.find(p => p.id === i)?.name || '';
  const kat = A.kategorien.find(k => k.id === A.kategorie), voll = A.merkmale.filter(m => String(m.wert || '').trim()), offen = A.merkmale.filter(m => m.pflicht && !String(m.wert || '').trim());
  const text = new DOMParser().parseFromString(A.beschreibung || '', 'text/html').body.textContent.replace(/\s+/g, ' ').trim();
  const preise = akt.map(z => +z.preis || 0).filter(Boolean), stueck = akt.reduce((s, z) => s + (+z.menge || 0), 0);
  const variOk = !vari || (akt.length > 1 && akt.every(z => +z.preis > 0 && String(z.w0).trim() && (!variZwei(V) || String(z.w1).trim())) && stueck > 0);
  const dienst = (versandListe || []).find(s => s.code === v.dienst)?.name || v.dienst, kostenDa = String(v.kosten).trim() !== '' && eu(v.kosten) >= 0;
  const kostet = dienstKostet(gewaehlterPreis(A)), si = sicherheitStand(A), abh = abholung(A), ki = angebotBilder.filter(b => b.ki).length, serie = angebotBilder.filter(b => b.serie).length;
  return [
    { k: 'bilder', frei: true, name: 'KI-Bilder & Werbebilder', ok: true, zeilen: [['KI-Szenen', S.einst.kiAus ? 'Aus' : ki ? ki + (ki === 1 ? ' Bild' : ' Bilder') : 'An', S.einst.kiAus || ki ? '' : 'Noch keine erstellt'], ['Werbebilder', A.stilAn === false ? 'Aus' : serie ? serie + (serie === 1 ? ' Bild' : ' Bilder') : 'An', A.stilAn === false || serie ? '' : 'Noch nicht übernommen']] },
    { k: 'titel', name: 'Titel', ok: !!A.titel.trim(), zeilen: [['', A.titel.trim(), A.untertitel || ''], ...(A.sku && !vari ? [['Artikelnummer', A.sku]] : [])] },
    { k: 'kategorie', name: 'Kategorie', ok: !!A.kategorie, zeilen: [['', A.kategorie ? kat?.name || A.kategorie : '', kat?.pfad || '']] },
    { k: 'merkmale', name: 'Artikelmerkmale', ok: !!A.kategorie && !offen.length, zeilen: [...offen.map(m => [m.name, '']), ...voll.slice(0, 5).map(m => [m.name, String(m.wert)]), ...(voll.length > 5 ? [['', `+ ${voll.length - 5} weitere`]] : []), ...(offen.length || voll.length ? [] : [['', A.kategorie ? 'Keine angegeben' : '', A.kategorie ? '' : 'Zuerst Kategorie wählen']])] },
    { k: 'varianten', name: 'Varianten', ok: variOk, zeilen: vari ? [[V.namen.filter(Boolean).join(' / ') || 'Eigenschaft', akt.length ? `${akt.length} Varianten` : '', akt.slice(0, 6).map(z => [z.w0, z.w1].filter(Boolean).join(' / ')).join(', ') + (akt.length > 6 ? ' …' : '')]] : [['', 'Keine Varianten']] },
    { k: 'zustand', name: 'Artikelzustand', ok: !!A.zustand, zeilen: [['', ZUSTAENDE.find(z => z[0] === A.zustand)?.[1] || '', +A.zustand >= 1500 ? A.zustandText || '' : '']] },
    { k: 'beschreibung', name: 'Beschreibung', ok: !!text && !/\[[^\]]+\]/.test(A.beschreibung), zeilen: [['', text.length > 170 ? text.slice(0, 170).replace(/\s\S*$/, '') + ' …' : text]] },
    { k: 'preis', name: 'Preis', ok: vari ? variOk : +A.preis > 0 && +A.menge > 0 && !extrasFehler(A).length, zeilen: [['Angebotsformat', 'Sofort-Kaufen'],
      ['Artikelpreis', vari ? (preise.length ? (Math.min(...preise) === Math.max(...preise) ? '' : 'ab ') + euro(Math.min(...preise)) : '') : +A.preis > 0 ? euro(+A.preis) : ''], ['Stückzahl', vari ? (stueck ? String(stueck) : '') : +A.menge > 0 ? String(A.menge) : ''],
      ['Preisvorschläge', A.bo.an && !vari ? 'Erlaubt' : 'Aus', A.bo.an && !vari ? [+A.bo.annehmen ? 'Annehmen ab ' + euro(+A.bo.annehmen) : '', +A.bo.ablehnen ? 'Ablehnen unter ' + euro(+A.bo.ablehnen) : ''].filter(Boolean).join(' · ') : ''],
      ['Mengenrabatt', A.mr.an ? A.mr.stufen.map((s, i) => +s ? `${i + 2}${i === 2 ? '+' : ''} Stück −${+s} %` : '').filter(Boolean).join(', ') || 'Aus' : 'Aus']] },
    { k: 'abholung', name: 'Abholung', ok: !!R, zeilen: !R ? [['', 'Wird geladen …']] : richtl ? [['', { true: 'Käufer können den Artikel abholen', false: 'Keine Abholung' }[R.versand.find(p => p.id === A.versand)?.abholung] || 'Laut deiner Versandrichtlinie']]
      : abh === 'aus' ? [['', 'Keine Abholung']] : [['', abh === 'nur' ? 'Käufer holen den Artikel ab' : 'Käufer können den Artikel abholen'], ['Artikelstandort', A.plz, 'Im Angebot sichtbar']] },
    { k: 'versand', name: 'Versand', ok: !!R && (paketLeer(A.paket) || paketGanz(A.paket)) && (richtl ? !!A.versand : abh === 'nur' || (!!v.dienst && kostenDa)), zeilen: !R ? [['', 'Wird geladen …']] : abh === 'nur' ? [['', 'Kein Versand, nur Abholung']] : [...(richtl ? [['Service', name(R.versand, A.versand), kostet]] : [['Service', dienst, kostet], ['Versandkosten', !kostenDa ? '' : eu(v.kosten) ? euro(eu(v.kosten)) : 'Kostenlos für Käufer']]), ['Größe & Gewicht', paketLeer(A.paket) ? 'Keine Angabe' : paketText(A.paket)]] },
    { k: 'einstellungen', name: 'Einstellungen', ok: !!R && /^\d{5}$/.test(A.plz) && (!richtl || !!(A.ruecknahme && A.zahlung)), zeilen: [...(!R ? [] : richtl ? [['Zahlung', name(R.zahlung, A.zahlung)]] : [['Zahlung', 'Zahlungsabwicklung bei eBay'], ['Bearbeitungszeit', v.tage + (String(v.tage) === '1' ? ' Werktag' : ' Werktage')]]),
      ['Artikelstandort', A.plz ? 'Deutschland, ' + A.plz : ''], ...(!R ? [] : richtl ? [['Rücknahme', name(R.ruecknahme, A.ruecknahme)]] : [['Rücknahme', v.rueckgabe === 'keine' ? 'Keine Rücknahme' : `Innerhalb von ${v.rueckgabe} Tagen`, v.rueckgabe === 'keine' ? '' : (v.rueckPorto === 'Seller' ? 'Du zahlst' : 'Käufer zahlt') + ' Rückversand']])] },
    { k: 'sicherheit', frei: true, name: 'Produktsicherheit', ok: si.ok, zeilen: si.leer ? [['', 'Kein Hersteller angegeben', 'Bei neuer Ware in der EU meist Pflicht']] : [['Hersteller', String(si.m.name || '').trim(), landName(si.m.land)], ...(si.personNoetig ? [['Verantwortlich in der EU', String(si.p.name || '').trim(), landName(si.p.land)]] : []), ...(si.ok ? [] : [['Adresse', '']])] },
  ];
}
function anbieten() {
  bilderMerken();
  if (!S.angebot) S.angebot = leeresAngebot();
  const A = S.angebot;
  if (S.einst.plz) A.plz = S.einst.plz; // PLZ aus den Einstellungen gilt für alle Artikel
  const R = richtlinien || richtlinienLeer;
  const opt = (liste, gewaehlt) => liste.map(p => `<option value="${esc(p.id)}" ${p.id === gewaehlt ? 'selected' : ''}>${esc(p.name)}</option>`).join('');
  const abs = angebotStand(A, R), zaehlt = abs.filter(x => !x.frei), fertig = zaehlt.filter(x => x.ok).length + (angebotBilder.length ? 1 : 0);
  const richtl = R && R.versand.length && R.ruecknahme.length && R.zahlung.length;
  const form = {
    bilder: `${angebotBilder.some(b => !b.ki && !b.serie) ? kiSzenenBox(A) : '<p class="hinweis" style="margin:0 0 10px">Für KI-Bilder zuerst oben ein Foto hinzufügen.</p>'}${werbungKarte(A)}`,
    titel: `<label for="a-titel">Titel <span class="zaehlt" id="a-titel-z">${A.titel.length}/80</span></label>
      <input id="a-titel" maxlength="80" value="${esc(A.titel)}"><label for="a-untertitel">Untertitel (optional) <span class="zaehlt" id="a-unt-z">${(A.untertitel || '').length}/55</span></label><input id="a-untertitel" maxlength="55" value="${esc(A.untertitel || '')}"><p class="hinweis" style="margin:4px 0 0">Kostet bei eBay meist extra. Die Gebühr siehst du vor dem Einstellen.</p>${variAn(A) ? '' : `<label for="a-sku">Eigene Artikelnummer (optional)</label><input id="a-sku" value="${esc(A.sku)}">`}`,
    kategorie: `<label for="a-kat">Kategorie</label><select id="a-kat"><option value="">${A.kategorien.length ? "– Kategorie wählen –" : "– KI-Helfer nutzen oder unten suchen –"}</option>${A.kategorien.map(k => `<option value="${esc(k.id)}" ${k.id === A.kategorie ? 'selected' : ''}>${esc(k.name)}${k.pfad ? ' (' + esc(k.pfad) + ')' : ''}</option>`).join('')}</select>
      ${katSuche || !A.kategorien.length ? `<div class="zeile" style="margin-top:6px"><input id="a-kat-suche" placeholder="Kategorie suchen, z. B. Powerbank" style="flex:1"><button class="btn ghost klein" id="a-kat-los">Suchen</button></div>` : '<button class="link-knopf" id="a-kat-andere">🔍 Andere Kategorie suchen</button>'}`,
    merkmale: `${A.merkmale.length ? '' : '<p class="hinweis" style="margin:0">Kommen von eBay, sobald eine Kategorie gewählt ist.</p>'}<div id="a-merkmale">${A.merkmale.length ? `<div class="zeile" style="justify-content:space-between;"><label style="margin:0"><span class="hinweis">* = erforderlich</span></label>${merkmaleZaehler(A)}</div>
        <div class="zeile" style="margin:6px 0"><button class="btn ghost klein" id="a-mki">✨ Merkmale ausfüllen${kiPreis('merkmale')}</button><span class="hinweis" id="a-mki-status"></span></div><div class="raster2">${A.merkmale.map((m, i) => `<div>
        <label for="a-m${i}">${esc(m.name)}${m.pflicht ? ' *' : ''}</label>
        ${m.nurAuswahl ? `<select id="a-m${i}" data-merkmal="${i}"><option value=""></option>${m.werte.map(w => `<option ${w === m.wert ? 'selected' : ''}>${esc(w)}</option>`).join('')}</select>`
          : `<input id="a-m${i}" data-merkmal="${i}" value="${esc(m.wert || '')}" list="a-ml${i}"><datalist id="a-ml${i}">${m.werte.map(w => `<option value="${esc(w)}">`).join('')}</datalist>`}</div>`).join('')}</div>` : ''}</div>`,
    varianten: `<label class="vari-schalter" style="margin-top:0"><input type="checkbox" id="a-vari" ${variAn(A) ? 'checked' : ''}> Mehrere Varianten (z. B. Farben oder Größen)</label>
      ${variAn(A) ? variantenKarte(A) : ''}`,
    zustand: `<label for="a-zustand">Zustand</label><select id="a-zustand">${ZUSTAENDE.map(([v, n]) => `<option value="${v}" ${v === A.zustand ? 'selected' : ''}>${n}</option>`).join('')}</select>${+A.zustand >= 1500 ? `<label for="a-zustandtext">Zustandsbeschreibung (optional)</label><textarea id="a-zustandtext" maxlength="1000" style="min-height:70px" placeholder="z. B. leichte Kratzer an der Unterseite">${esc(A.zustandText || '')}</textarea>` : ''}`,
    beschreibung: `<div class="zeile" style="justify-content:space-between;align-items:flex-end;margin-top:14px"><label style="margin:0">Text</label><div class="zeile" style="gap:6px">${A.beschreibung ? '<button class="btn ghost klein" id="a-anpassen" title="Beschreibung an geänderte Merkmale, Varianten oder Stichworte anpassen">🔄 An Änderungen anpassen' + kiPreis('anpassen') + '</button>' : ''}<button class="btn ghost klein" id="a-beschr-knopf">${beschrOffen ? '✓ Fertig' : '✏️ Text ändern'}</button></div></div>
      ${A.beschreibung && A.datenGeaendert ? '<p class="hinweis" id="a-anpassen-hinweis" style="margin:4px 0 0;background:#fef3c7;color:#92400e;padding:6px 10px;border-radius:8px">Du hast Angaben geändert – tippe „🔄 An Änderungen anpassen“, damit die Beschreibung wieder stimmt.</p>' : ''}
      ${beschrOffen ? `<textarea id="a-beschr" style="min-height:160px;margin-top:6px">${esc(A.beschreibung)}</textarea>` : ''}
      <div id="a-vorschau-box">${A.beschreibung ? '' : '<p class="hinweis">Kommt vom KI-Helfer – oder selbst schreiben mit „✏️ Text ändern“.</p>'}<div class="vorschau-html${A.beschreibung ? '' : ' hidden'}" id="a-vorschau">${stilAktiv(A) ? beschreibungStil(A) : htmlSauber(A.beschreibung)}</div></div>`,
    preis: `${variAn(A) ? '<p class="hinweis" style="margin:0">Preis und Stückzahl stehen bei den Varianten.</p>' : `<div class="raster2"><div><label for="a-preis">Artikelpreis (€)</label><input id="a-preis" type="number" min="0" step="0.01" value="${esc(A.preis)}"></div>
        <div><label for="a-menge">Stückzahl</label><input id="a-menge" type="number" min="1" value="${esc(A.menge)}"></div></div>`}
      <div id="a-preisvorschlag">${preisVorschlagBox(A)}</div>${extrasKarte(A)}`,
    sicherheit: sicherheitForm(A),
    abholung: !R ? '' : richtl ? abholungRichtlinie(A, R) : `<label for="a-abholung">Abholung</label><select id="a-abholung">${ABHOLUNG.map(([w, n]) => `<option value="${w}" ${w === abholung(A) ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <p class="hinweis" style="margin:8px 0 0">Kostenlos für Käufer. Deine PLZ steht im Angebot.</p>`,
    versand: !R ? '<p class="hinweis" id="a-r-status">Lade deine Versand- und Rücknahme-Einstellungen von eBay …</p>' : groesseForm(A) + (richtl ? `<label for="a-versand">Versandservice</label><select id="a-versand">${opt(R.versand.map(p => ({ ...p, name: richtliniePreis(p, A.paket) })), A.versand)}</select><p class="hinweis" id="gw-dienst" style="margin:6px 0 0"></p>` : versandDirektForm('versand')),
    einstellungen: `${!R ? '' : richtl ? `<div class="raster2"><div><label for="a-zahl">Zahlungsmethoden</label><select id="a-zahl">${opt(R.zahlung, A.zahlung)}</select></div>
        <div><label for="a-rueck">Rücknahmebedingungen</label><select id="a-rueck">${opt(R.ruecknahme, A.ruecknahme)}</select></div></div>` : versandDirektForm('einstellungen')}
      <p class="hinweis" style="margin:10px 0 0">📍 Artikelstandort: PLZ <b>${esc(A.plz || '–')}</b> (ändern unter Einstellungen)</p>`,
  };
  const zeichen = ok => `<span class="ab-ok${ok ? ' an' : ''}">${ok ? '<svg viewBox="0 0 24 24"><path d="M6 12.5l4 4 8-9"/></svg>' : ''}</span>`;
  const abschnitt = x => { const auf = abOffen.has(x.k); return `<div class="karte ab" id="ab-${x.k}">
      <button type="button" class="ab-kopf" data-ab="${x.k}" aria-expanded="${auf}">${zeichen(x.ok)}<b>${x.name}</b>${auf ? '<span class="ab-fertig">Fertig</span>' : '<svg class="ab-stift" viewBox="0 0 24 24" aria-label="Bearbeiten"><path d="M4 20l1-4.5L16.5 4a1.8 1.8 0 012.6 0l.9.9a1.8 1.8 0 010 2.6L8.5 19z"/><path d="M14.5 6.5l3 3"/></svg>'}</button>
      ${auf ? '' : `<div class="ab-werte">${x.zeilen.map(([n, w, klein]) => `<div>${n ? `<span>${esc(n)}</span>` : ''}<p>${w ? esc(w) : '<i>Noch ausfüllen</i>'}${klein ? `<small>${esc(klein)}</small>` : ''}</p></div>`).join('')}</div>`}
      <div class="ab-form"${auf ? '' : ' hidden'}>${form[x.k]}</div></div>`; };
  $inhalt.innerHTML = `
    <div class="zeile" style="justify-content:space-between"><h2>Artikel anbieten</h2><button class="btn ghost klein" id="a-neu">Neu anfangen</button></div>
    <p class="hinweis">Aufgebaut wie bei eBay: Stift antippen zum Ändern. <b>${fertig} von ${zaehlt.length + 1}</b> Bereichen fertig.</p>
    ${A.ersetzt ? `<div class="karte"><b>🎨 Umstellung auf Varianten</b><p class="hinweis" style="margin:4px 0 0">Ersetzt „${esc(A.ersetzt.titel)}“. Trag unten bei „Varianten“ die Werte ein und stell das Angebot ein. Das alte läuft weiter, bis du es beendest.</p></div>` : ''}
    ${S.anzeigeOffen ? `<div class="karte" id="ao"><b>📣 „${esc(S.anzeigeOffen.titel)}“ ist noch nicht beworben</b><div class="zeile" style="margin-top:10px;gap:8px"><button class="btn klein" id="ao-los">Anzeigentarif wählen</button><button class="btn ghost klein" id="ao-weg">Nicht bewerben</button></div></div>` : ''}
    <div class="karte ab" id="ab-fotos"><div class="ab-kopf">${zeichen(angebotBilder.length)}<b>Fotos</b><span class="hinweis" style="margin-left:auto">${angebotBilder.length || ''}</span></div>
      <div class="fotos">${angebotBilder.map((b, i) => `<div class="foto"><img src="${b.vorschau}" alt=""><button data-foto-weg="${i}" title="Entfernen">✕</button>${i === 0 ? '<div class="erstes">Hauptfoto</div>' : b.ki ? `<div class="erstes" style="background:rgba(124,58,237,.85)">${imWerbebild(b) ? '🤖 im Werbebild' : '🤖 KI'}</div>` : b.serie ? '<div class="erstes" style="background:rgba(22,163,74,.85)">✨ Werbebild</div>' : ''}</div>`).join('')}
        ${angebotBilder.filter(b => !b.serie).length < 12 ? '<label class="foto-neu"><b>+</b>Foto<input type="file" id="a-fotos" accept="image/*" multiple hidden></label>' : ''}</div>
      <p class="hinweis">Das erste ist das Hauptfoto. <b>Reihenfolge ändern:</b> Foto gedrückt halten und ziehen.</p>
    </div>
    <div class="karte ab" id="ab-ki"><div class="ab-kopf"><span style="font-size:20px">✨</span><b>KI-Helfer</b></div>
      <label for="a-angaben">Stichworte (Marke, Modell, Besonderheiten, Mängel …)</label>
      <textarea id="a-angaben" style="min-height:80px" placeholder="z. B. Bluetooth-Kopfhörer Sony WH-1000XM4, schwarz, kaum benutzt, mit Etui und Kabel">${esc(A.angaben)}</textarea>
      <div class="zeile" style="margin-top:6px;gap:8px">${(() => { const hier = sprache.knopf === 'a-sprechen', l = hier && sprache.laeuft, w = hier && sprache.schreibt;
        return `<button type="button" class="btn ghost klein sprech-knopf${l ? ' an' : ''}" id="a-sprechen" ${w ? 'disabled' : ''}>${l ? '⏹ Fertig' : w ? '⏳ Moment …' : '🎤 Sprechen' + kiPreis('sprache')}</button><span class="hinweis" id="a-sprech-status" style="margin:0">${l ? '🔴 Aufnahme läuft …' : w ? 'Google schreibt ab …' : 'Einfach erzählen, was du verkaufst'}</span>`; })()}</div>
      <div class="zeile" style="margin-top:12px"><button class="btn" id="a-auto">🚀 Alles automatisch${kiPreis('angebot', 'merkmale')}</button><button class="btn ghost" id="a-ki">✨ Nur Text${kiPreis('angebot', 'merkmale')}</button></div>
      <span class="hinweis" id="a-ki-status"></span>
      <div id="auto-stand">${autoBox()}</div>
      <p class="hinweis" style="margin:6px 0 0">🚀 = Text, Preis, Versand und eBay-Prüfung in einem Rutsch. Eingestellt wird erst nach deinem OK.</p>
    </div>
    ${abs.map(abschnitt).join('')}

    <div class="karte" id="a-pruef">${A.geprueft ? `<h3>✅ Geprüft – eBay hat nichts zu beanstanden</h3>
      <p>Einstellgebühr: <b>${euro(A.geprueft.einstellgebuehr)}</b>${gebuehrAufteilung(A.geprueft)} <span class="hinweis">(Verkaufsprovision fällt erst beim Verkauf an)</span></p>
      ${A.geprueft.hinweise.length ? `<p class="hinweis">Hinweise von eBay: ${A.geprueft.hinweise.map(esc).join(' · ')}</p>` : ''}` : '<h3>Artikel einstellen</h3><p class="hinweis">eBay prüft vorher alles und zeigt dir die Gebühr.</p>'}
      <p id="a-fehler" class="hidden" style="color:var(--rot);font-size:14px"></p>
      <div class="ab-knoepfe"><button class="btn" id="a-einstellen">Bei eBay einstellen …</button><button class="btn ghost" id="a-ev">👁️ Vorschau</button></div>
    </div>`;
  $inhalt.querySelectorAll('[data-si]').forEach(el => el[el.tagName === 'SELECT' ? 'onchange' : 'oninput'] = () => {
    const [art, k] = el.dataset.si.split(':'); ((A.sicherheit ||= {})[art] ||= {})[k] = el.value; A.geprueft = null; speichern(); pruefKnopf(); if (k === 'land') anbieten();
  });
  const sl = document.getElementById('si-letzte'); if (sl) sl.onclick = () => { A.sicherheit = JSON.parse(JSON.stringify(S.einst.sicherheit)); A.geprueft = null; speichern(); anbieten(); };
  const ao = document.getElementById('ao-los'); if (ao) ao.onclick = () => anzeigeFenster();
  const aw = document.getElementById('ao-weg'); if (aw) aw.onclick = () => { S.anzeigeOffen = null; speichern(); anbieten(); };
  const ah = document.getElementById('a-abholung'); if (ah) ah.onchange = () => { A.abholung = ah.value; if (ah.value !== 'nur') S.einst.abholung = ah.value; A.geprueft = null; speichern(); anbieten(); };
  $inhalt.querySelectorAll('[data-abh]').forEach(b => b.onclick = () => { A.versand = b.dataset.abh; A.geprueft = null; speichern(); anbieten(); });
  $inhalt.querySelectorAll('[data-ab]').forEach(b => b.onclick = () => { const k = b.dataset.ab, auf = !abOffen.has(k); abOffen[auf ? 'add' : 'delete'](k); anbieten(); const el = document.getElementById('ab-' + k); if (el && el.getBoundingClientRect().top < 70) { el.scrollIntoView({ block: 'start' }); window.scrollBy(0, -80); } });
  anbietenVerbinden();
  if (ohneRichtlinien()) versandDirektVerbinden();
  if (R) groesseVerbinden(A, anbieten);
  const rn = document.getElementById('a-r-neu'); if (rn) rn.onclick = () => { richtlinienLeer = null; anbieten(); };
  if (!R) richtlinienLaden().then(r => {
    if (!A.versand) A.versand = (r.versand.find(p => p.standard) || r.versand[0] || {}).id || '';
    if (!A.ruecknahme) A.ruecknahme = (r.ruecknahme.find(p => p.standard) || r.ruecknahme[0] || {}).id || '';
    if (!A.zahlung) A.zahlung = (r.zahlung.find(p => p.standard) || r.zahlung[0] || {}).id || '';
    speichern(); if (tab === 'anbieten') anbieten();
  }).catch(e => { const s = document.getElementById('a-r-status'); if (s) s.textContent = 'Konnte nicht geladen werden: ' + e.message; });
}

// ---------- Verkaufs-Extras: Preisvorschläge + Mengenrabatt ----------
function extrasStand(A) {
  if (!A.bo) A.bo = { an: true, annehmen: '', ablehnen: '' };
  if (!A.mr) A.mr = { an: true, stufen: [5, 8, 10] };
}
var mrRecht = null, kiBilderOk = null;
function extrasKarte(A) {
  extrasStand(A);
  const vari = variAn(A), p = +A.preis || 0;
  if (live() && mrRecht === null) { mrRecht = 'laedt'; api('/api/status').then(r => { mrRecht = !!r.mengenrabattRecht; kiBilderOk = !!r.kiBilder; if (tab === 'anbieten' && (!mrRecht || !kiBilderOk)) anbieten(); }).catch(() => { mrRecht = true; }); }
  const vorschlag = f => p ? (Math.floor(p * f * 2) / 2).toFixed(2).replace('.', ',') : '';
  return `<div class="karte" id="extras"><h3>💡 Mehr verkaufen</h3>
    <label class="vari-schalter" style="margin-top:4px"><input type="checkbox" id="x-bo" ${A.bo.an && !vari ? 'checked' : ''} ${vari ? 'disabled' : ''}> Preisvorschläge erlauben</label>
    ${vari ? '<p class="hinweis">Bei Varianten erlaubt eBay keine Preisvorschläge.</p>' : A.bo.an ? `<div class="raster2">
      <div><label for="x-bo-an">Automatisch annehmen ab €</label><input id="x-bo-an" type="number" min="0" step="0.01" inputmode="decimal" value="${esc(A.bo.annehmen)}" placeholder="${vorschlag(0.93) ? 'z. B. ' + vorschlag(0.93) : 'leer = selbst entscheiden'}"></div>
      <div><label for="x-bo-ab">Automatisch ablehnen unter €</label><input id="x-bo-ab" type="number" min="0" step="0.01" inputmode="decimal" value="${esc(A.bo.ablehnen)}" placeholder="${vorschlag(0.8) ? 'z. B. ' + vorschlag(0.8) : 'leer = selbst entscheiden'}"></div></div>
      <p class="hinweis" style="margin:4px 0 0">Dazwischen entscheidest du selbst.</p>` : ''}
    <label class="vari-schalter"><input type="checkbox" id="x-mr" ${A.mr.an ? 'checked' : ''}> Mengenrabatt</label>
    ${A.mr.an ? `<div class="mr-stufen">${A.mr.stufen.map((s, i) => `<div><label>${i + 2}${i === 2 ? '+' : ''} Stück</label><div class="mit-einheit"><input data-mr="${i}" type="number" min="0" max="50" inputmode="numeric" value="${esc(s)}"><span>%</span></div></div>`).join('')}</div>
      <p class="hinweis" style="margin:4px 0 0">${p && !vari ? `Käufer zahlen z. B. bei 2 Stück je ${euro(p * (1 - (+A.mr.stufen[0] || 0) / 100))}. ` : ''}0 = Stufe weglassen.</p>
      ${mrRecht === false ? '<p class="hinweis" style="background:#fef3c7;color:#92400e;padding:8px 10px;border-radius:8px">Für Mengenrabatt braucht die App ein neues eBay-Recht: Einstellungen → „eBay-Konto verbinden“ einmal ausführen.</p>' : ''}` : ''}
  </div>`;
}
function extrasVerbinden(A) {
  extrasStand(A);
  const $ = id => document.getElementById(id), neu = (zeichnen) => { A.geprueft = null; speichern(); pruefKnopf(); if (zeichnen) anbieten(); };
  if ($('x-bo')) $('x-bo').onchange = e => { A.bo.an = e.target.checked; neu(true); };
  if ($('x-bo-an')) $('x-bo-an').oninput = e => { A.bo.annehmen = e.target.value; neu(); };
  if ($('x-bo-ab')) $('x-bo-ab').oninput = e => { A.bo.ablehnen = e.target.value; neu(); };
  if ($('x-mr')) $('x-mr').onchange = e => { A.mr.an = e.target.checked; neu(true); };
  document.querySelectorAll('[data-mr]').forEach(el => el.oninput = () => { A.mr.stufen[+el.dataset.mr] = el.value; neu(); });
}
function extrasFehler(A) {
  extrasStand(A);
  const f = [], p = +A.preis || 0;
  if (A.bo.an && !variAn(A)) {
    const an = +A.bo.annehmen || 0, ab = +A.bo.ablehnen || 0;
    if (an && an >= p) f.push('„Annehmen ab“ muss unter dem Preis liegen');
    if (ab && (ab >= p || (an && ab >= an))) f.push('„Ablehnen unter“ muss kleiner sein als Preis und „Annehmen ab“');
  }
  return f;
}

// ---------- Artikelmerkmale: Zähler + KI füllt aus ----------
function merkmaleZaehler(A) {
  const n = A.merkmale.length, v = A.merkmale.filter(m => String(m.wert || '').trim()).length;
  const farbe = v / n >= 0.7 ? 'var(--gruen)' : v / n >= 0.4 ? '#d97706' : 'var(--rot)';
  return `<span class="m-zaehler" style="color:${farbe}">${v} von ${n} ausgefüllt</span>`;
}
async function merkmaleKi(still) {
  const A = S.angebot; if (!A.merkmale.length) return;
  const st = document.getElementById('a-mki-status'), k = document.getElementById('a-mki');
  if (k) k.disabled = true; if (st) st.textContent = 'Claude füllt Merkmale aus …';
  try {
    let werte;
    if (!live()) { await new Promise(r => setTimeout(r, 500)); werte = A.merkmale.filter(m => !m.wert).slice(0, 2).map(m => ({ name: m.name, wert: m.nurAuswahl ? m.werte[0] : (m.werte[0] || 'Weiß') })); }
    else werte = (await api('/api/merkmale-ki', { titel: A.titel, beschreibung: A.beschreibung, angaben: A.angaben, merkmale: A.merkmale.map(m => ({ name: m.name, pflicht: m.pflicht, nurAuswahl: m.nurAuswahl, werte: m.werte })) })).werte;
    let n = 0;
    for (const w of werte) { const m = A.merkmale.find(x => x.name.toLowerCase() === w.name.toLowerCase()); if (m && !String(m.wert || '').trim()) { m.wert = w.wert; n++; } }
    A.geprueft = null; speichern(); if (tab === 'anbieten') anbieten();
    if (!still || n) toast(n ? `${n} Merkmale ergänzt – bitte kurz prüfen` : 'Keine weiteren Merkmale erkennbar');
  } catch (e) { if (st) st.textContent = 'Fehlgeschlagen: ' + e.message; if (k) k.disabled = false; }
}

// ---------- Preisvorschlag beim Anbieten (ähnliche Angebote bei eBay, Preis inkl. Versand) ----------
function preisVorschlagBox(A) {
  const p = A.preisVorschlag && !(A.preisVorschlag.laedt && !preisLaeuft) ? A.preisVorschlag : null;
  if (!p) return `<button class="btn ghost klein" id="a-pv" style="margin-top:10px">💶 Preis vorschlagen</button>`;
  if (p.laedt) return '<p class="hinweis" style="margin-top:10px">💶 Suche ähnliche Angebote bei eBay …</p>';
  if (p.fehler) return `<p class="hinweis" style="margin-top:10px">💶 ${esc(p.fehler)} <button class="btn ghost klein" id="a-pv">Nochmal</button></p>`;
  if (!p.anzahl || p.anzahl < 3) return `<p class="hinweis" style="margin-top:10px">💶 Zu wenig ähnliche Angebote gefunden${p.begriff ? ` für „${esc(p.begriff)}“` : ''} – Titel genauer machen und <button class="btn ghost klein" id="a-pv">nochmal suchen</button></p>`;
  return `<div class="pv-box">
    <div class="zeile" style="justify-content:space-between"><b>💶 Preisvorschlag</b><button class="btn ghost klein" id="a-pv" title="Neu suchen">↻</button></div>
    <p class="hinweis" style="margin:4px 0 8px">${p.anzahl} ähnliche Angebote bei eBay („${esc(p.begriff)}“): meist <b>${euro(p.unten)} – ${euro(p.median)}</b> inkl. Versand, günstigstes ${euro(p.min)}.</p>
    <div class="zeile"><button class="btn klein" data-pv="${p.schnell}">⚡ Schnell verkaufen: ${euro(p.schnell)}</button><button class="btn ghost klein" data-pv="${p.normal}">Normal: ${euro(p.normal)}</button></div>
    <details style="margin-top:8px"><summary class="hinweis" style="cursor:pointer">Vergleichsangebote ansehen</summary>
      ${(p.beispiele || []).map(b => `<a class="pv-bsp" href="${esc(b.link)}" target="_blank" rel="noopener">${b.bild ? `<img src="${esc(b.bild)}" alt="">` : ''}<span>${esc(b.titel)}</span><b>${euro(b.gesamt)}</b></a>`).join('')}
    </details>
    <p class="hinweis" style="margin:6px 0 0">Preise inkl. Versand.</p></div>`;
}
var preisLaeuft = false;
async function preisVorschlagLaden() {
  const A = S.angebot;
  if (!A.titel.trim() && !A.angaben.trim()) return toast('Bitte zuerst Stichworte eingeben oder „Vorschlag erstellen“');
  const box = () => document.getElementById('a-preisvorschlag');
  preisLaeuft = true; A.preisVorschlag = { laedt: true }; if (box()) { box().innerHTML = preisVorschlagBox(A); }
  try {
    if (!live()) { await new Promise(r => setTimeout(r, 500)); A.preisVorschlag = { anzahl: 23, begriff: (A.titel || A.angaben).split(/\s+/).slice(0, 4).join(' '), min: 12.9, unten: 16.99, median: 21.5, schnell: 16.49, normal: 20.99,
      beispiele: [{ titel: 'Ähnlicher Artikel (Demo)', gesamt: 16.99, link: 'https://www.ebay.de' }, { titel: 'Noch ein ähnlicher Artikel (Demo)', gesamt: 21.5, link: 'https://www.ebay.de' }] }; }
    else A.preisVorschlag = await api('/api/preis-vorschlag', { titel: A.titel || A.angaben, suchbegriff: A.suchbegriff || '', zustand: A.zustand });
  } catch (e) { A.preisVorschlag = { fehler: 'Preisvorschlag fehlgeschlagen: ' + e.message }; }
  preisLaeuft = false;
  speichern();
  if (box()) { box().innerHTML = preisVorschlagBox(A); preisVorschlagVerbinden(A); }
}
function preisVorschlagVerbinden(A) {
  const k = document.getElementById('a-pv'); if (k) k.onclick = preisVorschlagLaden;
  document.querySelectorAll('[data-pv]').forEach(b => b.onclick = () => {
    const p = (+b.dataset.pv).toFixed(2);
    if (variAn(A)) A.varianten.liste.forEach(z => { if (!(+z.preis > 0)) z.preis = p; }); else A.preis = p;
    A.geprueft = null; speichern(); anbieten(); toast('Preis übernommen: ' + euro(+p));
  });
}

// ---------- Varianten wie bei eBay: Eigenschaften + Werte eintippen → alle Kombinationen entstehen automatisch ----------
const variAn = A => !!(A.varianten && A.varianten.an);
const variAktiv = V => V.liste.filter(z => !z.aus);
const variZwei = V => !!(V.namen[1] || '').trim() && V.werte[1].length > 0;
const VARI_VORSCHLAG = {
  farbe: ['Schwarz', 'Weiß', 'Grau', 'Blau', 'Rot', 'Grün', 'Gelb', 'Rosa', 'Beige', 'Braun'],
  'größe': ['XS', 'S', 'M', 'L', 'XL', 'XXL'], menge: ['1 Stück', '2 Stück', '3 Stück', '5 Stück', '10 Stück'],
};
// Ältere Entwürfe (nur Liste) in das neue Format bringen
function variNorm(A) {
  const V = A.varianten;
  if (!V.namen) V.namen = ['Farbe', ''];
  if (!V.liste) V.liste = [];
  if (!V.werte) V.werte = [0, 1].map(i => [...new Set(V.liste.map(z => String((i ? z.w1 : z.w0) || '').trim()).filter(Boolean))]);
  if (!V.fotos) { V.fotos = {}; V.liste.forEach(z => { if (+z.foto >= 0 && z.w0 && V.fotos[z.w0] == null) V.fotos[z.w0] = +z.foto; }); }
  for (const k of Object.keys(V.fotos)) { const v = V.fotos[k]; V.fotos[k] = (Array.isArray(v) ? v : [v]).map(Number).filter(n => n >= 0); if (!V.fotos[k].length) delete V.fotos[k]; } // mehrere Fotos je Wert
  return V;
}
// Alle Kombinationen bilden – Preis/Stück/Art.-Nr. vorhandener Kombinationen bleiben erhalten
function variSync(A) {
  const V = variNorm(A), zwei = variZwei(V);
  const alt = new Map(V.liste.map(z => [z.w0 + '|' + (zwei ? z.w1 || '' : ''), z]));
  const vorlage = V.liste[0] || {};
  const neu = [];
  for (const a of V.werte[0]) for (const b of (zwei ? V.werte[1] : [''])) {
    const z = alt.get(a + '|' + b) || alt.get(a + '|');
    neu.push(z ? { ...z, w0: a, w1: b } : { w0: a, w1: b, preis: vorlage.preis || A.preis || '', menge: vorlage.menge ?? (+A.menge > 0 ? String(+A.menge) : 1), sku: '', aus: false });
  }
  V.liste = neu; A.geprueft = null;
}
function variantenKarte(A) {
  const V = variNorm(A), zwei = variZwei(V);
  const namen = [...new Set(['Farbe', 'Größe', 'Menge', 'Modell', 'Material', 'Stil', ...(A.merkmale || []).map(m => m.name)])];
  const eig = i => {
    const n = (V.namen[i] || '').trim(), vor = (VARI_VORSCHLAG[n.toLowerCase()] || []).filter(w => !V.werte[i].includes(w));
    return `<div class="vari-eig">
      <input id="v-n${i}" list="vari-namen" placeholder="${i ? 'Zweite Eigenschaft, z. B. Größe (optional)' : 'Eigenschaft, z. B. Farbe'}" value="${esc(V.namen[i] || '')}">
      ${n ? `<div class="vari-chips">${V.werte[i].map((w, j) => `<span class="vari-chip">${esc(w)}<button data-wweg="${i}:${j}" aria-label="${esc(w)} entfernen">✕</button></span>`).join('')}
        <input class="vari-plus" id="v-w${i}" placeholder="+ ${esc(n)} eintippen" enterkeyhint="done" autocomplete="off"></div>
        ${vor.length ? `<div class="vari-vor">${vor.map(w => `<button data-wneu="${i}" data-w="${esc(w)}">+ ${esc(w)}</button>`).join('')}</div>` : ''}` : ''}
    </div>`;
  };
  const fotos = angebotBilder.length && V.werte[0].length ? `<h4 class="vari-h">Fotos je ${esc(V.namen[0])}</h4><p class="hinweis" style="margin:0 0 6px">Mehrere antippen möglich – die Zahl zeigt die Reihenfolge.</p>
    ${V.werte[0].map(w => `<div class="vari-foto"><span>${esc(w)}</span><div class="vari-thumbs">${angebotBilder.map((b, j) => `<button data-vfoto="${esc(w)}" data-j="${j}" class="${(V.fotos[w] || []).includes(j) ? 'aktiv' : ''}" aria-label="Foto ${j + 1} für ${esc(w)}"><img src="${b.vorschau}" alt="">${(V.fotos[w] || []).includes(j) ? `<i class="vari-nr">${V.fotos[w].indexOf(j) + 1}</i>` : ''}</button>`).join('')}</div></div>`).join('')}` : '';
  const aktiv = variAktiv(V).length;
  const tabelle = V.liste.length ? `<h4 class="vari-h">Preis &amp; Menge – ${aktiv} von ${V.liste.length} Kombinationen</h4>
    <div class="vari-alle"><input id="v-ap" type="number" step="0.01" min="0" inputmode="decimal" placeholder="Preis €"><input id="v-am" type="number" min="0" inputmode="numeric" placeholder="Stück"><button class="btn ghost klein" id="v-alle">Für alle</button></div>
    <div class="vari-tab"><div class="vari-tr kopf"><span></span><span>Preis €</span><span>Stück</span><span>Art.-Nr. (optional)</span></div>
    ${V.liste.map((z, i) => `<div class="vari-tr${z.aus ? ' aus' : ''}"><input type="checkbox" data-vaus="${i}" ${z.aus ? '' : 'checked'} aria-label="${esc(z.w0)} anbieten">
      <span class="vari-name">${esc([z.w0, zwei ? z.w1 : ''].filter(Boolean).join(' / '))}</span>
      <input data-v="${i}" data-k="preis" type="number" min="0" step="0.01" inputmode="decimal" value="${esc(z.preis)}" aria-label="Preis">
      <input data-v="${i}" data-k="menge" type="number" min="0" inputmode="numeric" value="${esc(z.menge)}" aria-label="Stück">
      <input data-v="${i}" data-k="sku" placeholder="–" value="${esc(z.sku || '')}" aria-label="Artikelnummer"></div>`).join('')}</div>`
    : '<p class="hinweis">Tippe oben Werte ein (z. B. Schwarz, Weiß) – die App legt alle Kombinationen an.</p>';
  return `<div class="vari-box">
    <datalist id="vari-namen">${namen.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <h4 class="vari-h" style="margin-top:0">Eigenschaften</h4>${eig(0)}${(V.namen[0] || '').trim() ? eig(1) : ''}
    ${fotos}${tabelle}
    <p class="hinweis" style="margin-bottom:0">Mehrere Werte mit Komma trennen. Haken weg = diese Kombination nicht anbieten. Nicht jede Kategorie erlaubt Varianten – eBay meldet das beim Einstellen.</p>
  </div>`;
}
function variantenVerbinden(A) {
  const s = document.getElementById('a-vari');
  if (s) s.onchange = () => {
    if (!A.varianten) A.varianten = { an: false, namen: ['Farbe', ''], werte: [[], []], fotos: {}, liste: [] };
    A.varianten.an = s.checked; A.geprueft = null; speichern(); anbieten();
  };
  if (!variAn(A)) return;
  const V = variNorm(A);
  const neu = fokus => { variSync(A); angabenGeaendert(A); speichern(); anbieten(); if (fokus) document.getElementById(fokus)?.focus(); };
  [0, 1].forEach(i => {
    const n = document.getElementById('v-n' + i);
    if (n) n.onchange = () => { V.namen[i] = n.value.trim().slice(0, 40); if (!V.namen[i]) V.werte[i] = []; neu(V.namen[i] ? 'v-w' + i : ''); };
    const w = document.getElementById('v-w' + i);
    if (!w) return;
    const dazu = weiter => {
      const teile = w.value.split(/[,;\n]/).map(t => t.trim().slice(0, 50)).filter(Boolean);
      w.value = '';
      if (!teile.length) return;
      teile.forEach(t => { if (!V.werte[i].some(x => x.toLowerCase() === t.toLowerCase())) V.werte[i].push(t); });
      neu(weiter ? 'v-w' + i : '');
    };
    w.onkeydown = e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); dazu(true); } };
    w.onchange = () => dazu(false);
  });
  $inhalt.querySelectorAll('[data-wneu]').forEach(b => b.onclick = () => { V.werte[+b.dataset.wneu].push(b.dataset.w); neu(); });
  $inhalt.querySelectorAll('[data-wweg]').forEach(b => b.onclick = () => { const [i, j] = b.dataset.wweg.split(':').map(Number); delete V.fotos[V.werte[i][j]]; V.werte[i].splice(j, 1); neu(); });
  $inhalt.querySelectorAll('[data-vfoto]').forEach(b => b.onclick = () => {
    const w = b.dataset.vfoto, j = +b.dataset.j;
    const l = V.fotos[w] || (V.fotos[w] = []), p = l.indexOf(j);
    if (p >= 0) l.splice(p, 1); else if (l.length < 12) l.push(j); else toast('Höchstens 12 Fotos je Variante');
    if (!l.length) delete V.fotos[w];
    A.geprueft = null; speichern(); anbieten();
  });
  $inhalt.querySelectorAll('[data-vaus]').forEach(c => c.onchange = () => { V.liste[+c.dataset.vaus].aus = !c.checked; A.geprueft = null; speichern(); anbieten(); });
  $inhalt.querySelectorAll('[data-v]').forEach(el => el.oninput = () => { V.liste[el.dataset.v][el.dataset.k] = el.value; A.geprueft = null; speichern(); pruefKnopf(); });
  const alle = document.getElementById('v-alle');
  if (alle) alle.onclick = () => {
    const p = document.getElementById('v-ap').value, m = document.getElementById('v-am').value;
    if (!p && !m) return toast('Erst Preis oder Stück eintragen');
    variAktiv(V).forEach(z => { if (p) z.preis = p; if (m) z.menge = m; });
    A.geprueft = null; speichern(); anbieten();
  };
}

function anbietenVerbinden() {
  const A = S.angebot;
  variantenVerbinden(A);
  werbungVerbinden(A);
  kiSzenenVerbinden(A);
  preisVorschlagVerbinden(A);
  extrasVerbinden(A);
  const mki = document.getElementById('a-mki'); if (mki) mki.onclick = () => merkmaleKi(false);
  const sp = document.getElementById('a-sprechen'); if (sp) sp.onclick = () => sprechenUmschalten(A);
  const feld = (id, k, nachher) => { const el = document.getElementById(id); if (el) el.onchange = el.oninput = () => { A[k] = el.value; A.geprueft = null; speichern(); pruefKnopf(); if (nachher) nachher(el); }; };
  feld('a-angaben', 'angaben'); feld('a-zustand', 'zustand', () => { const da = !!document.getElementById('a-zustandtext'); if (da !== (+A.zustand >= 1500)) anbieten(); }); feld('a-zustandtext', 'zustandText'); feld('a-untertitel', 'untertitel', el => { document.getElementById('a-unt-z').textContent = el.value.length + '/55'; }); feld('a-preis', 'preis'); feld('a-menge', 'menge'); feld('a-sku', 'sku');
  feld('a-titel', 'titel', el => { document.getElementById('a-titel-z').textContent = el.value.length + '/80'; });
  feld('a-beschr', 'beschreibung', el => {
    beschreibungVorschau();
    document.getElementById('a-vorschau').classList.toggle('hidden', !el.value.trim());
  });
  feld('a-versand', 'versand'); feld('a-rueck', 'ruecknahme'); feld('a-zahl', 'zahlung'); 
  $inhalt.querySelectorAll('[data-merkmal]').forEach(el => {
    el.oninput = () => { A.merkmale[el.dataset.merkmal].wert = el.value; A.geprueft = null; speichern(); pruefKnopf(); const z = document.querySelector('.m-zaehler'); if (z) z.outerHTML = merkmaleZaehler(A); };
    // Wert fertig geändert → Technische Daten sofort angleichen und an „Anpassen“ erinnern
    el.onchange = () => { el.oninput(); angabenGeaendert(A); };
  });
  const anp = document.getElementById('a-anpassen'); if (anp) anp.onclick = () => { A.datenGeaendert = false; beschreibungAnpassen(A); };
  const kat = document.getElementById('a-kat');
  kat.onchange = () => { A.kategorie = kat.value; A.geprueft = null; speichern(); merkmaleLaden(); };
  document.getElementById('a-beschr-knopf').onclick = () => { beschrOffen = !beschrOffen; anbieten(); if (beschrOffen) document.getElementById('a-beschr')?.focus(); };
  const ka = document.getElementById('a-kat-andere'); if (ka) ka.onclick = () => { katSuche = true; anbieten(); document.getElementById('a-kat-suche')?.focus(); };
  const kl = document.getElementById('a-kat-los'); if (kl) kl.onclick = async () => {
    const q = document.getElementById('a-kat-suche').value.trim() || A.titel;
    if (!q) return toast('Bitte einen Suchbegriff eingeben');
    try { A.kategorien = await kategorienSuchen(q); A.kategorie = A.kategorien[0]?.id || ''; katSuche = !A.kategorien.length; speichern(); await merkmaleLaden(); if (!A.kategorien.length) toast('Keine Kategorie gefunden'); }
    catch (e) { toast('Suche fehlgeschlagen: ' + e.message); }
  };
  const fi = document.getElementById('a-fotos');
  if (fi) fi.onchange = async () => {
    for (const d of [...fi.files].slice(0, 12 - angebotBilder.length)) { try { angebotBilder.push(await fotoLaden(d)); } catch (e) { toast(e.message); } }
    A.geprueft = null; anbieten();
  };
  fotosSortierbar(A);
  $inhalt.querySelectorAll('[data-foto-weg]').forEach(b => b.onclick = () => { angebotBilder.splice(+b.dataset.fotoWeg, 1); A.geprueft = null; anbieten(); });
  document.getElementById('a-neu').onclick = () => bestaetigen('Alle Eingaben und Fotos verwerfen und neu anfangen?', '', () => { angebotBilder = []; abOffen.clear(); S.angebot = leeresAngebot(); S.serie = null; speichern(); anbieten(); });
  document.getElementById('a-ki').onclick = kiVorschlag;
  document.getElementById('a-auto').onclick = allesAutomatisch;
  document.getElementById('a-ev').onclick = ebayVorschau;
  // Ein Knopf: erst prüft eBay (Gebühren), dann Bestätigung, dann einstellen
  document.getElementById('a-einstellen').onclick = async () => {
    if (!S.angebot.geprueft) { await angebotAbschicken(false); if (!S.angebot.geprueft) return; }
    const A = S.angebot, k = A.kategorien.find(x => x.id === A.kategorie);
    bestaetigen(`Dieses Angebot jetzt <b>wirklich bei eBay einstellen</b>? Es ist danach sofort für Käufer sichtbar.<br>Einstellgebühr: <b>${euro(A.geprueft.einstellgebuehr)}</b>${gebuehrAufteilung(A.geprueft)}${A.geprueft.hinweise.length ? `<br><span class="hinweis">eBay: ${A.geprueft.hinweise.map(esc).join(' · ')}</span>` : ''}`,
      `${A.titel}\n${variAn(A) ? `${variAktiv(A.varianten).length} Varianten: ${variAktiv(A.varianten).map(z => [z.w0, z.w1].filter(Boolean).join('/') + ' ' + euro(z.preis) + ' ×' + z.menge).join(', ')}` : `${euro(A.preis)} · ${A.menge} Stück`} · ${ZUSTAENDE.find(z => z[0] === A.zustand)[1]}\nKategorie: ${k ? k.name : A.kategorie}\n${angebotBilder.length} Foto(s)${A.bo && A.bo.an && !variAn(A) ? '\nPreisvorschläge erlaubt' + (A.bo.annehmen ? ', annehmen ab ' + euro(+A.bo.annehmen) : '') + (A.bo.ablehnen ? ', ablehnen unter ' + euro(+A.bo.ablehnen) : '') : ''}${A.mr && A.mr.an ? '\nMengenrabatt: ' + A.mr.stufen.map((s, i) => `${i + 2}${i === 2 ? '+' : ''} Stk. −${+s || 0} %`).join(', ') : ''}${A.untertitel ? '\nUntertitel: ' + A.untertitel : ''}${paketGanz(A.paket) ? '\nGröße: ' + paketText(A.paket) : ''}${abholung(A) === 'aus' ? '' : `\nAbholung: ${abholung(A) === 'nur' ? 'nur Abholung, kein Versand' : 'möglich, kostenlos'}`}${ohneRichtlinien() ? (v => `${abholung(A) === 'nur' ? '' : `\nVersand: ${(versandListe || []).find(s => s.code === v.dienst)?.name || v.dienst} · ${+String(v.kosten).replace(',', '.') ? euro(+String(v.kosten).replace(',', '.')) : 'kostenlos'} · in ${v.tage} Werktag${v.tage === '1' ? '' : 'en'}`}\nRücknahme: ${v.rueckgabe === 'keine' ? 'keine' : v.rueckgabe + ' Tage, Rückversand zahlt ' + (v.rueckPorto === 'Seller' ? 'du' : 'der Käufer')}`)(vd()) : ''}`,
      () => angebotAbschicken(true));
    document.querySelector('#dialog .btn.gruen').textContent = 'Ja, einstellen';
  };
}
function pruefKnopf() {
  // Einstellen-Knopf ist immer aktiv (prüft bei Bedarf selbst) – hier nur den alten „Geprüft“-Kopf zurücksetzen
  const h = document.querySelector('#a-pruef h3'); if (h && !S.angebot.geprueft && h.textContent.startsWith('✅')) { h.textContent = 'Artikel einstellen'; }
}

async function kategorienSuchen(q) {
  if (!live()) return [{ id: '112529', name: 'Kopfhörer (Demo)', pfad: 'Handys & Kommunikation › Zubehör' }, { id: '80077', name: 'Ladekabel (Demo)', pfad: 'Handys & Kommunikation › Zubehör' }];
  return (await api('/api/kategorien', { suche: q })).kategorien;
}

async function merkmaleLaden() {
  const A = S.angebot;
  let liste = [];
  try {
    if (A.kategorie) liste = !live()
      ? [{ name: 'Marke', pflicht: true, nurAuswahl: false, werte: ['Sony', 'Bose', 'JBL', 'Markenlos'] }, { name: 'Farbe', pflicht: false, nurAuswahl: false, werte: ['Schwarz', 'Weiß', 'Blau'] }, { name: 'Formfaktor', pflicht: false, nurAuswahl: true, werte: ['Ohraufliegend', 'Ohrumschließend', 'In-Ear'] }]
      : (await api('/api/merkmale', { kategorie: A.kategorie })).merkmale;
  } catch (e) { toast('Merkmale konnten nicht geladen werden: ' + e.message); }
  // bisherige Eingaben und KI-Werte übernehmen
  const alt = Object.fromEntries([...(A.kiMerkmale || []), ...A.merkmale].map(m => [m.name.toLowerCase(), m.wert]));
  A.merkmale = liste.map(m => ({ ...m, wert: alt[m.name.toLowerCase()] || '' }));
  // KI-Merkmale, die eBay nicht vorgibt, trotzdem mitnehmen
  (A.kiMerkmale || []).forEach(m => { if (m.wert && !A.merkmale.some(x => x.name.toLowerCase() === m.name.toLowerCase())) A.merkmale.push({ name: m.name, pflicht: false, nurAuswahl: false, werte: [], wert: m.wert }); });
  A.geprueft = null; speichern(); if (tab === 'anbieten') anbieten();
}

async function kiVorschlag(auto) {
  auto = auto === true; // true = Teil von „Alles automatisch“ (ohne Rückfrage, wartet auf alles)
  const A = S.angebot;
  if (!angebotBilder.length && !A.angaben.trim()) return toast('Bitte zuerst Fotos hinzufügen oder Stichworte eingeben');
  const knopf = document.getElementById('a-ki'), status = document.getElementById('a-ki-status');
  if (!auto && (A.titel || A.beschreibung)) { if (!confirm('Titel und Beschreibung durch einen neuen Vorschlag ersetzen?')) return; }
  if (knopf) knopf.disabled = true; if (status) status.textContent = 'Claude schaut sich deine Fotos an … (dauert etwa 10–30 Sekunden)';
  try {
    let e;
    if (!live()) {
      await new Promise(r => setTimeout(r, 800));
      const t = A.angaben.trim() || 'Artikel';
      e = { titel: t.split(/[,\n]/)[0].slice(0, 80), suchbegriff: t.split(/[,\n]/)[0],
        beschreibung: `<p>Extra-Akku zum Aufstecken für längeres Spielen.</p><ul><li>Ladestand in Prozent</li><li>Laden per USB-C</li><li>Sitzt fest am Controller</li></ul>`,
        merkmale: [{ name: 'Marke', wert: 'Markenlos' }], eigenschaften: ['USB-C-Anschluss', 'LED-Anzeige', '2 Kabel integriert'], kategorien: await kategorienSuchen(t),
        werbung: { headline: t.split(/[,\n]/)[0].slice(0, 30), unterzeile: 'Mehr Power. Weniger Kabel.', badges: ['1.800 mAh', 'USB-C', 'LED-Anzeige'],
          vorteile: [{ titel: 'Digitale Akkuanzeige', text: 'Ladestand in Prozent jederzeit im Blick.' }, { titel: 'Einfach aufstecken', text: 'Sitzt fest, ohne Kabel quer durchs Zimmer.' }, { titel: 'Laden per USB-C', text: 'An jedem Netzteil oder USB-Port.' }],
          slogan: 'Einfach weiterspielen', daten: [{ name: 'Kapazität', wert: '1.800 mAh' }, { name: 'Anschluss', wert: 'USB-C' }, { name: 'Farbe', wert: 'Weiß' }],
          lieferumfang: ['1× Powerbank', '1× USB-C-Kabel'], hinweis: 'Controller nicht im Lieferumfang' } };
    } else e = await api('/api/angebot-entwurf', { angaben: A.angaben, zustand: A.zustand, preis: A.preis, bilder: angebotBilder.slice(0, 4).map(b => ({ b64: b.b64, typ: b.typ })) });
    if (+e.stueckzahl > 0) A.menge = String(Math.min(9999, Math.round(+e.stueckzahl)));
    else { const m = (A.angaben || '').match(/(\d+)\s*(?:stück|stk\.?|exemplare)/i) || (A.angaben || '').match(/(?:menge|anzahl|stückzahl|bestand)\s*:?\s*(\d+)/i); if (m && +m[1] > 0) A.menge = String(+m[1]); }
    Object.assign(A, { titel: e.titel, beschreibung: e.beschreibung, kiMerkmale: e.merkmale || [], eigenschaften: e.eigenschaften || [], kategorien: e.kategorien || [], kategorie: (e.kategorien || [])[0]?.id || '', merkmale: [], geprueft: null, werbung: werbungAus(e.werbung), suchbegriff: e.suchbegriff || '', preisVorschlag: null });
    // KI hat Ausführungen erkannt (z. B. Farben/Größen) → Varianten wie bei eBay vorbelegen
    if ((e.varianten || []).length && e.varianten.reduce((n, v) => n * v.werte.length, 1) >= 2 && !variAn(A)) {
      A.varianten = { an: true, namen: [e.varianten[0].name, e.varianten[1]?.name || ''], werte: [e.varianten[0].werte, e.varianten[1]?.werte || []], fotos: {}, liste: [] };
      variSync(A);
      variMengenSetzen(A, e, true);
    } else if (variAn(A)) variMengenSetzen(A, e, false);
    speichern(); if (!auto) toast('Vorschlag erstellt – bitte prüfen');
    await merkmaleLaden();
    if (auto) { await Promise.all([preisVorschlagLaden(), merkmaleKi(true)]); return true; }
    preisVorschlagLaden();
    merkmaleKi(true);
  } catch (err) { if (auto) throw err; toast('Kein Vorschlag: ' + err.message); if (knopf) knopf.disabled = false; if (status) status.textContent = ''; }
}


// Stückzahlen aus den Stichworten in die Varianten-Tabelle übernehmen:
// je Wert (z. B. „Schwarz 5 Stück“) – sonst die allgemeine Stückzahl („je 10 Stück“) für alle neuen Zeilen
function variMengeAusText(text, wert) {
  if (!text || !wert || /^\d+$/.test(wert)) return 0;
  const w = wert.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), st = '(?:x|×|stück|stk\\.?)';
  const m = text.match(new RegExp(`(?:^|[^\\wäöüß])${w}\\s*[:=\\-–(]?\\s*(\\d+)\\s*(?:${st}|(?=[,;)\\n]|$))`, 'i'))
    || text.match(new RegExp(`(\\d+)\\s*${st}\\s*${w}(?![\\wäöüß])`, 'i'));
  const n = m ? +m[1] : 0;
  return n > 0 && n <= 9999 ? n : 0;
}
function variMengenSetzen(A, e, neu) {
  const V = variNorm(A), karten = [0, 1].map(i => {
    const ev = (e.varianten || [])[i], k = {};
    (V.werte[i] || []).forEach(w => {
      const j = ev ? ev.werte.findIndex(x => x.toLowerCase() === String(w).toLowerCase()) : -1;
      k[w] = (j >= 0 && +(ev.stueckzahlen || [])[j] > 0 ? +ev.stueckzahlen[j] : 0) || variMengeAusText(A.angaben, String(w));
    });
    return k;
  });
  const allgemein = +A.menge > 0 ? +A.menge : 0;
  V.liste.forEach(z => {
    const n = karten[0][z.w0] || karten[1][z.w1] || (neu ? allgemein : 0);
    if (n > 0) z.menge = String(n);
  });
}

// ---------- Beschreibung an geänderte Angaben anpassen ----------
// Kostenlos & sofort: „Technische Daten“ übernehmen Werte gleichnamiger Merkmale; Varianten-Eigenschaften zeigen alle Werte
function datenAbgleichen(A) {
  const W = A.werbung; if (!W || !Array.isArray(W.daten)) return false;
  const gleich = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
  let geaendert = false;
  const vari = variAn(A) ? variNorm(A) : null;
  W.daten.forEach(d => {
    let neu = null;
    if (vari) vari.namen.forEach((n, i) => { if (n && gleich(n, d.name) && (vari.werte[i] || []).length) neu = vari.werte[i].join(', '); });
    if (neu == null) { const m = (A.merkmale || []).find(m => gleich(m.name, d.name) && String(m.wert || '').trim()); if (m) neu = String(m.wert).trim(); }
    if (neu != null && neu !== d.wert) { d.wert = neu.slice(0, 40); geaendert = true; }
  });
  if (geaendert) { const t = document.getElementById('w-daten'); if (t) t.value = W.daten.map(d => d.name + ': ' + d.wert).join('\n'); if (typeof beschreibungVorschau === 'function') beschreibungVorschau(); }
  return geaendert;
}
// Nach einer Änderung durch den Nutzer: Daten angleichen und (falls schon eine Beschreibung da ist) ans Anpassen erinnern
function angabenGeaendert(A) {
  datenAbgleichen(A);
  if (!A.beschreibung || A.datenGeaendert) return;
  A.datenGeaendert = true; speichern();
  const k = document.getElementById('a-anpassen'); if (!k || document.getElementById('a-anpassen-hinweis')) return;
  k.closest('.zeile').parentElement.insertAdjacentHTML('afterend', '<p class="hinweis" id="a-anpassen-hinweis" style="margin:4px 0 0;background:#fef3c7;color:#92400e;padding:6px 10px;border-radius:8px">Du hast Angaben geändert – tippe „🔄 An Änderungen anpassen“, damit die Beschreibung wieder stimmt.</p>');
}
// Mit Claude: Beschreibung + Werbetexte an die aktuellen Angaben anpassen (nur was nicht mehr stimmt)
async function beschreibungAnpassen(A) {
  const k = document.getElementById('a-anpassen');
  if (k) { k.disabled = true; k.textContent = '🔄 Passe an …'; }
  try {
    const V = variAn(A) ? variNorm(A) : null;
    const daten = { titel: A.titel, angaben: A.angaben, beschreibung: A.beschreibung, werbung: A.werbung,
      merkmale: (A.merkmale || []).filter(m => String(m.wert || '').trim()).map(m => ({ name: m.name, wert: m.wert })),
      varianten: V ? V.namen.map((n, i) => ({ name: n, werte: V.werte[i] || [] })).filter(v => v.name && v.werte.length) : [] };
    let r;
    if (!live()) { await new Promise(x => setTimeout(x, 500)); r = { beschreibung: A.beschreibung + '<p>[Demo: angepasst]</p>', werbung: A.werbung }; }
    else r = await api('/api/beschreibung-anpassen', daten);
    A.beschreibung = r.beschreibung || A.beschreibung;
    if (r.werbung) A.werbung = werbungAus(r.werbung);
    datenAbgleichen(A);
    A.geprueft = null; A.angepasst = true; speichern();
    // Werbebilder mit den neuen Texten neu gestalten (falls schon welche da sind)
    if (stilAktiv(A) && angebotBilder.some(b => String(b.serie || '').startsWith('w-'))) await werbungUebernehmen(true).catch(() => {});
    anbieten(); toast('✓ Beschreibung angepasst – bitte kurz prüfen');
  } catch (e) { toast('Nicht angepasst: ' + e.message); if (k) { k.disabled = false; k.innerHTML = '🔄 An Änderungen anpassen' + kiPreis('anpassen'); } }
}

// ---------- Spracheingabe (Stichworte beim Anbieten) ----------
// Aufnahme → Google schreibt ab (zuverlässig auf iPhone und Android, beliebig oft hintereinander)
var sprache = { laeuft: false, schreibt: false, stopp: null, knopf: 'a-sprechen', status: 'a-sprech-status', ruhe: '🎤 Sprechen' };
function sprachStatus(text) {
  const st = document.getElementById(sprache.status), kn = document.getElementById(sprache.knopf);
  if (st && text !== undefined) st.textContent = text;
  if (kn) { kn.textContent = sprache.laeuft ? '⏹ Fertig' : sprache.schreibt ? '⏳ Moment …' : sprache.ruhe; if (!sprache.laeuft && !sprache.schreibt) kn.insertAdjacentHTML('beforeend', kiPreis('sprache')); kn.classList.toggle('an', sprache.laeuft); kn.disabled = sprache.schreibt; }
}
function textAnhaengen(A, neu) {
  neu = String(neu || '').trim(); if (!neu) return;
  const el = document.getElementById('a-angaben');
  const alt = (el ? el.value : A.angaben || '').replace(/\s+$/, '');
  A.angaben = alt + (alt ? (/[.,;:]$/.test(alt) ? ' ' : ', ') : '') + neu;
  A.geprueft = null; speichern();
  if (el) el.value = A.angaben;
}
function sprechenUmschalten(A) {
  sprachKnopf({ knopf: 'a-sprechen', status: 'a-sprech-status', ruhe: '🎤 Sprechen', zweck: 'Stichworte', demo: 'Demo: Bluetooth-Kopfhörer, schwarz, 5 Stück',
    fertig: text => { textAnhaengen(A, text); sprachStatus('✓ Übernommen – nochmal 🎤 tippen für mehr'); } });
}
// Ein Knopf zum Starten/Beenden. o.fertig(text) bekommt den abgeschriebenen Text (darf async sein).
function sprachKnopf(o) {
  if (sprache.schreibt) return;
  if (sprache.laeuft) { if (sprache.knopf === o.knopf && sprache.stopp) sprache.stopp(); return; }
  Object.assign(sprache, { knopf: o.knopf, status: o.status, ruhe: o.ruhe });
  aufnehmen(o);
}
async function aufnehmen(o) {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') return toast('Dieses Handy kann hier nicht aufnehmen – bitte das 🎤 der Tastatur nutzen');
  if (live() && kiBilderOk === false) return toast('Für die Spracheingabe fehlt der Google-Schlüssel bei Cloudflare');
  let strom;
  try { strom = await navigator.mediaDevices.getUserMedia({ audio: true }); }
  catch (e) { return toast('Mikrofon nicht erlaubt – bitte in den Einstellungen des Handys erlauben'); }
  const typ = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'].find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
  let rec;
  try { rec = new MediaRecorder(strom, typ ? { mimeType: typ } : undefined); }
  catch (e) { strom.getTracks().forEach(t => t.stop()); return toast('Aufnahme nicht möglich: ' + e.message); }
  const teile = [];
  let uhr = null, beendet = false;
  const mikroAus = () => strom.getTracks().forEach(t => t.stop());
  // Beenden: Zustand sofort zurücksetzen (nicht auf das Handy warten), Mikrofon freigeben
  const fertig = async () => {
    if (beendet) return; beendet = true;
    clearTimeout(uhr); mikroAus();
    sprache.laeuft = false; sprache.stopp = null;
    const blob = new Blob(teile, { type: (rec.mimeType || typ || 'audio/webm').split(';')[0] });
    if (blob.size < 1500) return sprachStatus('Nichts gehört – bitte nochmal');
    sprache.schreibt = true; sprachStatus('Google schreibt ab …');
    try {
      let text;
      if (!live()) { await new Promise(r => setTimeout(r, 600)); text = o.demo || 'Demo-Text'; }
      else {
        const b64 = await new Promise((ok, f) => { const l = new FileReader(); l.onload = () => ok(String(l.result).split(',')[1]); l.onerror = f; l.readAsDataURL(blob); });
        text = (await api('/api/sprache', { b64, typ: blob.type, zweck: o.zweck })).text;
      }
      if (!text) { sprache.schreibt = false; return sprachStatus('Nichts verstanden – bitte nochmal'); }
      await o.fertig(text);
    } catch (e) { sprachStatus(''); toast('Nicht geklappt: ' + e.message); }
    sprache.schreibt = false; sprachStatus();
  };
  rec.ondataavailable = e => { if (e.data && e.data.size) teile.push(e.data); };
  rec.onstop = fertig;
  rec.onerror = () => { try { rec.state !== 'inactive' && rec.stop(); } catch (e) {} fertig(); };
  sprache.laeuft = true;
  sprache.stopp = () => {
    try { if (rec.state !== 'inactive') rec.stop(); else fertig(); } catch (e) { fertig(); }
    setTimeout(fertig, 2500); // falls das Handy „fertig“ nicht meldet
  };
  try { rec.start(1000); } catch (e) { sprache.laeuft = false; mikroAus(); return toast('Aufnahme nicht möglich: ' + e.message); }
  uhr = setTimeout(() => sprache.stopp && sprache.stopp(), 120000); // höchstens 2 Minuten
  sprachStatus('🔴 Aufnahme läuft … (zum Beenden „Fertig“ tippen)');
}

// ---------- „Alles automatisch“: Foto + Stichworte → fertiges, von eBay geprüftes Angebot (Einstellen bestätigt der Nutzer) ----------
let autoStand = null; // { nr, text, fehler } – nur im Speicher
const AUTO_SCHRITTE = 4;
function autoBox() {
  if (!autoStand) return '';
  const p = Math.round(100 * Math.min(autoStand.nr, AUTO_SCHRITTE) / AUTO_SCHRITTE);
  return `<div class="auto-box${autoStand.fehler ? ' fehler' : ''}"><div class="auto-text">${autoStand.fertig ? '✅' : autoStand.fehler ? '⚠️' : '⏳'} ${esc(autoStand.text)}</div>
    ${autoStand.fertig || autoStand.fehler ? '' : `<div class="auto-balken"><i style="width:${p}%"></i></div><div class="hinweis" style="margin:4px 0 0">Schritt ${autoStand.nr} von ${AUTO_SCHRITTE} – App bitte offen lassen</div>`}</div>`;
}
function autoZeigen(nr, text, extra = {}) {
  autoStand = { nr, text, ...extra };
  const el = document.getElementById('auto-stand'); if (el) el.innerHTML = autoBox();
}
async function allesAutomatisch() {
  const A = S.angebot;
  if (autoStand && !autoStand.fertig && !autoStand.fehler) return;
  if (!angebotBilder.some(b => !b.serie)) return toast('Bitte zuerst ein Foto hinzufügen');
  if ((A.titel || A.beschreibung) && !confirm('Alles neu automatisch erstellen? Titel und Beschreibung werden ersetzt.')) return;
  try {
    // 1) Text, Kategorie, Merkmale (+ Preisvorschlag läuft mit)
    autoZeigen(1, 'Claude schreibt Titel, Beschreibung und sucht die Kategorie …');
    await kiVorschlag(true);
    // 2) Preis aus dem Preisvorschlag übernehmen, wenn noch keiner drin steht
    autoZeigen(2, 'Preis festlegen …');
    const pv = A.preisVorschlag || {};
    if (pv.normal > 0) {
      if (variAn(A)) A.varianten.liste.forEach(z => { if (!(+z.preis > 0)) z.preis = String(pv.normal); });
      else if (!(+A.preis > 0)) A.preis = String(pv.normal);
    }
    speichern();
    // 3) Versand, Rücknahme, Zahlung: Standard-Richtlinien (KI-Bilder & Werbebilder nur, wenn der Nutzer sie selbst antippt)
    autoZeigen(3, 'Versand und Zahlung eintragen …');
    const R = await richtlinienLaden();
    const std = l => (l.find(p => p.standard) || l[0] || {}).id || '';
    if (!A.versand) A.versand = std(R.versand); if (!A.ruecknahme) A.ruecknahme = std(R.ruecknahme); if (!A.zahlung) A.zahlung = std(R.zahlung);
    speichern();
    // 4) eBay prüft alles (nichts wird eingestellt)
    autoZeigen(4, 'eBay prüft das Angebot …');
    anbieten();
    await angebotAbschicken(false);
    if (!S.angebot.geprueft) {
      const f = document.getElementById('a-fehler')?.textContent || 'Bitte die markierten Angaben ergänzen.';
      autoZeigen(4, 'Fast fertig – ' + f, { fehler: true });
      document.getElementById('a-pruef')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    autoZeigen(AUTO_SCHRITTE, `Fertig! Einstellgebühr ${euro(S.angebot.geprueft.einstellgebuehr)}. Bitte kurz ansehen und dann „Bei eBay einstellen“ tippen. KI-Bilder und Werbebilder kannst du bei „KI-Bilder & Werbebilder“ selbst dazunehmen.`, { fertig: true });
    ebayVorschau();
  } catch (e) {
    autoZeigen(autoStand ? autoStand.nr : 1, 'Abgebrochen: ' + e.message, { fehler: true });
  }
}
async function angebotAbschicken(wirklich) {
  const A = S.angebot;
  const fehlt = [];
  const vari = variAn(A);
  if (!A.titel.trim()) fehlt.push('Titel'); if (!A.kategorie) fehlt.push('Kategorie');
  if (!vari && !(+A.preis > 0)) fehlt.push('Preis'); if (!vari && !(+A.menge > 0)) fehlt.push('Stückzahl');
  if (vari) {
    const V = variNorm(A), zwei = variZwei(V), akt = variAktiv(V);
    if (!(V.namen[0] || '').trim()) fehlt.push('Unterschied 1 (z. B. Farbe)');
    if (akt.length < 2) fehlt.push('mind. 2 angehakte Varianten');
    if (akt.some(z => !String(z.w0).trim() || (zwei && !String(z.w1).trim()))) fehlt.push('Werte bei allen Varianten');
    if (akt.some(z => !(+z.preis > 0))) fehlt.push('Preis bei allen Varianten');
    if (akt.length && !akt.some(z => +z.menge > 0)) fehlt.push('Stückzahl bei den Varianten');
  }
  if (!angebotBilder.length) fehlt.push('mind. 1 Foto'); if (!/^\d{5}$/.test(A.plz)) fehlt.push('PLZ (in den Einstellungen eintragen)');
  const pflicht = A.merkmale.filter(m => m.pflicht && !String(m.wert || '').trim()).map(m => m.name);
  if (pflicht.length) fehlt.push('Merkmale: ' + pflicht.join(', '));
  if (/\[[^\]]+\]/.test(A.beschreibung)) fehlt.push('Lücken in [Klammern] in der Beschreibung');
  if (abholung(A) === 'nur') {} // kein Versand nötig
  else if (ohneRichtlinien()) { const v = vd(); if (!v.dienst) fehlt.push('Versandart'); if (String(v.kosten).trim() === '' || !(+String(v.kosten).replace(',', '.') >= 0)) fehlt.push('Versandkosten'); }
  else if (live() && !(A.versand && A.ruecknahme && A.zahlung)) fehlt.push('Versand/Rücknahme (bitte kurz warten, bis sie geladen sind)');
  fehlt.push(...extrasFehler(A));
  if (!paketLeer(A.paket) && !paketGanz(A.paket)) fehlt.push('Größe & Gewicht vollständig (oder alles leer lassen)');
  const sich = sicherheitStand(A);
  if (!sich.leer && !sich.ok) fehlt.push('Produktsicherheit vollständig (oder alles leer lassen)');
  const fehlerZeigen = t => { const f = document.getElementById('a-fehler'); if (f) { f.textContent = t; f.classList.toggle('hidden', !t); } };
  fehlerZeigen('');
  if (fehlt.length) { // fehlende Bereiche gleich aufklappen
    angebotStand(A, richtlinien || richtlinienLeer).filter(x => !x.ok && !(x.k === 'sicherheit' && sich.leer) && (x.k !== 'beschreibung' || A.beschreibung) && !(x.k === 'preis' && vari)).forEach(x => abOffen.add(x.k)); anbieten();
    return fehlerZeigen('Bitte noch ausfüllen: ' + fehlt.join(', '));
  }
  const kn = [document.getElementById('a-einstellen')]; kn.forEach(b => b && (b.disabled = true));
  try {
    let r;
    if (!live()) {
      await new Promise(res => setTimeout(res, 600));
      r = { einstellgebuehr: 0, hinweise: [], itemId: wirklich ? 'demo' + id() : null };
      if (wirklich) S.daten.artikel.push({ id: 'a' + id(), sku: A.sku || r.itemId, titel: A.titel, bestand: vari ? variAktiv(A.varianten).reduce((s, z) => s + (+z.menge || 0), 0) : +A.menge,
        mindest: S.einst.mindestStandard, preis: vari ? Math.min(...variAktiv(A.varianten).map(z => +z.preis || 0)) : +A.preis });
    } else {
      for (let i = 0; i < angebotBilder.length; i++) {
        const b = angebotBilder[i];
        if (!b.ebayUrl) { toast(`Lade Foto ${i + 1} von ${angebotBilder.length} zu eBay …`); b.ebayUrl = (await api('/api/bild', { b64: b.b64, typ: b.typ })).url; }
      }
      toast(wirklich ? 'Stelle bei eBay ein …' : 'eBay prüft das Angebot …');
      r = await api('/api/angebot', { modus: wirklich ? 'einstellen' : 'pruefen', titel: A.titel.trim(), beschreibung: stilAktiv(A) ? beschreibungStil(A) : htmlSauber(A.beschreibung), kategorie: A.kategorie,
        preis: A.preis, menge: A.menge, zustand: A.zustand, sku: A.sku.trim(), plz: A.plz, ...(ohneRichtlinien() ? { direkt: { ...vd(), ...(abholung(A) === 'aus' ? {} : { abholung: abholung(A) }) } } : { versand: A.versand, ruecknahme: A.ruecknahme, zahlung: A.zahlung }),
        merkmale: A.merkmale.map(m => ({ name: m.name, wert: m.wert })), bilder: bilderFuerEbay().map(b => b.ebayUrl),
        ...(+A.zustand >= 1500 && (A.zustandText || '').trim() ? { zustandText: A.zustandText.trim() } : {}), ...((A.untertitel || '').trim() ? { untertitel: A.untertitel.trim() } : {}),
        ...(paketGanz(A.paket) ? { paket: Object.fromEntries(PAKET.map(([k]) => [k, +A.paket[k]])) } : {}),
        ...(sich.leer ? {} : { sicherheit: { hersteller: sich.m, ...(sich.personNoetig ? { person: sich.p } : {}) } }),
        preisvorschlag: A.bo && A.bo.an && !vari ? { an: true, annehmen: A.bo.annehmen, ablehnen: A.bo.ablehnen } : null,
        mengenrabatt: A.mr && A.mr.an ? { an: true, stufen: A.mr.stufen } : null,
        varianten: vari ? { namen: variZwei(A.varianten) ? A.varianten.namen.slice(0, 2) : [A.varianten.namen[0]], liste: variAktiv(A.varianten).map(z => ({ werte: [z.w0, z.w1], preis: z.preis, menge: z.menge, sku: z.sku, bilder: (A.varianten.fotos?.[z.w0] || []).map(n => angebotBilder[n]?.ebayUrl).filter(Boolean) })) } : null });
    }
    if (wirklich) {
      if (!sich.leer) S.einst.sicherheit = A.sicherheit; // für den nächsten Artikel anbieten
      S.anzeigeOffen = { id: r.itemId, titel: A.titel, preis: vari ? Math.min(...variAktiv(A.varianten).map(z => +z.preis || 0).filter(Boolean)) : +A.preis, porto: ohneRichtlinien() && abholung(A) !== 'nur' ? +String(vd().kosten).replace(',', '.') || 0 : 0 };
      angebotBilder = []; S.angebot = leeresAngebot(); S.angebot.plz = A.plz; speichern();
      const fertig = `<h3>🎉 Eingestellt!</h3><p>„${esc(A.titel)}“ ist jetzt bei eBay online.</p>
        ${r.link ? `<p><a href="${esc(r.link)}" target="_blank" rel="noopener">Angebot bei eBay ansehen</a></p>` : '<p class="hinweis">Demo: Der Artikel steht jetzt im Bestand.</p>'}
        ${r.link ? `<p>Einstellgebühr laut eBay: <b>${euro(r.einstellgebuehr || 0)}</b>${gebuehrAufteilung(r)}${r.einstellgebuehr ? '' : ' ✓ kostenlos'}</p>` : ''}
        ${r.mengenrabatt === 'ok' ? '<p>✓ Mengenrabatt ist angelegt.</p>' : ''}
        ${(r.hinweise || []).length ? `<p class="hinweis">${r.hinweise.map(esc).join('<br>')}</p>` : ''}
`;
      if (!A.ersetzt) anzeigeFenster(fertig + '<h3 class="az-kopf">📣 Mehr Sichtbarkeit?</h3>');
      else dialog(`${fertig}<p><b>Das alte Angebot läuft noch.</b> Damit du nicht doppelt verkaufst, beende es am besten gleich.</p>
        <div class="zeile rechts"><button class="btn ghost" value="nein">Später</button><button class="btn" value="ja">Altes beenden …</button></div>`, () => angebotBeenden(A.ersetzt.id, A.ersetzt.titel));
      if (live()) synchronisieren(); anbieten();
    } else { A.geprueft = { einstellgebuehr: r.einstellgebuehr || 0, gebuehren: r.gebuehren || [], hinweise: r.hinweise || [] }; speichern(); anbieten(); toast('Geprüft ✓'); }
  } catch (e) {
    fehlerZeigen((wirklich ? 'Einstellen' : 'Prüfen') + ' fehlgeschlagen: ' + e.message);
    kn.forEach(b => b && (b.disabled = false)); pruefKnopf();
  }
}

// Chat (keine Preisvorschläge) zu einem Käufer: neueste Nachricht + Anzahl ungelesener
function chatVon(kaeufer) {
  const k = String(kaeufer || '').trim().toLowerCase(); if (!k) return null;
  const l = S.daten.nachrichten.filter(n => kundeSchl(n) === k).sort((a, b) => b.datum.localeCompare(a.datum));
  return l.length ? { id: l[0].id, neu: l.filter(ungelesen).length } : null;
}
function verkaeufe() {
  const l = [...S.daten.verkaeufe].sort((a, b) => b.datum.localeCompare(a.datum));
  $inhalt.innerHTML = `<h2>Verkäufe</h2>
    <div class="karte" style="padding:6px 12px">${l.length ? `<table>
      ${l.map(v => { const c = chatVon(v.kaeufer); return `<tr class="verkauf-zeile" data-verkauf="${esc(v.id)}"><td>${titelZelle(v.titel + (v.menge > 1 ? ` ×${v.menge}` : ''), bildVon(v), `${datum(v.datum)} · ${esc(v.kaeufer)}${c ? ` <button class="chat-link${c.neu ? ' neu' : ''}" data-zumchat="${esc(c.id)}" title="Chat öffnen">💬${c.neu ? ' ' + c.neu : ''}</button>` : ''}`)}</td>
        <td class="zahl"><div style="margin-bottom:6px;white-space:nowrap">${euro(v.preis * v.menge)}</div>
        ${v.status === 'bezahlt' ? etikettKnopf(v) : versandTag(v, true)}</td></tr>`; }).join('')}
    </table>` : '<div class="leer">Noch keine Verkäufe</div>'}</div>
    <p class="hinweis">💬 = es gibt Nachrichten mit diesem Käufer (antippen öffnet den Chat)</p>`;
  etikettKnoepfeVerbinden();
  $inhalt.querySelectorAll('[data-zumchat]').forEach(b => b.onclick = ev => { ev.stopPropagation(); tab = 'nachrichten'; nachrReiter = 'chats'; offeneNachricht = b.dataset.zumchat; zeichnen(); window.scrollTo(0, 0); });
}

// Alle Unterhaltungen eines Kunden zu einem Chat zusammenfassen
const kundeSchl = n => String(n.kaeufer || '').trim().toLowerCase();
function kundenChats(liste) {
  const m = new Map();
  for (const n of liste) { const k = kundeSchl(n); if (!m.has(k)) m.set(k, []); m.get(k).push(n); }
  return [...m.values()].map(g => {
    g.sort((a, b) => b.datum.localeCompare(a.datum));
    const offen = g.find(n => n.angebot && n.status === 'neu');
    const ungel = g.find(ungelesen);
    return { liste: g, neueste: g[0], start: offen || ungel || g[0], ungelesen: !!ungel, offen };
  }).sort((a, b) => b.neueste.datum.localeCompare(a.neueste.datum));
}
function chatKnopf(c, w = []) {
  const n = c.neueste, s = c.offen || n;
  const texte = c.liste.flatMap(x => x.verlauf).sort((a, b) => String(b.datum).localeCompare(String(a.datum)));
  let letzte = texte[0], ausschnitt = '';
  // Treffer im Text, der nicht in der Vorschau steht → passenden Ausschnitt zeigen
  if (w.length && !w.every(x => normal(letzte?.text || '').includes(x))) {
    const t = texte.find(v => w.some(x => normal(v.text).includes(x)));
    if (t) { const i = Math.max(0, normal(t.text).indexOf(w.find(x => normal(t.text).includes(x))) - 30); letzte = { ...t, text: (i ? '… ' : '') + t.text.slice(i) }; }
  }
  if (w.length && c.treffer) ausschnitt = `<div class="n-treffer">🔎 ${c.treffer}</div>`;
  const a = nArtikel(s), beantwortet = letzte?.von === 'ich' || s.status !== 'neu';
  const stand = c.offen ? '<span class="tag gelb">Preisvorschlag</span>' : s.vonEbay ? '<span class="tag grau">eBay</span>' : s.erledigt || s.angebot?.erledigt ? `<span class="tag gruen">${esc(s.erledigt || s.angebot.erledigt)}</span>`
    : beantwortet ? '<span class="n-fertig">✓ beantwortet</span>' : c.ungelesen ? '<span class="tag rot">neu</span>' : '<span class="tag gelb">offen</span>';
  // Oben Name und Zeit, darunter was der Käufer schreibt, unten klein der Artikel und ob noch eine Antwort fehlt
  return `<button class="nachr n-zeile ${c.ungelesen ? 'neu' : ''} ${kategorie(s)}" data-id="${c.start.id}">${nBild(n, a)}<span class="n-text">
      <span class="kopf"><b>${hl(n.kaeufer, w)}</b><span class="hinweis">${nZeit(n.datum)}</span></span>
      <span class="n-vorschau">${letzte?.von === 'ich' ? '<i>Du:</i> ' : ''}${hl((letzte?.von === 'ebay' && !w.length ? ebayKurz(letzte.text, s.betreff).text : letzte?.text) || s.betreff || '', w)}</span>
      <span class="n-fuss"><span>${a && !s.vonEbay && !w.length ? esc(a.titel) : hl(s.betreff, w)}</span>${stand}</span>${ausschnitt}</span></button>`;
}
// Artikel, um den es geht, sein Foto (sonst der Anfangsbuchstabe) und die Zeit so kurz wie möglich
const nArtikel = n => S.daten.artikel.find(a => (n.artikelId && a.id === n.artikelId) || (n.sku && a.sku === n.sku));
const nBild = (n, a) => a?.bild ? `<img class="n-bild" src="${esc(a.bild)}" alt="" loading="lazy">` : `<span class="n-bild">${n.vonEbay ? '📦' : esc((n.kaeufer || '?').trim()[0].toUpperCase())}</span>`;
function nTag(iso) {
  const tage = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 864e5);
  return tage === 0 ? 'Heute' : tage === 1 ? 'Gestern' : tage > 1 && tage < 7 ? new Date(iso).toLocaleDateString('de-DE', { weekday: 'long' }) : datum(iso);
}
const nUhr = iso => new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
const nZeit = iso => nTag(iso) === 'Heute' ? nUhr(iso) : nTag(iso);
// Suche: Groß/klein egal, ä = ae, ö = oe, ü = ue, ß = ss, Akzente egal
const normal = t => String(t || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').normalize('NFD').replace(/[̀-ͯ]/g, '');
// Text sicher ausgeben und Suchwörter markieren
function hl(text, w) {
  text = String(text || ''); if (!w.length) return esc(text);
  // Positionen im Originaltext über eine Zeichen-Zuordnung zum normalisierten Text finden
  const map = [], buchst = [];
  for (let i = 0; i < text.length; i++) { const n = normal(text[i]); for (const ch of n) { buchst.push(ch); map.push(i); } }
  const nt = buchst.join(''), an = new Array(text.length).fill(false);
  for (const x of w) { let p = nt.indexOf(x); while (p >= 0) { for (let k = p; k < p + x.length; k++) an[map[k]] = true; p = nt.indexOf(x, p + x.length); } }
  let aus = '', offen = false;
  for (let i = 0; i < text.length; i++) { if (an[i] && !offen) { aus += '<mark>'; offen = true; } if (!an[i] && offen) { aus += '</mark>'; offen = false; } aus += esc(text[i]); }
  return aus + (offen ? '</mark>' : '');
}
let nSuche = '', nFilter = 'alle', nAlle = false; // nAlle: false = nur die drei neuesten Chats zeigen
function chatSuchtext(c) {
  if (c._such) return c._such;
  const k = kundeSchl(c.neueste), teile = [c.neueste.kaeufer];
  for (const n of c.liste) { teile.push(n.betreff, ...(n.verlauf || []).map(v => v.text)); const a = S.daten.artikel.find(x => x.id === n.artikelId || x.sku === n.sku); if (a) teile.push(a.titel); }
  for (const v of alleVerkaeufe().filter(v => kundeSchl(v) === k)) teile.push(v.titel, v.bestellnr, v.artikelNr, v.name, v.ort);
  return c._such = normal(teile.filter(Boolean).join(' \n '));
}

// Shop-Name unter dem Gruß (Standard: Enba Store)
const shopName = () => S.einst.shopName === undefined ? 'Enba Store' : S.einst.shopName;
function unterschrift() { const g = S.einst.signatur || 'Viele Grüße', n = shopName(); return n && !g.toLowerCase().includes(n.toLowerCase()) ? `${g}\nIhr ${n}` : g; }
function bewertungsMuster() { return `Hallo Käufername,\n\nvielen Dank für Ihren Einkauf! Ihr Paket mit „Artikel“ sollte inzwischen bei Ihnen angekommen sein. Wir hoffen, Sie sind zufrieden.\n\nFalls etwas nicht passt, schreiben Sie uns bitte einfach – wir kümmern uns gerne darum.\n\nWenn alles in Ordnung ist, würden wir uns sehr über eine Bewertung freuen.\n\n${unterschrift()}`; }
// Bewertungen und Rückgaben: erst nur die drei neuesten, der Rest auf Knopfdruck (nMehr merkt sich, welche Liste offen ist)
let nMehr = {};
function dreiKurz(k, l, wort, rest = () => '') {
  if (l.length <= 3) return { liste: l, knopf: '' };
  const offen = nMehr[k], zusatz = offen ? '' : rest(l.slice(3));
  return { liste: offen ? l : l.slice(0, 3), knopf: `<div class="zeile" style="margin-bottom:8px"><button type="button" class="btn ghost klein" data-nmehr="${k}">${offen ? 'Weniger anzeigen' : `Alle ${l.length} ${wort}${zusatz ? ' · ' + zusatz : ''}`}</button></div>` };
}
function dreiKurzVerbinden(box, neu) { box.querySelectorAll('[data-nmehr]').forEach(b => b.onclick = () => { nMehr[b.dataset.nmehr] = !nMehr[b.dataset.nmehr]; neu(); }); }
let nachrReiter = 'chats';
function nachrichten() {
  if (offeneNachricht) return nachrichtDetail(offeneNachricht);
  chatGescrollt = null;
  const l = S.daten.nachrichten;
  const chats = kundenChats(l);
  const reiter = `<div class="segment" id="n-reiter"><button data-nreiter="chats" class="${nachrReiter === 'chats' ? 'aktiv' : ''}">💬 Chats</button><button data-nreiter="bewertung" class="${nachrReiter === 'bewertung' ? 'aktiv' : ''}">⭐ Bewertungen</button><button data-nreiter="rueckgabe" class="${nachrReiter === 'rueckgabe' ? 'aktiv' : ''}">↩️ Rückgaben${rgDaten && rgDaten.liste.filter(x => rgStatus(x)[3]).length ? ` <b class="reiter-zahl">${rgDaten.liste.filter(x => rgStatus(x)[3]).length}</b>` : ''}</button></div>`;
  const reiterVerbinden = () => $inhalt.querySelectorAll('[data-nreiter]').forEach(b => b.onclick = () => { nachrReiter = b.dataset.nreiter; nachrichten(); });
  if (nachrReiter === 'rueckgabe') {
    $inhalt.innerHTML = `<h2>Nachrichten</h2>${reiter}<div id="rg-bereich"></div>`;
    reiterVerbinden();
    return rueckgabenSeite();
  }
  if (nachrReiter === 'bewertung') {
    const unter = [['erhalten', 'Erhalten'], ['abgeben', `Käufer bewerten${fbDaten?.offen?.length ? ` (${fbDaten.offen.length})` : ''}`], ['bitten', 'Bitten']];
    $inhalt.innerHTML = `<h2>Nachrichten</h2>${reiter}<div class="unter-reiter">${unter.map(([k, t]) => `<button data-bunter="${k}" class="${bewUnter === k ? 'an' : ''}">${t}</button>`).join('')}</div><div id="bew-bereich"></div>`;
    reiterVerbinden();
    $inhalt.querySelectorAll('[data-bunter]').forEach(b => b.onclick = () => { bewUnter = b.dataset.bunter; nachrichten(); });
    return bewUnter === 'bitten' ? bewertungSeite() : bewUnter === 'abgeben' ? fbAbgebenSeite() : fbErhaltenSeite();
  }
  if (nFilter === 'rueckgabe') nFilter = 'alle'; // Rückgaben haben jetzt einen eigenen Reiter
  const zahl = { ungelesen: chats.filter(c => c.ungelesen).length, angebot: chats.filter(c => c.offen).length, rueckgabe: chats.filter(c => kategorie(c.neueste) === 'kat-rueckgabe').length };
  const fk = (k, t) => `<button class="markt-chip ${nFilter === k ? 'an' : ''}" data-nfilter="${k}">${t}</button>`;
  $inhalt.innerHTML = `<h2>Nachrichten</h2>${reiter}
    <div class="n-suche"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input id="n-suche" type="search" placeholder="Käufer, Artikel, Text, Bestellnr. …" value="${esc(nSuche)}" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false"><button type="button" id="n-suche-weg" class="${nSuche ? '' : 'hidden'}" aria-label="Suche löschen">✕</button></div>
    <div class="markt-chips n-filter">${fk('alle', 'Alle')}${zahl.ungelesen ? fk('ungelesen', `Ungelesen (${zahl.ungelesen})`) : ''}${zahl.angebot ? fk('angebot', `Preisvorschläge (${zahl.angebot})`) : ''}</div>
    <div id="n-liste"></div>`;
  reiterVerbinden();
  const listeZeichnen = () => {
    const w = normal(nSuche).split(/\s+/).filter(Boolean);
    const treffer = chats.filter(c => (nFilter === 'alle' || (nFilter === 'ungelesen' ? c.ungelesen : nFilter === 'angebot' ? c.offen : kategorie(c.neueste) === 'kat-rueckgabe'))
      && (!w.length || w.every(x => chatSuchtext(c).includes(x))));
    // Wo hat es gepasst? (Artikel oder Bestellung statt Name/Text)
    for (const c of treffer) {
      c.treffer = '';
      if (!w.length) continue;
      const sicht = normal([c.neueste.kaeufer, ...c.liste.flatMap(n => [n.betreff, ...(n.verlauf || []).map(v => v.text)])].join(' '));
      if (w.every(x => sicht.includes(x))) continue;
      const v = alleVerkaeufe().find(v => kundeSchl(v) === kundeSchl(c.neueste) && w.some(x => normal([v.titel, v.bestellnr, v.artikelNr].join(' ')).includes(x)));
      c.treffer = v ? `Kauf: ${hl(v.titel, w)}${v.bestellnr && w.some(x => normal(v.bestellnr).includes(x)) ? ' · ' + hl(v.bestellnr, w) : ''}` : 'passt zu einem Artikel in diesem Chat';
    }
    // Ohne Suche und Filter erst nur die drei neuesten, der Rest kommt auf Knopfdruck
    const kurz = !w.length && nFilter === 'alle' && treffer.length > 3, sicht = kurz && !nAlle ? treffer.slice(0, 3) : treffer;
    const restNeu = treffer.slice(3).filter(c => c.ungelesen).length;
    const box = document.getElementById('n-liste');
    box.innerHTML = `${(() => { const gelesenK = l.some(ungelesen) && !w.length && nFilter === 'alle'; return kurz || gelesenK ? `<div class="zeile" style="justify-content:space-between;gap:8px;margin-bottom:8px">
        ${kurz ? `<button type="button" class="btn ghost klein" id="n-mehr">${nAlle ? 'Weniger anzeigen' : `Alle ${treffer.length} Chats${restNeu ? ` · ${restNeu} neu` : ''}`}</button>` : ''}
        ${gelesenK ? '<button class="btn ghost klein" id="alle-gelesen" style="margin-left:auto">Alle als gelesen</button>' : ''}</div>` : ''; })()}
      ${w.length || nFilter !== 'alle' ? `<p class="hinweis" style="margin:0 0 8px">${treffer.length} ${treffer.length === 1 ? 'Chat' : 'Chats'} gefunden</p>` : ''}
      ${treffer.length ? sicht.map(c => `<div class="wisch" data-ci="${chats.indexOf(c)}"><div class="wisch-links">${c.ungelesen ? '✓ Gelesen' : '● Ungelesen'}</div><div class="wisch-rechts"><button type="button" class="wisch-loeschen">🗑<span>Löschen</span></button></div>${chatKnopf(c, w)}</div>`).join('')
        : `<div class="leer">${chats.length ? 'Nichts gefunden' + (nSuche ? ` für „${esc(nSuche)}“` : '') : 'Keine Nachrichten'}</div>`}
      ${treffer.length && !S.wischTipp ? '<p class="hinweis" style="text-align:center">Tipp: Chat nach links wischen = löschen, nach rechts = ungelesen/gelesen. Geht auch über die Knöpfe oben im Chat.</p>' : ''}`;
    box.querySelectorAll('.nachr').forEach(b => b.onclick = () => { offeneNachricht = b.dataset.id; zeichnen(); window.scrollTo(0, 0); });
    box.querySelectorAll('.wisch').forEach(wb => {
      const c = chats[+wb.dataset.ci];
      wischVerbinden(wb, () => {
        if (c.ungelesen) { alsGelesen(c.liste.filter(ungelesen).map(n => n.id)); toast('Als gelesen markiert'); }
        else { alsUngelesen(c.neueste); toast('Als ungelesen markiert'); }
        S.wischTipp = true; speichern(); setTimeout(nachrichten, 250);
      }, () => { S.wischTipp = true; speichern(); chatLoeschen(c); });
    });
    const mehrK = document.getElementById('n-mehr'); if (mehrK) mehrK.onclick = () => { nAlle = !nAlle; listeZeichnen(); };
    const ag = document.getElementById('alle-gelesen'); if (ag) ag.onclick = () => { alsGelesen(l.filter(ungelesen).map(n => n.id)); nachrichten(); toast('Alle als gelesen markiert'); };
  };
  listeZeichnen();
  const feld = document.getElementById('n-suche'), weg = document.getElementById('n-suche-weg');
  feld.oninput = () => { nSuche = feld.value; weg.classList.toggle('hidden', !nSuche); listeZeichnen(); };
  feld.onkeydown = e => { if (e.key === 'Enter') feld.blur(); if (e.key === 'Escape') { feld.value = ''; feld.oninput(); } };
  weg.onclick = () => { feld.value = ''; feld.oninput(); feld.focus(); };
  $inhalt.querySelectorAll('[data-nfilter]').forEach(b => b.onclick = () => { nFilter = b.dataset.nfilter; $inhalt.querySelectorAll('[data-nfilter]').forEach(x => x.classList.toggle('an', x === b)); listeZeichnen(); });
}

// Meldung von eBay auf das Wichtige kürzen: Überschrift, Text, Nummern. Kleingedrucktes fällt weg, der ganze Text bleibt auf Knopfdruck da.
function ebayKurz(text, betreff) {
  const ganz = String(text || '').trim(), ende = ganz.search(/E-Mail-Referenz|Bitte beachten Sie unsere\s+(Nutzungsbedingungen|AGB)|E-Mail-Einstellungen|Unser Kundenservice\s?,|eBay\s+S\s?\.\s?à|(©\s*)?1995\s?[-–]\s?20\d\d/i);
  const gleich = s => normal(s).replace(/[^a-z0-9]/g, ''), zeilen = (ende > 0 ? ganz.slice(0, ende) : ganz).split(/\n+/).map(z => z.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const titel = String(betreff || '').trim() || zeilen[0] || 'Meldung von eBay', fakten = [], rest = [];
  for (let i = 0; i < zeilen.length; i++) {
    const z = zeilen[i], einzeilig = z.match(/^([A-ZÄÖÜ][^:.!?]{2,34}):\s+(\S.{0,80})$/), nur = /^[A-ZÄÖÜ][^:.!?]{2,34}:$/.test(z) && zeilen[i + 1] && zeilen[i + 1].length <= 80 && !/:$/.test(zeilen[i + 1]);
    if (nur || einzeilig) {
      // Steht direkt vor den Nummern eine Zeile ohne Satzzeichen, ist das der Artikel
      if (!fakten.length && rest.length > 1 && !/[.!?:,]$/.test(rest[rest.length - 1])) fakten.push(['Artikel', rest.pop()]);
      const [n, w] = nur ? [z.slice(0, -1), zeilen[++i]] : [einzeilig[1], einzeilig[2]];
      if (!/^nutzername/i.test(n)) fakten.push([n, w]); // steht schon oben im Chat
      continue;
    }
    if (/^(hallo|guten tag|hi|liebe[rs]?)\b.{0,50}[,!]$/i.test(z) || gleich(z) === gleich(titel) || (z.length < 50 && /(ansehen|anzeigen|aufrufen)$/i.test(z))) continue;
    rest.push(z);
  }
  return { titel, text: rest.join('\n'), fakten, ganz };
}
const ebayAuf = new Set(); // aufgeklappte eBay-Meldungen (bleiben beim Neuzeichnen offen)
// Nur die neueste Meldung ist offen, ältere sind eine Zeile zum Antippen
function ebayMeldung(m, neueste) {
  const k = ebayKurz(m.text, m.thema), s = String(m.datum) + k.titel, voll = s + '|ganz';
  const bild = /geschlossen|abgeschlossen|erledigt/i.test(k.titel) ? '✅' : /erstatt/i.test(k.titel) ? '💶' : /r(ü|ue)ckgabe|r(ü|ue)cksend|zur(ü|ue)ckgeben/i.test(k.titel) ? '↩️' : '📦';
  const dl = l => l.length ? `<dl>${l.map(([n, w]) => `<div><dt>${esc(n)}</dt><dd>${esc(w)}</dd></div>`).join('')}</dl>` : '';
  const inhalt = `${dl(k.fakten)}<div class="eb-text">${k.text ? `<p>${esc(k.text)}</p>` : ''}<details class="eb-ganz" data-ebauf="${esc(voll)}"${ebayAuf.has(voll) ? ' open' : ''}><summary>Ganzer Text von eBay</summary><div>${esc(k.ganz)}</div></details></div>`;
  const kopf = `<span class="eb-bild">${bild}</span><span class="eb-titel"><b>${esc(k.titel)}</b><small class="hinweis">eBay · ${nUhr(m.datum)}</small></span>`;
  return neueste ? `<div class="blase ebay"><div class="eb-kopf">${kopf}</div>${inhalt}</div>`
    : `<details class="blase ebay" data-ebauf="${esc(s)}"${ebayAuf.has(s) ? ' open' : ''}><summary class="eb-kopf">${kopf}</summary>${inhalt}</details>`;
}
// „… hat eine Frage zu Artikel Nr. 123456789012: Titel“ → nur der Titel
const themaKurz = s => String(s || '').replace(/^.*Artikel\s*(?:Nr\.?)?\s*#?\d{9,}\s*[:,–-]?\s*/, '') || String(s || '');
let nKaeufeAuf = null; // bei welchem Käufer die Käufe aufgeklappt sind
function nachrichtDetail(nid) {
  const offen = S.daten.nachrichten.find(x => x.id === nid);
  if (!offen) { offeneNachricht = null; return nachrichten(); }
  // ganzer Chat mit diesem Kunden; geantwortet wird in der neuesten Unterhaltung
  const gruppe = S.daten.nachrichten.filter(x => kundeSchl(x) === kundeSchl(offen)).sort((x, y) => x.datum.localeCompare(y.datum));
  // Geantwortet wird nie auf eine Meldung von eBay (Rückgabe usw.), sondern auf die neueste Käufer-Nachricht
  const n = offen.angebot ? offen : ([...gruppe].reverse().find(x => !x.angebot && !x.vonEbay && (x.artikelId || !live())) || [...gruppe].reverse().find(x => !x.angebot && !x.vonEbay) || offen);
  const a = nArtikel(n);
  const alle = gruppe.flatMap(g => g.verlauf.map(m => ({ ...m, thema: g.betreff }))).sort((x, y) => String(x.datum).localeCompare(String(y.datum)));
  let thema = '', tagVorher = '';
  // Tag nur einmal als Trenner, in der Blase steht nur die Uhrzeit. Wer schreibt, sieht man an Seite und Farbe.
  const letzteMeldung = [...alle].reverse().find(m => m.von === 'ebay');
  const blasen = alle.map(m => {
    const tag = nTag(m.datum), neuerTag = tag !== tagVorher ? `<div class="chat-tag">${tagVorher = tag}</div>` : '';
    if (m.von === 'ebay') return neuerTag + ebayMeldung(m, m === letzteMeldung);
    const trenner = gruppe.length > 1 && m.thema !== thema ? `<div class="chat-thema">${esc(themaKurz(thema = m.thema))}</div>` : '';
    return neuerTag + trenner + `<div class="blase ${m.von === 'ich' ? 'ich' : ''}">${esc(String(m.text || '').trim())}<span class="chat-uhr">${nUhr(m.datum)}</span></div>`;
  }).join('');
  $inhalt.innerHTML = `
    <div class="zeile chat-leiste"><button class="btn ghost klein" id="zurueck">← Zurück</button>
      <span class="zeile" style="gap:6px"><button type="button" class="btn ghost klein" id="n-ungelesen" title="Als ungelesen markieren">● Ungelesen</button><button type="button" class="btn ghost klein rot-text" id="n-loeschen" title="Chat löschen">🗑 Löschen</button></span></div>
    <div class="n-kopf">${nBild(n, a)}<div><h2>${esc(offen.kaeufer)}</h2><p class="hinweis">${a ? `${esc(a.titel)}<br><b>${euro(a.preis)}</b> · ${a.bestand} auf Lager` : gruppe.length > 1 ? `${gruppe.length} ${gruppe.every(x => x.vonEbay) ? 'Meldungen von eBay' : 'Unterhaltungen'}` : n.vonEbay ? 'Meldung von eBay' : esc(themaKurz(n.betreff))}</p></div></div>
    ${(() => { // Verknüpfung zu den Käufen dieses Kunden
      const kaeufe = alleVerkaeufe().filter(v => (v.kaeufer || '').toLowerCase() === (offen.kaeufer || '').toLowerCase()).sort((x, y) => y.datum.localeCompare(x.datum));
      if (!kaeufe.length) return '';
      const status = v => v.zugestellt ? '✅ zugestellt ' + datum(v.zugestellt) : v.status === 'versendet' ? '🚚 unterwegs' + (v.lieferungBis ? ' · bis ' + datum(v.lieferungBis) : '') : '📦 zu versenden';
      const v0 = kaeufe[0]; // zugeklappt: nur der letzte Kauf und wo das Paket ist
      return `<details class="karte n-kaeufe" id="n-kaeufe"${nKaeufeAuf === offen.kaeufer ? ' open' : ''}><summary><span><b>🛒 ${kaeufe.length === 1 ? '1 Kauf' : kaeufe.length + ' Käufe'}</b><small class="hinweis">Letzter ${datum(v0.datum)} · ${status(v0)}</small></span></summary>
        ${kaeufe.slice(0, 5).map(v => `<div class="n-kauf"><button type="button" class="ad-verkauf" data-nverkauf="${esc(v.id)}"><span>${datum(v.datum)} · ${esc(v.titel)}${v.menge > 1 ? ' ×' + v.menge : ''}<br><small class="hinweis">${status(v)}</small></span><b>${euro(v.preis * v.menge)} ›</b></button>
          ${v.sendungsnr ? `<div class="n-sendung">${sendungKnopf(v, false)}<button type="button" class="btn ghost klein" data-sendein="${esc(v.id)}">➕ Nummer in Antwort</button></div>` : ''}</div>`).join('')}</details>`;
    })()}
    ${gruppe.some(x => x.vonEbay && /r(ü|ue)ckgabe|r(ü|ue)cksend/i.test(x.betreff || '')) ? '<button type="button" class="btn ghost klein" id="n-zur-rueckgabe" style="margin-bottom:10px">↩️ Zur Rückgabe</button>' : ''}
    <div class="karte chat">${blasen}</div>
    ${n.angebot ? angebotKarte(n) : ''}
    ${n.vonEbay ? `<div class="karte"><p class="hinweis eb-hinweis" style="margin:0 0 12px">Auf Meldungen von eBay kann man nicht antworten.</p>${n.link ? `<a class="btn" href="${esc(n.link)}" target="_blank" rel="noopener">Bei eBay öffnen</a>` : '<a class="btn" href="https://www.ebay.de/sh/ord/returns" target="_blank" rel="noopener">Rückgaben bei eBay</a>'}</div>` : ''}
    <div class="karte"${n.angebot || n.vonEbay ? ' hidden' : ''}>
      <h3>Deine Antwort</h3>
      <textarea id="antwort" aria-label="Deine Antwort" placeholder="Schreiben oder mit dem 🎤 der Tastatur sprechen">${esc(n.entwurf || '')}</textarea>
      <div class="n-helfer"><button class="btn klein ghost" id="ki-vorschlag">✨ KI-Vorschlag${kiPreis('antwort')}</button><button type="button" class="btn klein ghost" id="ki-verbessern">🪄 Verbessern${KI_FREI}</button><button type="button" class="btn klein ghost" id="ki-zurueck" hidden>↩️ Mein Text zurück</button></div>
      <div class="zeile rechts" style="margin-top:10px">${n.link ? `<a class="btn ghost" href="${esc(n.link)}" target="_blank" rel="noopener">Bei eBay öffnen</a>` : ''}${!live() || n.artikelId ? '<button class="btn gruen" id="senden">Senden …</button>' : ''}</div>
      ${live() && !n.artikelId ? '<p class="hinweis">Ohne Artikel – Antworten nur direkt bei eBay möglich.</p>' : ''}
    </div>`;
  // Beim Öffnen gleich zur neuesten Nachricht springen (nicht bei jedem Neuzeichnen)
  if (chatGescrollt !== nid) { chatGescrollt = nid; setTimeout(() => { const b = [...$inhalt.querySelectorAll('.chat .blase')].pop(); if (b && offeneNachricht === nid) b.scrollIntoView({ block: 'center' }); }, 60); }
  $inhalt.querySelectorAll('[data-ebauf]').forEach(d => d.ontoggle = () => { ebayAuf[d.open ? 'add' : 'delete'](d.dataset.ebauf); });
  const kd = document.getElementById('n-kaeufe'); if (kd) kd.ontoggle = () => { nKaeufeAuf = kd.open ? offen.kaeufer : null; };
  const ta = document.getElementById('antwort');
  ta.oninput = () => { n.entwurf = ta.value; speichern(); };
  document.getElementById('zurueck').onclick = () => { offeneNachricht = null; zeichnen(); };
  const zr = document.getElementById('n-zur-rueckgabe'); if (zr) zr.onclick = () => { offeneNachricht = null; nachrReiter = 'rueckgabe'; zeichnen(); window.scrollTo(0, 0); };
  // Sichtbare Alternative zu den Wisch-Gesten in der Liste
  document.getElementById('n-ungelesen').onclick = () => { alsUngelesen(gruppe[gruppe.length - 1]); offeneNachricht = null; zeichnen(); window.scrollTo(0, 0); toast('Als ungelesen markiert'); };
  document.getElementById('n-loeschen').onclick = () => {
    chatLoeschen({ liste: gruppe, neueste: gruppe[gruppe.length - 1] });
    document.getElementById('dialog').addEventListener('close', () => {
      if (!S.daten.nachrichten.some(x => x.id === offen.id)) { offeneNachricht = null; zeichnen(); window.scrollTo(0, 0); }
    }, { once: true });
  };
  $inhalt.querySelectorAll('[data-nverkauf]').forEach(b => b.onclick = () => verkaufDetails(b.dataset.nverkauf));
  $inhalt.querySelectorAll('[data-sendein]').forEach(b => b.onclick = () => {
    const v = alleVerkaeufe().find(x => x.id === b.dataset.sendein), ta = document.getElementById('antwort'); if (!v || !ta) return;
    const t = sendungText(v), gruss = ta.value.search(/\n\n(Viele Grüße|Mit freundlichen|Beste Grüße)/);
    ta.value = !ta.value.trim() ? t : gruss > 0 ? ta.value.slice(0, gruss) + '\n\n' + t + ta.value.slice(gruss) : ta.value.trimEnd() + '\n\n' + t;
    ta.dispatchEvent(new Event('input')); ta.scrollIntoView({ block: 'center', behavior: 'smooth' }); toast('✓ Sendungsnummer eingefügt');
  });
  // KI schreibt einen Antwort-Entwurf aus dem ganzen Chat. Gesendet wird nur nach deiner Bestätigung.
  const kiAntwort = async () => {
    const verlauf = gruppe.flatMap(g => g.verlauf).sort((x, y) => String(x.datum).localeCompare(String(y.datum))).slice(-12)
      .map(m => ({ von: m.von, text: String(m.text).slice(0, 1500) }));
    return live()
      ? (await api('/api/entwurf', { kaeufer: n.kaeufer, betreff: n.betreff, verlauf, signatur: S.einst.signatur, shopName: shopName(), ton: S.einst.ton, artikel: a ? { titel: a.titel, preis: a.preis, bestand: a.bestand } : null, bestellungen: kiBestellungen(n.kaeufer) })).text
      : `Hallo ${n.kaeufer},\n\nvielen Dank für Ihre Nachricht! [Demo: Hier steht im Live-Modus der KI-Vorschlag.]\n\n${unterschrift()}`;
  };
  document.getElementById('ki-vorschlag').onclick = async ev => {
    const k = ev.currentTarget;
    if (ta.value.trim() && !confirm('Deinen bisherigen Text durch den KI-Vorschlag ersetzen?')) return;
    // Im Hintergrund schon vorbereiteter Entwurf: beim ersten Tippen sofort nehmen (kostet nichts extra)
    if (n.kiEntwurf && !ta.value.trim() && !n.kiEntwurfGenutzt) { ta.value = n.kiEntwurf; n.kiEntwurfGenutzt = true; ta.focus(); return toast('Vorschlag fertig – bitte prüfen und ggf. [Lücken] ausfüllen'); }
    k.disabled = true; k.textContent = '✨ Schreibt …'; ta.classList.add('ki-laedt');
    try {
      ta.value = await kiAntwort(); ta.focus();
      toast('Vorschlag fertig – bitte prüfen und ggf. [Lücken] ausfüllen');
    } catch (err) { toast('KI-Vorschlag fehlgeschlagen: ' + err.message); }
    k.disabled = false; k.innerHTML = '✨ KI-Vorschlag' + kiPreis('antwort'); ta.classList.remove('ki-laedt');
  };
  // Selbst geschriebenen Text verbessern (Inhalt bleibt) – mit einem Tipp zurück zum eigenen Text
  document.getElementById('ki-verbessern').onclick = async ev => {
    const k = ev.currentTarget, vorher = ta.value, zurueck = document.getElementById('ki-zurueck');
    if (!vorher.trim()) { ta.focus(); return toast('Schreib zuerst deine Antwort – dann verbessere ich sie'); }
    k.disabled = true; k.textContent = '🪄 Verbessert …'; ta.readOnly = true; ta.classList.add('ki-laedt');
    try {
      const verlauf = gruppe.flatMap(g => g.verlauf).sort((x, y) => String(x.datum).localeCompare(String(y.datum))).slice(-6).map(m => ({ von: m.von, text: String(m.text).slice(0, 1500) }));
      const r = live() ? await api('/api/verbessern', { text: vorher, kaeufer: n.kaeufer, verlauf, signatur: S.einst.signatur, shopName: shopName(), ton: S.einst.ton })
        : { text: `${vorher.trim()}\n\n[Demo: Im Live-Modus steht hier dein verbesserter Text.]` }, neu = r.text;
      // Inzwischen neu gezeichnet oder schon gesendet? Dann nichts überschreiben
      if (!ta.isConnected) return toast('Die Nachricht wurde inzwischen neu geladen – bitte nochmal „Text verbessern“ tippen');
      ta.value = neu; ta.dispatchEvent(new Event('input'));
      zurueck.hidden = false;
      zurueck.onclick = () => { ta.value = vorher; ta.dispatchEvent(new Event('input')); zurueck.hidden = true; toast('Dein Text ist wieder da'); };
      toast(r.pruefen?.length ? `⚠️ Bitte genau prüfen: ${r.pruefen.join(', ')} hat sich geändert` : '✓ Verbessert – bitte kurz prüfen');
    } catch (err) { toast('Verbessern fehlgeschlagen: ' + err.message); }
    finally { k.disabled = false; k.innerHTML = '🪄 Verbessern' + KI_FREI; ta.readOnly = false; ta.classList.remove('ki-laedt'); }
  };
  const sendenKnopf = document.getElementById('senden');
  if (sendenKnopf) sendenKnopf.onclick = () => {
    const text = ta.value.trim();
    if (!text) return toast('Bitte zuerst einen Text eingeben');
    bestaetigen(`Diese Antwort wirklich an <b>${esc(n.kaeufer)}</b> senden?`, text, async () => {
      try {
        if (live()) await api('/api/senden', { nachrichtId: n.id, artikelId: n.artikelId, kaeufer: n.kaeufer, text });
        n.verlauf.push({ von: 'ich', text, datum: new Date().toISOString() });
        n.status = 'beantwortet'; n.entwurf = ''; speichern();
        toast(live() ? 'Antwort an eBay gesendet' : 'Gesendet (Demo – nichts verlässt den Browser)');
        nachrichtDetail(nid); zeichnenKopf();
      } catch (err) { toast('Senden fehlgeschlagen: ' + err.message); }
    });
  };
  if (n.angebot) angebotVerbinden(n, nid);
  const neu = gruppe.filter(ungelesen).map(x => x.id);
  if (neu.length) alsGelesen(neu);
}

// Preisvorschlag: annehmen, ablehnen oder Gegenangebot – immer erst nach Bestätigung
// Ergebnis eines Preisvorschlags: Hat der Käufer danach gekauft (Vorschlag oder Gegenangebot angenommen)?
function angebotErgebnis(n) {
  const o = n.angebot, ab = new Date(n.datum).getTime() - 864e5;
  const kauf = S.daten.verkaeufe.find(v => (v.artikelNr === o.itemId || v.sku === o.itemId) && (v.kaeufer || '').toLowerCase() === (n.kaeufer || '').toLowerCase() && new Date(v.datum).getTime() >= ab);
  const st = n.erledigt || o.erledigt || '';
  if (kauf) return { text: /gegen/i.test(st) || o.gegen ? `✅ Dein Gegenangebot wurde angenommen – verkauft für ${euro(kauf.preis)}` : `✅ Angenommen – verkauft für ${euro(kauf.preis)}`, klasse: 'gruen' };
  if (o.gegen && o.gegen.status === 'Declined') return { text: '❌ Käufer hat dein Gegenangebot abgelehnt', klasse: 'grau' };
  if (o.gegen && o.gegen.status === 'Expired') return { text: '⌛ Dein Gegenangebot ist abgelaufen', klasse: 'grau' };
  if (/gegen/i.test(st) || o.gegen) {
    const seit = o.gegen?.datum ? new Date(o.gegen.datum).getTime() : new Date(n.datum).getTime();
    return Date.now() - seit < 24 * 36e5 ? { text: '⏳ Gegenangebot gesendet – Käufer hat noch nicht geantwortet', klasse: 'gelb' }
      : { text: '⌛ Käufer hat auf dein Gegenangebot nicht reagiert', klasse: 'grau' };
  }
  return { text: st || 'erledigt', klasse: /abgelehnt|abgelaufen|zurück/i.test(st) ? 'grau' : 'gruen' };
}
function angebotKarte(n) {
  const o = n.angebot, erledigt = n.status !== 'neu';
  const erg = erledigt ? angebotErgebnis(n) : null;
  return `<div class="karte"><h3>💶 Preisvorschlag</h3>
    <p style="font-size:22px;font-weight:700;margin:4px 0">${euro(o.preis)}${o.menge > 1 ? ` × ${o.menge}` : ''}</p>
    <p class="hinweis">${o.sofort ? `Dein Preis: ${euro(o.sofort)}` : ''}${o.ablauf && !erledigt ? ` · läuft ab ${zeit(o.ablauf)}` : ''}</p>
    ${o.gegen ? `<p style="margin:6px 0">↩️ Dein Gegenangebot: <b>${euro(o.gegen.preis)}</b>${o.gegen.datum ? ` <span class="hinweis">(${zeit(o.gegen.datum)})</span>` : ''}</p>` : ''}
    ${erledigt ? `<p class="angebot-erg ${erg.klasse}">${esc(erg.text)}</p>` : `
    <div class="zeile" style="gap:8px;flex-wrap:wrap">
      <button class="btn gruen" id="bo-an">Annehmen</button>
      <button class="btn ghost" id="bo-ab">Ablehnen</button>
    </div>
    <label for="bo-preis" style="margin-top:12px">Gegenangebot (€)</label>
    <div class="zeile" style="gap:8px"><input id="bo-preis" type="number" min="0" step="0.01" value="${o.sofort ? Math.round((o.preis + o.sofort) / 2 * 100) / 100 : ''}" style="flex:1"><button class="btn" id="bo-gegen">Gegenangebot …</button></div>`}
  </div>`;
}
function angebotVerbinden(n, nid) {
  const o = n.angebot;
  const ausfuehren = (aktion, frage, preis, fertig) => bestaetigen(frage, '', async () => {
    try {
      if (live()) await api('/api/preisvorschlag', { aktion, itemId: o.itemId, bestOfferId: o.bestOfferId, preis, menge: o.menge });
      n.status = 'beantwortet'; n.erledigt = fertig;
      if (aktion === 'gegen') { o.gegen = { preis, datum: new Date().toISOString() }; n.verlauf.push({ von: 'ich', gegen: true, datum: o.gegen.datum, text: 'Gegenangebot: ' + euro(preis) }); }
      speichern();
      toast(live() ? fertig + ' – an eBay gesendet' : fertig + ' (Demo)');
      nachrichtDetail(nid); zeichnenKopf();
    } catch (err) { toast('Fehlgeschlagen: ' + err.message); }
  });
  const an = document.getElementById('bo-an'); if (!an) return;
  an.onclick = () => ausfuehren('annehmen', `Preisvorschlag von <b>${esc(n.kaeufer)}</b> über <b>${euro(o.preis)}</b> annehmen? Der Artikel ist dann verkauft.`, null, 'Angenommen');
  document.getElementById('bo-ab').onclick = () => ausfuehren('ablehnen', `Preisvorschlag von <b>${esc(n.kaeufer)}</b> ablehnen?`, null, 'Abgelehnt');
  document.getElementById('bo-gegen').onclick = () => {
    const p = parseFloat(String(document.getElementById('bo-preis').value).replace(',', '.'));
    if (!(p > 0)) return toast('Bitte einen Preis eingeben');
    ausfuehren('gegen', `Gegenangebot über <b>${euro(p)}</b> an <b>${esc(n.kaeufer)}</b> senden?`, p, 'Gegenangebot ' + euro(p) + ' gesendet');
  };
}


// Hell / Dunkel / Automatisch (folgt der iPhone-Einstellung)
const dunkelAbfrage = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
// Edle Designs: Gold & Smaragd sind dunkel, Roségold ist hell
const EDLE_DESIGNS = { gold: { dunkel: true, farbe: '#17130b' }, smaragd: { dunkel: true, farbe: '#031b14' }, rose: { dunkel: false, farbe: '#9c4555' } };
function designAnwenden() {
  const m = S.einst.design || 'auto', edel = EDLE_DESIGNS[m];
  const dunkel = edel ? edel.dunkel : m === 'dunkel' || (m === 'auto' && !!dunkelAbfrage?.matches);
  const h = document.documentElement;
  h.classList.toggle('dunkel', dunkel);
  h.classList.toggle('thema', !!edel);
  Object.keys(EDLE_DESIGNS).forEach(n => h.classList.toggle('thema-' + n, m === n));
  const tc = document.querySelector('meta[name=theme-color]'); if (tc) tc.content = edel ? edel.farbe : dunkel ? '#2a3a9a' : '#3f66ff';
}
dunkelAbfrage?.addEventListener?.('change', () => designAnwenden());

// Eigener Name oben in der Leiste (und als Name beim „Zum Home-Bildschirm“-Hinzufügen)
const STANDARD_NAME = 'Enba Store';
function appNameAnwenden() {
  const n = (S.einst.appName || '').trim() || STANDARD_NAME;
  const el = document.getElementById('app-name'); if (el) el.textContent = n;
  document.title = n + ' – eBay im Blick';
  const m = document.querySelector('meta[name="apple-mobile-web-app-title"]'); if (m) m.content = n;
}
function einstellungen() {
  const e = S.einst;
  const dm = e.design || 'auto';
  $inhalt.innerHTML = `<h2>Einstellungen</h2>
    <div class="karte"><h3>🏷️ App-Name</h3>
      <label for="e-appname" style="margin-top:0">Name oben in der Leiste</label>
      <input id="e-appname" maxlength="22" value="${esc(e.appName || '')}" placeholder="${STANDARD_NAME}">
      <p class="hinweis" style="margin-bottom:0">Leer lassen = „${STANDARD_NAME}“. Fürs Symbol auf dem Home-Bildschirm kannst du den Namen beim Hinzufügen auch selbst eintippen.</p>
    </div>
    <div class="karte"><h3>🎨 Design</h3>
      <div class="design-wahl">${[['hell', 'Hell'], ['dunkel', 'Dunkel'], ['auto', 'Automatisch']].map(([w, t]) => `<button data-design="${w}" class="${dm === w ? 'aktiv' : ''}"><i class="vs-${w}"></i>${t}</button>`).join('')}
        <div class="edel-titel">✨ Edel</div>
        ${[['gold', 'Gold'], ['rose', 'Roségold'], ['smaragd', 'Smaragd']].map(([w, t]) => `<button data-design="${w}" class="${dm === w ? 'aktiv' : ''}"><i class="vs-${w}"></i>${t}</button>`).join('')}</div>
      <p class="hinweis" style="margin-bottom:0">Automatisch = wie am iPhone eingestellt</p>
    </div>
    <div class="karte"><h3>Modus</h3>
      <select id="e-modus"><option value="demo">Demo (Testdaten)</option><option value="live">Live (echtes eBay-Konto)</option></select>
      <div id="live-felder">
        <label>Adresse deines Workers</label><input id="e-url" placeholder="https://shop-cockpit.DEINNAME.workers.dev" value="${esc(e.workerUrl || (aufWorker() ? location.origin : ''))}">
        <label>App-Schlüssel</label><input id="e-key" type="password" value="${esc(e.appSchluessel)}">
        <div class="zeile" style="margin-top:10px"><button class="btn ghost" id="e-ebay">eBay-Konto verbinden</button><button class="btn ghost" id="e-test">Verbindung testen</button></div>
      </div>
    </div>
    <div class="karte"><h3>✍️ Antworten</h3>
      <label style="margin-top:0">Gruß am Ende jeder Antwort</label><input id="e-sig" value="${esc(e.signatur)}">
      <label>Shop-Name unter dem Gruß</label><input id="e-shopname" maxlength="40" value="${esc(shopName())}" placeholder="z. B. Enba Store">
      <p class="hinweis" style="margin:4px 0 0">Erscheint so: „${esc(e.signatur || 'Viele Grüße')}<br>Ihr ${esc(shopName() || '…')}“ – in automatischen Nachrichten und neuen Nachrichten an Käufer.</p>
      <label style="display:flex;gap:8px;align-items:center;color:var(--text);margin-top:14px"><input type="checkbox" id="e-bewertung" ${e.bewertungBitte ? 'checked' : ''}> 7 Tage nach dem Kauf automatisch um Bewertung bitten</label>
      <p class="hinweis" style="margin-bottom:0">7 Tage nach dem Kauf geht eine freundliche Nachricht an den Käufer – einmal pro Bestellung, nur wenn sie versendet ist und nichts zurückgegeben wird. Gilt für Bestellungen ab dem Einschalten; gesendet wird einmal am Tag zwischen 10 und 20 Uhr.</p>
      <button class="btn ghost klein" id="e-bew-status" style="margin-top:10px">⭐ Bewertungs-Bitten ansehen</button>
    </div>
    <div class="karte"><h3>📲 Meldungen aufs Handy</h3>
      <p class="hinweis">Verkauf, Nachricht, Preisvorschlag, wenig Bestand – auch wenn die App zu ist.
      ${istIOS() && !istHomeApp() ? '<br><b>iPhone:</b> App erst über das Home-Bildschirm-Symbol öffnen.' : ''}</p>
      <div class="zeile"><button class="btn" id="p-an" ${pushMoeglich() ? '' : 'disabled'}>Meldungen aktivieren</button>
      <button class="btn ghost" id="p-test" ${pushMoeglich() ? '' : 'disabled'}>Test-Meldung</button></div>
      ${!pushMoeglich() ? '<p class="hinweis">Nur in der Online-App mit App-Schlüssel.</p>' : ''}
    </div>
    ${siriKarte()}
    ${kiKostenKarte()}
    ${(() => { const g = guthaben(), r = guthabenRest(); return `<div class="karte" id="e-google"><h3>💳 Google-Guthaben (KI-Bilder &amp; Sprache)</h3>
      ${g.leer ? '<p class="hinweis" style="background:#fee2e2;color:#991b1b;padding:8px 10px;border-radius:8px;margin-top:0">Google meldet: Guthaben aufgebraucht. Bitte aufladen und den neuen Betrag hier eintragen.</p>' : ''}
      ${g.betrag != null ? `<p style="margin:0 0 6px">Noch ca. <b style="font-size:20px">${euro(r)}</b> von ${euro(g.betrag)}</p>
        <p class="hinweis" style="margin:0 0 10px">Seit ${new Date(g.seit).toLocaleDateString('de-DE')} verbraucht: ca. ${euro(g.verbraucht)} · ${g.bilder} KI-Bild${g.bilder === 1 ? '' : 'er'} · ${g.sprache} Diktat${g.sprache === 1 ? '' : 'e'}</p>` : '<p class="hinweis" style="margin-top:0">Trag ein, wie viel Guthaben du bei Google hast. Die App zieht dann die ungefähren Kosten jedes KI-Bilds und Diktats ab.</p>'}
      <label for="e-g-betrag" style="margin-top:0">Guthaben laut Google (nach dem Aufladen neu eintragen)</label>
      <div class="zeile" style="gap:8px"><div class="mit-einheit" style="max-width:160px"><input id="e-g-betrag" type="number" min="0" step="0.01" inputmode="decimal" placeholder="z. B. 20"><span>€</span></div><button class="btn klein" id="e-g-speichern">Speichern</button></div>
      ${verbrauchListe()}
      <a class="btn ghost klein" href="https://aistudio.google.com/" target="_blank" rel="noopener" style="margin-top:10px;display:inline-block">Echten Stand bei Google ansehen ↗</a>
      <p class="hinweis" style="margin:6px 0 0">Dort: Konto-Menü oder „Abrechnung“. Die Anzeige hier ist eine Schätzung – Google verrät den Kontostand der App nicht.</p>
    </div>`; })()}
    <div class="karte"><h3>📍 Artikelstandort</h3>
      <label for="e-plz" style="margin-top:0">PLZ, wo deine Artikel liegen (gilt für alle neuen Angebote)</label>
      <input id="e-plz" inputmode="numeric" maxlength="5" value="${esc(e.plz || '')}" placeholder="${STANDARD_PLZ}" style="max-width:160px">
    </div>
    <div class="karte"><h3>✨ Werbebilder</h3>
      <div class="raster2"><div><label for="e-marke" style="margin-top:0">Shop-Name (oben auf jedem Bild)</label><input id="e-marke" maxlength="24" value="${esc(e.marke || '')}" placeholder="z. B. MK Store"></div>
      <div><label style="margin-top:0">Farben</label><div class="stil-wahl">${Object.entries(STILE).map(([k, s]) => `<button data-stil="${k}" title="${esc(s.name)}" class="${stil() === s ? 'aktiv' : ''}" style="background:linear-gradient(135deg,${s.bg[0]},${s.bg[1]})"><i style="background:${s.akzent}"></i></button>`).join('')}</div></div></div>
    </div>
    <div class="karte"><h3>📦 Bestand</h3>
      <label style="margin-top:0">Standard-Mindestbestand (darunter gibt es eine Warnung)</label><input id="e-min" type="number" min="0" value="${e.mindestStandard}">
    </div>
    ${live() ? `<div class="karte" id="e-status"><h3>🩺 Status</h3><div id="e-status-liste">${statusListe()}</div><button class="btn ghost klein" id="e-status-pruefen" style="margin-top:8px">Nochmal prüfen</button></div>` : ''}
    <div class="karte" id="e-sicherung"><h3>💾 Sicherung</h3>
      ${live() ? `<p class="hinweis" style="margin-top:0">Deine Einstellungen werden automatisch bei deinem Worker gesichert (ohne App-Schlüssel). Bei neuem Handy einfach verbinden – die App bietet die Sicherung dann an.</p>
      <p style="margin:0 0 4px">Zuletzt synchronisiert: <b>${syncS().ok ? vorZeit(syncS().ok) : 'noch nie'}</b></p>
      <p style="margin:0 0 10px">Letzte Sicherung: <b id="e-s-zeit">${S.sicherung?.zeit ? datumZeit(S.sicherung.zeit) : 'noch keine'}</b></p>
      ${Object.keys(syncS().fehler).length ? `<div class="sync-fehler">${Object.entries(syncS().fehler).filter(([a]) => SYNC_NAMEN[a]).map(([a, f]) => `<div>⚠️ <b>${SYNC_NAMEN[a]}</b> fehlgeschlagen (${vorZeit(f.zeit)}): ${esc(f.text)}</div>`).join('')}${syncS().warte.length ? `<div>${syncS().warte.length} Änderung${syncS().warte.length === 1 ? '' : 'en'} warten auf Übertragung.</div>` : ''}<button class="btn klein" id="e-s-nochmal" style="margin-top:8px">Nochmal versuchen</button></div>` : ''}
      <div class="zeile" style="gap:8px"><button class="btn klein" id="e-s-jetzt">Jetzt sichern</button><button class="btn ghost klein" id="e-s-zurueck">Wiederherstellen</button></div>`
      : '<p class="hinweis" style="margin:0">Nur im Live-Modus (mit Worker).</p>'}
    </div>
    <div class="karte"><h3>Daten</h3><button class="btn ghost klein" id="e-reset">Demo-Daten zurücksetzen</button></div>`;
  siriVerbinden();
  const m = document.getElementById('e-modus'); m.value = e.modus;
  const lf = document.getElementById('live-felder'); lf.classList.toggle('hidden', e.modus !== 'live');
  const sp = (k, v) => { e[k] = v; speichern(); };
  $inhalt.querySelectorAll('[data-design]').forEach(b => b.onclick = () => {
    sp('design', b.dataset.design); designAnwenden();
    $inhalt.querySelectorAll('[data-design]').forEach(x => x.classList.toggle('aktiv', x === b));
  });
  m.onchange = () => { sp('modus', m.value); richtlinien = null; lf.classList.toggle('hidden', m.value !== 'live'); S.gesehen = null; S.neu = []; if (m.value === 'demo') { S.daten = demoDaten(); pruefeBestellungen(); } speichern(); zeichnenKopf(); };
  document.getElementById('e-marke').oninput = ev => sp('marke', ev.target.value);
  document.getElementById('e-appname').oninput = ev => { sp('appName', ev.target.value.trim()); appNameAnwenden(); };
  document.getElementById('e-g-speichern').onclick = () => {
    const v = Math.round(parseFloat(String(document.getElementById('e-g-betrag').value).replace(',', '.')) * 100) / 100;
    if (!(v >= 0)) return toast('Bitte einen Betrag eingeben, z. B. 20');
    guthabenSetzen(v); toast('✓ Google-Guthaben ' + euro(v) + ' gespeichert'); zeichnen();
  };
  document.getElementById('e-plz').onchange = ev => { const v = ev.target.value.trim(); if (!/^\d{5}$/.test(v)) { ev.target.value = e.plz || ''; return toast('Bitte eine 5-stellige PLZ eingeben'); } sp('plz', v); if (S.angebot) S.angebot.plz = v; toast('✓ PLZ ' + v + ' gespeichert'); };
  $inhalt.querySelectorAll('[data-stil]').forEach(b => b.onclick = () => { sp('stil', b.dataset.stil); $inhalt.querySelectorAll('[data-stil]').forEach(x => x.classList.toggle('aktiv', x === b)); });
  document.getElementById('e-url').onchange =ev => sp('workerUrl', ev.target.value.trim());
  document.getElementById('e-key').onchange = ev => sp('appSchluessel', ev.target.value.trim());
  document.getElementById('e-kihinter').onchange = ev => { S.einst.kiHintergrund = ev.target.checked; S.einst.kiHinterZeit = Date.now(); speichern(); nachreichen('/api/automatik', { kiHintergrund: ev.target.checked }); toast(ev.target.checked ? 'Antworten werden vorbereitet' : 'KI schreibt nur noch, wenn du tippst'); };
  document.getElementById('e-sig').onchange = ev => { sp('signatur', ev.target.value); nachreichen('/api/automatik', { signatur: ev.target.value }); };
  document.getElementById('e-shopname').onchange = ev => { sp('shopName', ev.target.value.trim()); nachreichen('/api/automatik', { shopName: ev.target.value.trim() }); toast('✓ Shop-Name gespeichert'); };
  document.getElementById('e-bewertung').onchange = ev => bewertungSchalten(ev.target.checked, ev.target);
  const bs = document.getElementById('e-bew-status'); if (bs) bs.onclick = () => { tab = 'nachrichten'; nachrReiter = 'bewertung'; bewUnter = 'bitten'; offeneNachricht = null; zeichnen(); window.scrollTo(0, 0); };
  document.getElementById('e-min').onchange = ev => { sp('mindestStandard', Math.max(0, parseInt(ev.target.value, 10) || 0)); einstGeaendert('standard'); };
  document.getElementById('e-ebay').onclick = () => {
    if (!workerAdresse()) return toast('Bitte zuerst die Worker-Adresse eintragen');
    window.open(workerAdresse() + '/auth/login?key=' + encodeURIComponent(e.appSchluessel), '_blank');
  };
  document.getElementById('e-test').onclick = async () => {
    try { const r = await api('/api/status'); toast(r.ebayVerbunden ? 'Verbunden ✓ eBay ist verknüpft' : 'Worker erreichbar, eBay noch nicht verknüpft'); }
    catch (err) { toast('Keine Verbindung: ' + err.message); }
  };
  document.getElementById('p-an').onclick = async ev => {
    ev.target.disabled = true;
    try { const n = await pushAktivieren(); toast(`Meldungen aktiviert ✓ (${n} Gerät${n > 1 ? 'e' : ''})`); }
    catch (err) { toast('Nicht geklappt: ' + err.message); }
    ev.target.disabled = false;
  };
  document.getElementById('p-test').onclick = async () => {
    try { const r = await api('/api/push-test', {}); toast(r.gesendet ? 'Test-Meldung gesendet' : 'Noch kein Gerät angemeldet – zuerst „Meldungen aktivieren“'); }
    catch (err) { toast('Fehler: ' + err.message); }
  };
  const sj = document.getElementById('e-s-jetzt');
  if (sj) sj.onclick = async () => {
    sj.disabled = true;
    try { await sicherungSenden(true); toast('✓ Gesichert'); zeichnen(); return; }
    catch (err) { toast('Sichern fehlgeschlagen: ' + err.message); }
    sj.disabled = false;
  };
  const ep = document.getElementById('e-status-pruefen');
  if (ep) { ep.onclick = async () => { ep.disabled = true; ep.textContent = 'Prüfe …'; await jetztNachholen(true); ep.disabled = false; ep.textContent = 'Nochmal prüfen'; }; zustandLaden(); }
  const sn = document.getElementById('e-s-nochmal');
  if (sn) sn.onclick = async () => { sn.disabled = true; sn.textContent = 'Versuche …'; await jetztNachholen(); zeichnen(); };
  const sz = document.getElementById('e-s-zurueck');
  if (sz) sz.onclick = async () => {
    try { const b = await api('/api/sicherung'); if (b.leer || !b.daten) return toast('Noch keine Sicherung vorhanden'); sicherungFragen(b, false); }
    catch (err) { toast('Laden fehlgeschlagen: ' + err.message); }
  };
  document.getElementById('e-reset').onclick = () => bestaetigen('Alle Demo-Daten zurücksetzen?', '', () => { S.daten = demoDaten(); S.gemeldet = {}; S.gesehen = S.daten.verkaeufe.map(v => v.id); S.neu = []; speichern(); pruefeBestand(); toast('Zurückgesetzt'); });
}

// ---------- Bewertungen: erhalten, Käufer bewerten, Bitten ----------
let bewUnter = 'erhalten', fbDaten = null, fbLaedt = false, fbFilter = 'alle';
const STERNE_NAMEN = { ItemAsDescribed: 'Artikel wie beschrieben', Communication: 'Kommunikation', ShippingTime: 'Versandzeit', ShippingAndHandlingCharges: 'Versandkosten' };
function fbDemo() {
  const t = n => new Date(Date.now() - n * 864e5).toISOString(), v = S.daten.verkaeufe;
  const texte = [['Positive', 'Super schnelle Lieferung, alles bestens! Gerne wieder.'], ['Positive', 'Top Verkäufer, Artikel wie beschrieben.'], ['Neutral', 'Ware ok, Versand hat etwas gedauert.'], ['Positive', 'Sehr freundlich, schnelle Antwort auf meine Frage.'], ['Negative', 'Verpackung war beschädigt.'], ['Positive', 'Alles prima, danke!']];
  return { punkte: 248, prozent: 98.9, monat: { pos: 14, neu: 1, neg: 0 }, jahr: { pos: 176, neu: 3, neg: 2 },
    sterne: { ItemAsDescribed: { wert: 4.9, anzahl: 160 }, Communication: { wert: 5, anzahl: 158 }, ShippingTime: { wert: 4.8, anzahl: 161 }, ShippingAndHandlingCharges: { wert: 4.9, anzahl: 150 } },
    liste: texte.map(([typ, text], i) => { const x = v[i % v.length]; return { id: 'fb' + i, von: x.kaeufer, punkteVon: 12 + i * 7, text, zeit: t(i * 2 + 1), typ, typDe: { Positive: 'positiv', Neutral: 'neutral', Negative: 'negativ' }[typ], itemId: x.artikelNr || x.sku, titel: x.titel, preis: x.preis, antwort: i === 4 ? null : null }; }),
    offen: v.slice(0, 4).map(x => ({ itemId: x.artikelNr || x.sku, titel: x.titel, kaeufer: x.kaeufer, transaktion: '1', vonKaeufer: ['Positive', null, 'Neutral', 'Positive'][v.indexOf(x)], zurueckAb: [Date.now() + 2 * 864e5, null, null, Date.now() + 5 * 864e5][v.indexOf(x)] })),
    kaeuferAuto: { an: false, lauf: null, bewertet: v.slice(4, 6).map((x, i) => ({ kaeufer: x.kaeufer, titel: x.titel, zeit: t(i + 1) })), fehler: [] } };
}
async function fbLaden(neu) {
  if (fbLaedt) return; fbLaedt = true;
  try { fbDaten = live() ? await api('/api/bewertungen') : fbDemo(); fbDaten.zeit = Date.now(); }
  catch (e) { fbDaten = { fehlerText: e.message }; }
  fbLaedt = false;
  if (tab === 'nachrichten' && nachrReiter === 'bewertung' && bewUnter !== 'bitten' && !offeneNachricht) nachrichten();
}
function fbBereit(box) {
  if (!fbDaten || (Date.now() - (fbDaten.zeit || 0) > 30 * 6e4 && !fbLaedt)) { if (!fbDaten) box.innerHTML = geruest('Lade Bewertungen von eBay …'); fbLaden(); if (!fbDaten) return false; }
  if (fbDaten.fehlerText) { box.innerHTML = `<div class="karte"><p class="rot-text">Bewertungen konnten nicht geladen werden: ${esc(fbDaten.fehlerText)}</p><button class="btn ghost klein" id="fb-nochmal">Nochmal</button></div>`; document.getElementById('fb-nochmal').onclick = () => { fbDaten = null; nachrichten(); }; return false; }
  return true;
}
const fbVerkauf = f => alleVerkaeufe().find(v => (v.artikelNr === f.itemId || v.sku === f.itemId) && (v.kaeufer || '').toLowerCase() === (f.von || f.kaeufer || '').toLowerCase());
// Bewertung auf Deutsch, das Original lässt sich aufklappen
const fbText = f => f.deutsch ? `<p style="margin:6px 0 2px">${esc(f.deutsch)}</p><details class="fb-original"><summary>Übersetzt · Original ansehen</summary>${esc(f.text)}</details>` : `<p style="margin:6px 0">${esc(f.text)}</p>`;
function fbErhaltenSeite() {
  const box = document.getElementById('bew-bereich'); if (!box || !fbBereit(box)) return;
  const d = fbDaten, symbol = { Positive: '🟢', Neutral: '⚪', Negative: '🔴' };
  const l = d.liste.filter(f => fbFilter === 'alle' || (fbFilter === 'gut' ? f.typ === 'Positive' : f.typ === 'Neutral' || f.typ === 'Negative'));
  const kritisch = d.liste.filter(f => (f.typ === 'Neutral' || f.typ === 'Negative') && !f.antwort).length;
  // „Kritisch“ zeigt immer alle, damit nichts übersehen wird
  const kurz = fbFilter === 'kritisch' ? { liste: l, knopf: '' } : dreiKurz('erhalten', l, 'Bewertungen', r => { const n = r.filter(f => f.typ !== 'Positive' && !f.antwort).length; return n ? n + ' kritisch' : ''; });
  const zahl = (n, k, t) => `<span class="fb-zahl ${k}"><b>${n}</b> ${t}</span>`;
  box.innerHTML = `
    <div class="karte fb-kopf">
      <div class="fb-gross"><b class="${d.prozent != null && d.prozent < 98 ? 'gelb-text' : 'gruen-text'}">${d.prozent != null ? String(d.prozent).replace('.', ',') + ' %' : '–'}</b><span class="hinweis">positiv (12 Monate)</span></div>
      <div class="fb-gross"><b>${d.punkte.toLocaleString('de-DE')}</b><span class="hinweis">Bewertungspunkte</span></div>
    </div>
    <div class="karte"><table>
      <tr><td>Letzte 30 Tage</td><td class="zahl">${zahl(d.monat.pos, 'gut', '🟢')} ${zahl(d.monat.neu, 'mittel', '⚪')} ${zahl(d.monat.neg, 'schlecht', '🔴')}</td></tr>
      <tr><td>Letzte 12 Monate</td><td class="zahl">${zahl(d.jahr.pos, 'gut', '🟢')} ${zahl(d.jahr.neu, 'mittel', '⚪')} ${zahl(d.jahr.neg, 'schlecht', '🔴')}</td></tr></table>
      ${Object.keys(d.sterne || {}).length ? `<h4 class="vari-h">Detaillierte Bewertungen</h4>${Object.entries(d.sterne).map(([k, v]) => `<div class="fb-stern"><span>${STERNE_NAMEN[k] || esc(k)}</span><span class="fb-sterne" style="--w:${v.wert / 5 * 100}%">★★★★★</span><b>${String(v.wert.toFixed(1)).replace('.', ',')}</b></div>`).join('')}` : ''}
    </div>
    ${kritisch ? `<div class="karte" style="background:rgba(255,59,48,.08)"><b>${kritisch} kritische Bewertung${kritisch > 1 ? 'en' : ''} ohne Antwort</b><p class="hinweis" style="margin:4px 0 0">Eine sachliche Antwort zeigt anderen Käufern, dass du dich kümmerst.</p></div>` : ''}
    <div class="segment">${[['alle', 'Alle'], ['gut', '🟢 Positiv'], ['kritisch', '⚪🔴 Kritisch']].map(([k, t]) => `<button data-fbf="${k}" class="${fbFilter === k ? 'aktiv' : ''}">${t}</button>`).join('')}</div>
    ${kurz.knopf}
    ${kurz.liste.map(f => { const v = fbVerkauf(f); return `<div class="karte fb-eintrag ${f.typ}">
      <div class="zeile" style="justify-content:space-between;gap:8px"><b>${symbol[f.typ] || '•'} ${esc(f.von)} <span class="hinweis">(${f.punkteVon})</span></b><span class="hinweis">${datum(f.zeit)}</span></div>
      ${fbText(f)}
      <button type="button" class="fb-artikel" ${v ? `data-fbvk="${esc(v.id)}"` : 'disabled'}>${esc(f.titel || 'Artikel ' + f.itemId)}${f.preis ? ' · ' + euro(f.preis) : ''}${v ? ' ›' : ''}</button>
      ${f.antwort ? `<div class="blase ich" style="margin-top:8px"><div class="hinweis">Deine Antwort</div>${esc(f.antwort)}</div>` : ''}
      ${f.typ !== 'Positive' ? fbLoeschZeile(f) : ''}
      <div class="zeile" style="gap:8px;flex-wrap:wrap">
      ${!f.antwort && live() ? `<button class="btn klein ${f.typ === 'Positive' ? 'ghost' : ''}" data-fbantw="${esc(f.id)}" style="margin-top:8px">↩️ Antworten</button>` : ''}
      ${f.typ !== 'Positive' ? `<button class="btn klein ghost" data-fbloesch="${esc(f.id)}" style="margin-top:8px">🛡 Löschung prüfen${kiPreis('loeschung')}</button>` : ''}</div>
    </div>`; }).join('') || '<div class="karte"><div class="leer">Keine Bewertungen</div></div>'}
    <button class="btn ghost klein" id="fb-neu">↻ Neu laden</button>`;
  dreiKurzVerbinden(box, fbErhaltenSeite);
  box.querySelectorAll('[data-fbf]').forEach(b => b.onclick = () => { fbFilter = b.dataset.fbf; fbErhaltenSeite(); });
  box.querySelectorAll('[data-fbvk]').forEach(b => b.onclick = () => verkaufDetails(b.dataset.fbvk));
  box.querySelectorAll('[data-fbantw]').forEach(b => b.onclick = () => fbAntworten(d.liste.find(f => f.id === b.dataset.fbantw)));
  box.querySelectorAll('[data-fbloesch]').forEach(b => b.onclick = () => fbLoeschung(d.liste.find(f => f.id === b.dataset.fbloesch)));
  document.getElementById('fb-neu').onclick = () => { fbDaten = null; nachrichten(); };
}
// ---------- Löschung einer schlechten Bewertung prüfen ----------
const LOESCH_GRUND = { beleidigend: 'Beleidigende Sprache', persoenlich: 'Persönliche Daten / Links im Text', falscher_artikel: 'Gehört zu einem anderen Artikel', erpressung: 'Drohung / Erpressung durch den Käufer',
  versand_extern: 'Verspätung durch den Paketdienst', ebay_selbst: 'Kritik nur an eBay', fall_gewonnen: 'eBay-Fall zu deinen Gunsten', keiner: 'Kein Löschgrund erkennbar' };
const CHANCE = { gut: ['🟢 Gute Chancen', 'gruen-text'], mittel: ['🟡 Vielleicht', 'gelb-text'], gering: ['🔴 Kaum Chancen', 'rot-text'] };
function fbLoeschZeile(f) {
  const b = (S.fbBeantragt || {})[f.id], p = f.pruefung;
  if (b) return `<p class="fb-loesch">🛡 Löschung beantragt am ${datum(b)}</p>`;
  if (p) return `<p class="fb-loesch"><span class="${CHANCE[p.chance][1]}">${CHANCE[p.chance][0]}</span> · ${esc(LOESCH_GRUND[p.grund] || '')}</p>`;
  return '';
}
function fbKontext(f) {
  const v = fbVerkauf(f);
  const chat = S.daten.nachrichten.filter(n => kundeSchl(n) === (f.von || '').toLowerCase()).flatMap(n => n.verlauf || []).sort((a, b) => String(a.datum).localeCompare(String(b.datum)));
  return { verkauf: v ? { bestellnr: v.bestellnr || '', datum: v.datum, artikel: v.titel, preis: v.preis, status: v.status, versendetAm: v.versendetAm || null, zugestellt: v.zugestellt || null, lieferungBis: v.lieferungBis || null, paketdienst: v.sendungsnr ? sendungLink(v).name : (v.versender || null), sendungsnummer: v.sendungsnr || null } : null, chat, v };
}
function fbLoeschDemo(f) {
  const beleidigt = /idiot|betrug|abzocke|scheiß/i.test(f.text);
  return { chance: beleidigt ? 'gut' : /versand|gedauert|spät/i.test(f.text) ? 'mittel' : 'gering', grund: beleidigt ? 'beleidigend' : /versand|gedauert|spät/i.test(f.text) ? 'versand_extern' : 'keiner',
    erklaerung: 'Demo: Im Live-Modus prüft die KI hier Bewertungstext, Versanddaten und euren Chat und sagt dir, ob ein Antrag bei eBay Chancen hat.',
    antrag: `Sehr geehrtes eBay-Team,\n\nich bitte um Prüfung der Bewertung von ${f.von} zu „${f.titel}“. Der Artikel wurde rechtzeitig verschickt; die Verzögerung lag laut Sendungsverfolgung beim Paketdienst.\n\nVielen Dank`,
    bitte: `Hallo ${f.von},\n\nes tut uns leid, dass nicht alles gepasst hat. Wir möchten das gerne wieder gutmachen – schreiben Sie uns einfach, was wir für Sie tun können.\n\nWenn danach alles in Ordnung ist, würden wir uns freuen, wenn Sie Ihre Bewertung über eBays „Bewertungsänderung“ anpassen.\n\nViele Grüße\nIhr ${shopName()}`,
    pruefen: ['Versanddatum und Sendungsverfolgung bei eBay ansehen'], zeit: new Date().toISOString(), mitKontext: true };
}
async function fbLoeschung(f, neu) {
  if (!f) return;
  const k = fbKontext(f);
  let p = !neu && f.pruefung?.mitKontext ? f.pruefung : null;
  if (!p) {
    dialog(`<h3>🛡 Löschung prüfen</h3><div class="blase">${esc(f.text)}</div><p class="pr-laedt"><span class="dreh">⏳</span> Prüfe Bewertung, Versand und Chat mit ${esc(f.von)} …</p>`, () => {});
    try { p = live() ? await api('/api/bewertung-loeschung', { feedback: { id: f.id, typ: f.typ, text: f.text, zeit: f.zeit, von: f.von, titel: f.titel, preis: f.preis }, verkauf: k.verkauf, chat: k.chat.slice(-12) }) : fbLoeschDemo(f); }
    catch (e) { document.getElementById('dialog').close(); return toast('Prüfung fehlgeschlagen: ' + e.message); }
    f.pruefung = p;
    if (!document.getElementById('dialog').open) return; // inzwischen geschlossen
  }
  const c = CHANCE[p.chance] || CHANCE.gering, beantragt = (S.fbBeantragt || {})[f.id];
  const html = `<h3>🛡 Löschung prüfen</h3>
    <div class="blase">${fbText(f)}</div>
    <div class="fb-urteil"><b class="${c[1]}">${c[0]}</b><span>${esc(LOESCH_GRUND[p.grund] || '')}</span></div>
    <p style="margin:6px 0">${esc(p.erklaerung)}</p>
    ${p.pruefen?.length ? `<p class="hinweis" style="margin:4px 0 0"><b>Vorher nachsehen:</b></p><ul class="fb-liste">${p.pruefen.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    ${k.v?.sendungsnr ? `<div class="sendung-box" style="margin-top:8px"><span><small class="hinweis">Sendung an ${esc(f.von)}</small><b>${esc(k.v.sendungsnr)}</b></span>${sendungKnopf(k.v, false)}</div>` : ''}
    ${p.antrag ? `<h4 class="vari-h">1. Antrag an eBay</h4>
      <textarea id="fbl-antrag" rows="6">${esc(p.antrag)}</textarea>
      <div class="zeile" style="gap:8px;flex-wrap:wrap;margin-top:8px"><button type="button" class="btn klein" id="fbl-kopie">📋 Text kopieren</button><a class="btn klein ghost" href="https://www.ebay.de/help/home" target="_blank" rel="noopener">eBay Hilfe & Kontakt öffnen</a></div>
      <p class="hinweis" style="margin:6px 0 0">Bei eBay: <b>Hilfe & Kontakt → Bewertungen → Bewertung entfernen lassen</b>, Bestellung wählen und den Text einfügen.</p>
      <label style="display:flex;gap:8px;align-items:center;color:var(--text);margin-top:8px"><input type="checkbox" id="fbl-erledigt" style="width:auto" ${beantragt ? 'checked' : ''}> Ich habe die Löschung beantragt</label>` : ''}
    <h4 class="vari-h">${p.antrag ? '2. ' : ''}Käufer um Änderung bitten</h4>
    <p class="hinweis" style="margin:0 0 6px">Zuerst Hilfe anbieten, dann freundlich um eine Bewertungsänderung bitten. Niemals etwas <i>für</i> die Änderung anbieten – das verbietet eBay.</p>
    <textarea id="fbl-bitte" rows="7">${esc(p.bitte)}</textarea>
    <div class="zeile rechts" style="gap:8px;margin-top:10px;flex-wrap:wrap">
      <button type="button" class="btn ghost klein" id="fbl-neu">↻ Neu prüfen</button>
      ${live() && f.itemId ? '<button type="button" class="btn klein" id="fbl-senden">✉️ Nachricht senden …</button>' : ''}
      <button class="btn ghost" value="nein" formnovalidate>Schließen</button></div>`;
  const d = document.getElementById('dialog');
  if (d.open) { document.getElementById('dialog-inhalt').innerHTML = html; } else dialog(html, () => {});
  const $ = id => document.getElementById(id);
  if ($('fbl-kopie')) $('fbl-kopie').onclick = async () => { try { await navigator.clipboard.writeText($('fbl-antrag').value); toast('✓ Kopiert – jetzt bei eBay einfügen'); } catch { $('fbl-antrag').select(); toast('Bitte Text markieren und kopieren'); } };
  if ($('fbl-erledigt')) $('fbl-erledigt').onchange = e => { S.fbBeantragt = S.fbBeantragt || {}; if (e.target.checked) S.fbBeantragt[f.id] = new Date().toISOString(); else delete S.fbBeantragt[f.id]; speichern(); };
  $('fbl-neu').onclick = () => fbLoeschung(f, true);
  if ($('fbl-senden')) $('fbl-senden').onclick = () => {
    const text = $('fbl-bitte').value.trim(); if (!text) return;
    d.close();
    setTimeout(() => bestaetigen(`Diese Nachricht an ${esc(f.von)} senden?`, text, async () => {
      try { await api('/api/nachricht-neu', { artikelId: f.itemId, kaeufer: f.von, betreff: 'Ihre Bewertung – können wir helfen?', text }); toast('✓ Nachricht gesendet'); }
      catch (e) { toast('Nicht gesendet: ' + e.message); }
    }), 260);
  };
  d.addEventListener('close', () => { if (tab === 'nachrichten' && bewUnter === 'erhalten' && !offeneNachricht) fbErhaltenSeite(); }, { once: true });
}
function fbAntworten(f) {
  if (!f) return;
  const vorschlag = f.typ === 'Positive' ? `Vielen Dank für Ihre Bewertung! Wir freuen uns, dass alles gepasst hat.` : `Es tut uns leid, dass nicht alles gepasst hat. Bitte schreiben Sie uns – wir finden gemeinsam eine Lösung.`;
  dialog(`<h3>↩️ Antwort auf die Bewertung von ${esc(f.von)}</h3>
    <div class="blase">${fbText(f)}</div>
    <p class="hinweis">Die Antwort steht öffentlich unter der Bewertung und kann nicht mehr geändert werden. Sachlich und freundlich bleiben.</p>
    <label>Deine Antwort (max. 500 Zeichen)</label><textarea name="text" maxlength="500" required>${esc(vorschlag)}</textarea>
    <div class="zeile rechts" style="margin-top:14px"><button class="btn ghost" value="nein" formnovalidate>Abbrechen</button><button class="btn gruen" value="ja">Weiter …</button></div>`,
    fd => { const text = String(fd.text || '').trim(); if (!text) return;
      setTimeout(() => bestaetigen('Diese Antwort öffentlich unter die Bewertung setzen?', text, async () => {
        try { await api('/api/bewertung-antworten', { feedbackId: f.id, itemId: f.itemId, transaktion: f.transaktion, bestellposten: f.bestellposten, kaeufer: f.von, text }); f.antwort = text; toast('✓ Antwort veröffentlicht'); fbErhaltenSeite(); }
        catch (e) { toast('Fehler: ' + e.message); }
      }), 50); });
}
function fbAbgebenSeite() {
  const box = document.getElementById('bew-bereich'); if (!box || !fbBereit(box)) return;
  // Käufer, die dich positiv bewertet haben, zuerst
  const l = [...(fbDaten.offen || [])].sort((a, b) => (b.vonKaeufer === 'Positive') - (a.vonKaeufer === 'Positive') || (a.zurueckAb || 0) - (b.zurueckAb || 0)), ka = fbDaten.kaeuferAuto || {}, positiv = l.filter(t => t.vonKaeufer === 'Positive').length;
  const vonK = t => t.vonKaeufer === 'Positive' ? '<br><small class="gruen-text">⭐ hat dich positiv bewertet</small>' + (ka.an && t.zurueckAb ? `<br><small class="hinweis">🕐 ${t.zurueckAb <= Date.now() ? 'wird gleich automatisch bewertet' : 'wird am ' + datum(new Date(t.zurueckAb).toISOString()) + ' automatisch bewertet'}</small>` : '') : t.vonKaeufer ? `<br><small class="gelb-text">hat dich ${t.vonKaeufer === 'Negative' ? 'negativ' : 'neutral'} bewertet</small>` : '';
  const kurz = dreiKurz('abgeben', l, 'Käufer');
  const text = S.einst.fbText || 'Schnelle Zahlung, gerne wieder. Vielen Dank!';
  box.innerHTML = `
    <div class="karte">
      <label style="display:flex;gap:10px;align-items:center;color:var(--text);margin:0;font-weight:600"><input type="checkbox" id="fb-auto" ${ka.an ? 'checked' : ''} style="width:auto"> Automatisch zurück bewerten</label>
      <p class="hinweis" style="margin:8px 0 0">Wer dich <b>positiv</b> bewertet, bekommt von dir <b>7 Tage später</b> automatisch auch eine positive Bewertung mit dem Text unten. Ändert er seine Bewertung bis dahin, zählt die neue. Wer dich nicht, neutral oder negativ bewertet, wird ausgelassen.</p>
      ${ka.an ? `<p class="hinweis" style="margin:8px 0 0">${ka.lauf ? 'Zuletzt geprüft: ' + zeit(ka.lauf) : 'Prüft gleich zum ersten Mal'}${positiv ? ` · ${positiv} ${positiv === 1 ? 'wartet' : 'warten'} auf deine Bewertung` : ''}</p>` : ''}
      ${ka.an && ka.laufFehler ? `<p class="rot-text" style="margin:8px 0 0">Letzte Prüfung fehlgeschlagen: ${esc(ka.laufFehler)}</p>` : ''}</div>
    <div class="karte"><p class="hinweis" style="margin-top:0">Diese Käufer hast du noch nicht bewertet. Als Verkäufer kannst du Käufer nur <b>positiv</b> bewerten. Viele Käufer bewerten zurück, wenn sie selbst eine Bewertung bekommen.</p>
      <label for="fb-text">Bewertungstext (max. 80 Zeichen)</label><input id="fb-text" maxlength="80" value="${esc(text)}">
      ${l.length && live() ? `<button class="btn" id="fb-alle" style="margin-top:10px">🟢 Alle ${l.length} positiv bewerten</button>` : ''}
      ${fbDaten.offenFehler ? `<p class="rot-text">Liste konnte nicht geladen werden: ${esc(fbDaten.offenFehler)}</p>` : ''}</div>
    ${kurz.knopf}
    ${kurz.liste.map((t, i) => { const v = fbVerkauf(t); return `<div class="ad-verkauf" style="cursor:default"><span>${esc(t.kaeufer)}<br><small class="hinweis">${esc(t.titel)}</small>${vonK(t)}</span>
      <span class="zeile" style="gap:6px;flex-wrap:nowrap">${v ? `<button class="btn klein ghost" data-fbvk="${esc(v.id)}">Verkauf</button>` : ''}${live() ? `<button class="btn klein" data-fbeins="${i}">Bewerten</button>` : ''}</span></div>`; }).join('') || '<div class="karte"><div class="leer">Alle Käufer sind bewertet ✓</div></div>'}
    ${ka.bewertet?.length ? `<div class="karte" style="margin-top:12px"><h3>Automatisch bewertet</h3>${ka.bewertet.slice(0, 5).map(b => `<div class="ad-verkauf" style="cursor:default"><span>${esc(b.kaeufer)}<br><small class="hinweis">${esc(b.titel)}</small></span><b class="gruen-text">${zeit(b.zeit)}</b></div>`).join('')}</div>` : ''}
    ${ka.fehler?.length ? `<div class="karte"><h3>Nicht geklappt</h3>${ka.fehler.slice(0, 3).map(b => `<div class="blase" style="margin:5px 0"><b>${esc(b.kaeufer)}</b> · ${zeit(b.zeit)}<br><span class="hinweis">${esc(b.meldung)}</span></div>`).join('')}</div>` : ''}
    ${!live() ? '<p class="hinweis">Demo: Bewerten geht nur im Live-Modus.</p>' : ''}`;
  dreiKurzVerbinden(box, fbAbgebenSeite);
  const tf = document.getElementById('fb-text'); tf.onchange = () => { S.einst.fbText = tf.value.trim(); speichern(); if (live() && ka.an) api('/api/automatik', { kaeuferText: tf.value.trim() }).catch(e => toast('Text nicht gespeichert: ' + e.message)); };
  document.getElementById('fb-auto').onchange = async ev => {
    const f = ev.target, an = f.checked;
    if (an && !confirm(`Ab jetzt wird jeder Käufer, der dich positiv bewertet, 7 Tage später automatisch positiv bewertet${positiv ? ` – auch die ${positiv}, die dich schon bewertet haben` : ''}. Abgegebene Bewertungen kann man bei eBay nicht einfach zurücknehmen. Einverstanden?`)) { f.checked = false; return; }
    try { if (live()) await api('/api/automatik', { kaeuferBewerten: an, kaeuferText: tf.value.trim() }); fbDaten.kaeuferAuto = { ...ka, an }; toast(an ? 'Automatisch bewerten ist an' : 'Automatisch bewerten ist aus'); }
    catch (e) { toast('Speichern fehlgeschlagen: ' + e.message); }
    fbAbgebenSeite();
  };
  const senden = auswahl => bestaetigen(`${auswahl.length === 1 ? esc(auswahl[0].kaeufer) : auswahl.length + ' Käufer'} positiv bewerten mit „${esc(tf.value.trim())}“?`, '', async () => {
    try { toast('Bewerte …'); const r = await api('/api/bewertung-abgeben', { liste: auswahl, text: tf.value.trim() });
      const ok = r.ergebnis.filter(e => e.ok).length, f = r.ergebnis.filter(e => !e.ok);
      const echteFehler = f.filter(e => !e.uebersprungen), ueber = f.length - echteFehler.length;
      if (!f.length) toast(`✓ ${ok} bewertet`);
      else dialog(`<h3>${ok ? `✓ ${ok} bewertet, ` : ''}${f.length} nicht bewertet</h3>
        ${ueber ? `<p class="hinweis" style="margin-top:0">Nach ${echteFehler.length} Fehlern hintereinander abgebrochen – ${ueber} wurden gar nicht erst versucht.</p>` : ''}
        <p><b>eBay sagt:</b> ${esc(echteFehler[0]?.fehler || '')}</p>
        ${echteFehler.length > 1 ? `<p class="hinweis">Betrifft: ${echteFehler.map(e => esc(e.kaeufer)).join(', ')}</p>` : ''}
        <p class="hinweis">Du kannst die Käufer auch direkt bei eBay unter „Bewertungen abgeben“ bewerten.</p>
        <div class="zeile rechts" style="margin-top:12px"><a class="btn ghost" href="https://www.ebay.de/fdbk/leave_feedback" target="_blank" rel="noopener">Bei eBay öffnen</a><button class="btn" value="ja">Ok</button></div>`, () => {});
      fbDaten.offen = l.filter(t => !r.ergebnis.find(e => e.ok && e.kaeufer === t.kaeufer)); nachrichten();
    } catch (e) { toast('Fehler: ' + e.message); }
  });
  const fa = document.getElementById('fb-alle'); if (fa) fa.onclick = () => senden(l);
  box.querySelectorAll('[data-fbeins]').forEach(b => b.onclick = () => senden([l[+b.dataset.fbeins]]));
  box.querySelectorAll('[data-fbvk]').forEach(b => b.onclick = () => verkaufDetails(b.dataset.fbvk));
}

// Reiter „Bewertungs-Bitten“ bei den Nachrichten: Schalter, wer fällig ist, gesendet, Fehler
let bewDaten = null, bewFrueher = false, bewLaedt = false;
function bewDemo() {
  const t = n => new Date(Date.now() - n * 864e5).toISOString(), v = S.daten.verkaeufe.filter(x => x.status === 'versendet');
  return { muster: bewertungsMuster(), an: !!S.einst.bewertungBitte, seit: t(10), nichtVersendet: S.daten.verkaeufe.filter(x => x.status === 'bezahlt').length,
    faellig: v.slice(0, bewFrueher ? 3 : 1).map(x => ({ bestellnr: x.bestellnr || x.id, kaeufer: x.kaeufer, titel: x.titel, ab: t(1), zugestellt: t(2) })),
    spaeter: v.slice(3, 5).map((x, i) => ({ bestellnr: x.id, kaeufer: x.kaeufer, titel: x.titel, ab: t(-1 - i) })),
    ausgelassen: v.slice(8, 10).map(x => ({ bestellnr: x.bestellnr || x.id, kaeufer: x.kaeufer, titel: x.titel, ab: t(1) })),
    status: { lauf: t(0.3), letzteAnzahl: 1, gesendet: v.slice(5, 8).map((x, i) => ({ zeit: t(i + 1), kaeufer: x.kaeufer, titel: x.titel })), fehler: [] } };
}
async function bewertungLaden() {
  if (bewLaedt) return; bewLaedt = true;
  try { bewDaten = live() ? await api('/api/bewertung' + (bewFrueher ? '?frueher=1' : '')) : bewDemo(); bewDaten.frueher = bewFrueher; }
  catch (e) { bewDaten = { fehlerText: e.message }; }
  bewLaedt = false;
  if (tab === 'nachrichten' && nachrReiter === 'bewertung' && bewUnter === 'bitten' && !offeneNachricht) bewertungSeite();
}
function bewertungSeite() {
  const box = document.getElementById('bew-bereich'); if (!box) return;
  if (!bewDaten || bewDaten.frueher !== bewFrueher) { box.innerHTML = geruest('Lade …'); return bewertungLaden(); }
  const d = bewDaten;
  if (d.fehlerText) { box.innerHTML = `<div class="karte"><p class="rot-text">Konnte nicht geladen werden: ${esc(d.fehlerText)}</p><button class="btn ghost klein" id="bw-neu">Nochmal</button></div>`; document.getElementById('bw-neu').onclick = () => { bewDaten = null; bewertungSeite(); }; return; }
  const dz = t => new Date(t).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const st = d.status || {}, gesendet = st.gesendet || [], fehler = st.fehler || [];
  const vkVon = x => alleVerkaeufe().find(v => (x.bestellnr && (v.bestellnr === x.bestellnr || v.id === x.bestellnr)) || (!x.bestellnr && v.kaeufer === x.kaeufer && v.titel === x.titel));
  const zeile = (links, rechts, klasse = '', x = null) => { const v = x && vkVon(x);
    return v ? `<button type="button" class="ad-verkauf" data-bwvk="${esc(v.id)}"><span>${links}</span><b class="${klasse}">${rechts} ›</b></button>` : `<div class="ad-verkauf" style="cursor:default"><span>${links}</span><b class="${klasse}">${rechts}</b></div>`; };
  const unstimmig = live() && !!S.einst.bewertungBitte !== !!d.an;
  box.innerHTML = `
    <div class="karte">
      <label style="display:flex;gap:10px;align-items:center;color:var(--text);margin:0;font-weight:600"><input type="checkbox" id="bw-an" ${d.an ? 'checked' : ''} style="width:auto"> Automatisch um Bewertung bitten</label>
      <p class="hinweis" style="margin:8px 0 0">7 Tage nach dem Kauf bekommt der Käufer einmal eine freundliche Nachricht (nur wenn die Bestellung versendet ist). <b>Wer etwas zurückgibt, bekommt keine Bitte.</b> Gesendet wird einmal am Tag zwischen 10 und 20 Uhr.${d.an && d.seit ? ` Eingeschaltet seit ${dz(d.seit)}.` : ''}</p>
      ${unstimmig ? `<p class="hinweis" style="background:rgba(255,149,0,.15);padding:8px 10px;border-radius:8px">Die App zeigt „${S.einst.bewertungBitte ? 'an' : 'aus'}“, der Worker kennt aber „${d.an ? 'an' : 'aus'}“. <button class="btn klein" id="bw-angleichen">Angleichen</button></p>` : ''}
      <p class="hinweis" style="margin:8px 0 0">Letzter Lauf: ${st.lauf ? dz(st.lauf) + (st.laufFehler ? ` – <span class="rot-text">Fehler: ${esc(st.laufFehler)}</span>` : ` – ${st.letzteAnzahl || 0} gesendet`) : 'noch keiner'}${d.nichtVersendet ? ` · ${d.nichtVersendet} Bestellung(en) noch nicht versendet` : ''}</p>
    </div>
    <details class="karte bw-muster"><summary><b>✉️ So sieht die Nachricht aus</b></summary><div class="blase ich" style="white-space:pre-line;margin-top:10px">${esc(d.muster || bewertungsMuster())}</div><p class="hinweis" style="margin-bottom:0">Gruß und Shop-Name änderst du in Einstellungen → Antworten.</p></details>
    <div class="segment"><button data-bwf="0" class="${!bewFrueher ? 'aktiv' : ''}">Ab Einschalten</button><button data-bwf="1" class="${bewFrueher ? 'aktiv' : ''}">Auch frühere Käufer</button></div>
    ${bewFrueher ? '<p class="hinweis" style="margin-top:-8px">Zeigt auch Käufer von <b>vor dem Einschalten</b> (letzte 3 Wochen, versendet). Gesendet wird nur nach deiner Bestätigung – jeder höchstens einmal.</p>' : ''}
    ${d.rueckgabenFehler ? `<div class="karte" style="background:rgba(255,159,10,.1)"><b>⚠️ Rückgaben konnten nicht geprüft werden</b><p class="hinweis" style="margin:4px 0 0">Solange das so ist, wird keine Bitte gesendet. ${esc(d.rueckgabenFehler)}</p></div>` : ''}
    <div class="karte"><div class="zeile" style="justify-content:space-between"><h3 style="margin:0">Jetzt fällig (${d.faellig.length})</h3>
      ${(d.an || bewFrueher) && d.faellig.length && !d.rueckgabenFehler ? `<button class="btn klein" id="bw-senden">Jetzt senden</button>` : ''}</div>
      ${d.faellig.map(x => zeile(`${esc(x.kaeufer)} · ${esc(x.titel)}`, 'fällig seit ' + datum(x.ab), '', x)).join('') || '<p class="hinweis" style="margin-bottom:0">Gerade niemand.</p>'}</div>
    <div class="karte"><h3>Demnächst (${d.spaeter.length})</h3>
      ${d.spaeter.slice(0, 20).map(x => zeile(`${esc(x.kaeufer)} · ${esc(x.titel)}`, 'ab ' + dz(x.ab), '', x)).join('') || '<p class="hinweis" style="margin-bottom:0">Niemand.</p>'}
      ${d.an && !bewFrueher && d.verpasst?.length ? `<div style="background:rgba(255,159,10,.12);border-radius:12px;padding:12px;margin-top:10px"><b>${d.verpasst.length === 1 ? '1 Käufer fehlt' : d.verpasst.length + ' Käufer fehlen'} hier</b>
        <p class="hinweis" style="margin:4px 0 10px">Gekauft in den letzten 7 Tagen, aber bevor du den Haken oben eingeschaltet hast: ${d.verpasst.slice(0, 5).map(x => esc(x.kaeufer)).join(', ')}${d.verpasst.length > 5 ? ' …' : ''}</p><button class="btn klein" id="bw-zurueck">↩️ Zurückholen</button></div>` : ''}</div>
    ${d.ausgelassen?.length ? `<div class="karte"><h3>Keine Bitte wegen Rückgabe (${d.ausgelassen.length})</h3>
      ${d.ausgelassen.slice(0, 20).map(x => zeile(`${esc(x.kaeufer)} · ${esc(x.titel)}`, '↩️ Rückgabe', '', x)).join('')}</div>` : ''}
    <div class="karte"><h3>Gesendet (${gesendet.length})</h3>
      ${gesendet.slice(0, 20).map(x => zeile(`${esc(x.kaeufer)} · ${esc(x.titel)}`, dz(x.zeit), 'gruen-text', x)).join('') || '<p class="hinweis" style="margin-bottom:0">Noch keine.</p>'}</div>
    ${fehler.length ? `<div class="karte"><h3>Fehler (${fehler.length})</h3>${fehler.slice(0, 8).map(x => `<div class="blase" style="margin:5px 0"><b>${esc(x.kaeufer)}</b> · ${dz(x.zeit)}<br><span class="hinweis">${esc(x.meldung)}</span></div>`).join('')}<p class="hinweis" style="margin-bottom:0">Fehlgeschlagene werden bis zu 3× an verschiedenen Tagen erneut versucht.</p></div>` : ''}
    <button class="btn ghost klein" id="bw-aktual">↻ Neu laden</button>`;
  box.querySelectorAll('[data-bwvk]').forEach(b => b.onclick = () => verkaufDetails(b.dataset.bwvk));
  box.querySelectorAll('[data-bwf]').forEach(b => b.onclick = () => { bewFrueher = b.dataset.bwf === '1'; bewertungSeite(); });
  document.getElementById('bw-aktual').onclick = () => { bewDaten = null; bewertungSeite(); };
  document.getElementById('bw-an').onchange = ev => bewertungSchalten(ev.target.checked, ev.target);
  const ag = document.getElementById('bw-angleichen');
  if (ag) ag.onclick = async () => { try { await api('/api/automatik', { bewertungBitte: !!S.einst.bewertungBitte, signatur: S.einst.signatur, shopName: shopName() }); toast('✓ Angeglichen'); bewDaten = null; bewertungSeite(); } catch (e) { toast('Fehler: ' + e.message); } };
  const zh = document.getElementById('bw-zurueck');
  if (zh) zh.onclick = () => bestaetigen(`${d.verpasst.length} Käufer zurückholen? Die Bitte um Bewertung geht dann automatisch 7 Tage nach dem Kauf raus, nicht sofort.`, '', async () => {
    if (!live()) { bewDaten = { ...d, spaeter: [...d.spaeter, ...d.verpasst].sort((a, b) => String(a.ab).localeCompare(String(b.ab))), verpasst: [] }; toast('✓ Zurückgeholt'); return bewertungSeite(); }
    try { await api('/api/automatik', { bewertungZurueck: true }); toast('✓ Zurückgeholt'); bewDaten = null; bewertungSeite(); }
    catch (e) { toast('Fehler: ' + e.message); }
  });
  const se = document.getElementById('bw-senden');
  if (se) se.onclick = () => bestaetigen(`Jetzt an ${d.faellig.length} Käufer eine Bitte um Bewertung senden?`, d.faellig.map(x => x.kaeufer).join(', '), async () => {
    if (!live()) return toast('Demo: nichts gesendet');
    try { toast('Sende …'); const r = await api('/api/bewertung', { senden: true, frueher: bewFrueher }); toast(`✓ ${r.gesendetJetzt || 0} gesendet`); bewDaten = null; bewertungSeite(); }
    catch (e) { toast('Fehler: ' + e.message); }
  });
}
// Ein-/Ausschalten (auch aus den Einstellungen)
async function bewertungSchalten(an, feld) {
  if (an && !confirm('Ab jetzt bekommt jeder Käufer 7 Tage nach dem Kauf automatisch eine Bitte um Bewertung. Einverstanden?')) { if (feld) feld.checked = false; return; }
  S.einst.bewertungBitte = an; speichern();
  try { if (live()) await api('/api/automatik', { bewertungBitte: an, signatur: S.einst.signatur, shopName: shopName() }); toast(an ? 'Bewertungs-Bitte ist an' : 'Bewertungs-Bitte ist aus'); }
  catch (err) { toast('Speichern fehlgeschlagen: ' + err.message); }
  bewDaten = null; if (tab === 'nachrichten' && nachrReiter === 'bewertung' && bewUnter === 'bitten') bewertungSeite();
}

// ---------- Push-Meldungen ----------
const istIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
const istHomeApp = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const pushMoeglich = () => 'serviceWorker' in navigator && 'PushManager' in window && aufWorker() && !!S.einst.appSchluessel;

async function pushAktivieren() {
  if (await Notification.requestPermission() !== 'granted') throw new Error('Meldungen wurden nicht erlaubt (iPhone: Einstellungen → Mitteilungen → Enba Store)');
  const reg = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  const { schluessel } = await api('/api/push-schluessel');
  const roh = Uint8Array.from(atob(schluessel.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((schluessel.length + 3) % 4)), c => c.charCodeAt(0));
  let abo = await reg.pushManager.getSubscription();
  if (!abo) abo = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: roh });
  const r = await api('/api/push-abo', { abo: abo.toJSON() });
  await einstellungenSenden();
  return r.geraete;
}
// ---------- Demo-Simulation ----------
function simVerkauf() {
  const vorrat = S.daten.artikel.filter(a => a.bestand > 0);
  if (!vorrat.length) return toast('Kein Artikel mehr auf Lager');
  const a = vorrat[Math.floor(Math.random() * vorrat.length)];
  a.bestand -= 1;
  S.daten.verkaeufe.push({ id: 'v' + id(), datum: new Date().toISOString(), sku: a.sku, titel: a.titel, menge: 1, preis: a.preis, versandBis: tageZurueck(-1, 23), kaeufer: 'testkunde_' + id().slice(0, 3), status: 'bezahlt' });
  speichern(); pruefeBestand(); pruefeBestellungen(); zeichnen();
}
function simNachricht() {
  const a = S.daten.artikel[Math.floor(Math.random() * S.daten.artikel.length)];
  const fragen = ['Ist der Artikel noch verfügbar?', 'Versenden Sie auch nach Österreich?', 'Kann ich zwei Stück zusammen bestellen und Versand sparen?', 'Gibt es eine Rechnung mit ausgewiesener MwSt.?'];
  const t = fragen[Math.floor(Math.random() * fragen.length)];
  S.daten.nachrichten.push({ id: 'n' + id(), datum: new Date().toISOString(), kaeufer: 'testkunde_' + id().slice(0, 3), betreff: 'Frage zu ' + a.titel, sku: a.sku, status: 'neu',
    verlauf: [{ von: 'kunde', text: t, datum: new Date().toISOString() }] });
  speichern(); zeichnen(); toast('Neue Nachricht eingegangen');
}
function neuerArtikel() {
  dialog(`<h3>Neuer Artikel</h3>
    <label>Titel</label><input name="titel" required><label>Artikelnummer</label><input name="sku" required>
    <div class="zeile"><div style="flex:1"><label>Bestand</label><input name="bestand" type="number" min="0" value="0"></div>
    <div style="flex:1"><label>Mindest</label><input name="mindest" type="number" min="0" value="${S.einst.mindestStandard}"></div>
    <div style="flex:1"><label>Preis €</label><input name="preis" type="number" min="0" step="0.01" value="0"></div></div>
    <div class="zeile rechts" style="margin-top:14px"><button class="btn ghost" value="nein" formnovalidate>Abbrechen</button><button class="btn" value="ja">Speichern</button></div>`,
  f => { S.daten.artikel.push({ id: 'a' + id(), titel: f.titel, sku: f.sku, bestand: +f.bestand || 0, mindest: +f.mindest || 0, preis: +f.preis || 0 }); speichern(); pruefeBestand(); bestand(); });
}

// ---------- Hilfen ----------
// Fenster gleiten beim Schließen weich weg (statt einfach zu verschwinden)
const dialogEl = document.getElementById('dialog'), echtSchliessen = HTMLDialogElement.prototype.close;
dialogEl.close = function (wert) {
  if (!this.open || this.classList.contains('zu')) return;
  if (wenigBewegung()) return echtSchliessen.call(this, wert);
  this.classList.add('zu');
  this._zuT = setTimeout(() => { this.classList.remove('zu'); if (this.open) echtSchliessen.call(this, wert); }, 200);
};
dialogEl.addEventListener('cancel', ev => { ev.preventDefault(); dialogEl.close(); }); // Esc / Zurück-Taste
document.getElementById('dialog-inhalt').addEventListener('submit', ev => { ev.preventDefault(); dialogEl.close(ev.submitter?.value ?? ''); });
function dialog(html, beiJa) {
  const d = document.getElementById('dialog'), f = document.getElementById('dialog-inhalt');
  if (d.classList.contains('zu')) { clearTimeout(d._zuT); d.classList.remove('zu'); echtSchliessen.call(d); return setTimeout(() => dialog(html, beiJa), 30); }
  if (d.open) { echtSchliessen.call(d); return setTimeout(() => dialog(html, beiJa), 30); }
  f.innerHTML = html; d.returnValue = ''; d.showModal();
  // Immer oben anfangen: Das Handy springt sonst zum ersten Knopf, und der steht oft ganz unten
  d.scrollTop = 0; f.tabIndex = -1;
  const aktiv = document.activeElement;
  if (!aktiv?.matches('input,textarea,select') || aktiv.getBoundingClientRect().bottom > d.getBoundingClientRect().bottom) { f.focus({ preventScroll: true }); d.scrollTop = 0; }
  const anfang = [...f.querySelectorAll('input,textarea,select')].map(x => x.type === 'checkbox' ? x.checked : x.value).join('\u0001');
  d.onclick = ev => {
    if (ev.target !== d) return; // nur Klick auf den abgedunkelten Rand
    const r = f.getBoundingClientRect();
    if (ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom) return;
    const jetzt = [...f.querySelectorAll('input,textarea,select')].map(x => x.type === 'checkbox' ? x.checked : x.value).join('\u0001');
    if (jetzt === anfang) d.close(); // Eingetipptes nicht aus Versehen verlieren
  };
  // Seite dahinter festhalten, solange das Fenster offen ist (auch am iPhone)
  const y = window.scrollY, b = document.body.style;
  Object.assign(b, { position: 'fixed', top: -y + 'px', left: '0', right: '0' });
  d.onclose = () => {
    Object.assign(b, { position: '', top: '', left: '', right: '' }); window.scrollTo(0, y);
    if (d.returnValue === 'ja' && beiJa) beiJa(Object.fromEntries(new FormData(f)));
  };
}
function bestaetigen(frage, text, beiJa) {
  dialog(`<h3>Bitte bestätigen</h3><p>${frage}</p>${text ? `<div class="blase ich">${esc(text)}</div>` : ''}
    <div class="zeile rechts" style="margin-top:14px"><button class="btn ghost" value="nein">Abbrechen</button><button class="btn gruen" value="ja">${text ? 'Ja, senden' : 'Ja'}</button></div>`, beiJa);
}
let toastTimer;
function toast(t) { const el = document.getElementById('toast'); el.textContent = t; el.classList.remove('hidden', 'raus'); clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.classList.add('raus'); toastTimer = setTimeout(() => el.classList.add('hidden'), 260); }, 3000); }
function zeichnenKopf() { const t = tab; zeichnen(); tab = t; }

document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => {
  // Wie gewohnt: aktiven Reiter nochmal antippen = nach oben scrollen
  if (tab === b.dataset.tab && !offeneNachricht && !offenesDetail && window.scrollY > 0) return window.scrollTo({ top: 0, behavior: 'smooth' });
  tab = b.dataset.tab; offeneNachricht = null; offenesDetail = null; nAlle = false; nMehr = {}; zeichnen(); window.scrollTo(0, 0);
});
document.getElementById('btn-sync').onclick = synchronisieren;
document.addEventListener('click', ev => { if (ev.target.closest && ev.target.closest('#sync-stand')) statusZeigen(); });
// Einmaliger Hinweis am Handy, wo das Aktualisieren jetzt ist
if (matchMedia('(pointer: coarse)').matches && !S.ziehenTipp) setTimeout(() => { toast('Tipp: Zum Aktualisieren oben die Seite runterziehen ↓'); S.ziehenTipp = true; speichern(); }, 1500);
document.getElementById('warnleiste').onclick = () => { tab = 'uebersicht'; offenesDetail = 'bestand'; zeichnen(); window.scrollTo(0, 0); };

// Aus einer Meldung geöffnet (z. B. /#bestand): passenden Bereich zeigen.
function hashOeffnen() {
  const h = location.hash.slice(1);
  if (['uebersicht', 'bestand', 'anbieten', 'verkaeufe', 'nachrichten', 'einstellungen', 'mehr', 'steuer', 'steuerzurueck', 'preise', 'markt', 'schwach', 'nachbestellen', 'saison', 'urlaub', 'verpackung'].includes(h)) { tab = h; offeneNachricht = null; offenesDetail = null; }
  else if (h === 'vstatus') { tab = 'uebersicht'; offeneNachricht = null; offenesDetail = h; }
  else if (h === 'rueckgaben') { tab = 'nachrichten'; nachrReiter = 'rueckgabe'; offeneNachricht = null; offenesDetail = null; }
  else if (h === 'bewertungen') { tab = 'nachrichten'; nachrReiter = 'bewertung'; bewUnter = 'erhalten'; offeneNachricht = null; offenesDetail = null; fbDaten = null; }
  else if (h.startsWith('chat=')) { tab = 'nachrichten'; offenesDetail = null; offeneNachricht = decodeURIComponent(h.slice(5)); }
  else return false;
  return true;
}
hashOeffnen();
window.addEventListener('hashchange', () => { if (history.state && history.state.ansicht) return; if (hashOeffnen()) { zeichnen(); window.scrollTo(0, 0); } });
if ('serviceWorker' in navigator && aufWorker()) navigator.serviceWorker.register('/sw.js').catch(() => {});
pruefeBestand();
designAnwenden();
appNameAnwenden();
zeichnen();
grussWetter();
bilderLaden();
if (live()) synchronisieren();
setInterval(syncTakt, 15e3); // prüft, ob ein Abruf fällig ist (offene App: alle 2 Minuten, siehe sync.js)
setInterval(syncLeiste, 60e3); // „vor X Min.“ aktuell halten
// App wieder geöffnet und länger nicht synchronisiert → gleich nachladen
// eBay-Links: Seite merken und beim Zurückkommen in die App automatisch wieder schließen
// (sonst bleibt nach der Weiterleitung in die eBay-App ein leeres Fenster offen)
let ebayFenster = null, ebaySeit = 0;
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('a[target="_blank"]');
  if (a && direktOeffnen(a.href)) return e.preventDefault();
  if (!a || !/^https:\/\/([a-z0-9-]+\.)*ebay\.(de|com)\//i.test(a.href) || e.ctrlKey || e.metaKey || e.shiftKey) return;
  if (ebayFensterAuf(a.href)) e.preventDefault(); // sonst lässt es der Browser nicht zu → normaler Link
}, true);
// iPhone: Links nach draußen im selben Fenster öffnen. Gehört die Seite zu einer App (eBay, DHL …), springt das iPhone direkt
// dorthin; in einem neuen Fenster bliebe dabei eine leere weiße Seite mit X über der App liegen. Webseiten legt es wie gewohnt darüber.
function direktOeffnen(url) {
  if (!istIOS() || !istHomeApp() || !/^https:/i.test(url) || new URL(url).host === location.host) return false;
  // Bestell-Details: diese Adresse öffnet laut eBays Link-Liste die eBay-App, die normale nur die Webseite
  window.open(url.replace(/^(https:\/\/www\.ebay\.de)\/sh\/ord\/details\?/i, '$1/mesh/ord/details?'), '_top');
  return true;
}
function ebayFensterAuf(url) {
  if (direktOeffnen(url)) return true;
  const alt = ebayFenster, w = window.open(url, '_blank');
  if (!w) return false;
  if (alt && alt !== w) try { alt.close(); } catch (x) {} // ein altes, noch offenes Fenster nicht liegen lassen
  ebayFenster = w; ebaySeit = Date.now();
  try { localStorage.setItem('ebayLog', 'auf ' + new Date().toLocaleTimeString()); } catch (x) {}
  return true;
}
// Beim Zurückkommen in die App schließen – aber erst nach 3 Sekunden, damit die Weiterleitung zu eBay durchläuft
function ebayFensterZu(grund) {
  if (!ebayFenster) return;
  const t = Date.now() - ebaySeit;
  try { localStorage.setItem('ebayLog', (localStorage.getItem('ebayLog') || '').slice(-300) + ` | ${grund} ${Math.round(t / 100) / 10}s zu=${ebayFenster.closed}`); } catch (x) {}
  if (ebayFenster.closed) { ebayFenster = null; return; }
  if (t < 3000) return;
  try { ebayFenster.close(); } catch (x) {}
  ebayFenster = null;
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(() => ebayFensterZu('sichtbar'), 400); });
window.addEventListener('focus', () => setTimeout(() => ebayFensterZu('fokus'), 400));
window.addEventListener('pageshow', () => setTimeout(() => ebayFensterZu('pageshow'), 400));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncTakt(); });

// Höhe der oberen Leiste merken, damit Tabellenköpfe darunter haften bleiben
const kopfHoeheSetzen = () => { const k = document.querySelector('header.top'); if (k) document.documentElement.style.setProperty('--kopf-h', k.offsetHeight + 'px'); };
kopfHoeheSetzen(); window.addEventListener('resize', kopfHoeheSetzen);
