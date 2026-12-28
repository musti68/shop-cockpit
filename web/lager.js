// Shop-Cockpit – Beendete Angebote wieder einstellen (Bestand) und Verpackung im Blick (Mehr + Bestand)
'use strict';

// ---------- Beendete Angebote ----------
// eBay erlaubt das Wiedereinstellen nur bis 90 Tage nach dem Ende.
let beDaten = null, beLaedt = false, beSuche = '';
const beDemo = () => ({ zeit: Date.now(), liste: [[6, 'Handyhalterung Auto magnetisch', 0, 12.9, 31], [19, 'LED-Lichterkette 10 m warmweiß', 14, 9.99, 22], [44, 'Bluetooth-Lautsprecher klein', 0, 24.5, 8], [81, 'Schlüsselfinder 4er-Set', 6, 15.95, 3]]
  .map(([n, titel, rest, preis, verkauft], i) => ({ id: 'demo-e' + i, titel, rest, preis, verkauft, ende: tageZurueck(n), bild: '' })) });
async function beendetLaden(neu) {
  if (beLaedt || (!neu && beDaten && Date.now() - beDaten.zeit < 10 * 60e3)) return;
  beLaedt = true;
  try { beDaten = live() ? { ...await api('/api/beendet'), zeit: Date.now() } : beDemo(); }
  catch (e) { beDaten = { liste: beDaten?.liste || [], fehler: fehlerText(e), zeit: Date.now() }; }
  beLaedt = false;
  const k = document.getElementById('be-kachel'); if (k) k.innerHTML = beendetInhalt();
  if (tab === 'bestand' && offenesDetail === 'b:beendet' && !document.getElementById('dialog').open) zeichnen();
}
// Was es schon wieder als laufendes Angebot gibt, nicht nochmal anbieten
const beendetListe = () => { const da = new Set(S.daten.artikel.map(a => a.titel.trim().toLowerCase())); return (beDaten?.liste || []).filter(e => !da.has(e.titel.trim().toLowerCase())); };
const beendetInhalt = () => `<div class="lbl">Beendete Angebote</div><div class="wert">${!beDaten ? '…' : beDaten.fehler && !beDaten.liste.length ? '?' : beendetListe().length}</div><div class="lbl">wieder einstellen</div>`;
const beendetKachel = () => `<button class="kachel" id="be-kachel" data-blatt="b:beendet">${beendetInhalt()}</button>`;
const beRest = e => 90 - Math.floor((Date.now() - Date.parse(e.ende)) / 864e5);
function beendetSeite() {
  beendetLaden();
  const alle = beendetListe(), q = beSuche.toLowerCase();
  $inhalt.innerHTML = `<button class="btn ghost klein" id="zurueck">‹ Bestand</button><h2 style="margin-top:12px">Beendete Angebote</h2>
    <p class="hinweis" style="margin:0 0 12px">Aus den letzten 90 Tagen. Danach geht das Wiedereinstellen bei eBay nicht mehr.</p>
    ${beDaten?.fehler ? `<div class="karte"><b>⚠️ Nicht geladen</b><p class="hinweis" style="margin:4px 0 8px">${esc(beDaten.fehler)}</p><button class="btn klein ghost" id="be-neu">Nochmal versuchen</button></div>` : ''}
    ${alle.length > 6 ? `<input id="be-suche" type="search" placeholder="Suchen" value="${esc(beSuche)}" style="margin-bottom:12px">` : ''}
    ${alle.map(e => { const t = beRest(e); return `<div class="karte be-karte" data-betitel="${esc(e.titel.toLowerCase())}">${titelZelle(e.titel, e.bild, `beendet ${datum(e.ende)} · ${euro(e.preis)}${e.verkauft ? ` · ${e.verkauft}× verkauft` : ''}`)}
      <div class="zeile" style="justify-content:space-between;margin-top:10px;gap:8px"><span class="hinweis">${t <= 14 ? `<b class="gelb-text">nur noch ${t <= 1 ? 'heute' : t + ' Tage'} möglich</b>` : e.rest ? `${e.rest} Stück waren übrig` : 'war ausverkauft'}</span><button class="btn klein" data-beneu="${esc(e.id)}">↻ Wieder einstellen</button></div></div>`; }).join('')}
    ${alle.length || beDaten?.fehler ? '' : (beDaten ? '<div class="karte"><div class="leer">Keine beendeten Angebote</div></div>' : geruest('Lade von eBay …', 4))}`;
  zurueckVerbinden();
  const n = document.getElementById('be-neu'); if (n) n.onclick = () => { toast('Lade von eBay …'); beendetLaden(true); };
  const filtern = () => $inhalt.querySelectorAll('.be-karte').forEach(k => k.classList.toggle('hidden', !k.dataset.betitel.includes(beSuche.toLowerCase())));
  const s = document.getElementById('be-suche'); if (s) { s.oninput = () => { beSuche = s.value; filtern(); }; if (q) filtern(); }
  $inhalt.querySelectorAll('[data-beneu]').forEach(b => b.onclick = () => wiederEinstellen(b.dataset.beneu));
}
function wiederEinstellen(eid) {
  const e = beDaten.liste.find(x => x.id === eid); if (!e) return;
  dialog(`<h3>Wieder einstellen</h3>${titelZelle(e.titel, e.bild, `beendet ${datum(e.ende)}`)}
    ${e.varianten ? `<p class="hinweis">Angebot mit ${e.varianten} Varianten: Preise und Stückzahlen bleiben wie beim Ende. Bitte danach im Bestand prüfen.</p>` : `<div class="zeile" style="gap:10px;margin-top:10px;flex-wrap:nowrap"><div style="flex:1"><label>Stückzahl</label><input name="menge" type="number" min="1" max="9999" step="1" inputmode="numeric" required value="${e.rest || ''}" placeholder="z. B. 10"></div>
      <div style="flex:1"><label>Preis</label><div class="mit-einheit"><input name="preis" type="number" min="1" step="0.01" inputmode="decimal" required value="${e.preis.toFixed(2)}"><span>€</span></div></div></div>`}
    <p class="hinweis">Fotos, Text und Versand bleiben gleich. Sind deine kostenlosen Angebote im Monat aufgebraucht, berechnet eBay eine Angebotsgebühr.</p>
    <div class="zeile rechts" style="margin-top:14px"><button class="btn ghost" value="nein" formnovalidate>Abbrechen</button><button class="btn gruen" value="ja">Bei eBay einstellen</button></div>`,
  async f => {
    const menge = e.varianten ? null : parseInt(f.menge, 10), preis = e.varianten ? null : Math.round(Number(f.preis) * 100) / 100;
    toast('Stelle bei eBay ein …');
    try {
      const r = live() ? await api('/api/wieder-einstellen', { itemId: e.id, menge, preis }) : { gebuehr: 0 };
      beDaten.liste = beDaten.liste.filter(x => x !== e);
      if (tab === 'bestand' && offenesDetail === 'b:beendet') zeichnen();
      toast(`✓ Ist wieder online${r.gebuehr ? ` · Gebühr ${euro(r.gebuehr)}` : ''}`);
      if (live()) synchronisieren(true);
    } catch (x) { bestaetigenHinweis('Nicht eingestellt', fehlerText(x)); }
  });
}
const bestaetigenHinweis = (titel, text) => setTimeout(() => dialog(`<h3>${titel}</h3><p>${esc(text)}</p><div class="zeile rechts" style="margin-top:14px"><button class="btn" value="nein">OK</button></div>`), 60);

