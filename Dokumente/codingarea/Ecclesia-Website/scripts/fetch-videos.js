// Erzeugt public/video.json aus dem YouTube-Kanal der Gemeinde.
//
//  - MIT Umgebungsvariable YOUTUBE_API_KEY: alle Videos + Predigtreihen
//    (Reihe = Name der YouTube-Playlist, in der das Video liegt).
//  - OHNE Key: die neuesten ca. 15 Videos über den öffentlichen RSS-Feed.
//
// Der Key steht NIE im Code oder auf der Website, sondern nur als
// GitHub-Secret (Settings -> Secrets and variables -> Actions -> YOUTUBE_API_KEY).
//
// Lokal:  YOUTUBE_API_KEY=dein_key npm run videos
// Schlägt etwas fehl, bleibt die vorhandene video.json unverändert.

import { writeFileSync } from "node:fs";
import "../public/js/series.js"; // Titel-Erkennung der Predigtreihen (dieselbe wie im Browser)

const KEY = process.env.YOUTUBE_API_KEY;
const CHANNEL_ID = "UCBHIhMa6xOFYWzA8vE7fU4w";
const ALL_VIDEOS_PLAYLIST = "PL13Nl-37xrF7u1PhAP4wdWHqSNDB_gtUd";
const OUT = new URL("../public/video.json", import.meta.url);

const BROKEN_TITLES = /^(private video|deleted video)$/i;

async function api(endpoint, params) {
    const url = new URL(`https://www.googleapis.com/youtube/v3/${endpoint}`);
    Object.entries({ ...params, key: KEY }).forEach(([k, v]) => url.searchParams.set(k, v));
    const res = await fetch(url);
    if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(`YouTube API ${res.status}: ${body.error?.message || "unbekannter Fehler"}`);
    }
    return res.json();
}

async function playlistItems(playlistId) {
    const items = [];
    let pageToken = "";
    do {
        const data = await api("playlistItems", {
            part: "snippet",
            maxResults: 50,
            playlistId,
            ...(pageToken && { pageToken })
        });
        for (const item of data.items || []) {
            const sn = item.snippet;
            if (!sn?.resourceId?.videoId || BROKEN_TITLES.test(sn.title)) continue;
            items.push({
                id: sn.resourceId.videoId,
                title: sn.title,
                publishedAt: sn.publishedAt
            });
        }
        pageToken = data.nextPageToken || "";
    } while (pageToken);
    return items;
}

// Videos -> Name der Predigtreihe (= Playlist). Sehr breite Playlists
// (enthalten fast alle Videos) werden ignoriert, die kleinste passende gewinnt.
async function seriesMap(totalVideos) {
    const map = new Map();
    try {
        const playlists = [];
        let pageToken = "";
        do {
            const data = await api("playlists", {
                part: "snippet",
                channelId: CHANNEL_ID,
                maxResults: 50,
                ...(pageToken && { pageToken })
            });
            playlists.push(...(data.items || []));
            pageToken = data.nextPageToken || "";
        } while (pageToken);

        const loaded = [];
        for (const pl of playlists) {
            if (pl.id === ALL_VIDEOS_PLAYLIST) continue;
            const items = await playlistItems(pl.id);
            if (items.length < 2) continue;
            if (totalVideos > 10 && items.length > totalVideos * 0.6) continue;
            loaded.push({ name: pl.snippet.title, ids: items.map(i => i.id) });
        }
        loaded.sort((a, b) => b.ids.length - a.ids.length); // kleinste zuletzt -> gewinnt
        for (const pl of loaded) pl.ids.forEach(id => map.set(id, pl.name));
    } catch (err) {
        console.warn("Predigtreihen (Playlists) konnten nicht geladen werden:", err.message);
    }
    return map;
}

async function viaApi() {
    const videos = await playlistItems(ALL_VIDEOS_PLAYLIST);
    const series = await seriesMap(videos.length);
    return videos.map(v => (series.has(v.id) ? { ...v, series: series.get(v.id) } : v));
}

async function viaRss() {
    const url = `https://www.youtube.com/feeds/videos.xml?playlist_id=${ALL_VIDEOS_PLAYLIST}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`RSS-Feed ${res.status}`);
    const xml = await res.text();
    const decode = s => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"').replace(/&#39;/g, "'");
    return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(m => ({
        id: m[1].match(/<yt:videoId>(.*?)<\/yt:videoId>/)?.[1],
        title: decode(m[1].match(/<title>(.*?)<\/title>/)?.[1] || ""),
        publishedAt: m[1].match(/<published>(.*?)<\/published>/)?.[1] || ""
    })).filter(v => v.id);
}

try {
    const videos = KEY ? await viaApi() : await viaRss();
    if (!videos.length) throw new Error("keine Videos gefunden");
    videos.sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));
    globalThis.EccSeries.assign(videos); // Reihe automatisch in die JSON schreiben
    writeFileSync(OUT, JSON.stringify(videos, null, 2) + "\n");
    console.log(`video.json: ${videos.length} Videos (${KEY ? "API" : "RSS, ohne Key"}).`);
} catch (err) {
    console.warn("video.json wurde NICHT aktualisiert:", err.message);
}
