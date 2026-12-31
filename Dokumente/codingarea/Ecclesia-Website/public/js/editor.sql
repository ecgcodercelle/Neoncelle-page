-- =====================================================================
-- WEBSITE-EDITOR + TEAM-SEITE (Ecclesia)
-- Supabase: SQL Editor -> New query -> alles einfügen -> Run. Mehrfach ausführbar.
-- Voraussetzung: Tabelle kalender_admins existiert (aus streams.sql).
-- =====================================================================

-- 1) Änderungen aus dem Website-Editor (Texte, Bilder, Links, Ausblenden)
create table if not exists seiten_aenderungen (
    seite text not null,          -- z. B. index.html, oder * für Kopf-/Fußzeile (auf allen Seiten)
    selector text not null,       -- welches Element
    art text not null check (art in ('text','bild','link','hide')),
    wert text,
    orig text,                    -- Originalwert (Schutz, falls die Seite später umgebaut wird)
    geaendert timestamptz not null default now(),
    primary key (seite, selector, art)
);
alter table seiten_aenderungen enable row level security;
drop policy if exists "aenderungen lesen" on seiten_aenderungen;
create policy "aenderungen lesen" on seiten_aenderungen for select to anon, authenticated using (true);
drop policy if exists "aenderungen schreiben" on seiten_aenderungen;
create policy "aenderungen schreiben" on seiten_aenderungen for all to authenticated
    using (exists (select 1 from kalender_admins a where a.user_id = auth.uid()))
    with check (exists (select 1 from kalender_admins a where a.user_id = auth.uid()));

-- 2) Team
create table if not exists team_mitglieder (
    id bigint generated always as identity primary key,
    name text not null,
    rolle text,
    text text,
    foto_url text,
    sortierung int not null default 0,
    aktiv boolean not null default true,
    erstellt timestamptz not null default now()
);
alter table team_mitglieder enable row level security;
drop policy if exists "team lesen" on team_mitglieder;
create policy "team lesen" on team_mitglieder for select to anon, authenticated
    using (aktiv = true or exists (select 1 from kalender_admins a where a.user_id = auth.uid()));
drop policy if exists "team schreiben" on team_mitglieder;
create policy "team schreiben" on team_mitglieder for all to authenticated
    using (exists (select 1 from kalender_admins a where a.user_id = auth.uid()))
    with check (exists (select 1 from kalender_admins a where a.user_id = auth.uid()));

-- 3) Bilder-Speicher (öffentlich lesbar, nur Admins dürfen hochladen)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-bilder', 'site-bilder', true, 5242880, array['image/jpeg','image/png','image/webp','image/gif','image/svg+xml'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif','image/svg+xml'];

drop policy if exists "bilder lesen" on storage.objects;
create policy "bilder lesen" on storage.objects for select to anon, authenticated using (bucket_id = 'site-bilder');
drop policy if exists "bilder hochladen" on storage.objects;
create policy "bilder hochladen" on storage.objects for insert to authenticated
    with check (bucket_id = 'site-bilder' and exists (select 1 from kalender_admins a where a.user_id = auth.uid()));
drop policy if exists "bilder aendern" on storage.objects;
create policy "bilder aendern" on storage.objects for update to authenticated
    using (bucket_id = 'site-bilder' and exists (select 1 from kalender_admins a where a.user_id = auth.uid()));
drop policy if exists "bilder loeschen" on storage.objects;
create policy "bilder loeschen" on storage.objects for delete to authenticated
    using (bucket_id = 'site-bilder' and exists (select 1 from kalender_admins a where a.user_id = auth.uid()));
