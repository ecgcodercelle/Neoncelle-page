-- NEON CELLE: Chat der Handy-App (einmal im SQL-Editor ausführen, mehrfach schadet nicht)
-- Der Chat ist danach AUS. Ein- und ausschalten: admin-chat.html. Ändert keine vorhandenen Inhalte.

-- ---------- Tabellen ----------
create table if not exists public.chat_einstellung (
  site text primary key,
  an boolean not null default false
);
insert into public.chat_einstellung (site) values ('neon') on conflict do nothing;

-- Ein Mitglied ist ein Handy mit geheimem Schlüssel. Gespeichert wird nur dessen Prüfsumme, keine E-Mail und kein Passwort
create table if not exists public.chat_mitglieder (
  id bigint generated always as identity primary key,
  site text not null default 'neon',
  geraet_hash text not null unique,
  name text not null check (length(name) between 2 and 40),
  ab16 boolean not null,                       -- false = 13 bis 15, Eltern müssen einverstanden sein
  status text not null default 'wartet' check (status in ('wartet', 'aktiv', 'gesperrt')),
  rolle text not null default 'jugend' check (rolle in ('jugend', 'leiter')),
  erstellt_am timestamptz not null default now()
);
create unique index if not exists chat_name_einmal on public.chat_mitglieder (site, lower(name)) where status = 'aktiv';

create table if not exists public.chat_gruppen (
  id bigint generated always as identity primary key,
  site text not null default 'neon',
  name text not null check (length(name) between 1 and 60),
  beschreibung text not null default '' check (length(beschreibung) <= 200),
  fuer_alle boolean not null default true,     -- false = nur ausgewählte Mitglieder
  nur_leiter boolean not null default false,   -- true = nur Leiter schreiben
  loeschen_nach int not null default 90 check (loeschen_nach between 1 and 365) -- Tage
);
create table if not exists public.chat_gruppen_mitglieder (
  gruppe_id bigint not null references public.chat_gruppen (id) on delete cascade,
  mitglied_id bigint not null references public.chat_mitglieder (id) on delete cascade,
  primary key (gruppe_id, mitglied_id)
);
create table if not exists public.chat_nachrichten (
  id bigint generated always as identity primary key,
  gruppe_id bigint not null references public.chat_gruppen (id) on delete cascade,
  von bigint not null references public.chat_mitglieder (id) on delete cascade,
  text text not null check (length(text) between 1 and 1000),
  erstellt_am timestamptz not null default now()
);
create index if not exists chat_nachrichten_gruppe on public.chat_nachrichten (gruppe_id, id desc);
create index if not exists chat_nachrichten_von on public.chat_nachrichten (von, erstellt_am);
-- Kopie von Text und Namen, damit eine Meldung auch nach dem Löschen nachvollziehbar bleibt
create table if not exists public.chat_meldungen (
  id bigint generated always as identity primary key,
  site text not null default 'neon',
  nachricht_id bigint references public.chat_nachrichten (id) on delete set null,
  gruppe text not null,
  autor text not null,
  text text not null,
  grund text not null default '' check (length(grund) <= 300),
  gemeldet_von text not null,
  erstellt_am timestamptz not null default now()
);
insert into public.chat_gruppen (name, beschreibung)
  select 'Alle', 'Für alle bei Neon' where not exists (select 1 from public.chat_gruppen);

-- ---------- Rechte: direkt an die Tabellen kommen nur Admins mit dem Recht "chat" ----------
alter table public.chat_einstellung enable row level security;
alter table public.chat_mitglieder enable row level security;
alter table public.chat_gruppen enable row level security;
alter table public.chat_gruppen_mitglieder enable row level security;
alter table public.chat_nachrichten enable row level security;
alter table public.chat_meldungen enable row level security;
revoke all on public.chat_einstellung, public.chat_mitglieder, public.chat_gruppen, public.chat_gruppen_mitglieder, public.chat_nachrichten, public.chat_meldungen from anon, authenticated;
grant select on public.chat_einstellung to authenticated;
grant update (an) on public.chat_einstellung to authenticated;
grant select (id, site, name, ab16, status, rolle, erstellt_am), delete on public.chat_mitglieder to authenticated;
grant update (status, rolle) on public.chat_mitglieder to authenticated;
grant select, insert, update, delete on public.chat_gruppen to authenticated;
grant select, insert, delete on public.chat_gruppen_mitglieder to authenticated;
grant select, delete on public.chat_nachrichten, public.chat_meldungen to authenticated;
drop policy if exists "chat admins" on public.chat_einstellung;
create policy "chat admins" on public.chat_einstellung for all to authenticated
  using (exists (select 1 from public.admin_rechte r where r.user_id = auth.uid() and r.site = chat_einstellung.site and to_jsonb(r.rechte) ? 'chat'))
  with check (exists (select 1 from public.admin_rechte r where r.user_id = auth.uid() and r.site = chat_einstellung.site and to_jsonb(r.rechte) ? 'chat'));
