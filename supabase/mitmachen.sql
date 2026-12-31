-- NEON CELLE: "Ich komme", Gebetsanliegen und Live-Fragen (einmal im SQL-Editor ausführen)
-- Ändert vorhandene Tabellen nicht. Mehrfach ausführen schadet nicht.

-- ---------- Tabellen ----------
-- Zusagen: nur eine zufällige Kennung vom Handy, kein Name
create table if not exists public.event_zusagen (
  event_id bigint not null,
  geraet uuid not null,
  erstellt_am timestamptz not null default now(),
  primary key (event_id, geraet)
);
create table if not exists public.gebete (
  id bigint generated always as identity primary key,
  site text not null default 'neon',
  text text not null check (length(text) between 3 and 1000),
  name text check (length(name) <= 60),
  gebetet boolean not null default false,
  erstellt_am timestamptz not null default now()
);
create table if not exists public.live_runden (
  id bigint generated always as identity primary key,
  site text not null default 'neon',
  art text not null,
  frage text not null check (length(frage) between 1 and 200),
  optionen text[] not null default '{}',
  gesperrt text[] not null default '{}',   -- ausgeblendete Wörter, klein geschrieben
  aktiv boolean not null default false,    -- wird gerade gezeigt
  offen boolean not null default true,     -- nimmt Antworten an
  erstellt_am timestamptz not null default now()
);
create unique index if not exists live_nur_eine on public.live_runden (site) where aktiv;
create table if not exists public.live_antworten (
  runde_id bigint not null references public.live_runden (id) on delete cascade,
  geraet uuid not null,
  wort text not null,
  primary key (runde_id, geraet, wort)
);
-- Nachtrag: Schließdatum und freie Antworten (auch für schon vorhandene Tabellen)
alter table public.live_runden add column if not exists endet_am timestamptz;
alter table public.live_antworten add column if not exists erstellt_am timestamptz not null default now();
alter table public.live_runden drop constraint if exists live_runden_art_check, drop constraint if exists live_runden_check;
alter table public.live_runden add constraint live_runden_art_check check (art in ('wolke', 'auswahl', 'frei')),
  add constraint live_runden_check check (art <> 'auswahl' or cardinality(optionen) between 2 and 8);
alter table public.live_antworten drop constraint if exists live_antworten_wort_check;
alter table public.live_antworten add constraint live_antworten_wort_check check (length(wort) between 1 and 200);

-- ---------- Rechte ----------
alter table public.event_zusagen enable row level security;
alter table public.gebete enable row level security;
alter table public.live_runden enable row level security;
alter table public.live_antworten enable row level security;
revoke all on public.event_zusagen, public.gebete, public.live_runden, public.live_antworten from anon, authenticated;
grant select, delete on public.gebete to authenticated;
grant update (gebetet) on public.gebete to authenticated;
grant select, insert, update, delete on public.live_runden to authenticated;

-- Gebete lesen nur Konten mit dem Recht "gebete"
drop policy if exists "gebete leiter" on public.gebete;
create policy "gebete leiter" on public.gebete for all to authenticated
  using (exists (select 1 from public.admin_rechte r where r.user_id = auth.uid() and r.site = gebete.site and to_jsonb(r.rechte) ? 'gebete'))
  with check (exists (select 1 from public.admin_rechte r where r.user_id = auth.uid() and r.site = gebete.site and to_jsonb(r.rechte) ? 'gebete'));
-- Live-Fragen steuern Konten mit dem Recht "umfrage"
drop policy if exists "live admins" on public.live_runden;
create policy "live admins" on public.live_runden for all to authenticated
  using (exists (select 1 from public.admin_rechte r where r.user_id = auth.uid() and r.site = live_runden.site and to_jsonb(r.rechte) ? 'umfrage'))
  with check (exists (select 1 from public.admin_rechte r where r.user_id = auth.uid() and r.site = live_runden.site and to_jsonb(r.rechte) ? 'umfrage'));

