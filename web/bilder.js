// Bilderserie aus eigenen Produktfotos – alles im Browser per Canvas, nichts verlässt das Gerät.
// Hauptbild (freigestellt auf Weiß, optional mit Aufklebern), Funktionen (Pfeile + Beschriftung), Maße, Lieferumfang.
'use strict';

const GROESSE = 1600; // eBay empfiehlt 1600 × 1600
const FARBEN = { tuerkis: '#1f8a8a', gruen: '#2e8b57', petrol: '#23707f', rot: '#e0393e', rotDunkel: '#c62f34', blau: '#2563eb', text: '#1d2330' };

function serieStandard() {
  return { offen: true, quelle: 0, freistellen: true, toleranz: 38,
    arten: { haupt: true, funktionen: false, masse: false, lieferumfang: false },
    aufkleber: { versand: false, sameday: false, rueckgabe: false }, eigeneEcke: '', band: '', stern: ['', '', ''],
    funktionen: [], masse: { b: '', h: '', t: '', einheit: 'cm' }, teile: [], aktivPunkt: null };
}

// ---------- Freistellen + Aufhellen ----------
function bildAusB64(b) {
  return new Promise((ok, fehler) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => fehler(new Error('Foto nicht lesbar')); i.src = b.vorschau; });
}

// Liefert { canvas, ok } – canvas ist auf das Produkt zugeschnitten (mit Transparenz, wenn ok).
async function freistellen(b, an, toleranz) {
  const schluessel = (an ? 'f' : 'n') + toleranz;
  if (b._cut && b._cut.schluessel === schluessel) return b._cut;
  const img = await bildAusB64(b);
  const f = Math.min(1, 1200 / Math.max(img.width, img.height));
  const w = Math.round(img.width * f), h = Math.round(img.height * f);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.drawImage(img, 0, 0, w, h);
  const id = ctx.getImageData(0, 0, w, h), d = id.data;
  let ok = false, box = { x: 0, y: 0, w, h };

  if (an) {
    // Hintergrundfarbe = Median der Randpixel
    const rand = [];
    for (let x = 0; x < w; x += 2) { rand.push((x) * 4, ((h - 1) * w + x) * 4); }
    for (let y = 0; y < h; y += 2) { rand.push((y * w) * 4, (y * w + w - 1) * 4); }
    const median = k => { const v = rand.map(i => d[i + k]).sort((a, b) => a - b); return v[v.length >> 1]; };
    const bg = [median(0), median(1), median(2)];
    const nah = i => { const r = d[i] - bg[0], g = d[i + 1] - bg[1], bl = d[i + 2] - bg[2]; return Math.sqrt((r * r + g * g + bl * bl) / 3) < toleranz; };
    const randPasst = rand.filter(nah).length / rand.length;

    if (randPasst > 0.6) {
      // Flutfüllung vom Rand aus: alles, was zusammenhängend wie der Hintergrund aussieht
      const maske = new Uint8Array(w * h), q = new Int32Array(w * h); let kopf = 0, ende = 0;
      const rein = p => { if (!maske[p] && nah(p * 4)) { maske[p] = 1; q[ende++] = p; } };
      for (let x = 0; x < w; x++) { rein(x); rein((h - 1) * w + x); }
      for (let y = 0; y < h; y++) { rein(y * w); rein(y * w + w - 1); }
      while (kopf < ende) {
        const p = q[kopf++], x = p % w;
        if (x > 0) rein(p - 1); if (x < w - 1) rein(p + 1); if (p >= w) rein(p - w); if (p < w * (h - 1)) rein(p + w);
      }
      const anteilVorne = 1 - ende / (w * h);
      if (anteilVorne > 0.004 && anteilVorne < 0.92) {
        ok = true;
        // weiche Kante: Alpha zweimal 3×3 weichzeichnen
        let a = new Float32Array(w * h); for (let p = 0; p < w * h; p++) a[p] = maske[p] ? 0 : 255;
        for (let durchgang = 0; durchgang < 2; durchgang++) {
          const n = new Float32Array(w * h);
          for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            let s = 0, z = 0;
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h) { s += a[yy * w + xx]; z++; } }
            n[y * w + x] = s / z;
          }
          a = n;
        }
        let x0 = w, y0 = h, x1 = 0, y1 = 0;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const p = y * w + x; d[p * 4 + 3] = a[p];
          if (a[p] > 128) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        }
        if (x1 > x0 && y1 > y0) box = { x: Math.max(0, x0 - 4), y: Math.max(0, y0 - 4), w: Math.min(w, x1 + 5) - Math.max(0, x0 - 4), h: Math.min(h, y1 + 5) - Math.max(0, y0 - 4) };
      }
    }
  }

  // Aufhellen: Tonwerte des Produkts strecken, leicht aufhellen
  const lum = [];
  for (let p = 0; p < w * h; p += 3) { if (d[p * 4 + 3] > 200) lum.push(0.3 * d[p * 4] + 0.59 * d[p * 4 + 1] + 0.11 * d[p * 4 + 2]); }
  lum.sort((a, b) => a - b);
  const lo = lum[Math.floor(lum.length * 0.01)] || 0, hi = lum[Math.floor(lum.length * 0.99)] || 255;
  const faktor = Math.min(1.5, Math.max(1, 245 / Math.max(1, hi - lo))), versatz = Math.min(lo, 25);
  const tabelle = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v++) tabelle[v] = 255 * Math.pow(Math.min(1, Math.max(0, (v - versatz) * faktor / 255)), 0.9);
  for (let p = 0; p < d.length; p += 4) { d[p] = tabelle[d[p]]; d[p + 1] = tabelle[d[p + 1]]; d[p + 2] = tabelle[d[p + 2]]; }
  if (!ok) for (let p = 3; p < d.length; p += 4) d[p] = 255;
  ctx.putImageData(id, 0, 0);

  const aus = document.createElement('canvas'); aus.width = box.w; aus.height = box.h;
  aus.getContext('2d').drawImage(c, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h);
  b._cut = { schluessel, canvas: aus, ok };
  return b._cut;
}

