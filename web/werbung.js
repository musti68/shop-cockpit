// Werbebilder + gestaltete Beschreibung im eigenen Shop-Stil.
// Aus einem Produktfoto entstehen 4 Bilder (Titel, Vorteile, Technische Daten, Lieferumfang) mit kurzen Texten.
'use strict';

const STILE = {
  graphit: { name: 'Graphit & Orange', bg: ['#15171d', '#2b303b'], akzent: '#ff7a1a', aufAkzent: '#15171d', text: '#ffffff', sub: '#c3c9d4', karte: 'rgba(255,255,255,.07)', linie: 'rgba(255,255,255,.12)' },
  nacht: { name: 'Nachtblau & Türkis', bg: ['#0a1430', '#1c2f6e'], akzent: '#2ee6d6', aufAkzent: '#0a1430', text: '#ffffff', sub: '#b9c6e6', karte: 'rgba(255,255,255,.07)', linie: 'rgba(255,255,255,.12)' },
  beere: { name: 'Beere & Gold', bg: ['#260b2b', '#5a1a4e'], akzent: '#fbbf24', aufAkzent: '#260b2b', text: '#ffffff', sub: '#e2c6dc', karte: 'rgba(255,255,255,.08)', linie: 'rgba(255,255,255,.14)' },
  hell: { name: 'Hell & Blau', bg: ['#ffffff', '#e9eef7'], akzent: '#2563eb', aufAkzent: '#ffffff', text: '#141a26', sub: '#566174', karte: '#ffffff', linie: 'rgba(20,26,38,.1)' },
};
const stil = () => STILE[S.einst.stil] || STILE.graphit;
const marke = () => (S.einst.marke || '').trim();
const leereWerbung = () => ({ headline: '', unterzeile: '', badges: ['', '', ''], vorteile: [0, 1, 2, 3].map(() => ({ titel: '', text: '' })), slogan: '', daten: [], lieferumfang: [], hinweis: '' });
function werbungAus(w) {
  const l = leereWerbung(); if (!w) return l;
  Object.assign(l, { headline: w.headline || '', unterzeile: w.unterzeile || '', slogan: w.slogan || '', hinweis: w.hinweis || '', daten: w.daten || [], lieferumfang: w.lieferumfang || [] });
  (w.badges || []).slice(0, 3).forEach((b, i) => l.badges[i] = b);
  (w.vorteile || []).slice(0, 4).forEach((v, i) => l.vorteile[i] = { titel: v.titel || '', text: v.text || '' });
  return l;
}

// ---------- Zeichnen ----------
function wHintergrund(ctx, s, st, u, glanz) {
  const g = ctx.createLinearGradient(0, 0, s * 0.4, s); g.addColorStop(0, st.bg[0]); g.addColorStop(1, st.bg[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
  if (glanz) { const r = ctx.createRadialGradient(glanz.x, glanz.y, 0, glanz.x, glanz.y, glanz.r); r.addColorStop(0, st.akzent + '55'); r.addColorStop(1, st.akzent + '00'); ctx.fillStyle = r; ctx.fillRect(0, 0, s, s); }
  // feine Deko-Linien
  ctx.save(); ctx.strokeStyle = st.linie; ctx.lineWidth = 3 * u;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(s * 1.05, s * -0.05, (520 + i * 140) * u, 0, 7); ctx.stroke(); }
  ctx.restore();
}
function wProdukt(ctx, cut, feld, u, st) {
  const s = Math.min(feld.w / cut.canvas.width, feld.h / cut.canvas.height), w = cut.canvas.width * s, h = cut.canvas.height * s;
  const x = feld.x + (feld.w - w) / 2, y = feld.y + (feld.h - h) / 2;
  ctx.save();
  if (cut.ok) { ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 60 * u; ctx.shadowOffsetY = 30 * u; ctx.drawImage(cut.canvas, x, y, w, h); }
  else { ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 50 * u; ctx.shadowOffsetY = 20 * u; ctx.fillStyle = '#fff'; rundRechteck(ctx, x, y, w, h, 40 * u); ctx.fill(); ctx.shadowColor = 'transparent'; rundRechteck(ctx, x, y, w, h, 40 * u); ctx.clip(); ctx.drawImage(cut.canvas, x, y, w, h); }
  ctx.restore();
  return { x, y, w, h };
}
function wText(ctx, text, x, y, breite, gr, farbe, opt = {}) {
  let g = gr; schrift(ctx, g, opt.fett !== false); let l = zeilen(ctx, text, breite);
  const max = opt.max || 2;
  while (l.length > max && g > gr * 0.6) { g -= 4; schrift(ctx, g, opt.fett !== false); l = zeilen(ctx, text, breite); }
  ctx.fillStyle = farbe; ctx.textAlign = opt.align || 'left'; ctx.textBaseline = 'top';
  l.slice(0, max).forEach((z, i) => ctx.fillText(z, x, y + i * g * (opt.zeile || 1.15)));
  return y + Math.min(l.length, max) * g * (opt.zeile || 1.15);
}
function wPille(ctx, text, x, y, u, st, gefuellt) {
  schrift(ctx, 40 * u); const w = ctx.measureText(text).width + 90 * u, h = 82 * u;
  ctx.save(); ctx.fillStyle = gefuellt ? st.akzent : st.karte; rundRechteck(ctx, x, y, w, h, h / 2); ctx.fill();
  if (!gefuellt) { ctx.strokeStyle = st.akzent; ctx.lineWidth = 3 * u; ctx.stroke(); ctx.fillStyle = st.akzent; ctx.beginPath(); ctx.arc(x + 34 * u, y + h / 2, 9 * u, 0, 7); ctx.fill(); }
  ctx.fillStyle = gefuellt ? st.aufAkzent : st.text; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(text, x + (gefuellt ? 45 : 58) * u, y + h / 2 + 2 * u);
  ctx.restore(); return w;
}
function wMarke(ctx, s, u, st) {
  const m = marke(); if (!m) return;
  ctx.save(); schrift(ctx, 38 * u); ctx.fillStyle = st.akzent; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  ctx.letterSpacing = 10 * u + 'px'; ctx.fillText(m.toUpperCase(), s / 2, 70 * u); ctx.restore();
}
function wFuss(ctx, s, u, st, text) {
  if (!text) return;
  schrift(ctx, 50 * u); const w = Math.min(ctx.measureText(text.toUpperCase()).width + 140 * u, s - 160 * u), h = 110 * u, x = (s - w) / 2, y = s - 170 * u;
  ctx.save(); ctx.fillStyle = st.akzent; rundRechteck(ctx, x, y, w, h, 24 * u); ctx.fill();
  ctx.fillStyle = st.aufAkzent; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text.toUpperCase(), s / 2, y + h / 2 + 2 * u, w - 60 * u); ctx.restore();
}
function wHaken(ctx, x, y, r, st, u) {
  ctx.save(); ctx.fillStyle = st.akzent; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = st.aufAkzent; ctx.lineWidth = 7 * u; ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(x - r * 0.42, y); ctx.lineTo(x - r * 0.1, y + r * 0.32); ctx.lineTo(x + r * 0.45, y - r * 0.32); ctx.stroke(); ctx.restore();
}

