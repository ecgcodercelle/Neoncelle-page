// i18n.js — englische Version der Website (aus Spaß ;)
// Schaltet per "EN / DE"-Link im Menü zwischen Deutsch und Englisch um. Gespeichert wird die Wahl im Browser.
// Übersetzt wird alles, was im Wörterbuch unten steht. Unbekannte Texte bleiben Deutsch
// (z. B. selbst eingegebene Wochenthemen, Team-Texte). Neue Übersetzungen einfach unten ergänzen.
(function () {
    if (window.__i18n) return; window.__i18n = true;

    const KEY = "ecclesiaLang";
    const q = new URLSearchParams(location.search).get("lang");
    if (q === "en" || q === "de") {
        try { localStorage.setItem(KEY, q); } catch (e) {}
        try { const u = new URL(location.href); u.searchParams.delete("lang"); history.replaceState(null, "", u.pathname + u.search + u.hash); } catch (e) {}
    }
    let lang = "de";
    try { lang = localStorage.getItem(KEY) || "de"; } catch (e) {}

    function addSwitch() {
        const menu = document.querySelector(".nav-menu");
        if (!menu || menu.querySelector(".lang-switch-li")) return !!(menu && menu.querySelector(".lang-switch-li"));
        const li = document.createElement("li");
        li.className = "lang-switch-li";
        li.innerHTML = `<a href="#" class="lang-switch" title="${lang === "en" ? "Deutsch" : "English"}">${lang === "en" ? "DE" : "EN"}</a>`;
        li.querySelector("a").addEventListener("click", e => {
            e.preventDefault();
            try { localStorage.setItem(KEY, lang === "en" ? "de" : "en"); } catch (er) {}
            location.reload();
        });
        menu.appendChild(li);
        return true;
    }
    const sw = new MutationObserver(() => { if (addSwitch()) { /* bleibt aktiv, falls Header neu gebaut wird */ } });
    function startSwitch() { addSwitch(); sw.observe(document.body, { childList: true, subtree: true }); }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", startSwitch); else startSwitch();

    const D = {
        "Leiter Coaching": "Leader coaching", "Gemeinde Intern": "Church internal", "Kleingruppe": "Small group",
        "Beziehung - austausch - geistliches Leben": "Relationship – sharing – spiritual life",
        "Team Zeiten": "Team times", "Für Leiter & Mitarbeitende in denn dienstgruppen": "For leaders & volunteers in the ministry teams",
        "Für Leiter & Mitarbeitende in den Dienstgruppen": "For leaders & volunteers in the ministry teams",
        "Royal Rangers": "Royal Rangers", "Come In": "Come In",
        // Navigation / allgemein
        "Home": "Home", "Über uns": "About us", "Kleingruppen": "Small groups", "Predigten": "Sermons", "Predigt": "Sermon",
        "Geben": "Give", "Kontakt": "Contact", "Gemeinde": "Church", "Connect": "Connect", "Intern": "Internal",
        "Impressum": "Legal notice", "Datenschutz": "Privacy policy", "Vision": "Vision", "Team": "Team",
        "Na, neu hier?": "New here?", "Na, neu hier": "New here", "Willkommen": "Welcome",
        "Mehr erfahren": "Learn more", "Jetzt anschauen": "Watch now", "Vision entdecken": "Discover our vision",
        "Ecclesia Church Celle": "Ecclesia Church Celle",
        // Slider
        "Schön, dass du da bist. Entdecke deine Möglichkeiten.": "Great to have you here. Discover what's possible.",
        "Aktuelle Predigt": "Latest sermon", "Unsere Visionen": "Our vision",
        "Verpasse keine Predigt – hier findest du die aktuellste.": "Don't miss a sermon – find the latest one here.",
        "Erfahre mehr über das, wofür wir als Gemeinde stehen.": "Find out what we stand for as a church.",
        "Der Gottesdienst läuft gerade – schau zu oder komm vorbei!": "The service is on right now – watch or come by!",
        "Predigt ansehen": "Watch sermon", "Livestream ansehen": "Watch livestream",
        // Startseite
        "Wochenevent": "Event of the week", "Diese Woche": "This week", "Lädt...": "Loading...",
        "Kinder und Jugendliche": "Children and youth", "Jeden Freitag": "Every Friday", "Kinder & Jugendliche": "Children & Youth",
        "Für Kinder und Jugendliche ist freitags etwas dabei.": "There is something for children and teenagers every Friday.",
        "Alle Events": "All events", "Gottesdienste und Events": "Services and events", "Sonntags": "Sundays",
        "Gottesdienste & Events": "Services & Events", "Mit Lobpreis, Predigt und Gemeinschaft für Groß und Klein.": "With worship, a sermon and community for young and old.",
        "Anfahrt & Infos": "Directions & info", "Unser Team": "Our team", "Lerne die Menschen hinter Ecclesia kennen": "Get to know the people behind Ecclesia",
        "Gemeinschaft": "Community", "Finde deine Kleingruppe": "Find your small group", "Jetzt Kleingruppe finden": "Find a small group now",
        "Das will ich unterstützen": "I want to support this", "Mit PayPal geben": "Give with PayPal", "Bankdaten": "Bank details",
        "IBAN kopieren": "Copy IBAN", "Kopiert ✓": "Copied ✓", "Gottesdienst": "Service", "Kindergottesdienst": "Children's service",
        "Anbetungsabend": "Worship night", "NEON Jugendgruppe": "NEON youth group", "1x/Monat": "once a month",
        "Thema Woche 1": "Topic week 1", "Thema Woche 2": "Topic week 2", "Thema Woche 3": "Topic week 3", "Thema Woche 4": "Topic week 4",
        // Na, neu hier
        "Schön, dass du da bist!": "Great to have you here!", "Alles Wichtige und Aktuelle – auf einen Blick.": "Everything important and current – at a glance.",
        "Gottesdienst in Celle": "Service in Celle", "Zeiten & Ort": "Times & place",
        "Sonntags feiern wir gemeinsam mit Lobpreis, Predigt und Gemeinschaft – für Groß und Klein. Hier findest du Zeiten und Ort.":
            "On Sundays we celebrate together with worship, a sermon and community – for young and old. Find times and place here.",
        "Kleingruppe": "Small group", "Kleingruppe finden": "Find a small group",
        "Der einfachste Weg, andere kennenzulernen und im Glauben zu wachsen.": "The easiest way to meet others and grow in faith.",
        "Jetzt finden": "Find now", "Café Come In": "Café Come In",
        "Jeden ersten Samstag im Monat ab 15:30 Uhr – komm einfach vorbei, auf einen Kaffee und ein gutes Gespräch.":
            "Every first Saturday of the month from 3:30 pm – just drop by for a coffee and a good conversation.",
        "Predigten nachschauen": "Watch sermons", "Etwas verpasst? In der Mediathek findest du alle Predigten zum Nachschauen.": "Missed something? In the media library you can watch all sermons.",
        "Zur Mediathek": "To the media library", "Weitere Ansagen aus dem Gottesdienst": "More announcements from the service",
        "Thema der Woche": "Topic of the week", "Weitere allgemeine Infos für dich": "More general info for you", "Wer wir sind": "Who we are",
        "Anfahrt": "Directions", "YouTube-Kanal": "YouTube channel", "Angebote für Kinder & Familien": "Offers for children & families",
        "Eltern-Kind-Raum": "Parent-and-child room", "Unser Team": "Our team",
        // Mediathek
        "Hier findest du alle Predigten und Videos unserer Gottesdienste.": "Here you'll find all sermons and videos from our services.",
        "Videos durchsuchen...": "Search videos...", "Videos durchsuchen": "Search videos", "Predigtreihen": "Sermon series", "Alle": "All",
        "Lade Videos vom YouTube-Kanal…": "Loading videos from the YouTube channel…", "Mehr Videos laden": "Load more videos",
        "Keine Videos gefunden": "No videos found", "Versuche einen anderen Suchbegriff.": "Try a different search term.",
        // Kontakt
        "Wir sind für dich da": "We're here for you", "Kontakt & Gebet": "Contact & Prayer",
        "Schreib uns eine Nachricht oder teile uns ein Gebetsanliegen mit. Wir melden uns und beten gern für dich.": "Send us a message or share a prayer request. We'll get back to you and gladly pray for you.",
        "Gebetsanliegen": "Prayer request", "Schreib uns": "Write to us", "Fragen, Anregungen oder einfach Hallo sagen – wir freuen uns auf deine Nachricht.": "Questions, suggestions or just say hello – we look forward to your message.",
        "Pflichtfeld – ohne diese Angabe können wir deine Nachricht nicht abschicken.": "Required field – we can't send your message without this.",
        "Dein Name *": "Your name *", "Vor- und Nachname": "First and last name", "E-Mail *": "Email *", "(für unsere Antwort)": "(for our reply)",
        "name@beispiel.de": "name@example.com", "Deine Nachricht *": "Your message *", "Wie können wir dir helfen?": "How can we help you?",
        "Ich bin einverstanden, dass meine Angaben zur Beantwortung meiner Anfrage verwendet werden. *": "I agree that my details may be used to answer my request. *",
        "Nachricht senden": "Send message", "Wofür dürfen wir beten?": "What may we pray for?",
        "Du entscheidest, wer dein Anliegen erfährt. Du kannst es auch ganz ohne Namen schicken.": "You decide who hears your request. You can also send it without a name.",
        "Dein Name": "Your name", "(gern auch leer lassen)": "(feel free to leave empty)", "Optional": "Optional",
        "Dein Gebetsanliegen *": "Your prayer request *", "Wie sollen wir damit umgehen?": "How should we handle it?",
        "Nur das Gebetsteam darf es wissen": "Only the prayer team may know", "Darf im Gottesdienst ohne Namen genannt werden": "May be mentioned in the service without a name",
        "E-Mail für eine Rückmeldung": "Email for a reply", "(optional)": "(optional)",
        "Ich bin einverstanden, dass meine Angaben für das Gebet verwendet werden. *": "I agree that my details may be used for prayer. *",
        "Gebetsanliegen senden": "Send prayer request",
        // Team
        "Diese Menschen sind für dich da – im Gottesdienst, in den Gruppen und im Alltag.": "These people are here for you – in the service, in the groups and in everyday life.",
        "Team wird geladen …": "Loading team …", "Hier stellt sich bald unser Team vor.": "Our team will be introduced here soon.",
        // Video
        "← ZURÜCK": "← BACK", "MEDIATHEK": "MEDIA LIBRARY", "Video wird geladen…": "Loading video…", "NOTIZEN": "NOTES", "Meine Notizen": "My notes",
        "Fett": "Bold", "Kursiv": "Italic", "Überschrift": "Heading", "Normaler Text": "Normal text", "Aufzählung": "Bullet list", "Nummerierte Liste": "Numbered list",
        "Links": "Left", "Zentriert": "Centered", "Rechts": "Right", "Schrift kleiner": "Smaller text", "Schrift größer": "Larger text",
        "Rückgängig": "Undo", "Wiederholen": "Redo", "Schreibe hier deine Notizen zur Predigt…": "Write your notes on the sermon here…",
        "Automatisch gespeichert": "Saved automatically", "↓ NOTIZEN HERUNTERLADEN": "↓ DOWNLOAD NOTES", "VIDEO": "VIDEO",
        "VIDEO AUF YOUTUBE ÖFFNEN ↗": "OPEN VIDEO ON YOUTUBE ↗", "Vollbild mit Notizen": "Fullscreen with notes", "⛶ Vollbild mit Notizen": "⛶ Fullscreen with notes",
        "Predigt & Notizen": "Sermon & notes", "Schließen ✕": "Close ✕",
        // Live / Countdown
        "Gerade jetzt": "Right now", "Wir sind live – schau zu oder komm vorbei!": "We're live – watch or come by!",
        "Nächster Livestream": "Next livestream", "Königsberger Str. 47, Celle · oder bequem von zu Hause": "Königsberger Str. 47, Celle · or comfortably from home",
        // Cookies
        "Wir respektieren deine Privatsphäre": "We respect your privacy",
        "Wir nutzen technisch notwendige Speicherung (z. B. für deine Notizen) und binden Inhalte von YouTube und Google Maps ein. Dabei können Daten an diese Anbieter übertragen werden. Du entscheidest, was du zulässt.":
            "We use technically necessary storage (e.g. for your notes) and embed content from YouTube and Google Maps. Data may be transferred to these providers. You decide what to allow.",
        "Alle akzeptieren": "Accept all", "Nur notwendige": "Necessary only",
        // Team-/Gottesdienst-Standard
        "Gemeinde": "Church"
    };

    window.__i18nDict = D; // für die Admin-Seite "Übersetzung"
    if (lang !== "en" || window.__i18nNoApply) return;
    document.documentElement.lang = "en";

    const WD = { Montag: "Monday", Dienstag: "Tuesday", Mittwoch: "Wednesday", Donnerstag: "Thursday", Freitag: "Friday", Samstag: "Saturday", Sonntag: "Sunday" };
    const MON = { Januar: "January", Februar: "February", "März": "March", April: "April", Mai: "May", Juni: "June", Juli: "July", August: "August",
        September: "September", Oktober: "October", November: "November", Dezember: "December" };
    const wdRe = Object.keys(WD).join("|"), monRe = Object.keys(MON).join("|");

    function uhr(h, m) { const H = +h; return (H % 12 || 12) + ":" + m + (H >= 12 ? " pm" : " am"); }

    // Texte mit Variablen
    const R = [
        [/^Jetzt live: (.*)$/s, (m, t) => "Live now: " + t],
        [/^(.*) – wir sind live!$/s, (m, t) => t + " – we're live!"],
        [/^(Heute|Morgen), (\d\d):(\d\d) Uhr$/, (m, d, h, mi) => (d === "Heute" ? "Today" : "Tomorrow") + ", " + uhr(h, mi)],
        [new RegExp("^(" + wdRe + "), (\\d\\d):(\\d\\d) Uhr · Königsberger Str\\. 47, Celle$"), (m, d, h, mi) => WD[d] + ", " + uhr(h, mi) + " · Königsberger Str. 47, Celle"],
        [new RegExp("^(" + wdRe + "), (\\d{1,2})\\. (" + monRe + "), (\\d\\d):(\\d\\d) Uhr$"), (m, d, day, mon, h, mi) => WD[d] + ", " + MON[mon] + " " + day + ", " + uhr(h, mi)],
        [/^(\d+) Tg (\d\d:\d\d:\d\d)$/, (m, d, t) => d + " d " + t],
        [/^Mehr Videos laden \((\d+) weitere\)$/, (m, n) => "Load more videos (" + n + " more)"],
        [/^(\d+) ungespeicherte/, null],
        [/^(\d\d):(\d\d)$/, null]
    ].filter(r => r[1]);

    let LC = null, LCn = 0;
    const nk = t => t.toLowerCase().replace(/[–—‐-]/g, "-").replace(/\s*-\s*/g, " - ").replace(/\s+/g, " ").trim();
    function tr(s) {
        const key = s.replace(/\s+/g, " ").trim();
        if (!key) return s;
        let out = D[key];
        if (out === undefined) { // Groß-/Kleinschreibung, Gedankenstriche und Leerzeichen großzügig behandeln
            const k2 = nk(key);
            if (!LC || LCn !== Object.keys(D).length) { LC = {}; Object.keys(D).forEach(k => { LC[nk(k)] = D[k]; }); LCn = Object.keys(D).length; }
            out = LC[k2];
        }
        if (out === undefined) for (const [re, fn] of R) { if (re.test(key)) { out = key.replace(re, fn); break; } }
        if (out === undefined) return s;
        const lead = s.match(/^\s*/)[0], trail = s.match(/\s*$/)[0];
        return lead + out + trail;
    }

    const ATTR = ["alt", "placeholder", "title", "aria-label", "data-placeholder"];
    function nodeTr(root) {
        if (root.nodeType === 3) {
            const p = root.parentNode && root.parentNode.nodeName;
            if (p === "SCRIPT" || p === "STYLE" || p === "TEXTAREA") return;
            const n = tr(root.nodeValue); if (n !== root.nodeValue) root.nodeValue = n;
            return;
        }
        if (root.nodeType !== 1 || ["SCRIPT", "STYLE"].includes(root.nodeName)) return;
        if (root.isContentEditable && root.id === "notes-editor") return; // eigene Notizen nie anfassen
        ATTR.forEach(a => { if (root.hasAttribute(a)) { const v = root.getAttribute(a), n = tr(v); if (n !== v) root.setAttribute(a, n); } });
        root.childNodes.forEach(nodeTr);
    }

    function all() { nodeTr(document.body); if (document.title) document.title = document.title.split(" — ").map(tr).join(" — "); }
    const obs = new MutationObserver(muts => {
        obs.disconnect();
        muts.forEach(m => {
            if (m.type === "childList") m.addedNodes.forEach(nodeTr);
            else if (m.type === "characterData") nodeTr(m.target);
            else if (m.type === "attributes") nodeTr(m.target);
        });
        obs.observe(document.body, cfg);
    });
    const cfg = { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR };
    function start() { all(); obs.observe(document.body, cfg); }

    // Eigene Übersetzungen aus dem Admin laden (überschreiben das eingebaute Wörterbuch)
    function eigene() {
        const SB_URL = "https://akddwqnuhnpkykfbbxgl.supabase.co", SB_KEY = "sb_publishable_G92WbHSoWK8mkx4_ed-nTw_3fSlaN2z";
        const CK = "ecclesiaI18nCustom";
        try { const c = JSON.parse(sessionStorage.getItem(CK) || "null"); if (c && Date.now() - c.t < 600000) return Promise.resolve(c.v); } catch (e) {}
        return fetch(`${SB_URL}/rest/v1/uebersetzungen?select=de,en`, { headers: { apikey: SB_KEY, Authorization: "Bearer " + SB_KEY } })
            .then(r => r.ok ? r.json() : [])
            .then(v => { try { sessionStorage.setItem(CK, JSON.stringify({ t: Date.now(), v })); } catch (e) {} return v; })
            .catch(() => []);
    }
    const warte = Promise.race([eigene(), new Promise(r => setTimeout(() => r([]), 1500))]);
    warte.then(list => {
        (list || []).forEach(r => { if (r.de && r.en) D[r.de.replace(/\s+/g, " ").trim()] = r.en; });
        if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
    });
})();
