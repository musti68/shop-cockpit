// Shop-Cockpit – Marktanalyse: eigene Bestseller + Marktcheck über eBay-Suche (aktive Angebote) + Einschätzung durch Claude.
'use strict';

let marktErgebnis = null; // { ergebnisse, ki, kiHinweis } – nur im Speicher
let marktLaeuft = false;

function eigeneStatistik() {
  const grenze = new Date(); grenze.setDate(grenze.getDate() - 29); grenze.setHours(0, 0, 0, 0);
  const m = {};
  S.daten.artikel.forEach(a => { m[a.sku] = { sku: a.sku, titel: a.titel, bestand: a.bestand, preis: a.preis, menge: 0, umsatz: 0, letzter: null }; });
  S.daten.verkaeufe.filter(v => new Date(v.datum) >= grenze).forEach(v => {
    const e = m[v.sku] || (m[v.sku] = { sku: v.sku, titel: v.titel, bestand: null, preis: v.preis, menge: 0, umsatz: 0, letzter: null });
    e.menge += v.menge; e.umsatz += v.preis * v.menge;
    if (!e.letzter || v.datum > e.letzter) e.letzter = v.datum;
  });
  return Object.values(m).sort((a, b) => b.umsatz - a.umsatz);
}

function markt() {
  const st = eigeneStatistik();
  const gesamt = st.reduce((s, e) => s + e.umsatz, 0) || 1;
  const renner = st.filter(e => e.menge > 0);
  const hueter = st.filter(e => e.menge === 0 && e.bestand > 0);
  const M = S.markt || (S.markt = { eingabe: '', zustand: 'neu', thema: '' });
  $inhalt.innerHTML = `
    <h2>Marktanalyse</h2>
    <div class="karte">
      <h3>🏆 Deine Bestseller (30 Tage)</h3>
      ${renner.length ? `<table><tr><th>Artikel</th><th class="zahl">Verkauft</th><th class="zahl">Umsatz</th><th class="zahl nur-breit">Anteil</th><th class="zahl">Reicht noch</th></tr>
        ${renner.map((e, i) => {
          const proTag = e.menge / 30;
          const reicht = e.bestand === null ? '–' : e.bestand === 0 ? '<span class="tag rot">leer</span>' : '~' + Math.floor(e.bestand / proTag) + ' T.';
          return `<tr><td>${i < 3 ? ['🥇', '🥈', '🥉'][i] + ' ' : ''}${esc(e.titel)}</td><td class="zahl">${e.menge}</td><td class="zahl">${euro(e.umsatz)}</td>
            <td class="zahl nur-breit">${Math.round(100 * e.umsatz / gesamt)} %</td><td class="zahl">${reicht}</td></tr>`; }).join('')}</table>`
        : '<div class="leer">Noch keine Verkäufe in den letzten 30 Tagen</div>'}
      ${hueter.length ? `<p class="hinweis" style="margin-top:12px">💤 <b>Ladenhüter</b> (30 Tage nichts verkauft): ${hueter.map(e => esc(e.titel) + ' (' + e.bestand + ' Stk.)').join(', ')} – Preis prüfen oder Angebot verbessern.</p>` : ''}
      ${renner.length ? `<button class="btn ghost klein" id="m-eigene">Meine Bestseller am Markt prüfen</button>` : ''}
    </div>

    <div class="karte">
      <h3>🔍 Marktcheck</h3>
      <p class="hinweis">Bis zu 6 Produkte, eins pro Zeile – die App zeigt Angebote, Preise und was sich lohnt.</p>
      <label for="m-eingabe">Produkte</label>
      <textarea id="m-eingabe" style="min-height:110px" placeholder="z. B.&#10;Powerbank 20000 mAh&#10;USB-C Kabel 2 m&#10;Handyhülle Leder">${esc(M.eingabe)}</textarea>
      <label for="m-zustand">Zustand</label>
      <select id="m-zustand">${[['neu', 'Neu'], ['gebraucht', 'Gebraucht'], ['alle', 'Alle']].map(([w, t]) => `<option value="${w}"${M.zustand === w ? ' selected' : ''}>${t}</option>`).join('')}</select>
      <div class="zeile" style="margin-top:14px">
        <button class="btn" id="m-start"${marktLaeuft ? ' disabled' : ''}>📈 Markt prüfen</button>
        <button class="btn ghost" id="m-ideen"${marktLaeuft ? ' disabled' : ''}>💡 Ideen vorschlagen</button>
      </div>
      <label for="m-thema">Thema für Ideen (optional)</label>
      <input id="m-thema" placeholder="z. B. Handyzubehör, Garten, Haustiere" value="${esc(M.thema)}">
      <p class="hinweis" id="m-status">${marktLaeuft ? 'Suche läuft …' : ''}</p>
    </div>
    ${marktErgebnis ? marktErgebnisHtml(marktErgebnis) : ''}
    <p class="hinweis">Hinweis: eBay gibt nur die <b>aktuell aktiven</b> Angebote heraus, keine Verkaufszahlen anderer Händler. Echte verkaufte Mengen siehst du im eBay Seller Hub unter „Research“ (Terapeak, kostenlos).</p>`;

  const ein = document.getElementById('m-eingabe'), zu = document.getElementById('m-zustand'), th = document.getElementById('m-thema');
  ein.oninput = () => { M.eingabe = ein.value; speichern(); };
  zu.onchange = () => { M.zustand = zu.value; speichern(); };
  th.oninput = () => { M.thema = th.value; speichern(); };
  document.getElementById('m-start').onclick = marktPruefen;
  document.getElementById('m-ideen').onclick = marktIdeen;
  const eig = document.getElementById('m-eigene');
  if (eig) eig.onclick = () => { M.eingabe = renner.slice(0, 6).map(e => e.titel).join('\n'); speichern(); marktPruefen(); };
}

