// NEON CELLE — Live-Frage auf allen öffentlichen Seiten: Knopf unten, solange im Admin eine Frage läuft (Logik: handy/live.js)
(function () {
    if (!sb || new URLSearchParams(location.search).get('edit') === '1') return; // nicht im Website-Editor
    const halter = document.createElement('div');
    halter.innerHTML = `<button type="button" class="live-knopf" hidden><i aria-hidden="true"></i><span><b></b><small>Live-Umfrage, mach jetzt mit</small></span></button>
        <dialog id="live-blatt" class="live-fenster" aria-label="Live-Umfrage"></dialog>`;
    document.body.append(halter);
    const knopf = halter.querySelector('button');

    const { liveOeffnen, liveBlatt } = neonLive({
        speicher: { // dieselben Namen wie in der App, damit man nicht doppelt zählt
            lies(n) { try { return JSON.parse(localStorage.getItem('neon_app_' + n)); } catch (e) { return null; } },
            merke(n, d) { try { localStorage.setItem('neon_app_' + n, JSON.stringify(d)); } catch (e) { /* privater Modus */ } }
        },
        zurueck: location.pathname + location.search,
        beimSchliessen: () => pruefe()
    });
    async function pruefe() {
        try {
            const { data, error } = await sb.rpc('app_stand', { p_site: SITE });
            if (error) throw error;
            knopf.hidden = !data.live;
            if (data.live) knopf.querySelector('b').textContent = data.live.frage;
        } catch (e) { console.warn('Live-Umfrage nicht geladen', e); }
    }
    knopf.onclick = liveOeffnen;
    liveBlatt.addEventListener('click', e => { if (e.target === liveBlatt) liveBlatt.close(); }); // Klick daneben schließt
    pruefe();
    if (location.hash === '#live') liveOeffnen();
    addEventListener('hashchange', () => { if (location.hash === '#live' && !liveBlatt.open) liveOeffnen(); });
    setInterval(() => { if (!document.hidden && !liveBlatt.open) pruefe(); }, 20000);
})();