function malTitel(ctx, s, cut, W) {
  const u = s / GROESSE, st = stil();
  wHintergrund(ctx, s, st, u, { x: s / 2, y: 900 * u, r: 700 * u });
  wMarke(ctx, s, u, st);
  let y = wText(ctx, W.headline || 'Dein Produkt', s / 2, 150 * u, 1400 * u, 118 * u, st.text, { align: 'center', max: 2, zeile: 1.08 });
  if (W.unterzeile) y = wText(ctx, W.unterzeile, s / 2, y + 22 * u, 1300 * u, 52 * u, st.sub, { align: 'center', max: 1, fett: false });
  const badges = W.badges.filter(b => b.trim());
  const unten = W.slogan ? 1240 : 1330;
  wProdukt(ctx, cut, { x: 200 * u, y: y + 50 * u, w: 1200 * u, h: (unten - 40) * u - (y + 50 * u) - (badges.length ? 0 : 0) }, u, st);
  if (badges.length) {
    schrift(ctx, 40 * u); const breiten = badges.map(b => ctx.measureText(b).width + 90 * u), gesamt = breiten.reduce((a, b) => a + b, 0) + (badges.length - 1) * 24 * u;
    let x = (s - gesamt) / 2; badges.forEach((b, i) => { wPille(ctx, b, x, unten * u, u, st, false); x += breiten[i] + 24 * u; });
  }
  wFuss(ctx, s, u, st, W.slogan);
}

function malVorteile(ctx, s, cut, W) {
  const u = s / GROESSE, st = stil();
  wHintergrund(ctx, s, st, u, { x: 1180 * u, y: 850 * u, r: 560 * u });
  wMarke(ctx, s, u, st);
  wText(ctx, 'Deine Vorteile', 80 * u, 150 * u, 1440 * u, 96 * u, st.text, { max: 1 });
  wProdukt(ctx, cut, { x: 880 * u, y: 330 * u, w: 660 * u, h: 1150 * u }, u, st);
  const l = W.vorteile.filter(v => v.titel.trim()).slice(0, 4); if (!l.length) return;
  const top = 320 * u, platz = 1200 * u, gap = 28 * u, h = Math.min(300 * u, (platz - gap * (l.length - 1)) / l.length);
  l.forEach((v, i) => {
    const x = 80 * u, y = top + i * (h + gap), w = 760 * u;
    ctx.save(); ctx.fillStyle = st.karte; rundRechteck(ctx, x, y, w, h, 30 * u); ctx.fill(); ctx.strokeStyle = st.linie; ctx.lineWidth = 2 * u; ctx.stroke(); ctx.restore();
    ctx.fillStyle = st.akzent; schrift(ctx, 50 * u); ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText(String(i + 1).padStart(2, '0'), x + 36 * u, y + 34 * u);
    const ty = wText(ctx, v.titel, x + 130 * u, y + 34 * u, w - 170 * u, 52 * u, st.text, { max: 1 });
    if (v.text) wText(ctx, v.text, x + 130 * u, ty + 14 * u, w - 170 * u, 40 * u, st.sub, { max: h > 240 * u ? 3 : 2, fett: false, zeile: 1.25 });
  });
}

