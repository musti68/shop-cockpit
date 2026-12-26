// Shop-Cockpit – Mehrere Artikel auf einmal ändern, Angebot an alle Interessenten, Urlaubs-Modus
'use strict';

const mfWahl = new Set(), mfArtikel = () => S.daten.artikel.filter(a => mfWahl.has(a.id));
const mfStueck = n => n === 1 ? '1 Artikel' : n + ' Artikel';
const mfChips = (art, liste) => `<div class="rabatt-wahl">${liste.map(([v, t]) => `<button type="button" data-mf="${art}" data-w="${v}">${t}</button>`).join('')}</div>`;
const mfHaken = (a, an, unten, rechts) => `<label class="mf-zeile${an ? ' an' : ''}"><input type="checkbox" data-mfwahl="${esc(a.id)}" ${an ? 'checked' : ''}><i></i>${a.bild ? `<img src="${esc(a.bild)}" alt="" loading="lazy">` : '<span class="lu-leer">📦</span>'}<span class="lu-text"><span class="lu-titel">${esc(a.titel)}</span><small>${unten}</small></span>${rechts || ''}</label>`;
const mfBleibt = (a, p) => { const k = kosten(); return ekVon(a.sku) === null ? null : p - gebuehrVon({ preis: p, menge: 1, sku: a.sku, versandEin: 0 }, k) - ekVon(a.sku) - (k.verp[a.sku] !== undefined ? Number(k.verp[a.sku]) : k.verpackung) - k.versandProPaket; };

// Nacheinander bei eBay ändern: ein Fehler hält die anderen nicht auf und wird am Ende mit Namen gezeigt.
// tun() gibt bei Erfolg nichts zurück oder wirft den Grund. Ergebnis: Nummern der Artikel, die geklappt haben.
let mfLaeuft = false;
async function mfNacheinander(liste, was, tun) {
  if (mfLaeuft || rabattLaeuft) { toast('Einen Moment – die letzte Änderung läuft noch'); return null; }
  mfLaeuft = rabattLaeuft = true;
  const gut = [], schlecht = [];
  try {
    for (const a of liste) {
      if (live()) toast(`${was} … ${gut.length + schlecht.length + 1} von ${liste.length}`);
      try { await tun(a, S.daten.artikel.find(x => x.id === a.id) || a); gut.push(a.id); speichern(); }
      catch (e) { schlecht.push(`<b>${esc(a.titel)}</b>: ${esc(fehlerText(e))}`); }
    }
  } finally { mfLaeuft = rabattLaeuft = false; }
  if (gut.length) toast(`✓ ${was}: ${mfStueck(gut.length)} fertig`);
  if (schlecht.length) rabattProblem(`Bei ${mfStueck(schlecht.length)} hat es nicht geklappt`, schlecht.join('<br><br>'));
  return gut;
}
// Neuer Preis mit Prozent; auf ,99 nur, wenn es dabei in die gewünschte Richtung geht (sonst genau)
function mfNeuPreis(alt, prozent, rund) {
  const p = Math.round(alt * (100 + prozent)) / 100, r = Math.round((Math.round(p + 0.01) - 0.01) * 100) / 100;
  return rund && r >= 0.99 && (prozent > 0 ? r > alt : r < alt) ? r : p;
}
async function mfPreisSetzen(alt, a, prozent, rund) {
  if (live()) {
    const i = await api('/api/preise-laden', { itemId: a.id }), v = i.varianten || [];
    if (i.typ === 'Chinese') throw new Error('Bei Auktionen geht das nicht');
    // Hat sich der Preis bei eBay inzwischen geändert, wird nichts gesendet (sonst käme etwas anderes heraus als bestätigt)
    const kleinster = l => Math.min(...l.map(x => x.preis)), bekannt = (a.varianten || []).every(x => x.preis) ? a.varianten : null;
    const merken = l => l.forEach(x => { const z = (a.varianten || []).find(y => x.sku && y.sku === x.sku); if (z) z.preis = x.preis; });
    const ist = v.length ? kleinster(v) : i.preis;
    if (v.length) alt = bekannt?.length ? kleinster(bekannt) : ist;
    if (Math.abs(ist - alt) > 0.004) { a.preis = ist; merken(v); throw new Error(`Der Preis bei eBay ist jetzt ${euro(ist)} statt ${euro(alt)}. Bitte noch einmal prüfen.`); }
    const neu = v.map(x => ({ ...x, preis: mfNeuPreis(x.preis, prozent, rund) }));
    await api('/api/preis', v.length ? { itemId: a.id, varianten: neu } : { itemId: a.id, preis: mfNeuPreis(alt, prozent, rund) });
    if (v.length) { a.preis = kleinster(neu); merken(neu); return; }
  }
  a.preis = mfNeuPreis(alt, prozent, rund);
}

