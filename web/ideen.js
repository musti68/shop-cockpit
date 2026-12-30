// Shop-Cockpit – Preis-Wächter, Saison-Kalender, Verkäufer-Status, Gutscheine
'use strict';

const ideenTage = (a, b) => Math.round((new Date(a).setHours(12, 0, 0, 0) - new Date(b).setHours(12, 0, 0, 0)) / 864e5);
const inTagen = n => n === 0 ? 'heute' : n === 1 ? 'morgen' : n < 21 ? `in ${n} Tagen` : `in ${Math.round(n / 7)} Wochen`;
const schalterZeile = (id_, an, text, klein) => `<label class="id-schalter"><span><b>${text}</b><small>${klein}</small></span><input type="checkbox" id="${id_}" ${an ? 'checked' : ''}></label>`;

// Einstellungen, die der Worker für seine Meldungen braucht: bei jeder Änderung hinschicken, beim Laden vom Server übernehmen (gilt für alle Geräte)
const waechterSenden = () => nachreichen('/api/automatik', { preisWaechter: waechter(), saisonMeldung: S.einst.saisonMeldung !== false, saisonWochen: saisonWochen() });
function waechterAbgleich(d) {
  const w = d.waechter; delete d.waechter; if (d.kiKosten) S.kiKosten = d.kiKosten; delete d.kiKosten;
  if (typeof w?.kiHintergrund === 'boolean' && Date.now() - (S.einst.kiHinterZeit || 0) > 9e4 && !(syncS().warte || []).some(x => x.body && 'kiHintergrund' in x.body)) S.einst.kiHintergrund = w.kiHintergrund;
  urlaubAbgleich(w);
  if (!w || (syncS().warte || []).some(x => x.body && x.body.preisWaechter)) return; // eigene Änderung ist noch unterwegs
  if (w.preisWaechter) S.einst.preisWaechter = w.preisWaechter;
  if (typeof w.saisonMeldung === 'boolean') S.einst.saisonMeldung = w.saisonMeldung;
  if (w.saisonWochen) S.einst.saisonWochen = w.saisonWochen;
}

// ---------- 1. Preis-Wächter (oben im Preis-Assistenten): wer bietet Ähnliches billiger an? ----------
const waechter = () => S.einst.preisWaechter || (S.einst.preisWaechter = { an: false, ab: 5 });
function waechterTreffer() {
  const ab = waechter().ab;
  return (preisErg || []).map(e => {
    const a = S.daten.artikel.find(x => x.id === e.id), g = (e.guenstigste || [])[0];
    if (!a || !g || !e.median || e.anzahl < 3) return null;
    const eigen = a.preis + (e.eigenerVersand || 0), weniger = (1 - g.gesamt / eigen) * 100;
    return weniger >= ab ? { a, g, eigen, weniger: Math.round(weniger) } : null;
  }).filter(Boolean).sort((x, y) => y.weniger - x.weniger);
}
function waechterKarte() {
  const w = waechter(), l = w.an ? waechterTreffer() : [];
  return `<div class="karte" id="pw-karte">${schalterZeile('pw-an', w.an, '🔔 Preis-Wächter', 'Meldung, sobald jemand Ähnliches billiger anbietet')}
    ${w.an ? `<div class="id-reihe"><span class="hinweis">Melden ab</span>${[5, 10, 20].map(p => `<button class="markt-chip ${w.ab === p ? 'an' : ''}" data-pwab="${p}">${p} % billiger</button>`).join('')}</div>
      ${l.length ? `<div class="id-liste">${l.slice(0, 3).map(({ a, g, eigen, weniger }) => `<a class="id-zeile" href="${esc(g.link)}" target="_blank" rel="noopener"><span><b>${esc(a.titel)}</b><small>${esc(g.verkaeufer)}: <b>${euro(g.gesamt)}</b> · du: ${euro(eigen)}</small></span><span class="tag rot">−${weniger} %</span></a>`).join('')}</div>${l.length > 3 ? `<p class="hinweis" style="margin:8px 0 0">und ${l.length - 3} weitere, siehe unten</p>` : ''}`
        : preisLaedt ? '' : '<p class="hinweis" style="margin:10px 0 0">Gerade ist niemand deutlich billiger ✓</p>'}
      <p class="hinweis" style="margin:10px 0 0">Preise mit Versand. Deine Preise ändert der Wächter nie von selbst.</p>` : ''}</div>`;
}
function waechterVerbinden() {
  const s = document.getElementById('pw-an'); if (!s) return;
  s.onchange = () => { waechter().an = s.checked; speichern(); waechterSenden(); zeichnen(); };
  $inhalt.querySelectorAll('[data-pwab]').forEach(b => b.onclick = () => { waechter().ab = +b.dataset.pwab; speichern(); waechterSenden(); zeichnen(); });
}

