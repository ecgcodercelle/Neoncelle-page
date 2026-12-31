// mediathek.js
// Lädt ALLE Videos des YouTube-Kanals "Ecclesia Christengemeinde Celle" (Alle Uploads, keine Playlist nötig),
// mit Suche und "Mehr laden".
// Predigtreihen sind optional: Sie werden im Admin (Reiter "Predigtreihen") mit Name + Stichwörtern angelegt.
// Ein Video gehört zur Reihe, wenn sein Titel ein Stichwort enthält. Ohne angelegte Reihen erscheint kein Filter.

const YOUTUBE_API_KEY = "AIzaSyA7P3EZh_Xap78EhXhIysdwdTLzNwL0ry8";
const CHANNEL_ID = "UCBHIhMa6xOFYWzA8vE7fU4w";
const UPLOADS_ID = "UU" + "BHIhMa6xOFYWzA8vE7fU4w";
const YT_CHANNEL_URL = `https://www.youtube.com/channel/${CHANNEL_ID}/videos`;
const RSS_URL = `https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL_ID}`;
const PROXY_URL = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(RSS_URL)}`;

const SB_URL = "https://akddwqnuhnpkykfbbxgl.supabase.co";
const SB_KEY = "sb_publishable_G92WbHSoWK8mkx4_ed-nTw_3fSlaN2z";

const PAGE_SIZE = 24;
const CACHE_KEY = "ecclesiaMediathek2";
const CACHE_MS = 10 * 60 * 1000;

const statusEl = document.getElementById("media-status");
const gridEl = document.getElementById("video-grid");
const searchEl = document.getElementById("video-search");
const moreBtn = document.getElementById("load-more-videos");
const seriesWrap = document.getElementById("series-filters");
const seriesBtns = document.getElementById("series-buttons");

let alle = [];          // alle Videos
let suche = "";
let aktiveReihe = "";
let sichtbar = PAGE_SIZE;

const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ß/g, "ss");

function decodeHtml(s) { const t = document.createElement("textarea"); t.innerHTML = s; return t.value; }

function formatDate(d) {
    try { return new Date(d).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" }); }
    catch (e) { return ""; }
}

/* ---------------- Anzeige ---------------- */

function gefiltert() {
    const woerter = norm(suche).split(/\s+/).filter(Boolean);
    return alle.filter(v => {
        if (aktiveReihe && v.series !== aktiveReihe) return false;
        if (!woerter.length) return true;
        const heu = norm(v.title + " " + (v.series || ""));
        return woerter.every(w => heu.includes(w));
    });
}

function zeichne() {
    const liste = gefiltert();
    const teil = liste.slice(0, sichtbar);

    gridEl.innerHTML = teil.length ? teil.map(v => `
        <a class="video-card" href="video.html?id=${encodeURIComponent(v.id)}">
            <div class="video-thumb">
                <img src="${esc(v.thumbnail)}" alt="${esc(v.title)}" loading="lazy">
                <div class="play-icon"></div>
            </div>
            <div class="video-body">
                <div class="video-title">${esc(v.title)}</div>
                <div class="video-date">${esc(formatDate(v.pubDate))}</div>
                ${v.series ? `<div class="video-series">${esc(v.series)}</div>` : ""}
            </div>
        </a>`).join("")
        : `<div class="no-search-results"><strong>Keine Videos gefunden</strong><br>Versuche einen anderen Suchbegriff${aktiveReihe ? " oder wähle „Alle“" : ""}.</div>`;

    const rest = liste.length - teil.length;
    moreBtn.hidden = rest <= 0;
    moreBtn.textContent = rest > 0 ? `Mehr Videos laden (${rest} weitere)` : "";
}

/* ---------------- Predigtreihen (aus dem Admin) ---------------- */

async function reihenLaden() {
    try {
        const res = await fetch(`${SB_URL}/rest/v1/predigtreihen?select=name,stichworte&aktiv=eq.true&order=sortierung.asc,id.asc`, {
            headers: { apikey: SB_KEY, Authorization: "Bearer " + SB_KEY }
        });
        if (!res.ok) return [];
        return (await res.json()).map(r => ({
            name: r.name,
            woerter: String(r.stichworte || "").split(/[,;\n]+/).map(x => norm(x.trim())).filter(Boolean)
        })).filter(r => r.name && r.woerter.length);
    } catch (e) { return []; }
}

function reihenAnwenden(reihen) {
    alle.forEach(v => {
        const t = norm(v.title);
        const r = reihen.find(r => r.woerter.some(w => t.includes(w)));
        v.series = r ? r.name : "";
    });
    const benutzt = reihen.filter(r => alle.some(v => v.series === r.name));
    if (!benutzt.length) { seriesWrap.hidden = true; return; }
    seriesWrap.hidden = false;
    seriesBtns.innerHTML = `<button type="button" class="series-filter-button active" data-s="">Alle</button>` +
        benutzt.map(r => `<button type="button" class="series-filter-button" data-s="${esc(r.name)}">${esc(r.name)} (${alle.filter(v => v.series === r.name).length})</button>`).join("");
}

seriesBtns.addEventListener("click", e => {
    const b = e.target.closest(".series-filter-button"); if (!b) return;
    aktiveReihe = b.dataset.s;
    seriesBtns.querySelectorAll(".series-filter-button").forEach(x => x.classList.toggle("active", x === b));
    sichtbar = PAGE_SIZE; zeichne();
});

let timer;
searchEl.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(() => { suche = searchEl.value; sichtbar = PAGE_SIZE; zeichne(); }, 150);
});
moreBtn.addEventListener("click", () => { sichtbar += PAGE_SIZE; zeichne(); });

/* ---------------- Laden ---------------- */

async function viaApi() {
    const out = [];
    let token = "";
    do {
        const url = `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,contentDetails&maxResults=50&playlistId=${UPLOADS_ID}&key=${YOUTUBE_API_KEY}${token ? "&pageToken=" + token : ""}`;
        const res = await fetch(url);
        if (!res.ok) {
            const b = await res.json().catch(() => ({}));
            throw new Error(`YouTube API Fehler (${res.status}): ${(b.error && b.error.message) || "unbekannt"}`);
        }
        const data = await res.json();
        (data.items || []).forEach(i => {
            const sn = i.snippet || {};
            const id = (i.contentDetails && i.contentDetails.videoId) || (sn.resourceId && sn.resourceId.videoId);
            const title = decodeHtml(sn.title || "");
            if (!id || title === "Private video" || title === "Deleted video") return;
            const th = sn.thumbnails || {};
            out.push({
                id, title,
                pubDate: (i.contentDetails && i.contentDetails.videoPublishedAt) || sn.publishedAt || "",
                thumbnail: (th.medium && th.medium.url) || (th.high && th.high.url) || `https://i.ytimg.com/vi/${id}/mqdefault.jpg`
            });
        });
        token = data.nextPageToken || "";
    } while (token);
    return out;
}