// ---------- Mehrere Artikel auf einmal ----------
function mehrfachSeite() {
  const l = bestandSortiert().filter(a => a.titel.toLowerCase().includes(bestandSuche.toLowerCase())), n = mfArtikel().length, alle = l.length && l.every(a => mfWahl.has(a.id));
  $inhalt.innerHTML = `<button class="btn ghost klein" id="zurueck">‹ Bestand</button><h2 style="margin-top:12px">Mehrere ändern</h2>
    <div class="suche"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input id="mf-suche" type="search" placeholder="Artikel suchen" value="${esc(bestandSuche)}" autocomplete="off"></div>
    <div class="zeile" style="justify-content:space-between;margin-bottom:4px"><span class="hinweis">Artikel antippen zum Auswählen</span><button class="btn klein ghost" id="mf-alle">${alle ? 'Keine' : 'Alle'} auswählen</button></div>
    <div class="mf-liste">${l.map(a => mfHaken(a, mfWahl.has(a.id), `${euro(a.preis)} · ${a.bestand} Stück${(a.varianten || []).length ? ` · ${a.varianten.length} Varianten` : ''}${rabattVon(a.id) ? ' · <span class="gruen-text">Rabatt läuft</span>' : ''}`)).join('') || '<div class="leer">Kein Artikel gefunden</div>'}</div>
    <div class="mf-leiste${n ? '' : ' hidden'}"><b>${mfStueck(n)} ausgewählt</b><div><button class="btn klein" id="mf-preis">💶 Preis</button><button class="btn klein" id="mf-rabatt">🏷️ Rabatt</button><button class="btn klein" id="mf-bestand">📦 Bestand</button></div></div>`;
  document.getElementById('zurueck').onclick = () => { mfWahl.clear(); offenesDetail = 'b:alle'; zeichnen(); };
  const s = document.getElementById('mf-suche'); s.oninput = () => { bestandSuche = s.value; mehrfachSeite(); const f = document.getElementById('mf-suche'); f.focus(); f.setSelectionRange(99, 99); };
  document.getElementById('mf-alle').onclick = () => { l.forEach(a => alle ? mfWahl.delete(a.id) : mfWahl.add(a.id)); mehrfachSeite(); };
  $inhalt.querySelectorAll('[data-mfwahl]').forEach(c => c.onchange = () => { c.checked ? mfWahl.add(c.dataset.mfwahl) : mfWahl.delete(c.dataset.mfwahl); mehrfachSeite(); });
  document.getElementById('mf-preis').onclick = () => mfDialog('preis'); document.getElementById('mf-rabatt').onclick = () => mfDialog('rabatt'); document.getElementById('mf-bestand').onclick = () => mfDialog('bestand');
}
function mfDialog(art) {
  const alleA = mfArtikel(), geht = alleA.filter(a => art === 'bestand' ? !(a.varianten || []).length : !rabattVon(a.id)), raus = alleA.length - geht.length;
  const w = { preis: { wie: 'p', wert: 5, rund: 1 }, rabatt: { wert: 10, tage: 3 }, bestand: { wie: 'dazu', wert: 10 } }[art];
  const kopf = { preis: '💶 Preise ändern', rabatt: '🏷️ Rabatt geben', bestand: '📦 Bestand ändern' }[art];
  const felder = art === 'preis' ? `<label>Wie viel?</label>${mfChips('wert', [[-10, '−10 %'], [-5, '−5 %'], [5, '+5 %'], [10, '+10 %'], ['eigen', 'Eigener']])}<div class="mit-einheit hidden" id="mf-eigen" style="margin-bottom:10px"><input type="number" min="-80" max="200" step="1" placeholder="z. B. 7 oder -7"><span>%</span></div><label>Runden?</label>${mfChips('rund', [[1, 'auf ,99 €'], [0, 'Genau']])}`
    : art === 'rabatt' ? `<label>Wie viel?</label>${mfChips('wert', [[5, '5 %'], [10, '10 %'], [15, '15 %'], [20, '20 %']])}<label>Wie lange?</label>${mfChips('tage', [[0, 'Bis ich beende'], [1, '1 Tag'], [3, '3 Tage'], [7, '7 Tage']])}`
    : `<label>Was tun?</label>${mfChips('wie', [['dazu', 'Dazurechnen'], ['neu', 'Auf Zahl setzen']])}<label id="mf-blabel">Stück</label><input id="mf-stk" type="number" min="0" inputmode="numeric" value="10">`;
  dialog(`<h3>${kopf}</h3>${felder}<div class="mf-vorher" id="mf-vor"></div>${raus ? `<p class="hinweis" style="margin:8px 0 0">${mfStueck(raus)} ${raus === 1 ? 'bleibt' : 'bleiben'} wie bisher: ${art === 'bestand' ? 'hat Varianten' : 'da läuft schon ein Rabatt'}.</p>` : ''}
    <div class="zeile rechts" style="margin-top:14px"><button class="btn ghost" value="nein" formnovalidate>Abbrechen</button><button class="btn gruen" value="ja" id="mf-los"></button></div>`,
  async () => {
    // Werte vom Moment der Bestätigung festhalten: genau das, was in der Übersicht stand
    const plan = geht.map(a => ({ id: a.id, titel: a.titel, alt: a.preis, neu: neu(a) })), { wert, tage, rund } = w;
    const gut = await mfNacheinander(plan, kopf.replace(/^\S+ /, ''), async (p, a) => {
      if (art === 'preis') return mfPreisSetzen(p.alt, a, wert, rund);
      if (art === 'bestand') { if (live()) await api('/api/bestand', { itemId: a.id, menge: p.neu }); a.bestand = p.neu; return; }
      const r = live() ? (await api('/api/rabatt', { itemId: a.id, prozent: wert, tage })).rabatt : { prozent: wert, bis: tage ? Date.now() + tage * 864e5 : 0, alt: p.alt, neu: p.neu, varianten: 0 };
      rabattSetzen(a.id, r); a.preis = r.neu;
    });
    if (!gut) return;
    gut.forEach(id => mfWahl.delete(id)); if (art === 'bestand') pruefeBestand();
    if (tab === 'bestand' && !bearbeitenOffen()) bestand();
  });
  const d = document.getElementById('dialog');
  const neu = a => { if (art === 'bestand') return w.wie === 'dazu' ? a.bestand + w.wert : w.wert; return art === 'rabatt' ? rabattPreis(a.preis, w.wert) : mfNeuPreis(a.preis, w.wert, w.rund); };
  const zeige = () => {
    d.querySelectorAll('[data-mf]').forEach(b => { const v = b.dataset.w; b.classList.toggle('an', b.dataset.mf === 'wert' && w.eigen ? v === 'eigen' : String(w[b.dataset.mf]) === v); });
    d.querySelector('#mf-eigen')?.classList.toggle('hidden', !w.eigen);
    const minus = art === 'bestand' ? [] : geht.filter(a => { const b = mfBleibt(a, neu(a)); return b !== null && b < 0; }), ok = geht.length && Number.isInteger(w.wert) && (art === 'bestand' ? w.wert >= (w.wie === 'dazu' ? 1 : 0) : art === 'preis' && (!w.wert || w.wert < -80 || w.wert > 200) ? false : geht.every(a => neu(a) >= 0.99));
    d.querySelector('#mf-los').disabled = !ok; d.querySelector('#mf-los').textContent = `${mfStueck(geht.length)} ändern`;
    d.querySelector('#mf-vor').innerHTML = !ok ? '<span class="hinweis">Bitte einen gültigen Wert eingeben.</span>' : geht.map(a => `<div><span>${esc(a.titel)}</span><span>${art !== 'bestand' && (a.varianten || []).length ? 'ab ' : ''}${art === 'bestand' ? `${a.bestand} → <b>${neu(a)}</b>` : `<s>${euro(a.preis)}</s> <b class="${minus.includes(a) ? 'rot-text' : ''}">${euro(neu(a))}</b>`}</span></div>`).join('') + (minus.length ? `<p class="rot-text" style="margin:8px 0 0">⚠️ Bei ${mfStueck(minus.length)} machst du damit Verlust (rot).</p>` : '');
  };
  d.querySelectorAll('[data-mf]').forEach(b => b.onclick = () => { const v = b.dataset.w; if (b.dataset.mf === 'wert') { w.eigen = v === 'eigen'; w.wert = w.eigen ? NaN : +v; } else w[b.dataset.mf] = isNaN(v) ? v : +v; zeige(); if (w.eigen) d.querySelector('#mf-eigen input').focus(); });
  const e = d.querySelector('#mf-eigen input'); if (e) e.oninput = () => { w.wert = Number(e.value) || NaN; zeige(); };
  const st = d.querySelector('#mf-stk'); if (st) st.oninput = () => { w.wert = st.value === '' ? NaN : Number(st.value); zeige(); };
  zeige();
}

