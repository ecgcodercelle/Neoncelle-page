let lokaleDaten = [];
let loeschModusAktiv = false;

const canvas = document.getElementById('editor-canvas');
const deleteModeBtn = document.getElementById('delete-mode-btn');

// 1. Galerie aus Supabase laden beim Start
async function initialisieren() {
    try {
        lokaleDaten = await datenLaden('galerie');
        renderCanvas();
    } catch (f) {
        console.error("Fehler beim Laden der Daten:", f);
    }
}

// Rendert alle Elemente auf der Arbeitsfläche neu
function renderCanvas() {
    canvas.innerHTML = ''; 
    lokaleDaten.forEach((daten, index) => {
        erstelleBildAufCanvas(daten, index);
    });
}

// 2. Element visuell auf der Arbeitsfläche erzeugen
function erstelleBildAufCanvas(daten, index) {
    const item = document.createElement('div');
    item.classList.add('editor-item');
    item.dataset.index = index;

    item.style.left = `${daten.position.x}px`;
    item.style.top = `${daten.position.y}px`;
    item.style.width = `${daten.breite}px`;
    item.style.height = `${daten.hoehe}px`;

    const img = document.createElement('img');
    img.src = bildUrl(daten.bilderpfad);
    item.appendChild(img);
    canvas.appendChild(item);

    // Klick-Logik für das Löschen
    item.addEventListener('click', (e) => {
        if (loeschModusAktiv) {
            e.stopPropagation();
            lokaleDaten.splice(index, 1);
            renderCanvas();
        }
    });

    macheVerschiebbar(item, index);
    macheSkalierbar(item, index);
}

// 3. Verschieben mit Maus, Finger oder Stift
function macheVerschiebbar(element, index) {
    let aktiv = false;
    let startX, startY;
    element.style.touchAction = 'none';

    element.addEventListener('pointerdown', (e) => {
        if (loeschModusAktiv || e.button !== 0) return;
        e.preventDefault();
        aktiv = true;
        element.classList.add('active');
        element.setPointerCapture(e.pointerId);
        startX = e.clientX - element.offsetLeft;
        startY = e.clientY - element.offsetTop;
    });

    element.addEventListener('pointermove', (e) => {
        if (!aktiv) return;
        const neuX = Math.max(0, Math.round(e.clientX - startX));
        const neuY = Math.max(0, Math.round(e.clientY - startY));
        element.style.left = `${neuX}px`;
        element.style.top = `${neuY}px`;
        lokaleDaten[index].position = { x: neuX, y: neuY };
    });

    const ende = () => { aktiv = false; element.classList.remove('active'); };
    element.addEventListener('pointerup', ende);
    element.addEventListener('pointercancel', ende);
}

// 4. Proportionales Vergrößern/Verkleinern per Mausrad
function macheSkalierbar(element, index) {
    element.addEventListener('wheel', (e) => {
        e.preventDefault();
        if (loeschModusAktiv) return;

        let daten = lokaleDaten[index];
        let verhaeltnis = daten.hoehe / daten.breite;
        let aenderung = e.deltaY < 0 ? 20 : -20; 

        let neueBreite = daten.breite + aenderung;
        if (neueBreite < 50) neueBreite = 50; 

        let neueHoehe = Math.round(neueBreite * verhaeltnis);

        daten.breite = neueBreite;
        daten.hoehe = neueHoehe;
        element.style.width = `${neueBreite}px`;
        element.style.height = `${neueHoehe}px`;
    }, { passive: false });
}

// 5. Bilder hochladen (Supabase Storage: <SITE>/galerie/bilder/) und auf die Fläche legen
function bildMasse(url) {
    return new Promise(res => {
        const i = new Image();
        i.onload = () => res({ breite: 300, hoehe: Math.round((i.naturalHeight / i.naturalWidth) * 300) || 200 });
        i.onerror = () => res({ breite: 300, hoehe: 200 });
        i.src = url;
    });
}
function legeAufFlaeche(pfad, beschreibung, masse, versatz) {
    lokaleDaten.push({
        bilderpfad: pfad, beschreibung: beschreibung || '',
        position: { x: 50 + (versatz % 5) * 40, y: 50 + (versatz % 5) * 40 },
        breite: masse.breite, hoehe: masse.hoehe
    });
}

