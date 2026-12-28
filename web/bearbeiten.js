// ---------- Bestand → „Bearbeiten“: ein laufendes eBay-Angebot ändern ----------
// Titel, Preis, Stückzahl, Fotos, Merkmale, Beschreibung und Varianten. Zu eBay geht nur, was wirklich geändert wurde – und erst nach Bestätigung.
let bearb = null; // { id, laedt, fehler, alt, neu, beschrOffen } – bleibt beim Wechseln der Seite erhalten
const bzahl = w => Math.round(parseFloat(String(w).replace(',', '.')) * 100) / 100;
const PAKET = [['l', 'Länge', 'cm', 120], ['b', 'Breite', 'cm', 120], ['h', 'Höhe', 'cm', 120], ['g', 'Gewicht', 'g', 31500]];
const paketText = p => PAKET.every(([k]) => +p[k] > 0) ? `${p.l} × ${p.b} × ${p.h} cm, ${p.g} g` : 'keine Angabe';
const dienstName = c => ((bearb.dienste || []).find(v => v.code === c) || { name: c }).name;
const variName = v => v.werte.map(w => w.wert).join(' / ');
const variSchl = v => v.werte.map(w => w.wert.trim().toLowerCase()).join('|');

async function bearbeitenOeffnen(aid) {
  const los = () => { bearbVon = tab === 'bestand' && BLATT[offenesDetail] ? offenesDetail : null; offenesDetail = aid; tab = 'bestand'; zeichnen(); window.scrollTo(0, 0); };
  const dirty = bearb && bearb.neu && bearbAenderungen().text.length;
  if (dirty && bearb.id === aid) { los(); return toast('Deine angefangenen Änderungen sind noch da'); }
  if (dirty) return bestaetigen(`Bei „${esc(bearb.alt.titel)}“ gibt es noch nicht gespeicherte Änderungen. Verwerfen und den anderen Artikel öffnen?`, '', () => { bearb = null; los(); });
  bearb = null; los();
}
async function bearbLaden(a) {
  const B = bearb = { id: a.id, laedt: true };
  try {
    const d = live() ? await api('/api/bearbeiten-laden', { itemId: a.id })
      : { titel: a.titel, beschreibung: `<p>${esc(a.titel)}</p>`, preis: a.preis, menge: a.bestand, merkmale: [{ name: 'Marke', werte: ['Markenlos'] }], bilder: a.bild ? [a.bild] : [], versand: { kosten: 0, anzahl: 1, dienst: 'Demo_Kompakt', frei: true }, varNamen: [], varianten: [] };
    B.dienste = d.versand && d.versand.dienst ? await versandListeLaden().catch(() => []) : [];
    B.alt = { ...d, merkmale: d.merkmale.map(m => ({ ...m, text: m.werte.join('; ') })) };
    B.neu = { ...JSON.parse(JSON.stringify(B.alt)), preis: (+d.preis || 0).toFixed(2), menge: String(d.menge), bilder: d.bilder.map(url => ({ url })), paket: Object.fromEntries(PAKET.map(([k]) => [k, String((d.paket || {})[k] || '')])) };
    B.alt.paket = { ...B.neu.paket }; B.alt.porto = d.versand && typeof d.versand.kosten === 'number' ? d.versand.kosten : null; B.neu.porto = B.alt.porto === null ? '' : B.alt.porto.toFixed(2); B.alt.art = B.neu.art = (d.versand && d.versand.dienst) || '';
    B.neu.varianten.forEach(v => { v.preis = (+v.preis || 0).toFixed(2); v.menge = String(v.menge); });
  } catch (e) { B.fehler = e.message; }
  B.laedt = false;
  if (bearb === B && tab === 'bestand' && offenesDetail === a.id) bearbeitenSeite();
}
// Vergleicht alt und neu: was geht an eBay (daten), was steht in der Bestätigung (text), was fehlt noch (fehler)
function bearbAenderungen() {
  const { alt, neu } = bearb, daten = {}, text = [], fehler = [];
  const titel = neu.titel.replace(/\s+/g, ' ').trim();
  if (titel !== alt.titel) { daten.titel = titel; text.push('Titel: ' + titel); if (titel.length < 5) fehler.push('Titel mit mindestens 5 Zeichen'); }
  const preisOk = p => p >= 0.99 && p <= 100000, mengeOk = m => /^\d{1,5}$/.test(String(m).trim());
  if (!alt.varianten.length) {
    const p = bzahl(neu.preis);
    if (p !== alt.preis) { daten.preis = p; text.push(`Preis: ${euro(alt.preis)} → ${euro(p || 0)}`); if (!preisOk(p)) fehler.push('Preis ab 0,99 €'); }
    if (String(neu.menge).trim() !== String(alt.menge)) { daten.menge = +neu.menge; text.push(`Stückzahl: ${alt.menge} → ${neu.menge || '?'}`); if (!mengeOk(neu.menge)) fehler.push('Stückzahl'); }
  } else {
    const V = { geaendert: [], neu: [], weg: [] };
    neu.varianten.forEach((v, i) => {
      const o = alt.varianten[i], p = bzahl(v.preis);
      if (v.weg) { V.weg.push({ werte: v.werte }); text.push('Variante löschen: ' + variName(v)); return; }
      if (o && p === o.preis && String(v.menge).trim() === String(o.menge)) return;
      if (!preisOk(p)) fehler.push('Preis ab 0,99 € bei ' + variName(v));
      if (!mengeOk(v.menge)) fehler.push('Stückzahl bei ' + variName(v));
      if (!o) { V.neu.push({ werte: v.werte, preis: p, menge: +v.menge, sku: (v.sku || '').trim() }); text.push(`Neue Variante: ${variName(v)} (${euro(p || 0)}, ${v.menge} Stück)`); return; }
      const e = { werte: v.werte };
      if (p !== o.preis) e.preis = p;
      if (String(v.menge).trim() !== String(o.menge)) e.menge = +v.menge;
      V.geaendert.push(e);
      text.push(`${variName(v)}: ${[e.preis !== undefined ? `${euro(o.preis)} → ${euro(p || 0)}` : '', e.menge !== undefined ? `${o.menge} → ${v.menge} Stück` : ''].filter(Boolean).join(', ')}`);
    });
    if (V.geaendert.length + V.neu.length + V.weg.length) daten.varianten = V;
    if (!neu.varianten.some(v => !v.weg)) fehler.push('mindestens eine Variante muss bleiben');
  }
  if (PAKET.some(([k]) => String(neu.paket[k]).trim() !== alt.paket[k])) {
    daten.paket = Object.fromEntries(PAKET.map(([k]) => [k, +neu.paket[k]])); text.push(`Größe & Gewicht: ${paketText(alt.paket)} → ${paketText(neu.paket)}`);
    if (PAKET.some(([k]) => !/^\d+$/.test(String(neu.paket[k]).trim()) || !(+neu.paket[k] > 0))) fehler.push('Länge, Breite, Höhe und Gewicht (alle vier, ohne Komma)');
    else PAKET.forEach(([k, n, einheit, max]) => { if (+neu.paket[k] > max) fehler.push(`${n} höchstens ${max} ${einheit}`); });
  }
  if (neu.art !== alt.art) { daten.versandart = neu.art; text.push(`Versandart: ${dienstName(alt.art)} → ${dienstName(neu.art)}${alt.porto === 0 && bzahl(neu.porto) === 0 ? ' (für Käufer weiter kostenlos)' : ''}`); }
  if (alt.porto !== null && bzahl(neu.porto) !== alt.porto) {
    const p = bzahl(neu.porto); daten.versand = p; text.push(`Käufer zahlt Versand: ${euro(alt.porto)} → ${p >= 0 ? euro(p) : '?'}`);
    if (!(p >= 0 && p <= 200)) fehler.push('Versandpreis (0 = kostenlos)');
  }
  const bAlt = alt.bilder.join('\n'), bNeu = neu.bilder.map(b => b.url || '+').join('\n');
  if (bAlt !== bNeu) { daten.bilder = true; text.push(`Fotos: ${neu.bilder.length} Stück${neu.bilder.some(b => !b.url) ? ', davon ' + neu.bilder.filter(b => !b.url).length + ' neu' : ''}`); if (!neu.bilder.length) fehler.push('mindestens ein Foto'); }
  // Merkmale: eBay ersetzt immer die ganze Liste → unveränderte Werte genau so zurückgeben, wie sie kamen
  const m = neu.merkmale.filter(x => x.name.trim() && x.text.trim()).map(x => {
    const o = alt.merkmale.find(y => y.name === x.name);
    return { name: x.name.trim(), werte: o && o.text === x.text ? o.werte : x.text.split(';').map(t => t.trim()).filter(Boolean) };
  });
  if (JSON.stringify(m) !== JSON.stringify(alt.merkmale.map(x => ({ name: x.name, werte: x.werte })))) {
    daten.merkmale = m; text.push('Artikelmerkmale');
    const n = m.map(x => x.name.toLowerCase()), v = alt.varNamen.map(x => x.name.toLowerCase());
    if (new Set(n).size !== n.length) fehler.push('jedes Merkmal nur einmal');
    if (n.some(x => v.includes(x))) fehler.push('„' + alt.varNamen.map(x => x.name).join('“/„') + '“ gehört zu den Varianten, nicht zu den Merkmalen');
    if (m.some(x => x.werte.some(w => w.length > 65))) fehler.push('Merkmale mit höchstens 65 Zeichen je Wert');
  }
  if (neu.beschreibung !== alt.beschreibung) { daten.beschreibung = neu.beschreibung; text.push('Beschreibung'); if (!neu.beschreibung.replace(/<[^>]*>|&nbsp;/g, '').trim() && !/<img/i.test(neu.beschreibung)) fehler.push('Beschreibung'); }
  return { daten, text, fehler: [...new Set(fehler)] };
}

