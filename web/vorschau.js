// Vorschau: so ungefähr sieht das Angebot bei eBay aus (Suchergebnis + Angebotsseite am Handy).
'use strict';

function ebayVorschau() {
  const A = S.angebot, R = richtlinien || { versand: [], ruecknahme: [], zahlung: [] };
  const bilder = bilderFuerEbay().map(b => b.vorschau);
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

  // Ohne Richtlinien stehen Versand und Rücknahme in der App selbst
  const direkt = ohneRichtlinien(), v = vd(), abh = abholung(A), vk = +String(v.kosten).replace(',', '.') || 0;
  const versandText = !direkt ? name(R.versand, A.versand) : abh === 'nur' ? 'Kein Versand, nur Abholung' : `${vk ? euro(vk) : 'Kostenlos'} · ${(versandListe || []).find(s => s.code === v.dienst)?.name || v.dienst || '–'}`;
  const rueckText = !direkt ? name(R.ruecknahme, A.ruecknahme) : v.rueckgabe === 'keine' ? 'Keine Rücknahme' : `${v.rueckgabe} Tage, ${v.rueckPorto === 'Seller' ? 'Verkäufer' : 'Käufer'} zahlt Rückversand`;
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
          <div class="ev-grau">${esc(versandText)}</div>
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
        <div class="ev-zeile"><span class="ev-grau">Versand:</span><span>${esc(versandText)}</span></div>
        ${abh === 'aus' ? '' : '<div class="ev-zeile"><span class="ev-grau">Abholung:</span><span>Kostenlos</span></div>'}
        <div class="ev-zeile"><span class="ev-grau">Standort:</span><span>${esc(A.plz || '–')}, Deutschland</span></div>
        <div class="ev-zeile"><span class="ev-grau">Rücknahme:</span><span>${esc(rueckText)}</span></div>
        <div class="ev-zeile"><span class="ev-grau">Zahlung:</span><span>${esc(direkt ? 'eBay-Zahlungsabwicklung' : name(R.zahlung, A.zahlung))}</span></div>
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
// extra (optional): { istKi(i), verbessern(i, wunsch) → neue Bildquelle, zurueck(i) → alte Bildquelle }
function bildGross(quellen, start, extra) {
  if (!quellen.length) return;
  let i = Math.max(0, Math.min(start, quellen.length - 1));
  const el = document.createElement('div');
  el.className = 'bg-hinter';
  el.innerHTML = `<button class="bg-zu" aria-label="Schließen">✕</button>
    <div class="bg-band">${quellen.map(q => `<div class="bg-seite"><img src="${q}" alt=""></div>`).join('')}</div>
    ${quellen.length > 1 ? '<button class="bg-pfeil links" aria-label="Vorheriges Bild">‹</button><button class="bg-pfeil rechts" aria-label="Nächstes Bild">›</button>' : ''}
    <div class="bg-unten"><div class="bg-nr"></div>
      ${extra ? `<div class="bg-ki hidden"><div class="zeile"><input id="bg-wunsch" placeholder="Was soll anders sein? z. B. Katze statt Hund" maxlength="300" enterkeyhint="go"><button class="btn" id="bg-los">✨ Verbessern</button></div>
        <div class="bg-ki-status"><span id="bg-status">Wunsch eintippen – Google ändert nur das.</span><button class="link-knopf hidden" id="bg-zurueck">↩ Vorher</button></div></div>` : ''}</div>`;
  document.body.appendChild(el);
  const band = el.querySelector('.bg-band'), nr = el.querySelector('.bg-nr'), ki = el.querySelector('.bg-ki');
  const vorher = {}; // Bildnummer → alte Quelle (für „Vorher“)
  const kiZeigen = () => {
    if (!ki) return;
    ki.classList.toggle('hidden', !extra.istKi(i));
    el.querySelector('#bg-zurueck').classList.toggle('hidden', !vorher[i]);
  };
  const nummer = () => { nr.textContent = quellen.length > 1 ? `${i + 1} / ${quellen.length}` : ''; kiZeigen(); };
  const zeigen = (n, sanft) => { i = (n + quellen.length) % quellen.length; band.scrollTo({ left: i * band.clientWidth, behavior: sanft ? 'smooth' : 'auto' }); nummer(); };
  zeigen(i, false);
  band.onscroll = () => { const n = Math.round(band.scrollLeft / band.clientWidth); if (n !== i) { i = n; nummer(); } };
  const zu = () => { el.remove(); document.removeEventListener('keydown', taste); document.body.style.overflow = ''; };
  const taste = e => { if (e.target.tagName === 'INPUT') return; if (e.key === 'Escape') zu(); if (e.key === 'ArrowRight') zeigen(i + 1, true); if (e.key === 'ArrowLeft') zeigen(i - 1, true); };
  document.addEventListener('keydown', taste); document.body.style.overflow = 'hidden';
  el.querySelector('.bg-zu').onclick = zu;
  el.querySelector('.bg-pfeil.links')?.addEventListener('click', () => zeigen(i - 1, true));
  el.querySelector('.bg-pfeil.rechts')?.addEventListener('click', () => zeigen(i + 1, true));
  el.querySelectorAll('.bg-seite').forEach(s => s.onclick = e => { if (e.target === s) zu(); });
  if (!ki) return;
  const eingabe = el.querySelector('#bg-wunsch'), los = el.querySelector('#bg-los'), status = el.querySelector('#bg-status');
  const bildSetzen = (n, src) => { el.querySelectorAll('.bg-seite img')[n].src = src; };
  los.onclick = async () => {
    const wunsch = eingabe.value.trim(), n = i;
    if (!wunsch) { eingabe.focus(); return; }
    los.disabled = eingabe.disabled = true; status.textContent = 'Google verbessert das Bild … (ca. 10–20 Sekunden)';
    el.querySelectorAll('.bg-seite')[n].classList.add('laedt');
    try {
      const alt = el.querySelectorAll('.bg-seite img')[n].src;
      const neu = await extra.verbessern(n, wunsch);
      vorher[n] = vorher[n] || alt; bildSetzen(n, neu);
      eingabe.value = ''; status.textContent = '✓ Verbessert – gefällt es nicht, „Vorher“ tippen oder neuen Wunsch eingeben.';
    } catch (e) { status.textContent = 'Hat nicht geklappt: ' + e.message; }
    el.querySelectorAll('.bg-seite')[n].classList.remove('laedt');
    los.disabled = eingabe.disabled = false; kiZeigen();
  };
  eingabe.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); los.onclick(); } };
  el.querySelector('#bg-zurueck').onclick = () => { const n = i; if (!vorher[n]) return; bildSetzen(n, extra.zurueck(n)); delete vorher[n]; status.textContent = 'Vorheriges Bild wiederhergestellt.'; kiZeigen(); };
}
// Jedes Foto/Werbebild in einer Foto-Liste ist antippbar (Fotos oben, Werbebild-Vorschau)
document.addEventListener('click', e => {
  const t = e.target.closest('.fotos .foto img, #w-vorschau canvas, #w-vorschau img');
  if (!t || e.target.closest('button') || fotoGezogen) return;
  const box = t.closest('.fotos, #w-vorschau');
  const alle = [...box.querySelectorAll('.foto img, canvas, :scope > img')];
  // Fotos des Angebots: KI-Bilder lassen sich dort nachbessern
  const extra = box.querySelector('[data-foto-weg]') && typeof kiBildVerbessern === 'function' ? {
    istKi: n => !!angebotBilder[n], // alle Fotos lassen sich verbessern
    verbessern: kiBildVerbessern,
    zurueck: kiBildZurueck,
  } : null;
  bildGross(alle.map(x => x.tagName === 'CANVAS' ? x.toDataURL('image/jpeg', 0.9) : x.src), alle.indexOf(t), extra);
});