drop policy if exists "chat admins" on public.chat_mitglieder;
create policy "chat admins" on public.chat_mitglieder for all to authenticated
  using (exists (select 1 from public.admin_rechte r where r.user_id = auth.uid() and r.site = chat_mitglieder.site and to_jsonb(r.rechte) ? 'chat'))
  with check (exists (select 1 from public.admin_rechte r where r.user_id = auth.uid() and r.site = chat_mitglieder.site and to_jsonb(r.rechte) ? 'chat'));
drop policy if exists "chat admins" on public.chat_gruppen;
create policy "chat admins" on public.chat_gruppen for all to authenticated
  using (exists (select 1 from public.admin_rechte r where r.user_id = auth.uid() and r.site = chat_gruppen.site and to_jsonb(r.rechte) ? 'chat'))
  with check (exists (select 1 from public.admin_rechte r where r.user_id = auth.uid() and r.site = chat_gruppen.site and to_jsonb(r.rechte) ? 'chat'));
drop policy if exists "chat admins" on public.chat_gruppen_mitglieder;
create policy "chat admins" on public.chat_gruppen_mitglieder for all to authenticated
  using (exists (select 1 from public.admin_rechte r where r.user_id = auth.uid() and r.site = (select g.site from public.chat_gruppen g where g.id = chat_gruppen_mitglieder.gruppe_id) and to_jsonb(r.rechte) ? 'chat'))
  with check (exists (select 1 from public.admin_rechte r where r.user_id = auth.uid() and r.site = (select g.site from public.chat_gruppen g where g.id = chat_gruppen_mitglieder.gruppe_id) and to_jsonb(r.rechte) ? 'chat'));
drop policy if exists "chat admins" on public.chat_nachrichten;
create policy "chat admins" on public.chat_nachrichten for all to authenticated
  using (exists (select 1 from public.admin_rechte r where r.user_id = auth.uid() and r.site = (select g.site from public.chat_gruppen g where g.id = chat_nachrichten.gruppe_id) and to_jsonb(r.rechte) ? 'chat'))
  with check (exists (select 1 from public.admin_rechte r where r.user_id = auth.uid() and r.site = (select g.site from public.chat_gruppen g where g.id = chat_nachrichten.gruppe_id) and to_jsonb(r.rechte) ? 'chat'));
drop policy if exists "chat admins" on public.chat_meldungen;
create policy "chat admins" on public.chat_meldungen for all to authenticated
  using (exists (select 1 from public.admin_rechte r where r.user_id = auth.uid() and r.site = chat_meldungen.site and to_jsonb(r.rechte) ? 'chat'))
  with check (exists (select 1 from public.admin_rechte r where r.user_id = auth.uid() and r.site = chat_meldungen.site and to_jsonb(r.rechte) ? 'chat'));

-- Wer Konten verwalten darf, bekommt das neue Recht "chat" (andere danach unter "Konten")
do $$
declare art text;
begin
  select udt_name into art from information_schema.columns
    where table_schema = 'public' and table_name = 'admin_rechte' and column_name = 'rechte';
  if art = 'jsonb' then
    execute $q$update public.admin_rechte set rechte = rechte || '["chat"]'::jsonb where site = 'neon' and rechte ? 'admins' and not rechte ? 'chat'$q$;
  else
    execute $q$update public.admin_rechte set rechte = array_append(rechte, 'chat') where site = 'neon' and 'admins' = any(rechte) and not 'chat' = any(rechte)$q$;
  end if;
end $$;

-- ---------- Innere Helfer (von außen nicht aufrufbar) ----------
create or replace function public.chat_hash(p_geraet text) returns text
language sql immutable set search_path = '' as $$ select encode(sha256(convert_to(p_geraet, 'UTF8')), 'hex') $$;

-- Gibt das Mitglied zurück, aber nur wenn der Chat an und das Handy genehmigt ist
create or replace function public.chat_ich(p_geraet text) returns public.chat_mitglieder
language plpgsql stable security definer set search_path = '' as $$
declare m public.chat_mitglieder;
begin
  select x.* into m from public.chat_mitglieder x join public.chat_einstellung e on e.site = x.site
    where x.geraet_hash = public.chat_hash(p_geraet) and x.status = 'aktiv' and e.an;
  if m.id is null then raise exception 'Kein Zugang zum Chat.'; end if;
  return m;