// Dateien hochladen und auf die Fläche legen (Dateiauswahl UND Drag & Drop)
let uploadLaeuft = false;
async function dateienHochladen(dateien, beschr) {
    dateien = Array.from(dateien).filter(f => f.type.startsWith('image/'));
    const status = document.getElementById('upload-status');
    if (!dateien.length) { status.textContent = 'Keine Bilddateien gefunden.'; return; }
    if (uploadLaeuft) { status.textContent = 'Bitte warten, es läuft noch ein Upload …'; return; }
    uploadLaeuft = true;
    let geschafft = 0;
    try {
        for (let i = 0; i < dateien.length; i++) {
            status.textContent = `Lade hoch … ${i + 1} / ${dateien.length}`;
            try {
                const pfad = await bildHochladen('galerie', dateien[i]);
                legeAufFlaeche(pfad, beschr || dateien[i].name, await bildMasse(bildUrl(pfad)), lokaleDaten.length);
                geschafft++;
            } catch (f) {
                status.textContent = `Fehler bei "${dateien[i].name}": ${f.message}`;
                alert(`Upload fehlgeschlagen (${dateien[i].name}): ${f.message}`);
            }
        }
        renderCanvas();
        if (geschafft) status.textContent = `${geschafft} Bild(er) hinzugefügt — jetzt "Änderungen speichern" klicken, damit sie live gehen.`;
    } finally { uploadLaeuft = false; }
}

document.getElementById('upload-btn').addEventListener('click', async () => {
    const eingabe = document.getElementById('upload-input');
    if (!eingabe.files.length) { alert('Bitte erst Bilder auswählen.'); return; }
    await dateienHochladen(eingabe.files, document.getElementById('upload-beschreibung').value.trim());
    eingabe.value = '';
    document.getElementById('upload-beschreibung').value = '';
});

// Drag & Drop: auf die Drop-Zone ODER direkt auf die Arbeitsfläche
const dropZone = document.getElementById('drop-zone');
dropZone.addEventListener('click', () => document.getElementById('upload-input').click());
[dropZone, canvas].forEach(ziel => {
    ['dragenter', 'dragover'].forEach(ev => ziel.addEventListener(ev, e => {
        if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return;
        e.preventDefault(); ziel.classList.add('drag');
    }));
    ['dragleave', 'drop'].forEach(ev => ziel.addEventListener(ev, () => ziel.classList.remove('drag')));
    ziel.addEventListener('drop', e => {
        if (!e.dataTransfer || !e.dataTransfer.files.length) return;
        e.preventDefault();
        dateienHochladen(e.dataTransfer.files, document.getElementById('upload-beschreibung').value.trim());
    });
});
// Bilder, die versehentlich neben die Fläche fallen, nicht im Browser öffnen
window.addEventListener('dragover', e => e.preventDefault());
window.addEventListener('drop', e => e.preventDefault());

// 6. Alle Bilder aus dem Storage-Ordner einlesen, die noch nicht in der Galerie sind
document.getElementById('ordner-btn').addEventListener('click', async () => {
    try {
        const namen = await bilderListe('galerie');
        const vorhanden = new Set(lokaleDaten.map(d => d.bilderpfad));
        let neu = 0;
        for (const n of namen) {
            const pfad = `${SITE}/galerie/bilder/${n}`;
            if (vorhanden.has(pfad)) continue;
            legeAufFlaeche(pfad, n, await bildMasse(bildUrl(pfad)), neu);
            neu++;
        }
        renderCanvas();
        alert(neu + ' neue(s) Bild(er) aus dem Ordner hinzugefügt. Größe/Position anpassen, dann "Änderungen speichern".');
    } catch (f) { alert('Ordner konnte nicht gelesen werden: ' + f.message); }
});

// 7. Löschmodus umschalten
if (deleteModeBtn) {
    deleteModeBtn.addEventListener('click', () => {
        loeschModusAktiv = !loeschModusAktiv;
        if (loeschModusAktiv) {
            deleteModeBtn.textContent = "Löschmodus: AN";
            deleteModeBtn.classList.add('aktiv');
            canvas.classList.add('delete-ready');
        } else {
            deleteModeBtn.textContent = "Löschmodus: AUS";
            deleteModeBtn.classList.remove('aktiv');
            canvas.classList.remove('delete-ready');
        }
    });
}

// 8. Alle Bilder global auf ein einheitliches Format anpassen
const landscapeBtn = document.getElementById('size-landscape-btn');
const portraitBtn = document.getElementById('size-portrait-btn');

if (landscapeBtn) landscapeBtn.addEventListener('click', () => anpassenGlobaleGroesse(400, 300));
if (portraitBtn) portraitBtn.addEventListener('click', () => anpassenGlobaleGroesse(300, 400));

function anpassenGlobaleGroesse(zielBreite, zielHoehe) {
    if(lokaleDaten.length === 0) return;
    
    lokaleDaten.forEach(daten => {
        daten.breite = zielBreite;
        daten.hoehe = zielHoehe;
    });
    renderCanvas();
}

// 9. Speichern: ganze Galerie atomar in der Datenbank ersetzen (Recht "galerie")
document.getElementById('save-btn').addEventListener('click', async () => {
    const { error } = await sb.rpc('galerie_speichern', { p_site: SITE, p: lokaleDaten });
    if (error) { alert('Speichern fehlgeschlagen: ' + error.message); return; }
    alert('Galerie gespeichert ✔ — ist sofort live.');
});

document.addEventListener('admin-angemeldet', initialisieren);
