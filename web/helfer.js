// Shop-Cockpit – Helfer für den Alltag: Versandfrist, Packliste, Stammkunden, Monatsziel, Rückgabe-Quote, Verkaufszeiten.
'use strict';

const mzahl = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;
const tagStart = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const bestellSchl = v => v.bestellnr || v.id;

// ---------- Versandfrist (kommt von eBay: „spätestens verschicken bis“) ----------
// Ergebnis: { text, farbe, rang } · rang 0 = überfällig, 1 = heute, 2 = später · null = eBay nennt keine Frist
function versandFrist(v) {
  if (!v.versandBis || v.status !== 'bezahlt') return null;
  const bis = new Date(v.versandBis); if (isNaN(bis)) return null;
  const tage = Math.round((tagStart(bis) - tagStart(Date.now())) / 864e5);
  if (bis < Date.now()) return { text: tage < 0 ? `überfällig seit ${mzahl(-tage, 'Tag', 'Tagen')}` : 'überfällig', farbe: 'rot', rang: 0 };
  if (tage === 0) return { text: 'heute verschicken', farbe: 'gelb', rang: 1 };
  return { text: tage === 1 ? 'bis morgen' : `bis ${new Date(bis).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' })}`, farbe: 'grau', rang: 2 };
}
const fristMarke = v => { const f = versandFrist(v); return f ? `<span class="tag ${f.farbe}">${f.rang === 0 ? '⚠️ ' : f.rang === 1 ? '⏰ ' : ''}${f.text}</span>` : ''; };
// Dringendste zuerst; ohne Frist zählt das Bestelldatum
const nachFrist = (a, b) => (Date.parse(a.versandBis || a.datum) - Date.parse(b.versandBis || b.datum)) || a.datum.localeCompare(b.datum);
const offeneVerkaeufe = () => S.daten.verkaeufe.filter(v => v.status === 'bezahlt').sort(nachFrist);
function fristZahlen(l) {
  const pro = new Map(); l.forEach(v => { const f = versandFrist(v); if (f) pro.set(bestellSchl(v), Math.min(f.rang, pro.get(bestellSchl(v)) ?? 9)); });
  const r = [...pro.values()]; return { ueber: r.filter(x => x === 0).length, heute: r.filter(x => x === 1).length };
}
function fristKurz(l) {
  const z = fristZahlen(l);
  return [z.ueber ? `${z.ueber} überfällig` : '', z.heute ? `${z.heute} heute` : ''].filter(Boolean).join(' · ') || (l.length ? 'nichts eilig' : 'alles erledigt');
}

// ---------- Stammkunden ----------
let kaufMerk = null;
// Käufer → seine Bestellungen (älteste zuerst). Wird gemerkt, bis neue Daten da sind.
function kaufListe() {
  if (kaufMerk && kaufMerk.q === S.daten.verkaeufe && kaufMerk.n === S.daten.verkaeufe.length && kaufMerk.j === jahrDaten) return kaufMerk.m;
  const m = new Map();
  alleVerkaeufe().forEach(v => {
    const k = kundeSchl(v); if (!k) return;
    if (!m.has(k)) m.set(k, new Map());
    const b = m.get(k), s = bestellSchl(v); if (!b.has(s) || v.datum < b.get(s)) b.set(s, v.datum);
  });
  m.forEach((b, k) => m.set(k, [...b.entries()].sort((x, y) => x[1].localeCompare(y[1])).map(([s]) => s)));
  kaufMerk = { q: S.daten.verkaeufe, n: S.daten.verkaeufe.length, j: jahrDaten, m };
  return m;
}
const kaufNr = v => (kaufListe().get(kundeSchl(v)) || []).indexOf(bestellSchl(v)) + 1; // 1 = erster bekannter Kauf
const stammMarke = v => { const n = kaufNr(v); return n > 1 ? `<span class="tag gruen">⭐ ${n}. Kauf</span>` : ''; };
const marken = v => { const t = fristMarke(v) + stammMarke(v); return t ? `<div class="marken">${t}</div>` : ''; };