// ---------- Angebot an alle Interessenten ----------
let iaAus = new Set(), iaProzent = 10;
function interessentenSeite() {
  const l = S.daten.artikel.filter(a => a.interessenten).sort((a, b) => (b.beobachter || 0) - (a.beobachter || 0)), an = l.filter(a => !iaAus.has(a.id));
  const text = document.getElementById('ia-text')?.value || '', neu = a => Math.round(a.preis * (100 - iaProzent)) / 100;
  $inhalt.innerHTML = `${zurueckKnopf()}<h2 style="margin-top:12px">Interessenten</h2>
    <div class="karte"><b>So viel Rabatt für alle</b><div style="margin-top:8px">${mfChips('ia', [[5, '5 %'], [10, '10 %'], [15, '15 %'], [20, '20 %']])}</div>
      <label for="ia-text">Nachricht (freiwillig)</label><textarea id="ia-text" rows="2" placeholder="z. B. Nur für kurze Zeit günstiger!">${esc(text)}</textarea></div>
    <div class="mf-liste">${l.map(a => { const b = mfBleibt(a, neu(a)); return mfHaken(a, !iaAus.has(a.id), `★ ${a.beobachter || 0} beobachten${b === null ? '' : b < 0 ? ` · <span class="rot-text">${euro(-b)} Verlust</span>` : ` · dir bleiben ${euro(b)}`}`, `<span class="mf-preis"><s>${euro(a.preis)}</s><b>${euro(neu(a))}</b></span>`); }).join('') || '<div class="karte"><div class="leer">Gerade gibt es keine Interessenten</div></div>'}</div>
    <p class="hinweis">Das Angebot geht an alle, die den Artikel beobachten oder im Warenkorb haben, und gilt 2 Tage. Dein normaler Preis bleibt gleich.</p>
    <button class="btn gruen" id="ia-los" style="width:100%" ${an.length ? '' : 'disabled'}>💌 Für ${mfStueck(an.length)} senden</button>`;
  zurueckVerbinden();
  $inhalt.querySelectorAll('[data-mf=ia]').forEach(b => { b.classList.toggle('an', +b.dataset.w === iaProzent); b.onclick = () => { iaProzent = +b.dataset.w; interessentenSeite(); }; });
  $inhalt.querySelectorAll('[data-mfwahl]').forEach(c => c.onchange = () => { c.checked ? iaAus.delete(c.dataset.mfwahl) : iaAus.add(c.dataset.mfwahl); interessentenSeite(); });
  document.getElementById('ia-los').onclick = () => { const nachricht = document.getElementById('ia-text').value.trim(); bestaetigen(`<b>${iaProzent} % Rabatt</b> an die Interessenten von <b>${mfStueck(an.length)}</b> senden?`, nachricht, async () => {
    const prozent = iaProzent, text = nachricht;
    const gut = await mfNacheinander(an.map(a => ({ id: a.id, titel: a.titel })), 'Angebote senden', async (p, a) => { if (live()) await api('/api/interessenten-angebot', { itemId: a.id, prozent, text }); a.interessenten = false; });
    if (gut && tab === 'uebersicht') { if (!S.daten.artikel.some(a => a.interessenten)) offenesDetail = null; zeichnen(); }
  }); };
}

