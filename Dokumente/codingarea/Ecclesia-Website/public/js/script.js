
const wechselZeit = 4000;

const buttonLinks = [
    "na-neu-hier.html",
    "mediathek.html",
    "ueber-uns.html"
];

// Texte für die 3 Hero-Slides
const sliderTitles = [
    "Na, neu hier?",
    "Aktuelle Predigt",
    "Unsere Visionen"
];

const sliderDescs = [
    "Schön, dass du da bist. Entdecke deine Möglichkeiten.",
    "Verpasse keine Predigt – hier findest du die aktuellste.",
    "Erfahre mehr über das, wofür wir als Gemeinde stehen."
];

const sliderBtns = [
    "Mehr erfahren",
    "Jetzt anschauen",
    "Vision entdecken"
];

const track = document.getElementById("js-slider-track");
const titleElement = document.getElementById("js-hero-title");
const descriptionElement = document.getElementById("js-hero-description");
const ctaButton = document.getElementById("js-cta-button");
const navItems = document.querySelectorAll(".nav-item");

let currentIndex = 0;
let slideInterval;


/* =========================================================
   AKTUELLE PREDIGT
   ========================================================= */

let latestSermon = null;


/* =========================================================
   AKTUELLE PREDIGT AUS video.json LADEN
   ========================================================= */

const YT_API_KEY = "AIzaSyA7P3EZh_Xap78EhXhIysdwdTLzNwL0ry8";
const YT_UPLOADS_ID = "UU" + "BHIhMa6xOFYWzA8vE7fU4w"; // "Alle Uploads" des Kanals (immer neueste zuerst)
const SERMON_CACHE_KEY = "ecclesiaLatestSermon2";
const SERMON_CACHE_MS = 30 * 60 * 1000; // 30 Minuten


/* Neueste Predigt direkt von YouTube (1 API-Einheit, 30 Min. zwischengespeichert) */

async function loadLatestFromApi() {

    try {
        const c = JSON.parse(localStorage.getItem(SERMON_CACHE_KEY) || "null");
        if (c && Date.now() - c.t < SERMON_CACHE_MS) return c.v;
    } catch (e) {}

    try {
        // Alle Uploads des Kanals (neueste zuerst) – es werden keine Playlisten mehr gebraucht.
        const holen = async id => {
            try {
                const res = await fetch(`https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,contentDetails&maxResults=50&playlistId=${id}&key=${YT_API_KEY}`);
                return res.ok ? ((await res.json()).items || []) : [];
            } catch (e) { return []; }
        };
        const a = await holen(YT_UPLOADS_ID);

        const vids = a
            .map(i => ({
                id: i.contentDetails && i.contentDetails.videoId,
                title: decodeHtml((i.snippet && i.snippet.title) || "Aktuelle Predigt"),
                date: (i.contentDetails && i.contentDetails.videoPublishedAt) || (i.snippet && i.snippet.publishedAt) || ""
            }))
            .filter(v => v.id && v.title !== "Private video" && v.title !== "Deleted video");

        if (!vids.length) return null;
        vids.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));

        try { localStorage.setItem(SERMON_CACHE_KEY, JSON.stringify({ t: Date.now(), v: vids[0] })); } catch (e) {}
        return vids[0];
    } catch (e) {
        return null;
    }

}


/* Läuft gerade ein Livestream? (nutzt live-status.js) */

function ensureLiveScript() {

    return new Promise(resolve => {
        if (window.getLiveStatus) return resolve();
        const el = document.createElement("script");
        el.src = "js/live-status.js";
        el.onload = () => resolve();
        el.onerror = () => resolve();
        document.body.appendChild(el);
    });

}

async function getLiveSermon() {

    try {
        await ensureLiveScript();
        if (!window.getLiveStatus) return null;
        const s = await window.getLiveStatus();
        if (s && s.live && s.id) {
            return { id: s.id, title: decodeHtml(s.title || "Gottesdienst"), date: "", live: true };
        }
    } catch (e) {}
    return null;

}