// ---------- Packliste ----------
// Haken: S.pack = { holen: { Artikel: Stückzahl }, paket: { Bestellung: 1 } } – erledigte Bestellungen fliegen von selbst raus
function packDaten() {
  const pakete = new Map(), holen = new Map();
  offeneVerkaeufe().forEach(v => {
    const b = bestellSchl(v); if (!pakete.has(b)) pakete.set(b, []); pakete.get(b).push(v);
    const h = (v.sku || v.artikelNr || v.titel) + '|' + (v.variante || ''), x = holen.get(h) || { schl: h, v, menge: 0 };
    x.menge += v.menge; holen.set(h, x);
  });
  const p = S.pack || (S.pack = { holen: {}, paket: {} });
  Object.keys(p.paket).forEach(k => { if (!pakete.has(k)) delete p.paket[k]; });
  Object.keys(p.holen).forEach(k => { if (holen.get(k)?.menge !== p.holen[k]) delete p.holen[k]; }); // andere Menge → neu abhaken
  return { pakete: [...pakete.entries()], holen: [...holen.values()].sort((a, b) => b.menge - a.menge || a.v.titel.localeCompare(b.v.titel)), p };
}
function packlisteSeite() {
  const { pakete, holen, p } = packDaten(), stueck = holen.reduce((s, h) => s + h.menge, 0);
  const haken = (art, schl, an) => `<label class="pack-haken"><input type="checkbox" data-pack="${art}" data-schl="${esc(schl)}" ${an ? 'checked' : ''} aria-label="Erledigt"></label>`;
  $inhalt.innerHTML = `${zurueckKnopf()}
    <h2 style="margin-top:12px">Packliste</h2>
    ${!pakete.length ? '<div class="karte"><div class="leer">Alles versendet 🎉</div></div>' : `
    <p class="hinweis" style="margin:-8px 0 12px">${mzahl(pakete.length, 'Paket', 'Pakete')} · ${stueck} Stück · ${fristKurz(offeneVerkaeufe())}</p>
    <button class="btn" id="pack-pdf" style="margin-bottom:16px">🖨️ Drucken / als PDF</button>
    <div class="karte"><h3>1. Ware holen <span class="hinweis" id="pack-z-holen"></span></h3>
      ${holen.map(h => `<div class="pack-zeile ${p.holen[h.schl] ? 'fertig' : ''}">${haken('holen', h.schl, p.holen[h.schl])}<b class="pack-menge">${h.menge}×</b>${titelZelle(h.v.titel, bildVon(h.v), [h.v.variante ? esc(h.v.variante) : '', h.v.sku && h.v.sku !== h.v.artikelNr ? 'Art.-Nr. ' + esc(h.v.sku) : ''].filter(Boolean).join(' · '))}</div>`).join('')}</div>
    <div class="karte"><h3>2. Pakete packen <span class="hinweis" id="pack-z-paket"></span></h3>
      ${pakete.map(([b, l]) => `<div class="pack-zeile paket ${p.paket[b] ? 'fertig' : ''}">${haken('paket', b, p.paket[b])}<div class="pack-inhalt">
        <div class="verkauf-zeile" data-verkauf="${esc(l[0].id)}" style="cursor:pointer"><b>${esc((l[0].adresse || '').split('\n')[0] || l[0].kaeufer || 'Käufer')}</b> <span class="hinweis">${l[0].adresse ? esc(l[0].kaeufer) + ' · ' : ''}${zeit(l[0].datum)}</span>
        ${marken(l[0])}
        ${l.map(v => `<div class="pack-artikel"><b>${v.menge}×</b> ${esc(v.titel)}${v.variante ? ` <span class="hinweis">(${esc(v.variante)})</span>` : ''}</div>`).join('')}</div>
        ${l[0].notiz ? `<div class="blase" style="margin:6px 0">💬 ${esc(l[0].notiz)}</div>` : ''}
        ${etikettKnopf(l[0])}</div></div>`).join('')}</div>
    <p class="hinweis">Die Haken sind nur für dich – bei eBay ändert sich dadurch nichts. Sie gelten auf diesem Gerät.</p>`}`;
  zurueckVerbinden(); etikettKnoepfeVerbinden();
  if (!pakete.length) return;
  const zaehlen = () => {
    document.getElementById('pack-z-holen').textContent = `${Object.keys(p.holen).length} von ${holen.length}`;
    document.getElementById('pack-z-paket').textContent = `${Object.keys(p.paket).length} von ${pakete.length}`;
  };
  zaehlen();
  $inhalt.querySelectorAll('[data-pack]').forEach(i => i.onchange = () => {
    const { pack, schl } = i.dataset;
    if (i.checked) p[pack][schl] = pack === 'holen' ? holen.find(h => h.schl === schl).menge : 1; else delete p[pack][schl];
    i.closest('.pack-zeile').classList.toggle('fertig', i.checked); speichern(); zaehlen();
    if (pack === 'paket' && i.checked && Object.keys(p.paket).length === pakete.length) toast('🎉 Alle Pakete gepackt');
  });
  document.getElementById('pack-pdf').onclick = ev => packPdf(ev.currentTarget, pakete, holen);
}
// PDF statt Druck-Fenster: klappt auch in der App vom Home-Bildschirm (Teilen → Drucken)
async function packPdf(knopf, pakete, holen) {
  const alt = knopf.textContent; knopf.disabled = true; knopf.textContent = '⏳ PDF wird erstellt …';
  try {
    const doc = new (await pdfBausteine())({ unit: 'mm', format: 'a4' }), jetzt = new Date();
    const titel = (t, y) => { doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.text(t, 14, y); };
    const kasten = d => { if (d.section === 'body' && d.column.index === 0) { doc.setDrawColor(90); doc.rect(d.cell.x + 2, d.cell.y + 2, 4, 4); } }; // zum Abhaken mit dem Stift
    const stil = { theme: 'grid', margin: { left: 14, right: 14 }, rowPageBreak: 'avoid', styles: { fontSize: 9.5, cellPadding: 2, minCellHeight: 8, textColor: 30, lineColor: 205, overflow: 'linebreak' }, headStyles: { fillColor: [47, 84, 200], textColor: 255 }, didDrawCell: kasten };
    const art = v => pdfText(v.titel) + (v.variante ? ` (${pdfText(v.variante)})` : '');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(18); doc.text('Packliste', 14, 18);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
    doc.text(`${jetzt.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}  ·  ${mzahl(pakete.length, 'Paket', 'Pakete')}`, 14, 25);
    titel('1. Ware holen', 35);
    doc.autoTable({ ...stil, startY: 38, head: [['', 'Menge', 'Artikel', 'Art.-Nr.']], body: holen.map(h => ['', h.menge + 'x', art(h.v), pdfText(h.v.sku)]), columnStyles: { 0: { cellWidth: 8 }, 1: { cellWidth: 16, fontStyle: 'bold' }, 3: { cellWidth: 34 } } });
    let y = doc.lastAutoTable.finalY + 12; if (y > 260) { doc.addPage(); y = 20; }
    titel('2. Pakete packen', y);
    doc.autoTable({ ...stil, startY: y + 3, head: [['', 'Inhalt', 'Empfänger', 'Versenden']], body: pakete.map(([, l]) => ['',
      l.map(v => `${v.menge}x ${art(v)}`).join('\n') + (l[0].notiz ? '\nNotiz: ' + pdfText(l[0].notiz) : ''),
      l[0].adresse ? l[0].adresse.split('\n').map(pdfText).join('\n') : pdfText(l[0].kaeufer), versandFrist(l[0])?.text || 'bestellt ' + datum(l[0].datum)]),
      columnStyles: { 0: { cellWidth: 8 }, 2: { cellWidth: 52 }, 3: { cellWidth: 32 } } });
    await dateiTeilen(`Packliste-${jetzt.getFullYear()}-${String(jetzt.getMonth() + 1).padStart(2, '0')}-${String(jetzt.getDate()).padStart(2, '0')}.pdf`, doc.output('arraybuffer'), 'application/pdf');
  } catch (e) { toast('PDF nicht erstellt: ' + e.message); }
  knopf.disabled = false; knopf.textContent = alt;
}

