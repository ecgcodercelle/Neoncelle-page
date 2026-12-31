# Supabase-Funktion „hyper-worker“

Eine Funktion für zwei Sachen: das **Kalender-Abo** der Website und die **Benachrichtigungen** der Handy-App.

## Code einfügen oder erneuern
1. Funktionen öffnen: https://supabase.com/dashboard/project/txtljmujxkhwbrxusgsi/functions
2. Auf `hyper-worker` klicken, dann auf **Code**.
3. Alles markieren und durch den ganzen Inhalt von `supabase/functions/hyper-worker/index.ts` ersetzen.
4. Auf **Deploy** klicken. **Verify JWT** muss aus sein.

Die Funktion nicht löschen und nicht umbenennen, sonst bekommen Abonnenten keine Termine mehr.

## Tabellen und Zeitplan (einmalig)
Inhalt von `supabase/benachrichtigung.sql` im SQL Editor ausführen.

## Prüfen
- https://txtljmujxkhwbrxusgsi.supabase.co/functions/v1/hyper-worker/neon.ics liefert eine Kalender-Datei
- https://txtljmujxkhwbrxusgsi.supabase.co/functions/v1/hyper-worker zeigt `{"schluessel":"…"}`

## Was wird verschickt?
- Neues Event: 10 bis 20 Minuten nach dem Eintragen
- Erinnerung: am Tag davor ab 17 Uhr
- Nie zwischen 21 und 9 Uhr
- Mehr als zwei neue Events auf einmal: nur eine Nachricht

Auf dem iPhone geht es ab iOS 16.4 und nur, wenn die App auf dem Home-Bildschirm liegt.

Abschalten im SQL Editor: `select cron.unschedule('neon-benachrichtigung');`
