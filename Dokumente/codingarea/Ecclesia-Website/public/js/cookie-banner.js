// cookie-banner.js
// Einfacher Cookie-/Datenschutz-Hinweis. Die Wahl wird im Browser gespeichert.
// Andere Skripte können abfragen:  window.cookieConsent()  ->  "all" | "necessary" | null
// Erneut öffnen (z. B. Link "Cookie-Einstellungen" im Footer):  window.openCookieSettings()

(function () {
    const KEY = "ecclesiaCookieConsent";

    function read() {
        try { return localStorage.getItem(KEY); } catch (e) { return null; }
    }
    function save(v) {
        try { localStorage.setItem(KEY, v); } catch (e) {}
    }

    window.cookieConsent = read;

    const css = `
        .cookie-banner { position:fixed; left:50%; bottom:20px; transform:translateX(-50%);
            width:calc(100% - 32px); max-width:760px; z-index:1000; background:#111; color:#fff;
            border-radius:16px; padding:22px 24px; box-shadow:0 18px 50px rgba(0,0,0,.35);
            border:1px solid rgba(226,190,90,.35); font-family:'Open Sans',sans-serif; }
        .cookie-banner h3 { font-size:16px; margin:0 0 8px; color:#e2be5a; }
        .cookie-banner p { font-size:13px; line-height:1.6; color:#ddd; margin:0 0 16px; }
        .cookie-banner a { color:#e2be5a; }
        .cookie-actions { display:flex; gap:10px; flex-wrap:wrap; }
        .cookie-actions button { border:none; cursor:pointer; padding:12px 22px; border-radius:16px;
            font-size:12px; font-weight:bold; text-transform:uppercase; letter-spacing:1.2px;
            font-family:'Open Sans',sans-serif; transition:background .25s, color .25s; }
        .cookie-accept { background:#e2be5a; color:#111; }
        .cookie-accept:hover { background:#fff; }
        .cookie-necessary { background:transparent; color:#fff; border:1px solid #666 !important; }
        .cookie-necessary:hover { background:#fff; color:#111; }
        @media (max-width:600px) {
            .cookie-banner { bottom:12px; padding:18px; }
            .cookie-actions button { flex:1 1 100%; }
        }`;

    function close(el) { el.remove(); }

    function show() {
        if (document.querySelector(".cookie-banner")) return;

        if (!document.getElementById("cookie-style")) {
            const st = document.createElement("style");
            st.id = "cookie-style";
            st.textContent = css;
            document.head.appendChild(st);
        }

        const b = document.createElement("div");
        b.className = "cookie-banner";
        b.setAttribute("role", "dialog");
        b.setAttribute("aria-label", "Cookie-Hinweis");
        b.innerHTML = `
            <h3>Wir respektieren deine Privatsphäre</h3>
            <p>Wir nutzen technisch notwendige Speicherung (z. B. für deine Notizen) und binden
            Inhalte von YouTube und Google Maps ein. Dabei können Daten an diese Anbieter übertragen werden.
            Du entscheidest, was du zulässt.</p>
            <div class="cookie-actions">
                <button type="button" class="cookie-accept">Alle akzeptieren</button>
                <button type="button" class="cookie-necessary">Nur notwendige</button>
            </div>`;
        b.querySelector(".cookie-accept").addEventListener("click", () => { save("all"); close(b); });
        b.querySelector(".cookie-necessary").addEventListener("click", () => { save("necessary"); close(b); });
        document.body.appendChild(b);
    }

    window.openCookieSettings = show;

    // Banner erscheint, solange noch nichts gewählt wurde – oder mit ?cookies=1 in der Adresse (zum Testen/Ändern)
    if (!read() || new URLSearchParams(location.search).get("cookies") === "1") show();
})();
