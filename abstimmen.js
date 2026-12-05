// ==========================================================================
// NEON CELLE — Umfrage teilnehmen (öffentlich)
// ==========================================================================

const listeEl = document.getElementById("umfrage-liste-ansicht");
const detailEl = document.getElementById("umfrage-detail-ansicht");

async function init() {
    const params = new URLSearchParams(location.search);
    const direktId = params.get("id");

    if (direktId) {
        listeEl.classList.add("hidden");
        detailEl.classList.remove("hidden");
        ladeUmfrageDetail(direktId);
        return;
    }

    try {
        const { data, error } = await sb.from("umfragen").select("id,titel,beschreibung,custom_link")
            .eq("site", SITE).eq("aktiv", true).order("erstellt_am", { ascending: false });
        if (error) throw error;
        renderListe(data || []);
    } catch (err) {
        listeEl.innerHTML = `<p style="color:#ff0055;">Umfragen konnten nicht geladen werden.</p>`;
    }
}

function renderListe(liste) {
    if (liste.length === 0) {
        listeEl.innerHTML = `<div class="umfrage-card"><p>Aktuell läuft keine Umfrage. Schau später nochmal vorbei ✨</p></div>`;
        return;
    }

    listeEl.innerHTML = liste.map(u => {
        if (u.custom_link) {
            return `
                <div class="umfrage-card">
                    <h3>${esc(u.titel)}</h3>
                    <p>${esc(u.beschreibung)}</p>
                    <a class="btn btn-primary" href="${esc(sicherUrl(u.custom_link))}" target="_blank" rel="noopener">Zur Umfrage ⚡</a>
                </div>
            `;
        }
        return `
            <div class="umfrage-card">
                <h3>${esc(u.titel)}</h3>
                <p>${esc(u.beschreibung)}</p>
                <button class="btn btn-primary" onclick="starteUmfrage(${u.id})">Teilnehmen ⚡</button>
            </div>
        `;
    }).join("");
}

function starteUmfrage(id) {
    listeEl.classList.add("hidden");
    detailEl.classList.remove("hidden");
    ladeUmfrageDetail(id);
}

async function ladeUmfrageDetail(id) {
    detailEl.innerHTML = "Lade Umfrage...";
    try {
        const { data: umfrage, error } = await sb.from("umfragen")
            .select("id,titel,beschreibung,custom_link,fragen:umfrage_fragen(id,frage_text,frage_typ,reihenfolge,optionen:umfrage_optionen(id,option_text,reihenfolge))")
            .eq("id", id).eq("site", SITE).eq("aktiv", true).maybeSingle();
        if (error) throw new Error(error.message);
        if (!umfrage) throw new Error("Umfrage nicht gefunden oder nicht mehr aktiv.");

        if (umfrage.custom_link) {
            const ziel = sicherUrl(umfrage.custom_link);
            if (ziel) window.location.href = ziel;
            return;
        }
        umfrage.fragen.sort((a, b) => a.reihenfolge - b.reihenfolge);
        umfrage.fragen.forEach(f => f.optionen.sort((a, b) => a.reihenfolge - b.reihenfolge));

        renderFormular(umfrage);
    } catch (err) {
        detailEl.innerHTML = `<p style="color:#ff0055;">${esc(err.message)}</p>`;
    }
}

function renderFormular(umfrage) {
    let html = `<div class="umfrage-card"><h3>${esc(umfrage.titel)}</h3><p>${esc(umfrage.beschreibung)}</p>`;
    html += `<form id="teilnahme-form">`;

    umfrage.fragen.forEach(frage => {
        html += `<div class="umfrage-frage-block"><span class="frage-label">${esc(frage.frage_text)}</span>`;

        if (frage.frage_typ === "choice") {
            frage.optionen.forEach(o => {
                html += `
                    <label class="umfrage-option-row">
                        <input type="radio" name="frage-${frage.id}" value="${o.id}" required>
                        <span>${esc(o.option_text)}</span>
                    </label>
                `;
            });
        } else if (frage.frage_typ === "checkbox") {
            frage.optionen.forEach(o => {
                html += `
                    <label class="umfrage-option-row">
                        <input type="checkbox" name="frage-${frage.id}" value="${o.id}">
                        <span>${esc(o.option_text)}</span>
                    </label>
                `;
            });
        } else if (frage.frage_typ === "dropdown") {
            html += `<select class="umfrage-select" name="frage-${frage.id}" required>
                        <option value="" disabled selected>Bitte wählen...</option>`;
            frage.optionen.forEach(o => {
                html += `<option value="${o.id}">${esc(o.option_text)}</option>`;
            });
            html += `</select>`;
        } else {
            html += `<textarea class="umfrage-textarea" name="frage-${frage.id}" rows="3" placeholder="Deine Antwort..."></textarea>`;
        }

        html += `</div>`;
    });

    html += `
        <button type="submit" class="btn btn-primary" style="width:100%;">Absenden ⚡</button>
        <div id="teilnahme-status"></div>
        </form></div>
    `;

    detailEl.innerHTML = html;

    document.getElementById("teilnahme-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const antworten = [];

        umfrage.fragen.forEach(frage => {
            const feldName = `frage-${frage.id}`;
            if (frage.frage_typ === "choice" || frage.frage_typ === "dropdown") {
                const gewaehlt = document.querySelector(`[name="${feldName}"]:checked, select[name="${feldName}"]`);
                const wert = frage.frage_typ === "dropdown" ? gewaehlt?.value : gewaehlt?.value;
                if (wert) antworten.push({ frage_id: frage.id, option_id: parseInt(wert) });
            } else if (frage.frage_typ === "checkbox") {
                document.querySelectorAll(`[name="${feldName}"]:checked`).forEach(el => {
                    antworten.push({ frage_id: frage.id, option_id: parseInt(el.value) });
                });
            } else {
                const text = document.querySelector(`[name="${feldName}"]`)?.value.trim();
                if (text) antworten.push({ frage_id: frage.id, freitext: text });
            }
        });

        const statusBox = document.getElementById("teilnahme-status");
        try {
            const { error } = await sb.rpc("umfrage_abstimmen", { p_umfrage_id: umfrage.id, p_antworten: antworten });
            if (error) throw new Error(error.message);

            detailEl.innerHTML = `<div class="umfrage-card"><h3>Danke! 🎉</h3><p>Deine Antwort wurde gespeichert.</p></div>`;
        } catch (err) {
            statusBox.className = "umfrage-status fehler";
            statusBox.innerText = err.message;
        }
    });
}

init();