function malDaten(ctx, s, cut, W) {
  const u = s / GROESSE, st = stil();
  wHintergrund(ctx, s, st, u, { x: s / 2, y: 470 * u, r: 450 * u });
  wMarke(ctx, s, u, st);
  wText(ctx, 'Technische Daten', s / 2, 150 * u, 1400 * u, 96 * u, st.text, { align: 'center', max: 1 });
  const d = W.daten.filter(x => x.name && x.wert).slice(0, 7);
  const zeileH = 104 * u, tabH = d.length * zeileH, tabY = s - 90 * u - tabH;
  wProdukt(ctx, cut, { x: 350 * u, y: 300 * u, w: 900 * u, h: tabY - 60 * u - 300 * u }, u, st);
  d.forEach((z, i) => {
    const y = tabY + i * zeileH;
    if (i % 2 === 0) { ctx.fillStyle = st.karte; rundRechteck(ctx, 120 * u, y, 1360 * u, zeileH, 20 * u); ctx.fill(); }
    ctx.textBaseline = 'middle'; schrift(ctx, 42 * u, false); ctx.fillStyle = st.sub; ctx.textAlign = 'left'; ctx.fillText(z.name, 170 * u, y + zeileH / 2, 560 * u);
    schrift(ctx, 44 * u); ctx.fillStyle = st.text; ctx.textAlign = 'right'; ctx.fillText(z.wert, 1430 * u, y + zeileH / 2, 700 * u);
  });
}

function malUmfang(ctx, s, cut, W) {
  const u = s / GROESSE, st = stil();
  wHintergrund(ctx, s, st, u, { x: 450 * u, y: 800 * u, r: 520 * u });
  wMarke(ctx, s, u, st);
  wText(ctx, 'Lieferumfang', 80 * u, 150 * u, 1440 * u, 96 * u, st.text, { max: 1 });
  wProdukt(ctx, cut, { x: 80 * u, y: 330 * u, w: 720 * u, h: 900 * u }, u, st);
  const l = W.lieferumfang.filter(Boolean).slice(0, 6);
  l.forEach((t, i) => { const y = 380 * u + i * 140 * u; wHaken(ctx, 905 * u, y + 38 * u, 36 * u, st, u); wText(ctx, t, 970 * u, y + 10 * u, 560 * u, 46 * u, st.text, { max: 2 }); });
  if (W.hinweis) {
    const x = 80 * u, y = 1300 * u, w = 1440 * u, h = 160 * u;
    ctx.save(); ctx.strokeStyle = st.akzent; ctx.lineWidth = 4 * u; ctx.fillStyle = st.karte; rundRechteck(ctx, x, y, w, h, 28 * u); ctx.fill(); ctx.stroke(); ctx.restore();
    ctx.fillStyle = st.akzent; schrift(ctx, 64 * u); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('i', x + 80 * u, y + h / 2);
    wText(ctx, W.hinweis, x + 150 * u, y + 46 * u, w - 200 * u, 46 * u, st.text, { max: 2 });
  }
}

// Liefert die Bilder als Canvas. groesse = Vorschau (klein) oder 1600 fürs Hochladen.
// Szenenbild: ganzes Foto (z. B. Produkt in Benutzung) randlos, unten Verlauf mit kurzem Text
function malSzene(ctx, s, img, W, text, nr) {
  const u = s / GROESSE, st = stil();
  const f = Math.max(s / img.width, s / img.height), w = img.width * f, h = img.height * f;
  ctx.drawImage(img, (s - w) / 2, (s - h) / 2, w, h);
  const g = ctx.createLinearGradient(0, s * 0.42, 0, s); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.55, st.bg[0] + 'cc'); g.addColorStop(1, st.bg[0] + 'f5');
  ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
  const m = marke();
  if (m) { ctx.save(); schrift(ctx, 34 * u); ctx.letterSpacing = 8 * u + 'px'; const bw = ctx.measureText(m.toUpperCase()).width + 70 * u;
    ctx.fillStyle = 'rgba(0,0,0,.45)'; rundRechteck(ctx, 60 * u, 60 * u, bw, 76 * u, 38 * u); ctx.fill();
    ctx.fillStyle = st.akzent; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillText(m.toUpperCase(), 95 * u, 100 * u); ctx.restore(); }
  ctx.fillStyle = st.akzent; rundRechteck(ctx, 90 * u, s - 470 * u, 120 * u, 14 * u, 7 * u); ctx.fill();
  if (nr) { schrift(ctx, 40 * u); ctx.fillStyle = st.akzent; ctx.textAlign = 'right'; ctx.textBaseline = 'top'; ctx.fillText(String(nr).padStart(2, '0'), s - 90 * u, s - 490 * u); }
  const y = wText(ctx, text.titel, 90 * u, s - 420 * u, s - 180 * u, 104 * u, '#fff', { max: 2, zeile: 1.05 });
  if (text.text) wText(ctx, text.text, 90 * u, y + 24 * u, s - 180 * u, 50 * u, 'rgba(255,255,255,.85)', { max: 2, fett: false, zeile: 1.25 });
}

