# Kalender-Abo einschalten (einmalig, etwa 3 Minuten)

1. Im [Supabase-Dashboard](https://supabase.com/dashboard) das Neon-Projekt öffnen.
2. Links auf **Edge Functions**, dann **Deploy a new function** → **Via Editor**.
3. Den vorhandenen Beispielcode löschen und den ganzen Inhalt von
   `supabase/functions/kalender/index.ts` einfügen.
4. Als Namen genau `kalender` eintragen und auf **Deploy** klicken.
5. In den Einstellungen der Funktion **Verify JWT** ausschalten und speichern.
   Kalender-Apps können sich nicht anmelden, sonst bekommen sie keine Termine.
   Die Funktion liest nur Termine, die auf der Website ohnehin öffentlich sind.

Zum Prüfen diese Adresse im Browser öffnen, es sollte eine Kalender-Datei kommen:

https://txtljmujxkhwbrxusgsi.supabase.co/functions/v1/hyper-worker/neon.ics

Der Knopf „Kalender abonnieren“ erscheint auf der Website von selbst, sobald die Funktion läuft.

## Stand bei Neon Celle

Die Funktion heißt in Supabase `hyper-worker` (automatisch vergebener Name).
Wird sie mit anderem Namen neu angelegt, muss die Adresse oben in `kalender-abo.js` angepasst werden.
