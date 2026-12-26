// ---------- Bestand → „Rabatt“: Preis bei eBay senken und jederzeit wieder auf den alten Preis zurückstellen ----------
// Der alte Preis ist auf dem Server gemerkt; mit Dauer beendet der Server den Rabatt selbst (auch wenn die App zu ist).
// S.daten.rabatte: { eBay-Nr.: { prozent, bis (0 = bis ich beende), alt, neu, varianten, fehler } }
const rabattListe = () => S.daten.rabatte || (S.daten.rabatte = {});
const rabattVon = aid => rabattListe()[aid];
const rabatteAktiv = () => S.daten.artikel.filter(a => rabattVon(a.id));
const rabattPreis = (p, prozent) => Math.round(p * (100 - prozent)) / 100;
let rabattLaeuft = false; // immer nur eine Änderung auf einmal

// Gerade Gestartetes/Beendetes 90 Sek. festhalten: der Speicher des Servers ist manchmal kurz veraltet
const rabattFrisch = {};
function rabattSetzen(aid, r) { if (r) rabattListe()[aid] = r; else delete rabattListe()[aid]; rabattFrisch[aid] = { zeit: Date.now(), r }; }
function rabattAbgleich(d) {
  d.rabatte = d.rabatte || {};
  for (const [id, f] of Object.entries(rabattFrisch)) {
    if (Date.now() - f.zeit > 90e3) { delete rabattFrisch[id]; continue; }
    if (f.r) d.rabatte[id] = d.rabatte[id] || f.r; else delete d.rabatte[id];
  }
}
// Demo: abgelaufene Rabatte selbst beenden
function rabattDemo() {
  if (live()) return;
  for (const a of rabatteAktiv()) { const r = rabattVon(a.id); if (r.bis && r.bis <= Date.now()) { a.preis = r.alt; delete rabattListe()[a.id]; } }
}
function rabattRest(r) {
  if (!r.bis) return 'bis du ihn beendest';
  const min = Math.ceil((r.bis - Date.now()) / 6e4);
  if (min <= 0) return r.fehler ? 'konnte nicht beendet werden' : 'wird gerade beendet …';
  const t = Math.floor(min / 1440), h = Math.floor(min % 1440 / 60);
  return 'noch ' + (t ? `${t} Tag${t === 1 ? '' : 'e'}${h ? ` ${h} Std.` : ''}` : h ? `${h} Std.` : `${min} Min.`);
}
const rabattLeiste = () => { const n = rabatteAktiv().length; return n ? `<div class="rabatt-lauf" style="margin:0 0 10px"><button type="button" class="rabatt-auf" data-blatt="b:rabatt"><b>🏷️ ${n === 1 ? '1 Rabatt läuft' : n + ' Rabatte laufen'} ›</b><small>Antippen und ansehen</small></button><button type="button" class="btn klein ghost" id="rb-alle">Alle beenden</button></div>` : ''; };
const rabattZeile = a => { const r = rabattVon(a.id); return r ? `<div class="rabatt-lauf"><span><b>🏷️ ${r.prozent} % Rabatt läuft</b><br>${rabattRest(r)}</span><button type="button" class="btn klein" data-rbende="${a.id}">Beenden</button></div>` : ''; };
const rabattKnopf = a => rabattVon(a.id) ? '' : `<button type="button" class="btn klein ghost" data-rabatt="${a.id}">🏷️ Rabatt</button>`;
const rabattAlt = a => { const r = rabattVon(a.id); return r && r.alt > a.preis ? ` <s>${euro(r.alt)}</s>` : ''; };
// Seite „Rabatte“: was ist gerade reduziert, von welchem auf welchen Preis und wie lange noch (endet zuerst = oben)
function rabattSeite() {
  const l = rabatteAktiv().sort((a, b) => (rabattVon(a.id).bis || Infinity) - (rabattVon(b.id).bis || Infinity) || a.titel.localeCompare(b.titel));
  $inhalt.innerHTML = `<button class="btn ghost klein" id="zurueck">‹ Bestand</button>
    <h2 style="margin-top:12px">Rabatte (${l.length})</h2>
    ${l.length ? `<div class="artikel-liste">${l.map(a => { const r = rabattVon(a.id), ab = r.varianten ? 'ab ' : ''; return `<div class="art">
      <div class="art-oben">${a.bild ? `<img class="art-bild art-klick" data-detail="${a.id}" src="${esc(a.bild)}" alt="" loading="lazy">` : `<div class="art-bild leer-bild art-klick" data-detail="${a.id}">📦</div>`}
        <div class="art-text"><div class="art-titel art-klick" data-detail="${a.id}">${esc(a.titel)} <span class="art-mehr">›</span></div>
          <div class="rabatt-neu"><s>${ab}${euro(r.alt)}</s> → <b>${ab}${euro(r.neu)}</b></div></div>
        <span class="rabatt-prozent">−${r.prozent} %</span></div>
      <div class="rabatt-lauf"><span>⏳ ${rabattRest(r)}${a.beobachter ? ` · ★ ${a.beobachter}` : ''}</span><button type="button" class="btn klein" data-rbende="${a.id}">Beenden</button></div></div>`; }).join('')}</div>
      ${l.length > 1 ? '<button class="btn ghost" id="rb-alle" style="width:100%">Alle Rabatte beenden</button>' : ''}`
      : '<div class="karte"><div class="leer">Gerade läuft kein Rabatt</div></div>'}
    <p class="hinweis">Hier stehen die Rabatte, die du in dieser App gegeben hast.</p>`;
  zurueckVerbinden(); rabattVerbinden();
  $inhalt.querySelectorAll('[data-detail]').forEach(b => b.onclick = () => artikelDetails(b.dataset.detail));
}
function rabattVerbinden() {
  const auf = $inhalt.querySelector('.rabatt-auf'); if (auf) auf.onclick = () => { blattVorbereiten('b:rabatt'); kachelOeffnen(auf, 'b:rabatt'); };
  $inhalt.querySelectorAll('[data-rabatt]').forEach(b => b.onclick = () => rabattGeben(b.dataset.rabatt));
  $inhalt.querySelectorAll('[data-rbende]').forEach(b => b.onclick = () => rabattBeenden([b.dataset.rbende]));
  const alle = document.getElementById('rb-alle'); if (alle) alle.onclick = () => rabattBeenden(rabatteAktiv().map(a => a.id));
}
const rabattZeichnen = () => { if (tab === 'bestand' && !bearbeitenOffen()) bestand(); };
const rabattProblem = (titel, text) => dialog(`<h3>${titel}</h3><p>${text}</p><div class="zeile rechts"><button class="btn" value="ok">OK</button></div>`);