// ---------- Fotos sortieren: gedrückt halten (kurz) und an die neue Stelle ziehen ----------
let fotoGezogen = false; // verhindert, dass nach dem Ziehen die Großansicht aufgeht
function fotosSortierbar(A) {
  const liste = document.querySelector('#inhalt .fotos');
  if (!liste) return;
  liste.querySelectorAll('.foto').forEach((f, nr) => {
    f.dataset.nr = nr; f.querySelectorAll('img').forEach(i => { i.draggable = false; });
    f.onpointerdown = e => {
      if (e.target.closest('button') || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const x0 = e.clientX, y0 = e.clientY;
      let ziehen = false, geist = null;
      const halten = setTimeout(() => {
        ziehen = true; fotoGezogen = true;
        if (navigator.vibrate) navigator.vibrate(20);
        const r = f.getBoundingClientRect();
        geist = f.cloneNode(true); geist.classList.add('foto-geist');
        Object.assign(geist.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
        document.body.appendChild(geist); f.classList.add('foto-platz');
      }, 250);
      const stopTouch = ev => { if (ziehen) ev.preventDefault(); };
      const bewegen = ev => {
        if (!ziehen) { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 10) ende(true); return; }
        geist.style.transform = `translate(${ev.clientX - x0}px, ${ev.clientY - y0}px) scale(1.08)`;
        const ziel = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('#inhalt .fotos .foto');
        if (ziel && ziel !== f && ziel.parentNode === f.parentNode) {
          const r = ziel.getBoundingClientRect(), danach = ev.clientX > r.left + r.width / 2;
          f.parentNode.insertBefore(f, danach ? ziel.nextSibling : ziel);
        }
      };
      const ende = abbruch => {
        clearTimeout(halten);
        document.removeEventListener('pointermove', bewegen); document.removeEventListener('pointerup', los); document.removeEventListener('pointercancel', los);
        document.removeEventListener('touchmove', stopTouch);
        if (geist) geist.remove(); f.classList.remove('foto-platz');
        if (!ziehen || abbruch === true || !f.isConnected) { setTimeout(() => { fotoGezogen = false; }, 50); return; }
        // neue Reihenfolge übernehmen (auch Foto-Zuordnung der Varianten mitziehen)
        const neu = [...liste.querySelectorAll('.foto')].map(x => +x.dataset.nr);
        if (neu.every((alt, i) => alt === i)) { setTimeout(() => { fotoGezogen = false; }, 50); return; }
        angebotBilder = neu.map(alt => angebotBilder[alt]);
        const V = A.varianten;
        if (V && V.fotos) for (const k of Object.keys(V.fotos)) V.fotos[k] = [].concat(V.fotos[k]).map(n => neu.indexOf(n)).filter(n => n >= 0);
        A.geprueft = null; speichern(); anbieten();
        setTimeout(() => { fotoGezogen = false; }, 50);
      };
      const los = () => ende(false);
      document.addEventListener('pointermove', bewegen); document.addEventListener('pointerup', los); document.addEventListener('pointercancel', los);
      document.addEventListener('touchmove', stopTouch, { passive: false });
    };
    f.oncontextmenu = e => e.preventDefault(); // kein Menü beim langen Drücken
  });
}