function marktErgebnisHtml(r) {
  const ki = {}; (r.ki?.begriffe || []).forEach(b => { ki[b.begriff.toLowerCase()] = b; });
  const farbe = { gut: 'gruen', mittel: 'gelb', schwach: 'rot' };
  const konkurrenz = n => n < 300 ? ['wenig', 'gruen'] : n < 3000 ? ['mittel', 'gelb'] : ['viel', 'rot'];
  return `
    ${r.ki?.fazit ? `<div class="karte"><h3>🤖 Einschätzung von Claude</h3><p style="margin:0">${esc(r.ki.fazit)}</p></div>` : ''}
    ${r.kiHinweis ? `<p class="hinweis">ℹ️ ${esc(r.kiHinweis)}</p>` : ''}
    ${r.ergebnisse.map(e => {
      if (e.fehler) return `<div class="karte"><h3>${esc(e.begriff)}</h3><p class="hinweis">Fehler: ${esc(e.fehler)}</p></div>`;
      const k = ki[e.begriff.toLowerCase()], [kt, kf] = konkurrenz(e.angebote);
      return `<div class="karte">
        <div class="zeile" style="justify-content:space-between"><h3 style="margin:0">${esc(e.begriff)}</h3>${k ? `<span class="tag ${farbe[k.bewertung]}">${k.bewertung === 'gut' ? '👍 lohnt sich' : k.bewertung === 'mittel' ? '🤔 mittel' : '👎 eher nicht'}</span>` : ''}</div>
        <div class="kacheln markt-kacheln" style="margin:12px 0 8px">
          <div class="kachel" style="background:var(--bg)"><div class="lbl">Angebote</div><div class="wert">${e.angebote.toLocaleString('de-DE')}</div><span class="tag ${kf}">Konkurrenz ${kt}</span></div>
          <div class="kachel" style="background:var(--bg)"><div class="lbl">Üblicher Preis</div><div class="wert">${euro(e.preisMedian)}</div><div class="lbl">${euro(e.preis25)} – ${euro(e.preis75)}</div></div>
          <div class="kachel" style="background:var(--bg)"><div class="lbl">Gratis Versand</div><div class="wert">${e.gratisVersand ?? '–'} %</div><div class="lbl">${e.verkaeufer} Verkäufer</div></div>
          ${k && k.preisVorschlag ? `<div class="kachel" style="background:var(--bg)"><div class="lbl">Dein Preis-Tipp</div><div class="wert" style="color:var(--blau)">${euro(k.preisVorschlag)}</div></div>` : ''}
        </div>
        ${k ? `<p style="margin:6px 0">${esc(k.begruendung)}</p>${k.tipp ? `<p class="hinweis" style="margin:4px 0">💡 ${esc(k.tipp)}</p>` : ''}` : ''}
        ${e.top.length ? `<details style="margin-top:8px"><summary class="hinweis" style="cursor:pointer">Top-Angebote ansehen</summary>
          <table style="margin-top:6px">${e.top.map(t => `<tr><td>${t.link ? `<a href="${esc(t.link)}" target="_blank" rel="noopener">${esc(t.titel)}</a>` : esc(t.titel)}<div class="hinweis">${esc(t.verkaeufer)} (${t.bewertungen})</div></td><td class="zahl">${euro(t.preis)}</td></tr>`).join('')}</table></details>` : ''}
      </div>`; }).join('')}`;
}