// ---------- Monatsziel ----------
// S.einst.monatsziel = { art: 'umsatz' | 'gewinn', betrag }
function monatsStand(ziel) {
  const jetzt = heute(), r = gewinnRechnung('monat'), ist = ziel.art === 'gewinn' ? r.gewinn : r.umsatz;
  const start = new Date(jetzt.getFullYear(), jetzt.getMonth(), 1), ende = new Date(jetzt.getFullYear(), jetzt.getMonth() + 1, 1);
  const anteil = (jetzt - start) / (ende - start); // so viel vom Monat ist schon vorbei
  const restTage = Math.round((ende - tagStart(jetzt)) / 864e5); // mit heute
  return { ist, anteil, restTage, prozent: Math.round(ist / ziel.betrag * 100), soll: ziel.betrag * anteil, ende: anteil > 0.1 ? ist / anteil : null, fehlt: ziel.betrag - ist };
}
function monatszielKarte() {
  const z = S.einst.monatsziel, monat = heute().toLocaleDateString('de-DE', { month: 'long' });
  if (!z || !(z.betrag > 0)) return '<button class="btn ghost" data-monatsziel style="width:100%;margin-bottom:16px">🎯 Monatsziel festlegen</button>';
  const m = monatsStand(z), geschafft = m.fehlt <= 0, kurs = m.ist >= m.soll;
  return `<div class="karte"><div class="ziel-kopf"><h3>🎯 ${z.art === 'gewinn' ? 'Gewinn' : 'Umsatz'}-Ziel ${esc(monat)}</h3><button class="btn klein ghost" data-monatsziel>Ändern</button></div>
    <p style="margin:0 0 8px"><b class="ziel-ist">${euro(m.ist)}</b> <span class="hinweis">von ${euro(z.betrag)} · ${m.prozent} %</span></p>
    <div class="ziel-balken" role="img" aria-label="${m.prozent} Prozent erreicht"><i style="width:${Math.max(0, Math.min(100, m.prozent))}%"></i>${geschafft ? '' : `<u style="left:${Math.min(99, m.anteil * 100)}%"></u>`}</div>
    <p style="margin:10px 0 0">${geschafft ? '<b class="gruen-text">🎉 Ziel erreicht!</b>' : kurs ? '<b class="gruen-text">✓ Auf Kurs</b>' : '<b class="gelb-text">Etwas hinter dem Plan</b>'}${geschafft ? '' : ` · noch ${euro(m.fehlt)}, das sind ${euro(m.fehlt / m.restTage)} pro Tag`}</p>
    <p class="hinweis" style="margin:4px 0 0">${m.ende !== null && m.restTage > 1 ? `Bei diesem Tempo am Monatsende: ca. ${euro(m.ende)}. ` : ''}${geschafft ? '' : 'Der Strich zeigt, wo du heute sein solltest.'}</p></div>`;
}
function monatszielVerbinden() { $inhalt.querySelectorAll('[data-monatsziel]').forEach(b => b.onclick = monatszielFragen); }
function monatszielFragen() {
  const z = S.einst.monatsziel || { art: 'umsatz', betrag: '' }, r = gewinnRechnung(30);
  dialog(`<h3>🎯 Monatsziel</h3>
    <p class="hinweis" style="margin-top:0">Zum Vergleich, letzte 30 Tage: Umsatz ${euro(r.umsatz)} · Gewinn ${euro(r.gewinn)}</p>
    <label>Was zählt?</label><select name="art"><option value="umsatz"${z.art !== 'gewinn' ? ' selected' : ''}>Umsatz</option><option value="gewinn"${z.art === 'gewinn' ? ' selected' : ''}>Gewinn</option></select>
    <label>Ziel pro Monat</label><div class="mit-einheit"><input name="betrag" type="number" min="0" step="any" inputmode="decimal" placeholder="z. B. 1000" value="${esc(z.betrag)}"><span>€</span></div>
    <p class="hinweis">Leer lassen = kein Ziel.</p>
    <div class="zeile rechts" style="margin-top:14px"><button class="btn ghost" value="nein" formnovalidate>Abbrechen</button><button class="btn" value="ja">Speichern</button></div>`,
  f => {
    const b = Math.round(parseFloat(String(f.betrag).replace(',', '.')) * 100) / 100;
    S.einst.monatsziel = b > 0 ? { art: f.art === 'gewinn' ? 'gewinn' : 'umsatz', betrag: b } : null;
    speichern(); zeichnen(); toast(b > 0 ? '✓ Monatsziel gespeichert' : 'Monatsziel entfernt');
  });
}