async function viaRss() {
    const res = await fetch(PROXY_URL);
    if (!res.ok) throw new Error("Netzwerkfehler beim Laden der Videos");
    const data = await res.json();
    if (!data.items || !data.items.length) throw new Error("Keine Videos gefunden");
    return data.items.map(i => {
        const id = ((i.guid || "").split(":").pop()) || new URL(i.link).searchParams.get("v");
        return { id, title: decodeHtml(i.title), pubDate: i.pubDate, thumbnail: i.thumbnail || `https://i.ytimg.com/vi/${id}/mqdefault.jpg` };
    });
}

async function laden() {
    try {
        let videos = null;
        try {
            const c = JSON.parse(sessionStorage.getItem(CACHE_KEY) || "null");
            if (c && Date.now() - c.t < CACHE_MS) videos = c.v;
        } catch (e) {}
        if (!videos) {
            videos = YOUTUBE_API_KEY ? await viaApi() : await viaRss();
            try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), v: videos })); } catch (e) {}
        }
        videos.sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate));
        alle = videos;
        statusEl.style.display = "none";
        zeichne();
        reihenAnwenden(await reihenLaden());
        zeichne();
    } catch (err) {
        console.warn("Konnte YouTube-Videos nicht laden:", err);
        statusEl.innerHTML = `Die Videos konnten gerade nicht automatisch geladen werden.<br>
            Schau direkt auf <a href="${YT_CHANNEL_URL}" target="_blank" rel="noopener">unserem YouTube-Kanal</a> vorbei.`;
    }
}

laden();
