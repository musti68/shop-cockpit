// Shop-Cockpit – Verbindung zum Worker, Synchronisierung, Sicherung, Statusanzeige und Abgleich zwischen Geräten.
// Wird vor app.js geladen. Nutzt S, speichern(), zeichnen() usw. aus app.js erst zur Laufzeit (nicht beim Laden).
'use strict';

// ---------- Verbindung zum Worker (Live-Modus) ----------
async function api(pfad, body) {
  const url = workerAdresse() + pfad;
  const r = await fetch(url, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', 'X-App-Key': S.einst.appSchluessel }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    if (/Google-Guthaben ist aufgebraucht/.test(j.fehler || '')) { guthaben().leer = true; speichern(); }
    const f = new Error(j.fehler || ('Fehler ' + r.status)); f.status = r.status; throw f;
  }
  if (j.googleKosten > 0) googleVerbrauch(j.googleKosten, j.googleArt, googleInfo(pfad, body));
  return j;
}
const live = () => S.einst.modus === 'live';
// Läuft die App selbst auf dem Worker (online), ist die eigene Adresse auch die Worker-Adresse.
const aufWorker = () => location.hostname.endsWith('.workers.dev');
function workerAdresse() { return (S.einst.workerUrl || (aufWorker() ? location.origin : '')).replace(/\/$/, ''); }

