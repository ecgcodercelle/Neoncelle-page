// kontakt.js – Tabs (Kontakt / Gebetsanliegen) und Versand der Formulare.
// Versand über den Dienst aus config.js (formEndpoint) oder als Mail-Entwurf (kontaktEmail).
(function () {
    const cfg = window.ECC_CONFIG || {};
    const tabs = document.querySelectorAll(".kt-tab");
    const panels = document.querySelectorAll(".kt-panel");

    function show(name) {
        tabs.forEach(t => {
            const on = t.dataset.tab === name;
            t.classList.toggle("active", on);
            t.setAttribute("aria-selected", String(on));
        });
        panels.forEach(p => { p.hidden = p.id !== "panel-" + name; });
    }
    tabs.forEach(t => t.addEventListener("click", () => {
        show(t.dataset.tab);
        history.replaceState(null, "", "#" + t.dataset.tab);
    }));
    show(location.hash === "#gebet" ? "gebet" : "kontakt");
    window.addEventListener("hashchange", () => show(location.hash === "#gebet" ? "gebet" : "kontakt"));

    const configured = Boolean(cfg.formEndpoint || cfg.kontaktEmail);

    document.querySelectorAll(".kt-form").forEach(form => {
        const status = form.querySelector(".kt-status");
        const button = form.querySelector("button[type=submit]");

        function say(text, kind) {
            status.textContent = text;
            status.className = "kt-status " + kind;
        }

        if (!configured) {
            button.disabled = true;
            say("Das Formular ist gerade nicht erreichbar. Sprich uns bitte nach dem Gottesdienst an.", "error");
            return;
        }

        form.addEventListener("submit", async event => {
            event.preventDefault();
            if (form.elements._gotcha && form.elements._gotcha.value) return; // Spam-Falle
            if (!form.reportValidity()) return;

            const data = Object.fromEntries(new FormData(form).entries());
            delete data._gotcha;
            const subject = form.dataset.subject;

            if (!cfg.formEndpoint) {
                const body = Object.entries(data).map(([k, v]) => `${k}: ${v}`).join("\n");
                location.href = `mailto:${cfg.kontaktEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
                say("Dein Mail-Programm öffnet sich. Bitte dort noch auf „Senden“ drücken.", "ok");
                return;
            }

            button.disabled = true;
            say("Wird gesendet …", "info");
            try {
                const res = await fetch(cfg.formEndpoint, {
                    method: "POST",
                    headers: { "Content-Type": "application/json", Accept: "application/json" },
                    body: JSON.stringify({ _subject: subject, ...data })
                });
                if (!res.ok) throw new Error("HTTP " + res.status);
                form.reset();
                say(form.dataset.success, "ok");
            } catch (err) {
                console.warn("Formular konnte nicht gesendet werden:", err);
                say("Das hat leider nicht geklappt. Bitte versuche es später noch einmal.", "error");
            } finally {
                button.disabled = false;
            }
        });
    });
})();
