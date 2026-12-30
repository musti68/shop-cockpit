// Shop-Cockpit – Zusatz-Seiten: Steuer-Export, Preis-Assistent, Schwache Artikel, Nachbestell-Liste.
'use strict';

// Der „‹ Mehr“-Knopf kommt automatisch von zeichnen()
function mehrKopf(titel) { return `<h2>${titel}</h2>`; }
function mehrKopfVerbinden() {}
const zahlDe = n => (Math.round((Number(n) || 0) * 100) / 100).toFixed(2).replace('.', ',');

// ---------- Steuer-Export ----------
let steuerZeitraum = null, steuerVersucht = false;
function steuerZeilen(zr) {
  const k = kosten();
  const quelle = live() ? (jahrDaten?.verkaeufe || []) : S.daten.verkaeufe;
  const sonst = (live() ? jahrDaten?.sonstigeGebuehren : S.daten.sonstigeGebuehren) || [];
  const passt = d => { const t = new Date(d); return zr === 'jahr' ? t.getFullYear() === heute().getFullYear() : `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}` === zr; };
  const l = quelle.filter(v => passt(v.datum)).sort((a, b) => a.datum.localeCompare(b.datum));
  const paketGezaehlt = new Set();
  const zeilen = l.map(v => {
    const wert = v.preis * v.menge, vEin = Number(v.versandEin || 0);
    const geb = gebuehrVon(v, k);
    const b = v.bestellnr || v.id;
    let etik = 0;
    if (typeof v.etikett === 'number') etik = v.etikett;
    else if (!paketGezaehlt.has(b)) etik = portoVon(b) ?? k.versandProPaket;
    paketGezaehlt.add(b);
    const verp = k.verp[v.sku] !== undefined ? Number(k.verp[v.sku]) : k.verpackung;
    const ek = (ekVon(v.sku) || 0) * v.menge;
    return { datum: new Date(v.datum).toLocaleDateString('de-DE'), bestellnr: v.bestellnr || '', titel: v.titel, kaeufer: v.kaeufer, menge: v.menge,
      verkauf: wert, versand: vEin, gebuehr: geb, etikett: etik, verp, ek, gewinn: wert + vEin - geb - etik - verp - ek };
  });
  // Weitere eBay-Buchungen (Shop-Abo, Einstellgebühren, Werbung, Rückerstattungen, Gutschriften …) nach Art getrennt
  const arten = {};
  sonst.filter(g => passt(g.datum)).forEach(g => { const n = gebuehrName(g.art); arten[n] = Math.round(((arten[n] || 0) + g.betrag) * 100) / 100; });
  const werbung = Object.values(arten).reduce((s, b) => s + b, 0);
  const sum = f => zeilen.reduce((s, z) => s + z[f], 0);
  const summe = { verkauf: sum('verkauf'), versand: sum('versand'), gebuehr: sum('gebuehr'), etikett: sum('etikett'), verp: sum('verp'), ek: sum('ek'), werbung, arten };
  summe.gewinn = sum('gewinn') - werbung;
  return { zeilen, summe };
}
const STEUER_SPALTEN = [['datum', 'Datum'], ['bestellnr', 'Bestellnr.'], ['titel', 'Artikel'], ['kaeufer', 'Käufer'], ['menge', 'Menge'], ['verkauf', 'Verkauf €'], ['versand', 'Versand Käufer €'],
  ['gebuehr', 'eBay-Gebühr €'], ['etikett', 'Etikett €'], ['verp', 'Verpackung €'], ['ek', 'Einkauf €'], ['gewinn', 'Gewinn €']];
const zrName = zr => zr === 'jahr' ? 'Jahr ' + heute().getFullYear() : new Date(zr + '-01').toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });

function steuerSeite() {
  if (!steuerZeitraum) { const d = heute(); d.setDate(0); steuerZeitraum = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; if (d.getFullYear() !== heute().getFullYear()) steuerZeitraum = 'jahr'; }
  if (live() && !jahrDaten) {
    $inhalt.innerHTML = mehrKopf('Steuer-Export') + (steuerVersucht ? '<div class="karte"><span class="hinweis">Verkäufe konnten nicht geladen werden.</span></div>' : geruest('Lade Verkäufe seit 1. Januar …')); mehrKopfVerbinden();
    if (!steuerVersucht) { steuerVersucht = true; jahrLaden().then(() => { if (tab === 'steuer') zeichnen(); }); }
    return;
  }
  const monate = [];
  for (let m = heute().getMonth(); m >= 0; m--) monate.push(`${heute().getFullYear()}-${String(m + 1).padStart(2, '0')}`);
  const { zeilen, summe } = steuerZeilen(steuerZeitraum);
  const z = (n, b, stark) => `<tr${stark ? ' style="font-weight:700"' : ''}><td>${n}</td><td class="zahl"${b < 0 ? ' style="color:var(--rot)"' : ''}>${b < 0 ? '− ' + euro(-b) : euro(b)}</td></tr>`;
  $inhalt.innerHTML = `${mehrKopf('Steuer-Export')}
    <div class="karte">
      <label style="margin-top:0">Zeitraum</label>
      <select id="st-zr"><option value="jahr"${steuerZeitraum === 'jahr' ? ' selected' : ''}>Ganzes Jahr ${heute().getFullYear()}</option>${monate.map(m => `<option value="${m}"${m === steuerZeitraum ? ' selected' : ''}>${zrName(m)}</option>`).join('')}</select>
      <table style="margin-top:12px">
        ${z(zeilen.length + ' Verkäufe', summe.verkauf)}
        ${z('Versand vom Käufer', summe.versand)}
        ${z('eBay-Gebühren', -summe.gebuehr)}
        ${Object.entries(summe.arten).filter(([, b]) => Math.abs(b) >= 0.005).map(([n, b]) => z(esc(n), -b)).join('')}
        ${z('Versandetiketten', -summe.etikett)}
        ${z('Verpackung', -summe.verp)}
        ${z('Einkauf', -summe.ek)}
        ${z('Gewinn', summe.gewinn, true)}
      </table>
      <div class="zeile" style="margin-top:14px;gap:8px"><button class="btn" id="st-excel">📊 Excel (CSV)</button><button class="btn ghost" id="st-pdf">📄 PDF</button></div>
      <p class="hinweis" style="margin-bottom:0">Für deinen Steuerberater. Teils geschätzte Werte (Etikett, Gebühr) sind wie in der App berechnet.</p>
    </div>`;
  mehrKopfVerbinden();
  document.getElementById('st-zr').onchange = e => { steuerZeitraum = e.target.value; zeichnen(); };
  document.getElementById('st-excel').onclick = () => steuerCsv(zeilen, summe);
  document.getElementById('st-pdf').onclick = () => steuerPdf(zeilen, summe);
}
async function dateiTeilen(name, inhalt, typ) {
  const blob = new Blob([inhalt], { type: typ });
  const datei = new File([blob], name, { type: typ });
  if (navigator.canShare && navigator.canShare({ files: [datei] })) {
    try { await navigator.share({ files: [datei], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function steuerCsv(zeilen, summe) {
  const feld = v => typeof v === 'number' ? zahlDe(v) : `"${String(v ?? '').replace(/"/g, '""')}"`;
  const zeile = z => STEUER_SPALTEN.map(([k]) => k === 'menge' ? z.menge : feld(z[k])).join(';');
  const text = [STEUER_SPALTEN.map(s => s[1]).join(';'), ...zeilen.map(zeile), '',
    `"Summe";;;;;${zahlDe(summe.verkauf)};${zahlDe(summe.versand)};${zahlDe(summe.gebuehr)};${zahlDe(summe.etikett)};${zahlDe(summe.verp)};${zahlDe(summe.ek)};`,
    ...Object.entries(summe.arten).filter(([, b]) => Math.abs(b) >= 0.005).map(([n, b]) => `"${n.replace(/"/g, '""')}";;;;;;;;;;;${zahlDe(-b)}`), `"Gewinn gesamt";;;;;;;;;;;${zahlDe(summe.gewinn)}`].join('\r\n');
  dateiTeilen(`eBay-${steuerZeitraum}.csv`, '﻿' + text, 'text/csv');
}
// PDF direkt in der App erstellen (kein neues Fenster – man bleibt in der App) und teilen/speichern
function skriptLaden(src) {
  return new Promise((ok, fehler) => { const sc = document.createElement('script'); sc.src = src; sc.onload = ok; sc.onerror = () => fehler(new Error('PDF-Baustein konnte nicht geladen werden')); document.head.appendChild(sc); });
}
async function pdfBausteine() {
  if (!window.jspdf) await skriptLaden('jspdf.min.js');
  if (!window.jspdf.jsPDF.API.autoTable) await skriptLaden('jspdf-tabelle.min.js');
  return window.jspdf.jsPDF;
}
// Nur Zeichen, die die PDF-Standardschrift kennt (Umlaute, € usw.); sonst ohne Akzent bzw. weglassen
function pdfText(t) {
  const erlaubt = /[\x20-\x7e\xa0-\xff€‚„…†‡‰‹›‘’“”•–—™]/;
  return String(t ?? '').replace(/−/g, '-').split('').map(c => erlaubt.test(c) ? c : (c.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i').replace(/[^\x20-\x7e]/g, ''))).join('').replace(/\s+/g, ' ').trim();
}
let pdfLaeuft = false;
async function steuerPdf(zeilen, summe) {
  if (pdfLaeuft) return; pdfLaeuft = true;
  const knopf = document.getElementById('st-pdf'), alt = knopf ? knopf.textContent : '';
  if (knopf) { knopf.disabled = true; knopf.textContent = '⏳ PDF wird erstellt …'; }
  try {
    const jsPDF = await pdfBausteine();
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const B = 210, rand = 14, zr = zrName(steuerZeitraum), shop = pdfText(S.einst.marke || '');
    const f = { tinte: [28, 30, 40], grau: [110, 114, 128], linie: [225, 228, 236], akzent: [47, 84, 200], akzentHell: [236, 241, 255], gruen: [22, 140, 84], rot: [200, 60, 50] };
    const eur = n => zahlDe(n) + ' €', minus = n => n ? '- ' + eur(n) : eur(0);
    // Kopf
    doc.setFillColor(...f.akzent); doc.rect(0, 0, B, 34, 'F');
    doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(20);
    doc.text('eBay-Verkäufe ' + pdfText(zr), rand, 16);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
    doc.text([shop, 'Erstellt am ' + new Date().toLocaleDateString('de-DE')].filter(Boolean).join('  ·  '), rand, 25);
    // Kennzahlen-Kästen
    const einnahmen = summe.verkauf + summe.versand, ausgaben = summe.gebuehr + summe.werbung + summe.etikett + summe.verp + summe.ek;
    const kaesten = [['Verkäufe', String(zeilen.length), f.tinte], ['Einnahmen', eur(einnahmen), f.tinte], ['Ausgaben', eur(ausgaben), f.rot], ['Gewinn', eur(summe.gewinn), summe.gewinn < 0 ? f.rot : f.gruen]];
    const kb = (B - 2 * rand - 3 * 4) / 4;
    kaesten.forEach(([t, w, farbe], i) => {
      const x = rand + i * (kb + 4), y = 42;
      doc.setFillColor(...(i === 3 ? f.akzentHell : [247, 248, 251])); doc.setDrawColor(...f.linie); doc.roundedRect(x, y, kb, 22, 2.5, 2.5, 'FD');
      doc.setFontSize(8.5); doc.setTextColor(...f.grau); doc.setFont('helvetica', 'normal'); doc.text(t.toUpperCase(), x + 4, y + 7);
      doc.setFontSize(14); doc.setTextColor(...farbe); doc.setFont('helvetica', 'bold'); doc.text(w, x + 4, y + 16);
    });
    // Übersicht Einnahmen / Ausgaben
    const tabStil = { font: 'helvetica', fontSize: 9.5, textColor: f.tinte, lineColor: f.linie, lineWidth: { top: 0, right: 0, bottom: 0.25, left: 0 }, cellPadding: { top: 2.2, bottom: 2.2, left: 3, right: 3 } };
    doc.autoTable({
      startY: 72, margin: { left: rand, right: rand }, theme: 'plain', styles: tabStil,
      head: [['Übersicht', 'Betrag']], headStyles: { fillColor: f.akzentHell, textColor: f.akzent, fontStyle: 'bold' },
      columnStyles: { 1: { halign: 'right', cellWidth: 45 } },
      body: [
        ['Verkaufserlöse', eur(summe.verkauf)], ['Versand vom Käufer', eur(summe.versand)],
        [{ content: 'Einnahmen gesamt', styles: { fontStyle: 'bold' } }, { content: eur(einnahmen), styles: { fontStyle: 'bold' } }],
        ['eBay-Gebühren beim Verkauf', minus(summe.gebuehr)],
        ...Object.entries(summe.arten).filter(([, b]) => Math.abs(b) >= 0.005).map(([n, b]) => [pdfText(n), b < 0 ? '+ ' + eur(-b) : minus(b)]),
        ['Versandetiketten', minus(summe.etikett)],
        ['Verpackung', minus(summe.verp)], ['Wareneinkauf', minus(summe.ek)],
        [{ content: 'Ausgaben gesamt', styles: { fontStyle: 'bold' } }, { content: minus(ausgaben), styles: { fontStyle: 'bold' } }],
        [{ content: 'Gewinn', styles: { fontStyle: 'bold', fontSize: 11, fillColor: f.akzentHell } }, { content: eur(summe.gewinn), styles: { fontStyle: 'bold', fontSize: 11, fillColor: f.akzentHell, textColor: summe.gewinn < 0 ? f.rot : f.gruen } }],
      ],
      didParseCell: d => { if (d.section === 'head' && d.column.index === 1) d.cell.styles.halign = 'right'; if (d.section === 'body' && d.column.index === 1 && /^- /.test(d.cell.raw || '')) d.cell.styles.textColor = f.rot; },
    });
    // Beim ganzen Jahr: Monate im Vergleich
    if (steuerZeitraum === 'jahr') {
      const monate = [];
      for (let m = 0; m <= heute().getMonth(); m++) {
        const key = `${heute().getFullYear()}-${String(m + 1).padStart(2, '0')}`, r = steuerZeilen(key);
        const mn = pdfText(new Date(key + '-01').toLocaleDateString('de-DE', { month: 'long' }));
        monate.push(r.zeilen.length || r.summe.werbung ? [mn, String(r.zeilen.length), eur(r.summe.verkauf + r.summe.versand),
          minus(r.summe.gebuehr + r.summe.werbung + r.summe.etikett + r.summe.verp + r.summe.ek), eur(r.summe.gewinn)] : [mn, '–', '–', '–', '–']);
      }
      doc.autoTable({
        startY: doc.lastAutoTable.finalY + 8, margin: { left: rand, right: rand }, theme: 'plain',
        head: [['Monat', 'Verkäufe', 'Einnahmen', 'Ausgaben', 'Gewinn']], headStyles: { fillColor: f.akzentHell, textColor: f.akzent, fontStyle: 'bold' },
        columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right', fontStyle: 'bold' } },
        body: monate, alternateRowStyles: { fillColor: [250, 251, 253] },
        styles: { ...tabStil, cellPadding: { top: 1.6, bottom: 1.6, left: 3, right: 3 } },
        didParseCell: d => { if (d.section === 'head' && d.column.index > 0) d.cell.styles.halign = 'right'; if (d.section === 'body' && d.row.raw[1] === '–') d.cell.styles.textColor = f.grau; if (d.section === 'body' && d.column.index === 3 && d.cell.raw !== '–') d.cell.styles.textColor = f.rot; if (d.section === 'body' && d.column.index === 4 && /^-/.test(d.cell.raw)) d.cell.styles.textColor = f.rot; },
      });
    }
    doc.setFontSize(8.5); doc.setTextColor(...f.grau); doc.setFont('helvetica', 'normal');
    let hy = doc.lastAutoTable.finalY + 7;
    if (hy > 282) { doc.addPage('a4', 'portrait'); hy = 20; }
    doc.text(doc.splitTextToSize('Hinweis: Wo eBay keine genaue Gebühr bzw. keine Etikettkosten liefert, sind die Werte wie in der App geschätzt. Einkauf und Verpackung laut deinen Angaben in der App.', B - 2 * rand), rand, hy);
    // Alle Verkäufe (quer, damit alle Spalten Platz haben)
    if (zeilen.length) {
      doc.addPage('a4', 'landscape');
      doc.setFontSize(14); doc.setTextColor(...f.tinte); doc.setFont('helvetica', 'bold'); doc.text('Alle Verkäufe – ' + pdfText(zr), rand, 16);
      const zahl = k => ({ halign: 'right', cellWidth: k });
      doc.autoTable({
        startY: 22, margin: { left: rand, right: rand, top: 16, bottom: 14 }, theme: 'plain',
        styles: { ...tabStil, fontSize: 8, cellPadding: { top: 1.8, bottom: 1.8, left: 2, right: 2 }, overflow: 'linebreak' },
        head: [['Datum', 'Bestellnr.', 'Artikel', 'Käufer', 'Stk.', 'Verkauf', 'Versand', 'Gebühr', 'Etikett', 'Verp.', 'Einkauf', 'Gewinn']],
        headStyles: { fillColor: f.akzent, textColor: 255, fontStyle: 'bold' },
        columnStyles: { 0: { cellWidth: 19 }, 1: { cellWidth: 27 }, 3: { cellWidth: 26 }, 4: { halign: 'right', cellWidth: 10 }, 5: zahl(18), 6: zahl(16), 7: zahl(16), 8: zahl(15), 9: zahl(14), 10: zahl(17), 11: { ...zahl(18), fontStyle: 'bold' } },
        alternateRowStyles: { fillColor: [247, 248, 251] },
        body: zeilen.map(z => [z.datum, pdfText(z.bestellnr), pdfText(z.titel), pdfText(z.kaeufer), String(z.menge), zahlDe(z.verkauf), zahlDe(z.versand), zahlDe(z.gebuehr), zahlDe(z.etikett), zahlDe(z.verp), zahlDe(z.ek), zahlDe(z.gewinn)]),
        foot: [['Summe', '', '', '', String(zeilen.reduce((s, z) => s + z.menge, 0)), zahlDe(summe.verkauf), zahlDe(summe.versand), zahlDe(summe.gebuehr), zahlDe(summe.etikett), zahlDe(summe.verp), zahlDe(summe.ek), zahlDe(summe.gewinn + summe.werbung)]],
        footStyles: { fillColor: f.akzentHell, textColor: f.tinte, fontStyle: 'bold', halign: 'right' }, showFoot: 'lastPage',
        didParseCell: d => { if (d.section === 'head' && d.column.index > 3) d.cell.styles.halign = 'right'; if (d.column.index === 11 && d.section === 'body' && parseFloat(String(d.cell.raw).replace(',', '.')) < 0) d.cell.styles.textColor = f.rot; if (d.section === 'foot' && d.column.index < 4) d.cell.styles.halign = 'left'; },
      });
      if (summe.werbung) { doc.setFontSize(8.5); doc.setTextColor(...f.grau); doc.setFont('helvetica', 'normal'); doc.text(`Weitere eBay-Buchungen (${eur(summe.werbung)}, z. B. Abo, Werbung, Rückerstattungen) sind nicht einzelnen Verkäufen zugeordnet – sie stehen in der Übersicht auf Seite 1.`, rand, doc.lastAutoTable.finalY + 6); }
    }
    // Seitenzahlen
    const n = doc.getNumberOfPages();
    for (let i = 1; i <= n; i++) {
      doc.setPage(i); const w = doc.internal.pageSize.getWidth(), h = doc.internal.pageSize.getHeight();
      doc.setFontSize(8); doc.setTextColor(...f.grau); doc.setFont('helvetica', 'normal');
      doc.text('Enba Store · ' + pdfText(zr), rand, h - 7); doc.text(`Seite ${i} von ${n}`, w - rand, h - 7, { align: 'right' });
    }
    const name = `eBay-${steuerZeitraum === 'jahr' ? heute().getFullYear() : steuerZeitraum}.pdf`;
    await dateiTeilen(name, doc.output('arraybuffer'), 'application/pdf');
  } catch (e) { toast('PDF fehlgeschlagen: ' + e.message); }
  pdfLaeuft = false;
  if (knopf && knopf.isConnected) { knopf.disabled = false; knopf.textContent = alt; }
}

// ---------- Preis-Assistent ----------
// Vergleicht jeden eigenen Artikel (Preis + Versand) mit ähnlichen Sofort-Kaufen-Angeboten in DE,
// zeigt Lage, Gewinn und einen Preisvorschlag. Geändert wird erst nach „Bei eBay speichern“.
let preisErg = null, preisLaedt = false, preisFilter = 'alle', preisStand = null;
async function preiseLaden(neu) {
  if (!preisLaedt) { preisLaedt = true; if (tab === 'preise') zeichnen(); }
  try {
    if (live()) preisErg = (await api('/api/preis-vergleich', { neu, artikel: S.daten.artikel.map(a => ({ id: a.id, titel: a.titel })) })).ergebnis;
    else preisErg = preisDemo();
    preisStand = Date.now();
  } catch (e) { toast('Preisvergleich fehlgeschlagen: ' + e.message); }
  preisLaedt = false; if (tab === 'preise') zeichnen();
}
function preisDemo() {
  const faktor = [0.72, 1.3, 1.0, 0.95, 1.12, 0.6];
  return S.daten.artikel.map((a, i) => {
    if (i === 5) return { id: a.id, anzahl: 1 };
    const v = a.preis < 15 ? 1.95 : 0, med = Math.round((a.preis + v) * faktor[i % faktor.length] * 100) / 100;
    const gl = [0.8, 0.88, 0.93, 0.97, 1].map((f, j) => ({ titel: a.titel + ' – Angebot ' + (j + 1), preis: Math.round(med * f * 100) / 100, versand: 0, gesamt: Math.round(med * f * 100) / 100, link: 'https://www.ebay.de', verkaeufer: 'haendler_' + (j + 1), prozent: 99.1 - j, zustand: 'Neu' }));
    return { id: a.id, anzahl: 18 + i * 3, eigenerVersand: v, min: gl[0].gesamt, unten: Math.round(med * 0.9 * 100) / 100, median: med, oben: Math.round(med * 1.12 * 100) / 100, max: Math.round(med * 1.4 * 100) / 100, guenstigste: gl, begriff: a.titel };
  });
}
const krumm = p => Math.max(0.99, Math.floor(p) - 0.01 + (p - Math.floor(p) >= 0.5 ? 0.5 : 0)); // 19,49 / 19,99
// Gewinn je Stück bei einem Artikelpreis (mit Gebühren, Etikett, Verpackung, Einkauf); null ohne Einkaufspreis
function gewinnBeiPreis(a, preis, versandEin) {
  const k = kosten(), ek = ekVon(a.sku); if (ek == null) return null;
  const verp = k.verp[a.sku] !== undefined ? Number(k.verp[a.sku]) : k.verpackung, brutto = preis + versandEin;
  return brutto - brutto * k.gebuehrProzent / 100 - k.gebuehrFix - ek - k.versandProPaket - verp;
}
function mindestPreis(a, versandEin) {
  const k = kosten(), ek = ekVon(a.sku); if (ek == null) return null;
  const verp = k.verp[a.sku] !== undefined ? Number(k.verp[a.sku]) : k.verpackung;
  return Math.max(0.99, Math.ceil(((k.gebuehrFix + ek + k.versandProPaket + verp) / (1 - k.gebuehrProzent / 100) - versandEin) * 100) / 100);
}
function preisUrteil(e, a) {
  if (e.fehler) return { art: 'ohne', stufe: 0, text: 'Fehler: ' + e.fehler, klasse: '' };
  if (!e.median || e.anzahl < 3) return { art: 'ohne', stufe: 0, text: 'Zu wenig ähnliche Angebote', klasse: '' };
  const v = e.eigenerVersand ?? 0, eigen = a.preis + v, q = eigen / e.median, mind = mindestPreis(a, v);
  const lage = eigen <= e.unten ? 'unter den günstigsten 25 %' : eigen >= e.oben ? 'teurer als 75 % der Angebote' : 'im Mittelfeld';
  let r;
  if (q > 1.15) r = { art: 'teuer', stufe: 3, text: `${Math.round((q - 1) * 100)} % teurer als üblich`, klasse: 'rot-text', vorschlag: krumm(e.median - v) };
  else if (q < 0.85) r = { art: 'billig', stufe: 2, text: `${Math.round((1 - q) * 100)} % günstiger als üblich`, klasse: 'gelb-text', vorschlag: krumm(Math.max(e.unten, e.median * 0.95) - v) };
  else r = { art: 'ok', stufe: 1, text: 'Preis passt', klasse: 'gruen-text' };
  r.lage = lage; r.eigen = eigen; r.v = v; r.abw = Math.abs(q - 1); r.mind = mind;
  if (mind != null && a.preis < mind) { r.verlust = true; if (!r.vorschlag || r.vorschlag < mind) r.vorschlag = Math.ceil(mind * 2) / 2 - 0.01 >= mind ? Math.ceil(mind * 2) / 2 - 0.01 : Math.ceil(mind); }
  if (r.vorschlag != null && mind != null && r.vorschlag < mind) { r.untergrenze = true; r.vorschlag = Math.ceil(mind * 100) / 100; }
  if (r.vorschlag != null && Math.abs(r.vorschlag - a.preis) < 0.05) delete r.vorschlag;
  return r;
}
function preisBalken(e, u) {
  const lo = Math.min(e.min, u.eigen), hi = Math.max(e.max || e.oben, u.eigen), sp = hi - lo || 1, pos = x => ((x - lo) / sp * 100).toFixed(1) + '%';
  return `<div class="pr-balken" role="img" aria-label="Dein Preis ${euro(u.eigen)}, üblich ${euro(e.median)}">
    <span class="pr-band" style="left:${pos(e.unten)};right:calc(100% - ${pos(e.oben)})"></span>
    <span class="pr-med" style="left:${pos(e.median)}"></span>
    <span class="pr-ich ${u.art}" style="left:${pos(u.eigen)}"></span></div>
    <div class="pr-skala"><span>${euro(lo)}</span><span>üblich ${euro(e.median)}</span><span>${euro(hi)}</span></div>`;
}
function preisSeite() {
  if (!preisErg && !preisLaedt) { preisLaedt = true; setTimeout(() => preiseLaden(false)); }
  const zuArt = id_ => S.daten.artikel.find(a => a.id === id_);
  const alleL = (preisErg || []).map(e => ({ e, a: zuArt(e.id) })).filter(x => x.a);
  alleL.forEach(x => x.u = preisUrteil(x.e, x.a));
  alleL.sort((x, y) => y.u.stufe - x.u.stufe || (y.u.abw || 0) - (x.u.abw || 0));
  const zahl = art => alleL.filter(x => x.u.art === art).length, verlust = alleL.filter(x => x.u.verlust).length;
  const liste = alleL.filter(x => preisFilter === 'alle' || x.u.art === preisFilter);
  const kachel = (art, titel, farbe, unter) => `<button class="kachel ${preisFilter === art ? 'aktiv-filter' : ''}" data-prf="${art}" style="--f:${farbe};--t:${farbe}24"><div class="lbl">${titel}</div><div class="wert">${zahl(art)}</div><div class="hinweis">${unter}</div></button>`;
  $inhalt.innerHTML = `${mehrKopf('Preis-Assistent')}
    ${waechterKarte()}
    ${preisLaedt ? '<div class="karte pr-laedt"><span class="dreh">⏳</span> Vergleiche deine Preise mit ähnlichen Angeboten bei eBay …</div>' : ''}
    ${alleL.length ? `<div class="kacheln">${kachel('teuer', 'Zu teuer', '#ff3b30', 'über 15 % drüber')}${kachel('billig', 'Zu günstig', '#ff9500', 'Geld verschenkt?')}${kachel('ok', 'Passt', '#34c759', '±15 % vom Üblichen')}${kachel('ohne', 'Kein Vergleich', '#8e8e93', 'zu wenig Angebote')}</div>
    ${verlust ? `<div class="karte" style="background:rgba(255,59,48,.08)"><b>⚠️ ${verlust} Artikel ${verlust === 1 ? 'macht' : 'machen'} beim jetzigen Preis Verlust</b><p class="hinweis" style="margin:4px 0 0">Gerechnet mit Einkaufspreis, eBay-Gebühren, Etikett und Verpackung aus den Einstellungen.</p></div>` : ''}
    ${preisFilter !== 'alle' ? `<button class="btn ghost klein" data-prf="alle" style="margin-bottom:10px">✕ Filter aufheben – alle ${alleL.length} zeigen</button>` : ''}` : ''}
    ${liste.map(({ e, a, u }) => {
      const g = u.eigen != null ? gewinnBeiPreis(a, a.preis, u.v) : null, gv = u.vorschlag != null ? gewinnBeiPreis(a, u.vorschlag, u.v) : null;
      return `<div class="karte pr-karte">
      ${titelZelle(a.titel, a.bild, `<span class="${u.klasse}">${u.text}</span>${u.lage ? ` · ${u.lage}` : ''}`)}
      ${u.art !== 'ohne' ? `<div class="pr-zahlen">
        <div><small>Dein Preis</small><b>${euro(a.preis)}</b><small>${u.v ? '+ ' + euro(u.v) + ' Versand' : e.eigenerVersand === 0 ? 'Gratis-Versand' : 'Versand ?'}</small></div>
        <div><small>Üblich</small><b>${euro(e.median)}</b><small>inkl. Versand</small></div>
        <div><small>Günstigstes</small><b>${euro(e.min)}</b><small>${e.anzahl} Angebote</small></div></div>
      ${preisBalken(e, u)}` : `<p class="hinweis" style="margin:8px 0 0">${e.fehler ? '' : 'Für diesen Titel gibt es kaum gleiche Angebote – Vergleich nicht möglich.'}</p>`}
      ${g != null ? `<p class="pr-gewinn">Gewinn pro Stück jetzt: <b class="${g < 0 ? 'rot-text' : ''}">${euro(g)}</b>${u.mind != null ? ` · ohne Verlust ab <b>${euro(u.mind)}</b>` : ''}</p>` : u.art !== 'ohne' ? `<p class="pr-gewinn hinweis">Einkaufspreis fehlt – im Bestand eintragen, dann rechnet der Assistent den Gewinn mit.</p>` : ''}
      ${u.vorschlag != null ? `<div class="pr-vorschlag">💡 Vorschlag: <b>${euro(u.vorschlag)}</b>${u.v ? ' + Versand' : ''}${gv != null ? ` · Gewinn dann ${euro(gv)}` : ''}${u.untergrenze ? '<br><small>Weiter runter geht nicht ohne Verlust.</small>' : u.verlust ? '<br><small>Damit machst du keinen Verlust mehr.</small>' : ''}</div>` : ''}
      <div class="zeile" style="gap:8px;margin-top:10px;flex-wrap:wrap">
        ${live() && u.vorschlag != null ? `<button class="btn klein" data-prsetz="${esc(a.id)}" data-preis="${u.vorschlag}">Auf ${euro(u.vorschlag)} ändern</button>` : ''}
        ${live() ? `<button class="btn ghost klein" data-prsetz="${esc(a.id)}">Preis ändern</button>` : ''}
        ${e.guenstigste?.length ? `<button class="btn ghost klein" data-prkonk="${esc(a.id)}">Konkurrenz ansehen</button>` : ''}
      </div>
      ${e.guenstigste?.length ? `<div class="pr-konk hidden" id="prk-${esc(a.id)}"><h4 class="vari-h">Die günstigsten ähnlichen Angebote</h4>${e.guenstigste.map(t => `<a class="pr-konk-zeile" href="${esc(t.link)}" target="_blank" rel="noopener">
        <span><span class="pr-konk-titel">${esc(t.titel)}</span><small class="hinweis">${esc(t.verkaeufer)}${t.prozent ? ` · ${String(t.prozent).replace('.', ',')} % positiv` : ''}${t.zustand ? ' · ' + esc(t.zustand) : ''}</small></span>
        <span class="zahl"><b>${euro(t.gesamt)}</b><small class="hinweis">${t.versand ? 'inkl. ' + euro(t.versand) + ' Versand' : 'Gratis-Versand'}</small></span></a>`).join('')}
        <p class="hinweis" style="margin:6px 0 0">Gesucht nach: „${esc(e.begriff || '')}“. Tippen öffnet das Angebot bei eBay.</p></div>` : ''}
    </div>`; }).join('')}
    ${!live() && alleL.length ? '<p class="hinweis">Demo: Preise ändern geht nur im Live-Modus.</p>' : ''}
    <p class="hinweis">Verglichen wird <b>Preis + Versand</b> mit ähnlichen Sofort-Kaufen-Angeboten aus Deutschland. Ausreißer (Zubehör, Sets) werden herausgerechnet. Kann trotzdem ungenau sein, wenn andere Produkte mitgezählt werden – dann „Konkurrenz ansehen“ prüfen.${preisStand ? ` Stand: ${new Date(preisStand).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr.` : ''}</p>
    ${preisLaedt ? '' : '<button class="btn ghost" id="pr-neu">↻ Neu vergleichen</button>'}`;
  mehrKopfVerbinden();
  $inhalt.querySelectorAll('[data-prf]').forEach(b => b.onclick = () => { preisFilter = preisFilter === b.dataset.prf ? 'alle' : b.dataset.prf; preisSeite(); });
  $inhalt.querySelectorAll('[data-prkonk]').forEach(b => b.onclick = () => { const el = document.getElementById('prk-' + b.dataset.prkonk); el.classList.toggle('hidden'); b.textContent = el.classList.contains('hidden') ? 'Konkurrenz ansehen' : 'Konkurrenz ausblenden'; });
  $inhalt.querySelectorAll('[data-prsetz]').forEach(b => b.onclick = () => preisAendern(b.dataset.prsetz, b.dataset.preis ? Number(b.dataset.preis) : undefined, () => { if (tab === 'preise') preisSeite(); }));
  waechterVerbinden();
  const nb = document.getElementById('pr-neu'); if (nb) nb.onclick = () => preiseLaden(true);
}

// ---------- Gut verkauft (Marktchancen) ----------
// Sucht bei eBay, was sich zu einem Begriff in den letzten 30 Tagen gut verkauft hat – als Ideen für neue Artikel.
let marktErg = null, marktLaedt = false, marktBegriff = '', marktEk = '';
const MARKT_IDEEN = ['Powerbank', 'Handyhülle', 'Ladekabel USB-C', 'Bluetooth Kopfhörer', 'LED Streifen', 'Smartwatch Armband', 'Displayschutz', 'Kfz Handyhalterung'];
function marktGemerkt() { return S.marktGemerkt || (S.marktGemerkt = []); }
function marktVorschlaege() {
  const stop = new Set(['für', 'mit', 'und', 'der', 'die', 'das', 'neu', 'set', 'stück', 'pack', 'mah', 'watt', 'cm', 'mm', 'ml', 'pro']);
  const aus = S.daten.artikel.map(a => a.titel.replace(/[()[\],]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !/^\d/.test(w) && !stop.has(w.toLowerCase())).slice(0, 2).join(' ')).filter(Boolean);
  return [...new Set([...aus, ...MARKT_IDEEN])].filter(x => !marktGemerkt().includes(x)).slice(0, 10);
}
function marktDemo(q) {
  const basis = 8 + (q.length % 7) * 3, n = ['Premium', 'Pro', '2er Set', 'Schwarz', 'Weiß', 'XL', 'Mini', 'Neu 2026', 'Original', 'Schnell'];
  const liste = n.map((z, i) => { const v30 = Math.max(1, Math.round((60 - i * 6) * (1 + (q.length % 3) / 3))); return { id: 'd' + i, titel: `${q} ${z}`, preis: Math.round((basis + i * 1.7) * 100) / 100 - 0.01, versand: i % 3 ? 0 : 1.95, verkauft: v30 * (2 + i), verkauft30: v30, tage: 40 + i * 20, link: 'https://www.ebay.de', bild: '', verkaeufer: 'shop_' + (i + 1), prozent: 99.4 - i / 3, zustand: 'Neu' }; });
  liste.forEach(t => t.gesamt = Math.round((t.preis + t.versand) * 100) / 100);
  return { begriff: q, quelle: 'schaetzung', angebote: 400 + q.length * 90, summe30: liste.reduce((s_, t) => s_ + t.verkauft30, 0), preis: liste[3].gesamt, verkaeufer: 10, liste, zeit: new Date().toISOString() };
}
async function marktLaden(q, neu) {
  q = String(q || '').trim(); if (q.length < 2) return toast('Bitte einen Begriff eingeben, z. B. „Powerbank“');
  marktBegriff = q; marktLaedt = true; marktErg = null; if (tab === 'markt') marktSeite();
  try { marktErg = live() ? await api('/api/markt', { q, neu: !!neu, eigene: S.daten.artikel.map(a => a.id) }) : marktDemo(q); }
  catch (e) { marktErg = { fehler: e.message }; }
  marktLaedt = false; if (tab === 'markt') marktSeite();
}
function marktStufe(wert, mittel, hoch) { return wert >= hoch ? ['hoch', 'gruen-text'] : wert >= mittel ? ['mittel', 'gelb-text'] : ['niedrig', 'rot-text']; }
function marktSeite() {
  const e = marktErg, gem = marktGemerkt();
  const chip = (t, art) => `<button class="markt-chip ${art}" data-mq="${esc(t)}">${art === 'gemerkt' ? '★ ' : ''}${esc(t)}</button>`;
  let ergebnis = '';
  if (marktLaedt) ergebnis = `<div class="karte pr-laedt"><span class="dreh">⏳</span> Suche bei eBay, was sich bei „${esc(marktBegriff)}“ verkauft …</div>`;
  else if (e?.fehler) ergebnis = `<div class="karte"><p class="rot-text">${esc(e.fehler)}</p></div>`;
  else if (e) {
    const nach = marktStufe(e.summe30, 40, 200), konk = marktStufe(e.angebote || 0, 300, 2000);
    konk[1] = { hoch: 'rot-text', mittel: 'gelb-text', niedrig: 'gruen-text' }[konk[0]]; // viel Konkurrenz = schlecht
    const chance = nach[0] === 'hoch' && konk[0] !== 'hoch' ? ['👍 Gute Chance', 'Viel Nachfrage und nicht zu viele Angebote.'] : nach[0] === 'niedrig' ? ['👎 Eher schwach', 'Wenig verkauft – lieber etwas anderes prüfen.'] : konk[0] === 'hoch' ? ['⚖️ Viel Konkurrenz', 'Gute Nachfrage, aber sehr viele Anbieter – nur mit gutem Preis oder Besonderheit.'] : ['🤔 Mittel', 'Kann sich lohnen – Preis und Einkauf genau rechnen.'];
    const ek = parseFloat(String(marktEk).replace(',', '.')), k = kosten();
    const gewinn = e.preis && ek >= 0 ? e.preis - e.preis * k.gebuehrProzent / 100 - k.gebuehrFix - ek - k.versandProPaket - k.verpackung : null;
    const gemerktSchon = gem.includes(e.begriff);
    ergebnis = `
    <div class="zeile" style="justify-content:space-between;align-items:center;margin:4px 0 10px"><h3 style="margin:0">„${esc(e.begriff)}“</h3>
      <button class="btn ghost klein" id="mk-merken">${gemerktSchon ? '★ Gemerkt' : '☆ Merken'}</button></div>
    <div class="kacheln">
      <div class="kachel"><div class="lbl">Verkauft (30 Tage)</div><div class="wert">≈ ${Math.round(e.summe30).toLocaleString('de-DE')}</div><div class="hinweis">Nachfrage <b class="${nach[1]}">${nach[0]}</b></div></div>
      <div class="kachel"><div class="lbl">Angebote bei eBay</div><div class="wert">${(e.angebote ?? 0).toLocaleString('de-DE')}</div><div class="hinweis">Konkurrenz <b class="${konk[1]}">${konk[0]}</b></div></div>
      <div class="kachel"><div class="lbl">Üblicher Preis</div><div class="wert">${e.preis ? euro(e.preis) : '–'}</div><div class="hinweis">inkl. Versand</div></div>
      <div class="kachel"><div class="lbl">Verkäufer mit Umsatz</div><div class="wert">${e.verkaeufer}</div><div class="hinweis">in den Top ${e.liste.length}</div></div>
    </div>
    <div class="karte"><b>${chance[0]}</b><p class="hinweis" style="margin:4px 0 10px">${chance[1]}</p>
      <label for="mk-ek">Dein Einkaufspreis pro Stück (zum Durchrechnen)</label>
      <div class="mit-einheit"><input id="mk-ek" type="number" min="0" step="0.01" inputmode="decimal" placeholder="z. B. 4,50" value="${esc(marktEk)}"><span>€</span></div>
      ${gewinn != null ? `<p style="margin:8px 0 0">Gewinn pro Stück beim üblichen Preis: <b class="${gewinn < 0 ? 'rot-text' : 'gruen-text'}">${euro(gewinn)}</b>${e.summe30 && gewinn > 0 ? `<br><small class="hinweis">Mit nur 10 % der Verkäufe wären das ≈ ${euro(gewinn * e.summe30 * 0.1)} im Monat.</small>` : ''}</p>` : ''}
      ${live() ? '<button class="btn" id="mk-anbieten" style="margin-top:12px">➕ So etwas selbst anbieten</button>' : ''}
    </div>
    <h4 class="vari-h">Am meisten verkauft</h4>
    ${e.liste.map((t, i) => `<a class="markt-zeile" href="${esc(t.link)}" target="_blank" rel="noopener">
      <span class="markt-platz">${i + 1}</span>
      ${t.bild ? `<img src="${esc(t.bild)}" alt="" loading="lazy">` : '<span class="markt-bild">📦</span>'}
      <span class="markt-text"><span class="markt-titel">${esc(t.titel)}</span>
        <small class="hinweis">${esc(t.verkaeufer)}${t.eigenes ? ' · <b>dein Angebot</b>' : ''}${t.verkauft && e.quelle !== 'echt' ? ` · ${t.verkauft.toLocaleString('de-DE')} insgesamt` : ''}</small></span>
      <span class="markt-zahl"><b>${euro(t.gesamt)}</b><small class="gruen-text">≈ ${String(Math.round(t.verkauft30)).replace('.', ',')} / Monat</small></span></a>`).join('') || '<div class="karte"><div class="leer">Keine Verkäufe gefunden – anderen Begriff probieren.</div></div>'}
    <p class="hinweis">${e.quelle === 'echt' ? 'Echte Verkäufe der letzten 30 Tage in Deutschland (eBay Marketplace Insights).' : '≈ geschätzt: verkaufte Stück eines Angebots ÷ Tage online × 30. Gezählt werden die 60 passendsten Sofort-Kaufen-Angebote aus Deutschland – echte Zahlen kann eBay nur mit einer extra Freigabe liefern.'} Stand: ${new Date(e.zeit).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} Uhr.</p>
    <button class="btn ghost klein" id="mk-neu">↻ Neu laden</button>`;
  }
  $inhalt.innerHTML = `${mehrKopf('Gut verkauft')}
    <p class="hinweis" style="margin-top:-4px">Finde heraus, was sich bei eBay gerade verkauft – als Ideen für neue Artikel.</p>
    <form class="markt-suche" id="mk-form"><input id="mk-q" type="search" placeholder="z. B. Powerbank" value="${esc(marktBegriff)}" enterkeyhint="search"><button class="btn">Prüfen</button></form>
    ${gem.length ? `<div class="markt-chips">${gem.map(t => chip(t, 'gemerkt')).join('')}</div>` : ''}
    ${!e && !marktLaedt ? `<p class="hinweis" style="margin:12px 0 6px">Ideen zum Antippen:</p><div class="markt-chips">${marktVorschlaege().map(t => chip(t, '')).join('')}</div>` : ''}
    ${ergebnis}`;
  mehrKopfVerbinden();
  document.getElementById('mk-form').onsubmit = ev => { ev.preventDefault(); document.getElementById('mk-q').blur(); marktLaden(document.getElementById('mk-q').value); };
  $inhalt.querySelectorAll('[data-mq]').forEach(b => b.onclick = () => marktLaden(b.dataset.mq));
  const neu = document.getElementById('mk-neu'); if (neu) neu.onclick = () => marktLaden(marktBegriff, true);
  const ekf = document.getElementById('mk-ek'); if (ekf) ekf.onchange = () => { marktEk = ekf.value; marktSeite(); };
  const mm = document.getElementById('mk-merken'); if (mm) mm.onclick = () => {
    const l = marktGemerkt(), i = l.indexOf(e.begriff); if (i >= 0) l.splice(i, 1); else l.unshift(e.begriff); S.marktGemerkt = l.slice(0, 12); speichern(); marktSeite();
    toast(i >= 0 ? 'Nicht mehr gemerkt' : '★ Gemerkt – steht jetzt oben zum schnellen Prüfen'); };
  const ma = document.getElementById('mk-anbieten'); if (ma) ma.onclick = () => marktAnbieten(e);
}
function marktAnbieten(e) {
  const offen = S.angebot && (S.angebot.titel || angebotBilder.length);
  dialog(`<h3>➕ Neues Angebot vorbereiten</h3>
    <p>Ein neues Angebot wird mit dem Begriff „${esc(e.begriff)}“ und dem üblichen Preis von <b>${euro(e.preis || 0)}</b> vorbereitet. Fotos, Titel und Beschreibung machst du dann selbst (oder mit der KI). Bei eBay wird erst etwas eingestellt, wenn du es bestätigst.</p>
    ${offen ? '<p class="hinweis" style="color:var(--rot)">Achtung: Dein angefangenes Angebot wird dabei ersetzt.</p>' : ''}
    <div class="zeile rechts" style="margin-top:14px"><button class="btn ghost" value="nein" formnovalidate>Abbrechen</button><button class="btn" value="ja">Vorbereiten</button></div>`, () => {
    const A = leeresAngebot();
    Object.assign(A, { angaben: e.begriff, preis: e.preis ? String(krumm(e.preis).toFixed(2)) : '' });
    S.angebot = A; angebotBilder = []; autoStand = null; speichern(); bilderMerken();
    offenesDetail = null; tab = 'anbieten'; zeichnen(); window.scrollTo(0, 0);
    toast('Angebot vorbereitet – jetzt Fotos hinzufügen');
  });
}

// ---------- Ladenhüter (Schwache Artikel) ----------
// Tipp je Artikel aus Aufrufen, Beobachtern und Online-Dauer – mit passenden Knöpfen
function ladenhueterTipp(a) {
  const t = [];
  if (a.beobachter) t.push(`★ ${a.beobachter} ${a.beobachter === 1 ? 'Person beobachtet' : 'Personen beobachten'} den Artikel → schick ein Angebot mit Rabatt`);
  if (typeof a.aufrufe === 'number' && a.aufrufe < 10) t.push('Kaum gefunden → besserer Titel mit Suchbegriffen, gutes erstes Foto');
  else if (typeof a.aufrufe === 'number' && a.aufrufe >= 30) t.push('Wird oft angeschaut, aber nicht gekauft → Preis wahrscheinlich zu hoch (Preis-Assistent vergleichen)');
  if (!t.length) t.push('Titel und Preis prüfen – kleine Preissenkung bringt oft den ersten Verkauf');
  return t;
}
function schwachSeite() {
  const grenze = Date.now() - 30 * 864e5;
  const verkauftSku = new Set(S.daten.verkaeufe.filter(v => new Date(v.datum) >= grenze).map(v => v.sku));
  const tageOnline = a => a.seit ? Math.floor((Date.now() - new Date(a.seit)) / 864e5) : null;
  const l = S.daten.artikel.filter(a => !verkauftSku.has(a.sku) && a.bestand > 0 && (tageOnline(a) === null || tageOnline(a) > 30))
    .sort((a, b) => (a.aufrufe ?? 1e9) - (b.aufrufe ?? 1e9));
  const gebunden = l.reduce((s, a) => s + (ekVon(a.sku) || 0) * a.bestand, 0);
  $inhalt.innerHTML = `${mehrKopf('Ladenhüter')}
    <p class="hinweis">Seit 30 Tagen nicht verkauft${l.length ? ` – ${l.length} Artikel${gebunden ? `, darin stecken ca. <b>${euro(gebunden)}</b> Einkaufswert` : ''}` : ''}. Mit den Knöpfen kommt Bewegung rein.</p>
    ${l.length ? l.map(a => {
      const t = tageOnline(a);
      const info = [typeof a.aufrufe === 'number' ? `👁 ${a.aufrufe}` : '', a.beobachter ? `★ ${a.beobachter}` : '', t !== null ? `${t} Tage online` : '', `${a.bestand} Stk.`, euro(a.preis)].filter(Boolean).join(' · ');
      return `<div class="karte ladenhueter">${titelZelle(a.titel, a.bild, info)}
        <ul class="lh-tipps">${ladenhueterTipp(a).map(x => `<li>${esc(x)}</li>`).join('')}</ul>
        <div class="zeile" style="gap:6px">
          <button class="btn klein ki-knopf" data-ktitel="${esc(a.id)}">✨ Neuer Titel${kiPreis('titel')}</button>
          ${live() ? `<button class="btn klein ghost" data-lhpreis="${esc(a.id)}">💶 Preis ändern</button>` : ''}
          ${a.beobachter || a.interessenten ? `<button class="btn klein ghost" data-lhangebot="${esc(a.id)}">💌 Angebot an Beobachter</button>` : ''}
          <button class="btn klein ghost" data-lhvorlage="${esc(a.id)}">📋 Als Vorlage</button>
        </div></div>`;
    }).join('') : '<div class="karte"><div class="leer">Alle Artikel haben sich in den letzten 30 Tagen verkauft ✓</div></div>'}`;
  mehrKopfVerbinden();
  $inhalt.querySelectorAll('[data-ktitel]').forEach(b => b.onclick = () => titelVorschlag(b.dataset.ktitel, b));
  $inhalt.querySelectorAll('[data-lhpreis]').forEach(b => b.onclick = () => preisAendern(b.dataset.lhpreis));
  $inhalt.querySelectorAll('[data-lhangebot]').forEach(b => b.onclick = () => interessentenAngebot(b.dataset.lhangebot));
  $inhalt.querySelectorAll('[data-lhvorlage]').forEach(b => b.onclick = () => alsVorlage(b.dataset.lhvorlage));
}
// KI schlägt einen besseren Titel vor (Ladenhüter und „Titel ändern“ im Bestand)
async function titelKi(a) {
  return live() ? api('/api/titel', { titel: a.titel, preis: a.preis, aufrufe: a.aufrufe, beobachter: a.beobachter, tage: a.seit ? Math.floor((Date.now() - new Date(a.seit)) / 864e5) : null })
    : { titel: (a.titel + ' neu OVP').slice(0, 80), tipp: 'Demo: Im Live-Modus schlägt die KI hier einen besseren Titel vor.' };
}
async function titelVorschlag(aid, knopf) {
  const a = S.daten.artikel.find(x => x.id === aid); if (!a) return;
  knopf.disabled = true; knopf.textContent = '✨ …';
  let e;
  try {
    e = await titelKi(a);
  } catch (err) { toast('KI-Vorschlag fehlgeschlagen: ' + err.message); knopf.disabled = false; knopf.innerHTML = '✨ Neuer Titel' + kiPreis('titel'); return; }
  knopf.disabled = false; knopf.innerHTML = '✨ Neuer Titel' + kiPreis('titel');
  dialog(`<h3>Neuer Titel</h3><p class="hinweis" style="margin-top:0">Bisher: ${esc(a.titel)}</p>
    <textarea name="titel" maxlength="80" style="min-height:70px">${esc(e.titel)}</textarea>
    <p class="hinweis">${esc(e.tipp)}</p>
    <div class="zeile rechts" style="margin-top:14px;gap:8px"><button class="btn ghost" value="nein" formnovalidate>Schließen</button><button class="btn ghost" type="button" id="kt-kopie">Kopieren</button>${live() ? '<button class="btn" value="ja">Bei eBay ändern …</button>' : ''}</div>`,
  f => {
    const neu = String(f.titel || '').trim().slice(0, 80);
    if (neu.length < 5) return toast('Titel zu kurz');
    bestaetigen('Titel bei eBay ändern auf:', neu, async () => {
      try { await api('/api/titel-aendern', { itemId: a.id, titel: neu }); a.titel = neu; speichern(); toast('Titel bei eBay geändert ✓'); zeichnen(); }
      catch (err) { toast('Ändern fehlgeschlagen: ' + err.message); }
    });
  });
  document.getElementById('kt-kopie').onclick = () => {
    navigator.clipboard?.writeText(document.querySelector('#dialog textarea[name=titel]').value).then(() => toast('Kopiert'), () => toast('Kopieren nicht möglich'));
  };
}

// ---------- Nachbestell-Liste ----------
// Verkaufstempo der letzten 30 Tage → wie viele Tage reicht der Bestand noch?
function verkauft30(a) { const g = Date.now() - 30 * 864e5; return S.daten.verkaeufe.filter(v => v.sku === a.sku && new Date(v.datum) >= g).reduce((s, v) => s + v.menge, 0); }
function reichweite(a) { const n = verkauft30(a); return a.bestand <= 0 ? 0 : n ? Math.floor(a.bestand / (n / 30)) : null; }
function nachbestellMenge(a) { return Math.max(a.mindest * 2 - a.bestand, verkauft30(a) - a.bestand, 1); }
// Unter Mindestbestand ODER reicht beim aktuellen Tempo keine 14 Tage mehr
function nachbestellListe() {
  const ids = new Set(niedrig().map(a => a.id));
  return S.daten.artikel.filter(a => ids.has(a.id) || (reichweite(a) !== null && reichweite(a) < 14));
}
// Abgehakt = schon bestellt. Haken verschwindet von selbst, sobald der Bestand steigt (Ware ist da) oder nach 30 Tagen.
function nbHaken() {
  const h = S.nbHaken || (S.nbHaken = {});
  for (const [sku, x] of Object.entries(h)) { const a = S.daten.artikel.find(y => y.sku === sku); if (!a || a.bestand > x.bestand || Date.now() - x.zeit > 30 * 864e5) delete h[sku]; }
  return h;
}
function nachbestellSeite() {
  const k = kosten(), haken = nbHaken();
  const alle = nachbestellListe().sort((a, b) => (reichweite(a) ?? 999) - (reichweite(b) ?? 999));
  const l = alle.filter(a => !haken[a.sku]), erledigt = alle.filter(a => haken[a.sku]);
  const gruppen = {};
  l.forEach(a => { const n = (k.lief[a.sku] || '').trim() || 'Ohne Lieferant'; (gruppen[n] = gruppen[n] || []).push(a); });
  const namen = [...new Set(Object.values(k.lief).map(s => String(s).trim()).filter(Boolean))];
  const info = a => { const r = reichweite(a); return `Bestand ${a.bestand} · Mindest ${a.mindest} · ${a.bestand <= 0 ? '<span class="rot-text">ausverkauft</span>' : r === null ? 'kein Verkauf in 30 T.' : `<span class="${r < 7 ? 'rot-text' : 'gelb-text'}">reicht ~${r} Tag${r === 1 ? '' : 'e'}</span>`}`; };
  $inhalt.innerHTML = `${mehrKopf('Nachbestell-Liste')}
    ${l.length ? Object.entries(gruppen).sort(([a], [b]) => a === 'Ohne Lieferant' ? 1 : b === 'Ohne Lieferant' ? -1 : a.localeCompare(b)).map(([name, arts]) => `
      <div class="karte"><h3>🚚 ${esc(name)}</h3><table>${arts.map(a => `<tr><td>${titelZelle(a.titel, a.bild, info(a))}
        <input class="lief-feld" data-lief="${esc(a.sku)}" list="lief-namen" placeholder="Lieferant eintragen" value="${esc(k.lief[a.sku] || '')}" style="margin-top:6px"></td>
        <td class="zahl"><b>${nachbestellMenge(a)} Stk.</b><label class="nb-haken"><input type="checkbox" data-haken="${esc(a.sku)}"> bestellt</label></td></tr>`).join('')}</table></div>`).join('')
      : '<div class="karte"><div class="leer">Nichts nachzubestellen ✓</div></div>'}
    ${erledigt.length ? `<div class="karte"><h3>✅ Schon bestellt (${erledigt.length})</h3><table>${erledigt.map(a => `<tr class="nb-erledigt"><td>${titelZelle(a.titel, a.bild, info(a) + ' · bestellt am ' + new Date(haken[a.sku].zeit).toLocaleDateString('de-DE'))}</td>
      <td class="zahl"><label class="nb-haken"><input type="checkbox" checked data-haken="${esc(a.sku)}"> bestellt</label></td></tr>`).join('')}</table>
      <p class="hinweis" style="margin-bottom:0">Verschwindet von selbst, sobald du den Bestand erhöhst.</p></div>` : ''}
    <datalist id="lief-namen">${namen.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    ${l.length ? '<button class="btn" id="nb-teilen">📤 Liste teilen / kopieren</button>' : ''}
    <p class="hinweis">Auf der Liste: unter Mindestbestand oder reicht beim Verkaufstempo der letzten 30 Tage keine 14 Tage mehr. Menge = Vorschlag für ca. 30 Tage. Lieferant gilt für alle Geräte.</p>`;
  mehrKopfVerbinden();
  $inhalt.querySelectorAll('[data-lief]').forEach(i => i.onchange = () => { kosten().lief[i.dataset.lief] = i.value.trim(); kostenGeaendert('lief:' + i.dataset.lief); zeichnen(); });
  $inhalt.querySelectorAll('[data-haken]').forEach(i => i.onchange = () => {
    const sku = i.dataset.haken, a = S.daten.artikel.find(x => x.sku === sku);
    if (i.checked && a) haken[sku] = { bestand: a.bestand, zeit: Date.now() }; else delete haken[sku];
    speichern(); zeichnen();
  });
  const t = document.getElementById('nb-teilen');
  if (t) t.onclick = async () => {
    const text = 'Nachbestellen (' + new Date().toLocaleDateString('de-DE') + ')\n' + Object.entries(gruppen).map(([name, arts]) =>
      `\n${name}:\n` + arts.map(a => `- ${nachbestellMenge(a)}× ${a.titel}${a.sku && a.sku !== a.id ? ' (' + a.sku + ')' : ''}`).join('\n')).join('\n');
    if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    navigator.clipboard?.writeText(text).then(() => toast('Liste kopiert'), () => toast('Kopieren nicht möglich'));
  };
}