// ---------- Zeichen-Helfer ----------
function einpassen(ctx, cut, feld, schatten, u) {
  const s = Math.min(feld.w / cut.canvas.width, feld.h / cut.canvas.height);
  const w = cut.canvas.width * s, h = cut.canvas.height * s;
  const r = { x: feld.x + (feld.w - w) / 2, y: feld.y + (feld.h - h) / 2, w, h };
  ctx.save();
  if (schatten && cut.ok) { ctx.shadowColor = 'rgba(0,0,0,.18)'; ctx.shadowBlur = 40 * u; ctx.shadowOffsetY = 18 * u; }
  ctx.drawImage(cut.canvas, r.x, r.y, w, h);
  ctx.restore();
  return r;
}
function zeilen(ctx, text, breite) {
  const woerter = String(text).split(/\s+/).filter(Boolean), l = []; let z = '';
  for (const w of woerter) { const t = z ? z + ' ' + w : w; if (ctx.measureText(t).width > breite && z) { l.push(z); z = w; } else z = t; }
  if (z) l.push(z); return l;
}
function schrift(ctx, groesse, fett = true) { ctx.font = `${fett ? '700 ' : ''}${groesse}px system-ui, -apple-system, "Segoe UI", Arial, sans-serif`; }
function rundRechteck(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function pfeil(ctx, x0, y0, x1, y1, u, farbe) {
  const wkl = Math.atan2(y1 - y0, x1 - x0), k = 26 * u;
  ctx.strokeStyle = ctx.fillStyle = farbe; ctx.lineWidth = 5 * u;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 - Math.cos(wkl) * k * 0.6, y1 - Math.sin(wkl) * k * 0.6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - k * Math.cos(wkl - 0.45), y1 - k * Math.sin(wkl - 0.45)); ctx.lineTo(x1 - k * Math.cos(wkl + 0.45), y1 - k * Math.sin(wkl + 0.45)); ctx.closePath(); ctx.fill();
}

