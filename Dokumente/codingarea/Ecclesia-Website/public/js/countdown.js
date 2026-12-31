// countdown.js – Banner auf der Startseite: 24 Stunden vor dem Gottesdienst
// läuft ein Countdown, danach steht "Gottesdienst läuft gerade" da.
// Zeiten stehen in config.js. Vorschau zum Testen: index.html?vorschau
(function () {
    const box = document.getElementById("gd-countdown");
    if (!box) return;

    const cfg = Object.assign(
        { weekday: 0, hour: 10, minute: 0, dauerMinuten: 120, timeZone: "Europe/Berlin", liveUrl: "" },
        (window.ECC_CONFIG || {}).gottesdienst
    );
    const preview = new URLSearchParams(location.search).has("vorschau");
    const DAY = 864e5;
    const previewStart = Date.now();

    // aktuelle Uhrzeit in der Gemeinde-Zeitzone als "UTC-Zeitstempel" (nur für Differenzen)
    function wallClockNow() {
        const p = {};
        new Intl.DateTimeFormat("en-US", {
            timeZone: cfg.timeZone, hourCycle: "h23",
            year: "numeric", month: "numeric", day: "numeric",
            hour: "numeric", minute: "numeric", second: "numeric"
        }).formatToParts(new Date()).forEach(x => { p[x.type] = Number(x.value); });
        return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    }

    // { phase: "none" | "countdown" | "live", ms }
    function state() {
        const now = wallClockNow();
        const midnight = Math.floor(now / DAY) * DAY;
        const daysAhead = (cfg.weekday - new Date(midnight).getUTCDay() + 7) % 7;
        let start = midnight + daysAhead * DAY + (cfg.hour * 60 + cfg.minute) * 60000;
        const duration = cfg.dauerMinuten * 60000;
        if (start + duration <= now) start += 7 * DAY;

        if (preview) return { phase: "countdown", ms: 5 * 3600000 + 12 * 60000 + 9000 - (Date.now() - previewStart) };
        const diff = start - now;
        if (diff <= 0) return { phase: "live", ms: 0 };
        if (diff <= DAY) return { phase: "countdown", ms: diff };
        return { phase: "none", ms: diff };
    }

    const two = n => String(n).padStart(2, "0");
    const timeLabel = `${two(cfg.hour)}:${two(cfg.minute)} Uhr`;
    const dayLabel = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"][cfg.weekday];

    box.innerHTML = `
        <div class="gdc-inner">
            <div class="gdc-text">
                <div class="gdc-eyebrow" id="gdc-eyebrow"></div>
                <div class="gdc-title" id="gdc-title"></div>
                <div class="gdc-sub">${dayLabel}, ${timeLabel} · Königsberger Str. 47, Celle</div>
            </div>
            <div class="gdc-clock" id="gdc-clock" role="timer" aria-live="off">
                <div><span id="gdc-h">00</span><small>Std</small></div>
                <div><span id="gdc-m">00</span><small>Min</small></div>
                <div><span id="gdc-s">00</span><small>Sek</small></div>
            </div>
            <a class="gdc-link" href="gottesdienst.html">Anfahrt &amp; Infos</a>
        </div>`;

    const $ = id => document.getElementById(id);
    let lastPhase = "";

    function tick() {
        const s = state();
        if (s.phase === "none") { box.classList.remove("visible"); lastPhase = "none"; return; }
        box.classList.add("visible");
        box.classList.toggle("is-live", s.phase === "live");

        if (s.phase !== lastPhase) {
            $("gdc-eyebrow").textContent = s.phase === "live" ? "Gerade jetzt" : "Bald geht’s los";
            $("gdc-title").textContent = s.phase === "live" ? "Wir sind live – schau zu oder komm vorbei!" : "Gottesdienst startet in";
            $("gdc-clock").style.display = s.phase === "live" ? "none" : "";
            const link = box.querySelector(".gdc-link");
            if (s.phase === "live" && cfg.liveUrl) {
                link.href = cfg.liveUrl; link.textContent = "Livestream ansehen"; link.target = "_blank"; link.rel = "noopener";
            } else {
                link.href = "gottesdienst.html"; link.textContent = "Anfahrt & Infos"; link.removeAttribute("target");
            }
            lastPhase = s.phase;
        }
        if (s.phase === "countdown") {
            const total = Math.max(0, Math.floor(s.ms / 1000));
            $("gdc-h").textContent = two(Math.floor(total / 3600));
            $("gdc-m").textContent = two(Math.floor(total / 60) % 60);
            $("gdc-s").textContent = two(total % 60);
        }
    }

    tick();
    setInterval(tick, 1000);
})();
