# Shop-Cockpit – Anleitung

## Ordner
- `web/` – die App (Oberfläche). Läuft im Demo-Modus sofort.
- `worker/worker.js` – Verbindung zu eBay und Claude (läuft bei Cloudflare).
- `quelle/vorschau-server.ps1` – Vorschau auf http://localhost:8090

## Schritt 1: eBay-Entwicklerkonto
1. Auf **developer.ebay.com** mit deinem eBay-Konto registrieren (kostenlos).
2. „Application Keys“ → für **Production** Schlüssel erzeugen. Notieren: **App ID** und **Cert ID**.
3. „User Tokens“ → „Get a Token from eBay via Your Application“ → **RuName** anlegen.
   - „Your auth accepted URL“: `https://DEIN-WORKER.workers.dev/auth/callback`
   - Den RuName-Namen notieren.
4. Ggf. „Marketplace Account Deletion“ ausfüllen oder Befreiung beantragen (eBay verlangt das).

## Schritt 2: Claude-Schlüssel (erst später, optional)
- Aktuell nutzt die App **Textvorlagen** (in Einstellungen änderbar), keine KI.
- Für KI später: auf **console.anthropic.com** einen API-Schlüssel erstellen. Der Worker hat dafür schon `/api/entwurf` vorbereitet.

## Schritt 3: Worker bei Cloudflare
1. Cloudflare → Workers → „Worker erstellen“ → Name z. B. `shop-cockpit`.
2. Code bearbeiten → Inhalt von `worker/worker.js` einfügen → Bereitstellen.
3. Storage → KV → Namespace `shop-cockpit` anlegen; im Worker unter Bindungen als **SPEICHER** verbinden.
4. Einstellungen → Variablen: `EBAY_CLIENT_ID`, `EBAY_CLIENT_SECRET`, `EBAY_RUNAME`, `APP_SCHLUESSEL` (und später optional `ANTHROPIC_API_KEY`) (selbst ausgedachtes Passwort).

## Schritt 4: App verbinden
In der App → Einstellungen → Modus „Live“ → Worker-Adresse + App-Schlüssel eintragen → „eBay-Konto verbinden“ → bei eBay zustimmen.

## App online / Update einspielen
- Die App läuft online unter **https://shop-cockpit.mk68mk.workers.dev** (der Worker liefert sie mit aus).
- Nach Änderungen: `quelle\worker-bauen.ps1` ausführen → legt den fertigen Code in die Zwischenablage (`worker\fertig\worker.js`) → im Cloudflare-Editor alles ersetzen → Bereitstellen.
- iPhone: Adresse in Safari öffnen → Teilen → „Zum Home-Bildschirm“.

## Artikel anbieten (Reiter „Anbieten“)
- Fotos + Stichworte → „✨ Vorschlag erstellen“ (Claude, braucht `ANTHROPIC_API_KEY` im Worker) → prüfen/ändern → „Prüfen“ (eBay kontrolliert, nichts wird eingestellt) → „Bei eBay einstellen …“ + Bestätigung.
- Ohne Claude-Schlüssel: Titel und Beschreibung selbst eintragen, Kategorie über „Suchen“.
- Braucht bei eBay angelegte Geschäftsrichtlinien (Versand, Rücknahme, Zahlung).

## Marktanalyse (Reiter „Markt“)
- Deine Bestseller und Ladenhüter (letzte 30 Tage).
- Marktcheck: bis zu 6 Produkte → Anzahl aktiver eBay.de-Angebote, übliche Preise, Gratisversand-Anteil; Claude bewertet (braucht `ANTHROPIC_API_KEY`).
- eBay liefert keine Verkaufszahlen anderer Händler. Dafür: Seller Hub → Research (Terapeak).

## Wichtig
- Artikel werden **nie automatisch** eingestellt – nur nach „Prüfen“ und Bestätigung.
- Antworten an Kunden werden **nie automatisch** gesendet – immer nur nach Klick auf „Senden“ + Bestätigung.
- Bestandswarnung: Browser-Meldung, solange die App offen ist (Abruf alle 2 Minuten, im Hintergrund alle 10).
