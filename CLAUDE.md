# Shop-Cockpit (eBay-App)

- App für einen eBay-Händler (kein Programmierer): Antworten kurz, einfaches Deutsch.
- `web/` = App-Seiten (PWA), `worker/worker.js` = Cloudflare Worker (eBay-API, Push, KI).
- Live: https://shop-cockpit.mk68mk.workers.dev
- **Online stellen:** Push auf `main` → GitHub Action `.github/workflows/online-stellen.yml` baut mit `node quelle/bauen.mjs` und stellt per Wrangler online (Secret `CLOUDFLARE_API_TOKEN`).
- Lokal am PC alternativ: `quelle/worker-bauen.ps1` (Ergebnis in Zwischenablage → Cloudflare-Editor).
- Geheime Werte (Schlüssel, Passwörter) nie in Dateien schreiben – sie liegen nur bei Cloudflare.
- Kundenantworten, Angebote, Preis-/Bestandsänderungen bei eBay nur nach Bestätigung durch den Nutzer in der App.
- Versandetiketten kauft der Nutzer direkt bei eBay – keine DHL/Sendcloud-Anbindung bauen.
- **Immer erst Vorschau:** Vor jeder Änderung an diesem Projekt, auch vor kleinen, zuerst eine Vorschau schicken (Bild; bei nicht Sichtbarem kurz beschreiben, was sich ändert). Bis der Nutzer bestätigt, nichts an den Projektdateien ändern und nichts hochladen. Vorschauen außerhalb des Projektordners bauen. Kommt nach der Bestätigung etwas dazu, das nicht in der Vorschau war: neue Vorschau.
- **Selbstständig mitdenken:** Beim Bauen passende kleine Verbesserungen gleich in der Vorschau mit zeigen (z. B. Beschriftungen, Summen, Vergleichswerte, Hell/Dunkel prüfen) und kurz sagen, was dazukam. Größeres oder alles, was bei eBay etwas ändert, vorher fragen.
- **Hochladen:** Bestätigte Änderungen nach dem Testen ohne weitere Nachfrage auf `main` hochladen.
- Antworten und Erklärungen immer auf Deutsch.
