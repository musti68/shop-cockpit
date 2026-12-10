// Baut eine einzige Worker-Datei: App-Seiten (web/) + worker/worker.js -> worker/fertig/worker.js
// Gleiches Ergebnis wie quelle/worker-bauen.ps1, aber läuft auch bei GitHub (automatisches Online-Stellen).
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const basis = join(dirname(fileURLToPath(import.meta.url)), '..');
const typen = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
const teile = readdirSync(join(basis, 'web')).filter(n => typen[extname(n)] && !n.startsWith('_')).sort().map(n => {
  const pfad = join(basis, 'web', n);
  if (extname(n) === '.png') return `  "/${n}": { typ: "image/png", b64: "${readFileSync(pfad).toString('base64')}" }`;
  return `  "/${n}": { typ: "${typen[extname(n)]}", inhalt: ${JSON.stringify(readFileSync(pfad, 'utf8'))} }`;
});
const code = `// AUTOMATISCH ERZEUGT von quelle/bauen.mjs - nicht von Hand aendern.\nconst DATEIEN = {\n${teile.join(',\n')}\n};\n\n` + readFileSync(join(basis, 'worker', 'worker.js'), 'utf8');
mkdirSync(join(basis, 'worker', 'fertig'), { recursive: true });
writeFileSync(join(basis, 'worker', 'fertig', 'worker.js'), code);
console.log(`Fertig: worker/fertig/worker.js (${code.length} Zeichen)`);
