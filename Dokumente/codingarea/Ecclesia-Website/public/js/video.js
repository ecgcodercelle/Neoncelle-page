
document.addEventListener("DOMContentLoaded", () => {

    // =========================================================
    // EINSTELLUNGEN
    // =========================================================

    const VIDEO_JSON = "./video.json";

    const NOTES_PREFIX =
        "ecclesia_video_notes_";

    const YOUTUBE_API_KEY = "AIzaSyA7P3EZh_Xap78EhXhIysdwdTLzNwL0ry8";


    // =========================================================
    // ELEMENTE
    // =========================================================

    const videoTitle =
        document.getElementById("video-title");

    const videoDate =
        document.getElementById("video-date");

    const youtubePlayer =
        document.getElementById("youtube-player");

    const youtubeLink =
        document.getElementById("youtube-link");

    const notesEditor =
        document.getElementById("notes-editor");

    const notesStatus =
        document.getElementById("notes-status");

    const downloadNotes =
        document.getElementById("download-notes");

    const backButton =
        document.getElementById("video-back-button");



    // =========================================================
    // VIDEO-ID AUS URL HOLEN
    // =========================================================

    const urlParams =
        new URLSearchParams(
            window.location.search
        );


    const videoId =
        urlParams.get("id");


    // =========================================================
    // VIDEO-ID PRÜFEN
    // =========================================================

    if (!videoId) {

        showError(
            "Kein Video ausgewählt."
        );

        return;

    }



    // =========================================================
    // HTML ENTITIES DEKODIEREN
    // =========================================================

    function decodeHtmlEntities(text) {

        if (!text) {
            return "";
        }

        const textarea =
            document.createElement("textarea");

        textarea.innerHTML = text;

        return textarea.value;

    }



    // =========================================================
    // DATUM FORMATIEREN
    // =========================================================

    function formatDate(dateString) {

        if (!dateString) {
            return "";
        }


        const date =
            new Date(dateString);


        if (Number.isNaN(date.getTime())) {
            return "";
        }


        return date.toLocaleDateString(
            "de-DE",
            {
                day: "2-digit",
                month: "2-digit",
                year: "numeric"
            }
        );

    }



    // =========================================================
    // VIDEO-ID ERMITTELN
    // =========================================================

    function getVideoId(item) {

        if (!item) {
            return null;
        }


        // YouTube API Format

        if (
            item.id &&
            typeof item.id === "object" &&
            item.id.videoId
        ) {

            return item.id.videoId;

        }


        // Einfaches Format

        if (
            typeof item.id === "string"
        ) {

            return item.id;

        }


        if (item.videoId) {
            return item.videoId;
        }


        // YouTube URL

        if (item.url) {

            try {

                const url =
                    new URL(item.url);


                if (
                    url.hostname.includes(
                        "youtube.com"
                    )
                ) {

                    return url.searchParams.get(
                        "v"
                    );

                }


                if (
                    url.hostname ===
                    "youtu.be"
                ) {

                    return url.pathname
                        .replace("/", "");

                }

            } catch (error) {

                // Ungültige URL

            }

        }


        return null;

    }



    // =========================================================
    // VIDEO LADEN
    // =========================================================

    async function loadVideo() {

        try {

            const response =
                await fetch(
                    VIDEO_JSON,
                    {
                        cache: "no-store"
                    }
                );


            if (!response.ok) {

                throw new Error(
                    `HTTP ${response.status}`
                );

            }


            const data =
                await response.json();


            // -------------------------------------------------
            // JSON FORMAT ERKENNEN
            // -------------------------------------------------

            let items;


            if (Array.isArray(data)) {

                items = data;

            }

            else if (
                data &&
                Array.isArray(data.items)
            ) {

                items = data.items;

            }

            else if (
                data &&
                Array.isArray(data.videos)
            ) {

                items = data.videos;

            }

            else {

                throw new Error(
                    "Keine Videos gefunden."
                );

            }


            // -------------------------------------------------
            // GESUCHTES VIDEO
            // -------------------------------------------------

            let foundVideo = null;


            for (const item of items) {

                const id =
                    getVideoId(item);


                if (id === videoId) {

                    foundVideo = item;

                    break;

                }

            }


            if (!foundVideo) {

                // Nicht in video.json -> direkt bei YouTube nachschauen
                await loadFromYouTube();

                return;

            }


            // -------------------------------------------------
            // TITEL
            // -------------------------------------------------

            let title = "";


            if (foundVideo.snippet) {

                title =
                    foundVideo.snippet.title ||
                    "";

            } else {

                title =
                    foundVideo.title ||
                    "";

            }


            title =
                decodeHtmlEntities(title);


            videoTitle.textContent =
                title;


            // -------------------------------------------------
            // DATUM
            // -------------------------------------------------

            let publishedAt = "";


            if (foundVideo.snippet) {

                publishedAt =
                    foundVideo.snippet.publishedAt ||
                    "";

            } else {

                publishedAt =
                    foundVideo.publishedAt ||
                    foundVideo.date ||
                    "";

            }


            videoDate.textContent =
                formatDate(publishedAt);


            // -------------------------------------------------
            // BROWSER TITEL
            // -------------------------------------------------

            document.title =
                `${title} — Ecclesia Church Celle`;


            // -------------------------------------------------
            // YOUTUBE PLAYER
            // -------------------------------------------------

            youtubePlayer.src =
                `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}`;


            // -------------------------------------------------
            // YOUTUBE LINK
            // -------------------------------------------------

            youtubeLink.href =
                `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;


            // -------------------------------------------------
            // NOTIZEN LADEN
            // -------------------------------------------------

            loadNotes();


        } catch (error) {

            console.error(
                "Fehler beim Laden des Videos:",
                error
            );


            // video.json nicht erreichbar -> direkt bei YouTube nachschauen
            await loadFromYouTube();

        }

    }


    // =========================================================
    // VIDEO-DATEN VON YOUTUBE (für jede Predigt, auch Livestream)
    // =========================================================

    function applyVideo(title, publishedAt) {

        videoTitle.textContent = title;

        videoDate.textContent = formatDate(publishedAt);

        document.title = `${title} — Ecclesia Church Celle`;

        youtubePlayer.src =
            `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}`;

        youtubeLink.href =
            `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;

        loadNotes();

    }


    async function loadFromYouTube() {

        let title = "Predigt";
        let publishedAt = "";

        try {

            const res = await fetch(
                `https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${encodeURIComponent(videoId)}&key=${YOUTUBE_API_KEY}`
            );

            if (res.ok) {

                const data = await res.json();
                const item = (data.items || [])[0];

                if (item && item.snippet) {

                    title = decodeHtmlEntities(item.snippet.title);
                    publishedAt = item.snippet.publishedAt || "";

                }

            }

        } catch (error) {

            console.warn("YouTube-Daten nicht abrufbar:", error);

        }

        // Video und Notizen funktionieren auch ohne Titel
        applyVideo(title, publishedAt);

    }



    // =========================================================
    // FEHLERANZEIGE
    // =========================================================

    function showError(message) {

        videoTitle.textContent =
            message;


        videoDate.textContent =
            "";


        if (youtubePlayer) {

            youtubePlayer.style.display =
                "none";

        }

    }



    // =========================================================
    // NOTIZEN-SCHLÜSSEL
    // =========================================================

    function getNotesKey() {

        return (
            NOTES_PREFIX +
            videoId
        );

    }



    // =========================================================
    // NOTIZEN LADEN
    // =========================================================

    function loadNotes() {

        try {

            const savedNotes =
                localStorage.getItem(
                    getNotesKey()
                );


            if (savedNotes !== null) {

                notesEditor.innerHTML =
                    savedNotes;

            }


            updatePlaceholder();

        } catch (error) {

            console.error(
                "Notizen konnten nicht geladen werden:",
                error
            );

        }

    }



    // =========================================================
    // NOTIZEN SPEICHERN
    // =========================================================

    let saveTimeout = null;


    function saveNotes() {

        clearTimeout(
            saveTimeout
        );


        saveTimeout =
            setTimeout(() => {

                try {

                    localStorage.setItem(
                        getNotesKey(),
                        notesEditor.innerHTML
                    );


                    showSavedStatus();

                } catch (error) {

                    console.error(
                        "Notizen konnten nicht gespeichert werden:",
                        error
                    );


                    notesStatus.textContent =
                        "Speichern nicht möglich";

                }

            }, 300);

    }



    // =========================================================
    // SPEICHERSTATUS
    // =========================================================

    function showSavedStatus() {

        notesStatus.textContent =
            "✓ Automatisch gespeichert";

    }



    // =========================================================
    // PLACEHOLDER
    // =========================================================

    function updatePlaceholder() {

        const isEmpty =
            notesEditor.innerText.trim()
                .length === 0;


        notesEditor.classList.toggle(
            "empty",
            isEmpty
        );

    }



    // =========================================================
    // NOTIZEN ÄNDERN
    // =========================================================

    notesEditor.addEventListener(
        "input",
        () => {

            updatePlaceholder();

            saveNotes();

        }
    );



    // =========================================================
    // TOOLBAR
    // =========================================================

    const toolbarButtons =
        document.querySelectorAll(
            "[data-command]"
        );


    toolbarButtons.forEach(button => {

        button.addEventListener(
            "click",
            () => {

                const command =
                    button.dataset.command;


                const value =
                    button.dataset.value ||
                    null;


                notesEditor.focus();


                try {

                    if (
                        command ===
                        "formatBlock"
                    ) {

                        document.execCommand(
                            command,
                            false,
                            value
                        );

                    } else {

                        document.execCommand(
                            command,
                            false,
                            null
                        );

                    }

                } catch (error) {

                    console.error(
                        "Editor-Befehl fehlgeschlagen:",
                        error
                    );

                }


                saveNotes();

                updatePlaceholder();

            }
        );

    });



    // =========================================================
    // SCHRIFTGRÖSSE
    // =========================================================

    function changeFontSize(direction) {

        notesEditor.focus();


        const selection =
            window.getSelection();


        if (
            !selection ||
            selection.rangeCount === 0
        ) {

            return;

        }


        try {

            document.execCommand(
                "fontSize",
                false,
                direction > 0 ? "5" : "2"
            );

        } catch (error) {

            console.error(
                "Schriftgröße konnte nicht geändert werden:",
                error
            );

        }


        saveNotes();

    }



    document
        .getElementById("font-larger")
        .addEventListener(
            "click",
            () => changeFontSize(1)
        );


    document
        .getElementById("font-smaller")
        .addEventListener(
            "click",
            () => changeFontSize(-1)
        );



    // =========================================================
    // NOTIZEN HERUNTERLADEN
    // =========================================================

    downloadNotes.addEventListener(
        "click",
        () => {

            const plainText =
                notesEditor.innerText.trim();


            if (!plainText) {

                alert(
                    "Es sind noch keine Notizen vorhanden."
                );

                return;

            }


            const filename =
                createFilename();


            const blob =
                new Blob(
                    [plainText],
                    {
                        type:
                            "text/plain;charset=utf-8"
                    }
                );


            const url =
                URL.createObjectURL(blob);


            const link =
                document.createElement("a");


            link.href = url;

            link.download =
                filename;


            document.body.appendChild(link);

            link.click();

            link.remove();


            URL.revokeObjectURL(url);

        }
    );



    // =========================================================
    // DATEINAME ERSTELLEN
    // =========================================================

    function createFilename() {

        let title =
            videoTitle.textContent
                .trim();


        title =
            title
                .replace(
                    /[<>:"/\\|?*]/g,
                    ""
                )
                .replace(
                    /\s+/g,
                    "_"
                );


        if (!title) {
            title = "Predigt_Notizen";
        }


        return `${title}.txt`;

    }



    // =========================================================
    // ZURÜCK BUTTON
    // =========================================================

    backButton.addEventListener(
        "click",
        () => {

            // Browser-Verlauf verwenden,
            // damit der Benutzer genau zur
            // vorherigen Seite zurückkommt.

            if (
                window.history.length > 1
            ) {

                window.history.back();

            } else {

                window.location.href =
                    "mediathek.html";

            }

        }
    );



    // =========================================================
    // STRG/CMD + S
    // =========================================================

    document.addEventListener(
        "keydown",
        event => {

            const modifier =
                event.ctrlKey ||
                event.metaKey;


            if (
                modifier &&
                event.key.toLowerCase() ===
                "s"
            ) {

                event.preventDefault();

                saveNotes();

                downloadNotes.click();

            }

        }
    );



    // =========================================================
    // START
    // =========================================================

    loadVideo();

});


// =============================================================
// VOLLBILD: Video + Notizen nebeneinander (am Handy untereinander)
// Esc oder Button "Schließen" beendet den Vollbild-Modus.
// =============================================================
(function () {
    function init() {
        const player = document.getElementById("youtube-player");
        const editor = document.getElementById("notes-editor");
        if (!player || !editor) return;

        const css = document.createElement("style");
        css.textContent = `
            .fs-overlay { position:fixed; inset:0; z-index:100000; background:#111; display:grid;
                grid-template-columns:minmax(0,1.7fr) minmax(320px,1fr); grid-template-rows:auto minmax(0,1fr); }
            .fs-bar { grid-column:1 / -1; display:flex; justify-content:space-between; align-items:center;
                padding:10px 18px; background:#111; border-bottom:2px solid #e2be5a; color:#e2be5a;
                font:bold 12px 'Open Sans',Arial,sans-serif; letter-spacing:2px; text-transform:uppercase; }
            .fs-close { background:#e2be5a; color:#111; border:none; border-radius:14px; padding:9px 18px;
                font:bold 12px 'Open Sans',Arial,sans-serif; letter-spacing:1.5px; text-transform:uppercase; cursor:pointer; }
            .fs-left { background:#000; display:flex; align-items:center; justify-content:center; padding:0; min-height:0; overflow:hidden; }
            .fs-left > * { width:100% !important; max-width:none !important; margin:0 !important; }
            .fs-right { background:#fff; color:#111; overflow-y:auto; padding:18px; min-height:0; box-sizing:border-box; }
            .fs-right > * { max-width:none !important; margin-left:0 !important; margin-right:0 !important; }
            .fs-right #notes-editor { min-height:55vh; }
            .fs-left .video-panel-header, .fs-left .youtube-open { display:none; }
            .fs-left > .video-player-panel { border-radius:0; box-shadow:none; background:transparent; }
            .fs-right { background:#f4f4f4; }
            .fs-right > .video-notes-panel { min-height:100%; display:flex; flex-direction:column; }
            .fs-right > .video-notes-panel .notes-editor { flex:1; }
            body.fs-active { overflow:hidden; }
            @media (max-width:900px) {
                .fs-overlay { grid-template-columns:minmax(0,1fr); grid-template-rows:auto auto minmax(0,1fr); }
                .fs-right { padding:12px; }
                .fs-right #notes-editor { min-height:40vh; }
            }`;
        document.head.appendChild(css);

        // oberster Vorfahre von el, der 'other' NICHT enthält
        function topWithout(el, other) {
            let n = el;
            while (n.parentElement && !n.parentElement.contains(other)) n = n.parentElement;
            return n;
        }

        function getNodes() {
            const leftNode = topWithout(player, editor);
            const rightIds = ["notes-editor", "notes-status", "download-notes", "font-larger", "font-smaller"];
            const rightEls = rightIds.map(id => document.getElementById(id)).filter(Boolean)
                .concat([...document.querySelectorAll("[data-command]")]);
            const rightNodes = [];
            rightEls.forEach(el => {
                const t = topWithout(el, player);
                if (!rightNodes.some(r => r === t || r.contains(t))) {
                    for (let i = rightNodes.length - 1; i >= 0; i--) if (t.contains(rightNodes[i])) rightNodes.splice(i, 1);
                    rightNodes.push(t);
                }
            });
            rightNodes.sort((a, b) => (a.compareDocumentPosition(b) & 4) ? -1 : 1);
            return { leftNode, rightNodes };
        }

        let overlay = null, moved = [];

        function open() {
            if (overlay) return;
            const { leftNode, rightNodes } = getNodes();

            overlay = document.createElement("div");
            overlay.className = "fs-overlay";
            overlay.innerHTML = `<div class="fs-bar"><span>Predigt &amp; Notizen</span><button class="fs-close" type="button">Schließen ✕</button></div><div class="fs-left"></div><div class="fs-right"></div>`;
            const left = overlay.querySelector(".fs-left"), right = overlay.querySelector(".fs-right");

            [[leftNode, left], ...rightNodes.map(n => [n, right])].forEach(([node, target]) => {
                const ph = document.createComment("fs");
                node.parentNode.insertBefore(ph, node);
                moved.push({ node, ph });
                target.appendChild(node);
            });

            // iframe ohne eigenen Seitenverhältnis-Rahmen: 16:9 erzwingen
            const f = left.querySelector("iframe");
            if (f && getComputedStyle(f).position !== "absolute") { f.style.width = "100%"; f.style.height = "auto"; f.style.aspectRatio = "16/9"; }

            document.body.appendChild(overlay);
            document.body.classList.add("fs-active");
            overlay.querySelector(".fs-close").addEventListener("click", close);
            document.addEventListener("keydown", onKey);
            if (overlay.requestFullscreen) overlay.requestFullscreen().catch(() => {});
        }

        function close() {
            if (!overlay) return;
            document.removeEventListener("keydown", onKey);
            moved.reverse().forEach(({ node, ph }) => { ph.parentNode.insertBefore(node, ph); ph.remove(); });
            moved = [];
            const f = player.querySelector("iframe") || (player.tagName === "IFRAME" ? player : null);
            if (f) { f.style.aspectRatio = ""; }
            overlay.remove(); overlay = null;
            document.body.classList.remove("fs-active");
            if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        }
        function onKey(e) { if (e.key === "Escape") close(); }
        document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && overlay) close(); });


        const btn = document.createElement("button");
        btn.type = "button"; btn.className = "video-back-button fs-open-btn"; btn.textContent = "⛶ Vollbild mit Notizen";
        btn.addEventListener("click", open);
        const top = document.querySelector(".video-page-top");
        if (top) top.insertBefore(btn, top.firstChild);
        else { const host = topWithout(player, editor); host.parentNode.insertBefore(btn, host); }
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