// ---------- 2. Saison-Kalender ----------
function ostern(j) { const a = j % 19, b = Math.floor(j / 100), c = j % 100, d = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30,
  e = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - d - c % 4) % 7, f = d + e - 7 * Math.floor((a + 11 * d + 22 * e) / 451) + 114; return new Date(j, Math.floor(f / 31) - 1, f % 31 + 1); }
// Chinesisches Neujahr folgt dem Mondkalender – feste Liste
const CHINA_NEUJAHR = { 2027: [1, 6], 2028: [0, 26], 2029: [1, 13], 2030: [1, 3] };
const plusTage = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
function saisonTermine() {
  const j0 = new Date().getFullYear(), l = [];
  for (const j of [j0, j0 + 1]) {
    const o = ostern(j), mai1 = new Date(j, 4, 1), nov1 = new Date(j, 10, 1);
    const donnerstag4 = plusTage(nov1, (4 - nov1.getDay() + 7) % 7 + 21);
    l.push(['💝', 'Valentinstag', new Date(j, 1, 14), 'Geschenk Paar'], ['🎭', 'Karneval', plusTage(o, -48), 'Kostüm Zubehör'], ['🐣', 'Ostern', o, 'Ostern Deko'],
      ['💐', 'Muttertag', plusTage(mai1, (7 - mai1.getDay()) % 7 + 7), 'Geschenk Mama'], ['☀️', 'Sommer & Urlaub', new Date(j, 5, 21), 'Reise Zubehör'],
      ['🎃', 'Halloween', new Date(j, 9, 31), 'Halloween Deko'], ['🛍️', 'Black Friday', plusTage(donnerstag4, 1), 'Technik Zubehör'], ['🎄', 'Weihnachten', new Date(j, 11, 24), 'Weihnachten Geschenk']);
    if (CHINA_NEUJAHR[j]) l.push(['🏮', 'Chinesisches Neujahr', new Date(j, ...CHINA_NEUJAHR[j]), '']);
  }
  const heute_ = plusTage(new Date(), 0);
  return l.map(([bild, name, tag, suche]) => ({ bild, name, tag, suche, china: !suche })).filter(t => t.tag >= heute_ && ideenTage(t.tag, heute_) <= 330).sort((a, b) => a.tag - b.tag);
}
// Bestellen bis: 3 Wochen vorher soll die Ware im Shop sein, davor die Lieferzeit. Chinesisches Neujahr: Werke stehen etwa 2 Wochen vorher still.
const saisonWochen = () => S.einst.saisonWochen || 6;
const bestellenBis = t => plusTage(t.tag, t.china ? -14 : -21 - saisonWochen() * 7);
function saisonSeite() {
  const w = saisonWochen(), kurz = d => d.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' });
  const l = saisonTermine().map(t => { const n = ideenTage(bestellenBis(t), new Date()); return { ...t, n, art: n < 0 ? 'spaet' : n <= 35 ? 'jetzt' : 'ruhig' }; });
  $inhalt.innerHTML = `${mehrKopf('Saison-Kalender')}
    <div class="karte"><b>So lange braucht deine Ware</b><div class="id-reihe">${[[2, '2 Wochen'], [4, '4 Wochen'], [6, '6 Wochen'], [10, '10 Wochen']].map(([n, t]) => `<button class="markt-chip ${w === n ? 'an' : ''}" data-sw="${n}">${t}</button>`).join('')}</div>
      <div style="margin-top:12px">${schalterZeile('sk-an', S.einst.saisonMeldung !== false, 'Erinnern', 'Meldung aufs Handy, 1 Woche vor dem Bestelltag')}</div></div>
    ${l.map(t => `<div class="karte sk-karte ${t.art}"><span class="sk-bild">${t.bild}</span><div class="sk-text"><div class="ziel-kopf"><b>${t.name}</b><span class="hinweis">${kurz(t.tag)}</span></div>
      <p>${t.china ? (t.n < 0 ? '<b class="rot-text">Viele Werke haben jetzt zu</b>' : `<b class="${t.art === 'jetzt' ? 'gelb-text' : ''}">Vorher bestellen, bis ${kurz(bestellenBis(t))}</b>`) + '<br><small class="hinweis">In China stehen dann viele Werke 2 bis 4 Wochen still.</small>'
        : t.art === 'spaet' ? `<b class="rot-text">Mit ${w} Wochen Lieferzeit zu spät</b><br><small class="hinweis">Nur noch mit Express oder Ware aus Deutschland</small>`
        : `<b class="${t.art === 'jetzt' ? 'gelb-text' : ''}">Bestellen bis ${kurz(bestellenBis(t))}</b> <span class="hinweis">· ${inTagen(t.n)}</span>`}</p>
      ${t.suche && t.art !== 'ruhig' ? `<button class="btn klein ghost" data-skidee="${esc(t.suche)}">Was lief bei eBay gut?</button>` : ''}</div></div>`).join('')}
    <p class="hinweis">Gerechnet so, dass die Ware 3 Wochen vor dem Fest in deinem Shop ist.</p>`;
  $inhalt.querySelectorAll('[data-sw]').forEach(b => b.onclick = () => { S.einst.saisonWochen = +b.dataset.sw; speichern(); waechterSenden(); zeichnen(); });
  $inhalt.querySelectorAll('[data-skidee]').forEach(b => b.onclick = () => { tab = 'markt'; zeichnen(); window.scrollTo(0, 0); marktLaden(b.dataset.skidee); });
  document.getElementById('sk-an').onchange = e => { S.einst.saisonMeldung = e.target.checked; speichern(); waechterSenden(); };
}