// ---------- Sync-Status: letzte erfolgreiche Synchronisierung, Fehler melden, später nachholen ----------
const SYNC_NAMEN = { daten: 'Daten von eBay laden', sicherung: 'Sicherung', einst: 'Mindestbestände abgleichen', kosten: 'Kosten abgleichen', warte: 'Änderungen übertragen' };
function syncS() { S.sync = S.sync || {}; S.sync.warte = S.sync.warte || []; S.sync.fehler = S.sync.fehler || {}; return S.sync; }
function vorZeit(t) {
  const m = Math.round((Date.now() - t) / 60e3);
  if (m < 1) return 'gerade eben'; if (m < 60) return `vor ${m} Min.`;
  const h = Math.round(m / 60); return h < 24 ? `vor ${h} Std.` : 'am ' + datumZeit(t);
}
const fehlerText = e => (!e.status && /fetch|network|load failed/i.test(e.message || '')) ? 'Keine Verbindung zum Server' : (e.message || String(e));
function syncFehler(art, e) { syncS().fehler[art] = { text: fehlerText(e), zeit: Date.now() }; speichern(); syncLeiste(); }
function syncOk(art) { const s = syncS(); delete s.fehler[art]; if (art === 'daten') s.ok = Date.now(); speichern(); syncLeiste(); }
// Kleine Änderungen (gelesen, wiederherstellen, Signatur …): klappt das Senden nicht, wird es gemerkt und später nachgeholt
async function nachreichen(pfad, body) {
  if (!live()) return;
  try { await api(pfad, body); }
  catch (e) { const s = syncS(); s.warte = [...s.warte, { pfad, body, zeit: Date.now(), versuche: 1 }].slice(-50); syncFehler('warte', e); }
}
let nachholenLaeuft = null;
function nachholen() {
  if (!live() || !workerAdresse()) return Promise.resolve();
  return nachholenLaeuft || (nachholenLaeuft = nachholenEcht());
}
async function nachholenEcht() {
  const s = syncS();
  try {
    while (s.warte.length) {
      const w = s.warte[0];
      try { await api(w.pfad, w.body); s.warte.shift(); }
      catch (e) {
        // Vom Server abgelehnt (kein Verbindungsproblem) oder zu oft versucht → verwerfen, sonst später nochmal
        if ((e.status >= 400 && e.status < 500 && e.status !== 401 && e.status !== 429) || ++w.versuche > 8) { s.warte.shift(); continue; }
        throw e;
      }
    }
    delete s.fehler.warte;
    if (s.fehler.einst) await einstellungenSenden();
    if (s.fehler.kosten) await kostenSenden();
    if (s.fehler.sicherung) { if (S.sicherung && S.sicherung.geprueft) await sicherungSenden(true).catch(() => {}); else await sicherungPruefen(); }
  } catch (e) { syncFehler('warte', e); }
  finally { nachholenLaeuft = null; speichern(); syncLeiste(); }
}
// Rote Leiste oben, solange etwas nicht geklappt hat – mit „Nochmal versuchen“
function syncLeiste() {
  const el = document.getElementById('syncleiste'); if (!el) return;
  const s = syncS(), arten = Object.keys(s.fehler).filter(a => SYNC_NAMEN[a]);
  const knopf = document.getElementById('btn-sync');
  if (knopf) knopf.title = s.ok ? 'Zuletzt synchronisiert ' + vorZeit(s.ok) : 'Daten neu laden';
  statusAuffrischen();
  if (!live() || !arten.length) { el.classList.add('hidden'); return; }
  const offline = !navigator.onLine || arten.some(a => s.fehler[a].text === 'Keine Verbindung zum Server');
  const was = s.fehler.daten ? (offline ? 'Keine Verbindung' : 'Laden fehlgeschlagen')
    : s.fehler.sicherung ? 'Sicherung fehlgeschlagen'
    : s.warte.length ? `${s.warte.length} Änderung${s.warte.length === 1 ? '' : 'en'} noch nicht übertragen`
    : SYNC_NAMEN[arten[0]] + ' fehlgeschlagen';
  el.innerHTML = `<span>⚠️ ${esc(was)}${s.ok ? ` · zuletzt synchronisiert ${vorZeit(s.ok)}` : ''}</span><button class="btn klein" id="sync-nochmal">Nochmal versuchen</button>`;
  el.classList.remove('hidden');
  document.getElementById('sync-nochmal').onclick = jetztNachholen;
}
// ---------- Statusanzeige: eBay, Cloudflare, Synchronisierung, Hintergrundprüfung, Sicherung ----------
let zustandLaedt = null;
function zustandLaden() {
  if (!live() || !workerAdresse()) return Promise.resolve();
  return zustandLaedt || (zustandLaedt = api('/api/zustand')
    .then(z => { if (!z || !z.ebay || !z.hintergrund || !z.bewertung) { const f = new Error('Worker ist veraltet – bitte neu online stellen'); f.status = 200; throw f; } S.zustand = z; delete syncS().fehler.zustand; })
    .catch(e => { S.zustand = null; syncS().fehler.zustand = { text: fehlerText(e), zeit: Date.now(), status: e.status || 0 }; })
    .finally(() => { zustandLaedt = null; speichern(); statusAuffrischen(); }));
}
function statusPunkte() {
  const s = syncS(), z = S.zustand && S.zustand.ebay && S.zustand.hintergrund && S.zustand.bewertung ? S.zustand : null, p = [];
  const fz = s.fehler.zustand;
  // Cloudflare (dein Worker)
  if (fz && fz.status === 401) p.push(['rot', 'App-Schlüssel stimmt nicht', 'Cloudflare ist erreichbar, aber der App-Schlüssel passt nicht – in den Einstellungen prüfen.']);
  else if (fz && fz.status) p.push(['rot', 'Cloudflare meldet einen Fehler', fz.text]);
  else if (fz) p.push(['rot', 'Cloudflare nicht erreichbar', fz.text]);
  else if (z) p.push(['gruen', 'Cloudflare erreichbar', 'Geprüft ' + vorZeit(Date.parse(z.zeit))]);
  else p.push(['gelb', 'Cloudflare noch nicht geprüft', '']);
  // eBay
  if (z) {
    if (!z.ebay.verbunden) p.push(['rot', 'eBay nicht verbunden', 'Unten „eBay-Konto verbinden“ antippen.']);
    else if (z.ebay.ok === false) p.push(['rot', 'eBay-Verbindung abgelaufen', 'Bitte eBay-Konto neu verbinden. (' + z.ebay.fehler + ')']);
    else p.push(['gruen', 'eBay verbunden', '']);
  }
  // Letzte Synchronisierung
  if (s.fehler.daten) p.push(['rot', 'Letzte Synchronisierung fehlgeschlagen', s.fehler.daten.text + (s.ok ? ' · zuletzt erfolgreich ' + vorZeit(s.ok) : '')]);
  else if (s.ok) p.push(['gruen', 'Letzte Synchronisierung erfolgreich', vorZeit(s.ok)]);
  else p.push(['gelb', 'Noch nicht synchronisiert', '']);
  // Hintergrundprüfung (Worker prüft alle paar Minuten Bestellungen, Bestand, Nachrichten)
  if (z) {
    const h = z.hintergrund, l = h.letzter;
    if (!h.aktiv) p.push(['gelb', 'Hintergrundprüfung aus', 'Läuft erst, wenn Meldungen aktiviert sind (Einstellungen → Meldungen aktivieren).']);
    else if (l && l.fehler) p.push(['rot', 'Hintergrundprüfung fehlgeschlagen', l.fehler + ' · ' + vorZeit(Date.parse(l.zeit)) + (h.letzterOk ? ' · zuletzt ok ' + vorZeit(Date.parse(h.letzterOk)) : '')]);
    else if (!l || Date.now() - Date.parse(l.zeit) > 2 * 36e5) p.push(['rot', 'Hintergrundprüfung läuft nicht', l ? 'Letzter Lauf ' + vorZeit(Date.parse(l.zeit)) : 'Noch kein Lauf gefunden']);
    else if (l.teilFehler) p.push(['gelb', 'Hintergrundprüfung mit Teilfehler', l.teilFehler]);
    else p.push(['gruen', 'Hintergrundprüfung läuft', 'Zuletzt ' + vorZeit(Date.parse(l.zeit))]);
    const b = z.bewertung;
    if (b.an) {
      if (b.laufFehler) p.push(['rot', 'Bewertungs-Bitten fehlgeschlagen', b.laufFehler]);
      else if (b.fehlerHeute) p.push(['gelb', 'Bewertungs-Bitten: ' + b.fehlerHeute + ' nicht gesendet', 'Details unter Nachrichten → Bewertungen → Bitten.']);
      else p.push(['gruen', 'Bewertungs-Bitten ok', b.lauf ? 'Zuletzt ' + vorZeit(Date.parse(b.lauf)) + (b.gesendetHeute ? ` · ${b.gesendetHeute} gesendet` : '') : 'Heute noch nicht gelaufen']);
    }
  }
  // Sicherung
  const sich = S.sicherung || {};
  if (s.fehler.sicherung) p.push(['rot', 'Sicherung fehlgeschlagen', s.fehler.sicherung.text]);
  else if (sich.zeit && sich.hash === kurzHash(JSON.stringify(sicherungDaten()))) p.push(['gruen', 'Sicherung bestätigt', datumZeit(sich.zeit)]);
  else p.push(['gelb', 'Sicherung noch nicht bestätigt', sich.zeit ? 'Neue Änderungen seit ' + datumZeit(sich.zeit) + ' – werden automatisch gesichert.' : 'Noch keine Sicherung vorhanden.']);
  if (s.warte.length) p.push(['gelb', `${s.warte.length} Änderung${s.warte.length === 1 ? '' : 'en'} noch nicht übertragen`, 'Werden automatisch nachgeholt.']);
  return p;
}
const PUNKT = { gruen: '🟢', gelb: '🟡', rot: '🔴' };
function statusListe() {
  return `<div class="status-liste">${statusPunkte().map(([f, t, d]) => `<div class="status-zeile ${f}"><span>${PUNKT[f]}</span><div><b>${esc(t)}</b>${d ? `<small>${esc(d)}</small>` : ''}</div></div>`).join('')}</div>`;
}
function statusGesamt() {
  const p = statusPunkte(), rot = p.filter(x => x[0] === 'rot').length, gelb = p.filter(x => x[0] === 'gelb').length;
  return rot ? ['rot', rot + (rot === 1 ? ' Problem' : ' Probleme')] : gelb ? ['gelb', 'Fast alles ok'] : ['gruen', 'Alles in Ordnung'];
}
function statusZeigen() {
  dialog(`<h3>🩺 Status</h3><div id="status-dlg">${statusListe()}</div>
    ${localStorage.getItem('ebayLog') ? `<p class="hinweis" style="margin-top:10px;font-size:11px">eBay-Fenster: ${esc(localStorage.getItem('ebayLog'))}</p>` : ''}
    <div class="zeile rechts" style="margin-top:14px"><button class="btn ghost" value="nein" formnovalidate>Schließen</button><button class="btn" type="button" id="status-nochmal">Nochmal prüfen</button></div>`, () => {});
  const b = document.getElementById('status-nochmal');
  b.onclick = async () => { b.disabled = true; b.textContent = 'Prüfe …'; await jetztNachholen(true); b.disabled = false; b.textContent = 'Nochmal prüfen'; };
  zustandLaden();
}
// Offene Statusanzeigen (Übersicht, Dialog, Einstellungen) neu befüllen
function statusAuffrischen() {
  const d = document.getElementById('status-dlg'); if (d) d.innerHTML = statusListe();
  const e = document.getElementById('e-status-liste'); if (e) e.innerHTML = statusListe();
  const st = document.getElementById('sync-stand');
  if (st) { const [f, t] = statusGesamt(); st.className = 'sync-stand ' + f; st.innerHTML = `${PUNKT[f]} ${esc(t)}${syncS().ok ? ' · synchronisiert ' + vorZeit(syncS().ok) : ''} <span class="pfeil">›</span>`; }
}
async function jetztNachholen(ohneToast) {
  const b = document.getElementById('sync-nochmal'); if (b) { b.disabled = true; b.textContent = 'Versuche …'; }
  await synchronisieren(ohneToast === true || undefined); await nachholen(); await zustandLaden();
  const rest = Object.keys(syncS().fehler);
  if (!rest.length && ohneToast !== true) toast('✓ Alles synchronisiert');
  if (tab === 'einstellungen') zeichnen();
}
// ---------- Automatischer Takt ----------
// App offen: alle 2 Minuten. Im Hintergrund oder nach Fehlern: alle 10 Minuten (eBay erlaubt nur begrenzt viele Abrufe pro Tag).
const SYNC_TAKT = 2 * 60e3, SYNC_TAKT_LANGSAM = 10 * 60e3;
let syncVersucht = 0, letzteEingabe = 0;
['input', 'keydown'].forEach(a => document.addEventListener(a, () => { letzteEingabe = Date.now(); }, { passive: true, capture: true }));
function syncTakt() {
  if (!live() || !navigator.onLine) return;
  const takt = document.visibilityState !== 'visible' || syncS().fehler.daten ? SYNC_TAKT_LANGSAM : SYNC_TAKT;
  if (Date.now() - syncVersucht >= takt && !nutzerBeschaeftigt()) synchronisieren(true);
}
// Wird gerade geschrieben, gesprochen oder etwas bestätigt? Dann wartet das stille Aktualisieren.
function nutzerBeschaeftigt() {
  const f = document.activeElement, zurueck = document.getElementById('ki-zurueck');
  return (!!document.querySelector('dialog[open]') && !document.querySelector('dialog[open] [data-er]')) || !!document.querySelector('.ki-laedt') || sprache.laeuft || sprache.schreibt
    || (!!f && f.matches('input, textarea, select') && Date.now() - letzteEingabe < 60e3)
    || (!!zurueck && !zurueck.hidden && Date.now() - (syncS().ok || 0) < SYNC_TAKT_LANGSAM);
}
// Kurzfassung aller angezeigten Daten (ohne Abrufzeit) – gleich = nichts neu zu zeichnen
function datenStand() { return JSON.stringify([{ ...S.daten, artikelInfo: { ...S.daten.artikelInfo, zeit: 0 } }, S.kosten, S.einst, S.gelesen, S.ungelesenM]); }
// Nach einem Fehler beim Laden automatisch nochmal versuchen: nach 30 s, 2 Min., 5 Min. (danach normal alle 10 Min.)
let syncWiederTimer = null;
function syncWiederPlanen() {
  clearTimeout(syncWiederTimer);
  const s = syncS(), n = s.versuche = (s.versuche || 0) + 1;
  if (n > 3) return;
  syncWiederTimer = setTimeout(() => { if (live() && navigator.onLine) synchronisieren(true); }, [30e3, 120e3, 300e3][n - 1]);
}
window.addEventListener('online', () => { if (!live()) return; if (syncS().fehler.daten) synchronisieren(true); else nachholen(); });
window.addEventListener('offline', () => syncLeiste());

