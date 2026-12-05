// ==========================================================================
// NEON CELLE — Umfrage-Übersicht & Ergebnisse (Admin)
// ==========================================================================

async function loadUmfrageListe() {
    const tbody = document.getElementById("umfrage-liste-body");
    if (!tbody) return;

    try {
        const { data, error } = await sb.from("umfragen_uebersicht").select("*").eq("site", SITE).order("erstellt_am", { ascending: false });
        if (error) throw error;
        renderUmfrageListe(data || []);
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:#aaa; padding:20px;">Fehler beim Laden: ${esc(err.message)}</td></tr>`;
    }
}

function renderUmfrageListe(liste) {
    const tbody = document.getElementById("umfrage-liste-body");
    tbody.innerHTML = "";

    if (!liste.length) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:#aaa; padding:20px;">Noch keine Umfragen erstellt.</td></tr>`;
        return;
    }

    liste.forEach(u => {
        const tr = document.createElement("tr");
        const statusLabel = u.aktiv ? "🟢 Aktiv" : "⚪ Inaktiv";
        const linkInfo = u.custom_link
            ? `<br><small style="color:#DE5D93; word-break:break-all;">🔗 Extern</small>`
            : `<br><small style="color:#888;">/abstimmen.html?id=${u.id}</small>`;

        tr.innerHTML = `
            <td style="font-weight:bold;">${esc(u.titel)}${linkInfo}</td>
            <td>${new Date(u.erstellt_am).toLocaleDateString('de-DE')}</td>
            <td>${u.antworten}</td>
            <td>${statusLabel}</td>
            <td>
                <div class="action-btn-group">
                    ${u.custom_link ? "" : `<button class="btn-edit" onclick="zeigeErgebnis(${u.id})">Ergebnisse</button>`}
                    <button class="btn-edit" onclick="toggleUmfrage(${u.id})">${u.aktiv ? "Deaktivieren" : "Aktivieren"}</button>
                    <button class="btn-delete" onclick="loescheUmfrage(${u.id})">Löschen</button>
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

async function toggleUmfrage(id) {
    const { data: u } = await sb.from("umfragen").select("aktiv").eq("id", id).single();
    const r = await sb.from("umfragen").update({ aktiv: !(u && u.aktiv) }).eq("id", id);
    if (r.error) alert(r.error.message);
    loadUmfrageListe();
}

async function loescheUmfrage(id) {
    if (!confirm("Diese Umfrage inklusive aller Antworten unwiderruflich löschen?")) return;
    const r = await sb.from("umfragen").delete().eq("id", id);
    if (r.error) alert(r.error.message);
    document.getElementById("ergebnis-panel")?.classList.add("hidden");
    loadUmfrageListe();
}

async function zeigeErgebnis(id) {
    const panel = document.getElementById("ergebnis-panel");
    const inhalt = document.getElementById("ergebnis-inhalt");
    if (!panel || !inhalt) return;

    inhalt.innerHTML = "Lade Ergebnisse...";
    panel.classList.remove("hidden");
    panel.scrollIntoView({ behavior: "smooth", block: "start" });

    try {
        const r = await sb.rpc("umfrage_ergebnis", { p_id: id });
        if (r.error) throw new Error(r.error.message);
        const daten = r.data;

        let html = `<h3 style="margin-bottom:6px;">${esc(daten.titel)}</h3>`;
        html += `<p style="color:#888; margin-bottom:20px;">${daten.teilnehmer} Teilnehmer insgesamt</p>`;

        daten.fragen.forEach(frage => {
            html += `<div class="question-block"><div class="question-title-label" style="margin-bottom:12px;">${esc(frage.frage_text)}</div>`;

            if (frage.frage_typ === "text") {
                if (frage.freitexte.length === 0) {
                    html += `<p style="color:#888;">Noch keine Antworten.</p>`;
                } else {
                    html += `<ul style="padding-left:20px; color:#ccc;">`;
                    frage.freitexte.forEach(t => { html += `<li>${esc(t)}</li>`; });
                    html += `</ul>`;
                }
            } else {
                const gesamtStimmen = frage.optionen.reduce((s, o) => s + o.anzahl, 0) || 1;
                frage.optionen.forEach(o => {
                    const prozent = Math.round((o.anzahl / gesamtStimmen) * 100);
                    html += `
                        <div style="margin-bottom:10px;">
                            <div style="display:flex; justify-content:space-between; font-size:0.9rem; margin-bottom:4px;">
                                <span>${esc(o.option_text)}</span>
                                <span style="color:#DE5D93; font-weight:bold;">${o.anzahl} (${prozent}%)</span>
                            </div>
                            <div style="background:#1a1a1a; border-radius:8px; overflow:hidden; height:10px;">
                                <div style="background:var(--accent-neon); width:${prozent}%; height:100%;"></div>
                            </div>
                        </div>
                    `;
                });
            }
            html += `</div>`;
        });

        inhalt.innerHTML = html;
    } catch (err) {
        inhalt.innerHTML = `<p style="color:#ff0055;">Fehler: ${esc(err.message)}</p>`;
    }
}

document.addEventListener("admin-angemeldet", loadUmfrageListe);
