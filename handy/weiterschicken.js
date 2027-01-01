// Knopf "App weiterschicken": öffnet das Teilen-Menü vom Handy, sonst wird der Link kopiert
document.querySelectorAll('[data-schicken]').forEach(knopf => {
  const url = new URL('laden.html', location.href).href, zeile = knopf.querySelector('small') || knopf, vorher = zeile.textContent;
  knopf.onclick = async () => {
    if (navigator.share) {
      try { await navigator.share({ title: 'Neon-App', text: 'Hol dir die Neon-App auf dein Handy:', url }); return; }
      catch (e) { if (e.name === 'AbortError') return; } // selbst abgebrochen
    }
    try { await navigator.clipboard.writeText(url); zeile.textContent = 'Link kopiert!'; setTimeout(() => { zeile.textContent = vorher; }, 2500); }
    catch (e) { zeile.textContent = url.replace(/^https?:\/\//, ''); }
  };
});