// ---------- Sicherung (Einstellungen beim Worker, ohne Schlüssel) ----------
const OHNE_SICHERUNG = ['appSchluessel', 'workerUrl', 'modus'];
function sicherungDaten() {
  const einst = {}; Object.entries(S.einst).forEach(([k, v]) => { if (!OHNE_SICHERUNG.includes(k)) einst[k] = v; });
  return { einst, nbHaken: S.nbHaken || {}, mindestLive: S.mindestLive || {} };
}
function kurzHash(t) { let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return String(h); }
let sicherungTimer;
// Automatisch sichern: höchstens alle 10 Minuten und nur, wenn sich etwas geändert hat
function sicherungPlanen() {
  if (!live() || !S.einst.appSchluessel || !workerAdresse()) return;
  clearTimeout(sicherungTimer);
  const warte = Math.max(60e3, 10 * 60e3 - (Date.now() - (S.sicherung?.versucht || 0)));
  sicherungTimer = setTimeout(() => sicherungSenden().catch(() => {}), warte); // Fehler meldet sicherungSenden selbst (Leiste oben)
}
async function sicherungSenden(immer) {
  const daten = sicherungDaten(), h = kurzHash(JSON.stringify(daten));
  S.sicherung = S.sicherung || {};
  if (!immer && S.sicherung.hash === h) return S.sicherung.zeit;
  S.sicherung.versucht = Date.now();
  let r;
  try { r = await api('/api/sicherung', { daten, geraet: (navigator.userAgent.match(/iPhone|iPad|Android|Windows|Mac/) || ['Gerät'])[0] }); }
  catch (e) { syncFehler('sicherung', e); throw e; }
  Object.assign(S.sicherung, { hash: h, zeit: r.zeit });
  localStorage.setItem(SPEICHER, JSON.stringify(S));
  syncOk('sicherung');
  return r.zeit;
}
function sicherungUebernehmen(b) {
  const d = b.daten || {};
  const behalten = {}; OHNE_SICHERUNG.forEach(k => { if (k in S.einst) behalten[k] = S.einst[k]; });
  S.einst = { ...S.einst, ...(d.einst || {}), ...behalten };
  if (d.nbHaken) S.nbHaken = d.nbHaken;
  if (d.mindestLive) { S.mindestLive = { ...S.mindestLive, ...d.mindestLive }; S.daten.artikel.forEach(a => { if (S.mindestLive[a.sku] != null) a.mindest = S.mindestLive[a.sku]; }); }
  S.sicherung = { ...(S.sicherung || {}), hash: kurzHash(JSON.stringify(sicherungDaten())), zeit: b.zeit };
  speichern(); designAnwenden(); appNameAnwenden(); zeichnen();
  toast('✓ Sicherung vom ' + datumZeit(b.zeit) + ' übernommen');
}
const datumZeit = t => new Date(t).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
function sicherungFragen(b, neuesGeraet) {
  dialog(`<h3>💾 Sicherung ${neuesGeraet ? 'gefunden' : 'wiederherstellen'}</h3>
    <p>${neuesGeraet ? 'Für dein Konto gibt es eine gespeicherte Sicherung' : 'Letzte Sicherung'} vom <b>${datumZeit(b.zeit)}</b>${b.geraet ? ` (${esc(b.geraet)})` : ''}.</p>
    <p class="hinweis">Übernommen werden: Design, PLZ, Gruß, Versand-Angaben, KI-/Werbebild-Einstellungen, Shop-Name, Google-Guthaben, Mindestbestände und „bestellt“-Haken. Worker-Adresse und App-Schlüssel bleiben wie sie sind.</p>
    <div class="zeile rechts" style="margin-top:14px"><button class="btn ghost" value="nein" formnovalidate>${neuesGeraet ? 'Nein, danke' : 'Abbrechen'}</button><button class="btn" value="ja">Übernehmen</button></div>`,
    () => sicherungUebernehmen(b));
}
// Neues Gerät / App neu installiert: einmalig Sicherung anbieten
async function sicherungPruefen() {
  if (!live() || (S.sicherung && S.sicherung.geprueft)) return;
  try {
    const b = await api('/api/sicherung');
    S.sicherung = { ...(S.sicherung || {}), geprueft: true };
    if (b.leer || !b.daten) { localStorage.setItem(SPEICHER, JSON.stringify(S)); return sicherungSenden().catch(() => {}); }
    if (kurzHash(JSON.stringify(b.daten)) === kurzHash(JSON.stringify(sicherungDaten()))) { S.sicherung.hash = kurzHash(JSON.stringify(sicherungDaten())); S.sicherung.zeit = b.zeit; localStorage.setItem(SPEICHER, JSON.stringify(S)); return; }
    localStorage.setItem(SPEICHER, JSON.stringify(S));
    sicherungFragen(b, true);
  } catch (e) { syncFehler('sicherung', e); }
}


