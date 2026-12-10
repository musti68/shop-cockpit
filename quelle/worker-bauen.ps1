# Baut eine einzige Worker-Datei: App-Seiten (web\) + worker\worker.js -> worker\fertig\worker.js
# und legt sie in die Zwischenablage (zum Einfuegen im Cloudflare-Editor).
$basis = Split-Path $PSScriptRoot -Parent
$typen = @{ '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.css'='text/css; charset=utf-8'; '.webmanifest'='application/manifest+json'; '.png'='image/png' }
$teile = foreach ($f in Get-ChildItem (Join-Path $basis 'web') -File | Where-Object { $typen.ContainsKey($_.Extension) }) {
  if ($f.Extension -eq '.png') {
    '  "/' + $f.Name + '": { typ: "image/png", b64: "' + [Convert]::ToBase64String([IO.File]::ReadAllBytes($f.FullName)) + '" }'
  } else {
    $inhalt = [IO.File]::ReadAllText($f.FullName, [Text.Encoding]::UTF8) | ConvertTo-Json
    '  "/' + $f.Name + '": { typ: "' + $typen[$f.Extension] + '", inhalt: ' + $inhalt + ' }'
  }
}
$kopf = "// AUTOMATISCH ERZEUGT von quelle\worker-bauen.ps1 - nicht von Hand aendern.`nconst DATEIEN = {`n" + ($teile -join ",`n") + "`n};`n`n"
$code = $kopf + [IO.File]::ReadAllText((Join-Path $basis 'worker\worker.js'), [Text.Encoding]::UTF8)
$ziel = Join-Path $basis 'worker\fertig'
New-Item -ItemType Directory -Force $ziel | Out-Null
[IO.File]::WriteAllText((Join-Path $ziel 'worker.js'), $code, (New-Object Text.UTF8Encoding $false))
Set-Clipboard -Value $code
Write-Host "Fertig: worker\fertig\worker.js ($($code.Length) Zeichen) - liegt in der Zwischenablage."