function eigeneKurz() { return eigeneStatistik().filter(e => e.menge > 0).map(e => ({ titel: e.titel, verkauft: e.menge, preis: Math.round(e.preis * 100) / 100, bestand: e.bestand })); }

async function marktPruefen() {
  const M = S.markt;
  const begriffe = M.eingabe.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 6);
  if (!begriffe.length) return toast('Bitte mindestens ein Produkt eingeben');
  marktLaeuft = true; marktErgebnis = null; markt();
  document.getElementById('m-status').textContent = 'Frage eBay ab und lasse Claude einschätzen … (ca. 10–40 Sekunden)';
  try {
    marktErgebnis = live() ? await api('/api/markt', { begriffe, zustand: M.zustand, eigene: eigeneKurz() }) : await marktDemo(begriffe);
  } catch (e) { toast('Marktcheck fehlgeschlagen: ' + e.message); }
  marktLaeuft = false; if (tab === 'markt') markt();
}

async function marktIdeen() {
  const M = S.markt;
  marktLaeuft = true; markt();
  document.getElementById('m-status').textContent = 'Claude sucht Ideen …';
  try {
    const r = live() ? await api('/api/markt-ideen', { eigene: eigeneKurz(), thema: M.thema })
      : (await new Promise(res => setTimeout(res, 600)), { begriffe: ['Handyhalterung Auto', 'Ladegerät USB-C 65W', 'Kabelorganizer', 'Ringlicht Handy', 'Bluetooth Lautsprecher', 'Tablet Hülle'] });
    M.eingabe = r.begriffe.join('\n'); speichern();
    toast('Ideen eingetragen – jetzt „Markt prüfen“');
  } catch (e) { toast('Keine Ideen: ' + e.message); }
  marktLaeuft = false; if (tab === 'markt') markt();
}

// Demo: erfundene, aber gleichbleibende Zahlen je Begriff
async function marktDemo(begriffe) {
  await new Promise(r => setTimeout(r, 900));
  const ergebnisse = begriffe.map(q => {
    let h = 0; for (const c of q) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const r = n => ((h = (h * 1103515245 + 12345) >>> 0) % 1000) / 1000 * n;
    const median = Math.round((8 + r(60)) * 100) / 100, angebote = Math.round(50 + r(9000));
    return { begriff: q, angebote, stichprobe: 200, preisMin: median * 0.4, preis25: median * 0.8, preisMedian: median, preis75: median * 1.25, preisMax: median * 2.5,
      gratisVersand: Math.round(40 + r(55)), verkaeufer: Math.round(20 + r(150)), neueAngebote30: Math.round(r(40)),
      top: [1, 2, 3].map(i => ({ titel: `${q} – Beispielangebot ${i}`, preis: Math.round(median * (0.85 + i * 0.1) * 100) / 100, link: '', verkaeufer: 'haendler_' + i, bewertungen: Math.round(r(5000)) })) };
  });
  const ki = { fazit: 'Demo-Einschätzung: Im Live-Modus bewertet Claude hier deine Produkte anhand der echten eBay-Zahlen und deiner Verkäufe.',
    begriffe: ergebnisse.map(e => ({ begriff: e.begriff, bewertung: e.angebote < 800 ? 'gut' : e.angebote < 4000 ? 'mittel' : 'schwach',
      begruendung: `${e.angebote.toLocaleString('de-DE')} aktive Angebote, üblicher Preis um ${euro(e.preisMedian)}.`, preisVorschlag: Math.round(e.preisMedian * 0.95 * 100) / 100,
      tipp: e.gratisVersand > 70 ? 'Die meisten bieten Gratisversand – das solltest du auch.' : 'Mit Gratisversand kannst du dich abheben.' })) };
  return { ergebnisse, ki, kiHinweis: '' };
}
