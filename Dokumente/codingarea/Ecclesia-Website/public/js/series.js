// series.js – erkennt Predigtreihen anhand der Videotitel.
//
// Reihenfolge:
//  1. Hat ein Video schon ein Feld "series" (kommt aus den YouTube-Playlists,
//     siehe scripts/fetch-videos.mjs), gilt das.
//  2. Sonst werden die Titel in Abschnitte zerlegt ("Reihe | Titel", "Titel - Reihe",
//     "Reihe: Titel", "Reihe Teil 3" ...). Ein Abschnitt, der in mindestens 2 Videos
//     vorkommt, ist eine Reihe. Einzelpredigten bekommen keine Reihe.
(function () {
    const SEPARATOR = /\s+[|–—•·-]\s+|\s*:\s+|\s*\/\/\s*/;
    const PART_MARK = /\b(?:teil|part|folge|predigt|woche|tag)\s*#?\s*\d+(?:\s*(?:\/|von)\s*\d+)?\b|#\s*\d+\b|\(\s*\d+\s*(?:\/|von)\s*\d+\s*\)|\b\d+\s*\/\s*\d+\b/gi;
    const GENERIC = /^(predigt|gottesdienst|sonntagsgottesdienst|livestream|live|video|ecclesia(?: church)?(?: celle)?|ecg(?: celle)?|celle)$/i;
    const DATE_LIKE = /^\d{1,2}\.\s?\d{1,2}\.(\s?\d{2,4})?$|^\d+$/;

    const normalize = s => s.toLowerCase().replace(/[^a-z0-9äöüß]+/g, " ").trim();

    function candidates(title) {
        const out = [];
        const parts = title.split(SEPARATOR).map(p => p.trim()).filter(Boolean);
        parts.forEach((part, index) => {
            const hadMark = new RegExp(PART_MARK.source, "i").test(part);
            const clean = part.replace(PART_MARK, "").replace(/[()\[\]]/g, "").replace(/\s{2,}/g, " ").replace(/[\s,:;–-]+$/, "").trim();
            if (clean.length < 3 || GENERIC.test(clean) || DATE_LIKE.test(clean)) return;
            if (hadMark) {
                // "Adventsserie (1/4) Hoffnung" -> Text vor der Teilnummer ist der Reihenname
                const m = new RegExp(PART_MARK.source, "i").exec(part);
                const prefix = part.slice(0, m.index).replace(/[()\[\]]/g, "").replace(/[\s,:;–-]+$/, "").trim();
                if (prefix.length >= 3 && !GENERIC.test(prefix)) {
                    out.push({ key: normalize(prefix), name: prefix, weight: 3 });
                }
            }
            if (parts.length === 1 && !hadMark) return; // ganzer Titel ohne Teilnummer: keine Reihe
            out.push({ key: normalize(clean), name: clean, weight: (hadMark ? 2 : 0) + (index === 0 ? 0.1 : 0) });
        });
        return out;
    }

    function assign(videos) {
        const perVideo = videos.map(v => (v.series ? [] : candidates(String(v.title || ""))));
        const counts = new Map();
        perVideo.forEach(list => new Set(list.map(c => c.key)).forEach(k => counts.set(k, (counts.get(k) || 0) + 1)));

        // Abschnitte, die in fast allen Videos stehen (Kanalname, Sprecher), sind keine Reihe
        const tooCommon = videos.length >= 8 ? videos.length * 0.7 : Infinity;
        const displayName = new Map();

        videos.forEach((v, i) => {
            if (v.series) return;
            const best = perVideo[i]
                .filter(c => counts.get(c.key) >= 2 && counts.get(c.key) <= tooCommon)
                .sort((a, b) => counts.get(b.key) - counts.get(a.key) || b.weight - a.weight)[0];
            if (best) {
                if (!displayName.has(best.key)) displayName.set(best.key, best.name);
                v.series = displayName.get(best.key);
            }
        });
        return videos;
    }

    // Liste aller Reihen, neueste zuerst: [{ name, count, latest }]
    function list(videos) {
        const map = new Map();
        videos.forEach(v => {
            if (!v.series) return;
            const entry = map.get(v.series) || { name: v.series, count: 0, latest: 0 };
            entry.count++;
            entry.latest = Math.max(entry.latest, new Date(v.publishedAt || 0).getTime() || 0);
            map.set(v.series, entry);
        });
        return [...map.values()].sort((a, b) => b.latest - a.latest);
    }

    (typeof window !== "undefined" ? window : globalThis).EccSeries = { assign, list };
})();