// ---------- Ältere Verkäufe nachladen (für Rückgabe-Quote und Verkaufszeiten) ----------
function aelteLaden() { if (live() && !jahrDaten) jahrLaden(); }
const aelteHinweis = () => !live() || jahrDaten ? '' : jahrFehler && !jahrLaedt
  ? '<div class="karte"><b>⚠️ Ältere Verkäufe konnten nicht geladen werden</b><p style="margin:8px 0 0"><button class="btn klein" data-aelter>Nochmal versuchen</button></p></div>'
  : '<div class="karte"><span class="hinweis">Lade ältere Verkäufe von eBay …</span></div>';
function aelteVerbinden() { $inhalt.querySelectorAll('[data-aelter]').forEach(b => b.onclick = () => { jahrFehler = 0; zeichnen(); }); }

// ---------- Rückgabe-Quote pro Artikel (90 Tage) ----------
function quoteDaten() {
  const ab = Date.now() - 90 * 864e5, m = new Map();
  const eintrag = (schl, v) => { let x = m.get(schl); if (!x) m.set(schl, x = { schl, v, verkauft: 0, zurueck: 0, betrag: 0, gruende: {} }); if (!x.v) x.v = v; return x; };
  alleVerkaeufe().filter(v => Date.parse(v.datum) >= ab).forEach(v => { eintrag(v.artikelNr || v.sku || v.titel, v).verkauft += v.menge; });
  (rgDaten?.liste || []).filter(r => Date.parse(r.datum) >= ab).forEach(r => {
    const v = rgVerkauf(r), x = eintrag(r.artikelNr || v?.artikelNr || v?.sku || v?.titel || '?', v), g = rgGrund(r.grund);
    x.zurueck += r.menge || 1; x.betrag += r.erstattet || 0; x.gruende[g] = (x.gruende[g] || 0) + (r.menge || 1);
  });
  return [...m.values()].map(x => ({ ...x, quote: x.verkauft ? Math.min(100, x.zurueck / x.verkauft * 100) : null }));
}
function quoteSeite() {
  aelteLaden();
  if (!rgDaten) rgLaden().then(() => { if (tab === 'quote') zeichnen(); });
  const bereit = !!rgDaten && (!live() || !!jahrDaten);
  const alle = bereit ? quoteDaten() : [], l = alle.filter(x => x.zurueck).sort((a, b) => (b.quote ?? 0) - (a.quote ?? 0) || b.zurueck - a.zurueck);
  const verk = alle.reduce((s, x) => s + x.verkauft, 0), zur = alle.reduce((s, x) => s + x.zurueck, 0), geld = alle.reduce((s, x) => s + x.betrag, 0);
  const pz = q => q === null ? '–' : q.toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' %';
  const auffaellig = x => x.zurueck >= 2 && x.quote >= 10;
  $inhalt.innerHTML = `${mehrKopf('Rückgabe-Quote')}
    ${aelteHinweis()}
    ${!rgDaten ? '<div class="karte"><span class="hinweis">Lade Rückgaben von eBay …</span></div>' : rgDaten.fehler ? `<div class="karte"><b>⚠️ Rückgaben konnten nicht geladen werden</b><p class="hinweis" style="margin:4px 0 8px">${esc(rgDaten.fehler)}</p><button class="btn klein" id="q-neu">Nochmal versuchen</button></div>` : ''}
    ${bereit && !rgDaten.fehler ? `<div class="kacheln">
      <div class="kachel"><div class="lbl">Quote gesamt</div><div class="wert">${pz(verk ? zur / verk * 100 : null)}</div><div class="lbl">letzte 90 Tage</div></div>
      <div class="kachel"><div class="lbl">Zurückgegeben</div><div class="wert">${zur}</div><div class="lbl">von ${verk} verkauften Stück${geld ? ' · ' + euro(geld) + ' erstattet' : ''}</div></div></div>
    <div class="karte"><h3>Nach Artikel</h3>${l.length ? l.map(x => `<div class="quote-zeile">
        <div class="quote-kopf">${titelZelle(x.v?.titel || 'Artikel ' + x.schl, x.v ? bildVon(x.v) : '', `${x.zurueck} von ${x.verkauft} Stück zurück${x.betrag ? ' · ' + euro(x.betrag) + ' erstattet' : ''}`)}<b class="${auffaellig(x) ? 'rot-text' : ''}">${pz(x.quote)}</b></div>
        <p class="hinweis" style="margin:6px 0 0">Grund: ${Object.entries(x.gruende).sort((a, b) => b[1] - a[1]).map(([g, n]) => esc(g) + (n > 1 ? ` (${n})` : '')).join(' · ')}</p>
        ${auffaellig(x) ? '<p style="margin:6px 0 0"><span class="tag rot">⚠️ auffällig</span> <span class="hinweis">Beschreibung, Fotos oder Verpackung prüfen</span></p>' : ''}</div>`).join('') : '<div class="leer">Keine Rückgaben in den letzten 90 Tagen 🎉</div>'}</div>
    <p class="hinweis">Auffällig = mindestens 2 Stück und ab 10 % zurück. Bei wenigen Verkäufen sagt die Quote noch nicht viel.</p>` : ''}`;
  aelteVerbinden();
  const n = document.getElementById('q-neu'); if (n) n.onclick = () => { rgDaten = null; zeichnen(); };
}

