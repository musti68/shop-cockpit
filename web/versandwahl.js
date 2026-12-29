// Shop-Cockpit – Versand auswählen: vor dem Etikett-Kauf den Preis der Deutschen Post / DHL wählen. Gekauft wird weiter bei eBay.
'use strict';

// Preise innerhalb Deutschlands (online) laut deutschepost.de/dhl.de, je [bis 31.12.2026, ab 1.1.2027]; Text ebenso, wenn sich Maße ändern
const VERSANDARTEN = [
  { id: 'standard', gruppe: 'Deutsche Post', name: 'Standardbrief', preis: [0.95, 1.15], text: ['bis 20 g · 23 × 12 × 0,5 cm'] },
  { id: 'kompakt', gruppe: 'Deutsche Post', name: 'Kompaktbrief', preis: [1.10, 1.25], text: ['bis 50 g · 23 × 12 × 1 cm'] },
  { id: 'gross', gruppe: 'Deutsche Post', name: 'Großbrief', preis: [1.80, 2.35], text: ['bis 500 g · 35 × 25 × 2 cm', 'bis 1 kg · 35 × 25 × 3 cm'] },
  { id: 'waren1', gruppe: 'Deutsche Post', name: 'Warensendung', preis: [2.70, 3.10], text: ['bis 1 kg · 35 × 25 × 5 cm'] },
  { id: 'maxi', gruppe: 'Deutsche Post', name: 'Maxibrief', preis: [2.90, 5.00], text: ['bis 1 kg · 35 × 25 × 5 cm', 'bis 2 kg · 38 × 30 × 3 cm'] },
  { id: 'waren2', gruppe: 'Deutsche Post', name: 'Warensendung 2 kg', preis: [3.55, 4.00], text: ['bis 2 kg · 35 × 25 × 5 cm'] },
  { id: 'paeckS', gruppe: 'DHL', name: 'Päckchen S', preis: [4.19, 4.49], text: ['bis 2 kg · 35 × 25 × 10 cm', 'bis 1 kg · 35 × 25 × 5 cm'], verfolgt: [false, true] },
  { id: 'paeckM', gruppe: 'DHL', name: 'Päckchen M', preis: [5.19, 5.19], text: ['bis 2 kg · 60 × 30 × 15 cm', 'bis 1 kg · 60 × 30 × 15 cm'], verfolgt: [false, true] },
  { id: 'paket2', gruppe: 'DHL', name: 'Paket 2 kg', preis: [6.19, 6.19], text: ['60 × 30 × 15 cm'], verfolgt: [true, true] },
  { id: 'paket5', gruppe: 'DHL', name: 'Paket 5 kg', preis: [7.69, 7.69], text: ['120 × 60 × 60 cm'], verfolgt: [true, true] },
  { id: 'paket10', gruppe: 'DHL', name: 'Paket 10 kg', preis: [10.49, 11.49], text: ['120 × 60 × 60 cm'], verfolgt: [true, true] },
];
const versandarten = (am = heute()) => { const i = am >= new Date(2027, 0, 1) ? 1 : 0; return VERSANDARTEN.map(a => ({ ...a, preis: a.preis[i], text: a.text[i] || a.text[0], verfolgt: !!a.verfolgt?.[i] })); };

