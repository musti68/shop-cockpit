// Shop-Cockpit – Einkäufe (z. B. Alibaba): was ist bestellt, unterwegs, angekommen? Mit Link zur Sendungsverfolgung.
// Gespeichert beim Worker (/api/einkaeufe), damit alle Geräte dasselbe sehen. Je Eintrag gewinnt die neueste Änderung (t).
'use strict';

let ekFilter = 'offen', ekGeladen = 0, ekLaedt = false, ekFehler = '';
const EK_STATUS = { bestellt: ['🕐 Bestellt', 'gelb'], unterwegs: ['🚚 Unterwegs', ''], da: ['✅ Angekommen', 'gruen'] };
const einkaufSpeicher = () => { const f = live() ? 'einkaeufe' : 'einkaeufeDemo'; return S[f] || (S[f] = live() ? {} : einkaufDemo()); };
const einkaufListe = () => Object.values(einkaufSpeicher()).filter(e => !e.weg);
function einkaufDemo() {
  const e = (nr, o) => ({ id: 'demo' + nr, t: 1, waehrung: 'USD', ...o });
  return Object.fromEntries([
    e(1, { lieferant: 'Shenzhen Demo Co.', artikel: 'USB-C Ladekabel 2 m', menge: 200, betrag: 240, bestellnr: '2400000001', nr: 'LX123456789CN', status: 'unterwegs', datum: tageZurueck(12).slice(0, 10), sku: 'TS-002' }),
    e(2, { lieferant: 'Guangzhou Demo Ltd.', artikel: 'Powerbank 20.000 mAh', menge: 50, betrag: 410, bestellnr: '2400000002', nr: '', status: 'bestellt', datum: tageZurueck(3).slice(0, 10) }),
  ].map(x => [x.id, x]));
}
// Neuere Einträge vom Server übernehmen
function einkaufMischen(vomServer) {
  const l = einkaufSpeicher();
  Object.values(vomServer || {}).forEach(e => { if (e && e.id && !(l[e.id]?.t >= e.t)) l[e.id] = e; });
}
async function einkaufLaden() {
  if (!live() || ekLaedt) return;
  ekLaedt = true;
  try {
    const server = (await api('/api/einkaeufe')).einkaeufe || {};
    einkaufMischen(server); ekFehler = ''; speichern();
    const fehlt = Object.values(einkaufSpeicher()).filter(e => !(server[e.id]?.t >= e.t)); // ging beim Server verloren → nochmal schicken
    if (fehlt.length && !syncS().warte.length) nachreichen('/api/einkaeufe', { eintraege: fehlt });
  }
  catch (e) { ekFehler = fehlerText(e); }
  ekGeladen = Date.now(); ekLaedt = false;
  if ((tab === 'einkaeufe' || (tab === 'bestand' && (!offenesDetail || offenesDetail === 'b:einkauf'))) && !document.getElementById('dialog').open) zeichnen();
}
function einkaufSpeichern(eintraege) {
  const l = einkaufSpeicher(), t = Date.now();
  eintraege.forEach(e => { e.t = t; l[e.id] = e; });
  speichern(); nachreichen('/api/einkaeufe', { eintraege }); // klappt es nicht, wird es automatisch nachgeholt
}

// ---------- Sendungsverfolgung ----------
const sendungsNummern = nr => String(nr || '').split(/[,;\n]+/).map(x => x.replace(/\s/g, '')).filter(Boolean);
// 17TRACK erkennt den Paketdienst selbst (China Post, Yanwen, DHL, UPS …)
const verfolgenUrl = nr => 'https://t.17track.net/de#nums=' + sendungsNummern(nr).map(encodeURIComponent).join(',');

