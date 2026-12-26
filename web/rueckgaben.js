// Shop-Cockpit – Rückgaben: offene und erledigte Rückgaben von eBay (nur ansehen; bearbeiten bei eBay).
'use strict';

let rgDaten = null, rgLaedt = false, rgFilter = 'offen';
const RG_GRUND = {
  ARRIVED_DAMAGED: 'Beschädigt angekommen', NOT_AS_DESCRIBED: 'Nicht wie beschrieben', DEFECTIVE_ITEM: 'Defekt / funktioniert nicht',
  MISSING_PARTS: 'Teile fehlen', WRONG_ITEM: 'Falscher Artikel geschickt', DIFFERENT_FROM_LISTING: 'Anders als im Angebot',
  NO_LONGER_NEED_ITEM: 'Wird nicht mehr gebraucht', ORDERED_ACCIDENTALLY: 'Versehentlich bestellt', ORDERED_WRONG_ITEM: 'Falschen Artikel bestellt',
  FOUND_BETTER_PRICE: 'Woanders günstiger', WRONG_SIZE: 'Passt nicht (Größe)', DOES_NOT_FIT: 'Passt nicht', NOT_FIT: 'Passt nicht',
  CHANGED_MIND: 'Meinung geändert', BUYER_REMORSE: 'Meinung geändert', ARRIVED_LATE: 'Zu spät angekommen', EXPIRED_ITEM: 'Abgelaufen', OTHER: 'Sonstiges',
};
const rgGrund = g => RG_GRUND[g] || (g ? String(g).replace(/_/g, ' ').toLowerCase().replace(/^./, c => c.toUpperCase()) : 'Kein Grund angegeben');
// Status in einfache Stufen übersetzen: [Text, Farbe, offen?, du bist dran?]
function rgStatus(r) {
  const s = String(r.status || '').toUpperCase(), z = String(r.zustand || '').toUpperCase();
  if (/CLOSED|REFUNDED|CANCEL/.test(s) || z === 'CLOSED') return [/REFUND/.test(s) || r.erstattet ? 'Erstattet · abgeschlossen' : 'Abgeschlossen', 'grau', false, false];
  if (r.eskaliert) return ['An eBay weitergeleitet (Fall)', 'rot', true, true];
  if (/DELIVERED|RECEIVED/.test(s)) return ['Bei dir angekommen – jetzt erstatten', 'rot', true, true];
  if (/SHIPPED/.test(s)) return ['Ist unterwegs zu dir', 'blau', true, false];
  if (/LABEL|READY/.test(s)) return ['Käufer schickt zurück', 'blau', true, false];
  if (/REQUEST|OPEN|INITIAL|PENDING/.test(s) || /OPEN/.test(z)) return ['Neu – bitte reagieren', 'rot', true, true];
  return [s ? s.replace(/_/g, ' ').toLowerCase() : 'Offen', 'gelb', true, false];
}
function rgDemo() {
  const t = n => new Date(Date.now() - n * 864e5).toISOString(), v = S.daten.verkaeufe;
  const vk = i => v[i % v.length] || {};
  return { zeit: new Date().toISOString(), liste: [
    { id: 'R1', vid: vk(1).id, bestellnr: vk(1).bestellnr, kaeufer: vk(1).kaeufer, artikelNr: vk(1).artikelNr, status: 'RETURN_REQUESTED', grund: 'ARRIVED_DAMAGED', kommentar: 'Die Hülle hat einen Riss an der Ecke.', datum: t(1), betrag: vk(1).preis, frist: t(-2), menge: 1 },
    { id: 'R2', vid: vk(4).id, bestellnr: vk(4).bestellnr, kaeufer: vk(4).kaeufer, artikelNr: vk(4).artikelNr, status: 'ITEM_SHIPPED', grund: 'NO_LONGER_NEED_ITEM', kommentar: '', datum: t(5), betrag: vk(4).preis, menge: 1 },
    { id: 'R3', vid: vk(7).id, bestellnr: vk(7).bestellnr, kaeufer: vk(7).kaeufer, artikelNr: vk(7).artikelNr, status: 'ITEM_DELIVERED', grund: 'DOES_NOT_FIT', kommentar: 'Passt leider nicht auf mein Handy.', datum: t(9), betrag: vk(7).preis, frist: t(-1), menge: 1 },
    { id: 'R4', vid: vk(10).id, bestellnr: vk(10).bestellnr, kaeufer: vk(10).kaeufer, artikelNr: vk(10).artikelNr, status: 'CLOSED', grund: 'DEFECTIVE_ITEM', kommentar: 'Lädt nicht.', datum: t(20), betrag: vk(10).preis, erstattet: vk(10).preis, menge: 1 },
  ] };
}
async function rgLaden(neu) {
  if (rgLaedt) return;
  if (!live()) { rgDaten = rgDemo(); return; }
  if (rgDaten && !neu && Date.now() - Date.parse(rgDaten.zeit) < 5 * 60e3) return;
  rgLaedt = true;
  try { rgDaten = await api('/api/rueckgaben'); }
  catch (e) { rgDaten = { fehler: fehlerText(e), liste: [], zeit: new Date().toISOString() }; }
  rgLaedt = false;
}
// Passender Verkauf (für Titel, Bild, Details)
const rgVerkauf = r => alleVerkaeufe().find(v => (r.vid && v.id === r.vid) || (r.bestellnr && v.bestellnr === r.bestellnr && (!r.artikelNr || v.artikelNr === r.artikelNr)) || (r.artikelNr && v.artikelNr === r.artikelNr && kundeSchl(v) === String(r.kaeufer || '').toLowerCase()));
// Meldungen von eBay zu Rückgaben (falls die Rückgaben-Schnittstelle nicht geht)
const rgAusNachrichten = () => S.daten.nachrichten.filter(n => n.vonEbay && /r(ü|ue)ckgabe|r(ü|ue)cksendung|erstattung/i.test(n.betreff || ''));