// ---------- „Anbieten“: Größe & Gewicht und was die Versandservices kosten ----------
// Hermes, DPD, GLS (online bezahlt, innerhalb Deutschlands, laut myhermes.de, dpd.com, gls-pakete.de, Stand 28.12.2026): [längste + kürzeste Seite in cm, Preis]
const PAKETDIENSTE = {
  hermes: { g: 25000, haus: [[37, 5.19], [50, 5.79], [80, 6.99], [120, 10.99]], shop: [[37, 3.99], [50, 4.89], [80, 5.90], [120, 9.90]] },
  dpd: { g: 31500, haus: [[35, 5.15], [50, 5.45], [70, 6.95], [90, 10.95]], shop: [[35, 3.59], [50, 4.09], [70, 5.78], [90, 10.79]], xl: 18.69 },
  gls: { g: 40000, haus: [[35, 4.59], [50, 5.49], [70, 6.89], [90, 10.99]], shop: [[35, 3.29], [50, 3.89], [70, 5.59], [90, 10.00]], xl: 25.99 },
};
const PAKET = [['l', 'Länge', 'cm', 120], ['b', 'Breite', 'cm', 120], ['h', 'Höhe', 'cm', 120], ['g', 'Gewicht', 'g', 31500]];
const paketGanz = p => !!p && PAKET.every(([k, , , max]) => /^\d+$/.test(String(p[k] ?? '').trim()) && +p[k] > 0 && +p[k] <= max);
const paketLeer = p => !p || PAKET.every(([k]) => !String(p[k] ?? '').trim());
const gewichtText = g => g < 1000 ? g + ' g' : String(g / 1000).replace('.', ',') + ' kg';
const paketText = p => paketGanz(p) ? `${+p.l} × ${+p.b} × ${+p.h} cm, ${gewichtText(+p.g)}` : '';
// Größte erlaubte Maße je Versand von Post und DHL (cm, g) – stehen in den Texten der Liste oben
function versandMasse() {
  return versandarten().map(a => {
    const m = a.text.match(/(\d+) × (\d+) × ([\d,]+) cm/), w = (a.text + ' ' + a.name).match(/(\d+) (kg|g)\b/);
    return m && w && { id: a.id, name: a.name, preis: a.preis, verfolgt: a.verfolgt, l: +m[1], b: +m[2], h: +m[3].replace(',', '.'), g: w[1] * (w[2] === 'kg' ? 1000 : 1) };
  }).filter(Boolean).sort((x, y) => x.preis - y.preis);
}
const passtIn = (p, m) => { const s = [+p.l, +p.b, +p.h].sort((x, y) => y - x); return s[0] <= m.l && s[1] <= m.b && s[2] <= m.h && +p.g <= m.g; };
// Kacheln: gleiche Maße in einer Kachel, darin jeder Tarif (t) mit eigenem Preis-Knopf. Der Standardbrief fehlt, eBay kennt nur ganze cm.
const groessen = () => versandMasse().filter(m => m.h >= 1).reduce((l, m) => { const o = l.find(x => PAKET.every(([k]) => x[k] === m[k])); if (o) o.t.push(m); else l.push({ l: m.l, b: m.b, h: m.h, g: m.g, t: [m] }); return l; }, []);
// Name einer eBay-Versandart → Tarife der Post/DHL-Liste, die dahinter stehen können
const versandName = s => String(s.name && s.name !== s.code ? s.name : String(s.code || '').replace(/^DE_/, '').replace(/([a-z])([A-Z0-9])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2'))
  .toLowerCase().replace(/ß/g, 'ss').replace(/ä|ae/g, 'a');
const VERSAND_FREMD = /international|intl|ausland|europa|einschreib|express|nachnahme|sperrgut|abhol|pickup|premium/;
function versandIds(n) {
  const nur = (l, alle) => { const t = l.filter(([r]) => r.test(n)).map(x => x[1]); return t.length ? t : alle; };
  if (/warensendung/.test(n)) return nur([[/\b2 ?(kg|000)/, 'waren2'], [/\b1 ?(kg|000)/, 'waren1']], ['waren1', 'waren2']);
  if (/brief/.test(n)) return nur([[/standard/, 'standard'], [/kompakt/, 'kompakt'], [/gross/, 'gross'], [/maxi/, 'maxi']], ['standard', 'kompakt', 'gross', 'maxi']);
  if (/dhl|post/.test(n) && /packchen/.test(n)) return nur([[/packchen.*\bs\b/, 'paeckS'], [/packchen.*\bm\b/, 'paeckM']], ['paeckS', 'paeckM']);
  if (/dhl/.test(n) && /paket/.test(n)) return /\b(20|31)\b/.test(n) ? [] : nur([[/\b2 ?kg/, 'paket2'], [/\b5 ?kg/, 'paket5'], [/\b10 ?kg/, 'paket10']], ['paket2', 'paket5', 'paket10']);
  return [];
}
// Was kostet diese eBay-Versandart? { preis, ab } · { zuGross } · null (kein Preis bekannt)
function dienstPreis(s, paket) {
  const n = versandName(s), p = paketGanz(paket) ? paket : null;
  if (VERSAND_FREMD.test(n)) return null;
  const d = PAKETDIENSTE[(n.match(/\b(hermes|dpd|gls)\b/) || [])[1]];
  if (d) {
    const l = (/shop ?2 ?shop|paketshop/.test(n) ? d.shop : d.haus).slice(0, /packchen/.test(n) ? 1 : 9);
    if (!p) return { preis: l[0][1], ab: l.length > 1 };
    const m = [+p.l, +p.b, +p.h].sort((x, y) => y - x), z = +p.g <= d.g && l.find(([cm]) => m[0] + m[2] <= cm);
    if (z) return { preis: z[1] };
    return d.xl && l.length > 1 && +p.g <= d.g && m[0] + 2 * m[1] + 2 * m[2] <= 300 ? { preis: d.xl } : { zuGross: true };
  }
  const ids = versandIds(n), l = versandMasse().filter(m => ids.includes(m.id));
  if (!l.length) return null;
  if (!p) return { preis: l[0].preis, ab: l.length > 1 };
  const z = l.find(m => passtIn(p, m));
  return z ? { preis: z.preis } : { zuGross: true };
}
const preisText = r => !r ? '' : r.zuGross ? 'zu groß' : (r.ab ? 'ab ' : '') + euro(r.preis);
const mitPreis = (s, paket) => s.name + (r => r ? ' · ' + preisText(r) : '')(dienstPreis(s, paket));
// Passende eBay-Versandart zu einer Größen-Kachel: die genaueste zuerst
const dienstZuGroesse = (liste, m) => liste.filter(s => { const n = versandName(s); return !VERSAND_FREMD.test(n) && !/packstation|hermes|dpd|gls/.test(n) && versandIds(n).includes(m.id) && dienstPreis(s, m)?.preis === m.preis; })
  .sort((a, b) => versandIds(versandName(a)).length - versandIds(versandName(b)).length || a.name.length - b.name.length)[0];

// Kacheln und eigene Maße im Bereich „Versand“
function groesseForm(A) {
  const p = A.paket || {}, L = groessen(), da = paketGanz(p) ? L.find(m => PAKET.every(([k]) => +p[k] === m[k])) : null, eigen = A.paketEigen || (!da && !paketLeer(p));
  const wahl = eigen || !da ? '' : (da.t.find(m => m.id === A.paketArt) || da.t[0]).id;
  const kachel = m => { const an = m.t.some(x => x.id === wahl), mehr = m.t.length > 1, spur = m.t.filter(x => x.verfolgt);
    return `<div class="gw-kachel${an ? ' an' : ''}"><button type="button" class="gw-flaeche" data-gw="${m.t.find(x => x.id === wahl)?.id || m.t[0].id}" aria-pressed="${an}"><b>${m.t.map(x => `<span class="${mehr && x.id === wahl ? 'gw-name' : ''}">${esc(x.name)}</span>`).join(' / ')}</b><small>${m.l} × ${m.b} × ${m.h} cm<br>bis ${gewichtText(m.g)}${spur.length ? `<br>✓ ${spur.length < m.t.length ? esc(spur.map(x => x.name).join(', ')) + ' ' : ''}mit Verfolgung` : ''}</small>${mehr ? '' : `<em>${euro(m.t[0].preis)}</em>`}</button>
      ${mehr ? `<div class="gw-preise">${m.t.map(x => `<button type="button" data-gw="${x.id}" class="gw-preis${x.id === wahl ? ' an' : ''}" aria-pressed="${x.id === wahl}" aria-label="${esc(x.name)} ${euro(x.preis)}">${euro(x.preis)}</button>`).join('')}</div>` : ''}</div>`; };
  return `<b class="gw-kopf">Größe & Gewicht</b><p class="hinweis" style="margin:2px 0 10px">Mit Verpackung. Tippe an, wo dein Artikel reinpasst. Bei zwei Preisen einfach den Preis antippen.</p>
    <div class="gw-kacheln">${L.map(kachel).join('')}
      <div class="gw-kachel gw-eigen${eigen ? ' an' : ''}"><button type="button" class="gw-flaeche" data-gw="eigen" aria-pressed="${!!eigen}"><b>✎ Eigene Maße</b><small>Genauer Preis bei Hermes, DPD und GLS</small></button></div></div>
    ${eigen ? `<div class="gw-felder">${PAKET.map(([k, n, einheit, max]) => `<div><label for="gw-${k}">${n}</label><div class="mit-einheit"><input id="gw-${k}" data-gwf="${k}" type="number" min="1" max="${max}" step="1" inputmode="numeric" value="${esc(p[k] ?? '')}"><span>${einheit}</span></div></div>`).join('')}</div>` : ''}
    <p class="hinweis" id="gw-hin" style="margin:10px 0 16px">${groesseHinweis(A)}</p>`;
}
function groesseHinweis(A) {
  if (paketLeer(A.paket)) return 'Freiwillig. Mit Größe zeigt die App unten den genauen Preis.';
  if (!paketGanz(A.paket)) return 'Bitte alle vier Felder ausfüllen, ohne Komma (höchstens 120 cm und 31.500 g).';
  const w = !A.paketEigen && versandMasse().find(x => x.id === A.paketArt && PAKET.every(([k]) => +A.paket[k] === x[k]));
  if (w) return `Gewählt: <b>${w.name} · ${euro(w.preis)}</b>`;
  const m = versandMasse().find(x => passtIn(A.paket, x));
  return m ? `Günstigster Tarif bei Post und DHL: <b>${m.name} · ${euro(m.preis)}</b>` : 'Passt in keinen Tarif bis 10 kg von Post und DHL.';
}
function groesseVerbinden(A, neu) {
  const merken = () => { A.geprueft = null; speichern(); };
  document.querySelectorAll('[data-gw]').forEach(b => b.onclick = () => {
    const m = versandMasse().find(x => x.id === b.dataset.gw); A.paketEigen = !m; A.paketArt = m ? m.id : '';
    if (m) {
      A.paket = Object.fromEntries(PAKET.map(([k]) => [k, String(m[k])]));
      const s = ohneRichtlinien() && dienstZuGroesse(versandListe || [], m); if (s) vd().dienst = s.code;
    }
    merken(); neu();
  });
  // Beim Tippen nur die Preise auffrischen, sonst geht auf dem iPhone die Tastatur zu
  document.querySelectorAll('[data-gwf]').forEach(i => i.oninput = () => {
    (A.paket ||= {})[i.dataset.gwf] = i.value.trim(); merken();
    document.getElementById('gw-hin').innerHTML = groesseHinweis(A);
    for (const [id, l, k] of [['vd-dienst', versandListe, 'code'], ['a-versand', richtlinien?.versand, 'id']]) document.querySelectorAll(`#${id} option`).forEach(o => { const s = (l || []).find(x => x[k] === o.value); if (s) o.textContent = k === 'code' ? mitPreis(s, A.paket) : richtliniePreis(s, A.paket); });
    dienstHinweis(A);
  });
  document.getElementById('a-versand')?.addEventListener('change', () => dienstHinweis(A));
  dienstHinweis(A);
}
const richtliniePreis = (p, paket) => p.dienst ? p.name + (r => r ? ' · ' + preisText(r) : '')(dienstPreis({ code: p.dienst }, paket)) : p.name;
const gewaehlterPreis = A => ohneRichtlinien() ? (s => s ? dienstPreis(s, A.paket) : null)((versandListe || []).find(s => s.code === vd().dienst))
  : (p => p?.dienst ? dienstPreis({ code: p.dienst }, A.paket) : null)(richtlinien?.versand.find(p => p.id === A.versand));
const dienstKostet = r => !r ? '' : r.zuGross ? 'Zu groß oder zu schwer dafür' : `Kostet dich ${r.ab ? 'ab' : 'etwa'} ${euro(r.preis)}`;
function dienstHinweis(A) {
  const el = document.getElementById('gw-dienst'); if (!el) return;
  const r = gewaehlterPreis(A), k = document.getElementById('vd-kosten'), gleich = k && String(k.value).trim() !== '' && +String(k.value).replace(',', '.') === r?.preis;
  el.style.color = r?.zuGross ? 'var(--rot)' : '';
  el.innerHTML = !r ? 'Für diese Versandart kennt die App keinen Preis.' : `${r.zuGross ? '⚠️ ' : ''}${dienstKostet(r)}. ${r.preis && !r.ab && k && !gleich ? `<button type="button" class="link-knopf" id="gw-nimm">${euro(r.preis)} für Käufer übernehmen</button>` : ''}`;
  if (!(ohneRichtlinien() ? vd().dienst : A.versand)) el.textContent = '';
  const b = document.getElementById('gw-nimm'); if (b) b.onclick = () => { k.value = r.preis.toFixed(2); k.dispatchEvent(new Event('input')); dienstHinweis(A); };
}

// Gewählter Versandpreis einer Bestellung, auf ihre Artikel verteilt (null = nichts gewählt). Der echte Preis von eBay geht immer vor.
const portoVon = b => { const p = kosten().porto?.[b]; return typeof p === 'number' ? p : null; };
function versandKosten(v, k = kosten()) {
  if (typeof v.etikett === 'number') return v.etikett;
  const b = v.bestellnr || v.id, p = portoVon(b);
  if (p === null) return k.versandProPaket;
  return p / Math.max(1, alleVerkaeufe().filter(x => (x.bestellnr || x.id) === b).length);
}

// Artikel, Adresse und alle Preise einer Bestellung – ein Tipp auf einen Preis öffnet eBay
function preisListe(l) {
  const k = kosten(), v = l[0], arten = versandarten(), zuletzt = arten.find(a => a.id === k.portoArt?.[v.sku]);
  const vorVersand = l.reduce((s, x) => s + gewinnVonVerkauf(x, k) + versandKosten(x, k), 0), ekFehlt = l.some(x => ekVon(x.sku) === null);
  const bezahlt = l.reduce((s, x) => s + Number(x.versandEin || 0), 0), land = /\n\s*([A-Z]{2})\s*$/.exec(v.adresse || '')?.[1], ausland = land && land !== 'DE';
  const zeile = a => { const g = vorVersand - a.preis; return `<button type="button" class="vw-zeile" data-vw="${a.id}"><span class="vw-text"><b>${a.name}</b><small>${a.text}</small>${a.verfolgt ? '<small class="vw-ja">✓ mit Verfolgung</small>' : ''}</span>
    <span class="vw-preis"><b>${euro(a.preis)}</b><small style="color:${g < 0 ? 'var(--rot)' : 'var(--gruen)'}">bleibt ${euro(g)}</small></span><i>›</i></button>`; };
  const gruppe = (name, liste) => liste.length ? `<h4 class="vari-h">${name}</h4>${liste.map(zeile).join('')}` : '', rest = arten.filter(a => a !== zuletzt);
  return `<div class="vw-liste"><div class="er-karte">${l.map(x => titelZelle(`${x.menge > 1 ? x.menge + '× ' : ''}${x.titel}`, bildVon(x), [x.variante ? esc(x.variante) : '', x.sku && x.sku !== x.artikelNr ? 'Art.-Nr. ' + esc(x.sku) : ''].filter(Boolean).join(' · '))).join('')}
      ${marken(v)}<p>${esc((v.adresse || v.kaeufer || '').split('\n').map(z => z.trim()).filter(Boolean).join(', '))}</p>
      ${v.notiz ? `<div class="blase" style="margin:8px 0 0">💬 ${esc(v.notiz)}</div>` : ''}
      <p class="hinweis">Käufer zahlt Versand: <b>${euro(bezahlt)}</b>${ekFehlt ? '<br>❗ Einkaufspreis fehlt, „bleibt“ ist zu hoch' : ''}</p></div>
    ${ausland ? `<p class="hinweis" style="color:var(--rot)">⚠️ Lieferung ins Ausland (${esc(land)}) – die Preise unten gelten nur in Deutschland.</p>` : ''}
    ${zuletzt ? gruppe('Zuletzt bei diesem Artikel', [zuletzt]) : ''}${gruppe('Deutsche Post', rest.filter(a => a.gruppe === 'Deutsche Post'))}${gruppe('DHL', rest.filter(a => a.gruppe === 'DHL'))}
    <h4 class="vari-h">Anderer Versand</h4><button type="button" class="vw-zeile" data-vw=""><span class="vw-text"><b>Bei eBay aussuchen</b><small>z. B. Hermes oder DPD</small></span><i>›</i></button></div>
    <p class="hinweis" style="margin:10px 0">Preis antippen, dann bei eBay denselben Versand wählen und Kauf bestätigen.</p>`;
}
function preisListeVerbinden(v) {
  document.querySelectorAll('#dialog-inhalt [data-vw]').forEach(z => z.onclick = () => {
    const a = versandarten().find(x => x.id === z.dataset.vw), k = kosten(), b = v.bestellnr || v.id;
    if (a) {
      (k.porto = k.porto || {})[b] = a.preis; kostenGeaendert('porto:' + b);
      (k.portoArt = k.portoArt || {})[v.sku] = a.id; kostenGeaendert('portoArt:' + v.sku);
    }
    etikettKaufen(v.id, a ? `${a.name} · ${euro(a.preis)}` : '');
  });
}
// „🏷️ Etikett“ angetippt: Preise dieser Bestellung zeigen
function etikettOeffnen(vid) {
  const d = document.getElementById('dialog');
  if (d.open) { if (!d.classList.contains('zu')) d.close(); return setTimeout(() => etikettOeffnen(vid), 40); }
  const v = S.daten.verkaeufe.find(x => x.id === vid); if (!v) return;
  dialog(`<h3 data-er="einzeln">🏷️ Etikett kaufen</h3>${preisListe(S.daten.verkaeufe.filter(x => bestellSchl(x) === bestellSchl(v)))}
    <button class="btn ghost" value="nein" style="width:100%">Abbrechen</button>`);
  preisListeVerbinden(v);
  document.querySelector('#dialog-inhalt [value=nein]').onclick = () => { if (etikettRunde().offen) setTimeout(naechsteSendung, 60); }; // „Nochmal“ abgebrochen → zurück zur nächsten Sendung
}
