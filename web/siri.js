// ---------- Siri: „Hey Siri, Enba Store“ → Frage → gesprochene Antwort ----------
// Am iPhone läuft ein Kurzbefehl, der die Frage an den Worker schickt (/siri). Er hat einen eigenen Schlüssel und kann nur Auskunft geben.
const siriKarte = () => `<div class="karte" id="e-siri"><h3>🎙️ Siri</h3>
  <p class="hinweis" style="margin-top:0">„Hey Siri, Enba Store“ sagen und nach Verkäufen, Versand, Nachrichten oder Bestand fragen.</p>
  ${live() ? '<button type="button" class="btn" id="siri-auf">Siri einrichten</button>' : '<p class="hinweis" style="margin:0">Nur im Live-Modus (mit Worker).</p>'}</div>`;
function siriVerbinden() { const b = document.getElementById('siri-auf'); if (b) b.onclick = siriEinrichten; }
async function siriEinrichten(neu) {
  let adresse;
  try { adresse = (await api('/api/siri', { neu: neu === true })).adresse; } catch (e) { return toast('Siri-Adresse nicht geladen: ' + e.message); }
  const schritte = ['Tippe unten auf <b>„Adresse kopieren“</b>.',
    'Öffne die App <b>Kurzbefehle</b> und tippe oben auf <b>+</b>.',
    'Suche die Aktion <b>„Nach Eingabe fragen“</b> und füge sie hinzu. Als Frage schreibst du: <b>Ja, Boss?</b>',
    'Füge die Aktion <b>„URL codieren“</b> hinzu.',
    'Füge <b>„Inhalte von URL abrufen“</b> hinzu. Lösche, was im Feld steht, und füge die kopierte Adresse ein. Tippe direkt dahinter auf <b>„URL-codierter Text“</b> über der Tastatur.',
    'Füge die Aktion <b>„Text sprechen“</b> hinzu.',
    'Tippe oben auf den Namen, wähle „Umbenennen“ und schreibe <b>Enba Store</b>. Dann auf „Fertig“.'];
  dialog(`<h3>🎙️ Siri einrichten</h3><p class="hinweis" style="margin-top:0">Einmal am iPhone machen, dauert ein paar Minuten.</p>
    <ol class="siri-schritte">${schritte.map(s => `<li>${s}</li>`).join('')}</ol>
    <button type="button" class="btn" id="siri-kopie" style="width:100%">📋 Adresse kopieren</button>
    <p class="hinweis">Die Adresse enthält deinen Siri-Schlüssel. Gib sie nicht weiter.</p>
    <h4 class="vari-h">Hier ausprobieren</h4>
    <div class="zeile" style="gap:8px;flex-wrap:nowrap"><input id="siri-frage" value="Wie sind die Verkäufe heute?" maxlength="200" autocomplete="off" aria-label="Frage"><button type="button" class="btn ghost" id="siri-los">Fragen</button></div>
    <div class="siri-antwort hidden" id="siri-antwort"></div>
    <div class="zeile" style="justify-content:space-between;margin-top:14px"><button type="button" class="link-knopf" id="siri-neu">Neuer Schlüssel …</button><button class="btn ghost" value="nein">Schließen</button></div>`);
  const $ = i => document.getElementById(i);
  $('siri-kopie').onclick = async () => { try { await navigator.clipboard.writeText(adresse); $('siri-kopie').textContent = '✓ Kopiert'; } catch { prompt('Adresse markieren und kopieren:', adresse); } };
  $('siri-los').onclick = async () => {
    const k = $('siri-los'), box = $('siri-antwort'); k.disabled = true; box.classList.remove('hidden'); box.textContent = 'Einen Moment …';
    try { box.textContent = await (await fetch(adresse + encodeURIComponent($('siri-frage').value))).text(); } catch { box.textContent = 'Keine Verbindung.'; }
    k.disabled = false;
  };
  $('siri-frage').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('siri-los').click(); } };
  $('siri-neu').onclick = () => bestaetigen('Neuen Siri-Schlüssel erstellen? Der alte Kurzbefehl geht danach nicht mehr, bis du die neue Adresse einträgst.', '', () => siriEinrichten(true));
}