// Symbole für die Aufkleber
function symbol(ctx, art, cx, cy, s) {
  ctx.save(); ctx.translate(cx, cy); ctx.fillStyle = ctx.strokeStyle = '#fff'; ctx.lineWidth = s * 0.09; ctx.lineCap = 'round';
  if (art === 'versand') {
    rundRechteck(ctx, -s * 0.55, -s * 0.32, s * 0.62, s * 0.5, s * 0.05); ctx.fill();
    ctx.beginPath(); ctx.moveTo(s * 0.1, -s * 0.14); ctx.lineTo(s * 0.36, -s * 0.14); ctx.lineTo(s * 0.55, s * 0.05); ctx.lineTo(s * 0.55, s * 0.18); ctx.lineTo(s * 0.1, s * 0.18); ctx.closePath(); ctx.fill();
    for (const x of [-s * 0.35, s * 0.32]) { ctx.beginPath(); ctx.arc(x, s * 0.22, s * 0.11, 0, 7); ctx.fill(); ctx.fillStyle = '#555'; ctx.beginPath(); ctx.arc(x, s * 0.22, s * 0.05, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; }
  } else if (art === 'sameday') {
    ctx.beginPath(); ctx.arc(0, 0, s * 0.4, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -s * 0.25); ctx.lineTo(0, 0); ctx.lineTo(s * 0.18, s * 0.1); ctx.stroke();
  } else if (art === 'rueckgabe') {
    ctx.beginPath(); ctx.arc(0, 0, s * 0.36, -Math.PI * 0.35, Math.PI * 1.45); ctx.stroke();
    const wx = Math.cos(-Math.PI * 0.35) * s * 0.36, wy = Math.sin(-Math.PI * 0.35) * s * 0.36;
    ctx.beginPath(); ctx.moveTo(wx - s * 0.2, wy - s * 0.12); ctx.lineTo(wx + s * 0.08, wy - s * 0.06); ctx.lineTo(wx - s * 0.02, wy + s * 0.2); ctx.closePath(); ctx.fill();
  } else {
    ctx.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? s * 0.17 : s * 0.4, w = -Math.PI / 2 + i * Math.PI / 5; ctx.lineTo(Math.cos(w) * r, Math.sin(w) * r); } ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
function rundAufkleber(ctx, cx, cy, r, farbe, art, text, u) {
  ctx.save();
  ctx.fillStyle = farbe; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
  ctx.setLineDash([10 * u, 8 * u]); ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 4 * u; ctx.beginPath(); ctx.arc(cx, cy, r * 0.9, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  symbol(ctx, art, cx, cy - r * 0.32, r * 0.62);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  let gr = 46 * u; schrift(ctx, gr); let l = zeilen(ctx, text.toUpperCase(), r * 1.45);
  while (l.length > 3 && gr > 28 * u) { gr -= 4 * u; schrift(ctx, gr); l = zeilen(ctx, text.toUpperCase(), r * 1.45); }
  l.slice(0, 3).forEach((z, i) => ctx.fillText(z, cx, cy + r * 0.28 + (i - (Math.min(3, l.length) - 1) / 2) * gr * 1.1));
  ctx.restore();
}
function sternAufkleber(ctx, cx, cy, r, texte, u) {
  ctx.save();
  ctx.fillStyle = FARBEN.rot; ctx.beginPath();
  for (let i = 0; i < 32; i++) { const rr = i % 2 ? r * 0.8 : r, w = i * Math.PI / 16; ctx.lineTo(cx + Math.cos(w) * rr, cy + Math.sin(w) * rr); }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = FARBEN.rotDunkel; ctx.beginPath(); ctx.arc(cx, cy, r * 0.68, 0, 7); ctx.fill();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const [oben, mitte, unten] = texte;
  ctx.fillStyle = '#fff';
  if (oben) { schrift(ctx, 40 * u); ctx.fillText(oben.toUpperCase(), cx, cy - r * 0.36); }
  if (mitte) { let gr = 92 * u; schrift(ctx, gr); while (ctx.measureText(mitte).width > r * 1.25 && gr > 40 * u) { gr -= 4 * u; schrift(ctx, gr); } ctx.fillText(mitte, cx, cy + (oben ? 0 : -r * 0.1)); }
  if (unten) { ctx.fillStyle = '#ffd27a'; schrift(ctx, 38 * u); ctx.fillText(unten, cx, cy + r * 0.38); }
  ctx.restore();
}
function band(ctx, text, cx, y, u, farbe = FARBEN.gruen) {
  schrift(ctx, 52 * u); const w = Math.min(ctx.measureText(text.toUpperCase()).width + 90 * u, 900 * u), h = 104 * u;
  ctx.save(); ctx.fillStyle = farbe; rundRechteck(ctx, cx - w / 2, y, w, h, h / 2); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text.toUpperCase(), cx, y + h / 2 + 2 * u, w - 50 * u); ctx.restore();
}

// ---------- Die vier Bildarten ----------
const AUFKLEBER = [['versand', 'Gratis Versand', FARBEN.tuerkis], ['sameday', 'Versand am selben Tag', FARBEN.gruen], ['rueckgabe', 'Kostenlose Rückgabe', FARBEN.petrol]];
const letzteRechtecke = {};

function malHaupt(ctx, s, cut, cfg) {
  const u = s / GROESSE;
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, s, s);
  const aufkleber = AUFKLEBER.filter(([k]) => cfg.aufkleber[k]).map(([k, t, f]) => [k, t, f]);
  if (cfg.eigeneEcke.trim()) aufkleber.push(['eigen', cfg.eigeneEcke.trim(), FARBEN.blau]);
  const stern = cfg.stern.some(t => t.trim());
  const deko = aufkleber.length || stern || cfg.band.trim();
  const feld = deko ? { x: 300 * u, y: (cfg.band.trim() ? 250 : 160) * u, w: 1000 * u, h: (cfg.band.trim() ? 1150 : 1240) * u } : { x: 110 * u, y: 110 * u, w: 1380 * u, h: 1380 * u };
  einpassen(ctx, cut, feld, true, u);
  // Ecken: links oben, links unten, rechts unten, rechts oben (rechts oben bleibt frei für den Stern)
  const ecken = [[225, 225], [225, 1375], [1375, 1375], [1375, 225]].slice(0, stern ? 3 : 4);
  aufkleber.slice(0, ecken.length).forEach(([k, t, f], i) => rundAufkleber(ctx, ecken[i][0] * u, ecken[i][1] * u, 195 * u, f, k, t, u));
  if (stern) sternAufkleber(ctx, 1370 * u, 235 * u, 215 * u, cfg.stern.map(t => t.trim()), u);
  if (cfg.band.trim()) band(ctx, cfg.band.trim(), s / 2, 70 * u, u);
}

function malFunktionen(ctx, s, cut, cfg) {
  const u = s / GROESSE;
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, s, s);
  const r = einpassen(ctx, cut, { x: 480 * u, y: 150 * u, w: 640 * u, h: 1300 * u }, true, u);
  letzteRechtecke.funktionen = { x: r.x / u, y: r.y / u, w: r.w / u, h: r.h / u };
  const liste = cfg.funktionen.filter(f => f.text.trim()).slice(0, 6);
  const links = liste.filter((_, i) => i % 2 === 0), rechts = liste.filter((_, i) => i % 2 === 1);
  const seite = (l, istLinks) => l.forEach((f, k) => {
    const i = liste.indexOf(f);
    const px = r.x + (f.x ?? 0.5) * r.w, py = r.y + (f.y ?? (i + 1) / (liste.length + 1)) * r.h;
    const bw = 400 * u, ly = (200 + (k + 0.5) * (1200 / l.length)) * u;
    schrift(ctx, 46 * u); const z = zeilen(ctx, f.text, bw - 50 * u).slice(0, 3), bh = (z.length * 54 + 40) * u;
    const bx = istLinks ? 50 * u : s - 50 * u - bw, by = ly - bh / 2;
    pfeil(ctx, istLinks ? bx + bw : bx, ly, px, py, u, FARBEN.blau);
    ctx.fillStyle = '#fff'; ctx.strokeStyle = FARBEN.blau; ctx.lineWidth = 5 * u; rundRechteck(ctx, bx, by, bw, bh, 24 * u); ctx.fill(); ctx.stroke();
    ctx.fillStyle = FARBEN.text; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    z.forEach((t, j) => ctx.fillText(t, bx + bw / 2, by + (20 + 27 + j * 54) * u));
    ctx.fillStyle = FARBEN.blau; ctx.strokeStyle = '#fff'; ctx.lineWidth = 5 * u; ctx.beginPath(); ctx.arc(px, py, 14 * u, 0, 7); ctx.fill(); ctx.stroke();
  });
  seite(links, true); seite(rechts, false);
}

