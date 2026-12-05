// NEON CELLE — Weihnachtsseite: gesperrt bis zum Stichtag
(function () {
    const sperre = document.getElementById("sperre");
    let timer = null;

    function oeffnen() {
        clearInterval(timer);
        sperre.hidden = true;
        document.body.appendChild(document.getElementById("inhalt").content.cloneNode(true));
        if (typeof texteAnwenden === "function") texteAnwenden();
    }

    function ticken() {
        const rest = SPERRE.START - Date.now();
        if (rest <= 0) { oeffnen(); return false; }
        const s = Math.floor(rest / 1000);
        const werte = { tage: Math.floor(s / 86400), stunden: Math.floor(s / 3600) % 24, minuten: Math.floor(s / 60) % 60, sekunden: s % 60 };
        for (const k in werte) document.getElementById(k).textContent = k === "tage" ? werte[k] : String(werte[k]).padStart(2, "0");
        return true;
    }

    function schneien() {
        const feld = document.getElementById("schnee");
        for (let i = 0; i < 50; i++) {
            const f = document.createElement("i");
            f.style.left = Math.random() * 100 + "%";
            f.style.animationDuration = 6 + Math.random() * 10 + "s";
            f.style.animationDelay = -Math.random() * 16 + "s";
            f.style.opacity = 0.3 + Math.random() * 0.7;
            feld.appendChild(f);
        }
    }

    schneien();
    SPERRE.istVorschau().then(vorschau => {
        if (vorschau) {
            document.getElementById("vorschau-banner").hidden = false;
            oeffnen();
        } else if (ticken()) {
            sperre.hidden = false;
            timer = setInterval(ticken, 1000);
        }
    });
})();