// ---------- 3. Verkäufer-Status (Kachel in der Übersicht + Seite) ----------
const STATUS_STUFE = { TOP_RATED: ['Top', 'gruen', 'Verkäufer mit Top-Bewertung', 'Besser geht es nicht. Weiter so, Boss!'], ABOVE_STANDARD: ['Gut', 'gruen', 'Überdurchschnittlich', 'Du erfüllst alles, was eBay verlangt.'], BELOW_STANDARD: ['Achtung', 'rot', 'Unterdurchschnittlich', 'eBay kann dein Konto einschränken und höhere Gebühren nehmen.'] };
let vStatus = null, vStatusFehler = null, vStatusLaeuft = false, vStatusGeladen = 0;
async function statusLaden(neu) {
  if (!live() || vStatusLaeuft || (!neu && Date.now() - vStatusGeladen < 36e5)) return;
  vStatusLaeuft = true; vStatusGeladen = Date.now();
  try { vStatus = await api('/api/verkaeufer-status' + (neu ? '?neu=1' : '')); vStatusFehler = null; } catch (e) { vStatusFehler = e.message; }
  vStatusLaeuft = false;
  const k = document.getElementById('vs-kachel'); if (k) k.innerHTML = statusKachelInhalt();
  if (offenesDetail === 'vstatus' && tab === 'uebersicht') statusDetail();
}
const statusDemo = () => ({ stufe: 'ABOVE_STANDARD', prognose: 'TOP_RATED', werte: [
  { key: 'DEFECTIVE_TRANSACTION_RATE', name: 'Mängel', text: 'z. B. von dir abgebrochene Verkäufe', wert: 0.3, grenze: 2 }, { key: 'CLAIMS_SAF_RATE', name: 'Ungelöste Fälle', text: 'eBay musste für den Käufer entscheiden', wert: 0, grenze: 0.3 }, { key: 'SHIPPING_MISS_RATE', name: 'Zu spät verschickt', text: 'nach deiner Versandfrist', wert: 2.4, grenze: 3 }] });