async function rueckgabenSeite() {
  const box = document.getElementById('rg-bereich'); if (!box) return;
  if (!rgDaten) { box.innerHTML = '<div class="karte"><span class="hinweis">Lade Rückgaben von eBay …</span></div>'; await rgLaden(); if (document.getElementById('rg-bereich')) nachrichten(); return; } // neu zeichnen, damit die Zahl im Reiter stimmt
  const alle = rgDaten.liste.map(r => ({ ...r, st: rgStatus(r), v: rgVerkauf(r) }));
  const offen = alle.filter(r => r.st[2]), dran = offen.filter(r => r.st[3]);
  const monat = alle.filter(r => Date.now() - Date.parse(r.datum) < 30 * 864e5);
  const erstattet = monat.reduce((s, r) => s + (r.erstattet || 0), 0);
  const l = (rgFilter === 'offen' ? offen : rgFilter === 'dran' ? dran : alle).sort((a, b) => String(b.datum).localeCompare(String(a.datum))); // neueste oben
  // „Du bist dran“ zeigt immer alle, damit keine Frist übersehen wird
  const kurz = rgFilter === 'dran' ? { liste: l, knopf: '' } : dreiKurz('rueckgabe', l, 'Rückgaben', r => { const n = r.filter(x => x.st[3]).length; return n ? n + '× du bist dran' : ''; });
  const gruende = {}; monat.forEach(r => { const g = rgGrund(r.grund); gruende[g] = (gruende[g] || 0) + 1; });
  const fristText = f => { if (!f) return ''; const h = Math.round((Date.parse(f) - Date.now()) / 36e5); return h < 0 ? '<span class="rot-text">Frist abgelaufen</span>' : h < 48 ? `<span class="rot-text">noch ${h} Std.</span>` : `bis ${datum(f)}`; };
  const fk = (k, t) => `<button class="markt-chip ${rgFilter === k ? 'an' : ''}" data-rgfilter="${k}">${t}</button>`;
  box.innerHTML = `
    ${rgDaten.fehler ? `<div class="karte" style="background:rgba(255,159,10,.1)"><b>⚠️ Rückgaben konnten nicht von eBay geladen werden</b><p class="hinweis" style="margin:4px 0 0">${esc(rgDaten.fehler)}</p>
      ${rgAusNachrichten().length ? `<p style="margin:8px 0 0">Aus deinen eBay-Meldungen: ${rgAusNachrichten().length} Rückgabe-Nachricht${rgAusNachrichten().length === 1 ? '' : 'en'}</p>` : ''}</div>` : ''}
    <div class="kacheln">
      <button class="kachel ${dran.length ? 'warn' : ''}" data-rgfilter="dran"><div class="lbl">Du bist dran</div><div class="wert">${dran.length}</div><div class="lbl">reagieren / erstatten</div></button>
      <button class="kachel" data-rgfilter="offen"><div class="lbl">Offen</div><div class="wert">${offen.length}</div><div class="lbl">Rückgaben laufen</div></button>
      <button class="kachel" data-rgfilter="alle"><div class="lbl">Letzte 30 Tage</div><div class="wert">${monat.length}</div><div class="lbl">${erstattet ? euro(erstattet) + ' erstattet' : 'Rückgaben'}</div></button>
    </div>
    ${Object.keys(gruende).length ? `<p class="hinweis" style="margin:-4px 0 10px">Häufigste Gründe (30 Tage): ${Object.entries(gruende).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([g, n]) => `${esc(g)} (${n})`).join(' · ')}</p>` : ''}
    <div class="markt-chips">${fk('dran', `Du bist dran (${dran.length})`)}${fk('offen', `Offen (${offen.length})`)}${fk('alle', `Alle (${alle.length})`)}</div>
    ${kurz.knopf}
    ${l.length ? kurz.liste.map(r => `<div class="karte rg-karte ${r.st[3] ? 'dran' : ''}">
      <div class="rg-kopf">${titelZelle(r.v?.titel || 'Artikel ' + (r.artikelNr || ''), r.v ? bildVon(r.v) : '', `${esc(r.kaeufer || 'Käufer')} · ${r.datum ? datum(r.datum) : ''}${r.menge > 1 ? ' · ' + r.menge + ' Stück' : ''}`)}
        <div class="zahl">${r.betrag != null ? `<b>${euro(r.betrag)}</b>` : ''}</div></div>
      <div class="rg-status ${r.st[1]}">${esc(r.st[0])}${r.st[2] && r.frist ? ' · ' + fristText(r.frist) : ''}</div>
      <p style="margin:8px 0 0"><b>Grund:</b> ${esc(rgGrund(r.grund))}</p>
      ${r.kommentar ? `<div class="blase" style="margin-top:6px">„${esc(r.kommentar)}“</div>` : ''}
      <div class="zeile" style="gap:6px;margin-top:10px;flex-wrap:wrap">
        ${r.v ? `<button type="button" class="btn klein ghost" data-rgverkauf="${esc(r.v.id)}">🧾 Verkauf</button>` : ''}
        ${S.daten.nachrichten.some(n => kundeSchl(n) === String(r.kaeufer || '').toLowerCase()) ? `<button type="button" class="btn klein ghost" data-rgchat="${esc(r.kaeufer)}">💬 Chat</button>` : ''}
        <a class="btn klein ${r.st[3] ? '' : 'ghost'}" href="${r.bestellnr ? 'https://www.ebay.de/sh/ord/details?orderid=' + encodeURIComponent(r.bestellnr) : 'https://www.ebay.de/sh/ord'}" target="_blank" rel="noopener">Bei eBay bearbeiten ↗</a>
      </div></div>`).join('')
      : `<div class="karte"><div class="leer">${rgFilter === 'alle' ? 'Keine Rückgaben in den letzten 90 Tagen 🎉' : rgFilter === 'dran' ? 'Gerade nichts zu tun ✓' : 'Keine offenen Rückgaben ✓'}</div></div>`}
    <p class="hinweis">Annehmen, Etikett schicken und Erstatten machst du bei eBay – hier siehst du alles auf einen Blick.${live() ? ` Stand: ${vorZeit(Date.parse(rgDaten.zeit))}.` : ''}</p>
    ${live() ? '<button class="btn ghost klein" id="rg-neu">↻ Neu laden</button>' : ''}`;
  dreiKurzVerbinden(box, rueckgabenSeite);
  box.querySelectorAll('[data-rgfilter]').forEach(b => b.onclick = () => { rgFilter = b.dataset.rgfilter; rueckgabenSeite(); });
  box.querySelectorAll('[data-rgverkauf]').forEach(b => b.onclick = () => verkaufDetails(b.dataset.rgverkauf));
  box.querySelectorAll('[data-rgchat]').forEach(b => b.onclick = () => {
    const n = S.daten.nachrichten.filter(x => kundeSchl(x) === b.dataset.rgchat.toLowerCase()).sort((x, y) => y.datum.localeCompare(x.datum))[0];
    if (n) { nachrReiter = 'chats'; offeneNachricht = n.id; zeichnen(); window.scrollTo(0, 0); }
  });
  const nl = document.getElementById('rg-neu'); if (nl) nl.onclick = async () => { nl.disabled = true; nl.textContent = 'Lädt …'; await rgLaden(true); rueckgabenSeite(); };
}
