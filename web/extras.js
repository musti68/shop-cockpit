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
    else if (!paketGezaehlt.has(b)) etik = k.versandProPaket;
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
    $inhalt.innerHTML = mehrKopf('Steuer-Export') + `<div class="karte"><span class="hinweis">${steuerVersucht ? 'Verkäufe konnten nicht geladen werden.' : 'Lade Verkäufe seit 1. Januar …'}</span></div>`; mehrKopfVerbinden();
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
      doc.text('Shop-Cockpit · ' + pdfText(zr), rand, h - 7); doc.text(`Seite ${i} von ${n}`, w - rand, h - 7, { align: 'right' });
    }
    const name = `eBay-${steuerZeitraum === 'jahr' ? heute().getFullYear() : steuerZeitraum}.pdf`;
    await dateiTeilen(name, doc.output('arraybuffer'), 'application/pdf');
  } catch (e) { toast('PDF fehlgeschlagen: ' + e.message); }
  pdfLaeuft = false;
  if (knopf && knopf.isConnected) { knopf.disabled = false; knopf.textContent = alt; }
}

// ---------- Preis-Assistent ----------
let preisErg = null, preisLaedt = false;
async function preiseLaden(neu) {
  if (!preisLaedt) { preisLaedt = true; zeichnen(); }
  try {
    if (live()) preisErg = (await api('/api/preis-vergleich', { neu, artikel: S.daten.artikel.map(a => ({ id: a.id, titel: a.titel })) })).ergebnis;
    else preisErg = S.daten.artikel.map(a => ({ id: a.id, anzahl: 12, median: Math.round(a.preis * (0.8 + Math.random() * 0.4) * 100) / 100, min: a.preis * 0.7 }));
  } catch (e) { toast('Preisvergleich fehlgeschlagen: ' + e.message); }
  preisLaedt = false; if (tab === 'preise') zeichnen();
}
function preisSeite() {
  if (!preisErg && !preisLaedt) { preisLaedt = true; setTimeout(() => preiseLaden(false)); }
  const zuArt = id_ => S.daten.artikel.find(a => a.id === id_);
  const liste = (preisErg || []).map(e => ({ e, a: zuArt(e.id) })).filter(x => x.a);
  const urteil = ({ e, a }) => {
    if (e.fehler || e.anzahl < 3 || !e.median) return { stufe: 0, text: 'zu wenig Vergleich', klasse: '' };
    const q = a.preis / e.median;
    if (q > 1.15) return { stufe: 3, text: `${Math.round((q - 1) * 100)} % teurer als üblich`, klasse: 'rot-text' };
    if (q < 0.85) return { stufe: 2, text: `${Math.round((1 - q) * 100)} % günstiger – evtl. erhöhen`, klasse: 'gelb-text' };
    return { stufe: 1, text: 'Preis passt', klasse: 'gruen-text' };
  };
  liste.forEach(x => x.u = urteil(x));
  liste.sort((a, b) => b.u.stufe - a.u.stufe);
  $inhalt.innerHTML = `${mehrKopf('Preis-Assistent')}
    ${preisLaedt ? '<div class="karte"><span class="hinweis">Vergleiche deine Preise mit anderen Angeboten bei eBay …</span></div>' : ''}
    ${liste.length ? `<div class="karte"><table>${liste.map(({ e, a, u }) => `<tr><td>${titelZelle(a.titel, a.bild, `<span class="${u.klasse}">${u.text}</span>`)}</td>
      <td class="zahl"><b>${euro(a.preis)}</b><div class="hinweis">${e.median ? 'üblich ' + euro(e.median) : '–'}${e.anzahl ? ` · ${e.anzahl} Angeb.` : ''}</div></td></tr>`).join('')}</table></div>` : ''}
    <p class="hinweis">Vergleich mit ähnlichen Sofort-Kaufen-Angeboten in Deutschland (ohne Versand). Kann ungenau sein, wenn andere Produkte mitgezählt werden.</p>
    ${preisLaedt ? '' : '<button class="btn ghost" id="pr-neu">Neu vergleichen</button>'}`;
  mehrKopfVerbinden();
  const nb = document.getElementById('pr-neu'); if (nb) nb.onclick = () => preiseLaden(true);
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
          <button class="btn klein ki-knopf" data-ktitel="${esc(a.id)}">✨ Neuer Titel</button>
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
async function titelVorschlag(aid, knopf) {
  const a = S.daten.artikel.find(x => x.id === aid); if (!a) return;
  knopf.disabled = true; knopf.textContent = '✨ …';
  let e;
  try {
    e = live() ? await api('/api/titel', { titel: a.titel, preis: a.preis, aufrufe: a.aufrufe, beobachter: a.beobachter, tage: a.seit ? Math.floor((Date.now() - new Date(a.seit)) / 864e5) : null })
      : { titel: a.titel + ' neu OVP schnell lieferbar', tipp: 'Demo: Im Live-Modus schlägt die KI hier einen besseren Titel vor.' };
  } catch (err) { toast('KI-Vorschlag fehlgeschlagen: ' + err.message); knopf.disabled = false; knopf.textContent = '✨ Titel'; return; }
  knopf.disabled = false; knopf.textContent = '✨ Titel';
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