function rabattGeben(aid) {
  const a = S.daten.artikel.find(x => x.id === aid); if (!a) return;
  if (rabattLaeuft) return toast('Einen Moment – die letzte Änderung läuft noch');
  const k = kosten(), ek = ekVon(a.sku), vari = (a.varianten || []).length, wahl = { prozent: 10, eigen: false, tage: 3 };
  const bleibt = p => p - gebuehrVon({ preis: p, menge: 1, sku: a.sku, versandEin: 0 }, k) - (ek || 0) - (k.verp[a.sku] !== undefined ? Number(k.verp[a.sku]) : k.verpackung) - k.versandProPaket;
  const chip = (art, wert, text) => `<button type="button" data-${art}="${wert}">${text}</button>`;
  dialog(`<h3>🏷️ Rabatt geben</h3><p class="hinweis" style="margin-top:0">${esc(a.titel)}</p>
    <label>Wie viel?</label><div class="rabatt-wahl">${[5, 10, 15, 20].map(p => chip('rbp', p, p + ' %')).join('')}${chip('rbp', 'eigen', 'Eigener')}</div>
    <div class="mit-einheit hidden" id="rb-eigen" style="margin-bottom:10px"><input type="number" min="1" max="80" step="1" inputmode="numeric" aria-label="Eigener Rabatt in Prozent" placeholder="1 bis 80"><span>%</span></div>
    <label>Wie lange?</label><div class="rabatt-wahl">${chip('rbt', 0, 'Bis ich beende')}${chip('rbt', 1, '1 Tag')}${chip('rbt', 3, '3 Tage')}${chip('rbt', 7, '7 Tage')}</div>
    <div class="rabatt-preis" id="rb-preis"></div>
    <div class="zeile rechts" style="margin-top:14px"><button class="btn ghost" value="nein" formnovalidate>Abbrechen</button><button class="btn gruen" value="ja" id="rb-start">Rabatt starten</button></div>`,
  () => rabattStarten(a, wahl.prozent, wahl.tage));
  const d = document.getElementById('dialog'), feld = d.querySelector('#rb-eigen input');
  const zeige = () => {
    d.querySelectorAll('[data-rbp]').forEach(b => b.classList.toggle('an', wahl.eigen ? b.dataset.rbp === 'eigen' : +b.dataset.rbp === wahl.prozent));
    d.querySelectorAll('[data-rbt]').forEach(b => b.classList.toggle('an', +b.dataset.rbt === wahl.tage));
    d.querySelector('#rb-eigen').classList.toggle('hidden', !wahl.eigen);
    const ok = Number.isInteger(wahl.prozent) && wahl.prozent >= 1 && wahl.prozent <= 80, neu = rabattPreis(a.preis, wahl.prozent), zuKlein = ok && neu < 0.99, b = bleibt(neu);
    d.querySelector('#rb-start').disabled = !ok || zuKlein;
    d.querySelector('#rb-preis').innerHTML = !ok ? '<span class="hinweis">Bitte 1 bis 80 % eingeben (ganze Zahl).</span>' : zuKlein ? '<span class="rot-text">eBay erlaubt keinen Preis unter 0,99 €.</span>'
      : `${vari ? 'ab ' : ''}<s>${euro(a.preis)}</s> → <b>${euro(neu)}</b><br>${vari ? `<span class="hinweis">Gilt für alle ${vari} Varianten.</span><br>` : ''}${ek === null ? '<span class="hinweis">Trag den EK ein, dann siehst du hier, was dir bleibt.</span>'
        : `<span class="${b < 0 ? 'rot-text' : 'hinweis'}">${b < 0 ? `⚠️ Du machst etwa ${euro(-b)} Verlust pro Stück` : `Dir bleiben etwa ${euro(b)} pro Stück`} (vorher ${euro(bleibt(a.preis))})</span>`}`;
  };
  d.querySelectorAll('[data-rbp]').forEach(b => b.onclick = () => { wahl.eigen = b.dataset.rbp === 'eigen'; wahl.prozent = wahl.eigen ? Number(feld.value) : +b.dataset.rbp; zeige(); if (wahl.eigen) feld.focus(); });
  d.querySelectorAll('[data-rbt]').forEach(b => b.onclick = () => { wahl.tage = +b.dataset.rbt; zeige(); });
  feld.oninput = () => { wahl.prozent = Number(feld.value); zeige(); };
  zeige();
}
async function rabattStarten(a, prozent, tage) {
  if (rabattLaeuft) return;
  rabattLaeuft = true;
  try {
    let r = { prozent, bis: tage ? Date.now() + tage * 864e5 : 0, alt: a.preis, neu: rabattPreis(a.preis, prozent) };
    if (live()) { toast('Senke Preis bei eBay …'); r = (await api('/api/rabatt', { itemId: a.id, prozent, tage })).rabatt; }
    const ziel = S.daten.artikel.find(x => x.id === a.id) || a;
    rabattSetzen(a.id, r); ziel.preis = r.neu; speichern(); rabattZeichnen();
    toast(`✓ ${r.prozent} % Rabatt läuft${live() ? ' bei eBay' : ' (Demo)'}`);
  } catch (e) { rabattProblem('Rabatt nicht gestartet', esc(e.message)); }
  rabattLaeuft = false;
}
function rabattBeenden(ids) {
  if (!ids.length) return;
  if (rabattLaeuft) return toast('Einen Moment – die letzte Änderung läuft noch');
  const a = S.daten.artikel.find(x => x.id === ids[0]), r = rabattVon(ids[0]), eins = ids.length === 1; if (!a || !r) return;
  dialog(`<h3>${eins ? 'Rabatt beenden?' : `Alle ${ids.length} Rabatte beenden?`}</h3>${eins ? `<p>${esc(a.titel)}</p>` : ''}
    <div class="rabatt-preis">${eins ? `${r.varianten ? 'ab ' : ''}${euro(r.neu)} → <b>${euro(r.alt)}</b><br>` : ''}<span class="hinweis">${eins ? 'Danach gilt wieder der alte Preis.' : 'Danach gelten bei allen wieder die alten Preise.'}</span></div>
    <div class="zeile rechts" style="margin-top:14px"><button class="btn ghost" value="nein">Weiter laufen lassen</button><button class="btn" value="ja">Beenden</button></div>`, async () => {
    if (rabattLaeuft) return;
    rabattLaeuft = true;
    const probleme = []; let fertig = 0;
    const titel = id => esc((S.daten.artikel.find(x => x.id === id) || {}).titel || id);
    for (let i = 0; i < ids.length; i += 5) { // in kleinen Gruppen, damit der Server nicht zu viel auf einmal macht
      const teil = ids.slice(i, i + 5); let erg;
      try {
        if (live()) { toast(eins ? 'Stelle alten Preis wieder ein …' : `Beende Rabatte … ${fertig} von ${ids.length}`); erg = (await api('/api/rabatt-ende', { itemIds: teil })).ergebnis; }
        else erg = teil.map(id => ({ itemId: id, ok: true, preis: rabattVon(id)?.alt }));
      } catch (e) { probleme.push(...teil.map(id => `<b>${titel(id)}</b>: ${esc(e.message)}`)); continue; }
      for (const e of erg) {
        if (!e.ok) { probleme.push(`<b>${titel(e.itemId)}</b>: ${esc(e.fehler)}`); continue; }
        const z = S.daten.artikel.find(x => x.id === e.itemId); if (z && e.preis) z.preis = e.preis;
        if (e.hinweis) probleme.push(`<b>${titel(e.itemId)}</b>: ${esc(e.hinweis)}`);
        rabattSetzen(e.itemId, null); fertig++;
      }
    }
    speichern(); rabattZeichnen(); rabattLaeuft = false;
    if (fertig) toast(fertig === 1 ? '✓ Rabatt beendet' : `✓ ${fertig} Rabatte beendet`);
    if (probleme.length) rabattProblem(fertig ? 'Bitte kurz prüfen' : 'Rabatt nicht beendet', probleme.join('<br><br>'));
  });
}
