-- NEON CELLE: Push bei neuen Chat-Nachrichten (einmal im SQL-Editor ausführen, mehrfach schadet nicht)
-- Braucht chat.sql und ruhezeit.sql. Danach den neuen Code in die Funktion "hyper-worker" einfügen.
-- Der Chat bleibt dabei aus oder an, wie er war. Ändert keine vorhandenen Inhalte.

-- Welches Handy gehört zu welchem Mitglied. Verschwindet, wenn eines von beiden abgemeldet wird
create table if not exists public.chat_push_geraete (
  mitglied_id bigint primary key references public.chat_mitglieder (id) on delete cascade,
  endpoint text not null unique references public.push_abos (endpoint) on delete cascade
);
-- Bis wohin gelesen wurde und wann zuletzt ein Push kam. Sehen auch Admins nicht
create table if not exists public.chat_lesestand (
  mitglied_id bigint not null references public.chat_mitglieder (id) on delete cascade,
  gruppe_id bigint not null references public.chat_gruppen (id) on delete cascade,
  bis_id bigint not null default 0,
  gemeldet_am timestamptz,
  primary key (mitglied_id, gruppe_id)
);
alter table public.chat_push_geraete enable row level security;
alter table public.chat_lesestand enable row level security;
revoke all on public.chat_push_geraete, public.chat_lesestand from anon, authenticated;

-- App: Push für dieses Handy an (mit Adresse) oder aus (ohne). Gibt zurück, ob er jetzt an ist
create or replace function public.chat_push(p_geraet text, p_endpoint text default null) returns boolean
language plpgsql security definer set search_path = '' as $$
declare m public.chat_mitglieder := public.chat_ich(p_geraet);
begin
  delete from public.chat_push_geraete where mitglied_id = m.id or endpoint = p_endpoint;
  if not exists (select 1 from public.push_abos where endpoint = p_endpoint) then return false; end if;
  insert into public.chat_push_geraete (mitglied_id, endpoint) values (m.id, p_endpoint) on conflict do nothing;
  return true;
end $$;

-- App: bis zu dieser Nachricht gelesen
create or replace function public.chat_gelesen(p_geraet text, p_gruppe bigint, p_bis bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.chat_mitglieder := public.chat_ich(p_geraet); g public.chat_gruppen := public.chat_gruppe(m, p_gruppe); v_bis bigint;
begin
  select max(id) into v_bis from public.chat_nachrichten where gruppe_id = g.id and id <= p_bis;
  if v_bis is null then return; end if;
  insert into public.chat_lesestand as l (mitglied_id, gruppe_id, bis_id) values (m.id, g.id, v_bis)
    on conflict (mitglied_id, gruppe_id) do update set bis_id = greatest(l.bis_id, excluded.bis_id), gemeldet_am = null;
end $$;

-- Jede neue Nachricht für alle anderen in der Gruppe vormerken (höchstens einmal je Handy und Gruppe)
create or replace function public.chat_push_vormerken() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.push_offen (endpoint, event_id, art)
    select p.endpoint, 'c' || g.id, 'chat'
    from public.chat_gruppen g join public.chat_mitglieder m on m.site = g.site and m.status = 'aktiv' and m.id <> new.von
      join public.chat_push_geraete p on p.mitglied_id = m.id
    where g.id = new.gruppe_id and (g.fuer_alle or m.rolle = 'leiter'
      or exists (select 1 from public.chat_gruppen_mitglieder z where z.gruppe_id = g.id and z.mitglied_id = m.id))
  on conflict do nothing;
  return null;
end $$;
drop trigger if exists chat_push on public.chat_nachrichten;
create trigger chat_push after insert on public.chat_nachrichten for each row execute function public.chat_push_vormerken();

-- hyper-worker: Was soll dieses Handy jetzt hören? Nur Ungelesenes, und je Gruppe erst wieder,
-- wenn man hineingeschaut hat oder eine Stunde vorbei ist. Der Text der Nachricht geht nicht mit
create or replace function public.chat_push_text(p_endpoint text, p_gruppen bigint[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m public.chat_mitglieder; g public.chat_gruppen; v_anzahl int; v_von text; v_raus jsonb := '[]';
begin
  select x.* into m from public.chat_push_geraete p join public.chat_mitglieder x on x.id = p.mitglied_id
    join public.chat_einstellung e on e.site = x.site where p.endpoint = p_endpoint and x.status = 'aktiv' and e.an;
  if m.id is null then return v_raus; end if;
  for g in select x.* from public.chat_gruppen x where x.id = any(p_gruppen) and x.site = m.site and (x.fuer_alle or m.rolle = 'leiter'
      or exists (select 1 from public.chat_gruppen_mitglieder z where z.gruppe_id = x.id and z.mitglied_id = m.id)) loop
    select count(*), (array_agg(a.name order by n.id desc))[1] into v_anzahl, v_von
      from public.chat_nachrichten n join public.chat_mitglieder a on a.id = n.von
      where n.gruppe_id = g.id and n.von <> m.id and n.erstellt_am > now() - make_interval(days => g.loeschen_nach)
        and n.id > coalesce((select l.bis_id from public.chat_lesestand l where l.mitglied_id = m.id and l.gruppe_id = g.id), 0);
    continue when v_anzahl = 0;
    insert into public.chat_lesestand as l (mitglied_id, gruppe_id, gemeldet_am) values (m.id, g.id, now())
      on conflict (mitglied_id, gruppe_id) do update set gemeldet_am = now()
      where l.gemeldet_am is null or l.gemeldet_am < now() - interval '1 hour';
    if found then v_raus := v_raus || jsonb_build_object('gruppe', g.id, 'name', g.name, 'von', v_von, 'anzahl', v_anzahl); end if;
  end loop;
  return v_raus;
end $$;

revoke execute on function public.chat_push(text, text), public.chat_gelesen(text, bigint, bigint), public.chat_push_vormerken(), public.chat_push_text(text, bigint[]) from public, anon, authenticated;
grant execute on function public.chat_push(text, text), public.chat_gelesen(text, bigint, bigint) to anon, authenticated;
grant execute on function public.chat_push_text(text, bigint[]) to service_role;
notify pgrst, 'reload schema';