function malMasse(ctx, s, cut, cfg) {
  const u = s / GROESSE, m = cfg.masse, e = ' ' + m.einheit;
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, s, s);
  const r = einpassen(ctx, cut, { x: 300 * u, y: 300 * u, w: 950 * u, h: 950 * u }, true, u);
  ctx.strokeStyle = ctx.fillStyle = '#333'; ctx.lineWidth = 5 * u; schrift(ctx, 60 * u); ctx.textBaseline = 'middle';
  const strich = (x0, y0, x1, y1) => { pfeil(ctx, (x0 + x1) / 2, (y0 + y1) / 2, x0, y0, u, '#333'); pfeil(ctx, (x0 + x1) / 2, (y0 + y1) / 2, x1, y1, u, '#333'); };
  const zahl = v => String(v).replace('.', ',');
  if (m.b) { const y = r.y + r.h + 90 * u; strich(r.x, y, r.x + r.w, y); ctx.beginPath(); ctx.moveTo(r.x, y - 30 * u); ctx.lineTo(r.x, y + 30 * u); ctx.moveTo(r.x + r.w, y - 30 * u); ctx.lineTo(r.x + r.w, y + 30 * u); ctx.stroke(); ctx.textAlign = 'center'; ctx.fillText(zahl(m.b) + e, r.x + r.w / 2, y + 75 * u); }
  if (m.h) { const x = r.x + r.w + 90 * u; strich(x, r.y, x, r.y + r.h); ctx.beginPath(); ctx.moveTo(x - 30 * u, r.y); ctx.lineTo(x + 30 * u, r.y); ctx.moveTo(x - 30 * u, r.y + r.h); ctx.lineTo(x + 30 * u, r.y + r.h); ctx.stroke(); ctx.textAlign = 'left'; ctx.fillText(zahl(m.h) + e, x + 40 * u, r.y + r.h / 2); }
  if (m.t) { const x0 = r.x + r.w, y0 = r.y, x1 = x0 + 130 * u, y1 = y0 - 130 * u; strich(x0, y0 - 40 * u, x1, y1 - 40 * u); ctx.textAlign = 'left'; ctx.fillText(zahl(m.t) + e, x1 + 20 * u, y1 - 60 * u); }
}

