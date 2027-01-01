-- NEON CELLE: eigene Ruhezeit je Handy und Push bei Ankündigungen (einmal im SQL-Editor ausführen, mehrfach schadet nicht)
-- ERST diesen Text ausführen, DANN den neuen Code in die Funktion "hyper-worker" einfügen.

-- Ruhezeit in vollen Stunden (deutsche Zeit). Beide Zahlen gleich = keine Ruhezeit
alter table public.push_abos add column if not exists ruhe_von smallint not null default 21 check (ruhe_von between 0 and 23);
alter table public.push_abos add column if not exists ruhe_bis smallint not null default 9 check (ruhe_bis between 0 and 23);

-- Was ein Handy noch bekommen soll. Liegt hier, bis seine Ruhezeit vorbei ist
create table if not exists public.push_offen (
  endpoint text not null,
  event_id text not null,
  art text not null,
  erstellt_am timestamptz not null default now(),
  primary key (endpoint, event_id, art)
);
alter table public.push_offen enable row level security;
revoke all on public.push_offen from anon, authenticated;
grant select, insert, update, delete on public.push_offen to service_role;

-- Ankündigungen: nur mit Haken im Admin kommt ein Push
alter table public.ankuendigungen add column if not exists push boolean not null default false;
grant select on public.ankuendigungen to service_role;
notify pgrst, 'reload schema';
