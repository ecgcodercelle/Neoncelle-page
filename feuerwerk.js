// =============================================
// NEON CELLE — Silvester auf der Startseite
// Bis START läuft ein Countdown im Blitz, danach kommen bis ENDE "Frohes Neues!" und das Feuerwerk.
// Vorschau: ?feuerwerk=1 zeigt das Feuerwerk, ?countdown=1 zählt die letzten 10 Sekunden herunter
// =============================================
(function () {
  const START = new Date('2027-01-01T00:00:00+01:00');
  const ENDE = new Date('2027-01-03T00:00:00+01:00'); // also am 1. und 2. Januar
  const TEXT = 'Frohes Neues!';

  const parameter = new URLSearchParams(location.search);
  const hero = document.querySelector('#home');
  const ziel = parameter.get('countdown') === '1' ? Date.now() + 10900 : START.getTime();
  if (!hero) return;
  if (parameter.get('feuerwerk') === '1') return feuerwerk();
  if (Date.now() < ziel) return countdown();
  if (Date.now() < ENDE.getTime()) feuerwerk();

  function countdown() {
    const box = hero.querySelector('.hero-logo-box');
    if (!box) return void setTimeout(feuerwerk, ziel - Date.now());
    const stil = Object.assign(document.createElement('style'), { textContent: `
      .mit-uhr .hero-logo-box { position: relative; z-index: 1; width: fit-content; }
      .mit-uhr .hero-logo { display: block; }
      .blitz-uhr { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; animation: fadeInUp 0.6s ease both; }
      .blitz-uhr text { font: 900 84px Arial, Helvetica, sans-serif; font-variant-numeric: tabular-nums; fill: #000; text-anchor: middle; dominant-baseline: central; }
      @media (max-width: 768px) {
        #home.mit-uhr { flex-direction: column; justify-content: center; }
        .mit-uhr .hero-logo-box { order: -1; margin-left: 7%; }
        .mit-uhr .hero-logo { width: min(84vw, 340px); max-width: none; }
        .mit-uhr .hero-content { padding-top: 0; }
      }
    ` });
    document.head.append(stil);
    hero.classList.add('mit-uhr');
    // Gleiche Maße wie logo_ohne_text.png, dadurch sitzen die Zahlen in jeder Größe im Blitz
    box.insertAdjacentHTML('beforeend', `<svg class="blitz-uhr" viewBox="0 0 1182 1182" role="timer" aria-label="Countdown bis Neujahr"></svg>`);
    const uhr = box.querySelector('.blitz-uhr'), 
      // Plätze im Blitz (x, y, Schriftgröße), je nachdem wie viele Zahlen noch übrig sind
      plaetze = { 3: [[528, 452, 84], [549, 560, 84], [575, 668, 84]], 2: [[528, 502, 92], [588, 612, 92]], 1: [[549, 560, 150]] };
    (function tick() {
      const rest = ziel - Date.now();
      if (rest <= 0) {
        uhr.remove();
        stil.remove();
        hero.classList.remove('mit-uhr');
        dispatchEvent(new Event('resize')); // Bildgrößen aus dem Editor neu berechnen
        return feuerwerk();
      }
      const s = Math.ceil(rest / 1000);
      const zahlen = [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60];
      while (zahlen.length > 1 && !zahlen[0]) zahlen.shift(); // abgelaufene Stunden und Minuten weglassen
      uhr.innerHTML = zahlen.map((zahl, i) => {
        const [x, y, groesse] = plaetze[zahlen.length][i];
        return `<text x="${x}" y="${y}" style="font-size:${groesse}px">${String(zahl).padStart(2, '0')}</text>`;
      }).join('');
      // Falls der Blitz im Editor verschoben, gedreht oder vergrößert wurde: Zahlen mitnehmen
      const bild = box.querySelector('.hero-logo');
      if (bild) {
        const b = getComputedStyle(bild);
        Object.assign(uhr.style, { inset: 'auto', left: bild.offsetLeft + 'px', top: bild.offsetTop + 'px', width: bild.offsetWidth + 'px', height: bild.offsetHeight + 'px', translate: b.translate, rotate: b.rotate });
      }
      setTimeout(tick, rest % 1000 || 1000); // genau zum Sekundenwechsel
    })();
  }

  function feuerwerk() {
    document.head.append(Object.assign(document.createElement('style'), { textContent: `
      .feuerwerk { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 0; }
      #home .hero-content, #home .hero-logo-box { position: relative; z-index: 1; }
      .neujahr { font-family: var(--font-main); font-weight: 900; font-size: clamp(2rem, 6vw, 3.6rem); line-height: 1.1; margin: 0 0 14px; color: #D7EC2D; text-shadow: 0 0 18px rgba(215, 236, 45, .55); }
      [data-theme="light"] .neujahr { color: #b52f68; text-shadow: none; }
    ` }));
    hero.querySelector('.hero-title').before(Object.assign(document.createElement('h2'), { className: 'neujahr', textContent: TEXT }));

    const flaeche = Object.assign(document.createElement('canvas'), { className: 'feuerwerk' });
    flaeche.setAttribute('aria-hidden', 'true');
    hero.querySelector('.hero-bg').after(flaeche);
    const c = flaeche.getContext('2d');
    const hell = () => document.documentElement.dataset.theme === 'light';
    const farben = () => hell() ? ['#b52f68', '#7a8a00', '#5a3fc0', '#d07a00'] : ['#D7EC2D', '#DE5D93', '#ffffff', '#8f7bff', '#ffb84d'];
    const zufall = (a, b) => a + Math.random() * (b - a);
    let breite, hoehe, raketen = [], funken = [], naechste = 0, zuletzt = 0, laeuft = false, sichtbar = true;

    function groesse() {
      const dichte = Math.min(devicePixelRatio || 1, 2);
      breite = hero.clientWidth;
      hoehe = hero.clientHeight;
      flaeche.width = breite * dichte;
      flaeche.height = hoehe * dichte;
      c.setTransform(dichte, 0, 0, dichte, 0, 0);
    }
    function platze(x, y, farbe) {
      const anzahl = breite < 700 ? 46 : 80, kraft = zufall(2.6, 4.4) * (breite < 700 ? .8 : 1.15), zwei = farben()[Math.floor(Math.random() * farben().length)];
      for (let i = 0; i < anzahl; i++) {
        const w = i / anzahl * Math.PI * 2, v = kraft * (i % 3 ? zufall(.82, 1) : zufall(.35, .6));
        funken.push({ x, y, vx: Math.cos(w) * v, vy: Math.sin(w) * v, leben: 1, ab: zufall(.009, .016), farbe: i % 3 ? farbe : zwei });
      }
    }
    function linie(x, y, x2, y2, farbe, staerke, deckkraft) {
      c.globalAlpha = deckkraft;
      c.strokeStyle = farbe;
      c.lineWidth = staerke;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke();
    }
    function bild(zeit) {
      if (!laeuft) return;
      const s = Math.min((zeit - zuletzt) / 16.7, 3); // gleich schnell auf jedem Bildschirm
      zuletzt = zeit;
      // Alte Striche langsam verblassen lassen, der Hintergrund bleibt durchsichtig
      c.globalCompositeOperation = 'destination-out';
      c.globalAlpha = Math.min(.16 * s, 1);
      c.fillRect(0, 0, breite, hoehe);
      c.globalCompositeOperation = 'source-over';
      c.lineCap = 'round';

      if (zeit > naechste) {
        const ziel = zufall(hoehe * .1, hoehe * .5);
        raketen.push({ x: zufall(breite * .08, breite * .92), y: hoehe, vx: zufall(-.6, .6), vy: -Math.sqrt(2 * .09 * (hoehe - ziel)), farbe: farben()[Math.floor(Math.random() * farben().length)] });
        naechste = zeit + zufall(650, 1300);
      }
      raketen = raketen.filter(r => {
        const x = r.x, y = r.y;
        r.x += r.vx * s; r.y += r.vy * s; r.vy += .09 * s;
        linie(x, y, r.x, r.y, r.farbe, 2.5, .9);
        if (r.vy < -.4) return true;
        platze(r.x, r.y, r.farbe);
        return false;
      });
      funken = funken.filter(f => {
        const x = f.x, y = f.y, bremse = Math.pow(.978, s);
        f.vx *= bremse; f.vy = f.vy * bremse + .032 * s;
        f.x += f.vx * s; f.y += f.vy * s;
        f.leben -= f.ab * s;
        if (f.leben <= 0) return false;
        linie(x, y, f.x, f.y, f.farbe, 2.2, f.leben);
        return true;
      });
      c.globalAlpha = 1;
      requestAnimationFrame(bild);
    }
    function pruefe() {
      const soll = sichtbar && !document.hidden;
      if (soll && !laeuft) { laeuft = true; zuletzt = performance.now(); requestAnimationFrame(bild); }
      laeuft = soll;
    }

    groesse();
    new ResizeObserver(() => { if (hero.clientWidth !== breite || hero.clientHeight !== hoehe) { groesse(); if (ruhig) standbild(); } }).observe(hero);

    // Wer am Gerät "Bewegung reduzieren" eingeschaltet hat, bekommt ein stehendes Bild
    const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function standbild() {
      c.clearRect(0, 0, breite, hoehe);
      [[.2, .25, 0], [.8, .2, 1], [.55, .42, 4]].forEach(([x, y, f]) => {
        for (let i = 0; i < 36; i++) {
          const w = i / 36 * Math.PI * 2, r = Math.min(breite, 900) * .13, farbe = farben()[f % farben().length];
          linie(breite * x + Math.cos(w) * r * .45, hoehe * y + Math.sin(w) * r * .45, breite * x + Math.cos(w) * r, hoehe * y + Math.sin(w) * r, farbe, 2, .6);
        }
      });
      c.globalAlpha = 1;
    }
    if (ruhig) return standbild();

    // Pausiert, wenn man weiterscrollt oder den Tab wechselt (spart Akku)
    new IntersectionObserver(([e]) => { sichtbar = e.isIntersecting; pruefe(); }).observe(hero);
    document.addEventListener('visibilitychange', pruefe);
  }
})();