// Ab wann schlecht, gut, perfekt – laut eBay-„Grundsatz zu Verkäuferstandards“ (ebay.de, Stand Dezember 2026). top/gut = Obergrenze in %
const STATUS_GRENZEN = {
  DEFECTIVE_TRANSACTION_RATE: { top: 0.5, gut: 2, texte: ['über 2 %', 'bis 2 %', 'bis 0,5 %'], info: 'Schlecht erst, wenn mehr als 4 Käufer betroffen sind. Perfekt nur bei höchstens 3 Käufern.' },
  CLAIMS_SAF_RATE: { top: 0.3, gut: 0.3, texte: ['über 0,3 %', 'bis 0,3 %', 'bis 0,3 %'], info: 'Bis zu 2 Fälle sind immer erlaubt.' },
  SHIPPING_MISS_RATE: { top: 3, gut: Infinity, texte: ['gibt es nicht', 'über 3 %', 'bis 3 %'], info: 'Bis zu 5 späte Pakete sind immer erlaubt. Zu spät allein macht den Status nicht schlecht.' },
};
// 0 schlecht, 1 gut, 2 perfekt: zuerst eBays eigene Einstufung (kennt auch die Zahl der Käufer und Fälle), sonst nach Prozent
const statusZone = w => { const g = STATUS_GRENZEN[w.key], n = { BELOW_STANDARD: 0, ABOVE_STANDARD: 1, TOP_RATED: 2 }[w.stufe] ?? (w.schlecht ? 0 : w.wert <= g.top ? 2 : w.wert <= g.gut || w.schlecht === false ? 1 : 0);
  return n === 1 && g.top === g.gut ? 2 : n === 0 && g.gut === Infinity ? 1 : n; };
