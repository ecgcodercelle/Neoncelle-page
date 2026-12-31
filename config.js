// =============================================
// NEON CELLE — Zentrale Konfiguration (Supabase)
// =============================================
// Webseite = statisch (GitHub Pages). Alle Daten, Konten und Bilder liegen in Supabase.
// ➜ HIER EINTRAGEN (Supabase → Project Settings → API):
//    "Project URL"  und  "anon public"-Key. Der anon-Key ist öffentlich gedacht,
//    geschützt wird über die Regeln in supabase/schema.sql. NIEMALS den service_role-Key eintragen!
const SUPABASE_URL = "https://txtljmujxkhwbrxusgsi.supabase.co";      // z.B. https://abcdxyz.supabase.co
const SUPABASE_ANON_KEY = "sb_publishable_z_ZeLQw0B_PBu84VyztJBQ_C3krMgJw";

// Welche Seite ist das? Gleiches Projekt für die Gemeinde-Seite: hier 'gemeinde' eintragen.
const SITE = "neon";
const BUCKET = "medien";

const SB_KONFIGURIERT = !SUPABASE_URL.startsWith('HIER') && !SUPABASE_ANON_KEY.startsWith('HIER');

// Anmeldung nur pro Browser-Tab (sessionStorage) — wer den Tab schließt, ist abgemeldet.
// Ausnahme Handy-App (app/): dort bleibt man angemeldet, bis man auf "Abmelden" tippt.
// Admin-Seiten auf demselben Gerät übernehmen diese Anmeldung.
const ANMELDUNG_SPEICHER = (() => {
    try {
        const schluessel = 'sb-' + new URL(SUPABASE_URL).hostname.split('.')[0] + '-auth-token';
        if (window.IST_ADMIN_APP || localStorage.getItem(schluessel)) return window.localStorage;
    } catch (e) { /* privater Modus */ }
    return window.sessionStorage;
})();
const sb = (SB_KONFIGURIERT && window.supabase)
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: { storage: ANMELDUNG_SPEICHER, persistSession: true, autoRefreshToken: true }
    })
    : null;

// ---------- Hilfsfunktionen ----------
// Text für HTML entschärfen (verhindert eingeschleusten Code aus Datenbankinhalten)
function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c =>
        ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
// Nur http(s)-Links zulassen (kein javascript:)
function sicherUrl(u) {
    u = String(u || '').trim();
    return /^https?:\/\//i.test(u) ? u : '';
}
// Dateiname -> sicherer ASCII-Name für den Storage
function dateinameSauber(name) {
    const punkt = name.lastIndexOf('.');
    const basis = (punkt > 0 ? name.slice(0, punkt) : name)
        .replace(/ä/gi, 'ae').replace(/ö/gi, 'oe').replace(/ü/gi, 'ue')
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss')
        .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'bild';
    const endung = punkt > 0 ? name.slice(punkt + 1).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) : '';
    return basis + '-' + Date.now().toString(36) + (endung ? '.' + endung : '');
}

// ---------- Daten laden (gleiche Form wie früher die JSON-Dateien) ----------
async function datenLaden(name) {
    if (!sb) return [];
    const wahl = { events: 'events', team: 'team', faq: 'faq', galerie: 'galerie' }[name];
    if (!wahl) return [];
    let q = sb.from(wahl).select('*').eq('site', SITE);
    if (name === 'events') q = q.order('datum', { ascending: true });
    else q = q.order('reihenfolge', { ascending: true }).order('id', { ascending: true });
    const { data, error } = await q;
    if (error) throw error;
    return (data || []).map(r => {
        if (name === 'events') return { id: r.id, title: r.titel, date: r.datum, endDate: r.end_datum || '', time: r.uhrzeit || '', type: r.typ || '', desc: r.beschreibung || '', link: r.link || '' };
        if (name === 'team') return { id: r.id, name: r.name, dabeiSeit: r.dabei_seit || '', ueberMich: r.ueber_mich || '', funFact: r.fun_fact || '', instagram: r.instagram || '', email: r.email || '', image: r.bild || '', sichtbar: r.sichtbar !== false };
        if (name === 'faq') return { id: r.id, frage: r.frage, antwort: r.antwort || '' };
        return { id: r.id, bilderpfad: r.bild, beschreibung: r.beschreibung || '', position: { x: r.pos_x, y: r.pos_y }, breite: r.breite, hoehe: r.hoehe };
    });
}

