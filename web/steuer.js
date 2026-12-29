// Shop-Cockpit – „Steuer zurückholen“: was am Jahresende vom Finanzamt zurückkommt bzw. die Steuer senkt.
// Mit Umsatzsteuer: gezahlte Umsatzsteuer aus Rechnungen (Vorsteuer) gegen die Umsatzsteuer aus den Verkäufen.
// Kleinunternehmer: keine Umsatzsteuer zurück, aber alle Kosten senken den Gewinn für die Einkommensteuer.
// Nur ein Überblick – es wird nichts an das Finanzamt geschickt.
'use strict';

// [Name, Symbol, üblicher Steuersatz (null = steht auf dem Beleg), Hinweis]
const BELEG_ARTEN = {
  zoll: ['Einfuhrumsatzsteuer (Zoll)', '🛃', 'voll', 'Steht auf dem Zoll- oder Paketdienst-Beleg. Nur die Einfuhrumsatzsteuer eintragen, nicht den Zoll.'],
  porto: ['Versandetiketten', '🏷️', 19, 'Schau auf die Rechnung: Briefe und viele DHL-Etiketten sind ohne Umsatzsteuer.'],
  verpackung: ['Verpackung', '📦', 19, 'Kartons, Taschen, Klebeband, Etikettenrollen'],
  geraete: ['Geräte', '🖨️', 19, 'Drucker, Handy, Waage, Regale'],
  buero: ['Büro und Programme', '🖇️', 19, 'Papier, Tinte, App-Abos'],
  telefon: ['Handy und Internet', '📱', 19, 'Nur der Teil, den du für den Shop nutzt'],
  berater: ['Steuerberater', '🧾', 19, ''],
  sonst: ['Sonstiges', '➕', 19, ''],
};
let stJahr = null;
const belegSpeicher = () => { const f = live() ? 'belege' : 'belegeDemo'; return S[f] || (S[f] = live() ? {} : belegDemo()); };
const belegListe = j => Object.values(belegSpeicher()).filter(b => !b.weg && b.datum && b.datum.startsWith(String(j)));
// Eigene Angaben (Kleinunternehmer ja/nein, schon überwiesene Beträge) liegen als Eintrag „angaben“ bei den Belegen und wandern so auf alle Geräte
const steuerAngaben = () => belegSpeicher().angaben || {};
function belegSpeichern(e) { e.t = Date.now(); belegSpeicher()[e.id] = e; speichern(); if (live()) nachreichen('/api/belege', { eintraege: [e] }); } // klappt es nicht, wird es automatisch nachgeholt
let blGeladen = 0, blLaedt = false, blFehler = '';
async function belegeLaden() {
  if (!live() || blLaedt || Date.now() - blGeladen < 60e3) return;
  blLaedt = true;
  try {
    const server = (await api('/api/belege')).belege || {}, l = belegSpeicher();
    Object.values(server).forEach(e => { if (e && e.id && !(l[e.id]?.t >= e.t)) l[e.id] = e; });
    const fehlt = Object.values(l).filter(e => !(server[e.id]?.t >= e.t)); // ging beim Server verloren → nochmal schicken
    if (fehlt.length && !syncS().warte.length) nachreichen('/api/belege', { eintraege: fehlt });
    blFehler = ''; speichern();
  } catch (e) { blFehler = fehlerText(e); }
  blGeladen = Date.now(); blLaedt = false; steuerNeu();
}
// Verkäufe und Gebühren eines ganzen Jahres (auch vom letzten – die braucht man im Januar noch)
const stDaten = {}; let stLaedt = 0;
async function steuerJahrLaden(j) {
  if (stLaedt || (stDaten[j] && Date.now() - stDaten[j].zeit < (stDaten[j].fehler ? 60e3 : 36e5))) return;
  stLaedt = j;
  try { stDaten[j] = { ...(await api('/api/jahr?jahr=' + j)), zeit: Date.now() }; }
  catch (e) { stDaten[j] = { ...(stDaten[j] || {}), fehler: fehlerText(e), zeit: Date.now() }; }
  stLaedt = 0; steuerNeu();
}
const steuerNeu = () => { if (tab === 'steuerzurueck' && !document.getElementById('dialog').open) zeichnen(); };
function belegDemo() {
  const j = heute().getFullYear(), b = (nr, art, name, monat, betrag, satz, steuer) => ({ id: 'demo' + nr, t: 1, art, name, datum: `${j}-${monat}`, betrag, satz, steuer });
  return Object.fromEntries([b(1, 'zoll', 'Zoll USB-C Kabel', '09-14', 41.8, 'voll', 41.8), b(2, 'geraete', 'Etikettendrucker', '03-08', 89.9, 19, 14.35), b(3, 'verpackung', '200 Kartons', '10-02', 64, 19, 10.22), b(4, 'telefon', 'Handyvertrag, halber Anteil', '12-01', 120, 19, 19.16)].map(x => [x.id, x]));
}
const steuerAnteil = (betrag, satz) => satz === 'voll' ? betrag : Math.round(betrag * satz / (100 + satz) * 100) / 100;
const steuerArt = () => steuerAngaben().art || (kosten().ust ? 'regel' : '');