// Fotos der Reihe nach: 1 = Titelbild, 2 = Vorteile, 3 = Technische Daten, 4 = Lieferumfang, ab 5 = Szenenbilder.
// Bilder, deren Hintergrund sich sauber entfernen lässt (eigene Produktfotos, KI-Freisteller/-Perspektive)
const KLAR = ['freisteller', 'perspektive'];
const kiSzenenBild = b => !!b.ki && !KLAR.includes(b.szene);
let werbungQuellen = new Set(); // welche Fotos zuletzt in Werbebildern verbaut wurden
async function werbungMalen(groesse) {
  // Sind KI-Bilder da, entstehen die Werbebilder NUR aus ihnen – das eigene Foto nur, solange es keine KI-Bilder gibt
  const alle = angebotBilder.filter(b => !b.serie), kiBilder = alle.filter(b => b.ki);
  const quellen = kiBilder.length ? kiBilder : alle;
  if (!quellen.length) return [];
  const c = S.serie || {};
  const W = S.angebot.werbung || leereWerbung();
  const vort = W.vorteile.filter(v => v.titel.trim());
  // Welche Tafeln gibt es? Jede bekommt ein ANDERES Bild – erst saubere KI-Bilder, dann eigene Fotos, dann KI-Szenen (gerahmt)
  const tafeln = ['w-titel', vort.length && 'w-vorteile', W.daten.length && 'w-daten', (W.lieferumfang.length || W.hinweis) && 'w-umfang'].filter(Boolean);
  const rang = b => b.szene === 'freisteller' ? 0 : b.szene === 'perspektive' ? 1 : !b.ki ? 2 : b.szene === 'detail' ? 3 : b.szene === 'studio' ? 4 : 5;
  const reihe = [...quellen].sort((a, b) => rang(a) - rang(b));
  // Szenen (randlos mit Text) behalten wir vorrangig für Szenenbilder, solange genug andere Bilder für die Tafeln da sind
  const nichtSzene = reihe.filter(b => !kiSzenenBild(b)), szeneListe = reihe.filter(kiSzenenBild);
  const frei = Math.max(0, tafeln.length - nichtSzene.length);
  const fuerTafeln = [...nichtSzene, ...szeneListe.slice(0, Math.max(0, Math.min(frei, szeneListe.length - 1)))];
  if (!fuerTafeln.length) fuerTafeln.push(...szeneListe);
  const szenen = [...szeneListe.filter(b => !fuerTafeln.includes(b)), ...nichtSzene.filter(b => !b.ki).slice(tafeln.length)].slice(0, 4);
  const cuts = new Map();
  const cutVon = async i => {
    const b = fuerTafeln[i % fuerTafeln.length];
    if (!cuts.has(b)) cuts.set(b, await freistellen(b, !kiSzenenBild(b) && c.freistellen !== false, c.toleranz || 38));
    return cuts.get(b);
  };
  const neu = (art, mal) => { const cv = document.createElement('canvas'); cv.width = cv.height = groesse; mal(cv.getContext('2d')); return { art, canvas: cv }; };
  const maler = { 'w-titel': malTitel, 'w-vorteile': malVorteile, 'w-daten': malDaten, 'w-umfang': malUmfang };
  const l = [];
  for (let i = 0; i < tafeln.length; i++) { const k = await cutVon(i); l.push(neu(tafeln[i], ctx => maler[tafeln[i]](ctx, groesse, k, W))); }
  // KI-Szenen (in Benutzung, Wohnraum …) als randlose Szenenbilder mit je einem Vorteil
  const texte = vort.length ? vort : [{ titel: W.slogan || W.headline || '', text: W.unterzeile || '' }];
  for (let j = 0; j < szenen.length; j++) {
    const img = await bildAusB64(szenen[j]), t = texte[j % texte.length];
    if (t.titel) l.push(neu('w-szene' + j, ctx => malSzene(ctx, groesse, img, W, t, j % texte.length + 1)));
  }
  werbungQuellen = new Set([...fuerTafeln.slice(0, tafeln.length), ...szenen]);
  return l;
}
async function werbungUebernehmen(still) {
  const bilder = await werbungMalen(GROESSE);
  if (!bilder.length) { if (!still) toast('Bitte zuerst ein Produktfoto hinzufügen'); return; }
  const neu = bilder.map(b => { const d = b.canvas.toDataURL('image/jpeg', 0.9); return { b64: d.split(',')[1], typ: 'image/jpeg', vorschau: d, ebayUrl: null, serie: b.art }; });
  angebotBilder.forEach(b => { if (!b.serie) b.imWerbung = werbungQuellen.has(b); });
  angebotBilder = [...neu, ...angebotBilder.filter(b => !String(b.serie || '').startsWith('w-'))].slice(0, 24);
  S.angebot.geprueft = null; speichern();
  if (tab === 'anbieten') anbieten();
  toast(`${neu.length} Werbebilder erstellt – stehen vorne`);
}