function malLieferumfang(ctx, s, teile, u) {
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, s, s);
  ctx.fillStyle = FARBEN.text; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; schrift(ctx, 84 * u); ctx.fillText('Lieferumfang', s / 2, 130 * u);
  const n = teile.length; if (!n) return;
  const sp = n <= 2 ? n : n <= 4 ? 2 : 3, zl = Math.ceil(n / sp);
  const x0 = 70 * u, y0 = 230 * u, bw = (s - 2 * x0 - (sp - 1) * 30 * u) / sp, bh = (s - y0 - 70 * u - (zl - 1) * 30 * u) / zl;
  teile.forEach((t, i) => {
    const x = x0 + (i % sp) * (bw + 30 * u), y = y0 + Math.floor(i / sp) * (bh + 30 * u);
    ctx.fillStyle = '#f5f6f8'; rundRechteck(ctx, x, y, bw, bh, 28 * u); ctx.fill();
    const capH = t.text ? 120 * u : 0;
    einpassen(ctx, t.cut, { x: x + 30 * u, y: y + 30 * u, w: bw - 60 * u, h: bh - 60 * u - capH }, false, u);
    if (t.text) { ctx.fillStyle = FARBEN.text; schrift(ctx, 50 * u); const z = zeilen(ctx, t.text, bw - 40 * u).slice(0, 2); z.forEach((zz, j) => ctx.fillText(zz, x + bw / 2, y + bh - capH / 2 - 20 * u + (j - (z.length - 1) / 2) * 56 * u)); }
  });
}

// ---------- Oberfläche (Teil von „Anbieten“) ----------
const ARTEN = [['haupt', 'Hauptbild'], ['funktionen', 'Funktionen'], ['masse', 'Maße'], ['lieferumfang', 'Lieferumfang']];
const quellFotos = () => angebotBilder.filter(b => !b.serie);