// ---------- Zahlen und Datum aus eingefügtem Text ----------
function zahlLesen(t) {
  let s = String(t ?? '').replace(/[^\d.,]/g, ''); if (!s) return null;
  const p = Math.max(s.lastIndexOf(','), s.lastIndexOf('.')); // letztes Zeichen mit 1–2 Stellen dahinter = Komma
  s = p >= 0 && s.length - p - 1 <= 2 ? s.slice(0, p).replace(/[.,]/g, '') + '.' + s.slice(p + 1) : s.replace(/[.,]/g, '');
  const n = parseFloat(s); return isNaN(n) ? null : n;
}
function datumLesen(t) {
  let m = String(t || '').match(/(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = String(t || '').match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : '';
}
const waehrungLesen = t => /€|eur/i.test(t || '') ? 'EUR' : 'USD';
const betragText = (n, w) => (Number(n) || 0).toLocaleString('de-DE', { style: 'currency', currency: w === 'EUR' ? 'EUR' : 'USD' });

const einkaufAuffrischen = () => { if (live() && !ekLaedt && Date.now() - ekGeladen > 60e3) einkaufLaden(); };
// Kachel auf der Seite „Bestand“
function einkaufKachel() {
  const l = einkaufListe(), n = s => l.filter(e => e.status === s).length, u = n('unterwegs'), b = n('bestellt');
  return `<button class="kachel ek-kachel" data-blatt="b:einkauf"><div class="lbl">Einkäufe (Alibaba)</div><div class="wert">${u + b}</div><div class="lbl">${[u ? u + ' unterwegs' : '', b ? b + ' bestellt' : ''].filter(Boolean).join(' · ') || (l.length ? 'alles angekommen' : 'noch nichts eingetragen')}</div></button>`;
}

// ---------- Seite (über „Mehr“ oder als Kachel im Bestand) ----------
function einkaeufeSeite() {
  einkaufAuffrischen();
  const imBestand = tab === 'bestand';
  const alle = einkaufListe().sort((a, b) => String(b.datum || '').localeCompare(String(a.datum || '')) || b.t - a.t);
  const von = s => alle.filter(e => e.status === s), offen = alle.filter(e => e.status !== 'da');
  const l = ekFilter === 'offen' ? offen : ekFilter === 'alle' ? alle : von(ekFilter);
  const summen = ['USD', 'EUR'].map(w => [w, offen.filter(e => e.waehrung === w).reduce((s, e) => s + (e.betrag || 0), 0)]).filter(x => x[1]);
  const kachel = (f, name, n, unter) => `<button class="kachel ${ekFilter === f ? 'aktiv-filter' : ''}" data-ekf="${f}"><div class="lbl">${name}</div><div class="wert">${n}</div><div class="lbl">${unter}</div></button>`;
  const tage = e => { const n = e.datum ? Math.floor((Date.now() - Date.parse(e.datum)) / 864e5) : 0; return n > 0 ? ` · vor ${n} ${n === 1 ? 'Tag' : 'Tagen'}` : ''; };
  $inhalt.innerHTML = `${imBestand ? '<button class="btn ghost klein" id="zurueck">‹ Bestand</button><h2 style="margin-top:12px">Einkäufe</h2>' : mehrKopf('Einkäufe')}
    ${ekFehler ? `<div class="karte"><b>⚠️ Einkäufe nicht abgeglichen</b><p class="hinweis" style="margin:4px 0 0">${esc(ekFehler)}</p></div>` : ''}
    <div class="kacheln ek-kacheln">${kachel('bestellt', 'Bestellt', von('bestellt').length, 'noch nicht verschickt')}${kachel('unterwegs', 'Unterwegs', von('unterwegs').length, 'mit Sendung')}${kachel('da', 'Angekommen', von('da').length, 'erledigt')}</div>
    <div class="zeile" style="gap:8px;margin-bottom:12px;flex-wrap:wrap"><button class="btn" id="ek-neu">+ Einkauf</button><button class="btn ghost" id="ek-liste">📋 Liste einfügen</button></div>
    ${summen.length ? `<p class="hinweis" style="margin:0 0 12px">Geld in offener Ware: <b>${summen.map(([w, n]) => betragText(n, w)).join(' + ')}</b></p>` : ''}
    <div class="markt-chips">${[['offen', `Offen (${offen.length})`], ['alle', `Alle (${alle.length})`]].map(([f, t]) => `<button class="markt-chip ${ekFilter === f ? 'an' : ''}" data-ekf="${f}">${t}</button>`).join('')}</div>
    ${l.length ? l.map(e => { const [st, farbe] = EK_STATUS[e.status] || EK_STATUS.bestellt; return `<div class="karte">
      <div class="ziel-kopf"><div style="min-width:0"><b>${esc(e.artikel || 'Einkauf')}</b><div class="hinweis">${[e.lieferant, e.menge ? e.menge + ' Stück' : ''].filter(Boolean).map(esc).join(' · ')}</div></div>
        <div class="zahl" style="text-align:right">${e.betrag ? `<b>${betragText(e.betrag, e.waehrung)}</b>${e.menge ? `<div class="hinweis">${betragText(e.betrag / e.menge, e.waehrung)} / Stk.</div>` : ''}` : ''}</div></div>
      <p style="margin:8px 0"><span class="tag ${farbe}">${st}${e.status === 'da' && e.daAm ? ' am ' + datum(e.daAm) : ''}</span> <span class="hinweis">${e.datum ? 'bestellt ' + datum(e.datum) + (e.status !== 'da' ? tage(e) : '') : ''}</span></p>
      ${e.nr ? `<div class="sendung-box"><span><small class="hinweis">Sendungsnummer</small><b style="white-space:normal;overflow-wrap:anywhere">${esc(sendungsNummern(e.nr).join(', '))}</b></span>
        <a class="btn klein" href="${esc(verfolgenUrl(e.nr))}" target="_blank" rel="noopener">📍 Verfolgen ↗</a></div>` : e.status !== 'da' ? '<p class="hinweis" style="margin:0 0 8px">Noch keine Sendungsnummer</p>' : ''}
      ${e.bestellnr ? `<p class="hinweis" style="margin:0 0 8px;overflow-wrap:anywhere">Bestellung ${esc(e.bestellnr)}</p>` : ''}
      ${e.notiz ? `<p style="margin:0 0 8px;white-space:pre-line;overflow-wrap:anywhere">${esc(e.notiz)}</p>` : ''}
      <div class="zeile" style="gap:6px;flex-wrap:wrap">${e.status !== 'da' ? `<button class="btn klein gruen" data-ekda="${esc(e.id)}">✓ Angekommen</button>` : ''}<button class="btn klein ghost" data-ekedit="${esc(e.id)}">Bearbeiten</button></div></div>`; }).join('')
      : `<div class="karte"><div class="leer">${alle.length ? 'Hier ist gerade nichts' : ekLaedt ? 'Lade Einkäufe …' : 'Noch keine Einkäufe eingetragen'}</div></div>`}
    <p class="hinweis">„Verfolgen“ öffnet 17track.net – das kennt fast alle Paketdienste, auch aus China.</p>`;
  if (imBestand) zurueckVerbinden();
  $inhalt.querySelectorAll('[data-ekf]').forEach(b => b.onclick = () => { ekFilter = ekFilter === b.dataset.ekf ? 'offen' : b.dataset.ekf; zeichnen(); });
  $inhalt.querySelectorAll('[data-ekedit]').forEach(b => b.onclick = () => einkaufBearbeiten(b.dataset.ekedit));
  $inhalt.querySelectorAll('[data-ekda]').forEach(b => b.onclick = () => einkaufDa(b.dataset.ekda));
  document.getElementById('ek-neu').onclick = () => einkaufBearbeiten();
  document.getElementById('ek-liste').onclick = einkaufEinfuegen;
}

function einkaufBearbeiten(eid) {
  const alt = eid ? einkaufSpeicher()[eid] : null, e = alt || { waehrung: 'USD', status: 'bestellt', datum: new Date().toLocaleDateString('sv-SE') };
  const feld = (n, name, extra = '') => `<label>${name}</label><input name="${n}" value="${esc(e[n] ?? '')}" autocomplete="off" ${extra}>`;
  dialog(`<h3>${alt ? 'Einkauf bearbeiten' : '+ Einkauf'}</h3><div style="max-height:62vh;overflow:auto">
    ${feld('artikel', 'Was hast du gekauft?', 'required maxlength="200" placeholder="z. B. USB-C Kabel 2 m"')}
    ${feld('lieferant', 'Lieferant', 'maxlength="120"')}
    ${feld('nr', 'Sendungsnummer (mehrere mit Komma trennen)', 'maxlength="300"')}
    ${feld('menge', 'Stückzahl', 'type="number" min="0" step="1" inputmode="numeric"')}
    <label>Bezahlt insgesamt (mit Versand)</label><div class="zeile" style="gap:8px;flex-wrap:nowrap"><input name="betrag" type="number" min="0" step="0.01" inputmode="decimal" value="${esc(e.betrag ?? '')}"><select name="waehrung" style="width:auto"><option value="USD"${e.waehrung !== 'EUR' ? ' selected' : ''}>$</option><option value="EUR"${e.waehrung === 'EUR' ? ' selected' : ''}>€</option></select></div>
    ${feld('bestellnr', 'Bestellnummer', 'maxlength="60"')}
    ${feld('datum', 'Bestellt am', 'type="date"')}
    <label>Gehört zu deinem eBay-Artikel (freiwillig)</label><select name="sku"><option value="">–</option>${S.daten.artikel.map(a => `<option value="${esc(a.sku)}"${a.sku === e.sku ? ' selected' : ''}>${esc(a.titel)}</option>`).join('')}</select>
    <label>Status</label><select name="status">${Object.entries(EK_STATUS).map(([k, [t]]) => `<option value="${k}"${k === e.status ? ' selected' : ''}>${t}</option>`).join('')}</select>
    <label>Notiz</label><textarea name="notiz" maxlength="500" style="min-height:60px">${esc(e.notiz || '')}</textarea></div>
    <div class="zeile rechts" style="margin-top:14px">${alt ? '<button type="button" class="btn ghost rot-text" id="ek-weg" style="margin-right:auto">Löschen</button>' : ''}<button class="btn ghost" value="nein" formnovalidate>Abbrechen</button><button class="btn" value="ja">Speichern</button></div>`,
  f => {
    const neu = { ...(alt || { id: 'e' + Date.now().toString(36) + id() }), artikel: f.artikel.trim(), lieferant: f.lieferant.trim(), nr: sendungsNummern(f.nr).join(', '), menge: parseInt(f.menge, 10) || null,
      betrag: f.betrag === '' ? null : Number(f.betrag), waehrung: f.waehrung, bestellnr: f.bestellnr.trim(), datum: f.datum, status: f.status, notiz: f.notiz.trim(),
      sku: f.sku || (S.daten.artikel.some(a => a.sku === e.sku) ? '' : e.sku || '') }; // Artikel gerade nicht in der Liste → Zuordnung behalten
    if (neu.nr && !e.nr && neu.status === 'bestellt') neu.status = 'unterwegs';
    if (neu.status !== 'da') delete neu.daAm; else if (!neu.daAm) neu.daAm = new Date().toISOString();
    einkaufSpeichern([neu]); zeichnen(); toast('✓ Einkauf gespeichert');
  });
  const w = document.getElementById('ek-weg');
  if (w) w.onclick = () => { document.getElementById('dialog').close(); setTimeout(() => bestaetigen(`„${esc(alt.artikel || 'Einkauf')}“ aus deinen Einkäufen löschen?`, '', () => { einkaufSpeichern([{ id: alt.id, weg: true }]); zeichnen(); toast('Gelöscht'); }), 50); };
}
// Ware ist da: abhaken und – falls ein eBay-Artikel zugeordnet ist – die Bestandsänderung vorbereiten (gespeichert wird erst nach Bestätigung)
function einkaufDa(eid) {
  const e = einkaufSpeicher()[eid]; if (!e) return;
  einkaufSpeichern([{ ...e, status: 'da', daAm: new Date().toISOString() }]); zeichnen(); toast('✓ Als angekommen markiert');
  if (S.daten.artikel.length) einkaufInBestand(eid);
}
// Passenden eBay-Artikel vorschlagen: zugeordnet, sonst die meisten gemeinsamen Wörter im Titel (mindestens zwei)
function einkaufArtikel(e) {
  const fest = e.sku && S.daten.artikel.find(a => a.sku === e.sku); if (fest) return fest;
  const worte = t => new Set(String(t || '').toLowerCase().split(/[^a-z0-9äöüß]+/).filter(w => w.length > 2)), w = worte(e.artikel);
  const l = S.daten.artikel.map(a => ({ a, n: [...worte(a.titel)].filter(x => w.has(x)).length })).sort((x, y) => y.n - x.n);
  return l[0]?.n >= 2 && l[0].n > (l[1]?.n || 0) ? l[0].a : null;
}
function einkaufInBestand(eid) {
  const e = einkaufSpeicher()[eid], vor = einkaufArtikel(e);
  dialog(`<h3>📦 Ware ist da – in den Bestand?</h3><p class="hinweis" style="margin-top:0">${esc(e.artikel || 'Einkauf')}</p>
    <label>Welcher Artikel bei eBay?</label><select name="aid" id="eb-artikel"><option value="">– bitte wählen –</option>${S.daten.artikel.map(a => `<option value="${esc(a.id)}"${a === vor ? ' selected' : ''}>${esc(a.titel)}</option>`).join('')}</select>
    ${vor && !e.sku ? '<p class="hinweis" style="margin:4px 0 0">Vorschlag nach dem Namen – bitte kurz prüfen.</p>' : ''}
    <div id="eb-menge"><label>Wie viele kommen dazu?</label><input name="dazu" id="eb-dazu" type="number" min="1" step="1" inputmode="numeric" value="${e.menge || ''}" placeholder="z. B. 50"></div>
    <div class="eb-rechnung" id="eb-rechnung"></div>
    <div class="zeile rechts" style="margin-top:14px"><button class="btn ghost" value="nein" formnovalidate>Nicht jetzt</button><button class="btn gruen" value="ja" id="eb-ja">Bei eBay erhöhen</button></div>`,
  async f => {
    const a = S.daten.artikel.find(x => x.id === f.aid), n = parseInt(f.dazu, 10); if (!a) return;
    if (a.sku !== e.sku) einkaufSpeichern([{ ...einkaufSpeicher()[eid], sku: a.sku }]); // Zuordnung merken
    if (a.varianten?.length) return setTimeout(() => variantenBestandAendern(a), 60);
    if (!(n > 0)) return;
    const menge = a.bestand + n;
    try {
      toast('Ändere Bestand bei eBay …');
      if (live()) await api('/api/bestand', { itemId: a.id, menge });
      a.bestand = menge; speichern(); pruefeBestand(); if (tab === 'bestand' || tab === 'einkaeufe') zeichnen();
      toast(`✓ Bestand bei eBay jetzt ${menge} Stück`);
    } catch (x) { toast('Nicht geändert: ' + x.message); }
  });
  const el = i => document.getElementById(i), zeig = () => {
    const a = S.daten.artikel.find(x => x.id === el('eb-artikel').value), n = parseInt(el('eb-dazu').value, 10), v = !!a?.varianten?.length;
    el('eb-menge').classList.toggle('hidden', v); el('eb-ja').disabled = !a || (!v && !(n > 0)); el('eb-ja').textContent = v ? 'Weiter zu den Varianten' : 'Bei eBay erhöhen';
    el('eb-rechnung').innerHTML = !a ? '' : v ? `Hat ${a.varianten.length} Varianten – im nächsten Schritt trägst du die Stückzahlen ein.` : n > 0 ? `Bestand: ${a.bestand} + ${n} = <b>${a.bestand + n} Stück</b>` : '';
  };
  el('eb-artikel').onchange = zeig; el('eb-dazu').oninput = zeig; zeig();
}

// ---------- Ganze Liste einfügen ----------
const EK_SPALTEN = ['bestellnr', 'lieferant', 'artikel', 'menge', 'betrag', 'waehrung', 'nr', 'datum'];
function einkaufZeilen(text) {
  return String(text || '').split(/\r?\n/).map(z => z.trim()).filter(z => /[;\t]/.test(z)).map(z => {
    const w = z.split(z.includes('\t') ? '\t' : ';').map(x => x.trim().replace(/^"|"$/g, '')), r = Object.fromEntries(EK_SPALTEN.map((s, i) => [s, w[i] || '']));
    return { ...r, menge: Math.round(zahlLesen(r.menge)) || null, betrag: zahlLesen(r.betrag), waehrung: waehrungLesen(r.waehrung + r.betrag), nr: /\d/.test(r.nr) ? sendungsNummern(r.nr).join(', ') : '', datum: datumLesen(r.datum) };
  }).filter(r => (r.bestellnr || r.artikel) && !/^bestell/i.test(r.bestellnr)); // Kopfzeile überspringen
}
function einkaufEinfuegen() {
  dialog(`<h3>📋 Liste einfügen</h3>
    <p class="hinweis" style="margin-top:0">Eine Bestellung pro Zeile, mit Strichpunkt getrennt:<br><b>Bestellnummer; Lieferant; Artikel; Stückzahl; Betrag; Währung; Sendungsnummer; Datum</b></p>
    <textarea name="text" required style="min-height:160px" placeholder="240012345; Shenzhen Co.; USB-C Kabel; 200; 240.50; USD; LX123456789CN; 2026-12-01"></textarea>
    <p class="hinweis">Gibt es die Bestellnummer schon, wird sie ergänzt und nicht doppelt angelegt.</p>
    <div class="zeile rechts" style="margin-top:14px"><button class="btn ghost" value="nein" formnovalidate>Abbrechen</button><button class="btn" value="ja">Übernehmen</button></div>`,
  f => {
    const zeilen = einkaufZeilen(f.text); if (!zeilen.length) return toast('Keine Bestellung erkannt – bitte das Format prüfen');
    const aenderung = new Map(); let neu = 0;
    zeilen.forEach(z => {
      const da = z.bestellnr && [...aenderung.values(), ...einkaufListe()].find(e => e.bestellnr === z.bestellnr);
      if (!da) { neu++; const e = { id: 'e' + Date.now().toString(36) + id(), ...z, status: z.nr ? 'unterwegs' : 'bestellt' }; aenderung.set(e.id, e); return; }
      const e = { ...da }; EK_SPALTEN.forEach(s => { if (z[s] && !(s === 'waehrung' && !z.betrag)) e[s] = z[s]; });
      if (e.nr && e.status === 'bestellt') e.status = 'unterwegs';
      aenderung.set(e.id, e);
    });
    einkaufSpeichern([...aenderung.values()]); ekFilter = 'offen'; zeichnen();
    toast(`✓ ${neu} neu${aenderung.size - neu ? `, ${aenderung.size - neu} aktualisiert` : ''}`);
  });
}