// Bild-Verweis -> anzeigbare URL:
//  - http(s)://… bleibt wie es ist
//  - bilder/…   = Datei im Projekt (alte Bilder)
//  - sonst      = Pfad im Supabase-Storage (neon/<thema>/bilder/<datei>)
function bildUrl(wert) {
    if (!wert) return '';
    wert = String(wert).trim();
    if (/^https?:\/\//i.test(wert)) return wert;
    if (wert.startsWith('bilder/')) return wert;
    if (!sb) return '';
    return sb.storage.from(BUCKET).getPublicUrl(wert).data.publicUrl;
}

// Bild hochladen nach <SITE>/<thema>/bilder/<sauberer-name>; gibt den Storage-Pfad zurück
// Große Fotos vor dem Hochladen verkleinern, damit die Website schnell bleibt
async function bildVerkleinern(datei) {
    if (!/^image\/(jpeg|png|webp)$/.test(datei.type) || datei.size < 600 * 1024) return datei;
    try {
        const bild = await createImageBitmap(datei, { imageOrientation: 'from-image' });
        const faktor = Math.min(1, 1600 / Math.max(bild.width, bild.height));
        const flaeche = document.createElement('canvas');
        flaeche.width = Math.round(bild.width * faktor);
        flaeche.height = Math.round(bild.height * faktor);
        flaeche.getContext('2d').drawImage(bild, 0, 0, flaeche.width, flaeche.height);
        const blob = await new Promise(fertig => flaeche.toBlob(fertig, datei.type, 0.82));
        // Manche Browser können kein WebP erzeugen, dann das Original nehmen
        if (!blob || blob.type !== datei.type || blob.size >= datei.size) return datei;
        return new File([blob], datei.name, { type: datei.type });
    } catch (e) { return datei; }
}
async function bildHochladen(thema, datei) {
    datei = await bildVerkleinern(datei);
    const pfad = `${SITE}/${thema}/bilder/${dateinameSauber(datei.name)}`;
    const { error } = await sb.storage.from(BUCKET).upload(pfad, datei, { contentType: datei.type || undefined, upsert: false });
    if (error) throw error;
    return pfad;
}
// Dateien eines Themas auflisten (nur Dateinamen)
async function bilderListe(thema) {
    const { data, error } = await sb.storage.from(BUCKET).list(`${SITE}/${thema}/bilder`, { limit: 200, sortBy: { column: 'name', order: 'asc' } });
    if (error) throw error;
    return (data || []).filter(f => f.name && f.id !== null && !f.name.startsWith('.')).map(f => f.name);
}

// ---------- Seiten-Texte & Bilder ----------
//  <p data-text="ueber-uns/mission">Standardtext</p>   Text "mission" im Thema "ueber-uns"
//  <p data-text="ueber-uns">…</p>                      kurz für "ueber-uns/text"
//  <div data-bilder="ueber-uns"></div>                 alle Bilder des Themas als <img>
// Fehlt etwas, bleibt der HTML-Standardinhalt stehen.
// Schriften kommen von Bunny Fonts (DSGVO-freundlich, gleiche Auswahl wie Google Fonts).
function schriftLaden(name) {
    const id = 'font-' + name.replace(/\W+/g, '-');
    if (document.getElementById(id)) return;
    const link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href = 'https://fonts.bunny.net/css?family=' + encodeURIComponent(name.toLowerCase().replace(/\s+/g, '-')) + '&display=swap';
    document.head.appendChild(link);
}
function cssWert(v) { return String(v || '').replace(/[;{}<>"'\\]/g, ''); }

async function texteAnwenden() {
    if (!sb) return;
    const textEls = document.querySelectorAll('[data-text]');
    const bildEls = document.querySelectorAll('[data-bilder]');
    if (!textEls.length && !bildEls.length) return;
    try {
        if (textEls.length) {
            const { data, error } = await sb.from('texte').select('thema,schluessel,text,schrift,groesse,farbe').eq('site', SITE);
            if (error) throw error;
            const map = {};
            (data || []).forEach(t => { map[t.thema + '/' + t.schluessel] = t; });
            textEls.forEach(el => {
                const k = el.dataset.text.includes('/') ? el.dataset.text : el.dataset.text + '/text';
                const t = map[k];
                if (!t) return;
                if (t.text) el.textContent = t.text;
                if (t.schrift) { schriftLaden(t.schrift); el.style.fontFamily = `"${cssWert(t.schrift)}", sans-serif`; }
                if (t.groesse) el.style.fontSize = cssWert(t.groesse);
                if (t.farbe) el.style.color = cssWert(t.farbe);
            });
        }
        for (const el of bildEls) {
            const thema = el.dataset.bilder;
            const namen = await bilderListe(thema);
            if (!namen.length) continue;
            el.innerHTML = '';
            namen.forEach(n => {
                const img = document.createElement('img');
                img.src = bildUrl(`${SITE}/${thema}/bilder/${n}`);
                img.alt = thema;
                img.loading = 'lazy';
                el.appendChild(img);
            });
        }
    } catch (e) {
        console.warn('Inhalte konnten nicht geladen werden, HTML-Standard bleibt:', e);
    }
}
document.addEventListener('DOMContentLoaded', texteAnwenden);