function bearbeitenSeite() {
  const a = S.daten.artikel.find(x => x.id === offenesDetail);
  if (!a) { offenesDetail = bearbVon; return bestand(); }
  if (!bearb || bearb.id !== a.id) bearbLaden(a);
  const B = bearb, N = B.neu, zurueck = '<button class="btn ghost klein" id="zurueck">‹ ' + (BLATT[bearbVon] || 'Bestand') + '</button>';
  if (!N) {
    $inhalt.innerHTML = `${zurueck}<h2>Artikel bearbeiten</h2><div class="karte">${B.fehler ? `<p>⚠️ Nicht geladen: ${esc(B.fehler)}</p><button class="btn klein" id="be-nochmal">Nochmal versuchen</button>` : '<div class="leer">Lade Angebot von eBay …</div>'}</div>`;
    document.getElementById('zurueck').onclick = () => { offenesDetail = bearbVon; zeichnen(); };
    const n = document.getElementById('be-nochmal'); if (n) n.onclick = () => { bearb = null; bearbeitenSeite(); };
    return;
  }
  const vari = B.alt.varianten.length > 0;
  const zahlFeld = (attr, wert, einheit, extra) => `<div class="mit-einheit"><input ${attr} type="number" min="0" ${extra} value="${esc(wert)}"><span>${einheit}</span></div>`;
  const masse = versandMasse().reduce((l, m) => { const o = l.find(x => PAKET.every(([k]) => x[k] === m[k])); if (o) { o.name += ' / ' + m.name; o.preise.push(m.preis); } else l.push({ ...m, preise: [m.preis] }); return l; }, []), istMass = m => PAKET.every(([k]) => +N.paket[k] === m[k]);
  $inhalt.innerHTML = `${zurueck}<h2>Artikel bearbeiten</h2>
    <p class="hinweis">Bei eBay ändert sich erst etwas, wenn du unten speicherst und bestätigst.</p>
    ${rabattVon(a.id) ? '<p class="hinweis">🏷️ Hier läuft gerade ein Rabatt. Änderst du jetzt den Preis, bleibt dein neuer Preis auch nach dem Rabatt.</p>' : ''}
    <div class="karte"><h3>Titel${vari ? '' : ', Preis & Stückzahl'}</h3>
      <label for="be-titel">Titel <span class="zaehlt" id="be-titel-z">${N.titel.length}/80</span></label>
      <textarea id="be-titel" maxlength="80" rows="2" style="min-height:64px">${esc(N.titel)}</textarea>
      <div class="zeile" style="margin-top:6px"><button type="button" class="btn ghost klein" id="be-ki">✨ KI-Vorschlag</button><span class="hinweis" id="be-tipp"></span></div>
      ${vari ? '' : `<div class="raster2"><div><label for="be-preis">Preis</label>${zahlFeld('id="be-preis"', N.preis, '€', 'step="0.01" inputmode="decimal"')}</div>
        <div><label for="be-menge">Auf Lager</label>${zahlFeld('id="be-menge"', N.menge, 'Stk.', 'step="1" inputmode="numeric"')}</div></div>`}</div>
    <div class="karte"><h3>📦 Größe & Gewicht</h3>
      <p class="hinweis" style="margin-top:0">Mit Verpackung. Tippe die Größe an, in die es passt.${vari ? ' Gilt für alle Varianten zusammen.' : ''}</p>
      <div class="be-masse">${masse.map((m, i) => `<button type="button" data-bemass="${i}"><b>${esc(m.name)}</b><span>${m.l} × ${m.b} × ${m.h} cm<br>bis ${m.g < 1000 ? m.g + ' g' : m.g / 1000 + ' kg'}</span><em>${m.preise.map(p => euro(p)).join(' / ')}</em></button>`).join('')}<button type="button" data-bemass="eigen"><b>✎ Eigene Maße</b><span>selbst eintragen</span></button></div>
      <div id="be-eigen" hidden><div class="raster2">${PAKET.map(([k, n, einheit, max]) => `<div><label for="be-p${k}">${n}</label>${zahlFeld(`id="be-p${k}" data-bep="${k}"`, N.paket[k], einheit, `max="${max}" step="1" inputmode="numeric"`)}</div>`).join('')}</div>
        <div id="be-passt" style="margin-top:10px"></div></div>
      ${!B.alt.art ? '' : !B.dienste.length ? '<p class="hinweis">Die Versandarten konnten nicht von eBay geladen werden. Öffne den Artikel später noch einmal.</p>' : `<div style="margin-top:12px"><label for="be-art">Versandart bei eBay</label>
        <select id="be-art">${(B.dienste.some(v => v.code === B.alt.art) ? B.dienste : [{ code: B.alt.art, name: B.alt.art }, ...B.dienste]).map(v => `<option value="${esc(v.code)}"${v.code === N.art ? ' selected' : ''}>${esc(v.name)}</option>`).join('')}</select>
        <p class="hinweis" id="be-arth">Wechselt mit, wenn du oben eine Größe antippst. Danach richtet sich, was du laut eBay für den Versand zahlst.</p></div>`}
      ${B.alt.porto === null ? '<p class="hinweis">Den Versandpreis für Käufer kannst du bei diesem Angebot nur direkt bei eBay ändern.</p>' : `<div style="margin-top:12px"><label for="be-porto">Käufer zahlt Versand</label>${zahlFeld('id="be-porto"', N.porto, '€', 'max="200" step="0.01" inputmode="decimal"')}
        <p class="hinweis">${B.alt.porto ? 'Tippst du oben eine Größe an, wird ihr Preis hier eingetragen.' : 'Der Versand ist hier kostenlos. Das bleibt so, bis du einen Preis einträgst.'}${B.alt.versand.anzahl > 1 ? ' Gilt für die erste Versandart im Angebot.' : ''}</p></div>`}
      <button type="button" class="btn gruen" id="be-psp" style="margin-top:12px;width:100%" hidden>${live() ? 'Bei eBay speichern …' : 'Speichern …'}</button></div>
    <div class="karte"><h3>🎨 Varianten</h3>${vari ? `
      ${N.varianten.map((v, i) => `<div class="be-vari${v.weg ? ' weg' : ''}"><div class="zeile" style="justify-content:space-between;flex-wrap:nowrap"><b>${esc(variName(v))}${B.alt.varianten[i] ? '' : ' <span class="tag gruen">neu</span>'}</b>
          <button type="button" class="btn klein ghost" data-bevweg="${i}">${v.weg ? 'Doch behalten' : 'Löschen'}</button></div>
        ${v.weg ? '<p class="hinweis" style="margin:4px 0 0">Wird beim Speichern gelöscht</p>' : `<div class="raster2">${zahlFeld(`data-bev="${i}" data-k="preis" aria-label="Preis"`, v.preis, '€', 'step="0.01" inputmode="decimal"')}${zahlFeld(`data-bev="${i}" data-k="menge" aria-label="Stück"`, v.menge, 'Stk.', 'step="1" inputmode="numeric"')}</div>`}</div>`).join('')}
      <h4 class="vari-h">+ Neue Variante</h4>
      <div class="raster2">${B.alt.varNamen.map((n, i) => `<div><label for="be-nw${i}">${esc(n.name)}</label><input id="be-nw${i}" maxlength="50" list="be-nl${i}" autocomplete="off"><datalist id="be-nl${i}">${n.werte.map(w => `<option value="${esc(w)}">`).join('')}</datalist></div>`).join('')}
        <div><label for="be-nsku">Art.-Nr. (optional)</label><input id="be-nsku" maxlength="50" autocomplete="off"></div></div>
      <button type="button" class="btn ghost klein" id="be-vneu" style="margin-top:8px">+ Hinzufügen</button>`
      : `<p style="margin-top:0">Dieses Angebot hat keine Varianten. eBay erlaubt nicht, sie bei einem laufenden Angebot nachträglich einzubauen.</p>
      <p class="hinweis">Die App macht daraus deshalb ein neues Angebot mit Varianten. Text, Merkmale und Fotos werden übernommen. Danach kannst du das alte beenden.</p>
      <button type="button" class="btn" id="be-umbau">Auf Varianten umstellen</button>`}</div>
    <div class="karte"><h3>Fotos</h3><div class="fotos">${N.bilder.map((b, i) => `<div class="foto"><img src="${esc(b.url || b.vorschau)}" alt="Foto ${i + 1}"><button type="button" data-beweg="${i}" title="Entfernen" aria-label="Foto ${i + 1} entfernen">✕</button>${i ? `<button type="button" class="be-vor" data-bevor="${i}" title="Als Hauptfoto" aria-label="Foto ${i + 1} als Hauptfoto">★</button>` : '<div class="erstes">Hauptfoto</div>'}</div>`).join('')}
      ${N.bilder.length < 24 ? '<label class="foto-neu"><b>+</b>Foto<input type="file" id="be-foto" accept="image/*" multiple hidden></label>' : ''}</div>
      <p class="hinweis">★ macht ein Foto zum Hauptfoto.${vari ? ' Die Fotos einzelner Varianten bleiben, wie sie sind.' : ''}</p></div>
    <div class="karte"><h3>Artikelmerkmale</h3><div class="raster2">${N.merkmale.map((m, i) => `<div><label for="be-m${i}">${esc(m.name)}</label><input id="be-m${i}" data-bem="${i}" value="${esc(m.text)}"></div>`).join('')}</div>
      <h4 class="vari-h">+ Neues Merkmal</h4><div class="raster2"><input id="be-mn" placeholder="Name, z. B. Farbe" maxlength="65"><input id="be-mw" placeholder="Wert, z. B. Schwarz" maxlength="65"></div>
      <button type="button" class="btn ghost klein" id="be-mneu" style="margin-top:8px">+ Hinzufügen</button>
      <p class="hinweis">Feld leer machen = Merkmal entfernen. Mehrere Werte mit ; trennen.</p></div>
    <div class="karte"><h3>Beschreibung</h3>${B.beschrOffen ? '<p class="hinweis" style="margin-top:0">Tippe in den Text und ändere ihn direkt.</p><iframe id="be-beschr" class="be-beschr" title="Beschreibung" sandbox="allow-same-origin"></iframe>'
      : `<button type="button" class="btn ghost" id="be-bauf">Beschreibung öffnen und ändern</button>`}</div>
    <div class="karte"><h3>Speichern</h3><div id="be-stand"></div>
      <div class="zeile rechts"><button type="button" class="btn ghost" id="be-verwerfen">Verwerfen</button><button type="button" class="btn gruen" id="be-speichern">${live() ? 'Bei eBay speichern …' : 'Speichern …'}</button></div></div>
    <p style="text-align:center"><button type="button" class="link-knopf rot-text" id="be-ende">Angebot bei eBay beenden …</button></p>`;
  document.getElementById('zurueck').onclick = () => { offenesDetail = bearbVon; zeichnen(); };
  const $ = i => document.getElementById(i), alle = (s, f) => $inhalt.querySelectorAll(s).forEach(f);
  const stand = () => {
    const { text, fehler } = bearbAenderungen();
    $('be-stand').innerHTML = `${text.length ? `<ul class="be-liste">${text.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '<p class="hinweis">Noch nichts geändert.</p>'}${fehler.length ? `<p class="rot-text">Bitte prüfen: ${fehler.map(esc).join(', ')}</p>` : ''}`;
    const ganz = PAKET.every(([k]) => +N.paket[k] > 0), v = ganz && versandPasst(N.paket);
    $('be-passt').innerHTML = !ganz ? '' : v ? `✅ Passt in: <b>${esc(v.name)}</b> · ${euro(v.preis)}` : '⚠️ Passt in keinen Versand aus deiner Preisliste.';
    const vor = B.eigen ? -1 : masse.findIndex(istMass), eigen = B.eigen || (vor < 0 && PAKET.some(([k]) => N.paket[k]));
    alle('[data-bemass]', b => { const an = b.dataset.bemass === 'eigen' ? eigen : +b.dataset.bemass === vor; b.classList.toggle('an', an); b.setAttribute('aria-pressed', an); });
    $('be-eigen').hidden = !eigen; $('be-psp').hidden = !PAKET.some(([k]) => N.paket[k] !== B.alt.paket[k]) && N.art === B.alt.art && (B.alt.porto === null || bzahl(N.porto) === B.alt.porto); $('be-psp').disabled = !text.length || !!fehler.length;
    $('be-speichern').disabled = !text.length || !!fehler.length; $('be-verwerfen').disabled = !text.length;
  };
  const feld = (el, ziel, k) => { if (el) el.oninput = () => { ziel[k] = el.value; stand(); }; };
  feld($('be-preis'), N, 'preis'); feld($('be-menge'), N, 'menge');
  $('be-titel').oninput = e => { N.titel = e.target.value; $('be-titel-z').textContent = N.titel.length + '/80'; stand(); };
  $('be-ki').onclick = async e => {
    const k = e.target; k.disabled = true; k.textContent = '✨ Überlegt …';
    try { const r = await titelKi({ ...a, titel: N.titel }); N.titel = r.titel; if (k.isConnected) { $('be-titel').value = r.titel; $('be-titel').oninput({ target: $('be-titel') }); $('be-tipp').textContent = r.tipp || ''; } }
    catch (err) { toast('KI-Vorschlag fehlgeschlagen: ' + err.message); }
    k.disabled = false; k.textContent = '✨ KI-Vorschlag';
  };
  feld($('be-porto'), N, 'porto'); if ($('be-art')) $('be-art').onchange = e => { N.art = e.target.value; stand(); };
  alle('[data-bep]', el => feld(el, N.paket, el.dataset.bep));
  alle('[data-bemass]', b => b.onclick = () => {
    const m = masse[b.dataset.bemass]; B.eigen = !m;
    if (m) PAKET.forEach(([k]) => { N.paket[k] = $('be-p' + k).value = String(m[k]); });
    if (m && B.alt.porto) N.porto = $('be-porto').value = m.preise[0].toFixed(2); // kostenloser Versand bleibt kostenlos
    if (m && $('be-art')) {
      const d = m.name.split(' / ').map(n => versandDienst(B.dienste, n)).find(Boolean);
      if (d) N.art = $('be-art').value = d.code;
      $('be-arth').textContent = d ? 'Passend zur Größe ausgewählt.' : `⚠️ „${m.name}“ habe ich bei eBay nicht gefunden. Bitte wähle die Versandart hier selbst aus.`;
    }
    stand();
  });
  $('be-psp').onclick = () => $('be-speichern').click();
  alle('[data-bev]', el => feld(el, N.varianten[+el.dataset.bev], el.dataset.k));
  alle('[data-bevweg]', b => b.onclick = () => { const i = +b.dataset.bevweg; if (B.alt.varianten[i]) N.varianten[i].weg = !N.varianten[i].weg; else N.varianten.splice(i, 1); bearbeitenSeite(); });
  if ($('be-vneu')) $('be-vneu').onclick = () => {
    const v = { werte: B.alt.varNamen.map((n, i) => ({ name: n.name, wert: $('be-nw' + i).value.replace(/\s+/g, ' ').trim() })), sku: $('be-nsku').value.trim() };
    if (v.werte.some(w => !w.wert)) return toast('Bitte ' + B.alt.varNamen.map(n => n.name).join(' und ') + ' ausfüllen');
    if (N.varianten.some(x => variSchl(x) === variSchl(v))) return toast('Diese Variante gibt es schon');
    if (v.sku && N.varianten.some(x => x.sku === v.sku)) return toast('Diese Art.-Nr. hat schon eine andere Variante');
    // gleiche Schreibweise wie bei den vorhandenen Werten verwenden
    v.werte.forEach((w, i) => { w.wert = B.alt.varNamen[i].werte.find(x => x.toLowerCase() === w.wert.toLowerCase()) || w.wert; });
    N.varianten.push({ ...v, preis: N.varianten[0].preis, menge: '1' }); bearbeitenSeite(); toast('Hinzugefügt – bitte Preis und Stückzahl prüfen');
  };
  if ($('be-umbau')) $('be-umbau').onclick = () => alsVorlage(a.id, true);
  alle('[data-beweg]', b => b.onclick = () => { N.bilder.splice(+b.dataset.beweg, 1); bearbeitenSeite(); });
  alle('[data-bevor]', b => b.onclick = () => { N.bilder.unshift(...N.bilder.splice(+b.dataset.bevor, 1)); bearbeitenSeite(); });
  if ($('be-foto')) $('be-foto').onchange = async e => {
    for (const d of [...e.target.files].slice(0, 24 - N.bilder.length)) { try { const f = await fotoLaden(d); N.bilder.push({ b64: f.b64, typ: f.typ, vorschau: f.vorschau }); } catch (err) { toast(err.message); } }
    if (bearb === B && tab === 'bestand' && offenesDetail === a.id) bearbeitenSeite();
  };
  alle('[data-bem]', el => feld(el, N.merkmale[+el.dataset.bem], 'text'));
  $('be-mneu').onclick = () => {
    const name = $('be-mn').value.trim(), text = $('be-mw').value.trim();
    if (!name || !text) return toast('Bitte Name und Wert eintragen');
    if (N.merkmale.some(m => m.name.toLowerCase() === name.toLowerCase())) return toast('Dieses Merkmal steht schon in der Liste');
    N.merkmale.push({ name, text }); bearbeitenSeite();
  };
  if ($('be-bauf')) $('be-bauf').onclick = () => { B.beschrOffen = true; bearbeitenSeite(); };
  // Beschreibung im abgeschotteten Rahmen (ohne Skripte): so bleibt die Gestaltung bei eBay erhalten
  const rahmen = $('be-beschr'); if (rahmen) {
    rahmen.onload = () => { const k = rahmen.contentDocument.body; k.contentEditable = 'true'; k.oninput = () => { N.beschreibung = k.innerHTML; stand(); }; };
    rahmen.srcdoc = '<!doctype html><html lang="de"><head><meta name="viewport" content="width=device-width"><style>body{font:16px/1.5 sans-serif;margin:12px;background:#fff;color:#111;overflow-wrap:anywhere;outline:none}img{max-width:100%}</style></head><body>' + N.beschreibung + '</body></html>';
  }
  $('be-verwerfen').onclick = () => bestaetigen('Alle Änderungen an diesem Artikel verwerfen?', '', () => { bearb = null; bearbeitenSeite(); });
  $('be-ende').onclick = () => angebotBeenden(a.id, a.titel);
  $('be-speichern').onclick = () => {
    const { text, fehler } = bearbAenderungen(); if (!text.length || fehler.length) return;
    bestaetigen(`Diese Änderungen jetzt <b>${live() ? 'bei eBay' : 'in der Demo'}</b> speichern?<ul class="be-liste">${text.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`, '', () => bearbSpeichern(a));
  };
  stand();
}

async function bearbSpeichern(a) {
  const B = bearb, { daten } = bearbAenderungen(), knopf = document.getElementById('be-speichern');
  if (knopf) { knopf.disabled = true; knopf.textContent = 'Speichert …'; }
  try {
    let r = {};
    if (live()) {
      if (daten.bilder) {
        for (const b of B.neu.bilder) if (!b.url) { toast('Lade Foto zu eBay …'); b.hoch = b.hoch || (await api('/api/bild', { b64: b.b64, typ: b.typ })).url; }
        daten.bilder = B.neu.bilder.map(b => b.url || b.hoch);
      }
      toast('Speichere bei eBay …');
      r = await api('/api/bearbeiten', { itemId: a.id, ...daten });
    }
    const ziel = S.daten.artikel.find(x => x.id === a.id) || a, rest = B.neu.varianten.filter(v => !v.weg);
    if (daten.titel) ziel.titel = daten.titel;
    if (daten.preis) ziel.preis = daten.preis;
    if (daten.menge !== undefined) ziel.bestand = daten.menge;
    if (daten.varianten) { ziel.preis = Math.min(...rest.map(v => bzahl(v.preis))); ziel.bestand = rest.reduce((s, v) => s + (+v.menge || 0), 0); }
    if (daten.bilder && B.neu.bilder[0].url) ziel.bild = B.neu.bilder[0].url;
    if (bearb === B) bearb = null;
    speichern(); pruefeBestand();
    if (tab === 'bestand' && offenesDetail === a.id) { offenesDetail = bearbVon; zeichnen(); }
    toast(live() ? '✓ Bei eBay gespeichert' : '✓ Gespeichert (Demo)');
    if ((r.offen || []).length) dialog(`<h3>⚠️ Bitte nachsehen</h3><p>eBay hat das Speichern bestätigt, zeigt aber noch den alten Wert bei: <b>${r.offen.map(esc).join(', ')}</b>.</p><p class="hinweis">Das kann ein paar Minuten dauern. Öffne den Artikel später noch einmal.${(r.hinweise || []).length ? '<br><br>Hinweis von eBay: ' + r.hinweise.map(esc).join('<br>') : ''}</p><div class="zeile rechts"><button class="btn" value="ok">OK</button></div>`);
    else if ((r.hinweise || []).length) dialog(`<h3>✓ Gespeichert</h3><p>eBay hat dazu einen Hinweis:</p><p class="hinweis">${r.hinweise.map(esc).join('<br>')}</p><div class="zeile rechts"><button class="btn" value="ok">OK</button></div>`);
  } catch (e) {
    if (tab === 'bestand' && offenesDetail === a.id) bearbeitenSeite();
    dialog(`<h3>Nicht gespeichert</h3><p>${esc(e.message)}</p><p class="hinweis">Deine Eingaben sind noch da.</p><div class="zeile rechts"><button class="btn" value="ok">OK</button></div>`);
  }
}

// Laufendes Angebot beenden – auch nach dem Umstellen auf Varianten
function angebotBeenden(aid, titel) {
  bestaetigen(`Dieses Angebot jetzt <b>${live() ? 'bei eBay' : 'in der Demo'} beenden</b>? Käufer können es danach nicht mehr kaufen.`, titel, async () => {
    try {
      if (live()) { toast('Beende Angebot …'); await api('/api/beenden', { itemId: aid }); }
      S.daten.artikel = S.daten.artikel.filter(x => x.id !== aid);
      if (bearb && bearb.id === aid) bearb = null;
      speichern(); pruefeBestand();
      if (offenesDetail === aid) offenesDetail = bearbVon;
      if (tab === 'bestand') zeichnen();
      toast('✓ Angebot beendet');
    } catch (e) { dialog(`<h3>Nicht beendet</h3><p>${esc(e.message)}</p><div class="zeile rechts"><button class="btn" value="ok">OK</button></div>`); }
  });
  setTimeout(() => { const k = document.querySelector('#dialog .btn.gruen'); if (k && document.querySelector('#dialog .blase')) k.textContent = 'Ja, beenden'; }, 60);
}