function steuerRechnung(j) {
  const quelle = (live() ? stDaten[j]?.verkaeufe : S.daten.verkaeufe) || [], sonst = (live() ? stDaten[j]?.sonstigeGebuehren : S.daten.sonstigeGebuehren) || [];
  const imJahr = d => new Date(d).getFullYear() === j, summe = (l, f) => l.reduce((s, x) => s + f(x), 0);
  const v = quelle.filter(x => imJahr(x.datum)), g = sonst.filter(x => imJahr(x.datum));
  const k = kosten(), belege = belegListe(j), pakete = new Set();
  // Rückerstattungen senken die Einnahmen, Gutschriften und Etiketten sind keine Gebühr mit Umsatzsteuer
  const zurueck = summe(g.filter(x => x.art === 'REFUND'), x => x.betrag);
  const einnahmen = summe(v, x => x.preis * x.menge + Number(x.versandEin || 0)) - zurueck;
  const gebuehren = summe(v, x => gebuehrVon(x, k)) + summe(g.filter(x => !/^(REFUND|DISPUTE|CREDIT|ADJUSTMENT|SHIPPING_LABEL)$/.test(x.art)), x => x.betrag);
  const porto = summe(v, x => { const b = x.bestellnr || x.id; if (typeof x.etikett === 'number') return x.etikett; if (pakete.has(b)) return 0; pakete.add(b); return portoVon(b) ?? k.versandProPaket; });
  const einkauf = summe(v, x => (ekVon(x.sku) || 0) * x.menge);
  const r = { einnahmen, gebuehren, porto, einkauf, belege, ausVerkauf: Math.max(0, einnahmen) * 19 / 119, ausGebuehr: gebuehren * 19 / 119 };
  r.ausBelegen = summe(belege, b => b.steuer || 0);
  r.vorsteuer = r.ausGebuehr + r.ausBelegen;
  r.gezahlt = Number(steuerAngaben().gezahlt?.[j]) || 0; // schon ans Finanzamt überwiesen (Voranmeldungen)
  r.rest = r.ausVerkauf - r.vorsteuer - r.gezahlt;
  // Etiketten stehen schon in den Verkäufen – als Beleg nur für die Umsatzsteuer, nicht noch einmal als Ausgabe
  r.belegKosten = summe(belege.filter(b => b.art !== 'porto'), b => b.betrag || 0);
  r.ausgaben = gebuehren + porto + einkauf + r.belegKosten;
  // Angekommene Ware aus dem Ausland, zu der noch kein Zollbeleg eingetragen ist
  r.ohneZoll = einkaufListe().filter(e => e.waehrung === 'USD' && String(e.datum || '').startsWith(String(j)) && !belege.some(b => b.ek === e.id));
  return r;
}