// ---------- Gestaltete Beschreibung (HTML mit Inline-Styles, wie eBay es erlaubt) ----------
function beschreibungStil(A) {
  const st = stil(), W = A.werbung || leereWerbung(), m = marke();
  const hell = st === STILE.hell;
  const badges = W.badges.filter(b => b.trim()), vort = W.vorteile.filter(v => v.titel.trim());
  const box = 'max-width:820px;margin:0 auto;background:#fff;border-radius:14px;padding:8px;font-family:Arial,Helvetica,sans-serif;color:#1d2330;line-height:1.5';
  const h2 = `font-size:22px;margin:28px 0 12px;color:#1d2330;border-left:5px solid ${st.akzent};padding-left:12px`;
  return `<div style="${box}">
<div style="background:linear-gradient(135deg,${st.bg[0]},${st.bg[1]});color:${st.text};border-radius:18px;padding:30px 24px;text-align:center">
${m ? `<div style="color:${st.akzent};font-weight:bold;letter-spacing:4px;font-size:13px">${esc(m.toUpperCase())}</div>` : ''}
<h1 style="font-size:30px;margin:8px 0 6px;color:${st.text}">${esc(W.headline || A.titel)}</h1>
${W.unterzeile ? `<p style="margin:0 0 14px;color:${st.sub};font-size:17px">${esc(W.unterzeile)}</p>` : ''}
${badges.map(b => `<span style="display:inline-block;margin:4px;padding:7px 16px;border-radius:30px;border:2px solid ${st.akzent};color:${hell ? st.text : st.text};font-weight:bold;font-size:15px">${esc(b)}</span>`).join('')}
</div>
<div style="padding:4px 6px;font-size:16px">${htmlSauber(A.beschreibung)}</div>
${vort.length ? `<div style="margin:14px 0 0">${vort.map(v => `<span style="display:inline-block;margin:4px 6px 4px 0;padding:8px 14px;border-radius:12px;background:#f5f6f9;font-weight:bold;font-size:15px"><span style="color:${st.akzent === '#fbbf24' ? '#b7791f' : st.akzent}">✓</span> ${esc(v.titel)}</span>`).join('')}</div>` : ''}
${W.daten.length ? `<h2 style="${h2}">Technische Daten</h2><table style="width:100%;border-collapse:collapse;font-size:15px">${W.daten.map((d, i) => `<tr style="background:${i % 2 ? '#fff' : '#f5f6f9'}"><td style="padding:10px 14px;color:#566174">${esc(d.name)}</td><td style="padding:10px 14px;font-weight:bold;text-align:right">${esc(d.wert)}</td></tr>`).join('')}</table>` : ''}
${W.lieferumfang.length ? `<h2 style="${h2}">Lieferumfang</h2><ul style="padding-left:22px;margin:0">${W.lieferumfang.map(t => `<li style="margin:4px 0">${esc(t)}</li>`).join('')}</ul>` : ''}
${W.hinweis ? `<p style="margin:16px 0 0;padding:12px 16px;border-radius:12px;border:2px solid ${st.akzent};background:#fffaf3">ℹ️ ${esc(W.hinweis)}</p>` : ''}
${W.slogan || m ? `<div style="margin-top:26px;background:linear-gradient(135deg,${st.bg[0]},${st.bg[1]});color:${st.text};border-radius:14px;padding:16px;text-align:center;font-weight:bold">${esc(W.slogan || '')}${W.slogan && m ? ' · ' : ''}${m ? `<span style="color:${st.akzent}">${esc(m)}</span>` : ''}</div>` : ''}
</div>`;
}

