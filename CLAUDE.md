# Shop-Cockpit (eBay-App)

- App für einen eBay-Händler (kein Programmierer): Antworten kurz, einfaches Deutsch.
- `web/` = App-Seiten (PWA), `worker/worker.js` = Cloudflare Worker (eBay-API, Push, KI).
- Live: https://shop-cockpit.mk68mk.workers.dev
- **Online stellen:** Push auf `main` → GitHub Action `.github/workflows/online-stellen.yml` baut mit `node quelle/bauen.mjs` und stellt per Wrangler online (Secret `CLOUDFLARE_API_TOKEN`).
- Lokal am PC alternativ: `quelle/worker-bauen.ps1` (Ergebnis in Zwischenablage → Cloudflare-Editor).
- Geheime Werte (Schlüssel, Passwörter) nie in Dateien schreiben – sie liegen nur bei Cloudflare.
- Kundenantworten, Angebote, Preis-/Bestandsänderungen bei eBay nur nach Bestätigung durch den Nutzer in der App.
- Versandetiketten kauft der Nutzer direkt bei eBay – keine DHL/Sendcloud-Anbindung bauen.
