// include-footer.js
// Lädt partials/footer.html in das Element <div id="site-footer"></div>
// jeder Seite, damit der Footer nur an EINER Stelle gepflegt werden muss.

(function () {
    // Cookie-Banner auf jeder Seite laden
    const cb = document.createElement("script");
    cb.src = "js/cookie-banner.js";
    document.body.appendChild(cb);

    // Sprachumschalter (DE/EN) + englische Version
    if (!window.__i18n) {
        const i = document.createElement("script");
        i.src = "js/i18n.js";
        document.body.appendChild(i);
    }

    // Änderungen aus dem Website-Editor anwenden (und Editor bei ?edit=1 laden)
    if (!window.SiteContent) {
        const sc = document.createElement("script");
        sc.src = "js/site-content.js";
        document.body.appendChild(sc);
    }

    const mount = document.getElementById("site-footer");
    if (!mount) return;

    fetch("partials/footer.html")
        .then(res => {
            if (!res.ok) throw new Error("Footer konnte nicht geladen werden");
            return res.text();
        })
        .then(html => {
            mount.outerHTML = html;
            const yearEl = document.getElementById("footer-year");
            if (yearEl) yearEl.textContent = new Date().getFullYear();
        })
        .catch(err => {
            console.warn("Footer konnte nicht geladen werden:", err);
        });
})();