// ---------- KI-Szenen: Google erzeugt aus deinem Foto neue Bilder (Benutzung, andere Perspektive …) ----------
var kiLaeuft = false;
const KI_SZENEN = [['freisteller', '⬜ Freisteller (für Werbebilder)'], ['benutzung', '🤲 In Benutzung'], ['wohnraum', '🛋️ Im Wohnraum'], ['perspektive', '🔄 Andere Perspektive'], ['detail', '🔍 Nahaufnahme'], ['studio', '✨ Studio-Look']];
function kiSzenenBox(A) {
  if (!A.ki) A.ki = { wahl: ['freisteller', 'benutzung', 'perspektive', 'detail'], eigen: '', laeuft: false };
  const K = A.ki;
  if (live() && kiBilderOk === false) return `<div class="ki-box"><b>🤖 KI-Szenen</b><p class="hinweis" style="margin:6px 0 0">Noch nicht eingerichtet: Es fehlt der Google-Schlüssel (GEMINI_API_KEY) bei Cloudflare.</p></div>`;
  const kopf = `<div class="zeile" style="justify-content:space-between"><b>🤖 KI-Szenen aus deinem Foto</b>
    <label style="display:flex;gap:6px;align-items:center;color:var(--text);margin:0"><input type="checkbox" id="ki-an" style="width:auto" ${S.einst.kiAus ? '' : 'checked'}> an</label></div>`;
  if (S.einst.kiAus) return `<div class="ki-box aus">${kopf}<p class="hinweis" style="margin:4px 0 0">Aus: keine KI-Bilder. Zum Einschalten Haken setzen.</p></div>`;
  return `<div class="ki-box">${kopf}
    <p class="hinweis" style="margin:4px 0 8px">Google macht aus Foto 1 neue Szenen-Bilder.</p>
    <div class="ki-wahl">${KI_SZENEN.map(([k, t]) => `<label><input type="checkbox" data-ki="${k}" ${K.wahl.includes(k) ? 'checked' : ''}> ${t}</label>`).join('')}</div>
    <input id="ki-eigen" maxlength="200" placeholder="Eigene Idee (optional), z. B. Controller liegt neben PS5 auf dem Schreibtisch" value="${esc(K.eigen)}" style="margin-top:8px">
    <div class="zeile" style="margin-top:8px"><button class="btn" id="ki-los" ${kiLaeuft ? 'disabled' : ''}>🤖 KI-Bilder erstellen</button><span class="hinweis" id="ki-status">ca. 4–15 Cent je Bild</span></div>
    <p class="hinweis" style="margin:6px 0 0">Gefällt was nicht? Bild antippen → Wunsch eintippen → ✨ Verbessern.</p></div>`;
}
function kiSzenenVerbinden(A) {
  // An/Aus gilt für alle Artikel (wird gemerkt)
  const an = document.getElementById('ki-an'); if (an) an.onchange = () => { S.einst.kiAus = !an.checked; speichern(); anbieten(); };
  const K = A.ki; if (!K || S.einst.kiAus) return;
  document.querySelectorAll('[data-ki]').forEach(el => el.onchange = () => { K.wahl = [...document.querySelectorAll('[data-ki]:checked')].map(x => x.dataset.ki); speichern(); });
  const e = document.getElementById('ki-eigen'); if (e) e.oninput = () => { K.eigen = e.value; speichern(); };
  const k = document.getElementById('ki-los'); if (k) k.onclick = () => kiSzenenErstellen(A);
}
// KI-Bild auf 1600 × 1600 JPEG bringen (kleiner fürs Hochladen)
function alsJpeg(b64, typ) {
  return new Promise((ok, f) => { const i = new Image(); i.onload = () => { const c = document.createElement('canvas'), s = Math.min(1600, Math.max(i.width, i.height)); c.width = c.height = s;
    const x = c.getContext('2d'), q = Math.max(s / i.width, s / i.height); x.drawImage(i, (s - i.width * q) / 2, (s - i.height * q) / 2, i.width * q, i.height * q);
    const d = c.toDataURL('image/jpeg', 0.9); ok({ b64: d.split(',')[1], typ: 'image/jpeg', vorschau: d, ebayUrl: null, ki: true }); }; i.onerror = () => f(new Error('KI-Bild nicht lesbar')); i.src = `data:${typ};base64,${b64}`; });
}
async function kiSzenenErstellen(A) {
  const K = A.ki, quelle = angebotBilder.find(b => !b.serie && !b.ki);
  if (!quelle) return toast('Bitte zuerst ein eigenes Produktfoto hinzufügen');
  const auftraege = [...K.wahl.map(s => ({ szene: s })), ...(K.eigen.trim() ? [{ eigen: K.eigen.trim() }] : [])];
  if (!auftraege.length) { toast('Bitte mindestens eine Szene wählen'); return { fertig: 0, fehler: 'keine Szene gewählt' }; }
  // Höchstens 12 eigene Fotos: passen nicht alle KI-Bilder, nur so viele erstellen wie Platz ist (Freisteller zuerst)
  const frei = 12 - angebotBilder.filter(b => !b.serie).length;
  if (frei <= 0) { const m = 'schon 12 eigene Fotos – für KI-Bilder bitte erst welche löschen'; toast('Keine KI-Bilder: ' + m); return { fertig: 0, fehler: m }; }
  const weggelassen = Math.max(0, auftraege.length - frei); if (weggelassen) auftraege.splice(frei);
  kiLaeuft = true;
  const st = () => document.getElementById('ki-status'), kn = document.getElementById('ki-los'); if (kn) kn.disabled = true;
  let fertig = 0, fehler = '';
  await Promise.all(auftraege.map(async a => {
    try {
      let r;
      if (!live()) { await new Promise(res => setTimeout(res, 700)); const c = document.createElement('canvas'); c.width = c.height = 800; const x = c.getContext('2d'); const i = await bildAusB64(quelle);
        x.fillStyle = '#8a6a4f'; x.fillRect(0, 0, 800, 800); x.drawImage(i, 120, 160, 560, 560); x.fillStyle = 'rgba(255,255,255,.85)'; x.font = 'bold 40px Arial'; x.fillText('Demo: ' + (a.szene || 'eigene Idee'), 30, 70);
        r = { b64: c.toDataURL('image/jpeg', .9).split(',')[1], typ: 'image/jpeg' }; }
      else r = await api('/api/ki-szene', { bild: { b64: quelle.b64, typ: quelle.typ }, szene: a.szene, eigen: a.eigen, titel: A.titel });
      const neuB = await alsJpeg(r.b64, r.typ); neuB.szene = a.szene || 'eigen'; angebotBilder.push(neuB); fertig++;
      if (st()) st().textContent = `${fertig} von ${auftraege.length} fertig …`;
    } catch (e) { fehler = e.message; }
  }));
  kiLaeuft = false; A.geprueft = null; speichern();
  // Werbebilder gleich mit den neuen KI-Szenen neu erstellen
  if (fertig && stilAktiv(A)) await werbungUebernehmen(true).catch(() => {});
  if (tab === 'anbieten') anbieten();
  if (weggelassen && fertig) fehler = fehler || `${weggelassen} weniger, weil höchstens 12 eigene Fotos gehen`;
  toast(fertig ? `${fertig} KI-Bild${fertig === 1 ? '' : 'er'} erstellt – bitte prüfen${fehler ? ' (' + fehler + ')' : ''}` : 'Keine KI-Bilder: ' + fehler);
  return { fertig, fehler };
}