const statusStufen = w => !STATUS_GRENZEN[w.key] ? '' : `<div class="vs-stufen">${['Schlecht', 'Gut', 'Perfekt'].map((n, i) => { const an = i === statusZone(w); return `<div class="vs-s${i}${an ? ' an' : ''}"><b>${n}</b><span>${STATUS_GRENZEN[w.key].texte[i]}</span>${an ? '<em>du</em>' : ''}</div>`; }).join('')}</div><small class="hinweis">${STATUS_GRENZEN[w.key].info}</small>`;
const statusHolen = () => vStatus || (vStatus = live() ? null : statusDemo());
const wertFarbe = w => w.schlecht || (w.schlecht === undefined && w.wert > w.grenze) ? 'rot' : w.wert > w.grenze ? 'gelb' : w.wert >= w.grenze * 0.7 && w.wert > 0 ? 'gelb' : 'gruen';
const statusKachel = () => `<button class="kachel" id="vs-kachel" data-detail="vstatus">${statusKachelInhalt()}</button>`;
function statusKachelInhalt() {
  const s = statusHolen(), st = s && STATUS_STUFE[s.stufe], eng = s ? s.werte.filter(w => wertFarbe(w) !== 'gruen').length : 0;
  if (!s && vStatusFehler) return '<div class="lbl">Verkäufer-Status</div><div class="wert">–</div><div class="lbl">nicht geladen</div>';
  return `<div class="lbl">Verkäufer-Status</div><div class="wert">${st ? `<i class="vs-punkt" style="background:var(--${st[1] === 'rot' ? 'rot' : eng ? 'gelb' : 'gruen'})"></i>${st[0]}` : s ? '–' : '…'}</div><div class="lbl">${s && !st ? 'noch keiner' : st ? (eng ? `${eng} ${eng === 1 ? 'Wert ist' : 'Werte sind'} knapp` : 'alles im grünen Bereich') : 'wird geladen'}</div>`;
}
function statusDetail() {
  const s = statusHolen(), z = n => String(n).replace('.', ',') + '\u00a0%';
  statusLaden();
  const leer = !s ? (vStatusFehler ? `<p class="rot-text" style="margin:0 0 10px">${esc(vStatusFehler)}</p><button class="btn klein ghost" id="vs-neu">Nochmal versuchen</button>` : geruest('Lade …', 2)) : !STATUS_STUFE[s.stufe] ? 'eBay hat für dein Konto noch keinen Status berechnet.' : '';
  if (leer) {
    $inhalt.innerHTML = `${zurueckKnopf()}<h2 style="margin-top:12px">Verkäufer-Status</h2><div class="karte">${leer}</div>`;
    const n = document.getElementById('vs-neu'); if (n) n.onclick = () => { vStatusFehler = null; statusLaden(true); statusDetail(); };
    return zurueckVerbinden();
  }
  const st = STATUS_STUFE[s.stufe], pr = STATUS_STUFE[s.prognose] || st, jetzt = new Date(), naechste = new Date(jetzt.getFullYear(), jetzt.getMonth() + (jetzt.getDate() >= 20 ? 1 : 0), 20);
  $inhalt.innerHTML = `${zurueckKnopf()}<h2 style="margin-top:12px">Verkäufer-Status</h2>
    <div class="karte"><div class="hinweis">Aktuell bei eBay · <b>${{ TOP_RATED: 'Perfekt', ABOVE_STANDARD: 'Gut', BELOW_STANDARD: 'Schlecht' }[s.stufe]}</b></div><div class="eg-gross ${st[1]}-text" style="font-size:26px">${st[2]}</div><p style="margin:4px 0 0">${st[3]}</p>
      <p class="vs-prognose">${pr === st ? 'Voraussichtlich bleibt das' : `Voraussichtlich dann: <b class="${pr[1]}-text">${pr[2]}</b>`}<br><small class="hinweis">nächste Prüfung am ${naechste.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })}</small></p></div>
    ${s.werte.length ? '<div class="karte"><h3>Woran eBay dich misst</h3>' : ''}${s.werte.map(w => { const f = wertFarbe(w); return `<div class="vs-wert"><div class="ziel-kopf"><b>${w.name}</b><b class="${f}-text">${z(w.wert)}</b></div>
      <div class="vs-balken"><i style="width:${Math.max(2, Math.min(100, w.wert / w.grenze * 100))}%;background:var(--${f})"></i></div><small class="hinweis">${w.text}${STATUS_GRENZEN[w.key] ? '' : ' · Grenze ' + z(w.grenze)}${f === 'gelb' ? ' · <b class="gelb-text">wird knapp</b>' : ''}</small>${statusStufen(w)}</div>`; }).join('')}${s.werte.length ? '</div>' : ''}
    <div class="karte"><h3>⭐ So wird dein Status perfekt</h3><p style="margin:0 0 6px">Alle drei Werte müssen auf „Perfekt“ stehen. Außerdem verlangt eBay:</p>
      <ul class="vs-liste"><li>gewerblich angemeldet, Konto mindestens 90 Tage alt</li><li>in 12 Monaten mindestens 100 Verkäufe und 1.000 € Umsatz (Käufer aus Deutschland, Österreich, Schweiz)</li></ul>
      <p class="hinweis" style="margin-bottom:0">Schlecht wird dein Status, sobald Mängel oder ungelöste Fälle auf „Schlecht“ stehen. eBay prüft immer am 20. des Monats.</p></div>
    <p class="hinweis">Kommt direkt von eBay, nur zum Ansehen. Wird ein Wert knapp, bekommst du eine Meldung.</p>`;
  zurueckVerbinden();
}

