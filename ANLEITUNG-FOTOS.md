# NEON Fotos & Videos – Einbau in eure Hauptseite

Die Jugend lädt per QR-Code Fotos/Videos hoch. Du prüfst und gibst sie im **normalen Admin** frei (gleicher Login, Recht „Fotos“). Freigegebenes läuft in OBS als Schleife, mit dem Namen des Uploaders.

## 1. Supabase
1. SQL Editor → `supabase/fotos.sql` einfügen → **Run**.
   - Ganz oben in der Datei steht, wo Bucket und Ordner festgelegt werden (Zeile `insert into mw_settings …`). Voreingestellt: Bucket `medien`, Ordner `neon/neon-fotos/`. Prüfe in eurer `config.js`, ob `BUCKET` und `SITE` dazu passen, und ändere sonst die zwei Werte.
2. Prüfe im Dashboard (Storage → dein Bucket → Edit), dass der Bucket **öffentlich** ist, Videos (`video/mp4`, `video/quicktime`, `video/webm`) erlaubt sind und die Größenbegrenzung mindestens 50 MB beträgt (Free Plan: maximal 50 MB).

## 2. Dateien in den Hauptordner der Seite kopieren (alle flach neben `index.html`)
Neu: `admin-fotos.html`, `admin-fotos.js`, `fotos-upload.html`, `fotos-upload.js`, `fotos-wand.html`, `fotos-common.js`, `fotos-config.js`, `fotos-qr.js`, `fotos-zip.js`, `fotos.css`
Ersetzen: `admin-auth.js` (kennt jetzt das Recht `fotos` und den Menüpunkt), `admin-konten.html` (Recht „📸 Fotos“ zum Anhaken)
Falls ihr Vite benutzt: die neuen `.html`-Seiten in `vite.config.js` unter `input` eintragen.

## 3. Menüpunkt im Admin-Header
In `header-admin.html` einen Link ergänzen, so wie die anderen:
`<li><a href="admin-fotos.html">📸 Fotos</a></li>`

## 4. Recht vergeben
Admin → Konten & Rechte → bei deinem Konto „📸 Fotos“ anhaken → Speichern.

## Benutzen
- `admin-fotos.html` → Reiter **QR & Einstellungen**: QR-Code zum Hochladen (drucken/zeigen) und der Link für OBS.
- OBS: Browser-Quelle mit dem Wand-Link. Optionen hinten dran: `&sec=10` Sekunden pro Foto · `&fit=cover` · `&sound=1` · `&qr=1` QR in der Ecke · `&maxvideo=60` · `&bg=black`
- Alles landet erst nach deiner Freigabe auf der Wand. „Jetzt zeigen“ springt direkt zu einem Beitrag.
- Nach dem Abend: **Alles als ZIP herunterladen**, dann **Aufräumen** (löscht auch aus dem Speicher). Das ZIP wird im Browser gebaut, bei mehreren GB lieber zwischendurch sichern.

## Gut zu wissen
- Löschen aus dem Speicher klappt nur für Admins mit dem Recht „fotos“ und nur im Ordner `neon/neon-fotos/` (Regeln aus `fotos.sql`). Lässt euer Bucket Löschen nicht zu, meldet der Admin „Datei(en) konnten nicht gelöscht werden“. Dann `fotos.sql` nochmal ausführen oder im Dashboard aufräumen.
- iPhone-Videos (HEVC) spielt der OBS-Browser manchmal nicht ab. Die Wand überspringt sie. Hilft: iPhone → Einstellungen → Kamera → Formate → „Maximale Kompatibilität“.
- Supabase Free: 1 GB Speicher, ca. 5 GB Datenverkehr im Monat (Stand heute, bitte im Dashboard prüfen).
- Upload-QR erneuern (Admin → Sicherheit) macht den alten QR-Code ungültig.