// ---------- Verpackung im Blick ----------
// Gezählt wird nicht herunter, sondern gerechnet: Bestand bei „ab“ minus Bestellungen seit „ab“. So zählt auf zwei Geräten nichts doppelt.
// Je Bestellung ein Karton/eine Tasche (Zuordnung des Artikels, sonst die Standard-Verpackung).
let vpGeladen = 0;
const vpDemo = () => ({ t: 1, std: 'a', zu: { 'TS-003': 'b' }, arten: [{ id: 'a', name: 'Karton klein', menge: 60, warn: 15, ab: tageZurueck(20) }, { id: 'b', name: 'Luftpolstertasche', menge: 14, warn: 20, ab: tageZurueck(20) }] });
const vpStand = () => { const f = live() ? 'verpackung' : 'verpackungDemo'; return S[f] || (S[f] = live() ? { t: 0, std: '', zu: {}, arten: [] } : vpDemo()); };
async function vpLaden() {
  if (!live() || Date.now() - vpGeladen < 60e3) return;
  vpGeladen = Date.now();
  try {
    const d = (await api('/api/verpackung')).verpackung;
    if (d && d.t > vpStand().t) { S.verpackung = d; speichern(); if ((tab === 'verpackung' || (tab === 'bestand' && (!offenesDetail || offenesDetail === 'b:verpackung'))) && !document.getElementById('dialog').open) zeichnen(); }
  } catch (e) { /* bleibt beim gespeicherten Stand */ }
}
// Bestellungen je Verpackung seit einem Zeitpunkt: { artId: [Datum, …] }
function vpBestellungen(d, verkaeufe) {
  const b = new Map();
  verkaeufe.forEach(v => { const s = v.bestellnr || v.id, art = d.zu[v.sku], x = b.get(s); if (!x) b.set(s, { datum: v.datum, art }); else if (!x.art) x.art = art; });
  const r = {}; b.forEach(x => { const a = x.art || d.std; if (a && a !== '-') (r[a] = r[a] || []).push(x.datum); });
  return r;
}
function vpRechnen(d = vpStand()) {
  const b = vpBestellungen(d, alleVerkaeufe()), vor30 = Date.now() - 30 * 864e5;
  return d.arten.map(a => {
    const l = (b[a.id] || []).filter(t => Date.parse(t) <= Date.now()), weg = l.filter(t => Date.parse(t) > Date.parse(a.ab)).length, rest = Math.max(0, a.menge - weg), m = l.filter(t => Date.parse(t) > vor30).length;
    return { ...a, rest, monat: m, tage: m ? Math.floor(rest / (m / 30)) : null, knapp: rest <= a.warn, unsicher: live() && !jahrDaten && Date.parse(a.ab) < vor30 };
  });
}
// Speichern: jede Art auf den heutigen Rest festschreiben, damit eine neue Zuordnung nur ab jetzt gilt
function vpSpeichern(aendern) {
  const d = vpStand(), jetzt = new Date().toISOString();
  d.arten = vpRechnen(d).map(({ id, name, rest, warn }) => ({ id, name, menge: rest, warn, ab: jetzt }));
  aendern(d); d.t = Date.now(); speichern(); nachreichen('/api/verpackung', { verpackung: d }); zeichnen();
}
function verpackungKachel() {
  const l = vpRechnen(); if (!l.length) return '<button class="kachel" data-blatt="b:verpackung"><div class="lbl">Verpackung</div><div class="wert">–</div><div class="lbl">noch nichts eingetragen</div></button>';
  const k = l.filter(a => a.knapp), s = [...l].sort((a, b) => a.rest - b.rest)[0];
  return `<button class="kachel ${k.length ? 'warn' : ''}" data-blatt="b:verpackung"><div class="lbl">Verpackung</div><div class="wert">${s.unsicher ? '…' : s.rest}</div><div class="lbl">${esc(s.name)}${k.length > 1 ? ` · ${k.length} knapp` : ''}</div></button>`;
}
function verpackungSeite() {
  vpLaden();
  const d = vpStand(), l = vpRechnen(d), imBestand = tab === 'bestand';
  const wahl = (wert, extra) => `<select ${extra}>${l.map(a => `<option value="${a.id}"${a.id === wert ? ' selected' : ''}>${esc(a.name)}</option>`).join('')}<option value="-"${wert === '-' ? ' selected' : ''}>nichts zählen</option></select>`;
  $inhalt.innerHTML = `${imBestand ? '<button class="btn ghost klein" id="zurueck">‹ Bestand</button><h2 style="margin-top:12px">Verpackung</h2>' : mehrKopf('Verpackung')}
    <p class="hinweis" style="margin:0 0 12px">Jede Bestellung zieht automatisch eine Verpackung ab.</p>
    ${l.map(a => `<div class="karte vp-karte ${a.knapp ? 'knapp' : ''}"><div class="ziel-kopf"><div><b>${esc(a.name)}</b><div class="hinweis">${a.tage === null ? 'in 30 Tagen nicht gebraucht' : a.rest ? `reicht noch ca. ${a.tage} ${a.tage === 1 ? 'Tag' : 'Tage'}` : 'leer'} · Meldung ab ${a.warn}</div></div><div class="vp-zahl">${a.unsicher ? '…' : a.rest}</div></div>
      ${a.knapp ? '<p class="rot-text" style="margin:8px 0 0"><b>Bitte nachbestellen</b></p>' : ''}
      <div class="zeile" style="gap:6px;margin-top:10px"><button class="btn klein ${a.knapp ? '' : 'ghost'}" data-vpdazu="${a.id}">+ Nachgefüllt</button><button class="btn klein ghost" data-vpedit="${a.id}">Ändern</button></div></div>`).join('')
      || '<div class="karte"><div class="leer">Noch nichts eingetragen.<br>Trag ein, wie viele Kartons und Taschen du hast.</div></div>'}
    <button class="btn ${l.length ? 'ghost' : ''}" id="vp-neu" style="width:100%;margin-bottom:16px">+ Verpackung</button>
    ${l.length ? `<div class="karte"><h3>Was kommt worin?</h3><label>Normalerweise</label>${wahl(d.std, 'id="vp-std"')}
      <details class="vp-zu"><summary>Andere Verpackung je Artikel${Object.keys(d.zu).length ? ` (${Object.keys(d.zu).length})` : ''}</summary>
        ${S.daten.artikel.map(a => `<label>${esc(a.titel)}</label><select data-vpzu="${esc(a.sku)}"><option value="">wie normalerweise</option>${l.map(x => `<option value="${x.id}"${d.zu[a.sku] === x.id ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}<option value="-"${d.zu[a.sku] === '-' ? ' selected' : ''}>nichts zählen</option></select>`).join('')}</details></div>
      <p class="hinweis">Gezählt wird eine Verpackung je Bestellung. Packst du zwei Bestellungen zusammen, stell die Zahl bei „Ändern“ richtig.</p>` : ''}`;
  if (imBestand) zurueckVerbinden();
  document.getElementById('vp-neu').onclick = () => vpBearbeiten();
  $inhalt.querySelectorAll('[data-vpedit]').forEach(b => b.onclick = () => vpBearbeiten(b.dataset.vpedit));
  $inhalt.querySelectorAll('[data-vpdazu]').forEach(b => b.onclick = () => vpDazu(b.dataset.vpdazu));
  const s = document.getElementById('vp-std'); if (s) s.onchange = () => { vpSpeichern(d => { d.std = s.value; }); toast('✓ Gespeichert'); };
  $inhalt.querySelectorAll('[data-vpzu]').forEach(z => z.onchange = () => {
    vpSpeichern(d => { if (z.value) d.zu[z.dataset.vpzu] = z.value; else delete d.zu[z.dataset.vpzu]; });
    const o = $inhalt.querySelector('.vp-zu'); if (o) o.open = true; toast('✓ Gespeichert');
  });
}
function vpDazu(aid) {
  const a = vpRechnen().find(x => x.id === aid); if (!a) return;
  dialog(`<h3>${esc(a.name)} nachgefüllt</h3><p class="hinweis" style="margin-top:0">Jetzt noch ${a.rest} da.</p><label>Wie viele sind dazugekommen?</label><input name="dazu" type="number" min="1" step="1" inputmode="numeric" required placeholder="z. B. 50">
    <div class="zeile rechts" style="margin-top:14px"><button class="btn ghost" value="nein" formnovalidate>Abbrechen</button><button class="btn" value="ja">Dazuzählen</button></div>`,
  f => { const n = parseInt(f.dazu, 10); if (!(n > 0)) return; vpSpeichern(d => { d.arten.find(x => x.id === aid).menge += n; }); toast(`✓ Jetzt ${vpRechnen().find(x => x.id === aid).rest} Stück`); });
}
function vpBearbeiten(aid) {
  const a = aid ? vpRechnen().find(x => x.id === aid) : { name: '', rest: '', warn: 10 };
  dialog(`<h3>${aid ? 'Verpackung ändern' : '+ Verpackung'}</h3><label>Name</label><input name="name" required maxlength="40" value="${esc(a.name)}" placeholder="z. B. Karton klein">
    <label>So viele sind jetzt da</label><input name="rest" type="number" min="0" step="1" inputmode="numeric" required value="${a.rest}">
    ${offeneVerkaeufe().length ? `<p class="hinweis" style="margin:4px 0 0">Zähl die ${offeneVerkaeufe().length} noch nicht gepackten Pakete schon ab.</p>` : ''}
    <label>Meldung aufs Handy, wenn nur noch … da sind</label><input name="warn" type="number" min="0" step="1" inputmode="numeric" required value="${a.warn}">
    <div class="zeile rechts" style="margin-top:14px">${aid ? '<button type="button" class="btn ghost rot-text" id="vp-weg" style="margin-right:auto">Löschen</button>' : ''}<button class="btn ghost" value="nein" formnovalidate>Abbrechen</button><button class="btn" value="ja">Speichern</button></div>`,
  f => {
    const neu = { name: f.name.trim(), menge: Math.max(0, parseInt(f.rest, 10) || 0), warn: Math.max(0, parseInt(f.warn, 10) || 0) }; if (!neu.name) return;
    vpSpeichern(d => { if (aid) Object.assign(d.arten.find(x => x.id === aid), neu); else { const n = { id: 'v' + id(), ab: new Date().toISOString(), ...neu }; d.arten.push(n); if (!d.std) d.std = n.id; } });
    toast('✓ Gespeichert');
  });
  const w = document.getElementById('vp-weg');
  if (w) w.onclick = () => { document.getElementById('dialog').close(); setTimeout(() => bestaetigen(`„${esc(a.name)}“ löschen?`, '', () => { vpSpeichern(d => { d.arten = d.arten.filter(x => x.id !== aid); for (const s of Object.keys(d.zu)) if (d.zu[s] === aid) delete d.zu[s]; if (d.std === aid) d.std = d.arten[0]?.id || ''; }); toast('Gelöscht'); }), 50); };
}
