// Shop-Cockpit – Gesten und Bewegungen: Leiste zum Gleiten, Seiten wischen, Kachel gedrückt halten, Foto wächst auf, Lade-Schimmer
'use strict';

const REITER = ['uebersicht', 'bestand', 'anbieten', 'nachrichten', 'mehr'];
const reiterKnopf = t => document.querySelector(`.tabs [data-tab="${t}"]`);
const reiterStelle = () => REITER.indexOf(document.querySelector('.tabs button.aktiv')?.dataset.tab);
// Nach einer Geste den Klick schlucken, den das Handy hinterherschickt
let klickSperre = 0;
document.addEventListener('click', e => { if (e.isTrusted && Date.now() < klickSperre) { klickSperre = 0; e.stopPropagation(); e.preventDefault(); } }, true);

// ---------- Leiste unten: Finger halten oder ziehen, die Glasblase folgt, Loslassen öffnet die Seite ----------
(() => {
  const leiste = document.querySelector('.tabs'); let g = null;
  const ziel = x => [...leiste.querySelectorAll('button')].reduce((a, b) => { const m = r => Math.abs(r.getBoundingClientRect().left + r.offsetWidth / 2 - x); return m(b) < m(a) ? b : a; });
  const folgen = x => {
    const p = leiste.querySelector('.tab-pille'), l = leiste.getBoundingClientRect(), b = ziel(x), halb = b.offsetWidth / 2;
    const mitte = Math.max(halb + 4, Math.min(l.width - halb - 6, x - l.left));
    p.style.transform = `translate(${mitte - halb}px,${b.offsetTop}px) scale(1.1,1.16)`;
    leiste.querySelectorAll('button').forEach(k => k.classList.toggle('unter-finger', k === b));
    g.b = b;
  };
  const start = () => { if (!g || g.an) return; g.an = true; leiste.classList.add('gleitet'); if (!leiste.querySelector('.tab-pille')) tabPille(); folgen(g.x); };
  const ende = waehlen => {
    if (!g) return; const { an, b, uhr } = g; clearTimeout(uhr); g = null; if (!an) return;
    klickSperre = Date.now() + 400; leiste.classList.remove('gleitet');
    leiste.querySelectorAll('.unter-finger').forEach(k => k.classList.remove('unter-finger'));
    if (waehlen && b && !b.classList.contains('aktiv')) b.click(); else tabPille();
  };
  leiste.addEventListener('pointerdown', e => { if (e.button || !e.isPrimary) return; g = { id: e.pointerId, x0: e.clientX, x: e.clientX, uhr: setTimeout(start, 220) }; });
  addEventListener('pointermove', e => { if (!g || e.pointerId !== g.id) return; g.x = e.clientX; if (!g.an && Math.abs(g.x - g.x0) > 10) start(); if (g?.an) folgen(g.x); });
  addEventListener('pointerup', e => { if (g && e.pointerId === g.id) ende(e.clientY > innerHeight - 190); }); // weit nach oben gezogen = abbrechen
  addEventListener('pointercancel', e => { if (g && e.pointerId === g.id) ende(false); });
  leiste.addEventListener('contextmenu', e => e.preventDefault());
})();