// ---------- Beste Verkaufszeiten ----------
let zeitenTage = 90;
const WOCHE = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
function zeitenDaten(tage) {
  const gesehen = new Map(); // je Bestellung einmal zählen
  alleVerkaeufe().forEach(v => { const b = bestellSchl(v), x = gesehen.get(b) || { d: new Date(v.datum), u: 0 }; x.u += v.preis * v.menge; gesehen.set(b, x); });
  const alle = [...gesehen.values()], erste = alle.reduce((m, x) => Math.min(m, x.d), Date.now());
  const grenze = tagStart(Date.now()); grenze.setDate(grenze.getDate() - tage + 1);
  const start = tagStart(Math.max(grenze, erste)), l = alle.filter(x => x.d >= start);
  const woche = WOCHE.map(name => ({ name, n: 0, u: 0, tage: 0 })), uhr = Array.from({ length: 8 }, (_, i) => ({ name: `${i * 3}–${i * 3 + 3} Uhr`, n: 0 }));
  let anzahlTage = 0;
  for (const d = new Date(start); d <= Date.now(); d.setDate(d.getDate() + 1)) { woche[(d.getDay() + 6) % 7].tage++; anzahlTage++; }
  l.forEach(x => { const w = woche[(x.d.getDay() + 6) % 7]; w.n++; w.u += x.u; uhr[Math.floor(x.d.getHours() / 3)].n++; });
  woche.forEach(w => { w.schnitt = w.tage ? w.n / w.tage : 0; w.uSchnitt = w.tage ? w.u / w.tage : 0; }); // pro Tag, damit jeder Wochentag gleich zählt
  return { n: l.length, woche, uhr, anzahlTage };
}
function zeitenSeite() {
  aelteLaden();
  const d = zeitenDaten(zeitenTage), eins = x => x.toLocaleString('de-DE', { maximumFractionDigits: 1 });
  const best = (l, f) => l.reduce((a, b) => f(b) > f(a) ? b : a), bw = best(d.woche, x => x.schnitt), bu = best(d.uhr, x => x.n);
  const balken = (l, f, text, top) => { const max = Math.max(...l.map(f), 0.0001); return `<div class="zt-liste">${l.map(x => `<div class="zt ${x === top ? 'spitze' : ''}"><span>${x.name}</span><div><i style="width:${f(x) / max * 100}%"></i></div><em>${text(x)}</em></div>`).join('')}</div>`; };
  $inhalt.innerHTML = `${mehrKopf('Beste Verkaufszeiten')}
    <div class="segment">${[[30, '30 Tage'], [90, '90 Tage'], [366, 'Alles']].map(([t, n]) => `<button data-zt="${t}" class="${t === zeitenTage ? 'aktiv' : ''}">${n}</button>`).join('')}</div>
    ${zeitenTage > 30 ? aelteHinweis() : ''}
    ${!d.n ? '<div class="karte"><div class="leer">Noch keine Verkäufe in diesem Zeitraum</div></div>' : `
    <div class="kacheln"><div class="kachel"><div class="lbl">Stärkster Tag</div><div class="wert" style="font-size:22px">${bw.name}</div><div class="lbl">Ø ${euro(bw.uSchnitt)} Umsatz</div></div>
      <div class="kachel"><div class="lbl">Stärkste Zeit</div><div class="wert" style="font-size:22px">${bu.name}</div><div class="lbl">${Math.round(bu.n / d.n * 100)} % aller Bestellungen</div></div></div>
    ${d.n < 30 ? `<p class="hinweis">⚠️ Erst ${mzahl(d.n, 'Bestellung', 'Bestellungen')} – das ist noch wenig, die Werte können Zufall sein.</p>` : ''}
    <div class="karte"><h3>Wochentage</h3><p class="hinweis" style="margin-top:-6px">Ø Bestellungen pro Tag</p>${balken(d.woche, x => x.schnitt, x => eins(x.schnitt), bw)}</div>
    <div class="karte"><h3>Uhrzeit</h3><p class="hinweis" style="margin-top:-6px">Anteil der Bestellungen</p>${balken(d.uhr, x => x.n, x => Math.round(x.n / d.n * 100) + ' %', bu)}</div>
    <p class="hinweis">Aus ${mzahl(d.n, 'Bestellung', 'Bestellungen')} in ${mzahl(d.anzahlTage, 'Tag', 'Tagen')}. Tipp: Neue Angebote und Preisaktionen kurz vor der stärksten Zeit starten.</p>`}`;
  $inhalt.querySelectorAll('[data-zt]').forEach(b => b.onclick = () => { zeitenTage = +b.dataset.zt; zeichnen(); });
  aelteVerbinden();
}

