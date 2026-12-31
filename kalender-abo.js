// =============================================
// NEON CELLE — Kalender abonnieren
// Öffnet bei jedem Knopf mit data-kalender-abo die Auswahl des Kalenders.
// Die Termine liefert die Supabase-Funktion "hyper-worker" (siehe supabase/ANLEITUNG-HYPER-WORKER.md).
// Solange sie nicht eingerichtet ist, bleiben die Knöpfe versteckt.
// =============================================
(function () {
  const https = SUPABASE_URL + '/functions/v1/hyper-worker/neon.ics';
  const webcal = https.replace(/^https?:/, 'webcal:');
  const google = 'https://calendar.google.com/calendar/render?cid=' + encodeURIComponent(webcal);

  const stil = document.createElement('style');
  stil.textContent = `
    .btn-abo[hidden] { display: none; }
    .btn-abo { background: transparent; color: var(--text-primary); border: 2px solid var(--accent-neon); }
    .btn-abo:hover { background: var(--accent-neon); color: #000; }
    .events-actions { display: flex; flex-wrap: wrap; gap: 14px; justify-content: center; }
    .lp-hero-content .btn-abo { margin-top: 24px; }
    .abo { margin: auto; width: min(440px, calc(100vw - 32px)); max-height: calc(100dvh - 32px); overflow: auto; padding: 26px; background: #111; color: #fff;
           border: 2px solid var(--accent-neon); border-radius: 24px; font-family: var(--font-alt); }
    .abo::backdrop { background: rgba(0,0,0,.75); }
    .abo h2 { font-family: var(--font-main); font-size: 1.5rem; margin-bottom: 8px; }
    .abo p { color: #cacaca; margin-bottom: 18px; line-height: 1.5; }
    .abo a, .abo button { display: block; width: 100%; padding: 14px 16px; margin-bottom: 10px; border-radius: 14px; text-align: left; cursor: pointer;
           font: 600 1rem var(--font-alt); color: #fff; background: #222; border: 1px solid #444; text-decoration: none; }
    .abo a:hover, .abo button:hover { border-color: var(--accent-neon); }
    .abo small { display: block; font-weight: 400; color: #b5b5b5; margin-top: 3px; }
    .abo .abo-zu { background: none; border: 0; text-align: center; margin: 0; }
    .abo :focus-visible, .btn-abo:focus-visible { outline: 3px solid var(--accent-pink); outline-offset: 2px; }`;
  document.head.appendChild(stil);

  const dialog = document.createElement('dialog');
  dialog.className = 'abo';
  dialog.setAttribute('aria-labelledby', 'abo-titel');
  dialog.innerHTML = `
    <h2 id="abo-titel">Kalender abonnieren</h2>
    <p>Alle Neon-Termine landen in deinem Kalender. Neue und geänderte Termine kommen automatisch dazu.</p>
    <a data-ziel="webcal">iPhone, iPad, Mac oder Outlook<small>Öffnet deine Kalender-App</small></a>
    <a data-ziel="google" target="_blank" rel="noopener">Google Kalender<small>Am besten am Computer öffnen, danach erscheint er auch am Handy</small></a>
    <button type="button" class="abo-kopieren">Adresse kopieren<small>Für alle anderen Kalender-Apps</small></button>
    <button type="button" class="abo-zu">Schließen</button>`;
  dialog.querySelector('[data-ziel=webcal]').href = webcal;
  dialog.querySelector('[data-ziel=google]').href = google;
  document.body.appendChild(dialog);

  dialog.querySelector('.abo-zu').onclick = () => dialog.close();
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  dialog.querySelector('.abo-kopieren').onclick = async e => {
    const text = e.currentTarget.firstChild;
    try {
      await navigator.clipboard.writeText(https);
      text.textContent = 'Kopiert ✓';
      setTimeout(() => { text.textContent = 'Adresse kopieren'; }, 2500);
    } catch {
      prompt('Adresse zum Kopieren:', https);
    }
  };
  const knoepfe = document.querySelectorAll('[data-kalender-abo]');
  knoepfe.forEach(k => k.addEventListener('click', () => dialog.showModal()));
  fetch(https).then(r => { if (r.ok) knoepfe.forEach(k => { k.hidden = false; }); }).catch(() => {});
})();