// ---------- Mitten auf der Seite wischen = nächster oder voriger Reiter ----------
(() => {
  let g = null;
  const name = document.createElement('div'); name.className = 'wisch-name'; name.setAttribute('aria-hidden', 'true'); document.body.append(name); // zeigt, wohin es geht
  // Nicht dort, wo Wischen schon etwas anderes tut (Chats, Diagramm, Kachelreihe, Fotos, Eingaben)
  const erlaubt = el => {
    if (offenesDetail || offeneNachricht || !REITER.includes(tab) || document.getElementById('dialog').open || document.querySelector('.blick')) return false;
    if (!el.closest || !el.closest('#inhalt') || el.closest('input,textarea,select,.wisch,[draggable=true],.foto')) return false;
    for (let k = el; k && k !== $inhalt; k = k.parentElement) if (k.scrollWidth > k.clientWidth + 4 && /auto|scroll/.test(getComputedStyle(k).overflowX)) return false;
    return true;
  };
  document.addEventListener('touchstart', e => { const t = e.touches[0]; g = e.touches.length === 1 && t.clientX > 28 && t.clientX < innerWidth - 8 && erlaubt(e.target) ? { x: t.clientX, y: t.clientY, zeit: Date.now(), dx: 0 } : null; }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (!g) return; const t = e.touches[0], dx = t.clientX - g.x, dy = t.clientY - g.y;
    if (!g.quer) { if (Math.abs(dx) < 12 && Math.abs(dy) < 12) return; if (Math.abs(dx) < Math.abs(dy) * 1.5) { g = null; return; } g.quer = true; g.i = reiterStelle(); blickWarteAus(); }
    e.preventDefault(); // Seite nicht gleichzeitig hoch- und runterschieben
    const n = REITER[g.i + (dx < 0 ? 1 : -1)]; g.dx = dx; g.ziel = n;
    const weg = n ? dx : dx * .2; // am Ende federt es nur
    $inhalt.style.transform = `translateX(${weg}px)`; $inhalt.style.opacity = 1 - Math.min(.35, Math.abs(weg) / innerWidth * .5);
    if (n) { const z = reiterKnopf(n); name.innerHTML = z.querySelector('svg').outerHTML + z.querySelector('span').textContent; name.className = 'wisch-name ' + (dx < 0 ? 'rechts' : 'links') + (Math.abs(dx) > innerWidth * .28 ? ' bereit' : ''); name.style.opacity = Math.min(1, Math.max(0, (Math.abs(dx) - 40) / 60)); } else name.style.opacity = 0;
    const p = document.querySelector('.tab-pille'), a = reiterKnopf(REITER[g.i]), z = n && reiterKnopf(n);
    if (p && z) { const k = Math.min(1, Math.abs(dx) / innerWidth); p.style.transition = 'none'; p.style.transform = `translate(${a.offsetLeft + (z.offsetLeft - a.offsetLeft) * k}px,${a.offsetTop}px)`; }
  }, { passive: false });
  const ende = ok => {
    if (!g) return; const { quer, dx, ziel, zeit } = g; g = null; if (!quer) return; name.style.opacity = 0;
    const p = document.querySelector('.tab-pille'); if (p) p.style.transition = '';
    const x = $inhalt.style.transform, o = $inhalt.style.opacity; klickSperre = Date.now() + 400;
    const weiter = ok && ziel && (Math.abs(dx) > innerWidth * .28 || (Math.abs(dx) > 45 && Math.abs(dx) / (Date.now() - zeit) > .45));
    if (!weiter || wenigBewegung()) {
      $inhalt.style.transform = $inhalt.style.opacity = '';
      if (!wenigBewegung()) $inhalt.animate([{ transform: x, opacity: o }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
      if (weiter) reiterKnopf(ziel).click(); else tabPille(); return;
    }
    const alt = schnappschuss(); $inhalt.style.transform = $inhalt.style.opacity = ''; alt.style.background = 'none'; // Bild der alten Seite steht schon verschoben da
    ohneAnimation = true; try { reiterKnopf(ziel).click(); } finally { ohneAnimation = false; }
    $inhalt.after(alt);
    const r = dx < 0 ? 1 : -1, kurve = { duration: 300, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' };
    const raus = alt.animate([{ transform: 'none', opacity: o }, { transform: `translateX(${-r * (innerWidth - Math.abs(dx))}px)`, opacity: 0 }], kurve);
    $inhalt.animate([{ transform: `translateX(${r * (innerWidth - Math.abs(dx))}px)` }, { transform: 'none' }], { duration: 300, easing: kurve.easing });
    const weg = () => alt.remove(); raus.onfinish = weg; setTimeout(weg, 500);
    zahlenHochzaehlen();
  };
  document.addEventListener('touchend', () => ende(true), { passive: true });
  document.addEventListener('touchcancel', () => ende(false), { passive: true });
})();

// ---------- Kachel gedrückt halten: kurzer Blick hinein, ohne die Seite zu öffnen ----------
const blickArtikel = (a, rechts) => [a.titel, a.bild, rechts];
const blickVerkauf = v => [v.titel, bildVon(v), `${v.menge} × ${euro(v.preis)}`, fristMarke(v) || datum(v.datum)];
function blickBeste(tage) {
  const g = heute(); g.setDate(g.getDate() - tage + 1); g.setHours(0, 0, 0, 0); const m = {};
  S.daten.verkaeufe.filter(v => new Date(v.datum) >= g).forEach(v => { const x = m[v.titel] || (m[v.titel] = { n: 0, u: 0, v }); x.n += v.menge; x.u += v.preis * v.menge; });
  return Object.entries(m).sort((a, b) => b[1].u - a[1].u).map(([t, x]) => [t, bildVon(x.v), euro(x.u), `${x.n}× verkauft`]);
}
const BLICK = {
  versand: () => ['Als Nächstes', offeneVerkaeufe().map(blickVerkauf)],
  versendet: () => ['Zuletzt verschickt', S.daten.verkaeufe.filter(v => v.status === 'versendet').sort((a, b) => b.datum.localeCompare(a.datum)).map(v => [v.titel, bildVon(v), `${v.menge} × ${euro(v.preis)}`, datum(v.datum)])],
  1: () => ['Heute verkauft', blickBeste(1)], 7: () => ['Beste Artikel', blickBeste(7)], 30: () => ['Beste Artikel', blickBeste(30)],
  angebote: () => ['Offen', S.daten.nachrichten.filter(n => n.angebot && n.status === 'neu').map(n => [n.angebot.titel || n.betreff, '', euro(n.angebot.preis), esc(n.kaeufer)])],
  'b:alle': () => ['Meiste Beobachter', [...S.daten.artikel].sort((a, b) => (b.beobachter || 0) - (a.beobachter || 0)).map(a => blickArtikel(a, `★ ${a.beobachter || 0}`))],
  'b:lager': () => ['Größter Bestand', [...S.daten.artikel].sort((a, b) => b.bestand - a.bestand).map(a => blickArtikel(a, a.bestand + ' Stk.'))],
  'b:wenig': () => ['Geht zur Neige', [...niedrig()].sort((a, b) => a.bestand - b.bestand).map(a => blickArtikel(a, `<span class="rot-text">${a.bestand} Stk.</span>`))],
  'b:wert': () => ['Meistes Geld im Lager', S.daten.artikel.map(a => [a, (ekVon(a.sku) || 0) * a.bestand]).sort((a, b) => b[1] - a[1]).map(([a, w]) => blickArtikel(a, euro(w)))],
  'b:schwach': () => ['Wenig Aufrufe', S.daten.artikel.filter(schwach).map(a => blickArtikel(a, `👁 ${a.aufrufe}`))],
  'b:einkauf': () => ['Unterwegs und bestellt', einkaufListe().filter(e => e.status !== 'da').map(e => [e.artikel || 'Einkauf', '', e.menge ? e.menge + ' Stk.' : '', EK_STATUS[e.status]?.[0] || ''])],
  'b:beendet': () => ['Zuletzt beendet', beendetListe().map(e => [e.titel, e.bild, euro(e.preis), 'beendet ' + datum(e.ende)])],
  'b:verpackung': () => ['Vorrat', vpRechnen().map(a => [a.name, '', `<span class="${a.knapp ? 'rot-text' : ''}">${a.rest}</span>`, a.tage === null ? '' : `reicht ca. ${a.tage} Tage`])],
};
let blickUhr = null;
const blickWarteAus = () => { clearTimeout(blickUhr); blickUhr = null; document.querySelectorAll('.gehalten').forEach(k => k.classList.remove('gehalten')); };
function blickZeigen(k) {
  const art = k.dataset.detail || k.dataset.blatt, name = k.dataset.detail ? 'detail' : 'blatt', wahl = `[data-${name}="${art}"]${k.dataset.jahr ? '[data-jahr]' : ''}`;
  const [titel, alle] = BLICK[art] ? BLICK[art]() : ['', []], r = k.getBoundingClientRect(), d = document.createElement('div');
  const kopf = k.cloneNode(true); kopf.querySelectorAll('.tab-pille').forEach(x => x.remove());
  d.className = 'blick'; d.setAttribute('role', 'dialog');
  d.innerHTML = `<div class="blick-karte"><div class="blick-kopf ${k.classList.contains('umsatz-feld') ? 'umsatz-feld' : ''}">${kopf.innerHTML}</div>
    ${titel ? `<div class="blick-titel">${titel}</div>${alle.slice(0, 3).map(([t, bild, w, u]) => `<div class="blick-zeile">${titelZelle(t, bild, u || '')}<b class="zahl">${w}</b></div>`).join('') || '<div class="hinweis" style="padding:6px 0 10px">Gerade nichts da</div>'}${alle.length > 3 ? `<div class="hinweis">und ${alle.length - 3} weitere</div>` : ''}` : ''}
    <button class="btn" style="width:100%;margin-top:12px">Öffnen</button></div>`;
  document.body.append(d); klickSperre = Date.now() + 60e3; // der Klick beim Loslassen zählt nicht
  addEventListener('pointerup', () => { klickSperre = Date.now() + 350; }, { once: true });
  const karte = d.firstElementChild, z = karte.getBoundingClientRect();
  if (!wenigBewegung()) karte.animate([{ transform: `translate(${r.left + r.width / 2 - z.left - z.width / 2}px,${r.top + r.height / 2 - z.top - z.height / 2}px) scale(${r.width / z.width})`, opacity: .4 }, { transform: 'none', opacity: 1 }], { duration: 340, easing: 'cubic-bezier(.2,1.1,.3,1)' });
  const zu = () => { if (d.classList.contains('zu')) return; d.classList.add('zu'); setTimeout(() => d.remove(), wenigBewegung() ? 0 : 200); };
  d.onclick = e => { if (e.target.closest('.btn')) { d.remove(); $inhalt.querySelector(wahl)?.click(); } else if (!e.target.closest('.blick-karte')) zu(); };
}
document.addEventListener('pointerdown', e => {
  const k = e.isPrimary && !e.button && e.target.closest?.('#inhalt [data-detail].kachel,#inhalt .umsatz-feld[data-detail],#inhalt .kachel[data-blatt]'); if (!k) return;
  blickWarteAus(); const x = e.clientX, y = e.clientY; k.classList.add('gehalten');
  blickUhr = setTimeout(() => { blickWarteAus(); if (k.isConnected) blickZeigen(k); }, 420);
  const weg = ev => { if (Math.hypot(ev.clientX - x, ev.clientY - y) > 9) blickWarteAus(); };
  document.addEventListener('pointermove', weg);
  const aus = () => { blickWarteAus(); ['pointerup', 'pointercancel'].forEach(t => document.removeEventListener(t, aus)); document.removeEventListener('pointermove', weg); };
  ['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, aus));
});
document.addEventListener('contextmenu', e => { if (e.target.closest?.('.kachel,.umsatz-feld,.blick')) e.preventDefault(); });

// ---------- Artikel antippen: das Foto wächst aus der Liste in die Detailseite ----------
let fotoVon = null;
document.addEventListener('click', e => {
  const z = e.target.closest?.('#inhalt [data-detail].art-klick,#inhalt [data-ludetail]'); if (!z) return;
  const b = (z.closest('.art') || z).querySelector('img,.leer-bild,.lu-leer'); fotoVon = b ? { r: b.getBoundingClientRect(), zeit: Date.now() } : null;
}, true);
function fotoFliegt() {
  const v = fotoVon, b = document.querySelector('#dialog .ad-bild'); fotoVon = null;
  if (!v || !b || !b.showPopover || wenigBewegung() || Date.now() - v.zeit > 1000) return;
  const dlg = document.getElementById('dialog'), laeuft = dlg.getAnimations().map(a => [a, a.currentTime]);
  laeuft.forEach(([a]) => { a.currentTime = a.effect.getComputedTiming().endTime; }); const n = b.getBoundingClientRect(); laeuft.forEach(([a, t]) => { a.currentTime = t; });
  const f = b.cloneNode(true); f.className = 'foto-flug ' + (b.classList.contains('leer-bild') ? 'leer-bild' : ''); f.popover = 'manual';
  Object.assign(f.style, { left: n.left + 'px', top: n.top + 'px', width: n.width + 'px', height: n.height + 'px' });
  document.body.append(f); f.showPopover(); b.style.visibility = 'hidden';
  const flug = f.animate([{ transform: `translate(${v.r.left - n.left}px,${v.r.top - n.top}px) scale(${v.r.width / n.width},${v.r.height / n.height})` }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.2,.9,.2,1)' });
  const fertig = () => { b.style.visibility = ''; f.remove(); }; flug.onfinish = fertig; flug.oncancel = fertig; setTimeout(fertig, 700);
}

// ---------- Lade-Schimmer statt „Lade …“ ----------
const geruest = (text, n = 3) => `<div class="geruest" role="status"><span class="nur-vorlesen">${text}</span>${'<div class="karte"><i class="g-bild"></i><span><i></i><i style="width:58%"></i></span></div>'.repeat(n)}</div>`;
// Kacheln, deren Zahl noch unterwegs ist, schimmern statt „…“ zu zeigen
const schimmerZahlen = () => $inhalt.querySelectorAll('.kachel .wert').forEach(w => w.classList.toggle('laedt', w.textContent.trim() === '…'));