// ---------- Begrüßung beim Öffnen (index.html): Zahlen und Wetter ----------
// Zahlen kommen aus den gespeicherten Daten und werden angepasst, sobald eBay geantwortet hat
function grussZahlen() {
  const z = document.getElementById('gruss-info'); if (!z) return;
  const v = offeneVerkaeufe().length, n = S.daten.nachrichten.filter(ungelesen).length;
  const t = [v ? `📦 ${v} zu versenden` : '', n ? `💬 ${n} neue Nachricht${n === 1 ? '' : 'en'}` : ''].filter(Boolean).join('\n') || '✓ Alles erledigt';
  if (z.textContent !== t) z.textContent = t;
}
// Wetter für Remscheid: Messwerte des Deutschen Wetterdienstes über brightsky.dev (kostenlos, ohne Schlüssel)
const WETTER = { 'clear-day': '☀️ Sonnig', 'clear-night': '🌙 Klar', 'partly-cloudy-day': '⛅ Leicht bewölkt', 'partly-cloudy-night': '☁️ Leicht bewölkt', cloudy: '☁️ Bewölkt', fog: '🌫️ Nebel',
  wind: '💨 Windig', rain: '🌧️ Regen', sleet: '🌨️ Schneeregen', snow: '❄️ Schnee', hail: '🌨️ Hagel', thunderstorm: '⛈️ Gewitter' };
