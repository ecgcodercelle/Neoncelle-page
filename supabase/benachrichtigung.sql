-- NEON CELLE: Benachrichtigungen der Handy-App (einmal im SQL-Editor ausführen)
-- Ändert nichts an vorhandenen Tabellen. Mehrfach ausführen schadet nicht.

-- Angemeldete Handys. Nur die Funktion "benachrichtigung" darf hier lesen und schreiben.
create table if not exists public.push_abos (
  endpoint text primary key check (length(endpoint) <= 1000),
  p256dh text not null check (length(p256dh) <= 200),
  auth text not null check (length(auth) <= 100),
  site text not null default 'neon',
  erstellt_am timestamptz not null default now()
);
-- Schlüsselpaar für den Versand, die Funktion legt es beim ersten Aufruf selbst an
create table if not exists public.push_schluessel (
  id int primary key check (id = 1),
  oeffentlich text not null,
  privat jsonb not null
);
-- Merkt sich, was schon verschickt wurde, damit nichts doppelt kommt
create table if not exists public.push_gesendet (
  event_id text not null,
  art text not null,
  zeit timestamptz not null default now(),
  primary key (event_id, art)
);

alter table public.push_abos enable row level security;
alter table public.push_schluessel enable row level security;
alter table public.push_gesendet enable row level security;
revoke all on public.push_abos, public.push_schluessel, public.push_gesendet from anon, authenticated;
grant select, insert, update, delete on public.push_abos, public.push_schluessel, public.push_gesendet to service_role;

-- Termine, die es jetzt schon gibt, nicht als "neu" melden
insert into public.push_gesendet (event_id, art)
  select id::text, 'neu' from public.events on conflict do nothing;

-- Alle 10 Minuten nachsehen, ob etwas zu verschicken ist
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('neon-benachrichtigung', '*/10 * * * *', $$
  select net.http_post(
    url := 'https://txtljmujxkhwbrxusgsi.supabase.co/functions/v1/benachrichtigung',
    headers := '{"Content-Type":"application/json"}'::jsonb,
    body := '{"aktion":"pruefen"}'::jsonb,
    timeout_milliseconds := 30000
  );
$$);
