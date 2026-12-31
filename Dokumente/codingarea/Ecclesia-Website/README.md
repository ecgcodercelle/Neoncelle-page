# Ecclesia Church Celle – Website

Reines HTML/CSS/JavaScript mit Vite, handyoptimiert, Veröffentlichung über GitHub Pages.

```bash
npm install
npm run dev        # lokal: http://localhost:5173
npm run videos     # Predigten neu aus YouTube laden (schreibt public/video.json)
npm run build      # fertige Seite in dist/
```

## Einstellungen (ohne Programmieren)

Alles in `public/js/config.js`:

| Eintrag | Zweck |
|---|---|
| `gottesdienst` | Tag und Uhrzeit für den Countdown (erscheint 24 Std. vorher auf der Startseite). Vorschau: `index.html?vorschau` |
| `formEndpoint` | Adresse deines Formular-Dienstes (z. B. Formspree), damit Kontakt- und Gebetsformular per Mail ankommen |
| `kontaktEmail` | Ersatz: öffnet das Mail-Programm mit vorausgefülltem Text |
| `churchtoolsUrl` | Einbettungs-Link des ChurchTools-Kleingruppenfinders |

## Predigten und Predigtreihen

`public/video.json` wird von der GitHub-Action täglich aus YouTube erzeugt. Mit dem Secret
`YOUTUBE_API_KEY` (Settings → Secrets and variables → Actions) kommen **alle** Predigten, und jede
YouTube-Playlist zählt als Predigtreihe. Ohne Secret werden die neuesten ca. 15 Videos über den
öffentlichen RSS-Feed geladen. Reihen ohne Playlist erkennt `public/js/series.js` am Titel
(z. B. „Reihe | Teil 2“). **Der Key steht nie im Code.**

## Veröffentlichen mit GitHub Pages

1. Repository anlegen und pushen (Branch `main`).
2. *Settings → Pages → Source:* **GitHub Actions**.
3. Optional: Secret `YOUTUBE_API_KEY` anlegen.
4. Jeder Push (und täglich 05:00 UTC) baut und veröffentlicht die Seite.

## Admin-Panel

`admin.html` speichert Wochenthemen, Freitags-Events und Gottesdienstzeiten im `localStorage` des
Browsers. Änderungen sieht nur dieser Browser; das Passwort steht im Quelltext und ist nur eine leichte Hürde.

## Projektstruktur

| Pfad | Inhalt |
|---|---|
| `*.html`, `style.css` | Seiten und Stylesheet |
| `public/partials/` | Header und Footer (einmal pflegen) |
| `public/js/` | Skripte (Slider, Countdown, Mediathek, Kontakt, Admin-Inhalte) |
| `public/images/`, `public/fonts/` | Bilder, Open Sans (OFL) |
| `scripts/fetch-videos.mjs` | erzeugt `public/video.json` |
