// NEON CELLE — Sperre bis Weihnachten (Datum und Vorschau-Code nur hier ändern)
// Mit data-sperren eingebunden: Seite ist bis START nicht erreichbar.
const SPERRE = (function () {
    // Öffnungszeitpunkt (deutsche Winterzeit)
    const START = new Date("2026-12-24T00:00:00+01:00").getTime();
    // SHA-256 vom Vorschau-Code (der Code selbst steht nicht im Quelltext)
    const VORSCHAU_HASH = "006c2b0e8f773babfece7682b65ae6f749796566fc7fd24e89089a915c7d73d9";

    async function istVorschau() {
        let code = new URLSearchParams(location.search).get("vorschau");
        // Im selben Tab gemerkt, damit man sich mit der Vorschau weiterklicken kann
        try { code = code || sessionStorage.getItem("vorschau"); } catch (e) {}
        if (!code || !window.crypto || !crypto.subtle) return false;
        const roh = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code));
        const ok = Array.from(new Uint8Array(roh), b => b.toString(16).padStart(2, "0")).join("") === VORSCHAU_HASH;
        if (ok) { try { sessionStorage.setItem("vorschau", code); } catch (e) {} }
        return ok;
    }

    if (document.currentScript.hasAttribute("data-sperren") && Date.now() < START) {
        const seite = document.documentElement;
        seite.style.visibility = "hidden"; // nichts zeigen, bis geprüft ist
        const weg = () => location.replace("weihnachten.html");
        istVorschau().then(ok => { if (ok) seite.style.visibility = ""; else weg(); }).catch(weg);
    }

    return { START, istVorschau };
})();