end $$;

-- Gibt die Gruppe zurück, aber nur wenn das Mitglied sie sehen darf
create or replace function public.chat_gruppe(m public.chat_mitglieder, p_gruppe bigint) returns public.chat_gruppen
language plpgsql stable security definer set search_path = '' as $$
declare g public.chat_gruppen;
begin
  select x.* into g from public.chat_gruppen x where x.id = p_gruppe and x.site = m.site and (x.fuer_alle or m.rolle = 'leiter'
    or exists (select 1 from public.chat_gruppen_mitglieder z where z.gruppe_id = x.id and z.mitglied_id = m.id));
  if g.id is null then raise exception 'Diese Gruppe gibt es nicht mehr.'; end if;
  return g;
end $$;

-- ---------- Funktionen für die App ----------
create or replace function public.chat_status(p_site text, p_geraet text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when exists (select 1 from public.chat_einstellung where site = p_site and an)
    then coalesce((select jsonb_build_object('an', true, 'status', m.status, 'name', m.name, 'rolle', m.rolle)
      from public.chat_mitglieder m where m.site = p_site and m.geraet_hash = public.chat_hash(p_geraet)), '{"an": true, "status": "keine"}'::jsonb)
    else '{"an": false}'::jsonb end
$$;

create or replace function public.chat_anmelden(p_site text, p_geraet text, p_name text, p_ab16 boolean, p_eltern boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_name text := btrim(regexp_replace(coalesce(p_name, ''), '[[:space:][:cntrl:]]+', ' ', 'g'));
begin
  if not exists (select 1 from public.chat_einstellung where site = p_site and an) then raise exception 'Der Chat ist gerade aus.'; end if;
  if p_geraet is null or p_geraet !~ '^[0-9a-f]{64}$' then raise exception 'Ungültige Anmeldung.'; end if;
  if length(v_name) not between 2 and 40 then raise exception 'Der Name braucht 2 bis 40 Zeichen.'; end if;
  if not coalesce(p_ab16, false) and not coalesce(p_eltern, false) then raise exception 'Unter 16 müssen deine Eltern einverstanden sein.'; end if;
  if (select count(*) from public.chat_mitglieder where site = p_site and status = 'wartet') >= 200 then
    raise exception 'Gerade warten sehr viele Anmeldungen. Versuch es später noch mal.';
  end if;
  insert into public.chat_mitglieder (site, geraet_hash, name, ab16)
    values (p_site, public.chat_hash(p_geraet), v_name, coalesce(p_ab16, false)) on conflict (geraet_hash) do nothing;
end $$;

-- Löscht das Mitglied und alle seine Nachrichten. Geht auch, wenn der Chat aus ist
create or replace function public.chat_abmelden(p_geraet text) returns void
language sql security definer set search_path = '' as $$
  delete from public.chat_mitglieder where geraet_hash = public.chat_hash(p_geraet) and status <> 'gesperrt'
$$;

create or replace function public.chat_uebersicht(p_geraet text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.chat_mitglieder := public.chat_ich(p_geraet);
begin
  return (select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'beschreibung', g.beschreibung, 'loeschen_nach', g.loeschen_nach,
      'schreiben', not g.nur_leiter or m.rolle = 'leiter', 'letzte_id', l.id, 'letzter_text', left(l.text, 120), 'letzter_name', l.name, 'zeit', l.erstellt_am)
      order by l.id desc nulls last, g.name), '[]'::jsonb)
    from public.chat_gruppen g left join lateral (
      select n.id, n.text, n.erstellt_am, a.name from public.chat_nachrichten n join public.chat_mitglieder a on a.id = n.von
      where n.gruppe_id = g.id and n.erstellt_am > now() - make_interval(days => g.loeschen_nach) order by n.id desc limit 1) l on true
    where g.site = m.site and (g.fuer_alle or m.rolle = 'leiter'
      or exists (select 1 from public.chat_gruppen_mitglieder z where z.gruppe_id = g.id and z.mitglied_id = m.id)));
end $$;

