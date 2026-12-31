// content-store.js
// Zentrale Datenschicht für Wochenevents / Freitags-Events / Gottesdienste.
// Speicherung im localStorage des Browsers (KEIN Server nötig) --
// d.h. Änderungen im Admin-Panel sind nur in DIESEM Browser sichtbar,
// nicht automatisch bei allen Website-Besuchern.

const STORAGE_KEY = "ecclesiaContent";

const DEFAULT_CONTENT = {
    wochenEvents: [
        { title: "Thema Woche 1", description: "Hier steht die Beschreibung für das Thema der ersten Woche des Monats." },
        { title: "Thema Woche 2", description: "Hier steht die Beschreibung für das Thema der zweiten Woche des Monats." },
        { title: "Thema Woche 3", description: "Hier steht die Beschreibung für das Thema der dritten Woche des Monats." },
        { title: "Thema Woche 4", description: "Hier steht die Beschreibung für das Thema der vierten Woche des Monats." }
    ],
    weekColors: ["#e2be5a", "#4a7c8c", "#a4553f", "#5b7a52"],
    freitagsEvents: [
        { name: "NEON Jugendgruppe", time: "19:00", icon: "icon-neon.png" },
        { name: "Royal Rangers", time: "17:30", icon: "icon-royalranger.png" },
        { name: "Come In", time: "18:00", icon: "icon-comein.png" }
    ],
    gottesdienste: [
        { name: "Gottesdienst", time: "10:00" },
        { name: "Kindergottesdienst", time: "10:00" },
        { name: "Anbetungsabend", time: "1x/Monat" }
    ]
};

function loadContent() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            return {
                wochenEvents: parsed.wochenEvents || DEFAULT_CONTENT.wochenEvents,
                weekColors: parsed.weekColors || DEFAULT_CONTENT.weekColors,
                freitagsEvents: parsed.freitagsEvents || DEFAULT_CONTENT.freitagsEvents,
                gottesdienste: parsed.gottesdienste || DEFAULT_CONTENT.gottesdienste
            };
        }
    } catch (e) {
        console.warn("Konnte gespeicherte Inhalte nicht lesen, nutze Standardwerte.", e);
    }
    return DEFAULT_CONTENT;
}

function saveContentData(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

// Liefert das Wochenthema (Titel + Beschreibung) passend zur aktuellen Woche (Zählung ab dem ersten Montag des Jahres, 4er-Rhythmus)
function getCurrentWeekEvent(data) {
    const events = data.wochenEvents || [];
    if (!events.length) return { title: "", description: "" };
    const index = getCurrentWeekSlot() % events.length;
    return events[index] || { title: "", description: "" };
}

// Die Wochen zählen ab dem ersten Montag des Jahres und wiederholen sich im 4er-Rhythmus
// (1. Montag = Woche 1, nächster Montag = Woche 2 ... nach Woche 4 wieder Woche 1).
// Tage vor dem ersten Montag gehören noch zum Zyklus des Vorjahres.
function getCurrentWeekSlot() {
    const now = new Date();
    const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    const firstMonday = year => {
        const d = new Date(Date.UTC(year, 0, 1));
        const add = (8 - d.getUTCDay()) % 7; // Tage bis Montag (0 wenn der 1.1. ein Montag ist)
        return Date.UTC(year, 0, 1 + add);
    };
    let start = firstMonday(now.getFullYear());
    if (today < start) start = firstMonday(now.getFullYear() - 1);
    const weeks = Math.floor((today - start) / (7 * 86400000));
    return weeks % 4;
}

// Liefert die Akzentfarbe für eine Woche (1-4) - aus den gespeicherten Daten, sonst Standardfarbe
function getWeekColor(data, slot) {
    const colors = (data && data.weekColors) || DEFAULT_CONTENT.weekColors;
    return colors[slot] || DEFAULT_CONTENT.weekColors[slot];
}

// ---------------------------------------------------------------------
// Inhalte vom Server (Supabase, Tabelle seiten_inhalte) holen.
// Gepflegt wird das im Admin (admin.html). Ohne Server / bei Fehlern bleibt alles wie bisher.
// ---------------------------------------------------------------------
(function () {
    const CS_URL = "https://akddwqnuhnpkykfbbxgl.supabase.co";
    const CS_KEY = "sb_publishable_G92WbHSoWK8mkx4_ed-nTw_3fSlaN2z";

    async function syncContentFromServer() {
        try {
            const res = await fetch(`${CS_URL}/rest/v1/seiten_inhalte?id=eq.startseite&select=daten`, {
                headers: { apikey: CS_KEY, Authorization: "Bearer " + CS_KEY }
            });
            if (!res.ok) return;
            const rows = await res.json();
            const d = rows[0] && rows[0].daten;
            if (!d || !Array.isArray(d.wochenEvents) || !Array.isArray(d.freitagsEvents) || !Array.isArray(d.gottesdienste)) return;
            const neu = JSON.stringify(d);
            if (localStorage.getItem(STORAGE_KEY) === neu) return;
            localStorage.setItem(STORAGE_KEY, neu);
            if (typeof renderDynamicContent === "function") renderDynamicContent();
        } catch (e) { /* offline -> gespeicherte Werte */ }
    }
    window.syncContentFromServer = syncContentFromServer;
    syncContentFromServer();
})();
