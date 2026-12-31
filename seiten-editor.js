// =============================================
// NEON CELLE — Website-Editor (nur mit ?edit=1 und Admin-Konto mit dem Recht "texte")
// Gleiche Bedienung wie auf der Ecclesia-Website. Die Rechte prüft Supabase beim Speichern.
// Elemente anklicken, frei verschieben, Größe/Form/Farben ändern, drehen, neue Elemente einfügen,
// Texte tippen (Doppelklick), Bilder austauschen, umsortieren, ausblenden. Rückgängig mit Strg+Z.
// Computer und Handy haben eigene Positionen und Größen (Knopf "Handy").
// =============================================
(function () {
    const SC = window.SiteContent;
    if (!SC || window.__siteEditor) return;
    window.__siteEditor = true;

    const SEITEN = [
        ["index.html", "Startseite"], ["lifeplan.html", "Life-Plan"], ["datenschutz.html", "Datenschutz"]
    ];
    const IM_HANDY = window.self !== window.top;                       // läuft im Handy-Rahmen
    const geraet = () => window.innerWidth <= SC.HANDY ? "m" : "d";
    const NIE = "[data-theme-toggle],dialog";

    let gewaehlt = null, unterMaus = null, schreibt = null, linkImText = null;
    const dirty = new Map();     // "seite|selector|art" -> Zeile
    const original = new Map();  // Selector -> { html, src, href } vor jeder Änderung
    const zurueck = [], vor = []; // Rückgängig / Wiederholen

    /* ================= Oberfläche (Shadow DOM, damit das Seiten-CSS nicht stört) ================= */
    const host = document.createElement("div");
    host.id = "seiten-editor";
    host.style.cssText = "position:static";
    document.body.appendChild(host);
    const ui = host.attachShadow({ mode: "open" });
    ui.innerHTML = `
    <style>
        :host { all:initial; }
        * { box-sizing:border-box; font-family:system-ui,Arial,sans-serif; }
        .leiste { position:fixed; left:0; right:0; bottom:0; z-index:2147483000; background:#111; color:#fff; border-top:2px solid #D7EC2D;
            padding:8px 12px; display:flex; flex-wrap:wrap; gap:6px; align-items:center; font-size:13px; }
        button, select { background:#2a2a2a; color:#fff; border:none; border-radius:10px; padding:8px 11px; font-size:12px; font-weight:bold; cursor:pointer; }
        button:hover { background:#444; } button:disabled { opacity:.35; cursor:default; }
        button.gold { background:#D7EC2D; color:#111; } button.an { background:#D7EC2D; color:#111; }
        .sp { flex:1; } .info { color:#bbb; font-size:12px; } .info a { color:#D7EC2D; }
        .msg { color:#9fe0a0; font-size:12px; } .msg.err { color:#ff9b8f; }
        .menu { position:relative; }
        .menu > div { display:none; position:absolute; bottom:calc(100% + 10px); left:0; background:#1c1c1c; border:1px solid #444; border-radius:12px; padding:6px; min-width:170px; }
        .menu.auf > div { display:grid; gap:4px; } .menu > div button { text-align:left; }
        .tafel { position:fixed; top:12px; right:12px; bottom:70px; width:270px; z-index:2147482999; background:#1c1c1c; color:#eee; border:1px solid #444;
            border-radius:14px; overflow:auto; padding:12px; font-size:12px; display:none; }
        .tafel.links { right:auto; left:12px; } .tafel.auf { display:block; }
        .kopf { display:flex; gap:6px; align-items:center; margin-bottom:8px; } .kopf b { flex:1; color:#D7EC2D; font-size:13px; }
        h4 { margin:14px 0 6px; font-size:11px; letter-spacing:1px; text-transform:uppercase; color:#D7EC2D; }
        .z { display:grid; grid-template-columns:1fr 1fr; gap:6px; } .r { display:flex; gap:5px; flex-wrap:wrap; }
        .f { display:flex; align-items:center; gap:6px; background:#2a2a2a; border-radius:8px; padding:4px 8px; min-width:0; } .f.breit { grid-column:1/-1; }
        .f span { flex:1; color:#bbb; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
        .f input[type=number], .f input[type=text] { width:50px; min-width:0; background:#111; color:#fff; border:1px solid #555; border-radius:6px; padding:4px; font-size:12px; }
        .f input[type=text] { flex:3; width:100%; } .f input[type=color] { width:32px; height:24px; padding:0; border:none; background:none; cursor:pointer; }
        .f input[type=range] { flex:2; width:90px; } .f select { background:#111; padding:4px; font-weight:normal; border-radius:6px; }
        .f button { padding:2px 7px; }
        .tipp { color:#999; line-height:1.5; margin:8px 0 0; }
        .rahmen { position:fixed; z-index:2147482000; pointer-events:none; display:none; }
        .hover { outline:2px dashed #D7EC2D; } .wahl { outline:2px solid #D7EC2D; }
        .wahl i { position:absolute; width:12px; height:12px; margin:-6px; background:#fff; border:2px solid #8a9a00; border-radius:3px; pointer-events:auto; touch-action:none; }
        .wahl .greif { position:absolute; left:50%; top:50%; margin:-17px; width:34px; height:34px; border-radius:50%; background:#D7EC2D; color:#111; display:none;
            align-items:center; justify-content:center; font-size:18px; cursor:move; pointer-events:auto; touch-action:none; }
        @media (pointer:coarse), (max-width:768px) { .wahl .greif { display:flex; } }
        .wahl .dreh { position:absolute; left:50%; top:-30px; margin-left:-9px; width:18px; height:18px; border-radius:50%; background:#D7EC2D; border:2px solid #111; pointer-events:auto; cursor:grab; touch-action:none; }
        .schreibt i, .schreibt .dreh, .schreibt .greif { display:none !important; }
        .linie { position:fixed; z-index:2147482500; background:#ff2d78; pointer-events:none; display:none; }
        .handy { position:fixed; inset:0; z-index:2147483600; background:rgba(0,0,0,.85); display:none; flex-direction:column; align-items:center; gap:10px; padding:12px; color:#fff; font-size:13px; }
        .handy.auf { display:flex; } .handy iframe { width:390px; max-width:100%; flex:1; min-height:0; border:8px solid #333; border-radius:28px; background:#fff; }
        @media (max-width:768px) { .tafel { top:auto; left:6px; right:6px; bottom:calc(var(--lh,60px) + 6px); width:auto; max-height:34vh; } .leiste { padding:6px; } .nurpc { display:none; } }
    </style>
    <div class="rahmen hover" id="hover"></div>
    <div class="rahmen wahl" id="wahl">
        <div class="dreh" data-h="r" title="Drehen"></div><div class="greif" data-h="move" title="Verschieben">✥</div>
        ${[["nw", 0, 0], ["n", 50, 0], ["ne", 100, 0], ["e", 100, 50], ["se", 100, 100], ["s", 50, 100], ["sw", 0, 100], ["w", 0, 50]]
            .map(([h, x, y]) => `<i data-h="${h}" style="left:${x}%;top:${y}%;cursor:${h}-resize"></i>`).join("")}
    </div>
    <div class="linie" id="lx"></div><div class="linie" id="ly"></div>
    <div class="tafel" id="tafel"></div>
    <div class="leiste">
        <select id="seite" class="nurpc" title="Seite wechseln"></select>
        <div class="menu" id="menu"><button class="gold" id="plus" disabled>+ Element</button><div>
            <button data-neu="titel">Überschrift</button><button data-neu="text">Text</button><button data-neu="knopf">Button</button>
            <button data-neu="bild">Bild</button><button data-neu="form">Form</button><button data-neu="linie">Linie</button></div></div>
        <button id="undo" title="Rückgängig (Strg+Z)" disabled>↶</button><button id="redo" title="Wiederholen (Strg+Y)" disabled>↷</button>
        <button id="handy" class="nurpc" title="Handy-Ansicht bearbeiten" disabled>📱 Handy</button>
        <span class="info" id="info">Prüfe Login …</span><span class="sp"></span><span class="msg" id="msg"></span>
        <button class="gold" id="save" disabled>Speichern</button><button id="exit" class="nurpc">Beenden</button>
    </div>
    <div class="handy" id="hrahmen"><div>Handy-Ansicht: Position, Größe und Schriftgröße gelten nur fürs Handy. <button class="gold" id="hzu">← Zurück zum Computer</button></div></div>`;
    const $ = id => ui.getElementById(id);
    if (!IM_HANDY) ["seite", "exit"].forEach(id => $(id).classList.remove("nurpc")); // am echten Handy gebraucht, im Handy-Rahmen nicht

    SEITEN.forEach(([f, n]) => $("seite").add(new Option(n, f, false, f === SC.PAGE)));
    if (!SEITEN.some(s => s[0] === SC.PAGE)) $("seite").add(new Option(SC.PAGE, SC.PAGE, true, true));
    const platz = document.createElement("style");
    platz.textContent = "body{padding-bottom:80px} [contenteditable=true]{outline:none;cursor:text}";
    document.head.appendChild(platz);

    const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    let msgT;
    function msg(t, err) { $("msg").textContent = t; $("msg").className = "msg" + (err ? " err" : ""); clearTimeout(msgT); msgT = setTimeout(() => { $("msg").textContent = ""; }, err ? 7000 : 3500); }
    function stand() {
        $("info").textContent = dirty.size ? dirty.size + " ungespeichert" : (gewaehlt ? "" : "Klicke auf ein Element");
        $("save").disabled = !dirty.size; $("undo").disabled = !zurueck.length; $("redo").disabled = !vor.length;
        host.style.setProperty("--lh", ui.querySelector(".leiste").offsetHeight + "px");
    }

    /* ================= Login ================= */
    const klartext = f => f.code === "42501" || /row-level security/i.test(f.message) ? "Dein Konto braucht das Recht „Texte“." : f.message;
    (async () => {
        try {
            const { data } = await sb.auth.getSession();
            const user = data.session && data.session.user;
            const r = user && await sb.from("admin_rechte").select("rechte").eq("site", SITE).eq("user_id", user.id).maybeSingle();
            if (r && r.data && (r.data.rechte || []).includes("texte")) return starten();
            $("info").innerHTML = (user ? "Dein Konto braucht das Recht „Texte“." : "Du bist nicht angemeldet.") + ' <a href="admin-editor.html">Zur Anmeldung</a>';
        } catch (e) { console.warn(e); $("info").textContent = "Keine Verbindung zu Supabase."; }
    })();

    /* ================= Änderungen merken ================= */
    const kopie = o => o == null ? null : JSON.parse(JSON.stringify(o));
    // wert === null -> Zeile löschen
    function merke(seite, selector, art, wert, orig) {
        const k = seite + "|" + selector + "|" + art, da = SC.byKey.get(k);
        if (wert == null) { if (da) dirty.set(k, { seite, selector, art, del: true }); else dirty.delete(k); }
        else if (da && da.wert === wert) dirty.delete(k);
        else dirty.set(k, { seite, selector, art, wert, orig: orig == null ? null : orig });
    }
    const sel = e => SC.selectorFor(e);
    const istNeu = e => !!(e && e.dataset && e.dataset.neu);

    function originalVon(e) {
        const s = sel(e);
        if (!original.has(s)) {
            const db = art => (SC.byKey.get(SC.scopeOf(e) + "|" + s + "|" + art) || {}).orig;
            const oder = (a, b) => a == null ? b : a;
            original.set(s, {
                html: SC.isTextEl(e) ? oder(db("text"), e.innerHTML) : null,
                src: e.tagName === "IMG" ? oder(db("bild"), SC.bildWert(e)) : null,
                href: e.tagName === "A" ? oder(db("link"), e.getAttribute("href") || "") : null
            });
        }
        return original.get(s);
    }
    // Kompletter Zustand eines Elements – Grundlage für Rückgängig
    function zustand(e) {
        const st = SC.stile.get(sel(e)), z = { stil: st ? kopie(st.wert) : null };
        if (istNeu(e)) { z.neu = kopie(SC.neue.get(e.dataset.neu).wert); return z; }
        z.html = SC.isTextEl(e) ? e.innerHTML : null;
        z.src = e.tagName === "IMG" ? SC.bildWert(e) : null;
        z.href = e.tagName === "A" ? e.getAttribute("href") : null;
        z.hide = e.classList.contains("sc-hidden-preview");
        return z;
    }
    function putzen(w) {
        const o = {};
        ["d", "m", "a"].forEach(t => {
            const x = Object.fromEntries(Object.entries((w || {})[t] || {}).filter(([, v]) => v !== "" && v != null && v !== false));
            if (t !== "a" && x.x === 0) delete x.x; if (t !== "a" && x.y === 0) delete x.y; if (t !== "a" && x.r === 0) delete x.r;
            if (Object.keys(x).length) o[t] = x;
        });
        return Object.keys(o).length ? o : null;
    }
    function setzeStil(e, w) {
        const s = sel(e), seite = SC.scopeOf(e); w = putzen(w);
        if (w) SC.stile.set(s, { seite, wert: w, sig: istNeu(e) ? "" : SC.signatur(e) }); else SC.stile.delete(s);
        merke(seite, "@stil|" + s, "text", w && JSON.stringify(w), istNeu(e) ? "" : SC.signatur(e));
        SC.rendern();
    }
    function setzeZustand(e, z) {
        const s = sel(e), seite = SC.scopeOf(e);
        if (JSON.stringify(z.stil) !== JSON.stringify((SC.stile.get(s) || {}).wert || null)) setzeStil(e, z.stil);
        if (istNeu(e)) {
            SC.neue.set(e.dataset.neu, { seite, wert: kopie(z.neu) }); SC.neuFuellen(e, z.neu);
            merke(seite, "@neu|" + e.dataset.neu, "text", JSON.stringify(z.neu)); return;
        }
        const o = originalVon(e);
        if (z.html != null) {
            if (e.innerHTML !== z.html) e.innerHTML = z.html;
            merke(seite, s, "text", SC.norm(z.html) === SC.norm(o.html) ? null : SC.sanitize(z.html), o.html);
        }
        if (z.src != null) { if (SC.bildWert(e) !== z.src) SC.setzeBild(e, z.src); merke(seite, s, "bild", z.src === o.src ? null : z.src, o.src); }
        if (z.href != null) { e.setAttribute("href", z.href); merke(seite, s, "link", z.href === o.href ? null : z.href, o.href); }
        e.classList.toggle("sc-hidden-preview", !!z.hide);
        if (z.hide && !document.getElementById("sc-style")) { const st = document.createElement("style"); st.id = "sc-style"; st.textContent = ".sc-hidden-preview{opacity:.3!important;outline:2px dashed #c0392b!important}"; document.head.appendChild(st); }
        merke(seite, s, "hide", z.hide ? "1" : null, SC.kennung(e));
    }
    function schritt(tun, zurueckTun) { zurueck.push({ tun, zurueckTun }); if (zurueck.length > 200) zurueck.shift(); vor.length = 0; stand(); }
    // Element ändern und als einen Schritt merken
    function aendern(e, f) {
        originalVon(e);
        const a = zustand(e); f(); fertig(e, a);
    }
    function fertig(e, a) {
        const b = zustand(e);
        setzeZustand(e, b);
        if (JSON.stringify(a) !== JSON.stringify(b)) schritt(() => { setzeZustand(e, b); waehlen(e); }, () => { setzeZustand(e, a); waehlen(e); });
        stand(); tafel(); rahmen();
    }
    function undo() { schreibEnde(); const s = zurueck.pop(); if (!s) return; s.zurueckTun(); vor.push(s); stand(); tafel(); rahmen(); }
    function redo() { schreibEnde(); const s = vor.pop(); if (!s) return; s.tun(); zurueck.push(s); stand(); tafel(); rahmen(); }

    const stilVon = e => kopie((SC.stile.get(sel(e)) || {}).wert) || {};
    const teil = (e, t) => (stilVon(e)[t] || {});
    // Werte live setzen (ohne Rückgängig-Schritt)
    function live(e, t, werte) {
        const w = stilVon(e); w[t] = Object.assign({}, w[t], werte);
        const cs = getComputedStyle(e);
        if (t !== "a" && cs.display === "inline" && e.tagName !== "IMG") (w.a = w.a || {}).ib = 1;
        if (t === "a" && "z" in werte && cs.position === "static") w.a.rel = 1;
        setzeStil(e, w);
    }

    /* ================= Auswählen ================= */
    function treffer(t) {
        if (!t || t === host || !t.closest || t.closest(NIE)) return null;
        const block = t.closest("sc-block"); if (block) return block;
        let n = t, s;
        while ((s = n.closest(SC.SKIP))) { n = s; if (!n.parentElement || !n.parentElement.closest(SC.SKIP)) break; n = n.parentElement; }
        while (n.parentElement && SC.isTextEl(n.parentElement)) n = n.parentElement;      // fett/kursiv -> ganzer Text
        while (n && !SC.wege.has(n)) n = n.parentElement;
        return !n || ["BODY", "HTML", "MAIN"].includes(n.tagName) ? null : n;
    }
    const einzeln = e => istNeu(e) || e.tagName === "IMG" || SC.isTextEl(e) || SC.isSkipped(e);
    function waehlen(e) {
        if (e !== schreibt) schreibEnde();
        gewaehlt = e && e.isConnected ? e : null;
        if (gewaehlt) originalVon(gewaehlt);
        stand(); tafel(); rahmen();
    }
    function setzeRahmen(r, e) {
        if (!e || !e.isConnected) { r.style.display = "none"; return; }
        const b = e.getBoundingClientRect(), w = +(teil(e, geraet()).r || 0);
        const cx = b.left + b.width / 2, cy = b.top + b.height / 2, bw = w ? e.offsetWidth : b.width, bh = w ? e.offsetHeight : b.height;
        r.style.cssText = `display:block;left:${cx - bw / 2}px;top:${cy - bh / 2}px;width:${bw}px;height:${bh}px;transform:rotate(${w}deg)`;
    }
    function rahmen() { setzeRahmen($("wahl"), gewaehlt); setzeRahmen($("hover"), unterMaus && unterMaus !== gewaehlt && !schreibt ? unterMaus : null); $("wahl").classList.toggle("schreibt", !!schreibt); }

    /* ================= Text schreiben ================= */
    function schreibStart(e) {
        const ziel = istNeu(e) ? e.firstElementChild : e;
        if (!ziel || (!istNeu(e) && (!SC.isTextEl(e) || SC.isSkipped(e))) || (istNeu(e) && !["text", "titel", "knopf"].includes(e.dataset.typ))) return;
        schreibEnde();
        waehlen(e); schreibt = e; e.__vorher = zustand(e);
        ziel.setAttribute("contenteditable", "true"); ziel.focus();
        const r = document.createRange(); r.selectNodeContents(ziel); const g = getSelection(); g.removeAllRanges(); g.addRange(r);
        tafel(); rahmen();
    }
    function schreibEnde() {
        const e = schreibt; if (!e) return; schreibt = null; linkImText = null;
        const ziel = istNeu(e) ? e.firstElementChild : e;
        ziel.removeAttribute("contenteditable"); ziel.blur();
        if (istNeu(e)) SC.neue.get(e.dataset.neu).wert.html = SC.sanitize(ziel.innerHTML);
        const a = e.__vorher; delete e.__vorher;
        fertig(e, a);
    }

    /* ================= Verschieben, Größe, Drehen ================= */
    let zug = null;
    const mitte = e => { const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2 + scrollX, y: b.top + b.height / 2 + scrollY }; };
    // Element so verschieben, dass seine Mitte auf (x, y) liegt
    function mitteAuf(e, x, y) {
        const g = geraet(), t = teil(e, g), m = mitte(e);
        const dx = Math.round(x - m.x), dy = Math.round(y - m.y);
        if (dx || dy) live(e, g, { x: (t.x || 0) + dx, y: (t.y || 0) + dy });
    }
    function zugStart(ev, e, art) {
        const t = teil(e, geraet()), b = e.getBoundingClientRect(), inline = getComputedStyle(e).display === "inline";
        zug = { e, art, x: ev.clientX + scrollX, y: ev.clientY + scrollY, t, w: inline ? b.width : e.offsetWidth, h: inline ? b.height : e.offsetHeight,
            m: mitte(e), rect: { l: b.left + scrollX, t: b.top + scrollY, w: b.width, h: b.height }, vorher: null, linien: null };
    }
    function hilfslinien(e) {
        const X = [], Y = [], p = e.parentElement;
        const dazu = b => { X.push(b.left + scrollX, b.left + b.width / 2 + scrollX, b.right + scrollX); Y.push(b.top + scrollY, b.top + b.height / 2 + scrollY, b.bottom + scrollY); };
        X.push(document.documentElement.clientWidth / 2 + scrollX);
        if (p) { dazu(p.getBoundingClientRect()); [...p.children].slice(0, 40).forEach(c => { if (c !== e) { const b = c.getBoundingClientRect(); if (b.width && b.height) dazu(b); } }); }
        return { X, Y };
    }
    function einrasten(start, laenge, d, liste) {
        let best = null;
        [0, laenge / 2, laenge].forEach(o => liste.forEach(v => { const f = v - (start + d + o); if (Math.abs(f) < 6 && (!best || Math.abs(f) < Math.abs(best.f))) best = { f, v }; }));
        return best;
    }
    function zeigeLinien(x, y) {
        $("lx").style.cssText = x == null ? "" : `display:block;left:${x - scrollX}px;top:0;width:1px;height:100vh`;
        $("ly").style.cssText = y == null ? "" : `display:block;top:${y - scrollY}px;left:0;height:1px;width:100vw`;
    }
    function zugWeiter(ev) {
        const z = zug, e = z.e, g = geraet();
        let dx = ev.clientX + scrollX - z.x, dy = ev.clientY + scrollY - z.y;
        if (!z.vorher) {
            if (Math.hypot(dx, dy) < 4) return;
            z.vorher = zustand(e); if (z.art === "move") z.linien = hilfslinien(e);
        }
        if (z.art === "move") {
            if (ev.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
            let sx = null, sy = null;
            if (!ev.altKey) { sx = einrasten(z.rect.l, z.rect.w, dx, z.linien.X); sy = einrasten(z.rect.t, z.rect.h, dy, z.linien.Y); if (sx) dx += sx.f; if (sy) dy += sy.f; }
            zeigeLinien(sx && sx.v, sy && sy.v);
            live(e, g, { x: Math.round((z.t.x || 0) + dx), y: Math.round((z.t.y || 0) + dy) });
        } else if (z.art === "r") {
            let w = Math.atan2(ev.clientY + scrollY - z.m.y, ev.clientX + scrollX - z.m.x) * 180 / Math.PI + 90;
            w = ((Math.round(w) + 540) % 360) - 180;
            [-180, -135, -90, -45, 0, 45, 90, 135, 180].forEach(v => { if (!ev.altKey && Math.abs(w - v) < 4) w = v; });
            live(e, g, { r: w });
        } else {
            const rad = (z.t.r || 0) * Math.PI / 180, c = Math.cos(rad), s = Math.sin(rad);
            const lx = dx * c + dy * s, ly = -dx * s + dy * c;                       // Mausweg im gedrehten Element
            const hx = z.art.includes("e") ? 1 : z.art.includes("w") ? -1 : 0, hy = z.art.includes("s") ? 1 : z.art.includes("n") ? -1 : 0;
            let w = Math.max(8, z.w + hx * lx), h = Math.max(2, z.h + hy * ly);
            const bild = e.tagName === "IMG" || e.dataset.typ === "bild";
            if (hx && hy && bild !== ev.shiftKey) { if (Math.abs(lx) > Math.abs(ly)) h = w * z.h / z.w; else w = h * z.w / z.h; } // Ecke: Bilder behalten das Seitenverhältnis
            const neu = {}; if (hx) neu.w = Math.round(w); if (hy) neu.h = Math.round(h);
            live(e, g, neu);
            const mx = hx * ((hx ? neu.w : z.w) - z.w) / 2, my = hy * ((hy ? neu.h : z.h) - z.h) / 2;
            const breite = mx * c - my * s, hoehe = mx * s + my * c;
            // Gegenüberliegende Kante bleibt stehen
            const jetzt = mitte(e), extraY = hy ? 0 : (e.offsetHeight - z.h) / 2;
            mitteAuf(e, hx || hy ? z.m.x + breite : jetzt.x, z.m.y + hoehe + extraY);
        }
        rahmen();
    }
    function zugEnde() {
        const z = zug; zug = null; zeigeLinien();
        if (z && z.vorher) { fertig(z.e, z.vorher); abgeschnitten(z.e); return true; }
        return false;
    }
    function abgeschnitten(e) {
        const b = e.getBoundingClientRect();
        for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) {
            if (getComputedStyle(p).overflow.includes("hidden")) {
                const q = p.getBoundingClientRect();
                if (b.left < q.left - 2 || b.right > q.right + 2 || b.top < q.top - 2 || b.bottom > q.bottom + 2) return msg("Teile liegen außerhalb des Bereichs und werden abgeschnitten. Mit „↑ Bereich“ den ganzen Bereich ändern.", true);
            }
        }
    }

    /* ================= Neue Elemente, Reihenfolge ================= */
    function neuesElement(typ, vorlage) {
        const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
        let ref = gewaehlt || treffer(document.elementFromPoint(innerWidth / 3, innerHeight / 2));
        if (ref && ref.closest(".navbar,.footer")) ref = null;
        while (ref && ref.parentElement !== document.body && (getComputedStyle(ref.parentElement).display !== "block" || ref.parentElement.closest("a,button,label,.slider-track") || !SC.wege.has(ref.parentElement))) ref = ref.parentElement;
        if (!ref) ref = document.querySelector("main > :last-child, body > section, body > div:not(#seiten-editor)");
        if (!ref || !SC.wege.has(ref) || !SC.wege.has(ref.parentElement)) return msg("Bitte erst einen Bereich der Seite anklicken.", true);
        const wert = vorlage ? Object.assign(kopie(vorlage.neu), { nach: sel(ref) , host: sel(ref.parentElement) }) :
            { typ, html: { text: "Neuer Text – doppelklicken zum Schreiben.", titel: "Neue Überschrift", knopf: "Mehr erfahren" }[typ] || "", href: typ === "knopf" ? "index.html#events" : "", src: typ === "bild" ? "Logo.png" : "", alt: "", host: sel(ref.parentElement), nach: sel(ref) };
        const stil = vorlage ? kopie(vorlage.stil) : {
            knopf: { a: { bg: "#D7EC2D", fg: "#000000", rad: 50 }, d: { pad: 14 }, m: { pad: 14 } },
            form: { a: { bg: "#D7EC2D", form: "kreis" } }, linie: { a: { bg: "#D7EC2D" } }, bild: { a: { rad: 16 } }
        }[typ] || null;
        if (vorlage && stil && stil[geraet()]) { stil[geraet()].x = (stil[geraet()].x || 0) + 20; stil[geraet()].y = (stil[geraet()].y || 0) + 20; }
        const rein = () => {
            SC.neue.set(id, { seite: SC.PAGE, wert: kopie(wert) }); SC.rendern();
            const b = SC.finde(SC.neuSel(id)); if (!b) return;
            setzeZustand(b, { neu: wert, stil }); setzeStil(b, stil); waehlen(b);
            b.scrollIntoView({ block: "nearest" });
        };
        rein(); schritt(rein, () => neuWeg(id));
    }
    function neuWeg(id) {
        const s = SC.neuSel(id), b = SC.finde(s); if (gewaehlt === b) waehlen(null);
        if (b) b.remove();
        SC.neue.delete(id); SC.stile.delete(s); SC.ziele.delete(s);
        merke(SC.PAGE, "@neu|" + id, "text", null); merke(SC.PAGE, "@stil|" + s, "text", null);
        SC.rendern(); stand();
    }
    function loeschen(e) {
        if (!istNeu(e)) return aendern(e, () => { const z = zustand(e); z.hide = !z.hide; setzeZustand(e, z); });
        const id = e.dataset.neu, z = zustand(e);
        const wieder = () => { SC.neue.set(id, { seite: SC.PAGE, wert: kopie(z.neu) }); SC.rendern(); const b = SC.finde(SC.neuSel(id)); if (b) { setzeZustand(b, z); setzeStil(b, z.stil); waehlen(b); } };
        neuWeg(id); schritt(() => neuWeg(id), wieder);
    }
    const geschwister = e => [...e.parentElement.children].filter(c => SC.wege.has(c) && c.offsetParent !== null || c === e);
    function setzeReihe(p, liste, merkenNull) {
        const s = sel(p), seite = SC.scopeOf(p);
        SC.reihen.set(s, { seite, wert: liste }); SC.rendern();
        if (merkenNull) SC.reihen.delete(s);
        merke(seite, "@reihe|" + s, "text", merkenNull ? null : JSON.stringify(liste));
    }
    function umsortieren(e, richtung) {
        const p = e.parentElement, g = geschwister(e), i = g.indexOf(e), j = i + richtung;
        if (!g[j]) return msg("Weiter geht es in diesem Bereich nicht. Mit „↑ Bereich“ den ganzen Bereich wählen.", true);
        const vorher = g.map(sel), hatte = SC.reihen.has(sel(p)); [g[i], g[j]] = [g[j], g[i]]; const nachher = g.map(sel);
        const tun = () => { setzeReihe(p, nachher); waehlen(e); };
        tun(); schritt(tun, () => { setzeReihe(p, vorher, !hatte); waehlen(e); });
        e.scrollIntoView({ block: "center", behavior: "smooth" });
    }

    /* ================= Eigenschaften-Tafel ================= */
    let tafelLinks = false, tafelZu = window.innerWidth <= SC.HANDY; // am Handy erst zugeklappt
    const hex = c => { const m = /rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)/.exec(c); return !m || m[4] === "0" ? "" : "#" + [1, 2, 3].map(i => (+m[i]).toString(16).padStart(2, "0")).join(""); };
    const NAMEN = { IMG: "Bild", A: "Link", H1: "Überschrift", H2: "Überschrift", H3: "Überschrift", P: "Text", SECTION: "Bereich", HEADER: "Kopfzeile", FOOTER: "Fußzeile", UL: "Liste", LI: "Listenpunkt", BUTTON: "Button", FORM: "Formular", NAV: "Menü" };
    const TYPNAME = { text: "Text", titel: "Überschrift", knopf: "Button", bild: "Bild", form: "Form", linie: "Linie" };
    function tafel() {
        const T = $("tafel"), e = gewaehlt;
        if (T.contains(ui.activeElement) && T.__fuer === e && ui.activeElement.matches("input")) return; // beim Tippen nicht neu zeichnen
        T.classList.toggle("auf", !!e); T.classList.toggle("links", tafelLinks); if (!e) return;
        T.__fuer = e;
        const g = geraet(), L = teil(e, g), A = teil(e, "a"), cs = getComputedStyle(e), neu = istNeu(e) ? SC.neue.get(e.dataset.neu).wert : null;
        const texte = neu ? ["text", "titel", "knopf"].includes(neu.typ) : !!e.textContent.trim();
        const num = (t, k, name, ph, extra) => `<label class="f"><span>${name}</span><input type="number" data-t="${t}" data-k="${k}" value="${esc((t === "a" ? A : L)[k])}" placeholder="${esc(ph)}" ${extra || ""}></label>`;
        const farb = (k, name, jetzt) => `<div class="f breit"><span>${name}</span><input type="color" data-t="a" data-k="${k}" value="${esc(/^#/.test(A[k] || "") ? A[k] : hex(jetzt) || "#ffffff")}">
            ${k === "bg" ? `<button data-setz="bg|transparent" title="Durchsichtig">∅</button>` : ""}<button data-setz="${k}|" title="Zurück zum Original">↺</button></div>`;
        const ausw = (k, name, liste) => `<label class="f breit"><span>${name}</span><select data-t="a" data-k="${k}">${liste.map(([v, n]) => `<option value="${v}" ${String(A[k] || "") === v ? "selected" : ""}>${n}</option>`).join("")}</select></label>`;
        const a = neu && neu.typ === "knopf" ? neu.href : e.tagName === "A" ? e.getAttribute("href") : schreibt === e && linkImText ? linkImText.getAttribute("href") : null;
        const px = v => Math.round(parseFloat(v)) || 0;
        T.innerHTML = `
            <div class="kopf"><b>${esc(neu ? TYPNAME[neu.typ] : NAMEN[e.tagName] || (SC.isTextEl(e) ? "Text" : "Bereich"))}${g === "m" ? " (Handy)" : ""}</b>
                <button data-tu="seite" title="Tafel auf die andere Seite">⇆</button><button data-tu="klapp" title="Ein-/ausklappen">${tafelZu ? "▸" : "▾"}</button><button data-tu="weg" title="Auswahl aufheben">✕</button></div>
            <div class="r"><button data-tu="hoch" title="Den umgebenden Bereich wählen">↑ Bereich</button>
                ${texte && (neu || (SC.isTextEl(e) && !SC.isSkipped(e))) ? `<button data-tu="text">✎ Text</button>` : ""}
                ${(e.tagName === "IMG" && !SC.isSkipped(e)) || (neu && neu.typ === "bild") ? `<button data-tu="bild">🖼 Bild tauschen</button>` : ""}
                ${neu ? `<button data-tu="doppelt">⧉ Kopie</button>` : ""}
                <button data-tu="loeschen">${neu ? "🗑 Löschen" : e.classList.contains("sc-hidden-preview") ? "👁 Einblenden" : "🚫 Ausblenden"}</button>
                <button data-tu="reset">↺ Original</button></div>
            ${schreibt ? `<div class="r" style="margin-top:8px"><button data-fett="bold"><b>F</b></button><button data-fett="italic"><i>K</i></button><button data-fett="underline"><u>U</u></button><button class="gold" data-tu="fertig">Fertig</button></div>` : ""}
            <div ${tafelZu ? "hidden" : ""}>
            ${a != null ? `<h4>Link</h4><label class="f"><input type="text" data-link value="${esc(a)}" placeholder="https://… oder seite.html"></label>` : ""}
            ${neu && neu.typ === "bild" ? `<h4>Bildbeschreibung</h4><label class="f"><input type="text" data-alt value="${esc(neu.alt)}" placeholder="Was ist zu sehen?"></label>` : ""}
            <h4>Position & Größe ${g === "m" ? "(nur Handy)" : "(nur Computer)"}</h4>
            <div class="z">${num(g, "x", "X", 0)}${num(g, "y", "Y", 0)}${num(g, "w", "Breite", px(e.offsetWidth), 'min="4"')}${num(g, "h", "Höhe", px(e.offsetHeight), 'min="1"')}${num(g, "r", "Drehung°", 0)}${num(g, "pad", "Innen", px(cs.paddingTop), 'min="0"')}
                <label class="f breit"><span>Auf diesem Gerät ausblenden</span><input type="checkbox" data-t="${g}" data-k="weg" ${L.weg ? "checked" : ""}></label></div>
            ${texte ? `<h4>Schrift</h4><div class="z">${num(g, "fs", "Größe", px(cs.fontSize), 'min="6"')}${num("a", "lh", "Zeile", "1.6", 'step="0.1" min="0.6"')}${num("a", "ls", "Abstand", 0, 'step="0.5"')}
                <div class="f"><button data-setz="ta|left" class="${A.ta === "left" ? "an" : ""}">⇤</button><button data-setz="ta|center" class="${A.ta === "center" ? "an" : ""}">↔</button><button data-setz="ta|right" class="${A.ta === "right" ? "an" : ""}">⇥</button></div>
                ${ausw("fw", "Stärke", [["", "Original"], ["400", "Normal"], ["600", "Halbfett"], ["700", "Fett"], ["900", "Extrafett"]])}${farb("fg", "Schriftfarbe", cs.color)}</div>` : ""}
            <h4>Form & Farbe</h4><div class="z">${ausw("form", "Form", [["", "Original"], ["rechteck", "Rechteck"], ["rund", "Abgerundet"], ["pille", "Pille"], ["kreis", "Kreis / Oval"], ["dreieck", "Dreieck"], ["raute", "Raute"], ["sechseck", "Sechseck"], ["stern", "Stern"], ["schraeg", "Schräg"], ["pfeil", "Pfeil"], ["blob", "Organisch"]])}
                ${num("a", "rad", "Ecken", px(cs.borderTopLeftRadius), 'min="0"')}${num("a", "bw", "Rahmen", px(cs.borderTopWidth), 'min="0"')}${farb("bg", "Hintergrund", cs.backgroundColor)}${farb("bc", "Rahmenfarbe", cs.borderTopColor)}
                ${ausw("sch", "Schatten", [["", "Original"], ["kein", "Kein"], ["leicht", "Leicht"], ["mittel", "Mittel"], ["stark", "Stark"]])}
                <label class="f breit"><span>Deckkraft</span><input type="range" min="5" max="100" data-t="a" data-k="op" value="${esc(A.op == null ? 100 : A.op)}"></label></div>
            <h4>Anordnung</h4><div class="r"><button data-tu="rauf">Davor einordnen ↑</button><button data-tu="runter">Danach ↓</button><button data-tu="vorne">Ebene nach vorne</button><button data-tu="hinten">Nach hinten</button>
                ${neu ? `<button data-tu="frei" class="${A.frei ? "an" : ""}" title="Nimmt keinen Platz im Seitenfluss ein">Über dem Inhalt schweben</button>` : ""}</div>
            <p class="tipp">Ziehen = verschieben · Punkte = Größe · oben drehen · Doppelklick = Text/Bild ändern · Pfeiltasten = 1 px · Alt = ohne Einrasten</p></div>`;
    }
    function tafelKlick(ev) {
        const b = ev.target.closest("button"), e = gewaehlt; if (!b || !e) return;
        if (b.dataset.fett) { document.execCommand(b.dataset.fett); return; }
        if (b.dataset.setz) { const [k, v] = b.dataset.setz.split("|"); aendern(e, () => live(e, "a", { [k]: v })); return; }
        const z = +(teil(e, "a").z || 0);
        ({
            seite() { tafelLinks = !tafelLinks; tafel(); }, klapp() { tafelZu = !tafelZu; tafel(); }, weg() { waehlen(null); },
            hoch() { let p = e.parentElement; while (p && !SC.wege.has(p)) p = p.parentElement; if (!p || ["BODY", "MAIN"].includes(p.tagName)) msg("Weiter nach oben geht nicht.", true); else waehlen(p); },
            text() { schreibStart(e); }, fertig() { schreibEnde(); }, bild() { bildWaehlen(e); }, loeschen() { loeschen(e); },
            doppelt() { neuesElement(null, zustand(e)); },
            reset() {
                aendern(e, () => { const o = originalVon(e); setzeZustand(e, istNeu(e) ? { neu: zustand(e).neu, stil: null } : { stil: null, html: o.html, src: o.src, href: o.href, hide: false }); });
                msg("Zurückgesetzt.");
            },
            rauf() { umsortieren(e, -1); }, runter() { umsortieren(e, 1); },
            vorne() { aendern(e, () => live(e, "a", { z: Math.min(80, Math.max(1, z + 1)) })); }, hinten() { aendern(e, () => live(e, "a", { z: Math.max(-1, z - 1) })); },
            frei() { aendern(e, () => live(e, "a", { frei: teil(e, "a").frei ? "" : 1 })); }
        })[b.dataset.tu]?.();
    }
    let vorEingabe = null;
    function tafelEingabe(ev) {
        const i = ev.target, e = gewaehlt; if (!e) return;
        if (!vorEingabe) vorEingabe = { e, z: zustand(e) };
        if (i.dataset.k) live(e, i.dataset.t, { [i.dataset.k]: i.type === "checkbox" ? (i.checked ? 1 : "") : i.type === "number" || i.type === "range" ? (i.value === "" ? "" : +i.value) : i.value });
        else if ("link" in i.dataset) {
            const u = SC.safeUrl(i.value); i.style.outline = u ? "" : "2px solid #c0392b"; if (!u) return;
            if (istNeu(e)) { SC.neue.get(e.dataset.neu).wert.href = u; SC.neuFuellen(e, SC.neue.get(e.dataset.neu).wert); } else (e.tagName === "A" ? e : linkImText).setAttribute("href", u);
        } else if ("alt" in i.dataset) { SC.neue.get(e.dataset.neu).wert.alt = i.value; }
        rahmen();
        if (ev.type === "change" && schreibt) vorEingabe = null; // wird mit dem Text zusammen gemerkt
        else if (ev.type === "change") { const v = vorEingabe; vorEingabe = null; fertig(v.e, v.z); }
    }

    /* ================= Bilder ================= */
    function bildWaehlen(e) {
        const inp = Object.assign(document.createElement("input"), { type: "file", accept: "image/jpeg,image/png,image/webp" });
        inp.onchange = async () => {
            if (!inp.files[0]) return;
            msg("Lade Bild hoch …");
            let url;
            try { url = bildUrl(await bildHochladen("website", inp.files[0])); } // aus config.js, verkleinert große Fotos
            catch (f) { return msg("Upload fehlgeschlagen: " + klartext(f), true); }
            if (!e.isConnected) return;
            aendern(e, () => { const z = zustand(e); if (istNeu(e)) z.neu.src = url; else z.src = url; setzeZustand(e, z); });
            msg("Bild ersetzt – mit „Speichern“ übernehmen.");
        };
        inp.click();
    }

    /* ================= Speichern ================= */
    async function speichern() {
        schreibEnde();
        const list = [...dirty.entries()]; if (!list.length) return;
        $("save").disabled = true;
        const up = list.map(l => l[1]).filter(r => !r.del).map(r => ({ site: SITE, seite: r.seite, selector: r.selector, art: r.art, wert: r.wert, orig: r.orig, geaendert: new Date().toISOString() }));
        let err = null;
        if (up.length) err = (await sb.from("seiten_aenderungen").upsert(up, { onConflict: "site,seite,selector,art" })).error;
        for (const [, r] of list.filter(l => l[1].del)) {
            if (err) break;
            const d = await sb.from("seiten_aenderungen").delete().match({ site: SITE, seite: r.seite, selector: r.selector, art: r.art }).select("selector");
            err = d.error || (d.data.length ? null : { code: "42501", message: "" });
        }
        if (err) { msg("Speichern fehlgeschlagen: " + klartext(err), true); $("save").disabled = false; return; }
        list.forEach(([k, r]) => { if (r.del) SC.byKey.delete(k); else SC.byKey.set(k, r); if (dirty.get(k) === r) dirty.delete(k); });
        try { Object.keys(sessionStorage).filter(k => k.startsWith("scRows_")).forEach(k => sessionStorage.removeItem(k)); } catch (e) {}
        stand(); msg("Gespeichert – ist jetzt online.");
    }

    /* ================= Start ================= */
    function starten() {
        window.__editorBereit = true;
        $("plus").disabled = $("handy").disabled = false;
        if (geraet() === "m" && !IM_HANDY) msg("Schmales Fenster: Du bearbeitest die Handy-Ansicht.");
        window.__scDirty = () => dirty.size > 0;
        stand();
        const drin = ev => ev.target === host;                         // Klick in der Editor-Oberfläche
        const imText = ev => schreibt && schreibt.contains(ev.target);
        const durchlassen = ev => ev.target.closest && ev.target.closest(NIE + ",.nav-toggle");
        const stopp = ev => { ev.preventDefault(); ev.stopImmediatePropagation(); };

        document.addEventListener("pointerdown", ev => {
            if (drin(ev)) return;
            $("menu").classList.remove("auf");
            if (imText(ev) || durchlassen(ev) || ev.button) return;
            const t = treffer(ev.target);
            if (ui.activeElement) ui.activeElement.blur();
            // Ausgewählter Bereich: Ziehen bewegt ihn, ein Klick wählt das Element darin
            const drauf = gewaehlt && !schreibt && gewaehlt.contains(ev.target);
            const e = drauf ? gewaehlt : t;
            if (!drauf) tafelLinks = ev.clientX > innerWidth / 2;       // Tafel nie unter der Maus öffnen (Doppelklick)
            if (!drauf) waehlen(t && einzeln(t) && ev.pointerType !== "touch" ? t : null);
            if (e && (drauf || einzeln(e)) && ev.pointerType !== "touch") zugStart(ev, e, "move");
            document.__klick = t;
        }, true);
        ui.addEventListener("pointerdown", ev => {
            const h = ev.target.closest && ev.target.closest("[data-h]"); if (!h || !gewaehlt) return;
            ev.preventDefault(); h.setPointerCapture(ev.pointerId); zugStart(ev, gewaehlt, h.dataset.h);
        });
        window.addEventListener("pointermove", ev => {
            if (zug) { ev.preventDefault(); zugWeiter(ev); return; }
            const t = drin(ev) ? null : treffer(ev.target); if (t !== unterMaus) { unterMaus = t; rahmen(); }
        }, true);
        let ebenGezogen = false;
        window.addEventListener("pointerup", () => { if (zug) { ebenGezogen = zugEnde(); setTimeout(() => { ebenGezogen = false; }, 0); } }, true);
        window.addEventListener("pointercancel", () => { if (zug) zugEnde(); }, true);
        document.addEventListener("dragstart", ev => { if (!drin(ev)) ev.preventDefault(); }, true);

        document.addEventListener("click", ev => {
            if (drin(ev) || durchlassen(ev)) return;
            if (imText(ev)) { const a = ev.target.closest("a,button"); if (a) ev.preventDefault(); if (a && a !== schreibt && a.tagName === "A") { linkImText = a; tafel(); } ev.stopImmediatePropagation(); return; }
            stopp(ev);                                                  // nie navigieren, keine Seiten-Skripte auslösen
            if (!ebenGezogen && ev.detail < 2) waehlen(document.__klick || null);
        }, true);
        document.addEventListener("dblclick", ev => {
            if (drin(ev) || imText(ev) || durchlassen(ev)) return; stopp(ev);
            const t = treffer(ev.target); if (!t) return;
            if ((t.tagName === "IMG" && !SC.isSkipped(t)) || t.dataset.typ === "bild") { waehlen(t); bildWaehlen(t); } else { const a = ev.target.closest("a"); schreibStart(t); if (a && a !== t && t.contains(a)) { linkImText = a; tafel(); } }
        }, true);
        ["mousedown", "submit"].forEach(n => document.addEventListener(n, ev => { if (!drin(ev) && !imText(ev) && !durchlassen(ev)) ev.preventDefault(); }, true));

        document.addEventListener("paste", ev => { if (!imText(ev)) return; ev.preventDefault(); document.execCommand("insertText", false, ev.clipboardData.getData("text/plain")); });
        document.addEventListener("input", ev => { if (imText(ev)) rahmen(); });
        document.addEventListener("keydown", ev => {
            const strg = ev.ctrlKey || ev.metaKey, k = ev.key.toLowerCase();
            if (strg && k === "s") { ev.preventDefault(); speichern(); return; }
            if (schreibt) {
                if (ev.key === "Escape") schreibEnde();
                else if (ev.key === "Enter") { ev.preventDefault(); document.execCommand("insertLineBreak"); }
                return;
            }
            if (ui.activeElement && ui.activeElement.matches("input,select")) return;
            if (strg && k === "z") { ev.preventDefault(); ev.shiftKey ? redo() : undo(); return; }
            if (strg && k === "y") { ev.preventDefault(); redo(); return; }
            const e = gewaehlt; if (!e) return;
            const p = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
            if (p) { ev.preventDefault(); const f = ev.shiftKey ? 10 : 1, t = teil(e, geraet()); aendern(e, () => live(e, geraet(), { x: (t.x || 0) + p[0] * f, y: (t.y || 0) + p[1] * f })); }
            else if (k === "delete") { ev.preventDefault(); loeschen(e); }
            else if (k === "escape") waehlen(null);
        });

        $("tafel").addEventListener("mousedown", ev => { if (ev.target.closest("button")) ev.preventDefault(); }); // Textmarkierung behalten
        $("tafel").addEventListener("click", tafelKlick);
        $("tafel").addEventListener("input", tafelEingabe);
        $("tafel").addEventListener("change", tafelEingabe);
        $("plus").onclick = () => $("menu").classList.toggle("auf");
        $("menu").addEventListener("click", ev => { const t = ev.target.dataset.neu; if (t) { $("menu").classList.remove("auf"); schreibEnde(); neuesElement(t); } });
        $("undo").onclick = undo; $("redo").onclick = redo; $("save").onclick = speichern;

        const verlassen = () => !dirty.size || confirm("Ungespeicherte Änderungen gehen verloren. Trotzdem fortfahren?");
        $("seite").onchange = () => { if (!verlassen()) { $("seite").value = SC.PAGE; return; } dirty.clear(); location.href = $("seite").value + "?edit=1"; };
        $("exit").onclick = () => { if (verlassen()) { dirty.clear(); location.href = "admin-editor.html"; } };
        window.addEventListener("beforeunload", ev => { if (dirty.size) { ev.preventDefault(); ev.returnValue = ""; } });

        let rahmenFenster = null;
        $("handy").onclick = () => {
            schreibEnde();
            if (dirty.size) return msg("Bitte erst speichern, dann zur Handy-Ansicht wechseln.", true);
            rahmenFenster = document.createElement("iframe"); rahmenFenster.src = SC.PAGE + "?edit=1";
            $("hrahmen").appendChild(rahmenFenster); $("hrahmen").classList.add("auf");
        };
        $("hzu").onclick = () => {
            const w = rahmenFenster && rahmenFenster.contentWindow;
            if (w && w.__scDirty && w.__scDirty() && !confirm("Ungespeicherte Änderungen in der Handy-Ansicht gehen verloren. Trotzdem zurück?")) return;
            location.reload();
        };
        (function mitlaufen() { if (gewaehlt && !gewaehlt.isConnected) waehlen(null); rahmen(); requestAnimationFrame(mitlaufen); })(); // Rahmen folgt beim Scrollen
        let g = geraet(); window.addEventListener("resize", () => { stand(); if (g !== geraet()) { g = geraet(); tafel(); } });
    }
})();