// KI-Bild gezielt nachbessern (aus der Großansicht): Wunsch + Originalfoto an Google, Ergebnis ersetzt das Bild
const kiVorher = new Map(); // neues Bild → altes Bild (für „Vorher“)
async function kiBildVerbessern(n, wunsch) {
  const A = S.angebot, b = angebotBilder[n], quelle = angebotBilder.find(x => !x.serie && !x.ki);
  if (!b) throw new Error('Bild nicht gefunden');
  const eigen = !b.ki && !b.serie;
  let r;
  if (!live()) {
    await new Promise(res => setTimeout(res, 800));
    const c = document.createElement('canvas'); c.width = c.height = 800; const x = c.getContext('2d');
    x.drawImage(await bildAusB64(b), 0, 0, 800, 800); x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect(0, 700, 800, 100);
    x.fillStyle = '#fff'; x.font = 'bold 34px Arial'; x.fillText('Demo verbessert: ' + wunsch.slice(0, 30), 24, 760);
    r = { b64: c.toDataURL('image/jpeg', .9).split(',')[1], typ: 'image/jpeg' };
  } else r = await api('/api/ki-szene', { bild: { b64: b.b64, typ: b.typ }, original: quelle && quelle !== b ? { b64: quelle.b64, typ: quelle.typ } : null, aendern: wunsch, titel: A.titel, art: b.serie ? 'werbung' : 'ki' });
  const neu = await alsJpeg(r.b64, r.typ);
  if (b.serie) { neu.serie = b.serie; neu.ki = false; } else if (eigen) { neu.ki = false; neu.verbessert = true; } else { neu.szene = b.szene; neu.imWerbung = b.imWerbung; } // Art des Bildes bleibt erhalten
  kiVorher.set(neu, kiVorher.get(b) || b);
  angebotBilder[n] = neu; A.geprueft = null; speichern(); if (tab === 'anbieten') anbieten();
  return neu.vorschau;
}
function kiBildZurueck(n) {
  const alt = kiVorher.get(angebotBilder[n]);
  if (alt) { kiVorher.delete(angebotBilder[n]); angebotBilder[n] = alt; S.angebot.geprueft = null; speichern(); if (tab === 'anbieten') anbieten(); }
  return angebotBilder[n].vorschau;
}