-- Wer Konten verwalten darf, bekommt das neue Recht "gebete" (andere danach unter "Konten")
do $$
declare art text;
begin
  select udt_name into art from information_schema.columns
    where table_schema = 'public' and table_name = 'admin_rechte' and column_name = 'rechte';
  if art = 'jsonb' then
    execute $q$update public.admin_rechte set rechte = rechte || '["gebete"]'::jsonb where site = 'neon' and rechte ? 'admins' and not rechte ? 'gebete'$q$;
  else
    execute $q$update public.admin_rechte set rechte = array_append(rechte, 'gebete') where site = 'neon' and 'admins' = any(rechte) and not 'gebete' = any(rechte)$q$;
  end if;
end $$;

-- ---------- Funktionen für die App (ohne Anmeldung) ----------
create or replace function public.live_stand(p_site text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', l.id, 'art', l.art, 'frage', l.frage, 'optionen', l.optionen, 'offen', l.offen, 'endet', l.endet_am,
    'teilnehmer', (select count(distinct a.geraet) from public.live_antworten a where a.runde_id = l.id),
    'worte', coalesce((select jsonb_agg(jsonb_build_object('w', x.w, 'n', x.n) order by x.neu desc nulls last, x.n desc, x.w) from (
        -- freie Antworten: neueste zuerst, sonst häufigste zuerst
        select mode() within group (order by a.wort) as w, count(*) as n, case when l.art = 'frei' then max(a.erstellt_am) end as neu
        from public.live_antworten a
        where a.runde_id = l.id and lower(a.wort) <> all (l.gesperrt)
        group by lower(a.wort) order by 3 desc nulls last, 2 desc, 1 limit 80) x), '[]'::jsonb))
  from public.live_runden l where l.site = p_site and l.aktiv and (l.endet_am is null or l.endet_am > now())
$$;

create or replace function public.app_stand(p_site text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'zusagen', coalesce((select jsonb_object_agg(z.event_id, z.n) from (
        select e.id as event_id, count(*) as n from public.event_zusagen v join public.events e on e.id = v.event_id
        where e.site = p_site group by e.id) z), '{}'::jsonb),
    'live', (select jsonb_build_object('id', l.id, 'frage', l.frage) from public.live_runden l where l.site = p_site and l.aktiv and l.offen and (l.endet_am is null or l.endet_am > now())))
$$;

create or replace function public.zusage_setzen(p_event bigint, p_geraet uuid, p_dabei boolean) returns bigint
language plpgsql security definer set search_path = '' as $$
begin
  if p_dabei then
    if p_geraet is null or not exists (select 1 from public.events e where e.id = p_event
        and left(coalesce(nullif(e.end_datum::text, ''), e.datum::text), 10)::date >= (now() at time zone 'Europe/Berlin')::date) then
      raise exception 'Dieses Event gibt es nicht mehr.';
    end if;
    if (select count(*) from public.event_zusagen where event_id = p_event) >= 500 then
      raise exception 'Zu viele Zusagen.';
    end if;
    insert into public.event_zusagen (event_id, geraet) values (p_event, p_geraet) on conflict do nothing;
  else
    delete from public.event_zusagen where event_id = p_event and geraet = p_geraet;
  end if;
  return (select count(*) from public.event_zusagen where event_id = p_event);
end $$;

