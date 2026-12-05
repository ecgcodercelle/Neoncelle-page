// NEON CELLE — Hell/Dunkel-Schalter
// Im <head> einbinden: das Theme wird sofort gesetzt (kein Aufblitzen).
(function () {
    const root = document.documentElement;

    function gespeichert() {
        try { return localStorage.getItem("theme"); } catch (e) { return null; }
    }

    let theme = gespeichert() === "light" ? "light" : "dark";
    root.setAttribute("data-theme", theme);

    document.addEventListener("DOMContentLoaded", () => {
        let schalter = document.querySelector("[data-theme-toggle]");

        // Seiten ohne Schalter im HTML bekommen einen schwebenden Button
        if (!schalter) {
            schalter = document.createElement("button");
            schalter.type = "button";
            schalter.className = "theme-switch";
            schalter.setAttribute("data-theme-toggle", "");
            schalter.setAttribute("role", "switch");
            schalter.innerHTML = "<span data-theme-label></span>";
            document.body.appendChild(schalter);
        }

        const label = schalter.querySelector("[data-theme-label]");

        function anzeigen() {
            const hell = theme === "light";
            schalter.setAttribute("aria-checked", String(hell));
            if (label) label.textContent = hell ? "☀️ Hell" : "🌙 Dunkel";
        }

        schalter.addEventListener("click", () => {
            theme = theme === "light" ? "dark" : "light";
            root.classList.add("theme-wechsel");
            root.setAttribute("data-theme", theme);
            try { localStorage.setItem("theme", theme); } catch (e) { /* privat-Modus */ }
            anzeigen();
            setTimeout(() => root.classList.remove("theme-wechsel"), 300);
        });

        anzeigen();
    });
})();
