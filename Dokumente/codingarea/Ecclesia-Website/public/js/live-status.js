// live-status.js
// Zeigt ein schwarzes "Wir sind live"-Banner unter dem Header (roter pulsierender Punkt,
// goldener Button), sobald der YouTube-Kanal gerade live ist. Sonst ist nichts zu sehen.
//
// Test: an eine beliebige Seite ?live=1 hängen (z. B. index.html?live=1).

(function () {
    if (window.getLiveStatus) return; // schon geladen

    const API_KEY = "AIzaSyA7P3EZh_Xap78EhXhIysdwdTLzNwL0ry8"; // derselbe Key wie in mediathek.js
    const CHANNEL_ID = "UCBHIhMa6xOFYWzA8vE7fU4w";
    const CACHE_KEY = "ecclesiaLiveStatus";
    const CACHE_MS = 3 * 60 * 1000; // 3 Minuten

    // ============ WANN WIRD NACH EINEM LIVESTREAM GEFRAGT? ============
    // Nur in diesen Zeitfenstern fragt die Seite bei YouTube nach (spart Kontingent).
    // Zeiten = Uhrzeit in Deutschland. Ein Stream außerhalb dieser Zeiten wird NICHT erkannt.

    // Jede Woche. Tag: 0 = Sonntag, 1 = Montag ... 6 = Samstag
    const WEEKLY = [
        { day: 0, from: "09:30", to: "13:00" }      // Sonntags-Gottesdienst
    ];

    // Zusätzliche Termine (Weihnachten, Silvester, Sonderveranstaltungen ...)
    // Datum: "JJJJ-MM-TT"
    const EXTRA = [
        // { date: "2027-12-24", from: "14:00", to: "19:00" }   // Beispiel – besser im Admin unter "Streams" eintragen
    ];

    // Tage, an denen KEIN Stream stattfindet (Gottesdienst fällt aus): Datum "JJJJ-MM-TT"
    const CANCELLED = [
        // "2027-01-03"
    ];

    // Notfall / spontaner Stream: auf true setzen -> es wird immer nachgefragt.
    const ALWAYS_CHECK = false;
    // ==================================================================

    function berlinNow() {
        const p = new Intl.DateTimeFormat("en-CA", {
            timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit",
            hour: "2-digit", minute: "2-digit", weekday: "short", hour12: false
        }).formatToParts(new Date());
        const g = t => (p.find(x => x.type === t) || {}).value;
        const days = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
        return {
            date: `${g("year")}-${g("month")}-${g("day")}`,
            day: days[g("weekday")],
            mins: (parseInt(g("hour"), 10) % 24) * 60 + parseInt(g("minute"), 10)
        };
    }

    function toMins(hhmm) {
        const [h, m] = hhmm.split(":").map(Number);
        return h * 60 + m;
    }

    // Stream-Tage aus Supabase (Tabelle stream_tage, gepflegt in admin-streams.html)
    const SB_URL = "https://akddwqnuhnpkykfbbxgl.supabase.co";
    const SB_KEY = "sb_publishable_G92WbHSoWK8mkx4_ed-nTw_3fSlaN2z";
    const TAGE_KEY = "ecclesiaStreamTage";
    const TAGE_MS = 10 * 60 * 1000; // 10 Minuten

    async function ladeTage() {
        try {
            const c = JSON.parse(sessionStorage.getItem(TAGE_KEY) || "null");
            if (c && Date.now() - c.t < TAGE_MS) return c.v;
        } catch (e) {}
        try {
            const heute = berlinNow().date;
            const res = await fetch(`${SB_URL}/rest/v1/stream_tage?select=datum,art,von_zeit,bis_zeit,titel,banner_text&datum=eq.${heute}`, {
                headers: { apikey: SB_KEY, Authorization: "Bearer " + SB_KEY }
            });
            if (!res.ok) return null;
            const v = await res.json();
            try { sessionStorage.setItem(TAGE_KEY, JSON.stringify({ t: Date.now(), v })); } catch (e) {}
            return v;
        } catch (e) {
            return null; // Supabase nicht erreichbar -> feste Zeiten oben verwenden
        }
    }

    async function inWindow() {
        if (ALWAYS_CHECK) return true;
        const n = berlinNow();
        const hit = w => n.mins >= toMins(w.from) && n.mins <= toMins(w.to);

        // 1. Einträge aus dem Admin (Ausfall / zusätzlicher Stream)
        const tage = (await ladeTage()) || [];
        if (tage.some(t => t.art === "ausfall")) return false;
        if (tage.some(t => t.art === "stream" &&
            hit({ from: (t.von_zeit || "00:00").slice(0, 5), to: (t.bis_zeit || "23:59").slice(0, 5) }))) return true;

        // 2. Feste Zeiten oben im Skript
        if (CANCELLED.includes(n.date)) return false;
        return WEEKLY.some(w => w.day === n.day && hit(w)) ||
               EXTRA.some(w => w.date === n.date && hit(w));
    }

    const BANNER_TEXT = {
        eyebrow: "Gerade jetzt",
        title: "Wir sind live – schau zu oder komm vorbei!",
        sub: "Heute · Königsberger Str. 47, Celle", // Uhrzeit wird automatisch ergänzt
        button: "Livestream ansehen"
    };

    const css = `
        .live-banner { position:fixed; top:var(--header-h,60px); left:0; width:100%; z-index:90;
            background:#111111; color:#fff; padding:14px 6%; border-bottom:2px solid #e2be5a;
            box-shadow:0 6px 18px rgba(0,0,0,.25); }
        .live-banner-inner { max-width:1100px; margin:0 auto; display:flex; align-items:center;
            justify-content:space-between; gap:20px; flex-wrap:wrap; }
        .live-eyebrow { display:flex; align-items:center; gap:10px; color:#e2be5a;
            font-family:'Arial',sans-serif; font-size:11px; letter-spacing:2px; text-transform:uppercase;
            font-weight:bold; margin-bottom:4px; }
        .live-dot { width:12px; height:12px; border-radius:50%; background:#e11d1d; flex-shrink:0;
            animation:live-pulse 1.6s infinite; }
        .live-banner h2 { font-size:20px; color:#fff; margin:0 0 2px; }
        .live-banner p { font-size:13px; color:#bbb; margin:0; }
        .live-button { display:inline-block; background:#e2be5a; color:#111; text-decoration:none;
            padding:12px 24px; font-size:12px; text-transform:uppercase; letter-spacing:1.5px;
            font-weight:bold; border-radius:16px; transition:background .3s, color .3s; }
        .live-button:hover { background:#fff; color:#111; }
        .live-buttons { display:flex; gap:10px; flex-wrap:wrap; }
        .live-button-alt { background:transparent; color:#e2be5a; border:2px solid #e2be5a; }
        .live-button-alt:hover { background:#e2be5a; color:#111; }
        @keyframes live-pulse {
            0% { box-shadow:0 0 0 0 rgba(225,29,29,.7); }
            70% { box-shadow:0 0 0 10px rgba(225,29,29,0); }
            100% { box-shadow:0 0 0 0 rgba(225,29,29,0); }
        }
        @media (max-width:600px) {
            .live-banner { padding:12px 6%; }
            .live-banner h2 { font-size:16px; }
            .live-banner-inner { flex-direction:column; align-items:flex-start; gap:10px; }
        }`;

    async function fetchLive() {
        if (new URLSearchParams(location.search).get("live") === "1") {
            return { live: true, url: `https://www.youtube.com/channel/${CHANNEL_ID}/live` };
        }
        if (!(await inWindow())) return { live: false };

        try {
            const c = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
            if (c && Date.now() - c.t < CACHE_MS) return c.v;
        } catch (e) {}

        const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&channelId=${CHANNEL_ID}&eventType=live&type=video&maxResults=1&key=${API_KEY}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error("YouTube API " + res.status);
        const item = ((await res.json()).items || [])[0];
        const v = item
            ? { live: true, id: item.id.videoId, title: (item.snippet && item.snippet.title) || "", url: `video.html?id=${item.id.videoId}` }
            : { live: false };
        try { localStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), v })); } catch (e) {}
        return v;
    }

    // Auch für andere Skripte (z. B. Slider auf der Startseite)
    window.getLiveStatus = fetchLive;

    async function heutigerStream() {
        const n = berlinNow();
        const tage = (await ladeTage()) || [];
        let eintr = tage.filter(t => t.art === "stream")
            .map(t => ({ z: (t.von_zeit || "09:30").slice(0, 5), titel: t.titel, text: t.banner_text }));
        if (!eintr.length) eintr = WEEKLY.filter(w => w.day === n.day).map(w => ({ z: w.from }))
            .concat(EXTRA.filter(w => w.date === n.date).map(w => ({ z: w.from })));
        eintr.sort((a, b) => a.z.localeCompare(b.z));
        // laufender Stream: letzter, der schon begonnen hat
        const vorbei = eintr.filter(e => toMins(e.z) <= n.mins);
        return vorbei.length ? vorbei[vorbei.length - 1] : (eintr[0] || null);
    }

    // Live-Übersetzung / Dolmetscher: Link wird im Admin (Reiter "Übersetzung") eingetragen
    async function ladeDolmetscher() {
        try {
            const res = await fetch(`${SB_URL}/rest/v1/einstellungen?select=key,value&key=in.(dolmetscher_aktiv,dolmetscher_url,dolmetscher_text)`, {
                headers: { apikey: SB_KEY, Authorization: "Bearer " + SB_KEY }
            });
            if (!res.ok) return null;
            const m = {}; (await res.json()).forEach(r => m[r.key] = r.value);
            if (m.dolmetscher_aktiv !== "1" || !/^https:\/\//i.test(m.dolmetscher_url || "")) return null;
            return { url: m.dolmetscher_url, text: m.dolmetscher_text || "Live-Übersetzung" };
        } catch (e) { return null; }
    }

    function showBanner(url) {
        const style = document.createElement("style");
        style.textContent = css;
        document.head.appendChild(style);

        const b = document.createElement("section");
        b.className = "live-banner";
        b.innerHTML = `
            <div class="live-banner-inner">
                <div>
                    <div class="live-eyebrow"><span class="live-dot"></span>${BANNER_TEXT.eyebrow}</div>
                    <h2>${BANNER_TEXT.title}</h2>
                    <p class="live-sub">${BANNER_TEXT.sub}</p>
                </div>
                <a class="live-button" href="${url}" >${BANNER_TEXT.button}</a>
            </div>`;
        document.body.appendChild(b);

        ladeDolmetscher().then(d => {
            if (!d) return;
            const first = b.querySelector(".live-button");
            const wrap = document.createElement("div");
            wrap.className = "live-buttons";
            first.parentNode.insertBefore(wrap, first);
            wrap.appendChild(first);
            const a = document.createElement("a");
            a.className = "live-button live-button-alt";
            a.href = d.url; a.target = "_blank"; a.rel = "noopener";
            a.textContent = d.text;
            wrap.appendChild(a);
            window.dispatchEvent(new Event("resize"));
        });

        // Text an den heutigen Stream anpassen (Wochentag + Startzeit)
        heutigerStream().then(e => {
            if (!e) return;
            if (e.titel) b.querySelector("h2").textContent = e.titel + " – wir sind live!";
            const tag = new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", weekday: "long" }).format(new Date());
            b.querySelector(".live-sub").textContent = e.text || `${tag}, ${e.z} Uhr · Königsberger Str. 47, Celle`;
        }).catch(() => {});

        // Seiteninhalt nach unten schieben, damit das Banner nichts verdeckt
        const push = () => { const h = document.querySelector(".main-header"); if (h) b.style.top = h.offsetHeight + "px"; document.body.style.paddingTop = b.offsetHeight + "px"; };
        push();
        window.addEventListener("resize", push);
        setTimeout(push, 600); setTimeout(push, 1800);
    }

    // ================= COUNTDOWN BIS ZUM NÄCHSTEN STREAM =================
    const COUNTDOWN_HOURS = 48; // so früh vor dem Stream erscheint der Countdown
    const KOMMT_KEY = "ecclesiaStreamKommend";

    async function ladeKommende() {
        try {
            const c = JSON.parse(sessionStorage.getItem(KOMMT_KEY) || "null");
            if (c && Date.now() - c.t < TAGE_MS) return c.v;
        } catch (e) {}
        try {
            const heute = berlinNow().date;
            const bis = new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10);
            const res = await fetch(`${SB_URL}/rest/v1/stream_tage?select=datum,art,von_zeit,bis_zeit,titel,banner_text&datum=gte.${heute}&datum=lte.${bis}&order=datum.asc`, {
                headers: { apikey: SB_KEY, Authorization: "Bearer " + SB_KEY }
            });
            if (!res.ok) return null;
            const v = await res.json();
            try { sessionStorage.setItem(KOMMT_KEY, JSON.stringify({ t: Date.now(), v })); } catch (e) {}
            return v;
        } catch (e) { return null; }
    }

    // Berliner Datum + Uhrzeit -> echtes Date-Objekt
    function berlinToDate(datum, hhmm) {
        const [y, mo, d] = datum.split("-").map(Number);
        const [h, mi] = hhmm.split(":").map(Number);
        const wall = Date.UTC(y, mo - 1, d, h, mi);
        const offsetAt = ts => {
            const p = new Intl.DateTimeFormat("en-CA", {
                timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit",
                hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false
            }).formatToParts(new Date(ts));
            const g = t => parseInt(p.find(x => x.type === t).value, 10);
            return Date.UTC(g("year"), g("month") - 1, g("day"), g("hour") % 24, g("minute"), g("second")) - ts;
        };
        let ts = wall - offsetAt(wall);
        ts = wall - offsetAt(ts);
        return new Date(ts);
    }

    async function naechsterStart() {
        const tage = (await ladeKommende()) || [];
        const now = Date.now();
        const base = berlinNow().date.split("-").map(Number);
        let best = null;
        for (let i = 0; i <= 15; i++) {
            const dt = new Date(Date.UTC(base[0], base[1] - 1, base[2] + i));
            const datum = dt.toISOString().slice(0, 10);
            const wd = dt.getUTCDay();
            const eintraege = tage.filter(t => t.datum === datum);
            if (eintraege.some(t => t.art === "ausfall") || CANCELLED.includes(datum)) continue;
            let zeiten = eintraege.filter(t => t.art === "stream")
                .map(t => ({ z: (t.von_zeit || "09:30").slice(0, 5), titel: t.titel, text: t.banner_text }));
            if (!zeiten.length) {
                zeiten = WEEKLY.filter(w => w.day === wd).map(w => ({ z: w.from }))
                    .concat(EXTRA.filter(w => w.date === datum).map(w => ({ z: w.from })));
            }
            for (const e of zeiten) {
                const d = berlinToDate(datum, e.z);
                if (d.getTime() > now && (!best || d < best.date)) best = { date: d, datum, titel: e.titel, text: e.text };
            }
            if (best) break; // frühester Tag reicht
        }
        return best;
    }

    function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

    function datumText(best) {
        const heute = berlinNow().date;
        const m = new Date(Date.UTC(+heute.slice(0, 4), +heute.slice(5, 7) - 1, +heute.slice(8, 10) + 1)).toISOString().slice(0, 10);
        const zeit = best.date.toLocaleTimeString("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit" });
        let tag;
        if (best.datum === heute) tag = "Heute";
        else if (best.datum === m) tag = "Morgen";
        else tag = best.date.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin", weekday: "long", day: "numeric", month: "long" });
        return `${tag}, ${zeit} Uhr`;
    }

    function showCountdown(best) {
        if (document.querySelector(".live-banner")) return;
        const style = document.createElement("style");
        style.textContent = css + `
            .cd-clock { width:12px; height:12px; border-radius:50%; border:2px solid #e2be5a; flex-shrink:0; position:relative; }
            .cd-clock::after { content:""; position:absolute; left:3px; top:1px; width:2px; height:4px; background:#e2be5a; }
            .cd-time { font-size:28px; font-weight:bold; color:#e2be5a; font-variant-numeric:tabular-nums; letter-spacing:1px; }
            @media (max-width:600px) { .cd-time { font-size:22px; } }`;
        document.head.appendChild(style);

        const b = document.createElement("section");
        b.className = "live-banner cd-banner";
        b.innerHTML = `
            <div class="live-banner-inner">
                <div>
                    <div class="live-eyebrow"><span class="cd-clock"></span>Nächster Livestream</div>
                    <h2>${esc(best.titel || datumText(best))}</h2>
                    <p>${esc(best.text || ((best.titel ? datumText(best) + " · " : "") + "Königsberger Str. 47, Celle · oder bequem von zu Hause"))}</p>
                </div>
                <div class="cd-time" aria-live="off">--:--:--</div>
            </div>`;
        document.body.appendChild(b);

        const push = () => { const h = document.querySelector(".main-header"); if (h) b.style.top = h.offsetHeight + "px"; document.body.style.paddingTop = b.offsetHeight + "px"; };
        push();
        window.addEventListener("resize", push);
        setTimeout(push, 600); setTimeout(push, 1800);

        const out = b.querySelector(".cd-time");
        const tick = () => {
            let ms = best.date.getTime() - Date.now();
            if (ms <= 0) {
                clearInterval(iv);
                b.remove();
                window.removeEventListener("resize", push);
                document.body.style.paddingTop = "";
                // Stream beginnt jetzt: alle 60 s nachsehen, ob wir live sind (max. 15 Min.)
                let n = 0;
                const poll = setInterval(async () => {
                    n++;
                    try { localStorage.removeItem(CACHE_KEY); } catch (e) {}
                    await window.initLiveStatus(true);
                    if (document.querySelector(".live-banner") || n >= 15) clearInterval(poll);
                }, 60000);
                setTimeout(() => window.initLiveStatus(true), 5000);
                return;
            }
            const t = Math.floor(ms / 1000);
            const dd = Math.floor(t / 86400), hh = Math.floor(t % 86400 / 3600),
                  mm = Math.floor(t % 3600 / 60), ss = t % 60;
            const p2 = x => String(x).padStart(2, "0");
            out.textContent = (dd ? dd + " Tg " : "") + `${p2(hh)}:${p2(mm)}:${p2(ss)}`;
        };
        const iv = setInterval(tick, 1000);
        tick();
    }

    window.initLiveStatus = async function (nurLive) {
        if (document.querySelector(".live-banner")) return;
        try {
            const s = await fetchLive();
            if (s.live) { showBanner(s.url); return; }
        } catch (e) {
            console.warn("Live-Status nicht abrufbar:", e);
        }
        if (nurLive === true) return;
        try {
            const best = await naechsterStart();
            if (best && best.date.getTime() - Date.now() <= COUNTDOWN_HOURS * 3600000) showCountdown(best);
        } catch (e) { console.warn("Countdown nicht möglich:", e); }
    };
})();