async function grussWetter() {
  const el = document.getElementById('gruss-wetter'); if (!el) return;
  const zeigen = w => { const [bild, ...text] = (WETTER[w.icon] || '🌡️').split(' '); el.innerHTML = `<b>${bild} ${Number(w.grad)} °C</b>${text.length ? text.join(' ') + ' in ' : ''}Remscheid`; };
  try {
    const alt = JSON.parse(localStorage.wetter || 'null');
    if (alt && Date.now() - alt.zeit < 30 * 60e3) return zeigen(alt);
    const w = (await (await fetch('https://api.brightsky.dev/current_weather?lat=51.18&lon=7.19')).json()).weather;
    if (typeof w.temperature !== 'number') return;
    const neu = { zeit: Date.now(), icon: w.icon, grad: Math.round(w.temperature) || 0 };
    localStorage.wetter = JSON.stringify(neu); zeigen(neu);
  } catch (e) {} // ohne Wetter geht es auch
}

// ---------- Übersicht: Gewinn und Vergleich beim Umsatz ----------
// Umsatz im gleich langen Zeitraum davor; „Heute“ wird mit gestern bis zur gleichen Uhrzeit verglichen. null = Daten reichen nicht so weit zurück
function umsatzVorher(tage) {
  const von = heute(); von.setHours(0, 0, 0, 0); von.setDate(von.getDate() - tage * 2 + 1);
  const bis = heute(); if (tage === 1) bis.setDate(bis.getDate() - 1); else { bis.setHours(0, 0, 0, 0); bis.setDate(bis.getDate() - tage + 1); }
  const ab = live() && jahrDaten ? new Date(heute().getFullYear(), 0, 1) : (() => { const d = heute(); d.setDate(d.getDate() - 29); d.setHours(0, 0, 0, 0); return d; })();
  if (von < ab) return null;
  return alleVerkaeufe().filter(v => { const d = new Date(v.datum); return d >= von && d < bis; }).reduce((s, v) => s + v.preis * v.menge, 0);
}
function umsatzPfeil(tage, jetzt) {
  const v = umsatzVorher(tage); if (!v) return '';
  const p = Math.round((jetzt - v) / v * 100);
  return ` <i class="${p >= 0 ? 'hoch' : 'runter'}" title="${tage === 1 ? 'gestern um diese Zeit' : `die ${tage} Tage davor`}: ${euro(v)}">${p >= 0 ? '▲' : '▼'}${Math.min(999, Math.abs(p))}%</i>`;
}
function umsatzGewinn(tage, tw) {
  let g = 0; for (let i = 0; i < tage; i++) { const d = heute(); d.setDate(d.getDate() - i); g += (tw.get(d.toDateString()) || { g: 0 }).g; }
  return `<span class="uf-gewinn ${g < 0 ? 'minus' : ''}"><small>Gewinn</small>${euro(g)}</span>`;
}

