// Shop-Cockpit – Preis-Wächter, Saison-Kalender, Verkäufer-Status, Paket-Wächter
'use strict';

const ideenTage = (a, b) => Math.round((new Date(a).setHours(12, 0, 0, 0) - new Date(b).setHours(12, 0, 0, 0)) / 864e5);
const inTagen = n => n === 0 ? 'heute' : n === 1 ? 'morgen' : n < 21 ? `in ${n} Tagen` : `in ${Math.round(n / 7)} Wochen`;
const schalterZeile = (id_, an, text, klein) => `<label class="id-schalter"><span><b>${text}</b><small>${klein}</small></span><input type="checkbox" id="${id_}" ${an ? 'checked' : ''}></label>`;

// Einstellungen, die der Worker für seine Meldungen braucht: bei jeder Änderung hinschicken, beim Laden vom Server übernehmen (gilt für alle Geräte)
const waechterSenden = () => nachreichen('/api/automatik', { preisWaechter: waechter(), saisonMeldung: S.einst.saisonMeldung !== false, saisonWochen: saisonWochen() });
function waechterAbgleich(d) {
  const w = d.waechter; delete d.waechter;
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
  { name: 'Mängel', text: 'z. B. von dir abgebrochene Verkäufe', wert: 0.3, grenze: 2 }, { name: 'Ungelöste Fälle', text: 'eBay musste für den Käufer entscheiden', wert: 0, grenze: 0.3 }, { name: 'Zu spät verschickt', text: 'nach deiner Versandfrist', wert: 2.4, grenze: 3 }] });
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
  const leer = !s ? (vStatusFehler ? `<p class="rot-text" style="margin:0 0 10px">${esc(vStatusFehler)}</p><button class="btn klein ghost" id="vs-neu">Nochmal versuchen</button>` : 'Lade …') : !STATUS_STUFE[s.stufe] ? 'eBay hat für dein Konto noch keinen Status berechnet.' : '';
  if (leer) {
    $inhalt.innerHTML = `${zurueckKnopf()}<h2 style="margin-top:12px">Verkäufer-Status</h2><div class="karte">${leer}</div>`;
    const n = document.getElementById('vs-neu'); if (n) n.onclick = () => { vStatusFehler = null; statusLaden(true); statusDetail(); };
    return zurueckVerbinden();
  }
  const st = STATUS_STUFE[s.stufe], pr = STATUS_STUFE[s.prognose] || st, jetzt = new Date(), naechste = new Date(jetzt.getFullYear(), jetzt.getMonth() + (jetzt.getDate() >= 20 ? 1 : 0), 20);
  $inhalt.innerHTML = `${zurueckKnopf()}<h2 style="margin-top:12px">Verkäufer-Status</h2>
    <div class="karte"><div class="hinweis">Aktuell bei eBay</div><div class="eg-gross ${st[1]}-text" style="font-size:26px">${st[2]}</div><p style="margin:4px 0 0">${st[3]}</p>
      <p class="vs-prognose">${pr === st ? 'Voraussichtlich bleibt das' : `Voraussichtlich dann: <b class="${pr[1]}-text">${pr[2]}</b>`}<br><small class="hinweis">nächste Prüfung am ${naechste.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })}</small></p></div>
    ${s.werte.length ? '<div class="karte"><h3>Woran eBay dich misst</h3>' : ''}${s.werte.map(w => { const f = wertFarbe(w); return `<div class="vs-wert"><div class="ziel-kopf"><b>${w.name}</b><b class="${f}-text">${z(w.wert)}</b></div>
      <div class="vs-balken"><i style="width:${Math.max(2, Math.min(100, w.wert / w.grenze * 100))}%;background:var(--${f})"></i></div><small class="hinweis">${w.text} · Grenze ${z(w.grenze)}${f === 'gelb' ? ' · <b class="gelb-text">wird knapp</b>' : ''}</small></div>`; }).join('')}${s.werte.length ? '</div>' : ''}
    <p class="hinweis">Kommt direkt von eBay, nur zum Ansehen. Wird ein Wert knapp, bekommst du eine Meldung.</p>`;
  zurueckVerbinden();
}

// ---------- 4. Paket-Wächter ----------
const PAKET_TAGE = 7;
function paketeHaengen() {
  return S.daten.verkaeufe.filter(v => v.status === 'versendet' && !v.zugestellt && v.sendungsnr).map(v => {
    const spaet = v.lieferungBis ? ideenTage(Date.now(), v.lieferungBis) : 0, unterwegs = v.versendetAm ? ideenTage(Date.now(), v.versendetAm) : 0;
    return { v, spaet, unterwegs };
  }).filter(p => p.spaet > 0 || (!p.v.lieferungBis && p.unterwegs >= PAKET_TAGE)).sort((a, b) => b.unterwegs - a.unterwegs);
}
function paketKachel() {
  const n = paketeHaengen().length; if (!n) return '';
  return `<button class="kachel warn" data-detail="pakete"><div class="lbl">Pakete überfällig</div><div class="wert">${n}</div><div class="lbl">Kunden Bescheid geben?</div></button>`;
}
function paketDetail() {
  const l = paketeHaengen(), tage = n => `${n} ${n === 1 ? 'Tag' : 'Tage'}`;
  $inhalt.innerHTML = `${zurueckKnopf()}<h2 style="margin-top:12px">Pakete überfällig (${l.length})</h2>
    ${l.map(({ v, spaet, unterwegs }) => `<div class="karte">${titelZelle(v.titel, bildVon(v), `${esc(v.kaeufer)} · seit ${tage(unterwegs)}${unterwegs === 1 ? '' : 'n'} unterwegs`)}
      <p style="margin:10px 0">${spaet > 0 ? `<span class="tag rot">${tage(spaet)} zu spät</span> <span class="hinweis">sollte am ${datum(v.lieferungBis)} da sein</span>` : '<span class="tag gelb">noch nicht angekommen</span>'}</p>
      <div class="zeile" style="gap:8px;flex-wrap:wrap"><button class="btn klein" data-pkschreib="${esc(v.id)}">✉️ Kunde schreiben</button>${sendungKnopf(v)}</div></div>`).join('') || '<div class="karte"><div class="leer">Alle Pakete sind im Plan ✓</div></div>'}
    <p class="hinweis">Hier stehen Pakete, die nach dem Liefertermin von eBay noch nicht als zugestellt gemeldet sind.</p>`;
  zurueckVerbinden();
  $inhalt.querySelectorAll('[data-pkschreib]').forEach(b => b.onclick = () => {
    const v = S.daten.verkaeufe.find(x => x.id === b.dataset.pkschreib); nachrichtAnKaeufer(v);
    const t = document.querySelector('#dialog textarea[name=text]');
    if (t) t.value = `Hallo ${v.kaeufer},\n\nIhr Paket ist leider länger unterwegs als geplant. Wir behalten die Sendung im Blick und kümmern uns, falls sie nicht bald ankommt.\n\n${sendungText(v)}\n\n${unterschrift()}`;
  });
}