async function loadLatestSermon() {

    // 0. Läuft gerade ein Livestream? Dann ist DER die aktuelle Predigt
    const live = await getLiveSermon();

    if (live) {
        latestSermon = live;
        updateSermonInformation();
        return;
    }

    // 1. Direkt von YouTube, 2. sonst video.json
    const fromApi = await loadLatestFromApi();

    if (fromApi) {
        latestSermon = fromApi;
        updateSermonInformation();
        return;
    }

    try {

        const response = await fetch("./video.json", {
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error(
                "video.json konnte nicht geladen werden."
            );
        }

        const json = await response.json();

        /*
         * Unterstützt:
         *
         * [
         *   ...
         * ]
         *
         * oder
         *
         * {
         *   "items": [...]
         * }
         *
         * oder
         *
         * {
         *   "videos": [...]
         * }
         */

        let videos = [];

        if (Array.isArray(json)) {

            videos = json;

        } else if (Array.isArray(json.items)) {

            videos = json.items;

        } else if (Array.isArray(json.videos)) {

            videos = json.videos;

        }


        if (!videos.length) {

            console.warn(
                "Keine Videos in video.json gefunden."
            );

            return;
        }


        /*
         * Videos vereinheitlichen
         */

        const normalizedVideos = videos
            .map(item => {

                const videoId =
                    item?.id?.videoId ||
                    item?.videoId ||
                    item?.id;


                const snippet =
                    item?.snippet || {};


                const title =
                    snippet.title ||
                    item?.title ||
                    "Aktuelle Predigt";


                const publishedAt =
                    snippet.publishedAt ||
                    item?.publishedAt ||
                    item?.date ||
                    "";


                return {

                    id: videoId,

                    title: decodeHtml(title),

                    date: publishedAt

                };

            })
            .filter(video => video.id);


        if (!normalizedVideos.length) {

            console.warn(
                "Keine gültigen Videos gefunden."
            );

            return;
        }


        /*
         * Neueste Predigt zuerst
         */

        normalizedVideos.sort((a, b) => {

            const dateA =
                new Date(a.date || 0).getTime();

            const dateB =
                new Date(b.date || 0).getTime();

            return dateB - dateA;

        });


        /*
         * Aktuellste Predigt speichern
         */

        latestSermon =
            normalizedVideos[0];


        console.log(
            "Aktuelle Predigt:",
            latestSermon
        );


        /*
         * Hero-Slide aktualisieren
         */

        updateSermonInformation();


    } catch (error) {

        console.error(
            "Fehler beim Laden der aktuellen Predigt:",
            error
        );

    }

}


/* =========================================================
   PREDIGT-INFORMATIONEN IN DEN SLIDER EINSETZEN
   ========================================================= */

function updateSermonInformation() {

    if (!latestSermon) {
        return;
    }


    /*
     * Der Hintergrund bleibt komplett unangetastet.
     *
     * Das bedeutet:
     *
     * bild2.jpg
     *
     * bleibt dein hochwertiges Hintergrundbild.
     */


    /* -----------------------------------------------------
       TITEL
       ----------------------------------------------------- */

    sliderTitles[1] =
        latestSermon.title;


    /* -----------------------------------------------------
       DATUM
       ----------------------------------------------------- */

    if (latestSermon.date) {

        const date =
            new Date(latestSermon.date);


        if (!isNaN(date.getTime())) {

            sliderDescs[1] =
                `Aktuelle Predigt vom ${date.toLocaleDateString(
                    "de-DE"
                )}.`;

        }

    }


    /* -----------------------------------------------------
       BUTTON
       ----------------------------------------------------- */

    buttonLinks[1] =
        `video.html?id=${encodeURIComponent(
            latestSermon.id
        )}`;


    sliderBtns[1] =
        "Predigt ansehen";


    /* Livestream läuft gerade */

    if (latestSermon.live) {

        sliderTitles[1] = "Jetzt live: " + latestSermon.title;
        sliderDescs[1] = "Der Gottesdienst läuft gerade – schau zu oder komm vorbei!";
        sliderBtns[1] = "Livestream ansehen";

    }


    /* -----------------------------------------------------
       HINTERGRUNDBILD = Vorschaubild der neuesten Predigt
       ----------------------------------------------------- */

    const sermonImg = document.querySelectorAll(".slide img")[1];

    if (sermonImg) {

        const id = encodeURIComponent(latestSermon.id);
        const base = `https://i.ytimg.com/vi/${id}/`;
        // Beste Qualität zuerst; fehlt sie (404 oder 120x90-Platzhalter), nächste probieren
        const kandidaten = (latestSermon.live ? ["maxresdefault_live.jpg"] : [])
            .concat(["maxresdefault.jpg", "sddefault.jpg", "hqdefault.jpg", "mqdefault.jpg"])
            .map(n => base + n);

        const probiere = i => {
            if (i >= kandidaten.length) return;
            const test = new Image();
            test.onload = () => {
                if (test.naturalWidth > 200 || i === kandidaten.length - 1) sermonImg.src = kandidaten[i];
                else probiere(i + 1);
            };
            test.onerror = () => probiere(i + 1);
            test.src = kandidaten[i];
        };
        probiere(0);

    }


    /*
     * Falls gerade der Predigt-Slide angezeigt wird,
     * sofort aktualisieren.
     */

    if (currentIndex === 1) {

        updateUI();

    }

}


/* =========================================================
   HTML-SONDERZEICHEN DECODIEREN
   ========================================================= */

function decodeHtml(text) {

    const textarea =
        document.createElement("textarea");

    textarea.innerHTML =
        text;

    return textarea.value;

}


/* =========================================================
   SLIDER UI
   ========================================================= */

function updateUI() {

    if (!track) {
        return;
    }


    /* -----------------------------------------------------
       SLIDER VERSCHIEBEN
       ----------------------------------------------------- */

    track.style.transform =
        `translateX(-${currentIndex * 100}%)`;


    /* -----------------------------------------------------
       TEXT AUSBLENDEN
       ----------------------------------------------------- */

    if (titleElement) {
        titleElement.style.opacity = "0";
    }

    if (descriptionElement) {
        descriptionElement.style.opacity = "0";
    }

    if (ctaButton) {
        ctaButton.style.opacity = "0";
    }


    /* -----------------------------------------------------
       TEXT NACH KURZER ANIMATION WECHSELN
       ----------------------------------------------------- */

    setTimeout(() => {

        if (titleElement) {

            titleElement.textContent =
                sliderTitles[currentIndex];

        }


        if (descriptionElement) {

            descriptionElement.textContent =
                sliderDescs[currentIndex];

        }


        if (ctaButton) {

            ctaButton.textContent =
                sliderBtns[currentIndex];


            ctaButton.setAttribute(
                "href",
                buttonLinks[currentIndex]
            );

        }


        if (titleElement) {
            titleElement.style.opacity = "1";
        }

        if (descriptionElement) {
            descriptionElement.style.opacity = "1";
        }

        if (ctaButton) {
            ctaButton.style.opacity = "1";
        }

    }, 200);


    /* -----------------------------------------------------
       NAVIGATION / LADEBALKEN
       ----------------------------------------------------- */

    navItems.forEach((item, index) => {

        item.classList.remove(
            "active",
            "filled"
        );


        /*
         * Animation neu starten
         */

        void item.offsetWidth;


        if (index < currentIndex) {

            item.classList.add(
                "filled"
            );

        } else if (index === currentIndex) {

            item.classList.add(
                "active"
            );

        }

    });

}


/* =========================================================
   AUTO SLIDER
   ========================================================= */

function startAutoSlide() {

    clearInterval(slideInterval);


    slideInterval = setInterval(() => {

        currentIndex++;


        if (currentIndex >= 3) {

            currentIndex = 0;

        }


        updateUI();

    }, wechselZeit);

}


/* =========================================================
   MANUELLE NAVIGATION
   ========================================================= */

function navigateAndSlide(
    index,
    targetSectionId
) {

    clearInterval(
        slideInterval
    );


    currentIndex =
        index;


    updateUI();


    startAutoSlide();


    /*
     * Externer / anderer Seiten-Link
     */

    if (
        targetSectionId &&
        !targetSectionId.startsWith("#")
    ) {

        window.location.href =
            targetSectionId;

        return;

    }


    /*
     * Bereich auf der aktuellen Seite
     */

    const targetSection =
        document.querySelector(
            targetSectionId
        );


    if (targetSection) {

        targetSection.scrollIntoView({
            behavior: "smooth"
        });

    }

}


/* =========================================================
   DYNAMISCHE INHALTE
   ========================================================= */

function renderDynamicContent() {

    const data =
        loadContent();


    /* =====================================================
       WOCHENEVENT
       ===================================================== */

    const wochenTitleEl =
        document.getElementById(
            "sec-about-title"
        );


    const wochenEventEl =
        document.getElementById(
            "sec-about-text"
        );


    const currentEvent =
        getCurrentWeekEvent(data);


    if (wochenTitleEl) {

        wochenTitleEl.textContent =
            currentEvent.title ||
            "Thema der Woche";

    }


    if (wochenEventEl) {

        wochenEventEl.textContent =
            currentEvent.description ||
            "";

    }


    /*
     * Aktuelle Woche
     */

    const slot =
        getCurrentWeekSlot();


    const weekCard =
        document.getElementById(
            "neu-hier"
        );


    if (weekCard) {

        weekCard.style.setProperty(
            "--week-color",
            getWeekColor(
                data,
                slot
            )
        );

    }


    /*
     * Wochen-Tag
     */

    const weekTag =
        document.getElementById(
            "week-tag"
        );


    if (weekTag) {

        weekTag.textContent =
            `Woche ${slot + 1}`;

    }


    /* =====================================================
       FREITAGS EVENTS
       ===================================================== */

    const feList =
        document.getElementById(
            "fe-list"
        );


    if (feList) {

        feList.innerHTML = "";


        data.freitagsEvents.forEach(
            ev => {

                const li =
                    document.createElement(
                        "li"
                    );


                li.innerHTML = `
                    <img
                        src="images/${ev.icon || "icon-comein.png"}"
                        alt=""
                    >

                    <span class="li-name">
                        ${ev.name}
                    </span>

                    <span class="li-time">
                        ${ev.time}
                    </span>
                `;


                feList.appendChild(
                    li
                );

            }
        );

    }


    /* =====================================================
       GOTTESDIENSTE
       ===================================================== */

    const gdList =
        document.getElementById(
            "gd-list"
        );


    if (gdList) {

        gdList.innerHTML = "";


        data.gottesdienste.forEach(
            gd => {

                const li =
                    document.createElement(
                        "li"
                    );


                li.innerHTML = `
                    <span class="li-name">
                        ${gd.name}
                    </span>

                    <span class="li-time">
                        ${gd.time}
                    </span>
                `;


                gdList.appendChild(
                    li
                );

            }
        );

    }

}


/* =========================================================
   START
   ========================================================= */

renderDynamicContent();

updateUI();

startAutoSlide();

/*
 * Aktuelle Predigt laden.
 *
 * Das Hintergrundbild wird NICHT verändert.
 * Nur Titel, Datum und Link werden aktualisiert.
 */

loadLatestSermon();