function serieKarte() {
  const c = S.serie, q = quellFotos();
  if (c.quelle >= q.length) c.quelle = 0;
  const hk = (k, t) => `<label style="display:inline-flex;gap:6px;align-items:center;margin:4px 12px 4px 0;color:var(--text);font-size:14px"><input type="checkbox" style="width:auto" ${k}> ${t}</label>`;
  if (!q.length) return '<div class="karte"><h3>🎨 Bilderserie</h3><p class="hinweis">Bitte zuerst oben mindestens ein eigenes Produktfoto hinzufügen.</p></div>';
  while (c.funktionen.length < 4) c.funktionen.push({ text: '', x: null, y: null });
  return `<div class="karte" id="serie"><div class="zeile" style="justify-content:space-between"><h3 style="margin:0">🎨 Bilderserie aus deinen Fotos</h3><button class="btn ghost klein" id="s-zu">Schließen</button></div>
    <p class="hinweis" style="background:#fef3c7;color:#92400e;padding:8px 10px;border-radius:8px;margin-top:10px">⚠️ eBay erlaubt eigentlich keinen Text auf Fotos – Aufkleber und Pfeile auf eigenes Risiko. Hauptbild ohne Aufkleber ist okay.</p>

    <label>Produktfoto (daraus werden die Bilder gemacht)</label>
    <div class="fotos">${q.map((b, i) => `<button class="foto" data-s-quelle="${i}" style="padding:0;cursor:pointer;${i === c.quelle ? 'outline:3px solid var(--blau)' : ''}"><img src="${b.vorschau}" alt=""></button>`).join('')}</div>
    <div class="zeile">${hk(`id="s-frei" ${c.freistellen ? 'checked' : ''}`, 'Hintergrund entfernen (weiß)')}
      <span class="hinweis">Empfindlichkeit</span><input type="range" id="s-tol" min="10" max="80" value="${c.toleranz}" style="width:140px"></div>
    <p class="hinweis" id="s-status"></p>

    <label>Welche Bilder?</label>
    <div>${ARTEN.map(([k, t]) => hk(`data-s-art="${k}" ${c.arten[k] ? 'checked' : ''}`, t)).join('')}</div>

    ${c.arten.haupt ? `<h3 style="margin-top:14px">Hauptbild – Aufkleber (optional)</h3>
      <div>${AUFKLEBER.map(([k, t]) => hk(`data-s-auf="${k}" ${c.aufkleber[k] ? 'checked' : ''}`, t)).join('')}</div>
      <div class="raster2"><div><label>Eigener Aufkleber (Ecke)</label><input id="s-ecke" maxlength="30" value="${esc(c.eigeneEcke)}" placeholder="z. B. 2 Jahre Garantie"></div>
      <div><label>Band oben</label><input id="s-band" maxlength="30" value="${esc(c.band)}" placeholder="z. B. 2 Kabel integriert"></div></div>
      <label>Stern rechts oben (z. B. AKKU / 10.000 / mAh)</label>
      <div class="zeile">${[0, 1, 2].map(i => `<input data-s-stern="${i}" maxlength="${i === 1 ? 10 : 14}" style="flex:1;min-width:80px" value="${esc(c.stern[i])}" placeholder="${['oben', 'groß', 'unten'][i]}">`).join('')}</div>` : ''}

    ${c.arten.funktionen ? `<h3 style="margin-top:14px">Funktionen</h3>
      <p class="hinweis">Kurze Stichworte. Mit 📍 wählen und dann auf das große Vorschaubild tippen, wohin der Pfeil zeigen soll.</p>
      ${c.funktionen.map((f, i) => `<div class="zeile" style="margin-bottom:6px"><input data-s-fkt="${i}" maxlength="40" style="flex:1" value="${esc(f.text)}" placeholder="z. B. USB-C-Anschluss">
        <button class="btn klein ${c.aktivPunkt === i ? '' : 'ghost'}" data-s-punkt="${i}" title="Pfeilziel setzen">📍</button></div>`).join('')}
      ${c.funktionen.length < 6 ? '<button class="btn ghost klein" id="s-fkt-plus">+ Zeile</button>' : ''}` : ''}

    ${c.arten.masse ? `<h3 style="margin-top:14px">Maße</h3><div class="zeile">
      ${[['b', 'Breite'], ['h', 'Höhe'], ['t', 'Tiefe']].map(([k, t]) => `<div style="flex:1;min-width:80px"><label>${t}</label><input data-s-mass="${k}" inputmode="decimal" value="${esc(c.masse[k])}"></div>`).join('')}
      <div style="flex:1;min-width:80px"><label>Einheit</label><select id="s-einheit">${['cm', 'mm', 'm'].map(e => `<option ${e === c.masse.einheit ? 'selected' : ''}>${e}</option>`).join('')}</select></div></div>` : ''}

    ${c.arten.lieferumfang ? `<h3 style="margin-top:14px">Lieferumfang</h3><p class="hinweis">Fotos der einzelnen Teile oben hinzufügen, hier auswählen und beschriften.</p>
      ${q.map((b, i) => { const t = c.teile.find(x => x.bild === i) || { an: false, text: '' }; return `<div class="zeile" style="margin-bottom:6px"><img src="${b.vorschau}" style="width:44px;height:44px;object-fit:cover;border-radius:6px">
        <input type="checkbox" style="width:auto" data-s-teil-an="${i}" ${t.an ? 'checked' : ''}><input data-s-teil-text="${i}" maxlength="30" style="flex:1" value="${esc(t.text)}" placeholder="z. B. 1× Ladekabel"></div>`; }).join('')}` : ''}

    <label style="margin-top:14px">Vorschau</label>
    <div id="s-vorschau" class="fotos"></div>
    <div id="s-gross"></div>
    <div class="zeile rechts" style="margin-top:10px"><button class="btn gruen" id="s-los">✅ Bilder übernehmen</button></div>
  </div>`;
}