// ---------- Rote Zahl am App-Symbol: nur offene Pakete ----------
// Bei geschlossener App zählt sw.js mit jeder neuen Bestellung weiter; dafür liegt der Stand im Cache „symbolzahl“.
let symbolStand = null;
function symbolZahl(n) {
  if (!('setAppBadge' in navigator)) return;
  if (!live()) n = 0; // Demo-Zahlen gehören nicht auf den Startbildschirm
  // iPhone: klappt nur mit erlaubten Mitteilungen, sonst passiert einfach nichts
  (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {});
  if (!('caches' in window)) return;
  symbolStand = (symbolStand || Promise.resolve()).then(() => caches.open('symbolzahl')).then(c => c.put('/symbolzahl', new Response(JSON.stringify({ n, tags: [] })))).catch(() => {});
}

// ---------- Paketweg in den Verkaufs-Details: Bestellt → Verschickt → Unterwegs → Angekommen ----------
// Daten kommen von eBay. Für „Unterwegs“ gibt es kein eigenes Datum; Bestellungen älter als 30 Tage haben keine Versand-Daten mehr.
function paketWeg(v) {
  const tag = iso => new Date(iso).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
  const da = !!v.zugestellt, weg = da || v.status === 'versendet', spaet = !weg && v.versandBis && Date.parse(v.versandBis) < Date.now();
  const unklar = weg && !da && !v.versendetAm && Date.now() - Date.parse(v.datum) > 30 * 864e5;
  const jetzt = da ? 3 : unklar ? 1 : weg ? 2 : 0;
  const l = [
    ['🛒', 'Bestellt', tag(v.datum)],
    ['📦', 'Verschickt', weg ? (v.versendetAm ? tag(v.versendetAm) : 'ja') : v.versandBis ? 'bis ' + tag(v.versandBis) : 'noch offen'],
    ['🚚', 'Unterwegs', jetzt === 2 ? 'jetzt' : ''],
    ['🏠', 'Angekommen', da ? tag(v.zugestellt) : unklar ? 'unbekannt' : weg && v.lieferungBis ? 'bis ' + tag(v.lieferungBis) : ''],
  ];
  return `<ol class="paketweg" aria-label="Paketweg: ${l[jetzt][1]}">${l.map(([s, n, d], i) => `<li class="${i <= jetzt ? 'war' : ''}${i === jetzt ? ' jetzt' : ''}${spaet && i === 1 ? ' spaet' : ''}"><i>${s}</i><b>${n}</b><span>${d || '&nbsp;'}</span></li>`).join('')}</ol>`;
}
