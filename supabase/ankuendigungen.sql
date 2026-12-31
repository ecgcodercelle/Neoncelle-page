-- NEON CELLE: Ankündigungen für die Handy-App (einmal im SQL-Editor ausführen, mehrfach schadet nicht)
create table if not exists public.ankuendigungen (
  id bigint generated always as identity primary key,
  site text not null default 'neon',
  titel text check (length(titel) <= 100),
  text text not null check (length(text) between 1 and 4000),
  bis date,                                    -- letzter Tag, an dem man sie sieht (leer = bleibt)
  erstellt_am timestamptz not null default now()
);
alter table public.ankuendigungen enable row level security;
revoke all on public.ankuendigungen from anon, authenticated;
grant select on public.ankuendigungen to anon, authenticated;
grant insert, update, delete on public.ankuendigungen to authenticated;
-- Lesen dürfen alle, solange sie nicht abgelaufen ist
drop policy if exists "ankuendigungen lesen" on public.ankuendigungen;
create policy "ankuendigungen lesen" on public.ankuendigungen for select to anon, authenticated
  using (bis is null or bis >= (now() at time zone 'Europe/Berlin')::date);
-- Schreiben dürfen Konten mit dem Recht "texte"
drop policy if exists "ankuendigungen admins" on public.ankuendigungen;
create policy "ankuendigungen admins" on public.ankuendigungen for all to authenticated
  using (exists (select 1 from public.admin_rechte r where r.user_id = auth.uid() and r.site = ankuendigungen.site and to_jsonb(r.rechte) ? 'texte'))
  with check (exists (select 1 from public.admin_rechte r where r.user_id = auth.uid() and r.site = ankuendigungen.site and to_jsonb(r.rechte) ? 'texte'));
notify pgrst, 'reload schema';