// ---------- 4. Gutscheine ----------
let gsListe = null, gsFehler = null, gsLaedt = false; // echte Gutscheine immer frisch von eBay, nur die Demo wird gespeichert
const gutscheine = () => live() ? gsListe || [] : S.gutscheine || (S.gutscheine = [{ id: 'demo', code: 'ENBADANKE5', prozent: 5, ab: 0, max: 10, bis: Date.now() + 12 * 864e5 }]);
const gutscheineSetzen = l => { if (live()) gsListe = l; else { S.gutscheine = l; speichern(); } if (tab === 'gutschein') zeichnen(); };
async function gutscheineLaden() {
  if (gsLaedt) return; gsLaedt = true; gsFehler = null;
  try { gsListe = (await api('/api/gutscheine')).gutscheine; } catch (e) { gsFehler = fehlerText(e); }
  gsLaedt = false; if (tab === 'gutschein' && !document.querySelector('#dialog[open]')) zeichnen();
}
const gsProblem = e => dialog(`<h3>Hat nicht geklappt</h3><p>${esc(fehlerText(e))}</p><div class="zeile rechts"><button class="btn" value="ok">Fertig</button></div>`);
const gsEuro = n => n + ' €';
function gutscheinSeite() {
  if (live() && !gsListe && !gsFehler) gutscheineLaden();
  const l = gutscheine().filter(g => !g.bis || g.bis > Date.now()).sort((a, b) => (a.bis || 0) - (b.bis || 0));
  $inhalt.innerHTML = `${mehrKopf('Gutscheine')}
    ${l.map(g => { const n = Math.max(0, ideenTage(g.bis || Date.now(), Date.now())); return `<div class="gs-schein"><div class="gs-wert">${g.prozent ? g.prozent + ' %' : '🎟️'}</div><div class="gs-text"><b>${esc(g.code)}</b><small>${g.ab ? 'ab ' + gsEuro(g.ab) + ' Einkauf · ' : ''}${g.max ? `höchstens ${gsEuro(g.max)} Rabatt` : ''}</small><small>${g.bald ? 'startet gleich · ' : ''}${g.bis ? `noch ${n} ${n === 1 ? 'Tag' : 'Tage'}` : ''}</small>
      <div class="zeile" style="gap:6px;margin-top:8px">${g.prozent && g.max ? `<button class="btn klein" data-gskopie="${esc(g.code)}">Text kopieren</button>` : ''}<button class="btn klein ghost" data-gsende="${esc(g.id)}">Beenden</button></div></div></div>`; }).join('') || (gsFehler && live() ? `<div class="karte"><p class="rot-text" style="margin:0 0 10px">${esc(gsFehler)}</p><button class="btn klein ghost" id="gs-nochmal">Nochmal versuchen</button></div>`
      : (live() && !gsListe ? geruest('Lade …', 2) : '<div class="karte"><div class="leer">Gerade läuft kein Gutschein</div></div>'))}
    <button class="btn" id="gs-neu" style="width:100%;margin-bottom:12px">+ Neuer Gutschein</button>
    <p class="hinweis">„Text kopieren“ gibt dir einen fertigen Satz für den Chat oder den Zettel im Paket. eBay erlaubt Gutscheine nur mit einem eBay-Shop-Abo.</p>`;
  $inhalt.querySelectorAll('[data-gskopie]').forEach(b => b.onclick = async () => {
    const g = l.find(x => x.code === b.dataset.gskopie), t = `Danke für Ihren Einkauf! Mit dem Code ${g.code} sparen Sie ${g.prozent} % beim nächsten Kauf in unserem eBay-Shop (${g.ab ? `ab ${gsEuro(g.ab)}, ` : ''}höchstens ${gsEuro(g.max)}). Gültig bis ${new Date(g.bis).toLocaleDateString('de-DE')}.`;
    try { await navigator.clipboard.writeText(t); toast('✓ Text kopiert'); } catch { dialog(`<h3>Text zum Kopieren</h3><textarea rows="5">${esc(t)}</textarea><div class="zeile rechts"><button class="btn" value="ok">Fertig</button></div>`); }
  });
  $inhalt.querySelectorAll('[data-gsende]').forEach(b => b.onclick = () => {
    const g = l.find(x => x.id === b.dataset.gsende);
    bestaetigen(`Gutschein beenden? Der Code <b>${esc(g.code)}</b> gilt dann nicht mehr.`, '', async () => {
      b.disabled = true; b.textContent = 'Beendet …';
      try { if (live()) await api('/api/gutschein-ende', { id: g.id }); gutscheineSetzen(gutscheine().filter(x => x.id !== g.id)); toast('✓ Gutschein beendet'); }
      catch (e) { b.disabled = false; b.textContent = 'Beenden'; gsProblem(e); }
    });
  });
  const nm = document.getElementById('gs-nochmal'); if (nm) nm.onclick = () => { gutscheineLaden(); zeichnen(); };
  document.getElementById('gs-neu').onclick = gutscheinNeu;
}
function gutscheinNeu() {
  const w = { prozent: 10, tage: 30, ab: 0, max: 20 }, reihe = (art, liste) => `<div class="rabatt-wahl">${liste.map(([v, t]) => `<button type="button" data-gs="${art}" data-w="${v}">${t}</button>`).join('')}</div>`;
  dialog(`<h3>🎟️ Neuer Gutschein</h3>
    <label for="gs-code">Code</label><input id="gs-code" name="code" maxlength="15" autocapitalize="characters" autocomplete="off" value="ENBADANKE10">
    <label>Rabatt</label>${reihe('prozent', [[5, '5 %'], [10, '10 %'], [15, '15 %'], [20, '20 %']])}
    <label>Ab welchem Einkauf?</label>${reihe('ab', [[0, 'Egal'], [20, 'ab 20 €'], [50, 'ab 50 €']])}
    <label>Höchstens so viel Rabatt je Einkauf</label>${reihe('max', [[10, '10 €'], [20, '20 €'], [50, '50 €'], [100, '100 €']])}
    <label>Wie lange?</label>${reihe('tage', [[7, '7 Tage'], [30, '30 Tage'], [90, '90 Tage']])}
    <div class="rabatt-preis" id="gs-info"></div>
    <div class="zeile rechts" style="margin-top:14px"><button class="btn ghost" value="nein" formnovalidate>Abbrechen</button><button class="btn gruen" value="ja" id="gs-start">Gutschein starten</button></div>`,
  async () => {
    const neu = { code: feld.value, prozent: w.prozent, ab: w.ab, max: w.max }, knopf = document.getElementById('gs-neu');
    if (knopf) { knopf.disabled = true; knopf.textContent = 'Wird bei eBay angelegt …'; }
    try { const g = live() ? (await api('/api/gutschein', { ...neu, tage: w.tage })).gutschein : { ...neu, id: 'd' + Date.now(), bis: Date.now() + w.tage * 864e5 }; gutscheineSetzen([...gutscheine(), g]); toast('✓ Gutschein läuft'); }
    catch (e) { if (tab === 'gutschein') zeichnen(); gsProblem(e); }
  });
  const d = document.getElementById('dialog'), feld = d.querySelector('#gs-code');
  const zeige = () => {
    d.querySelectorAll('[data-gs]').forEach(b => b.classList.toggle('an', w[b.dataset.gs] === +b.dataset.w));
    const gibt = gutscheine().some(g => g.code === feld.value && (!g.bis || g.bis > Date.now())), ok = /^[A-Z0-9]{8,15}$/.test(feld.value) && !gibt, p = Math.max(50, w.ab);
    d.querySelector('#gs-start').disabled = !ok;
    d.querySelector('#gs-info').innerHTML = ok ? `Beispiel: <s>${euro(p)}</s> → <b>${euro(p - Math.min(w.max, p * w.prozent / 100))}</b><br><span class="hinweis">Gilt für alle deine Angebote</span>` : `<span class="hinweis">${gibt ? 'Diesen Code gibt es schon.' : 'Der Code braucht 8 bis 15 Buchstaben oder Zahlen.'}</span>`;
  };
  feld.oninput = () => { feld.value = feld.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); zeige(); };
  d.querySelectorAll('[data-gs]').forEach(b => b.onclick = () => { w[b.dataset.gs] = +b.dataset.w; zeige(); });
  zeige();
}
