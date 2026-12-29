// ---------- Bestand → „Anzeige“: Anzeigentarif laufender Artikel sehen, ändern, starten und beenden ----------
// anzeigen.liste: { eBay-Nr.: { tarif, status: 'laeuft' | 'pause' | 'geplant', dynamisch } } – kommt frisch von eBay und wird nicht gespeichert.
const anzeigen = { liste: null, zeit: 0, laedt: false, fehler: '', teil: false };
const anzeigeVon = aid => (anzeigen.liste || {})[aid];
function anzeigenLaden(neu) {
  if (!live()) { if (!anzeigen.liste) anzeigen.liste = Object.fromEntries(S.daten.artikel.slice(0, 2).map((a, i) => [a.id, { tarif: [5, 8.5][i], status: 'laeuft' }])); return; }
  if (anzeigen.laedt || (!neu && Date.now() - anzeigen.zeit < 3e5)) return;
  anzeigen.laedt = true;
  api('/api/anzeigen').then(r => { anzeigen.liste = r.anzeigen || {}; anzeigen.teil = !!r.unvollstaendig; anzeigen.fehler = ''; })
    .catch(e => { anzeigen.fehler = e.message; })
    .finally(() => { anzeigen.laedt = false; anzeigen.zeit = Date.now(); anzeigenZeigen(); });
}
const anzeigeText2 = a => { const z = anzeigeVon(a.id); return z ? `📣 ${z.dynamisch ? 'Automatisch' : tarifText(z.tarif)}${z.status === 'pause' ? ' (Pause)' : z.status === 'geplant' ? ' (geplant)' : ''}` : '📣 Bewerben'; };
const anzeigeKnopf = a => `<button type="button" class="btn klein ghost${anzeigeVon(a.id) ? ' an-laeuft' : ''}" data-anzeige="${a.id}" title="Anzeigentarif">${anzeigeText2(a)}</button>`;
const anzeigenZeile = () => { const n = S.daten.artikel.filter(a => anzeigeVon(a.id)).length;
  return anzeigen.fehler ? `📣 Anzeigen nicht geladen: ${esc(anzeigen.fehler)} <button type="button" class="link-knopf" id="an-nochmal">Nochmal</button>` : !anzeigen.liste ? '📣 Lade Anzeigen von eBay …' : `📣 ${n} von ${S.daten.artikel.length} Artikeln beworben${anzeigen.teil ? ' (nicht alle Kampagnen geladen)' : ''}`; };
// Nur die Knöpfe auffrischen, damit offene Eingabefelder nicht verloren gehen
function anzeigenZeigen() {
  document.querySelectorAll('[data-anzeige]').forEach(b => { const a = S.daten.artikel.find(x => x.id === b.dataset.anzeige); if (!a) return; b.textContent = anzeigeText2(a); b.classList.toggle('an-laeuft', !!anzeigeVon(a.id)); });
  const z = document.getElementById('an-zeile'); if (z) z.innerHTML = anzeigenZeile();
  const n = document.getElementById('an-nochmal'); if (n) n.onclick = () => { anzeigen.fehler = ''; anzeigenLaden(true); anzeigenZeigen(); };
}
function anzeigenVerbinden() {
  $inhalt.querySelectorAll('[data-anzeige]').forEach(b => b.onclick = () => anzeigeAendern(b.dataset.anzeige));
  anzeigenLaden(); anzeigenZeigen();
}
function anzeigeAendern(aid) {
  const a = S.daten.artikel.find(x => x.id === aid); if (!a) return;
  if (!anzeigen.liste) { if (anzeigen.fehler) { anzeigen.fehler = ''; anzeigenLaden(true); anzeigenZeigen(); } return toast('Einen Moment – die Anzeigen laden noch'); }
  const z = anzeigeVon(aid), k = kosten(), ek = ekVon(a.sku);
  // Was ohne Anzeige pro Stück bleibt (gleiche Rechnung wie in den Artikel-Details)
  const bleibt = ek === null ? null : a.preis - gebuehrVon({ preis: a.preis, menge: 1, sku: a.sku, versandEin: 0 }, k) - ek - (k.verp[a.sku] !== undefined ? Number(k.verp[a.sku]) : k.verpackung) - k.versandProPaket;
  anzeigeFenster(`<h3>📣 ${z ? 'Anzeigentarif ändern' : 'Artikel bewerben'}</h3><p class="hinweis" style="margin:0">${esc(a.titel)}</p>`,
    { id: a.id, titel: a.titel, preis: a.preis, porto: 0, bestand: true, jetzt: z && !z.dynamisch ? z.tarif : 0, da: z, bleibt, vari: (a.varianten || []).length });
}
