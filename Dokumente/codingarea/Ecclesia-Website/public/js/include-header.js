// include-header.js
// Lädt partials/header.html in das Element <div id="site-header"></div>
// jeder Seite, damit die Navigation nur an EINER Stelle gepflegt werden muss.

(function () {
    const mount = document.getElementById("site-header");
    if (!mount) return;

    fetch("partials/header.html")
        .then(res => {
            if (!res.ok) throw new Error("Header konnte nicht geladen werden");
            return res.text();
        })
        .then(html => {
            mount.outerHTML = html;
            highlightActiveNavItem();
            setupMobileMenu();
            loadLiveStatus();
        })
        .catch(err => {
            console.warn("Navbar konnte nicht geladen werden:", err);
        });

    // Roter "LIVE"-Punkt im Header, wenn der YouTube-Kanal gerade sendet
    function loadLiveStatus() {
        const s = document.createElement("script");
        s.src = "js/live-status.js";
        s.onload = () => window.initLiveStatus && window.initLiveStatus();
        document.body.appendChild(s);
    }

    function highlightActiveNavItem() {
        const currentPage = window.location.pathname.split("/").pop() || "index.html";
        
        document.querySelectorAll(".nav-menu a").forEach(link => {
            const href = link.getAttribute("href");
            if (!href) return;
            
            // Holt das erste Element des Arrays ([0]), um den reinen Dateinamen zu erhalten
            const linkPage = href.split("#")[0];
            
            if (linkPage === currentPage) {
                link.style.color = "#e2be5a";
                
                // Wenn es ein Unterpunkt ist, färbe auch den Hauptpunkt ein
                const dropdownParent = link.closest(".dropdown");
                if (dropdownParent) {
                    const mainLink = dropdownParent.querySelector("a:first-child");
                    if (mainLink) {
                        mainLink.style.color = "#e2be5a";
                    }
                }
            }
        });
    }

    // Handy-Menü: Hamburger öffnet/schließt die Navigation,
    // Antippen eines Menüpunkts mit Unterpunkten klappt diese auf.
    function setupMobileMenu() {
        const header = document.querySelector(".main-header");
        const toggle = document.querySelector(".menu-toggle");
        if (!header || !toggle) return;

        const mobile = window.matchMedia("(max-width: 900px)");

        function setOpen(open) {
            header.classList.toggle("menu-open", open);
            document.body.classList.toggle("menu-locked", open);
            toggle.setAttribute("aria-expanded", String(open));
            toggle.setAttribute("aria-label", open ? "Menü schließen" : "Menü öffnen");
        }

        toggle.addEventListener("click", () => setOpen(!header.classList.contains("menu-open")));

        document.querySelectorAll(".nav-menu li.dropdown > a").forEach(link => {
            link.addEventListener("click", event => {
                if (!mobile.matches) return;
                const item = link.parentElement;
                // erster Tipp klappt auf, zweiter Tipp folgt dem Link
                if (!item.classList.contains("open")) {
                    event.preventDefault();
                    document.querySelectorAll(".nav-menu li.dropdown.open").forEach(o => o.classList.remove("open"));
                    item.classList.add("open");
                }
            });
        });

        document.addEventListener("keydown", event => {
            if (event.key === "Escape") setOpen(false);
        });

        mobile.addEventListener("change", () => setOpen(false));
    }
})();
