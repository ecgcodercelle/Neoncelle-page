// NEON CELLE — Vers des Tages als Bild teilen (App und Website). Erwartet im HTML: <dialog id="blatt"> und #vers-teilen
(function () {
  const $ = (s, w = document) => w.querySelector(s);
  // ---------- Vers als Bild teilen ----------
  async function versBild(v, logoPfad) {
    const f = document.createElement('canvas');
    f.width = 1080; f.height = 1920; // Format für Storys
    const c = f.getContext('2d');
    c.fillStyle = '#000'; c.fillRect(0, 0, 1080, 1920);
    for (const [x, y, r, farbe] of [[120, 260, 760, 'rgba(222,93,147,.42)'], [980, 1640, 820, 'rgba(215,236,45,.30)']]) {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, farbe); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.fillRect(0, 0, 1080, 1920);
    }
    const logo = new Image();
    logo.src = logoPfad;
    try { await logo.decode(); const h = 210, b = h * logo.width / logo.height; c.drawImage(logo, 540 - b / 2, 200, b, h); } catch (e) { /* ohne Logo geht es auch */ }
    const schrift = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
    let groesse = 84, zeilen;
    const umbruch = () => {
      zeilen = [];
      c.font = `700 ${groesse}px ${schrift}`;
      for (const absatz of String(v.vers).split(/\n+/)) {
        let z = '';
        for (const wort of absatz.split(/\s+/)) {
          if (z && c.measureText(z + ' ' + wort).width > 880) { zeilen.push(z); z = wort; } else z = z ? z + ' ' + wort : wort;
        }
        if (z) zeilen.push(z);
      }
    };
    umbruch();
    while (groesse > 30 && (zeilen.length * groesse * 1.32 > 1020 || zeilen.some(z => c.measureText(z).width > 900))) { groesse -= 3; umbruch(); }
    const hoehe = groesse * 1.32;
    let y = 985 - zeilen.length * hoehe / 2 + groesse * .8;
    c.textAlign = 'center'; c.fillStyle = '#fff';
    zeilen.forEach(z => { c.fillText(z, 540, y); y += hoehe; });
    c.font = `700 50px ${schrift}`; c.fillStyle = '#d7ec2d';
    c.fillText(v.stelle || '', 540, y + 50, 900);
    c.font = `600 38px ${schrift}`; c.fillStyle = 'rgba(255,255,255,.85)';
    c.fillText('@neon.celle', 540, 1720);
    return new Promise((ja, nein) => f.toBlob(b => b ? ja(b) : nein(new Error('Kein Bild')), 'image/png'));
  }
  window.versTeilen = async function (v, logoPfad) {
    const blatt = $('#blatt'), knopf = $('#vers-teilen');
    knopf.disabled = true;
    try {
      const datei = new File([await versBild(v, logoPfad)], 'neon-vers.png', { type: 'image/png' }), url = URL.createObjectURL(datei);
      const kann = navigator.canShare && navigator.canShare({ files: [datei] });
      blatt.innerHTML = `<div class="person vers-bild"><img src="${url}" alt="Vers als Bild">${kann ? '<button type="button" class="knopf voll" data-was="teilen">Teilen</button>' : ''}
        <a class="knopf ${kann ? 'zweit ' : ''}voll" href="${url}" download="neon-vers.png">Bild speichern</a><button type="button" class="knopf zweit voll" data-was="zu">Schließen</button></div>`;
      $('[data-was=zu]', blatt).onclick = () => blatt.close();
      if (kann) $('[data-was=teilen]', blatt).onclick = () => navigator.share({ files: [datei] }).catch(() => {}); // Abbrechen ist kein Fehler
      blatt.addEventListener('close', () => setTimeout(() => URL.revokeObjectURL(url), 30000), { once: true });
      blatt.showModal();
      blatt.scrollTop = 0;
    } catch (e) { console.warn('Vers-Bild', e); }
    knopf.disabled = false;
  };
})();
