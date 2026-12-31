// =============================================
// NEON CELLE — Änderungen aus dem Website-Editor anzeigen (gleiche Technik wie auf der Ecclesia-Website)
//  1) wendet die gespeicherten Änderungen an (Supabase-Tabelle seiten_aenderungen):
//     Texte, Bilder, Links, Ausblenden, Position/Größe/Aussehen, neue Elemente, Reihenfolge
//  2) lädt bei ?edit=1 den Editor (seiten-editor.js)
// =============================================
(function () {
    if (window.SiteContent) return;

    const EDIT = new URLSearchParams(location.search).get("edit") === "1";
    const PAGE = (location.pathname.split("/").pop() || "index.html");

    // Bereiche, die von Skripten befüllt werden -> nicht editierbar
    const SKIP = [
        "#seiten-editor", "#eventsTimeline", "#bild-galerie", "#team-cards-target", "#main-faq-target", ".bible-container",
        "#countdown", "#countdown-label", ".year-progress-wrap", "#monthCards", ".stat-num",
        "[data-kalender-abo]", "[data-theme-toggle]", ".nav-toggle", "dialog", "template",
        ".feuerwerk", ".neujahr", ".blitz-uhr"
    ].join(",");

    const INLINE_OK = ["B", "STRONG", "I", "EM", "U", "BR", "SPAN", "A"];
    const norm = s => String(s == null ? "" : s).replace(/\s+/g, " ").trim();

    function isSkipped(el) { return !!(el.closest && el.closest(SKIP)); }

    // Text mit einfacher Formatierung, farbigen Wörtern (span) und Links
    function isTextEl(el) {
        if (!el || el.nodeType !== 1 || isSkipped(el)) return false;
        if (/^(SCRIPT|STYLE|IMG|INPUT|TEXTAREA|SELECT|IFRAME|SVG|VIDEO|BODY|HTML|MAIN|UL|OL)$/i.test(el.tagName)) return false;
        if (el.querySelector(SKIP) || el.querySelector("[id]")) return false;
        if (![...el.querySelectorAll("*")].every(c => INLINE_OK.includes(c.tagName))) return false;
        return [...el.childNodes].some(k => k.nodeType === 3 && k.textContent.trim());
    }

    // Gespeichertes HTML neu aufbauen: nur erlaubte Elemente, bei Spans die Klasse, bei Links das Ziel
    function sanitize(html) {
      const t = document.createElement('template');
      t.innerHTML = String(html || '');
      const ERLAUBT = { B: 'strong', STRONG: 'strong', I: 'em', EM: 'em', U: 'u', BR: 'br', SPAN: 'span', A: 'a' };
      (function gehe(n) {
        [...n.childNodes].forEach(k => {
          if (k.nodeType === 3) return;
          if (k.nodeType !== 1 || /^(script|style|template)$/i.test(k.tagName)) return k.remove();
          gehe(k);
          const name = ERLAUBT[k.tagName];
          if (!name) {
            if (k.tagName === 'DIV' || k.tagName === 'P') k.before(document.createElement('br'));
            return k.replaceWith(...k.childNodes);
          }
          const neu = document.createElement(name);
          const klasse = (k.getAttribute('class') || '').replace(/[^\w\- ]/g, '').trim();
          if (klasse && (name === 'span' || name === 'a')) neu.className = klasse;
          if (name === 'a') {
            const ziel = safeUrl(k.getAttribute('href'));
            if (ziel) neu.setAttribute('href', ziel);
            if (k.getAttribute('target') === '_blank') { neu.target = '_blank'; neu.rel = 'noopener'; }
          }
          neu.append(...k.childNodes);
          k.replaceWith(neu);
        });
      })(t.content);
      return t.innerHTML.replace(/(<br>)+$/, '');
    }

    function safeUrl(u) {
      u = String(u || '').trim();
      return /^(https?:\/\/|mailto:|tel:|#)/i.test(u) || /^[a-z0-9_\-./]+(\?\S*)?(#\S*)?$/i.test(u) ? u : '';
    }

    function scopeOf(el) { return el.closest(".navbar") ? "*" : PAGE; }

    // Stabile Pfadbeschreibung eines Elements
    function selectorFor(el) {
        return wege.get(el) || pfad(el);
    }
    function pfad(el) {
        const teile = [];
        for (let n = el; n && n !== document.body; n = n.parentElement) {
            if (n.classList.contains("navbar")) { teile.unshift(".navbar"); return teile.join(" > "); }
            if (n.id) { teile.unshift("#" + CSS.escape(n.id)); return teile.join(" > "); }
            let i = 1;
            for (let s = n.previousElementSibling; s; s = s.previousElementSibling) if (s.tagName === n.tagName) i++;
            teile.unshift(n.tagName.toLowerCase() + ":nth-of-type(" + i + ")");
        }
        return ["body", ...teile].join(" > ");
    }
    // Erkennungszeichen, damit nach einem Umbau der Seite nicht der falsche Bereich verschwindet
    const kennung = e => e.tagName + "." + [...e.classList].filter(k => !/^(se|sc)-|^mit-uhr$|^active$/.test(k)).join(".");
    const ohneIndex = u => String(u || "").replace(/^index\.html(?=#)/, "");

    // Frühere Bildgrößen stehen als Anhang an der Adresse, z. B. Logo.png#groesse=140 (Prozent)
    function zerlegeBild(wert) {
      const t = /^(.*?)#groesse=(\d{2,3})$/.exec(wert || '');
      return t ? { adresse: t[1], groesse: Math.min(400, Math.max(20, +t[2])) } : { adresse: wert || '', groesse: 100 };
    }
    const groessen = new Map(); // Bild -> { prozent, stand }
    function setzeGroesse(img, prozent) {
      if (prozent === 100 && !groessen.has(img)) return;
      const g = groessen.get(img) || {};
      groessen.set(img, g);
      g.prozent = prozent;
      if (!img.complete || !img.naturalWidth) return img.addEventListener('load', () => setzeGroesse(img, g.prozent), { once: true });
      const stand = [prozent, innerWidth, img.src].join();
      if (g.stand === stand) return;
      // Erst die normale Größe auf diesem Gerät messen, dann vergrößern: so passt es auf Handy und Computer
      const stil = img.style;
      ['width', 'height', 'max-width', 'max-height', 'flex-shrink'].forEach(n => stil.removeProperty(n));
      const w = img.offsetWidth, h = img.offsetHeight;
      if (!w) { g.stand = ''; return; } // gerade ausgeblendet
      g.stand = stand;
      if (prozent === 100) return;
      const leiste = img.closest('.navbar'); // im Menü muss der Menü-Knopf frei bleiben
      const platz = leiste ? leiste.clientWidth * .55 : document.documentElement.clientWidth - 24;
      const faktor = Math.min(prozent / 100, Math.max(1, platz / w));
      stil.setProperty('max-width', 'none');
      stil.setProperty('max-height', 'none');
      stil.setProperty('flex-shrink', '0');
      stil.setProperty('width', Math.round(w * faktor) + 'px', 'important');
      stil.setProperty('height', Math.round(h * faktor) + 'px', 'important');
    }
    addEventListener('resize', () => groessen.forEach((g, img) => { g.stand = ''; setzeGroesse(img, g.prozent); }));

    const bildWert = img => { const p = (groessen.get(img) || { prozent: 100 }).prozent; return (img.getAttribute("src") || "") + (p === 100 ? "" : "#groesse=" + p); };
    function setzeBild(img, wert) {
        const { adresse, groesse } = zerlegeBild(wert);
        if (img.getAttribute("src") !== adresse) { img.removeAttribute("srcset"); img.setAttribute("src", adresse); }
        setzeGroesse(img, groesse);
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

    /* =====================================================================
       LAYOUT: Position, Größe, Aussehen, neue Elemente, Reihenfolge
       Gespeichert in derselben Tabelle (art = "text"), erkennbar am Selector:
         "@stil|<selector>"   JSON { d: {Computer}, m: {Handy}, a: {beide} }
         "@neu|<id>"          JSON { typ, html, href, src, alt, host, nach }
         "@reihe|<selector>"  JSON [Selector der Kinder in neuer Reihenfolge]
       ===================================================================== */
    const HANDY = 768;                 // bis zu dieser Breite gilt die Handy-Ansicht
    const wege = new WeakMap();        // Element -> Selector (vor dem Umsortieren gemerkt)
    const ziele = new Map();           // Selector -> Element
    const stile = new Map();           // Selector -> { seite, wert, sig }
    const neue = new Map();            // id -> { seite, wert }
    const reihen = new Map();          // Selector des Elternelements -> { seite, wert }
    let nummer = 0;

    const FORMEN = {
        rechteck: "border-radius:0", rund: "border-radius:24px", pille: "border-radius:999px", kreis: "border-radius:50%",
        dreieck: "clip-path:polygon(50% 0,100% 100%,0 100%)", raute: "clip-path:polygon(50% 0,100% 50%,50% 100%,0 50%)",
        sechseck: "clip-path:polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%)",
        stern: "clip-path:polygon(50% 0,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%)",
        schraeg: "clip-path:polygon(12% 0,100% 0,88% 100%,0 100%)", pfeil: "clip-path:polygon(0 20%,60% 20%,60% 0,100% 50%,60% 100%,60% 80%,0 80%)",
        blob: "border-radius:60% 40% 30% 70% / 60% 30% 70% 40%"
    };
    const SCHATTEN = { kein: "none", leicht: "0 4px 14px rgba(0,0,0,.12)", mittel: "0 10px 30px rgba(0,0,0,.22)", stark: "0 20px 50px rgba(0,0,0,.4)" };
    const TYPEN = ["text", "titel", "knopf", "bild", "form", "linie"];

    // Nur geprüfte Werte landen im CSS
    const zahl = (v, min, max) => { v = parseFloat(v); return isFinite(v) ? Math.min(max, Math.max(min, v)) : null; };
    const farbe = v => v === "transparent" || /^#[0-9a-f]{6}$/i.test(String(v)) ? v : null;
    const wahl = (v, liste) => liste.includes(String(v)) ? v : null;

    function cssLayout(o, bild) {
        const c = [], n = (k, min, max) => o[k] == null || o[k] === "" ? null : zahl(o[k], min, max);
        const x = n("x", -5000, 5000), y = n("y", -9000, 9000), w = n("w", 4, 5000), h = n("h", 1, 9000), r = n("r", -360, 360),
              fs = n("fs", 6, 300), pad = n("pad", 0, 400);
        if (x || y) c.push(`translate:${x || 0}px ${y || 0}px`);
        if (r) c.push(`rotate:${r}deg`);
        if (w != null) c.push(`width:${w}px`, "max-width:100vw", "min-width:0", "flex:none", "box-sizing:border-box");
        if (h != null) c.push(`height:${h}px`, "min-height:0", "max-height:none", "box-sizing:border-box");
        if (bild && (w != null || h != null)) c.push("object-fit:cover");
        if (fs != null) c.push(`font-size:${fs}px`);
        if (pad != null) c.push(`padding:${pad}px`);
        if (o.weg) c.push(EDIT ? "opacity:.3" : "display:none");
        return c;
    }
    function cssAussehen(o) {
        const c = [], n = (k, min, max) => o[k] == null || o[k] === "" ? null : zahl(o[k], min, max);
        const bg = farbe(o.bg), fg = farbe(o.fg), bc = farbe(o.bc), bw = n("bw", 0, 60), rad = n("rad", 0, 999), op = n("op", 0, 100),
              z = n("z", -10, 80), lh = n("lh", .6, 4), ls = n("ls", -5, 40);
        if (o.ib) c.push("display:inline-block");
        if (o.frei) c.push("position:absolute"); else if (o.rel) c.push("position:relative");
        if (bg) c.push(`background:${bg}`);
        if (fg) c.push(`color:${fg}`);
        if (wahl(o.fw, ["400", "600", "700", "900"])) c.push(`font-weight:${o.fw}`);
        if (wahl(o.ta, ["left", "center", "right"])) c.push(`text-align:${o.ta}`);
        if (lh != null) c.push(`line-height:${lh}`);
        if (ls != null) c.push(`letter-spacing:${ls}px`);
        if (bw != null) c.push(`border:${bw}px solid ${bc || "#D7EC2D"}`);
        if (Object.prototype.hasOwnProperty.call(FORMEN, o.form)) c.push(FORMEN[o.form]);
        if (rad != null) c.push(`border-radius:${rad}px`);
        if (Object.prototype.hasOwnProperty.call(SCHATTEN, o.sch)) c.push(`box-shadow:${SCHATTEN[o.sch]}`);
        if (op != null) c.push(`opacity:${op / 100}`);
        if (z != null) c.push(`z-index:${z}`);
        return c;
    }
    const regel = (sel, liste) => liste.length ? `${sel}{${liste.map(x => x + "!important").join(";")}}` : "";
    const GRUND = `
        sc-block { display:block; max-width:1100px; margin:20px auto; box-sizing:border-box; line-height:1.6; }
        sc-block > * { font:inherit !important; color:inherit !important; letter-spacing:inherit !important; margin:0 !important; border:none !important; text-decoration:none !important; }
        sc-block > a { display:block; }
        sc-block[data-typ="titel"] { font-size:clamp(22px,4vw,32px); font-weight:bold; line-height:1.25; }
        sc-block[data-typ="knopf"] { width:fit-content; text-align:center; font-weight:bold; font-size:14px; }
        sc-block[data-typ="bild"] { overflow:hidden; width:min(420px,100%); }
        sc-block > img { display:block; width:100%; height:100%; object-fit:cover; }
        sc-block[data-typ="form"] { width:160px; height:160px; }
        sc-block[data-typ="linie"] { width:200px; height:4px; }
        [data-sc-host] { position:relative; }`;

    // Alle Elemente mit ihrem ursprünglichen Selector merken
    function merken() {
        [document.body, ...document.body.querySelectorAll("*")].forEach(e => {
            if (wege.has(e) || ["SCRIPT", "STYLE", "BR"].includes(e.tagName) || e.closest("sc-block")) return;
            if (e.closest("#seiten-editor,.feuerwerk,.neujahr,.blitz-uhr,dialog,[data-theme-toggle]")) return;
            const s = pfad(e);
            if (ziele.has(s) && ziele.get(s).isConnected) return;
            wege.set(e, s); ziele.set(s, e);
        });
    }
    function finde(sel) { const e = ziele.get(sel); return e && e.isConnected ? e : null; }

    // Kurzer Fingerabdruck: Wurde die Seite umgebaut, wird ein Stil nicht aufs falsche Element angewendet
    function signatur(e) { return e.tagName + "." + ([...e.classList].find(c => !/^(se|sc)-/.test(c)) || ""); }

    const neuSel = id => `sc-block[data-neu="${id}"]`;
    function neuFuellen(b, d) {
        b.dataset.typ = d.typ;
        const tag = { text: "div", titel: "h2", knopf: "a", bild: "img" }[d.typ];
        let i = b.firstElementChild;
        if (!tag) { b.textContent = ""; return; }
        if (!i || i.tagName.toLowerCase() !== tag) { b.textContent = ""; i = b.appendChild(document.createElement(tag)); }
        if (d.typ === "bild") { const u = safeUrl(d.src); if (u && i.getAttribute("src") !== u) i.setAttribute("src", u); i.alt = d.alt || ""; return; }
        const html = sanitize(d.html);
        if (i.dataset.roh !== html) { i.innerHTML = html; i.dataset.roh = html; }
        if (d.typ === "knopf") i.setAttribute("href", safeUrl(d.href) || "#");
    }
    function neuEinsetzen(id, d) {
        if (!/^[a-z0-9]+$/.test(id) || !TYPEN.includes(d.typ)) return;
        let b = finde(neuSel(id));
        if (!b) {
            const host = finde(d.host); if (!host) return;
            b = document.createElement("sc-block"); // eigener Tag, damit die Zählung der übrigen Elemente gleich bleibt
            b.dataset.neu = id;
            const ref = d.nach && finde(d.nach);
            if (ref && ref.parentNode === host) ref.after(b); else host.appendChild(b);
            wege.set(b, neuSel(id)); ziele.set(neuSel(id), b);
        }
        neuFuellen(b, d);
    }
    function ordnen(elternSel, liste) {
        const p = finde(elternSel); if (!p || !Array.isArray(liste)) return;
        const soll = liste.map(finde).filter(e => e && e.parentNode === p);
        const ist = [...p.children].filter(e => soll.includes(e));
        if (ist.every((e, i) => e === soll[i])) return;
        const marken = ist.map(e => { const m = document.createComment(""); e.before(m); return m; });
        soll.forEach((e, i) => marken[i].replaceWith(e));
    }

    function stilBlatt() {
        let st = document.getElementById("sc-stile");
        if (!st) { st = document.createElement("style"); st.id = "sc-stile"; document.head.appendChild(st); }
        return st;
    }
    function rendern() {
        neue.forEach((r, id) => neuEinsetzen(id, r.wert));
        reihen.forEach((r, sel) => ordnen(sel, r.wert));
        let alle = GRUND, pc = "", handy = "";
        stile.forEach((r, sel) => {
            const e = finde(sel); if (!e) return;
            if (r.sig && !e.dataset.neu && signatur(e) !== r.sig) return;
            if (!e.dataset.sc) e.dataset.sc = ++nummer;
            const s = `[data-sc="${e.dataset.sc}"]`, w = r.wert, bild = e.tagName === "IMG";
            if (bild && feste(sel) && groessen.has(e)) setzeGroesse(e, 100); // feste Maße ersetzen die Prozent-Größe
            alle += regel(s, cssAussehen(w.a || {}));
            pc += regel(s, cssLayout(w.d || {}, bild));
            handy += regel(s, cssLayout(w.m || {}, bild));
            if (w.a && w.a.frei && e.parentElement && getComputedStyle(e.parentElement).position === "static") e.parentElement.dataset.scHost = "1";
        });
        if (EDIT) alle += "[data-sc]{transition:none!important}iframe{pointer-events:none!important}";
        const css = `${alle}@media (min-width:${HANDY + 1}px){${pc}}@media (max-width:${HANDY}px){${handy}}` +
            (stile.size ? "html{overflow-x:clip}" : "");
        const st = stilBlatt(); if (st.textContent !== css) st.textContent = css;
    }

    const feste = sel => { const w = (stile.get(sel) || {}).wert || {}; return ["d", "m"].some(t => w[t] && (w[t].w != null || w[t].h != null)); };

    function layoutLesen() {
        rows.forEach(r => {
            const m = /^@(stil|neu|reihe)\|([\s\S]+)$/.exec(r.selector); if (!m) return;
            let w; try { w = JSON.parse(r.wert); } catch (e) { return; }
            if (!w || typeof w !== "object") return;
            if (m[1] === "stil") stile.set(m[2], { seite: r.seite, wert: w, sig: r.orig || "" });
            else if (m[1] === "neu") neue.set(m[2], { seite: r.seite, wert: w });
            else reihen.set(m[2], { seite: r.seite, wert: w });
        });
    }
    // Das Menü wird nachgeladen. Erst danach stimmen die Selectoren darin.
    function seiteFertig() {
        return new Promise(res => {
            const t0 = Date.now();
            (function warte() {
                if (!document.getElementById("site-header") || document.querySelector(".navbar") || Date.now() - t0 > 6000) return res();
                setTimeout(warte, 40);
            })();
        });
    }

    function applyRow(r) {
        if (r.selector[0] === "@") return;
        let el;
        try { el = finde(r.selector) || (ziele.has(r.selector) ? null : document.querySelector(r.selector)); } catch (e) { return; }
        if (!el || isSkipped(el)) return;
        if (r.art === "text") {
            if (el.isContentEditable) return;
            const neu = sanitize(r.wert);
            if (norm(el.innerHTML) === norm(r.orig) && el.innerHTML !== neu) el.innerHTML = neu;
        } else if (r.art === "bild") {
            const { adresse, groesse } = zerlegeBild(safeUrl(r.wert));
            if (el.tagName !== "IMG" || !adresse) return;
            if (el.getAttribute("src") === r.orig && adresse !== r.orig) { el.removeAttribute("srcset"); el.setAttribute("src", adresse); }
            if (el.getAttribute("src") === adresse && !feste(r.selector)) setzeGroesse(el, groesse);
        } else if (r.art === "link") {
            const u = safeUrl(r.wert);
            if (el.tagName === "A" && u && ohneIndex(el.getAttribute("href")) === ohneIndex(r.orig)) el.setAttribute("href", u);
        } else if (r.art === "hide" && kennung(el) === r.orig) {
            ensureStyle();
            if (EDIT) el.classList.add("sc-hidden-preview"); else el.style.display = "none";
        }
    }

    function applyAll() { rows.forEach(applyRow); }

    async function laden() {
        const key = "scRows_" + PAGE;
        if (typeof sb === "undefined" || !sb) return [];
        if (!EDIT) {
            try {
                const c = JSON.parse(sessionStorage.getItem(key) || "null");
                if (c && Date.now() - c.t < 60000) return c.v;
            } catch (e) { /* neu laden */ }
        }
        const { data, error } = await sb.from("seiten_aenderungen").select("seite,selector,art,wert,orig").eq("site", SITE).in("seite", ["*", PAGE]);
        if (error) return [];
        try { sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), v: data })); } catch (e) { /* privater Modus */ }
        return data;
    }

    window.SiteContent = { PAGE, EDIT, HANDY, FORMEN, SCHATTEN, stile, neue, reihen, finde, merken, rendern, signatur, kennung, neuSel, neuFuellen, wege, ziele,
        SKIP, isSkipped, isTextEl, sanitize, safeUrl, scopeOf, selectorFor, norm, byKey, bildWert, setzeBild };

    (async function start() {
        merken();                       // vor allem, was Skripte später noch einfügen
        const fertig = seiteFertig();
        rows = await laden().catch(() => []);
        rows.forEach(r => byKey.set(r.seite + "|" + r.selector + "|" + r.art, r));
        applyAll();
        layoutLesen();
        rendern();
        await fertig;
        merken(); applyAll(); rendern();
        // Menü und Texte aus dem Bereich "Texte" kommen etwas später dazu -> nochmal anwenden
        let n = 0;
        const iv = setInterval(() => { if (window.__editorBereit || ++n > 12) return clearInterval(iv); applyAll(); }, 400);

        if (EDIT) document.body.append(Object.assign(document.createElement("script"), { src: "seiten-editor.js" }));
    })();
})();