// Der Worker braucht die Mindestbestände, um selbst warnen zu können.
async function einstellungenSenden() {
  if (!live() || !workerAdresse() || !S.einst.appSchluessel) return;
  const offen = { ...(unbestaetigt().einst) };
  try {
    const j = await api('/api/einstellungen', { ...einstStand(), basis: syncVer().einst ?? null, geraet: geraetKennung(), felder: Object.keys(offen) });
    if (j.einst) einstUebernehmen(j.einst);
    if (j.ver != null) syncVer().einst = j.ver;
    bestaetigt('einst', offen, j.einst?.zeiten);
    syncOk('einst');
    if (j.konflikte?.length) konflikteZeigen('einst', j.konflikte);
  } catch (e) { syncFehler('einst', e); if (Object.keys(offen).length) speicherChip('fehler'); }
}

// ---------- Abgleich zwischen Geräten: jeder Wert einzeln, die neueste Änderung gewinnt ----------
function mischen(a, b) {
  const r = a ? JSON.parse(JSON.stringify(a)) : {};
  r.zeiten = r.zeiten || {};
  for (const [s, t] of Object.entries(b?.zeiten || {})) {
    if (!(t > (r.zeiten[s] || 0))) continue;
    r.zeiten[s] = t;
    const i = s.indexOf(':');
    if (i > 0) {
      const art = s.slice(0, i), sku = s.slice(i + 1), v = b[art]?.[sku];
      r[art] = r[art] || {};
      if (v === undefined) delete r[art][sku]; else r[art][sku] = v;
    } else r[s] = b[s];
  }
  return r;
}
const hatNeueres = (lokal, server) => Object.entries(lokal?.zeiten || {}).some(([s, t]) => t > (server?.zeiten?.[s] || 0));
// Alte Einträge ohne Zeitstempel bekommen Zeit 1: werden geteilt, überschreiben aber nie eine echte Änderung
function zeitenAnlegen() {
  const k = kosten();
  if (!k.zeiten) {
    k.zeiten = {};
    for (const [s, v] of Object.entries(k.ek || {})) if (v !== '') k.zeiten['ek:' + s] = 1;
    for (const s of Object.keys(k.verp || {})) k.zeiten['verp:' + s] = 1;
    if (S.kostenZeit > 1) for (const n of ['versandProPaket', 'verpackung', 'gebuehrProzent', 'gebuehrFix', 'fixMonat', 'ust']) k.zeiten[n] = S.kostenZeit;
  }
  if (!S.einstZeiten) {
    S.einstZeiten = {};
    for (const s of Object.keys(S.mindestLive || {})) S.einstZeiten['mindest:' + s] = 1;
    if (S.einstZeit > 1) S.einstZeiten.standard = S.einstZeit;
  }
}
const einstStand = () => ({ mindest: S.mindestLive, standard: S.einst.mindestStandard, zeiten: S.einstZeiten || {} });
function einstUebernehmen(e) {
  S.mindestLive = e.mindest || {}; if (e.standard !== undefined) S.einst.mindestStandard = e.standard; S.einstZeiten = e.zeiten || {};
}
// Ein Wert wurde geändert: Zeit merken und (gebündelt) an den Server schicken
let kostenTimer = null;
function kostenGeaendert(schluessel) {
  zeitenAnlegen();
  const t = Date.now(); kosten().zeiten[schluessel] = t; unbestaetigt().kosten[schluessel] = t; speichern(); speicherChip('laeuft');
  clearTimeout(kostenTimer);
  kostenTimer = setTimeout(kostenSenden, 600);
}
function einstGeaendert(schluessel) {
  zeitenAnlegen();
  const t = Date.now(); S.einstZeiten[schluessel] = t; unbestaetigt().einst[schluessel] = t; speichern(); speicherChip('laeuft'); einstellungenSenden();
}
async function kostenSenden() {
  if (!live() || !workerAdresse() || !S.einst.appSchluessel || !S.kosten) return;
  const offen = { ...(unbestaetigt().kosten) };
  try {
    const j = await api('/api/kosten', { kosten: S.kosten, basis: syncVer().kosten ?? null, geraet: geraetKennung(), felder: Object.keys(offen) });
    if (j.kosten) S.kosten = mischen(S.kosten, j.kosten);
    if (j.ver != null) syncVer().kosten = j.ver;
    bestaetigt('kosten', offen, j.kosten?.zeiten);
    syncOk('kosten');
    if (j.konflikte?.length) konflikteZeigen('kosten', j.konflikte);
  } catch (e) { syncFehler('kosten', e); if (Object.keys(offen).length) speicherChip('fehler'); }
}
// ---------- Speichern über Geräte: Versionen, Bestätigung durch den Server, Konflikte ----------
const unbestaetigt = () => { S.unbestaetigt = S.unbestaetigt || {}; S.unbestaetigt.kosten = S.unbestaetigt.kosten || {}; S.unbestaetigt.einst = S.unbestaetigt.einst || {}; return S.unbestaetigt; };
const syncVer = () => (S.syncVer = S.syncVer || {});
// Gerät eindeutig kennzeichnen (z. B. „iPhone·k3f9“), damit zwei iPhones auseinandergehalten werden
function geraetKennung() {
  if (!S.geraetId) { S.geraetId = Math.random().toString(36).slice(2, 6); speichern(); }
  return (navigator.userAgent.match(/iPhone|iPad|Android|Windows|Mac/) || ['Gerät'])[0] + '·' + S.geraetId;
}
const geraetAnzeige = g => String(g || 'anderes Gerät').split('·')[0] + (String(g).split('·')[0] === geraetKennung().split('·')[0] ? ' (anderes)' : '');
// Ein Feld gilt erst als gespeichert, wenn der Server es mit (mindestens) dieser Zeit zurückmeldet
function bestaetigt(bereich, gesendet, serverZeiten) {
  const u = unbestaetigt()[bereich];
  for (const [f, t] of Object.entries(gesendet)) if ((serverZeiten?.[f] || 0) >= t && u[f] === t) delete u[f];
  speichern();
  if (Object.keys(gesendet).length && !Object.keys(unbestaetigt().kosten).length && !Object.keys(unbestaetigt().einst).length) speicherChip('ok');
}
// Kleiner Hinweis unten: „Speichert …“ → „✓ Auf allen Geräten gespeichert“ (erst nach Antwort des Servers)
let chipTimer = null;
function speicherChip(zustand) {
  if (!live()) return;
  const el = document.getElementById('speicher-chip'); if (!el) return;
  clearTimeout(chipTimer);
  el.className = 'speicher-chip ' + zustand;
  el.textContent = { laeuft: '☁️ Speichert …', ok: '✓ Auf allen Geräten gespeichert', fehler: '⚠️ Noch nicht gespeichert – wird nachgeholt' }[zustand];
  if (zustand !== 'laeuft') chipTimer = setTimeout(() => el.classList.add('hidden'), zustand === 'ok' ? 1800 : 4500);
}
const KOSTEN_NAMEN = { versandProPaket: 'Versand pro Paket', verpackung: 'Verpackung (Standard)', gebuehrProzent: 'eBay-Gebühr in %', gebuehrFix: 'eBay-Gebühr fest', fixMonat: 'Fixkosten pro Monat', ust: 'Umsatzsteuer' };
function feldName(bereich, f) {
  const i = f.indexOf(':'), art = i > 0 ? f.slice(0, i) : f, sku = i > 0 ? f.slice(i + 1) : '';
  const titel = sku ? (S.daten.artikel.find(a => a.sku === sku)?.titel || sku) : '';
  if (bereich === 'einst') return art === 'mindest' ? `Mindestbestand „${titel}“` : 'Standard-Mindestbestand';
  if (art === 'porto') return `Versandpreis Bestellung ${sku}`;
  if (art === 'portoArt') return `Versandart „${titel}“`;
  return ({ ek: 'Einkaufspreis', verp: 'Verpackung', lief: 'Lieferant' }[art] ? `${{ ek: 'Einkaufspreis', verp: 'Verpackung', lief: 'Lieferant' }[art]} „${titel}“` : KOSTEN_NAMEN[f] || f);
}
function feldWert(bereich, f, w) {
  if (w === undefined || w === null || w === '') return 'leer';
  if (bereich === 'einst') return w + ' Stück';
  if (typeof w === 'boolean') return w ? 'an' : 'aus';
  if (f === 'gebuehrProzent') return String(w).replace('.', ',') + ' %';
  return typeof w === 'number' ? euro(w) : esc(String(w));
}
function feldSetzen(bereich, f, w) {
  const i = f.indexOf(':'), art = i > 0 ? f.slice(0, i) : f, sku = i > 0 ? f.slice(i + 1) : '';
  if (bereich === 'einst') {
    if (art === 'mindest') { if (w === undefined) delete S.mindestLive[sku]; else S.mindestLive[sku] = w; const a = S.daten.artikel.find(x => x.sku === sku); if (a) a.mindest = w ?? S.einst.mindestStandard; }
    else S.einst.mindestStandard = w;
    einstGeaendert(f);
  } else {
    const k = kosten();
    if (sku) { k[art] = k[art] || {}; if (w === undefined) delete k[art][sku]; else k[art][sku] = w; } else k[f] = w;
    kostenGeaendert(f);
  }
  pruefeBestand(); zeichnen();
}
// Konflikte anzeigen: pro Wert wählen, welcher gelten soll
function konflikteZeigen(bereich, liste) {
  if (!liste.length) return;
  const zeit = t => t ? new Date(t).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
  dialog(`<h3>⚠️ Auf einem anderen Gerät geändert</h3>
    <p class="hinweis" style="margin-top:0">Derselbe Wert wurde auf zwei Geräten verschieden geändert. Wähle, was gelten soll.</p>
    <div class="konflikt-liste">${liste.map((k, i) => `<div class="konflikt">
      <b>${esc(feldName(bereich, k.feld))}</b>
      ${k.art === 'abgelehnt'
        ? `<div>Gilt jetzt: <b>${feldWert(bereich, k.feld, k.gilt)}</b> <span class="hinweis">(${esc(geraetAnzeige(k.geraet))}, ${zeit(k.zeit)})</span></div><div>Deine Änderung: ${feldWert(bereich, k.feld, k.deins)} – <span class="rot-text">nicht übernommen</span></div><button type="button" class="btn ghost klein" data-konflikt="${i}">Meinen Wert nehmen</button>`
        : `<div>Gilt jetzt: <b>${feldWert(bereich, k.feld, k.deins)}</b> (deine Änderung)</div><div>Vorher von ${esc(geraetAnzeige(k.geraet))} (${zeit(k.zeit)}): ${feldWert(bereich, k.feld, k.anderer)}</div><button type="button" class="btn ghost klein" data-konflikt="${i}">Anderen Wert zurückholen</button>`}
    </div>`).join('')}</div>
    <div class="zeile rechts" style="margin-top:14px"><button class="btn" value="ja">Ok</button></div>`, () => {});
  document.querySelectorAll('[data-konflikt]').forEach(b => b.onclick = () => {
    const k = liste[+b.dataset.konflikt];
    feldSetzen(bereich, k.feld, k.art === 'abgelehnt' ? k.deins : k.anderer);
    b.disabled = true; b.textContent = '✓ Übernommen';
  });
}
// Beim Laden: neuere Werte vom Server übernehmen, eigene neuere Werte hochschicken
function geraeteAbgleich(d) {
  zeitenAnlegen();
  const sk = d.kosten?.kosten;
  if (d.kosten?.meta?.ver != null) syncVer().kosten = d.kosten.meta.ver;
  if (d.einst?._meta?.ver != null) syncVer().einst = d.einst._meta.ver;
  // Eigene, noch nicht bestätigte Änderung, die ein anderes Gerät inzwischen neuer überschrieben hat → als Konflikt zeigen
  const wertVon = (o, f) => { const i = f.indexOf(':'); return i > 0 ? o?.[f.slice(0, i)]?.[f.slice(i + 1)] : o?.[f]; };
  const konfliktLaden = (bereich, lokal, server, meta) => {
    const u = unbestaetigt()[bereich], l = [];
    for (const [f, t] of Object.entries(u)) {
      const st = server?.zeiten?.[f] || 0;
      if (st > t) { if (JSON.stringify(wertVon(lokal, f) ?? null) !== JSON.stringify(wertVon(server, f) ?? null)) l.push({ feld: f, art: 'abgelehnt', deins: wertVon(lokal, f), gilt: wertVon(server, f), geraet: meta?.wer?.[f], zeit: st }); delete u[f]; }
      else if (st === t) delete u[f]; // schon angekommen
    }
    return l;
  };
  const kKonflikte = konfliktLaden('kosten', S.kosten, sk, d.kosten?.meta);
  const eKonflikte = konfliktLaden('einst', einstStand(), d.einst, d.einst?._meta);
  if (kKonflikte.length) setTimeout(() => konflikteZeigen('kosten', kKonflikte), 400);
  else if (eKonflikte.length) setTimeout(() => konflikteZeigen('einst', eKonflikte), 400);
  const kPush = hatNeueres(S.kosten, sk);
  if (sk) S.kosten = mischen(S.kosten, sk);
  if (kPush) kostenSenden();
  const lokalE = einstStand(), ePush = hatNeueres(lokalE, d.einst);
  if (d.einst?.zeiten) einstUebernehmen(mischen(lokalE, d.einst));
  if (ePush) einstellungenSenden();
  delete d.kosten; delete d.einst;
}