// ---------- Urlaubs-Modus ----------
// Liegt beim Server unter „automatik“ (für Erinnerung und vorbereitete Antworten) und gilt damit auf allen Geräten.
let urlFrisch = 0;
function urlaubSetzen(u) { S.einst.urlaub = u; urlFrisch = Date.now(); speichern(); nachreichen('/api/automatik', { urlaub: u }); }
function urlaubAbgleich(w) {
  if (!w || !('urlaub' in w) || Date.now() - urlFrisch < 90e3 || (syncS().warte || []).some(x => x.body && 'urlaub' in x.body)) return;
  S.einst.urlaub = w.urlaub;
}
const urlOffen = () => S.daten.verkaeufe.filter(v => v.status === 'bezahlt').length;
const urlFertig = u => [...new Set([...(u.erledigt || []), ...(urlOffen() ? [] : ['pakete'])])];
const urlaub = () => { const u = S.einst.urlaub; return u && ideenTage(u.bis, Date.now()) >= 0 ? u : null; };
const urlTag = (d, lang) => new Date(d + 'T12:00').toLocaleDateString('de-DE', { day: 'numeric', month: lang ? 'long' : 'short' }), urlIso = n => { const d = plusTage(new Date(), n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const urlText = u => `Hallo,\n\nvielen Dank für Ihre Nachricht. Wir sind vom ${urlTag(u.von, 1)} bis ${urlTag(u.bis, 1)} im Urlaub. Danach melden wir uns schnell bei Ihnen und verschicken alle Bestellungen.\n\n${unterschrift()}`;
function urlaubLeiste() {
  const u = urlaub(); if (!u) return ''; const n = ideenTage(u.von, Date.now()), r = ideenTage(u.bis, Date.now());
  return `<button type="button" class="url-leiste" data-url>🏖️ <span><b>${n > 0 ? `Urlaub ${inTagen(n)}` : 'Schönen Urlaub, Boss!'}</b><small>${n > 0 ? `${urlFertig(u).length} von 3 Sachen erledigt` : `noch ${r} ${r === 1 ? 'Tag' : 'Tage'}`}</small></span><i>›</i></button>`;
}
function urlaubSeite() {
  const u = urlaub(), offen = urlOffen(), ja = u ? urlFertig(u) : [];
  const punkt = (k, titel, text, knopf) => `<div class="url-punkt${ja.includes(k) ? ' fertig' : ''}"><button type="button" class="url-haken" data-urlok="${k}" aria-label="Erledigt">${ja.includes(k) ? '✓' : ''}</button><div><b>${titel}</b><p>${text}</p>${knopf}</div></div>`;
  $inhalt.innerHTML = `${mehrKopf('Urlaubs-Modus')}
    <div class="karte"><h3>🏖️ Wann bist du weg?</h3><div class="url-datum"><div><label for="url-von">Von</label><input type="date" id="url-von" value="${u?.von || urlIso(7)}"></div><div><label for="url-bis">Bis</label><input type="date" id="url-bis" value="${u?.bis || urlIso(14)}"></div></div>
      <button class="btn" id="url-ok" style="width:100%;margin-top:12px">${u ? 'Datum ändern' : 'Urlaub eintragen'}</button></div>
    ${u ? `<div class="karte"><h3>Vor dem Urlaub</h3>
      ${punkt('ebay', 'Bei eBay abwesend melden', 'Dort wählst du: Verkäufe pausieren oder mit längerer Lieferzeit weiterlaufen lassen.', '<a class="btn klein" href="https://ebay.de/vac/timeaway" target="_blank" rel="noopener">Bei eBay öffnen ↗</a>')}
      ${punkt('text', 'Automatische Antwort einrichten', 'Auf derselben eBay-Seite. Der Text ist schon fertig.', '<button class="btn klein" id="url-kopie">Text kopieren</button>')}
      ${punkt('pakete', 'Offene Pakete verschicken', offen ? `Noch <b>${offen} ${offen === 1 ? 'Bestellung' : 'Bestellungen'}</b> offen.` : 'Alles verschickt ✓', offen ? '<button class="btn klein ghost" id="url-pakete">Ansehen</button>' : '')}</div>
    <div class="karte"><h3>Das macht die App</h3>${schalterZeile('url-ki', u.ki !== false, 'Antworten mit Urlaub', 'Vorbereitete Antworten nennen dein Rückkehr-Datum')}<div style="height:12px"></div>${schalterZeile('url-erinnern', u.erinnern !== false, 'Erinnern', '3 Tage vorher und am letzten Tag eine Meldung aufs Handy')}</div>
    <button class="btn ghost" id="url-weg" style="width:100%">Urlaub löschen</button>` : '<p class="hinweis">Danach zeigt dir die App Schritt für Schritt, was vor dem Urlaub zu tun ist.</p>'}`;
  const setze = x => { urlaubSetzen(x); zeichnen(); }, el = i => document.getElementById(i);
  el('url-ok').onclick = () => { const von = el('url-von').value, bis = el('url-bis').value; if (!von || !bis || bis < von || bis < urlIso(0)) return toast('Bitte prüfe das Datum'); if (u && u.von === von && u.bis === bis) return toast('Keine Änderung'); setze({ ki: u?.ki !== false, erinnern: u?.erinnern !== false, von, bis, erledigt: [] }); toast(u ? '✓ Geändert – bitte auch bei eBay ändern' : '✓ Urlaub eingetragen'); };
  if (!u) return;
  $inhalt.querySelectorAll('[data-urlok]').forEach(b => b.onclick = () => { const k = b.dataset.urlok, l = u.erledigt || []; setze({ ...u, erledigt: l.includes(k) ? l.filter(x => x !== k) : [...l, k] }); });
  el('url-kopie').onclick = async () => { try { await navigator.clipboard.writeText(urlText(u)); toast('✓ Text kopiert'); } catch { dialog(`<h3>Text zum Kopieren</h3><textarea rows="8">${esc(urlText(u))}</textarea><div class="zeile rechts"><button class="btn" value="ok">Fertig</button></div>`); } };
  if (el('url-pakete')) el('url-pakete').onclick = () => { tab = 'uebersicht'; offenesDetail = 'versand'; zeichnen(); scrollTo(0, 0); };
  el('url-ki').onchange = e => urlaubSetzen({ ...urlaub(), ki: e.target.checked }); el('url-erinnern').onchange = e => urlaubSetzen({ ...urlaub(), erinnern: e.target.checked });
  el('url-weg').onclick = () => bestaetigen('Urlaub in der App löschen? Bei eBay musst du die Abwesenheit selbst beenden.', '', () => setze(null));
}