// ---------- Karte im Anbieten-Ablauf ----------
function werbungKarte(A) {
  if (!A.werbung) A.werbung = leereWerbung();
  const W = A.werbung, an = A.stilAn !== false;
  const inp = (k, ph, max) => `<input data-w="${k}" maxlength="${max}" placeholder="${ph}" value="${esc(W[k])}">`;
  return `<div class="karte" id="werbung"><div class="zeile" style="justify-content:space-between"><h3 style="margin:0">✨ Werbebilder im eigenen Stil</h3>
      <label style="display:flex;gap:6px;align-items:center;color:var(--text)"><input type="checkbox" id="w-an" style="width:auto" ${an ? 'checked' : ''}> an</label></div>
    ${an ? `<p class="hinweis">Deine Fotos → Titel, Vorteile, Daten, Lieferumfang. KI-Szenen → Szenenbilder mit Text. Shop-Name und Farben: Einstellungen. Gefällt was nicht? Werbebild oben bei den Fotos antippen → ✨ Verbessern.</p>
    <div id="w-vorschau" class="fotos" style="margin-top:12px"></div>
    <details class="w-texte"><summary>Texte auf den Bildern bearbeiten</summary>
      <label>Überschrift</label>${inp('headline', 'z. B. Powerbank für PS5 Controller', 40)}
      <label>Unterzeile</label>${inp('unterzeile', 'z. B. Mehr Freiheit. Mehr Spielzeit.', 60)}
      <label>Kennzahlen (bis 3)</label><div class="zeile">${W.badges.map((b, i) => `<input data-wb="${i}" maxlength="16" style="flex:1;min-width:80px" value="${esc(b)}" placeholder="${['1.800 mAh', 'USB-C', 'LED-Anzeige'][i]}">`).join('')}</div>
      <label>Vorteile (Titel + 1 Satz)</label>${W.vorteile.map((v, i) => `<div class="w-vorteil"><input data-wv="${i}" data-k="titel" maxlength="30" value="${esc(v.titel)}" placeholder="Titel ${i + 1}"><input data-wv="${i}" data-k="text" maxlength="90" value="${esc(v.text)}" placeholder="kurzer Satz"></div>`).join('')}
      <label>Technische Daten (eine Zeile je Angabe: Name: Wert)</label><textarea id="w-daten" style="min-height:90px" placeholder="Kapazität: 1.800 mAh">${esc(W.daten.map(d => d.name + ': ' + d.wert).join('\n'))}</textarea>
      <label>Lieferumfang (eine Zeile je Teil)</label><textarea id="w-umfang" style="min-height:70px" placeholder="1× Powerbank">${esc(W.lieferumfang.join('\n'))}</textarea>
      <label>Hinweis</label>${inp('hinweis', 'z. B. Controller nicht im Lieferumfang', 60)}
      <label>Abschluss-Zeile</label>${inp('slogan', 'z. B. Einfach weiterspielen', 36)}
    </details>
    <div class="zeile rechts" style="margin-top:10px"><button class="btn gruen" id="w-los">✅ Werbebilder übernehmen</button></div>
    <p class="hinweis" style="margin-bottom:0">⚠️ eBay sieht Text auf Fotos nicht gern – auf eigenes Risiko.</p>` : '<p class="hinweis" style="margin-bottom:0">Aus: Fotos und Beschreibung werden ohne Gestaltung eingestellt.</p>'}
  </div>`;
}
let werbungTimer;
function werbungVerbinden(A) {
  const $ = id => document.getElementById(id); if (!$('werbung')) return;
  const W = A.werbung;
  const neu = () => { A.geprueft = null; speichern(); clearTimeout(werbungTimer); werbungTimer = setTimeout(() => { werbungVorschau(); beschreibungVorschau(); }, 300); };
  $('w-an').onchange = e => { A.stilAn = e.target.checked; S.einst.stilAus = !e.target.checked; A.geprueft = null; speichern(); anbieten(); }; // Wahl auch für neue Artikel merken
  if (A.stilAn === false) return;


  document.querySelectorAll('[data-w]').forEach(el => el.oninput = () => { W[el.dataset.w] = el.value; neu(); });
  document.querySelectorAll('[data-wb]').forEach(el => el.oninput = () => { W.badges[+el.dataset.wb] = el.value; neu(); });
  document.querySelectorAll('[data-wv]').forEach(el => el.oninput = () => { W.vorteile[+el.dataset.wv][el.dataset.k] = el.value; neu(); });
  $('w-daten').oninput = e => { W.daten = e.target.value.split('\n').map(z => { const i = z.indexOf(':'); return i > 0 ? { name: z.slice(0, i).trim(), wert: z.slice(i + 1).trim() } : null; }).filter(d => d && d.name && d.wert).slice(0, 7); neu(); };
  $('w-umfang').oninput = e => { W.lieferumfang = e.target.value.split('\n').map(z => z.trim()).filter(Boolean).slice(0, 6); neu(); };
  $('w-los').onclick = async () => { const k = $('w-los'); k.disabled = true; k.textContent = 'Erstelle Bilder …'; try { await werbungUebernehmen(); } catch (e) { toast('Fehlgeschlagen: ' + e.message); k.disabled = false; k.textContent = '✅ Werbebilder übernehmen'; } };
  werbungVorschau();
}
async function werbungVorschau() {
  const box = document.getElementById('w-vorschau'); if (!box) return;
  try {
    const l = await werbungMalen(480);
    box.innerHTML = l.length ? '' : '<p class="hinweis">Bitte oben zuerst ein Produktfoto hinzufügen.</p>';
    l.forEach(b => { b.canvas.style.cssText = 'width:100%;height:auto;border-radius:10px'; box.appendChild(b.canvas); });
  } catch (e) { box.textContent = 'Vorschau fehlgeschlagen: ' + e.message; }
}
function beschreibungVorschau() {
  const A = S.angebot, v = document.getElementById('a-vorschau'); if (!v) return;
  v.innerHTML = stilAktiv(A) ? beschreibungStil(A) : htmlSauber(A.beschreibung);
}
const stilAktiv = A => A.stilAn !== false && !!A.werbung && !!(A.werbung.headline || '').trim();

// Diese Bilder gehen zu eBay: KI-Szenen, die schon in einem Werbebild stecken, nicht noch einmal einzeln
const imWerbebild = b => !!b.ki && !!b.imWerbung && stilAktiv(S.angebot) && angebotBilder.some(x => String(x.serie || '').startsWith('w-'));
const bilderFuerEbay = () => angebotBilder.filter(b => !imWerbebild(b));