function steuerZurueckSeite() {
  const jetzt = heute().getFullYear(); stJahr = stJahr || jetzt;
  const kopf = mehrKopf('Steuer zurückholen') + `<select id="sz-jahr" class="sz-jahr" aria-label="Jahr">${[jetzt, jetzt - 1].map(j => `<option value="${j}"${j === stJahr ? ' selected' : ''}>Jahr ${j}</option>`).join('')}</select>`;
  if (live()) { belegeLaden(); einkaufAuffrischen(); steuerJahrLaden(stJahr); }
  const da = stDaten[stJahr];
  if (live() && !da?.verkaeufe) {
    $inhalt.innerHTML = kopf + (da?.fehler ? `<div class="karte"><b>⚠️ Verkäufe ${stJahr} konnten nicht geladen werden</b><p class="hinweis" style="margin:4px 0 10px">${esc(da.fehler)}</p><button class="btn ghost klein" id="sz-nochmal">↻ Nochmal versuchen</button></div>` : geruest(`Lade alle Verkäufe von ${stJahr} …`));
    return szVerbinden();
  }
  const art = steuerArt(), wahl = `<div class="sz-wahl"><button data-szart="regel" class="${art === 'regel' ? 'an' : ''}">Ich zahle Umsatzsteuer</button><button data-szart="klein" class="${art === 'klein' ? 'an' : ''}">Kleinunternehmer</button></div>`;
  if (!art) {
    $inhalt.innerHTML = `${kopf}<div class="karte"><h3>Was trifft auf dich zu?</h3>${wahl}<p class="hinweis" style="margin-bottom:0">Steht auf deinen Rechnungen „gemäß § 19 UStG“, bist du Kleinunternehmer. Im Zweifel fragst du deinen Steuerberater.</p></div>`;
    return szVerbinden();
  }
  const r = steuerRechnung(stJahr), regel = art === 'regel', z = (n, b, u = '', k = '') => `<tr class="${k}"><td>${n}${u ? `<br><small class="hinweis">${u}</small>` : ''}</td><td class="zahl">${b}</td></tr>`;
  const warnung = [live() && da.fehler && 'Verkäufe nicht aktualisiert: ' + da.fehler, live() && da.finanzenFehler && 'Die Gebühren kamen nicht von eBay und sind deshalb geschätzt. Werbung fehlt.', live() && blFehler && 'Belege nicht abgeglichen: ' + blFehler].filter(Boolean).map(t => `<div class="karte"><b>⚠️ Bitte beachten</b><p class="hinweis" style="margin:4px 0 0">${esc(t)}</p></div>`).join('');
  const minus = b => '− ' + euro(b), nach = {};
  r.belege.forEach(b => { const n = nach[b.art] || (nach[b.art] = { n: 0, steuer: 0, betrag: 0 }); n.n++; n.steuer += b.steuer || 0; n.betrag += b.betrag || 0; });
  const belegZeilen = f => Object.entries(nach).map(([a, n]) => z(`${BELEG_ARTEN[a]?.[1] || ''} ${BELEG_ARTEN[a]?.[0] || a}`, euro(n[f]), n.n === 1 ? '1 Beleg' : n.n + ' Belege')).join('');
  const belegeKarte = `<div class="karte"><div class="ziel-kopf"><h3 style="margin:0">Deine Belege</h3><button class="btn klein" id="sz-neu">+ Beleg</button></div>
    ${r.belege.length ? `<div class="sz-belege">${r.belege.sort((a, b) => b.datum.localeCompare(a.datum)).map(b => `<button data-beleg="${esc(b.id)}"><span>${BELEG_ARTEN[b.art]?.[1] || '🧾'}</span><span><b>${esc(b.name || BELEG_ARTEN[b.art]?.[0])}</b><small>${datum(b.datum)}${b.satz === 'voll' ? '' : ' · ' + euro(b.betrag)}</small></span><b>${regel ? euro(b.steuer) : euro(b.betrag)}</b></button>`).join('')}</div>${regel ? '<p class="hinweis" style="margin:8px 0 0">Rechts steht die Umsatzsteuer, die im Beleg steckt.</p>' : ''}` : '<div class="leer">Noch keine Belege eingetragen</div>'}</div>`;
  const zollKarte = regel && r.ohneZoll.length ? `<div class="karte sz-tipp"><b>🛃 ${r.ohneZoll.length === 1 ? 'Ein Einkauf' : r.ohneZoll.length + ' Einkäufe'} ohne Zollbeleg</b><p class="hinweis" style="margin:4px 0 10px">Bei Ware aus China zahlst du oft Einfuhrumsatzsteuer. Die bekommst du zurück.</p>${r.ohneZoll.slice(0, 3).map(e => `<button class="btn ghost klein" data-szek="${esc(e.id)}">+ ${esc(e.artikel || 'Einkauf')}</button>`).join(' ')}</div>` : '';
  const denken = ['porto', 'verpackung', 'geraete', 'telefon', 'buero', 'berater'].filter(a => !nach[a]);
  const denkKarte = denken.length ? `<div class="karte"><h3>Nicht vergessen</h3><div class="sz-denken">${denken.map(a => `<button data-szneu="${a}">${BELEG_ARTEN[a][1]} ${BELEG_ARTEN[a][0]}</button>`).join('')}</div><p class="hinweis" style="margin-bottom:0">Dafür hast du ${stJahr} noch nichts eingetragen.</p></div>` : '';
  $inhalt.innerHTML = `${kopf}${wahl}${warnung}
    ${regel ? `<div class="karte sz-haupt"><div class="hinweis">Umsatzsteuer, die du dir zurückholst</div><div class="sz-gross">${euro(r.vorsteuer)}</div>
      <table>${z('🛒 eBay-Gebühren und Werbung', euro(r.ausGebuehr), `steckt in ${euro(r.gebuehren)} Gebühren`)}${belegZeilen('steuer')}</table></div>
    ${zollKarte}
    <div class="karte"><h3>Abrechnung mit dem Finanzamt</h3><table>${z('Umsatzsteuer aus deinen Verkäufen', euro(r.ausVerkauf), `19 % in ${euro(r.einnahmen)} Einnahmen`)}${z('Holst du dir zurück', minus(r.vorsteuer))}${z('Schon überwiesen', minus(r.gezahlt), '<button class="link-knopf" id="sz-gezahlt">Betrag eintragen</button>')}${z(r.rest >= 0 ? 'Noch zu zahlen' : 'Bekommst du überwiesen', euro(Math.abs(r.rest)), '', 'sz-ende')}</table></div>`
    : `<div class="karte sz-haupt"><div class="hinweis">Kosten, die deine Steuer senken</div><div class="sz-gross">${euro(r.ausgaben)}</div>
      <table>${z('🛒 eBay-Gebühren und Werbung', euro(r.gebuehren))}${z('🏷️ Versandetiketten', euro(r.porto))}${z('🛍️ Einkauf der verkauften Ware', euro(r.einkauf))}${belegZeilen('betrag')}</table>
      <p class="hinweis" style="margin-bottom:0">Als Kleinunternehmer bekommst du keine Umsatzsteuer zurück. Diese Kosten senken aber deinen Gewinn, und auf den zahlst du Einkommensteuer.</p></div>`}
    ${belegeKarte}${denkKarte}
    <button class="btn" id="sz-teilen" style="width:100%">📄 Liste für den Steuerberater</button>
    <p class="hinweis">Nur ein Überblick, keine Steuerberatung. Es zählt, was auf den Rechnungen steht. Rechnet mit 19 %.</p>`;
  szVerbinden();
}
function szVerbinden() {
  mehrKopfVerbinden();
  $inhalt.querySelectorAll('[data-szart]').forEach(b => b.onclick = () => { belegSpeichern({ ...steuerAngaben(), id: 'angaben', art: b.dataset.szart }); zeichnen(); });
  $inhalt.querySelectorAll('[data-beleg]').forEach(b => b.onclick = () => belegBearbeiten(b.dataset.beleg));
  $inhalt.querySelectorAll('[data-szneu]').forEach(b => b.onclick = () => belegBearbeiten(null, { art: b.dataset.szneu }));
  $inhalt.querySelectorAll('[data-szek]').forEach(b => b.onclick = () => { const e = einkaufSpeicher()[b.dataset.szek]; belegBearbeiten(null, { art: 'zoll', name: 'Zoll ' + (e.artikel || ''), ek: e.id }); });
  const an = (i, f) => { const e = document.getElementById(i); if (e) e.onclick = f; };
  const js = document.getElementById('sz-jahr'); if (js) js.onchange = () => { stJahr = Number(js.value); zeichnen(); };
  an('sz-nochmal', () => { delete stDaten[stJahr]; zeichnen(); });
  an('sz-neu', () => belegBearbeiten());
  an('sz-teilen', belegeTeilen);
  an('sz-gezahlt', () => dialog(`<h3>Schon ans Finanzamt überwiesen</h3><p class="hinweis" style="margin-top:0">Alle Umsatzsteuer-Voranmeldungen für ${stJahr} zusammen</p><div class="mit-einheit"><input name="b" type="number" min="0" step="0.01" inputmode="decimal" value="${steuerAngaben().gezahlt?.[stJahr] ?? ''}"><span>€</span></div>
    <div class="zeile rechts" style="margin-top:14px"><button class="btn ghost" value="nein" formnovalidate>Abbrechen</button><button class="btn gruen" value="ja">Speichern</button></div>`, f => { belegSpeichern({ ...steuerAngaben(), id: 'angaben', gezahlt: { ...(steuerAngaben().gezahlt || {}), [stJahr]: Number(f.b) || 0 } }); zeichnen(); }));
}
function belegBearbeiten(bid, vor = {}) {
  const alt = bid ? belegSpeicher()[bid] : null, b = alt || { art: 'verpackung', datum: stJahr === heute().getFullYear() ? new Date().toLocaleDateString('sv-SE') : `${stJahr}-12-31`, ...vor };
  const satz = b.satz ?? BELEG_ARTEN[b.art][2];
  dialog(`<h3>${alt ? 'Beleg bearbeiten' : '+ Beleg'}</h3><label>Wofür?</label><select name="art" id="bl-art">${Object.entries(BELEG_ARTEN).map(([a, [n, s]]) => `<option value="${a}"${a === b.art ? ' selected' : ''}>${s} ${n}</option>`).join('')}</select><p class="hinweis" id="bl-tipp" style="margin:4px 0 0"></p>
    <label>Name</label><input name="name" maxlength="120" autocomplete="off" value="${esc(b.name || '')}" placeholder="z. B. 200 Kartons">
    <label id="bl-was">Bezahlt</label><div class="mit-einheit"><input name="betrag" id="bl-betrag" type="number" min="0.01" step="0.01" inputmode="decimal" required value="${b.betrag ?? ''}"><span>€</span></div>
    <div id="bl-saetze"><label>Umsatzsteuer auf der Rechnung</label><input type="hidden" name="satz" id="bl-satz" value="${satz}"><div class="sz-wahl drei">${[19, 7, 0].map(s => `<button type="button" data-satz="${s}">${s ? s + ' %' : 'keine'}</button>`).join('')}</div></div>
    <div class="sz-ergebnis" id="bl-ergebnis"></div><label>Datum auf dem Beleg</label><input name="datum" type="date" required value="${b.datum}">
    <div class="zeile rechts" style="margin-top:14px">${alt ? '<button type="button" class="btn ghost rot-text" id="bl-weg" style="margin-right:auto">Löschen</button>' : ''}<button class="btn ghost" value="nein" formnovalidate>Abbrechen</button><button class="btn gruen" value="ja">Speichern</button></div>`,
  f => {
    const betrag = Number(f.betrag), s = f.satz === 'voll' ? 'voll' : Number(f.satz), neu = { ...(alt || { id: 'b' + Date.now().toString(36) + id(), ek: vor.ek }), art: f.art, name: f.name.trim(), betrag, satz: s, steuer: steuerAnteil(betrag, s), datum: f.datum };
    belegSpeichern(neu); zeichnen(); toast(f.datum.startsWith(String(stJahr)) ? '✓ Beleg gespeichert' : `✓ Beleg bei ${f.datum.slice(0, 4)} gespeichert`);
  });
  const $ = i => document.getElementById(i), auf = () => {
    const a = $('bl-art').value, voll = a === 'zoll'; if (voll) $('bl-satz').value = 'voll'; else if ($('bl-satz').value === 'voll') $('bl-satz').value = 19;
    $('bl-tipp').textContent = BELEG_ARTEN[a][3]; $('bl-was').textContent = voll ? 'Einfuhrumsatzsteuer' : 'Bezahlt (mit Umsatzsteuer)'; $('bl-saetze').hidden = voll;
    document.querySelectorAll('[data-satz]').forEach(x => x.classList.toggle('an', x.dataset.satz === $('bl-satz').value));
    const n = Number($('bl-betrag').value) || 0, s = $('bl-satz').value; $('bl-ergebnis').innerHTML = steuerArt() === 'klein' ? `Senkt deinen Gewinn um <b>${euro(n)}</b>` : `Davon bekommst du zurück: <b>${euro(steuerAnteil(n, s === 'voll' ? s : Number(s)))}</b>`;
  };
  $('bl-art').onchange = auf; $('bl-betrag').oninput = auf; document.querySelectorAll('[data-satz]').forEach(x => x.onclick = () => { $('bl-satz').value = x.dataset.satz; auf(); }); auf();
  if (alt) $('bl-weg').onclick = () => { document.getElementById('dialog').close(); setTimeout(() => bestaetigen('Diesen Beleg löschen?', '', () => { belegSpeichern({ id: bid, weg: true }); zeichnen(); toast('Gelöscht'); }), 60); };
}
function belegeTeilen() {
  const r = steuerRechnung(stJahr), regel = steuerArt() === 'regel', t = x => `"${String(x ?? '').replace(/"/g, '""')}"`;
  const l = [['Datum', 'Art', 'Name', 'Bezahlt €', 'Umsatzsteuer €'].map(t).join(';'), ...r.belege.map(b => [t(new Date(b.datum).toLocaleDateString('de-DE')), t(BELEG_ARTEN[b.art]?.[0]), t(b.name), zahlDe(b.betrag), zahlDe(b.steuer)].join(';')), '',
    ...[['Einnahmen', r.einnahmen], ['eBay-Gebühren und Werbung', r.gebuehren], ['Versandetiketten', r.porto], ['Einkauf der verkauften Ware', r.einkauf], ['Belege', r.belegKosten], ...(regel ? [['Umsatzsteuer aus Verkäufen', r.ausVerkauf], ['Vorsteuer eBay-Gebühren', r.ausGebuehr], ['Vorsteuer Belege', r.ausBelegen], ['Schon überwiesen', r.gezahlt]] : [])].map(([n, b]) => `${t(n)};;;${zahlDe(b)};`)];
  dateiTeilen(`Steuer-${stJahr}.csv`, '\ufeff' + l.join('\r\n'), 'text/csv');
}
