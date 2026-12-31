// site-editor.js — Website-Editor (nur mit ?edit=1 und Admin-Login)
// Texte anklicken und tippen, Bilder anklicken und austauschen, Links ändern, Bereiche ausblenden.
(function () {
    const SC = window.SiteContent;
    if (!SC || window.__siteEditor) return;
    window.__siteEditor = true;

    const SEITEN = [
        ["index.html", "Startseite"], ["na-neu-hier.html", "Na, neu hier?"], ["ueber-uns.html", "Über uns"],
        ["gottesdienst.html", "Gottesdienst"], ["kindergottesdienst.html", "Kindergottesdienst"],
        ["kleingruppen.html", "Kleingruppen"], ["cafe-come-in.html", "Café Come In"],
        ["mediathek.html", "Mediathek"], ["kontakt.html", "Kontakt"], ["team.html", "Team"]
    ];

    let sb = null, dirty = new Map(), selected = null, hoverEl = null;
    const el = (tag, props, html) => { const e = document.createElement(tag); Object.assign(e, props || {}); if (html) e.innerHTML = html; return e; };

    // ---------- Oberfläche ----------
    const css = el("style", {}, `
        #site-editor-bar { position:fixed; left:0; right:0; bottom:0; z-index:100001; background:#111; color:#fff;
            padding:10px 16px; display:flex; flex-wrap:wrap; gap:8px; align-items:center; font:13px 'Open Sans',Arial,sans-serif;
            border-top:2px solid #e2be5a; box-shadow:0 -8px 24px rgba(0,0,0,.3); }
        #site-editor-bar b { color:#e2be5a; letter-spacing:1px; text-transform:uppercase; font-size:11px; }
        #site-editor-bar button, #site-editor-bar select { background:#e2be5a; color:#111; border:none; border-radius:14px;
            padding:8px 14px; font:bold 11px Arial,sans-serif; letter-spacing:1px; text-transform:uppercase; cursor:pointer; }
        #site-editor-bar button.dunkel, #site-editor-bar select { background:#2a2a2a; color:#fff; }
        #site-editor-bar button:disabled { opacity:.35; cursor:default; }
        #site-editor-bar input { background:#fff; color:#111; border:none; border-radius:12px; padding:8px 12px; font-size:13px; min-width:220px; }
        #site-editor-bar .sp { flex:1; }
        #site-editor-bar .msg { color:#9fe0a0; }
        #site-editor-bar .msg.err { color:#ff9b8f; }
        body.se-on { padding-bottom:70px; }
        .se-hover { outline:2px dashed #e2be5a !important; outline-offset:2px; cursor:text; }
        img.se-hover { cursor:pointer; }
        .se-sel { outline:3px solid #e2be5a !important; outline-offset:2px; }
        [contenteditable="true"].se-sel { background:rgba(226,190,90,.12); }
    `);
    document.head.appendChild(css);
    document.body.classList.add("se-on");

    const bar = el("div", { id: "site-editor-bar" });
    bar.innerHTML = `
        <b>Bearbeiten</b>
        <select id="se-seite" title="Seite wechseln"></select>
        <span id="se-count" style="color:#bbb">Prüfe Login …</span>
        <span class="sp"></span>
        <input id="se-link" type="text" placeholder="Link (https://…)" style="display:none">
        <button id="se-up" class="dunkel" title="Übergeordneten Bereich wählen">↑ Bereich</button>
        <button id="se-hide" class="dunkel">Ausblenden</button>
        <button id="se-reset" class="dunkel">Zurücksetzen</button>
        <span class="msg" id="se-msg"></span>
        <button id="se-save" disabled>Speichern</button>
        <button id="se-exit" class="dunkel">Beenden</button>`;
    document.body.appendChild(bar);
    const $ = id => bar.querySelector("#" + id);

    SEITEN.forEach(([f, n]) => $("se-seite").appendChild(el("option", { value: f, textContent: n, selected: f === SC.PAGE })));
    if (!SEITEN.some(s => s[0] === SC.PAGE)) $("se-seite").insertBefore(el("option", { value: SC.PAGE, textContent: SC.PAGE, selected: true }), $("se-seite").firstChild);

    function msg(t, err) { const m = $("se-msg"); m.textContent = t; m.className = "msg" + (err ? " err" : ""); if (!err) setTimeout(() => { if (m.textContent === t) m.textContent = ""; }, 3500); }
    function zaehler() {
        $("se-count").textContent = dirty.size ? dirty.size + " ungespeicherte Änderung" + (dirty.size > 1 ? "en" : "") : "Klicke auf Texte, Bilder oder Links";
        $("se-save").disabled = !dirty.size;
    }

    // ---------- Login prüfen ----------
    function laden(src) { return new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
    (async () => {
        try {
            if (!window.supabase) await laden("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.116.0/dist/umd/supabase.js");
            sb = window.supabase.createClient(SC.SB_URL, SC.SB_KEY, { auth: { storage: window.sessionStorage, persistSession: true, autoRefreshToken: true } });
            const { data } = await sb.auth.getSession();
            const user = data.session && data.session.user;
            let ok = false;
            if (user) { const r = await sb.from("kalender_admins").select("user_id").eq("user_id", user.id).maybeSingle(); ok = !!r.data; }
            if (!ok) {
                $("se-count").innerHTML = 'Nicht angemeldet. <a href="admin-editor.html" style="color:#e2be5a">Zum Admin-Login →</a>';
                return;
            }
            enable();
        } catch (e) { $("se-count").textContent = "Keine Verbindung zu Supabase."; }
    })();

    // ---------- Auswahl ----------
    function textEditable(e) { return SC.isTextEl(e); }
    function pickTarget(t) {
        if (!t || bar.contains(t)) return null;
        let n = t;
        while (n && n !== document.body) {
            if (SC.isSkipped(n)) return null;
            if (n.tagName === "IMG" || textEditable(n)) return n;
            n = n.parentElement;
        }
        return null;
    }
    function setSelected(e) {
        if (selected) { selected.classList.remove("se-sel"); if (selected.getAttribute("contenteditable")) selected.removeAttribute("contenteditable"); }
        selected = e;
        if (!e) { $("se-link").style.display = "none"; return; }
        e.classList.add("se-sel");
        const a = e.closest("a");
        const li = $("se-link");
        if (a) { li.style.display = ""; li.value = a.getAttribute("href") || ""; } else li.style.display = "none";
        $("se-hide").textContent = e.classList.contains("sc-hidden-preview") || (dirty.get(key(e) + "|hide") || {}).art === "hide" && !(dirty.get(key(e) + "|hide") || {}).del ? "Einblenden" : "Ausblenden";
    }
    const key = e => SC.scopeOf(e) + "|" + SC.selectorFor(e);

    function record(e, art, wert, orig) {
        const k = SC.scopeOf(e) + "|" + SC.selectorFor(e) + "|" + art;
        const old = dirty.get(k);
        const existing = SC.byKey.get(k);
        dirty.set(k, {
            seite: SC.scopeOf(e), selector: SC.selectorFor(e), art, wert,
            orig: old ? old.orig : (existing ? existing.orig : orig)
        });
        zaehler();
    }

    function enable() {
        zaehler();

        document.addEventListener("mouseover", ev => {
            const t = pickTarget(ev.target);
            if (hoverEl && hoverEl !== t) hoverEl.classList.remove("se-hover");
            hoverEl = t; if (t && t !== selected) t.classList.add("se-hover");
        });
        document.addEventListener("mouseout", () => { if (hoverEl) hoverEl.classList.remove("se-hover"); });

        // Klicks: nie navigieren; Texte editieren, Bilder austauschen
        document.addEventListener("click", ev => {
            if (bar.contains(ev.target)) return;
            if (ev.target.closest("a, button, summary, label")) ev.preventDefault();
            const t = pickTarget(ev.target);
            if (!t) { if (!ev.target.closest("[contenteditable=true]")) setSelected(ev.target.closest("a") ? ev.target.closest("a") : null); return; }
            if (t === selected && t.tagName !== "IMG") return;
            if (t.tagName === "IMG") { setSelected(t); bildWaehlen(t); return; }
            setSelected(t);
            t.setAttribute("contenteditable", "true");
            t.focus();
        }, true);
        document.addEventListener("submit", ev => ev.preventDefault(), true);

        // Eingaben merken
        let start = new WeakMap();
        document.addEventListener("focusin", ev => { const t = ev.target; if (t.getAttribute && t.getAttribute("contenteditable") === "true" && !start.has(t)) start.set(t, t.innerHTML); });
        document.addEventListener("input", ev => {
            const t = ev.target;
            if (!t.getAttribute || t.getAttribute("contenteditable") !== "true") return;
            record(t, "text", SC.sanitize(t.innerHTML), start.get(t));
        });
        document.addEventListener("keydown", ev => {
            const t = ev.target;
            if (ev.key === "Enter" && t.getAttribute && t.getAttribute("contenteditable") === "true") { ev.preventDefault(); document.execCommand("insertLineBreak"); }
            if (ev.key === "Escape") setSelected(null);
        });
        document.addEventListener("paste", ev => {
            const t = ev.target;
            if (!t.getAttribute || t.getAttribute("contenteditable") !== "true") return;
            ev.preventDefault();
            document.execCommand("insertText", false, (ev.clipboardData || window.clipboardData).getData("text/plain"));
        });

        // Link ändern
        $("se-link").addEventListener("input", () => {
            if (!selected) return;
            const a = selected.closest("a"); if (!a) return;
            const u = SC.safeUrl($("se-link").value);
            $("se-link").style.outline = u || !$("se-link").value ? "" : "2px solid #c0392b";
            if (!u) return;
            if (!a.dataset.seOrig) a.dataset.seOrig = a.getAttribute("href") || "";
            a.setAttribute("href", u);
            record(a, "link", u, a.dataset.seOrig);
        });

        // Bereich
        $("se-up").addEventListener("click", () => {
            const base = selected || hoverEl; if (!base) return msg("Erst ein Element anklicken.", true);
            const p = base.parentElement;
            if (!p || p === document.body || p.tagName === "MAIN" || p.id === "site-editor-bar") return msg("Weiter nach oben geht nicht.", true);
            setSelected(p);
        });
        $("se-hide").addEventListener("click", () => {
            if (!selected) return msg("Erst ein Element oder Bereich anklicken.", true);
            const hidden = selected.classList.contains("sc-hidden-preview");
            if (hidden) { selected.classList.remove("sc-hidden-preview"); dirty.set(key(selected) + "|hide", { seite: SC.scopeOf(selected), selector: SC.selectorFor(selected), art: "hide", del: true }); }
            else { selected.classList.add("sc-hidden-preview"); dirty.set(key(selected) + "|hide", { seite: SC.scopeOf(selected), selector: SC.selectorFor(selected), art: "hide", wert: "1", orig: "" }); }
            $("se-hide").textContent = hidden ? "Ausblenden" : "Einblenden";
            zaehler();
        });
        $("se-reset").addEventListener("click", () => {
            if (!selected) return msg("Erst ein Element anklicken.", true);
            const sc = SC.scopeOf(selected), sel = SC.selectorFor(selected);
            ["text", "bild", "link", "hide"].forEach(art => {
                const d = dirty.get(sc + "|" + sel + "|" + art);
                const ex = SC.byKey.get(sc + "|" + sel + "|" + art);
                const orig = d ? d.orig : (ex ? ex.orig : null);
                if (!d && !ex) return;
                if (art === "text" && orig != null) selected.innerHTML = orig;
                if (art === "bild" && orig != null) selected.setAttribute("src", orig);
                if (art === "link" && orig != null) { const a = selected.closest("a"); if (a) a.setAttribute("href", orig); }
                if (art === "hide") selected.classList.remove("sc-hidden-preview");
                dirty.set(sc + "|" + sel + "|" + art, { seite: sc, selector: sel, art, del: true });
            });
            zaehler(); msg("Zurückgesetzt – mit „Speichern“ übernehmen.");
        });

        $("se-seite").addEventListener("change", () => {
            if (dirty.size && !confirm("Ungespeicherte Änderungen gehen verloren. Trotzdem wechseln?")) { $("se-seite").value = SC.PAGE; return; }
            dirty.clear(); location.href = $("se-seite").value + "?edit=1";
        });
        $("se-exit").addEventListener("click", () => {
            if (dirty.size && !confirm("Ungespeicherte Änderungen gehen verloren. Trotzdem beenden?")) return;
            dirty.clear(); location.href = "admin-editor.html";
        });
        window.addEventListener("beforeunload", ev => { if (dirty.size) { ev.preventDefault(); ev.returnValue = ""; } });

        $("se-save").addEventListener("click", async () => {
            $("se-save").disabled = true;
            const list = [...dirty.values()];
            const up = list.filter(r => !r.del).map(r => ({ seite: r.seite, selector: r.selector, art: r.art, wert: r.wert, orig: r.orig == null ? null : r.orig, geaendert: new Date().toISOString() }));
            let err = null;
            if (up.length) { const r = await sb.from("seiten_aenderungen").upsert(up, { onConflict: "seite,selector,art" }); err = r.error; }
            for (const r of list.filter(r => r.del)) {
                if (err) break;
                const d = await sb.from("seiten_aenderungen").delete().eq("seite", r.seite).eq("selector", r.selector).eq("art", r.art); err = d.error;
            }
            if (err) { msg("Speichern fehlgeschlagen: " + err.message, true); $("se-save").disabled = false; return; }
            list.forEach(r => { const k = r.seite + "|" + r.selector + "|" + r.art; if (r.del) SC.byKey.delete(k); else SC.byKey.set(k, r); });
            dirty.clear();
            try { sessionStorage.removeItem("scRows_" + SC.PAGE); } catch (e) {}
            zaehler(); msg("Gespeichert – ist jetzt online.");
        });
    }

    // ---------- Bilder ----------
    function verkleinern(file) {
        return new Promise(res => {
            if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return res(file);
            const img = new Image(), url = URL.createObjectURL(file);
            img.onload = () => {
                const max = 2000, f = Math.min(1, max / Math.max(img.width, img.height));
                if (f === 1 && file.size < 1500000) { URL.revokeObjectURL(url); return res(file); }
                const c = document.createElement("canvas"); c.width = Math.round(img.width * f); c.height = Math.round(img.height * f);
                c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
                c.toBlob(b => { URL.revokeObjectURL(url); res(b ? new File([b], "bild.jpg", { type: "image/jpeg" }) : file); }, "image/jpeg", 0.86);
            };
            img.onerror = () => { URL.revokeObjectURL(url); res(file); };
            img.src = url;
        });
    }
    function bildWaehlen(img) {
        const inp = el("input", { type: "file", accept: "image/*" });
        inp.onchange = async () => {
            if (!inp.files[0]) return;
            msg("Lade Bild hoch …");
            const f = await verkleinern(inp.files[0]);
            if (f.size > 5242880) return msg("Bild ist größer als 5 MB.", true);
            const ext = (f.type.split("/")[1] || "jpg").replace("svg+xml", "svg").replace("jpeg", "jpg");
            const path = `${SC.PAGE.replace(/\W/g, "_")}/${Date.now()}.${ext}`;
            const { error } = await sb.storage.from("site-bilder").upload(path, f, { contentType: f.type, upsert: false });
            if (error) return msg("Upload fehlgeschlagen: " + error.message, true);
            const url = sb.storage.from("site-bilder").getPublicUrl(path).data.publicUrl;
            const orig = img.dataset.seOrig || img.getAttribute("src") || "";
            img.dataset.seOrig = orig;
            img.removeAttribute("srcset"); img.setAttribute("src", url);
            record(img, "bild", url, orig);
            msg("Bild ersetzt – mit „Speichern“ übernehmen.");
        };
        inp.click();
    }
})();
