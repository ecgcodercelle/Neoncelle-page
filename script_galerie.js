// =============================================================
// NEON CELLE — Galerie auf der Startseite
//  • Desktop (> 768px): Bilder frei positioniert, genau wie im Galerie-Editor
//  • Handy   (≤ 768px): Slider — Pfeil-Buttons, Pfeiltasten ← →, Wischen
// Der Breakpoint steht auch in mobile.css (768px).
// =============================================================

const GALERIE_BREAKPOINT = '(max-width: 768px)';

async function initialisiereNeonGalerie() {
    const container = document.getElementById('bild-galerie');
    if (!container) return;

    // CSS für die frei positionierten Bilder (Desktop)
    const style = document.createElement('style');
    style.textContent = `
        #bild-galerie { position: relative; width: 100%; margin-top: 40px; clear: both; }
        .galerie-item {
            position: absolute;
            box-shadow: 0 4px 15px rgba(0, 0, 0, 0.4);
            overflow: hidden;
            border-radius: 6px;
            transition: transform 0.2s ease, box-shadow 0.2s ease;
        }
        .galerie-item:hover { transform: scale(1.02); box-shadow: 0 8px 25px rgba(0, 242, 254, 0.3); z-index: 999; }
        .galerie-item img { width: 100%; height: 100%; object-fit: cover; display: block; }
    `;
    document.head.appendChild(style);

    let bilderDaten = [];
    try {
        bilderDaten = await datenLaden('galerie');
        if (!Array.isArray(bilderDaten)) bilderDaten = [];
    } catch (fehler) {
        console.error('Fehler beim Laden der Neon-Galerie:', fehler);
        return;
    }

    const mq = window.matchMedia(GALERIE_BREAKPOINT);
    let aufraeumen = null; // entfernt Tastatur-/Observer-Listener des Sliders

    function render() {
        if (aufraeumen) { aufraeumen(); aufraeumen = null; }
        container.innerHTML = '';
        container.style.height = '';
        if (!bilderDaten.length) return;
        if (mq.matches) aufraeumen = renderSlider(container, bilderDaten);
        else aufraeumen = renderFrei(container, bilderDaten);
    }

    mq.addEventListener('change', render);
    render();
}

// ---------- Desktop: frei positioniert ----------
// Ist die Anordnung breiter als der Platz, wird alles proportional verkleinert.
// Gibt eine Funktion zurück, die den Resize-Listener wieder entfernt.
function renderFrei(container, bilderDaten) {
    const elemente = bilderDaten.map(daten => {
        const itemDiv = document.createElement('div');
        itemDiv.classList.add('galerie-item');

        const img = document.createElement('img');
        img.src = bildUrl(daten.bilderpfad);
        img.alt = daten.beschreibung || 'Neon Celle Galerie';
        img.loading = 'lazy';

        itemDiv.appendChild(img);
        container.appendChild(itemDiv);
        return { itemDiv, daten, pos: daten.position || { x: 0, y: 0 } };
    });

    function anordnen() {
        const breite = Math.max(...elemente.map(e => e.pos.x + e.daten.breite));
        const faktor = Math.min(1, container.clientWidth / breite) || 1;
        let unterkante = 0;

        elemente.forEach(({ itemDiv, daten, pos }) => {
            itemDiv.style.left = `${pos.x * faktor}px`;
            itemDiv.style.top = `${pos.y * faktor}px`;
            itemDiv.style.width = `${daten.breite * faktor}px`;
            itemDiv.style.height = `${daten.hoehe * faktor}px`;
            unterkante = Math.max(unterkante, (pos.y + daten.hoehe) * faktor);
        });

        // Verhindert, dass der Footer nach oben rutscht
        container.style.minHeight = '0';
        container.style.height = `${unterkante + 50}px`;
    }

    anordnen();
    window.addEventListener('resize', anordnen);
    return () => window.removeEventListener('resize', anordnen);
}

// ---------- Handy: Slider ----------
// Gibt eine Funktion zurück, die alle globalen Listener wieder entfernt.
function renderSlider(container, bilderDaten) {
    const anzahl = bilderDaten.length;
    let index = 0;

    const slider = document.createElement('div');
    slider.className = 'galerie-slider';
    slider.tabIndex = 0;
    slider.setAttribute('role', 'region');
    slider.setAttribute('aria-roledescription', 'Karussell');
    slider.setAttribute('aria-label', 'Galerie');

    slider.innerHTML = `
        <div class="galerie-viewport"><div class="galerie-track"></div></div>
        <button type="button" class="galerie-pfeil galerie-prev" aria-label="Vorheriges Bild">◀</button>
        <button type="button" class="galerie-pfeil galerie-next" aria-label="Nächstes Bild">▶</button>
        <div class="galerie-zaehler" aria-live="polite"></div>
        <div class="galerie-punkte"></div>
    `;

    const track = slider.querySelector('.galerie-track');
    const zaehler = slider.querySelector('.galerie-zaehler');
    const punkte = slider.querySelector('.galerie-punkte');

    bilderDaten.forEach((daten, i) => {
        const fig = document.createElement('figure');
        fig.className = 'galerie-slide';
        const img = document.createElement('img');
        img.src = bildUrl(daten.bilderpfad);
        img.alt = daten.beschreibung || `Bild ${i + 1}`;
        if (i > 0) img.loading = 'lazy';
        img.draggable = false;
        fig.appendChild(img);
        track.appendChild(fig);

        const punkt = document.createElement('button');
        punkt.type = 'button';
        punkt.setAttribute('aria-label', `Bild ${i + 1} anzeigen`);
        punkt.addEventListener('click', () => gehe(i));
        punkte.appendChild(punkt);
    });

    function gehe(neu) {
        index = (neu + anzahl) % anzahl; // am Ende springt es wieder zum Anfang
        track.style.transform = `translateX(-${index * 100}%)`;
        zaehler.textContent = `${index + 1} / ${anzahl}`;
        punkte.querySelectorAll('button').forEach((b, i) => b.classList.toggle('aktiv', i === index));
    }

    slider.querySelector('.galerie-prev').addEventListener('click', () => gehe(index - 1));
    slider.querySelector('.galerie-next').addEventListener('click', () => gehe(index + 1));

    // Wischen
    let startX = null, startY = null;
    slider.addEventListener('touchstart', e => {
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
    }, { passive: true });
    slider.addEventListener('touchend', e => {
        if (startX === null) return;
        const dx = e.changedTouches[0].clientX - startX;
        const dy = e.changedTouches[0].clientY - startY;
        startX = startY = null;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) gehe(index + (dx < 0 ? 1 : -1));
    }, { passive: true });

    // Pfeiltasten: wenn der Slider den Fokus hat ODER gerade im Bild sichtbar ist
    let sichtbar = false;
    const observer = 'IntersectionObserver' in window
        ? new IntersectionObserver(eintraege => { sichtbar = eintraege[0].isIntersecting; }, { threshold: 0.5 })
        : null;
    if (observer) observer.observe(slider);

    function taste(e) {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        const ziel = e.target;
        if (ziel && (ziel.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(ziel.tagName))) return;
        if (!sichtbar && !slider.contains(document.activeElement)) return;
        e.preventDefault();
        gehe(index + (e.key === 'ArrowRight' ? 1 : -1));
    }
    document.addEventListener('keydown', taste);

    gehe(0);
    container.appendChild(slider);

    return () => {
        document.removeEventListener('keydown', taste);
        if (observer) observer.disconnect();
    };
}

document.addEventListener('DOMContentLoaded', initialisiereNeonGalerie);
