// Vorschau: so ungefähr sieht das Angebot bei eBay aus (Suchergebnis + Angebotsseite am Handy).
'use strict';

function ebayVorschau() {
  const A = S.angebot, R = richtlinien || { versand: [], ruecknahme: [], zahlung: [] };
  const bilder = angebotBilder.map(b => b.vorschau);
  const vari = variAn(A) ? { ...variNorm(A), namen: variZwei(A.varianten) ? A.varianten.namen : [A.varianten.namen[0]], liste: variAktiv(A.varianten) } : null;
  const preise = vari ? vari.liste.map(z => +z.preis || 0).filter(p => p > 0) : [+A.preis || 0];
  const pMin = Math.min(...preise), pMax = Math.max(...preise);
  const preisText = !preise.length || !pMin ? '– €' : pMin === pMax ? euro(pMin) : `${euro(pMin)} – ${euro(pMax)}`;
  const menge = vari ? vari.liste.reduce((s, z) => s + (+z.menge || 0), 0) : +A.menge || 0;
  const zustand = (ZUSTAENDE.find(z => z[0] === A.zustand) || [, ''])[1];
  const name = (liste, id_) => (liste.find(p => p.id === id_) || liste.find(p => p.standard) || liste[0] || {}).name || '–';
  const bo = A.bo && A.bo.an && !vari, mr = A.mr && A.mr.an ? A.mr.stufen.map(s => +s || 0) : [];
  const merk = (A.merkmale || []).filter(m => String(m.wert || '').trim());
  const beschr = stilAktiv(A) ? beschreibungStil(A) : htmlSauber(A.beschreibung);
  const titel = A.titel.trim() || 'Noch kein Titel';
  const marke = (S.einst.marke || '').trim() || 'Dein Shop';

  const el = document.createElement('div');
  el.className = 'ev-hinter';
  el.innerHTML = `<div class="ev">
    <div class="ev-leiste"><b>👁️ Vorschau wie bei eBay</b><button class="ev-zu" aria-label="Schließen">✕</button></div>
    <div class="ev-tabs"><button data-ev="such" class="aktiv">In der Suche</button><button data-ev="seite">Angebotsseite</button></div>

    <div class="ev-teil" data-ev-teil="such">
      <p class="ev-hint">So erscheint dein Artikel in der eBay-Suche – das Hauptfoto und der Titel entscheiden, ob jemand klickt.</p>
      <div class="ev-such">
        <div class="ev-such-bild">${bilder[0] ? `<img src="${bilder[0]}" alt="">` : '<span>kein Foto</span>'}</div>
        <div class="ev-such-text">
          <div class="ev-such-titel">${esc(titel)}</div>
          <div class="ev-grau">${esc(zustand)} · Gewerblich</div>
          <div class="ev-preis">EUR ${preisText.replace(/\s*€/g, '')}</div>
          <div class="ev-grau">${bo ? 'oder Preisvorschlag' : 'Sofort-Kaufen'}</div>
          <div class="ev-grau">${esc(name(R.versand, A.versand))}</div>
          ${mr.some(Boolean) ? `<div class="ev-gruen">Bis ${Math.max(...mr)} % sparen mit Mengenrabatt</div>` : ''}
        </div>
      </div>
      <p class="ev-hint">Titel-Länge: ${A.titel.length}/80 Zeichen${A.titel.length < 60 ? ' – <b>Tipp:</b> mehr Suchwörter nutzen' : ' ✓'}</p>
    </div>

    <div class="ev-teil hidden" data-ev-teil="seite">
      <div class="ev-galerie">${bilder.length ? bilder.map(b => `<img src="${b}" alt="">`).join('') : '<div class="ev-leer">Noch keine Fotos</div>'}</div>
      <div class="ev-punkte">${bilder.length > 1 ? `Bild <span class="ev-nr">1</span> von ${bilder.length} – wischen` : ''}</div>
      <div class="ev-block">
        <h1 class="ev-titel">${esc(titel)}</h1>
        <div class="ev-verk"><span class="ev-logo">${esc(marke.slice(0, 1).toUpperCase())}</span><div><b>${esc(marke)}</b><div class="ev-grau">Gewerblicher Verkäufer</div></div></div>
        <div class="ev-preis gross">EUR ${preisText.replace(/\s*€/g, '')}</div>
        <div class="ev-grau">(inkl. MwSt.)</div>
        ${mr.some(Boolean) && !vari && pMin ? `<div class="ev-mr">${[1, ...mr.map((_, i) => i + 2)].map((n, i) => { const p = i ? pMin * (1 - mr[i - 1] / 100) : pMin; return i && !mr[i - 1] ? '' : `<div><b>${i === 3 ? '4 oder mehr' : n + ' kaufen'}</b><span>EUR ${p.toFixed(2).replace('.', ',')}/Stk.</span></div>`; }).join('')}</div>` : ''}
        <div class="ev-zeile"><span class="ev-grau">Artikelzustand:</span><b>${esc(zustand)}</b></div>
        ${vari ? vari.namen.filter(n => (n || '').trim()).map((n, i) => `<div class="ev-zeile"><span class="ev-grau">${esc(n)}:</span><select>${[...new Set(vari.liste.map(z => i ? z.w1 : z.w0).filter(Boolean))].map(w => `<option>${esc(w)}</option>`).join('')}</select></div>`).join('') : ''}
        <div class="ev-zeile"><span class="ev-grau">Stückzahl:</span><span>${menge > 10 ? 'Mehr als 10' : menge} verfügbar</span></div>
        <button class="ev-btn blau">Sofort-Kaufen</button>
        <button class="ev-btn">In den Warenkorb</button>
        ${bo ? '<button class="ev-btn">Preis vorschlagen</button>' : ''}
        <button class="ev-btn">♡ Auf die Beobachtungsliste</button>
      </div>
      <div class="ev-block">
        <h2>Versand, Rücknahme &amp; Zahlung</h2>
        <div class="ev-zeile"><span class="ev-grau">Versand:</span><span>${esc(name(R.versand, A.versand))}</span></div>
        <div class="ev-zeile"><span class="ev-grau">Standort:</span><span>${esc(A.plz || '–')}, Deutschland</span></div>
        <div class="ev-zeile"><span class="ev-grau">Rücknahme:</span><span>${esc(name(R.ruecknahme, A.ruecknahme))}</span></div>
        <div class="ev-zeile"><span class="ev-grau">Zahlung:</span><span>${esc(name(R.zahlung, A.zahlung))}</span></div>
      </div>
      ${merk.length ? `<div class="ev-block"><h2>Artikelmerkmale</h2><div class="ev-merk">${merk.map(m => `<span class="ev-grau">${esc(m.name)}</span><span>${esc(m.wert)}</span>`).join('')}</div></div>` : ''}
      <div class="ev-block"><h2>Artikelbeschreibung des Verkäufers</h2><div class="ev-beschr">${beschr || '<p class="ev-grau">Noch keine Beschreibung</p>'}</div></div>
      <p class="ev-hint" style="text-align:center">Vorschau – bei eBay kann es leicht anders aussehen.</p>
    </div>
  </div>`;
  document.body.appendChild(el);
  const y = window.scrollY; document.body.style.overflow = 'hidden';
  const zu = () => { el.remove(); document.body.style.overflow = ''; window.scrollTo(0, y); };
  el.querySelector('.ev-zu').onclick = zu;
  el.onclick = e => { if (e.target === el) zu(); };
  el.querySelectorAll('[data-ev]').forEach(b => b.onclick = () => {
    el.querySelectorAll('[data-ev]').forEach(x => x.classList.toggle('aktiv', x === b));
    el.querySelectorAll('[data-ev-teil]').forEach(t => t.classList.toggle('hidden', t.dataset.evTeil !== b.dataset.ev));
  });
  const g = el.querySelector('.ev-galerie'), nr = el.querySelector('.ev-nr');
  if (g && nr) g.onscroll = () => { nr.textContent = Math.round(g.scrollLeft / g.clientWidth) + 1; };
}