create or replace function public.gebet_senden(p_site text, p_text text, p_name text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_site is distinct from 'neon' then raise exception 'Unbekannte Seite.'; end if;
  if length(btrim(coalesce(p_text, ''))) not between 3 and 1000 then raise exception 'Schreib bitte 3 bis 1000 Zeichen.'; end if;
  if (select count(*) from public.gebete where erstellt_am > now() - interval '1 hour') >= 60 then
    raise exception 'Gerade kommen sehr viele Nachrichten an. Versuch es später noch mal.';
  end if;
  insert into public.gebete (site, text, name) values (p_site, btrim(p_text), nullif(left(btrim(coalesce(p_name, '')), 60), ''));
end $$;

create or replace function public.live_antworten_senden(p_runde bigint, p_geraet uuid, p_worte text[]) returns void
language plpgsql security definer set search_path = '' as $$
declare l public.live_runden; w text[];
begin
  select * into l from public.live_runden where id = p_runde and aktiv and offen and (endet_am is null or endet_am > now()) for share;
  if not found then raise exception 'Diese Frage ist schon beendet.'; end if;
  if p_geraet is null then raise exception 'Kennung fehlt.'; end if;
  select array_agg(x) into w from (
    select distinct on (lower(s)) s as x from (select btrim(regexp_replace(u, '\s+', ' ', 'g')) as s from unnest(p_worte) u) q
    where s <> '' order by lower(s), s) y;
  if w is null then raise exception 'Schreib bitte mindestens ein Wort.'; end if;
  if l.art = 'auswahl' then
    if cardinality(w) <> 1 or w[1] <> all (l.optionen) then raise exception 'Bitte eine Antwort wählen.'; end if;
  elsif l.art = 'frei' and (cardinality(w) <> 1 or length(w[1]) > 200) then
    raise exception 'Höchstens 200 Zeichen.';
  elsif l.art = 'wolke' and (cardinality(w) > 3 or exists (select 1 from unnest(w) x where length(x) > 25)) then
    raise exception 'Höchstens 3 Antworten mit je 25 Zeichen.';
  elsif exists (select 1 from unnest(w) x where lower(x) ~ '(fick|fotze|hurensohn|nutte|wichs|schlampe|missgeburt|bastard|arschloch|penis|porno|nigg|hitler|fuck|bitch|https?:|www\.)') then
    raise exception 'Bitte nimm ein anderes Wort.';
  end if;
  if (select count(distinct geraet) from public.live_antworten where runde_id = p_runde) >= 500
     and not exists (select 1 from public.live_antworten where runde_id = p_runde and geraet = p_geraet) then
    raise exception 'Es machen schon zu viele mit.';
  end if;
  delete from public.live_antworten where runde_id = p_runde and geraet = p_geraet;
  insert into public.live_antworten (runde_id, geraet, wort) select p_runde, p_geraet, x from unnest(w) x;
end $$;

-- Neue Live-Frage zeigen oder (mit null) alles beenden; geht nur mit Recht "umfrage", weil die Regeln oben gelten
create or replace function public.live_zeigen(p_site text, p_runde bigint) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  update public.live_runden set aktiv = false where site = p_site and aktiv and id is distinct from p_runde;
  if p_runde is not null then
    update public.live_runden set aktiv = true, offen = true,
      endet_am = case when endet_am > now() then endet_am end where site = p_site and id = p_runde;
    if not found then raise exception 'Kein Zugriff.'; end if;
  end if;
end $$;

revoke all on function public.live_stand(text), public.app_stand(text), public.zusage_setzen(bigint, uuid, boolean),
  public.gebet_senden(text, text, text), public.live_antworten_senden(bigint, uuid, text[]), public.live_zeigen(text, bigint) from public, anon, authenticated;
grant execute on function public.live_stand(text), public.app_stand(text), public.zusage_setzen(bigint, uuid, boolean),
  public.gebet_senden(text, text, text), public.live_antworten_senden(bigint, uuid, text[]) to anon, authenticated;
grant execute on function public.live_zeigen(text, bigint) to authenticated;

-- ---------- Aufräumen: jede Nacht ----------
-- Gebete nach 90 Tagen, Zusagen 30 Tage nach dem Eintragen vergangener oder gelöschter Events
create extension if not exists pg_cron;
select cron.schedule('neon-aufraeumen', '30 2 * * *', $$
  delete from public.gebete where erstellt_am < now() - interval '90 days';
  delete from public.event_zusagen v where v.erstellt_am < now() - interval '30 days' and not exists (
    select 1 from public.events e where e.id = v.event_id and left(coalesce(nullif(e.end_datum::text, ''), e.datum::text), 10) >= to_char(now(), 'YYYY-MM-DD'));
  update public.live_runden set aktiv = false where aktiv and endet_am < now();
  delete from public.live_runden where not aktiv and erstellt_am < now() - interval '180 days';
$$);
notify pgrst, 'reload schema';