let serieTimer;
function serieVerbinden() {
  const c = S.serie, $ = id => document.getElementById(id);
  if (!$('serie')) return;
  const neu = (neuZeichnen = true) => { speichern(); if (neuZeichnen) anbieten(); else { clearTimeout(serieTimer); serieTimer = setTimeout(serieVorschau, 250); } };
  $('s-zu').onclick = () => { c.offen = false; neu(); };
  document.querySelectorAll('[data-s-quelle]').forEach(b => b.onclick = () => { c.quelle = +b.dataset.sQuelle; neu(); });
  $('s-frei').onchange = e => { c.freistellen = e.target.checked; neu(false); };
  $('s-tol').oninput = e => { c.toleranz = +e.target.value; neu(false); };
  document.querySelectorAll('[data-s-art]').forEach(el => el.onchange = () => { c.arten[el.dataset.sArt] = el.checked; neu(); });
  document.querySelectorAll('[data-s-auf]').forEach(el => el.onchange = () => { c.aufkleber[el.dataset.sAuf] = el.checked; neu(false); });
  const txt = (id, k) => { const el = $(id); if (el) el.oninput = () => { c[k] = el.value; neu(false); }; };
  txt('s-ecke', 'eigeneEcke'); txt('s-band', 'band');
  document.querySelectorAll('[data-s-stern]').forEach(el => el.oninput = () => { c.stern[+el.dataset.sStern] = el.value; neu(false); });
  document.querySelectorAll('[data-s-fkt]').forEach(el => el.oninput = () => { c.funktionen[+el.dataset.sFkt].text = el.value; neu(false); });
  document.querySelectorAll('[data-s-punkt]').forEach(el => el.onclick = () => { const i = +el.dataset.sPunkt; c.aktivPunkt = c.aktivPunkt === i ? null : i; neu(); });
  const plus = $('s-fkt-plus'); if (plus) plus.onclick = () => { c.funktionen.push({ text: '', x: null, y: null }); neu(); };
  document.querySelectorAll('[data-s-mass]').forEach(el => el.oninput = () => { c.masse[el.dataset.sMass] = el.value.trim(); neu(false); });
  const ein = $('s-einheit'); if (ein) ein.onchange = () => { c.masse.einheit = ein.value; neu(false); };
  const teil = i => { let t = c.teile.find(x => x.bild === i); if (!t) { t = { bild: i, an: false, text: '' }; c.teile.push(t); } return t; };
  document.querySelectorAll('[data-s-teil-an]').forEach(el => el.onchange = () => { teil(+el.dataset.sTeilAn).an = el.checked; neu(false); });
  document.querySelectorAll('[data-s-teil-text]').forEach(el => el.oninput = () => { teil(+el.dataset.sTeilText).text = el.value; neu(false); });
  $('s-los').onclick = serieUebernehmen;
  serieVorschau();
}