// ---------- Großansicht: Foto antippen → groß, wischen oder Pfeile zum Blättern ----------
function bildGross(quellen, start) {
  if (!quellen.length) return;
  let i = Math.max(0, Math.min(start, quellen.length - 1));
  const el = document.createElement('div');
  el.className = 'bg-hinter';
  el.innerHTML = `<button class="bg-zu" aria-label="Schließen">✕</button>
    <div class="bg-band">${quellen.map(q => `<div class="bg-seite"><img src="${q}" alt=""></div>`).join('')}</div>
    ${quellen.length > 1 ? '<button class="bg-pfeil links" aria-label="Vorheriges Bild">‹</button><button class="bg-pfeil rechts" aria-label="Nächstes Bild">›</button>' : ''}
    <div class="bg-nr"></div>`;
  document.body.appendChild(el);
  const band = el.querySelector('.bg-band'), nr = el.querySelector('.bg-nr');
  const zeigen = (n, sanft) => { i = (n + quellen.length) % quellen.length; band.scrollTo({ left: i * band.clientWidth, behavior: sanft ? 'smooth' : 'auto' }); nr.textContent = quellen.length > 1 ? `${i + 1} / ${quellen.length}` : ''; };
  zeigen(i, false);
  band.onscroll = () => { const n = Math.round(band.scrollLeft / band.clientWidth); if (n !== i) { i = n; nr.textContent = `${i + 1} / ${quellen.length}`; } };
  const zu = () => { el.remove(); document.removeEventListener('keydown', taste); document.body.style.overflow = ''; };
  const taste = e => { if (e.key === 'Escape') zu(); if (e.key === 'ArrowRight') zeigen(i + 1, true); if (e.key === 'ArrowLeft') zeigen(i - 1, true); };
  document.addEventListener('keydown', taste); document.body.style.overflow = 'hidden';
  el.querySelector('.bg-zu').onclick = zu;
  el.querySelector('.bg-pfeil.links')?.addEventListener('click', () => zeigen(i - 1, true));
  el.querySelector('.bg-pfeil.rechts')?.addEventListener('click', () => zeigen(i + 1, true));
  el.querySelectorAll('.bg-seite').forEach(s => s.onclick = e => { if (e.target === s) zu(); });
}
// Jedes Foto/Werbebild in einer Foto-Liste ist antippbar (Fotos oben, Werbebild-Vorschau)
document.addEventListener('click', e => {
  const t = e.target.closest('.fotos .foto img, #w-vorschau canvas, #w-vorschau img');
  if (!t || e.target.closest('button')) return;
  const box = t.closest('.fotos, #w-vorschau');
  const alle = [...box.querySelectorAll('.foto img, canvas, :scope > img')];
  bildGross(alle.map(x => x.tagName === 'CANVAS' ? x.toDataURL('image/jpeg', 0.9) : x.src), alle.indexOf(t));
});
