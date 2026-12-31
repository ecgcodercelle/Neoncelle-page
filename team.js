window.addEventListener('DOMContentLoaded', () => {
    loadTeamData();
});

// Holt die Profile aus Supabase
// REINER FUNKTIONSAUFRUF OHNE EIGENSTÄNDIGES EVENT-LISTENER
function loadTeamData() {
    datenLaden('team')
        .then(teamList => {
            // Eingeloggte Admins bekommen auch ausgeblendete Personen, auf der Website sollen sie nie stehen
            renderTeamCards(teamList.filter(m => m.sichtbar !== false));
        })
        .catch(err => {
            console.error("Fehler beim Laden des Teams:", err);
            const container = document.getElementById('team-cards-target');
            if (container) {
                container.innerHTML = `<p style="color: var(--accent-pink); text-align: center; width: 100%; font-family: var(--font-alt);">Verbindung zur Schnittstelle fehlgeschlagen.</p>`;
            }
        });
}

// Baut die Visitenkarten im korrekten Design auf
function renderTeamCards(teamList) {
    const container = document.getElementById('team-cards-target');
    if (!container) return;
    
    container.innerHTML = "";

    if (!teamList || teamList.length === 0) {
        container.innerHTML = `<p style="color: var(--text-muted); font-style: italic; text-align: center; width: 100%; font-family: var(--font-alt);">Keine Teammitglieder eingetragen.</p>`;
        return;
    }

    teamList.forEach(member => {
        const card = document.createElement('div');
        card.className = 'team-card-box';

        // Prüfen ob ein Bild vorhanden ist
        const imageHtml = member.image
            ? `<img src="${esc(bildUrl(member.image))}" alt="${esc(member.name)}">`
            : `<div style="font-size: 0.8rem; color: var(--text-muted); font-family: var(--font-alt);">Kein Bild</div>`;

        // Social Media Icons
        let socialHtml = "";
        if (member.instagram) {
            socialHtml += `
                <a href="https://instagram.com/${encodeURIComponent(member.instagram)}" target="_blank" class="team-social-item">
                    📸 <span>Insta</span>
                </a>`;
        }
        if (member.email) {
            socialHtml += `
                <a href="mailto:${esc(member.email)}" class="team-social-item">
                    ✉️ <span>E-Mail</span>
                </a>`;
        }

        card.innerHTML = `
            <div class="team-card-header">
                <div class="team-card-avatar">
                    ${imageHtml}
                </div>
                <div class="team-card-meta">
                    <div>
                        <div class="team-pink-label">NAME:</div>
                        <div class="team-display-field">${esc(member.name) || '-'}</div>
                    </div>
                    <div style="margin-top: 5px;">
                        <div class="team-pink-label">Dabei seit:</div>
                        <div class="team-display-field">${esc(member.dabeiSeit) || '-'}</div>
                    </div>
                </div>
            </div>

            <div class="team-card-block">
                <div class="team-pink-label">ÜBER MICH:</div>
                <div class="team-display-field team-tall-field">${esc(member.ueberMich) || '-'}</div>
            </div>

            <div class="team-card-block">
                <div class="team-pink-label">Fun fact:</div>
                <div class="team-display-field">${esc(member.funFact) || '-'}</div>
            </div>

            <div class="team-card-block">
                <div class="team-pink-label">Erreichbar über:</div>
                <div class="team-social-row">
                    ${socialHtml || '<span style="color: var(--text-muted); font-size: 0.8rem; font-style: italic; font-family: var(--font-alt);">-</span>'}
                </div>
            </div>
        `;
        container.appendChild(card);
    });
}
