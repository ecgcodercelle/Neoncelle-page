// site-content.js
// Wird auf JEDER Seite geladen (über include-footer.js).
//  1) wendet die im Website-Editor gespeicherten Änderungen an (Texte, Bilder, Links, Ausblenden)
//  2) lädt bei ?edit=1 den Editor (site-editor.js)
(function () {
    if (window.SiteContent) return;

    const SB_URL = "https://akddwqnuhnpkykfbbxgl.supabase.co";
    const SB_KEY = "sb_publishable_G92WbHSoWK8mkx4_ed-nTw_3fSlaN2z";
    const EDIT = new URLSearchParams(location.search).get("edit") === "1";
    const PAGE = (location.pathname.split("/").pop() || "index.html");

    // Bereiche, die von Skripten befüllt werden -> nicht editierbar
    const SKIP = [
        "#site-editor-bar", ".cookie-banner", ".live-banner", ".fs-overlay",
        "#notes-editor", ".notes-toolbar", "#video-title", "#video-date", "#youtube-player",
        "#js-hero-title", "#js-hero-description", "#js-cta-button", ".slide:nth-child(2) img",
        "#fe-list", "#gd-list", "#sec-about-title", "#sec-about-text", "#week-tag",
        "#video-grid", "#media-status", "#team-grid", ".video-search", ".series-filter-buttons"
    ].join(",");

    const INLINE_OK = ["B", "STRONG", "I", "EM", "U", "BR"];
    const norm = s => String(s == null ? "" : s).replace(/\s+/g, " ").trim();

    function isSkipped(el) { return !!(el.closest && el.closest(SKIP)); }

    // Ist das Element ein reines Textelement (nur Text + einfache Formatierung)?
    function isTextEl(el) {
        if (!el || el.nodeType !== 1) return false;
        if (["SCRIPT", "STYLE", "IMG", "INPUT", "TEXTAREA", "SELECT", "IFRAME", "SVG", "VIDEO", "BODY", "HTML", "MAIN"].includes(el.tagName)) return false;
        if (isSkipped(el)) return false;
        if (![...el.children].every(c => INLINE_OK.includes(c.tagName))) return false;
        return norm(el.textContent).length > 0;
    }

    function sanitize(html) {
        const t = document.createElement("template");
        t.innerHTML = String(html || "");
        (function walk(n) {
            [...n.childNodes].forEach(c => {
                if (c.nodeType === 3) return;
                if (c.nodeType !== 1) { c.remove(); return; }
                walk(c);
                const tag = c.tagName;
                const map = { B: "strong", STRONG: "strong", I: "em", EM: "em", U: "u", BR: "br" };
                if (map[tag]) {
                    const neu = document.createElement(map[tag]);
                    while (c.firstChild) neu.appendChild(c.firstChild);
                    c.replaceWith(neu);
                } else if (tag === "DIV" || tag === "P") {
                    const br = document.createElement("br");
                    while (c.firstChild) c.parentNode.insertBefore(c.firstChild, c);
                    c.parentNode.insertBefore(br, c); c.remove();
                } else {
                    while (c.firstChild) c.parentNode.insertBefore(c.firstChild, c);
                    c.remove();
                }
            });
        })(t.content);
        return t.innerHTML.replace(/(<br>)+$/, "");
    }

    function safeUrl(u) {
        u = String(u || "").trim();
        return /^(https?:\/\/|mailto:|tel:|#|\/|\.\/|[a-z0-9_\-./]+(\?[^\s]*)?(#[^\s]*)?$)/i.test(u) && !/^\s*javascript:/i.test(u) ? u : "";
    }

    function scopeOf(el) { return el.closest(".main-header,.site-footer") ? "*" : PAGE; }

    // Stabile Pfadbeschreibung eines Elements
    function selectorFor(el) {
        const parts = [];
        let n = el;
        while (n && n.nodeType === 1 && n !== document.body) {
            if (n.id && !/^\d/.test(n.id)) { parts.unshift("#" + CSS.escape(n.id)); return parts.join(" > "); }
            if (n.classList.contains("main-header")) { parts.unshift(".main-header"); return parts.join(" > "); }
            if (n.classList.contains("site-footer")) { parts.unshift(".site-footer"); return parts.join(" > "); }
            let i = 1, s = n;
            while ((s = s.previousElementSibling)) if (s.tagName === n.tagName) i++;
            parts.unshift(n.tagName.toLowerCase() + ":nth-of-type(" + i + ")");
            n = n.parentElement;
        }
        parts.unshift("body");
        return parts.join(" > ");
    }

    let rows = [];
    const byKey = new Map(); // "seite|selector" -> row

    function ensureStyle() {
        if (document.getElementById("sc-style")) return;
        const st = document.createElement("style");
        st.id = "sc-style";
        st.textContent = ".sc-hidden-preview{opacity:.3 !important;outline:2px dashed #c0392b !important;}";
        document.head.appendChild(st);
    }

    function applyRow(r) {
        let el;
        try { el = document.querySelector(r.selector); } catch (e) { return; }
        if (!el || isSkipped(el)) return;
        if (r.art === "text") {
            const cur = norm(el.innerHTML);
            // auf Englisch kann der Originaltext schon übersetzt sein
            const origEn = window.__i18nTr ? norm(window.__i18nTr(norm(r.orig))) : null;
            if (cur === norm(r.orig) || cur === origEn || cur === norm(sanitize(r.wert))) el.innerHTML = sanitize(r.wert);
        } else if (r.art === "bild") {
            if (el.tagName !== "IMG") return;
            const u = safeUrl(r.wert); if (!u) return;
            const cur = el.getAttribute("src") || "";
            if (cur === (r.orig || "") || cur === u) { el.removeAttribute("srcset"); el.setAttribute("src", u); }
        } else if (r.art === "link") {
            const a = el.closest("a"); if (!a) return;
            const u = safeUrl(r.wert); if (!u) return;
            const cur = a.getAttribute("href") || "";
            if (cur === (r.orig || "") || cur === u) a.setAttribute("href", u);
        } else if (r.art === "hide") {
            ensureStyle();
            if (EDIT) el.classList.add("sc-hidden-preview"); else el.style.display = "none";
        }
    }

    function applyAll() { rows.forEach(applyRow); }

    async function laden() {
        const key = "scRows_" + PAGE;
        if (!EDIT) {
            try {
                const c = JSON.parse(sessionStorage.getItem(key) || "null");
                if (c && Date.now() - c.t < 60000) return c.v;
            } catch (e) {}
        }
        try {
            const res = await fetch(`${SB_URL}/rest/v1/seiten_aenderungen?select=seite,selector,art,wert,orig&seite=in.(%22*%22,%22${encodeURIComponent(PAGE)}%22)`, {
                headers: { apikey: SB_KEY, Authorization: "Bearer " + SB_KEY }
            });
            if (!res.ok) return [];
            const v = await res.json();
            try { sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), v })); } catch (e) {}
            return v;
        } catch (e) { return []; }
    }

    window.SiteContent = { SB_URL, SB_KEY, PAGE, EDIT, SKIP, isSkipped, isTextEl, sanitize, safeUrl, scopeOf, selectorFor, norm, byKey, applyRow };

    async function start() {
        rows = await laden();
        rows.forEach(r => byKey.set(r.seite + "|" + r.selector + "|" + r.art, r));
        applyAll();
        // Kopf- und Fußzeile werden nachgeladen -> später nochmal anwenden
        let n = 0;
        const iv = setInterval(() => { applyAll(); if (++n > 12) clearInterval(iv); }, 500);

        if (EDIT) {
            const s = document.createElement("script");
            s.src = "js/site-editor.js";
            document.body.appendChild(s);
        }
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
