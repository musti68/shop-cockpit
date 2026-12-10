// Hilfsfunktionen für Bilder: Freistellen (Hintergrund entfernen) + Zeichen-Helfer. Genutzt von werbung.js.
'use strict';

const GROESSE = 1600; // eBay empfiehlt 1600 × 1600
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

function zeilen(ctx, text, breite) {
  const woerter = String(text).split(/\s+/).filter(Boolean), l = []; let z = '';
  for (const w of woerter) { const t = z ? z + ' ' + w : w; if (ctx.measureText(t).width > breite && z) { l.push(z); z = w; } else z = t; }
  if (z) l.push(z); return l;
}
function schrift(ctx, groesse, fett = true) { ctx.font = `${fett ? '700 ' : ''}${groesse}px system-ui, -apple-system, "Segoe UI", Arial, sans-serif`; }
function rundRechteck(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
