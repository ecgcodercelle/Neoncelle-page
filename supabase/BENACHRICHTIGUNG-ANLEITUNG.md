# Benachrichtigungen einschalten (einmalig, etwa 5 Minuten)

Du brauchst kein Passwort und keinen Schlüssel einzutragen.

## 1. Tabellen und Zeitplan anlegen
1. Im [Supabase-Dashboard](https://supabase.com/dashboard) das Projekt **neoncelle** öffnen.
2. Links auf **SQL Editor**, dann **New query**.
3. Den ganzen Inhalt von `supabase/benachrichtigung.sql` einfügen und auf **Run** klicken.

## 2. Funktion anlegen
1. Links auf **Edge Functions**, dann **Deploy a new function** und **Via Editor**.
2. **Zuerst den Namen ändern:** genau `benachrichtigung` eintragen, alles klein.
   Der Name lässt sich später nicht mehr richtig ändern.
3. Den Beispielcode löschen und den ganzen Inhalt von
   `supabase/functions/benachrichtigung/index.ts` einfügen.
4. Auf **Deploy** klicken.
5. In den Einstellungen der Funktion **Verify JWT** ausschalten und speichern.

## 3. Prüfen
Diese Adresse im Browser öffnen:

https://txtljmujxkhwbrxusgsi.supabase.co/functions/v1/benachrichtigung

Steht dort `{"schluessel":"…"}`, läuft alles. Dieser Schlüssel ist öffentlich.
Der Schalter „Bescheid bei Events“ erscheint dann von selbst in der App.

## Was wird verschickt?
- Neues Event: 10 bis 20 Minuten nach dem Eintragen (falls du dich vertippst)
- Erinnerung: am Tag vor dem Event ab 17 Uhr
- Nie zwischen 21 und 9 Uhr, das kommt dann am nächsten Morgen
- Mehr als zwei neue Events auf einmal: nur eine Nachricht

Auf dem iPhone geht es ab iOS 16.4 und nur, wenn die App auf dem Home-Bildschirm liegt.

## Wieder abschalten
Im SQL Editor: `select cron.unschedule('neon-benachrichtigung');`
