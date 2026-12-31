-- =============================================
-- NEON CELLE — Tabelle für den Website-Editor
-- Supabase (Projekt der Neon-Website) -> SQL Editor -> alles einfügen -> Run. Mehrfaches Ausführen ist okay.
-- Ändert nichts an den bestehenden Tabellen.
-- =============================================
create table if not exists public.seiten_aenderungen (
    site text not null,
    seite text not null,          -- z. B. index.html, oder * für das Menü auf allen Seiten
    selector text not null,       -- welches Element
    art text not null check (art in ('text', 'bild', 'link', 'hide')),
    wert text check (length(wert) <= 20000),
    orig text,                    -- Originalwert, schützt nach einem Umbau der Seite
    geaendert timestamptz not null default now(),
    primary key (site, seite, selector, art)
);
alter table public.seiten_aenderungen enable row level security;

grant select on public.seiten_aenderungen to anon, authenticated;
grant insert, update, delete on public.seiten_aenderungen to authenticated;

-- Alle dürfen lesen (die Änderungen stehen ja auf der Website)
drop policy if exists "seiten lesen" on public.seiten_aenderungen;
create policy "seiten lesen" on public.seiten_aenderungen for select to anon, authenticated using (true);

-- Ändern dürfen nur Admins mit dem Recht "texte"
drop policy if exists "seiten schreiben" on public.seiten_aenderungen;
create policy "seiten schreiben" on public.seiten_aenderungen for all to authenticated
    using (exists (select 1 from public.admin_rechte r
                   where r.user_id = auth.uid() and r.site = seiten_aenderungen.site and to_jsonb(r.rechte) ? 'texte'))
    with check (exists (select 1 from public.admin_rechte r
                   where r.user_id = auth.uid() and r.site = seiten_aenderungen.site and to_jsonb(r.rechte) ? 'texte'));