create or replace function public.chat_lesen(p_geraet text, p_gruppe bigint, p_anzahl int default 50) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.chat_mitglieder := public.chat_ich(p_geraet); g public.chat_gruppen := public.chat_gruppe(m, p_gruppe);
begin
  return (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'leiter', x.rolle = 'leiter', 'ich', x.von = m.id,
      'text', x.text, 'zeit', x.erstellt_am) order by x.id), '[]'::jsonb)
    from (select n.*, a.name, a.rolle from public.chat_nachrichten n join public.chat_mitglieder a on a.id = n.von
      where n.gruppe_id = g.id and n.erstellt_am > now() - make_interval(days => g.loeschen_nach)
      order by n.id desc limit least(greatest(coalesce(p_anzahl, 50), 1), 500)) x);
end $$;

create or replace function public.chat_senden(p_geraet text, p_gruppe bigint, p_text text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare m public.chat_mitglieder := public.chat_ich(p_geraet); g public.chat_gruppen := public.chat_gruppe(m, p_gruppe);
  v_text text := btrim(coalesce(p_text, ''), E' \n\r\t'); v_id bigint;
begin
  if g.nur_leiter and m.rolle <> 'leiter' then raise exception 'In dieser Gruppe schreiben nur Leiter.'; end if;
  if length(v_text) not between 1 and 1000 then raise exception 'Eine Nachricht hat 1 bis 1000 Zeichen.'; end if;
  perform pg_advisory_xact_lock(4712, m.id::int);
  if (select count(*) from public.chat_nachrichten where von = m.id and erstellt_am > now() - interval '1 minute') >= 15 then
    raise exception 'Kurz durchatmen: Du schreibst gerade sehr viel.';
  end if;
  insert into public.chat_nachrichten (gruppe_id, von, text) values (g.id, m.id, v_text) returning id into v_id;
  return v_id;
end $$;

-- Eigene Nachrichten löschen, Leiter alle
create or replace function public.chat_loeschen(p_geraet text, p_nachricht bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.chat_mitglieder := public.chat_ich(p_geraet);
begin
  delete from public.chat_nachrichten n using public.chat_gruppen g
    where n.id = p_nachricht and g.id = n.gruppe_id and g.site = m.site and (n.von = m.id or m.rolle = 'leiter');
end $$;

create or replace function public.chat_melden(p_geraet text, p_nachricht bigint, p_grund text) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.chat_mitglieder := public.chat_ich(p_geraet); n public.chat_nachrichten; g public.chat_gruppen;
begin
  select * into n from public.chat_nachrichten where id = p_nachricht;
  if n.id is null then raise exception 'Diese Nachricht gibt es nicht mehr.'; end if;
  g := public.chat_gruppe(m, n.gruppe_id);
  if exists (select 1 from public.chat_meldungen where nachricht_id = n.id and gemeldet_von = m.name) then return; end if;
  if (select count(*) from public.chat_meldungen where site = m.site and gemeldet_von = m.name and erstellt_am > now() - interval '1 day') >= 20 then
    raise exception 'Das waren heute schon viele Meldungen. Sprich bitte einen Leiter an.';
  end if;
  insert into public.chat_meldungen (site, nachricht_id, gruppe, autor, text, grund, gemeldet_von)
    select m.site, n.id, g.name, a.name, n.text, left(btrim(coalesce(p_grund, '')), 300), m.name from public.chat_mitglieder a where a.id = n.von;
end $$;

revoke execute on function public.chat_hash(text), public.chat_ich(text), public.chat_gruppe(public.chat_mitglieder, bigint) from public, anon, authenticated;
revoke execute on function public.chat_status(text, text), public.chat_anmelden(text, text, text, boolean, boolean), public.chat_abmelden(text), public.chat_uebersicht(text),
  public.chat_lesen(text, bigint, int), public.chat_senden(text, bigint, text), public.chat_loeschen(text, bigint), public.chat_melden(text, bigint, text) from public;
grant execute on function public.chat_status(text, text), public.chat_anmelden(text, text, text, boolean, boolean), public.chat_abmelden(text), public.chat_uebersicht(text),
  public.chat_lesen(text, bigint, int), public.chat_senden(text, bigint, text), public.chat_loeschen(text, bigint), public.chat_melden(text, bigint, text) to anon, authenticated;

-- ---------- Jede Nacht aufräumen ----------
create extension if not exists pg_cron;
select cron.schedule('neon-chat-aufraeumen', '20 3 * * *', $$
  delete from public.chat_nachrichten n using public.chat_gruppen g
    where g.id = n.gruppe_id and n.erstellt_am < now() - make_interval(days => g.loeschen_nach);
  delete from public.chat_meldungen where erstellt_am < now() - interval '180 days';
  delete from public.chat_mitglieder where status = 'wartet' and erstellt_am < now() - interval '60 days';
$$);
notify pgrst, 'reload schema';