async function serieVorschau() {
  const box = document.getElementById('s-vorschau'); if (!box) return;
  const c = S.serie;
  try {
    const { bilder, ok } = await serieMalen(quellFotos(), c, 480);
    const st = document.getElementById('s-status');
    if (st) st.innerHTML = !c.freistellen ? 'Hintergrund bleibt erhalten (nur aufgehellt und zugeschnitten).'
      : ok ? '✓ Hintergrund entfernt. Prüfe die Kanten in der Vorschau – ggf. Empfindlichkeit anpassen.'
      : '<b>Hintergrund konnte nicht sicher erkannt werden – er bleibt erhalten</b> (nur aufgehellt). Tipp: Produkt vor einer einfarbigen, hellen Fläche fotografieren, ohne Schatten am Bildrand.';
    box.innerHTML = '';
    bilder.forEach(b => { b.canvas.style.cssText = 'width:150px;height:150px;border:1px solid var(--linie);border-radius:8px'; box.appendChild(b.canvas); });
    const gross = document.getElementById('s-gross'); gross.innerHTML = '';
    const f = bilder.find(b => b.art === 'funktionen');
    if (f && c.aktivPunkt !== null) {
      const g = document.createElement('canvas'); g.width = g.height = 480; g.getContext('2d').drawImage(f.canvas, 0, 0);
      g.style.cssText = 'width:100%;max-width:480px;border:2px solid var(--blau);border-radius:8px;cursor:crosshair;display:block;margin-top:8px';
      gross.innerHTML = `<p class="hinweis">Tippe auf die Stelle für „${esc(c.funktionen[c.aktivPunkt].text || 'Zeile ' + (c.aktivPunkt + 1))}“:</p>`;
      gross.appendChild(g);
      g.onclick = e => {
        const r = g.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * GROESSE, y = (e.clientY - r.top) / r.height * GROESSE, p = letzteRechtecke.funktionen;
        const fk = c.funktionen[c.aktivPunkt];
        fk.x = Math.min(1, Math.max(0, (x - p.x) / p.w)); fk.y = Math.min(1, Math.max(0, (y - p.y) / p.h));
        c.aktivPunkt = null; speichern(); anbieten();
      };
    }
  } catch (e) { box.textContent = 'Vorschau fehlgeschlagen: ' + e.message; }
}

async function serieUebernehmen() {
  const knopf = document.getElementById('s-los'); knopf.disabled = true; knopf.textContent = 'Erstelle Bilder …';
  try {
    const q = quellFotos();
    const { bilder } = await serieMalen(q, S.serie, GROESSE);
    const neu = bilder.map(b => { const d = b.canvas.toDataURL('image/jpeg', 0.9); return { b64: d.split(',')[1], typ: 'image/jpeg', vorschau: d, ebayUrl: null, serie: b.art }; });
    angebotBilder = [...angebotBilder.filter(b => String(b.serie || '').startsWith('w-')), ...neu, ...q].slice(0, 24);
    S.serie.offen = false; S.angebot.geprueft = null; speichern(); anbieten();
    toast(`${neu.length} Bild${neu.length === 1 ? '' : 'er'} übernommen – das Hauptbild steht vorne`);
  } catch (e) { toast('Fehlgeschlagen: ' + e.message); knopf.disabled = false; knopf.textContent = '✅ Bilder übernehmen'; }
}

// Erzeugt die gewünschten Bilder. groesse = Vorschau (klein) oder 1600 fürs Hochladen.
async function serieMalen(quellen, cfg, groesse) {
  const q = quellen[Math.min(cfg.quelle, quellen.length - 1)];
  if (!q) return { bilder: [], ok: true };
  const cut = await freistellen(q, cfg.freistellen, cfg.toleranz);
  const neu = (art, mal) => { const c = document.createElement('canvas'); c.width = c.height = groesse; mal(c.getContext('2d')); return { art, canvas: c }; };
  const bilder = [];
  if (cfg.arten.haupt) bilder.push(neu('haupt', ctx => malHaupt(ctx, groesse, cut, cfg)));
  if (cfg.arten.funktionen) bilder.push(neu('funktionen', ctx => malFunktionen(ctx, groesse, cut, cfg)));
  if (cfg.arten.masse) bilder.push(neu('masse', ctx => malMasse(ctx, groesse, cut, cfg)));
  if (cfg.arten.lieferumfang) {
    const teile = [];
    for (const t of cfg.teile) { const b = quellen[t.bild]; if (b && t.an) teile.push({ cut: await freistellen(b, cfg.freistellen, cfg.toleranz), text: t.text.trim() }); }
    bilder.push(neu('lieferumfang', ctx => malLieferumfang(ctx, groesse, teile, groesse / GROESSE)));
  }
  return { bilder, ok: cut.ok };
}
