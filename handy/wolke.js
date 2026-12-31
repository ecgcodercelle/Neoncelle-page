// NEON CELLE — Wortwolke und Balken für Live-Fragen (App, Beamer und Admin)
(function () {
  const FARBEN = ['#d7ec2d', '#ff77b0', '#ffffff', '#6fd3ff', '#ffb35c'];
  const farbe = w => { let h = 0; for (const c of w.toLowerCase()) h = (h * 31 + c.codePointAt(0)) >>> 0; return FARBEN[h % FARBEN.length]; };
  const stift = document.createElement('canvas').getContext('2d');
  const stoesst = (a, b) => a.x < b.x + b.b && b.x < a.x + a.b && a.y < b.y + b.h && b.y < a.y + a.h;

  // Häufigste Wörter groß in die Mitte, die anderen auf einer Spirale drumherum
  window.wortWolke = function (ziel, worte) {
    ziel.classList.add('wolke');
    const B = ziel.clientWidth, H = ziel.clientHeight;
    const alt = new Map([...ziel.children].map(e => [e.dataset.w, e]));
    if (!B || !H) return;
    const max = Math.max(1, ...worte.map(w => w.n)), basis = 100, liegt = [];
    const spannen = worte.map(({ w, n }) => {
      const schl = w.toLowerCase();
      let e = alt.get(schl);
      if (!e) { e = document.createElement('span'); e.dataset.w = schl; e.className = 'live-neu'; ziel.append(e); }
      alt.delete(schl);
      e.textContent = w;
      e.title = n + '×';
      e.style.color = farbe(w);
      return { e, g: max === 1 ? .6 : .32 + .68 * Math.sqrt(n / max) };
    });
    alt.forEach(e => e.remove());
    // Auf einer Leinwand messen: Die Wörter selbst sind vielleicht noch in Bewegung
    stift.font = `800 ${basis}px ${getComputedStyle(ziel).fontFamily}`;
    const masse = worte.map(w => [stift.measureText(w.w).width, basis * 1.15]);
    spannen.forEach((s, i) => {
      const b = masse[i][0] * s.g + 14, h = masse[i][1] * s.g * .92 + 4;
      for (let t = 0; t < 4000; t++) {
        const r = 2.2 * t * .12, k = { x: Math.cos(t * .12 * 1.7) * r * (B / H) - b / 2, y: Math.sin(t * .12 * 1.7) * r - h / 2, b, h };
        if (!liegt.some(l => stoesst(k, l)) || t === 3999) { liegt.push(k); break; }
      }
    });
    if (!liegt.length) return;
    const x0 = Math.min(...liegt.map(k => k.x)), x1 = Math.max(...liegt.map(k => k.x + k.b)), y0 = Math.min(...liegt.map(k => k.y)), y1 = Math.max(...liegt.map(k => k.y + k.h));
    const f = Math.min(B / (x1 - x0), H / (y1 - y0), B / 520 + .5), mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    spannen.forEach((s, i) => {
      const k = liegt[i];
      s.e.style.fontSize = basis * s.g * f + 'px';
      s.e.style.transform = `translate(${B / 2 + (k.x + k.b / 2 - mx) * f}px, ${H / 2 + (k.y + k.h / 2 - my) * f}px) translate(-50%, -50%)`;
      if (s.e.classList.contains('live-neu')) requestAnimationFrame(() => requestAnimationFrame(() => s.e.classList.remove('live-neu')));
    });
  };

  window.liveBalken = function (ziel, optionen, worte) {
    ziel.classList.remove('wolke');
    const zahl = o => (worte.find(w => w.w.toLowerCase() === o.toLowerCase()) || { n: 0 }).n;
    const summe = optionen.reduce((s, o) => s + zahl(o), 0) || 1;
    if (ziel.dataset.o !== JSON.stringify(optionen)) {
      ziel.dataset.o = JSON.stringify(optionen);
      ziel.replaceChildren(...optionen.map(o => {
        const z = document.createElement('div');
        z.className = 'live-zeile';
        z.innerHTML = '<div><b></b><span></span></div><div class="live-balken"><i></i></div>';
        z.querySelector('b').textContent = o;
        return z;
      }));
    }
    optionen.forEach((o, i) => {
      const p = Math.round(zahl(o) / summe * 100);
      ziel.children[i].querySelector('span').textContent = `${zahl(o)} (${p} %)`;
      ziel.children[i].querySelector('i').style.width = p + '%';
    });
  };
  // Freie Antworten: neueste oben
  window.liveListe = function (ziel, worte) {
    ziel.classList.remove('wolke');
    const stand = JSON.stringify(worte);
    if (ziel.dataset.o === stand) return;
    const vorher = new Set([...ziel.querySelectorAll('p')].map(e => e.textContent));
    ziel.dataset.o = stand;
    const liste = document.createElement('div');
    liste.className = 'live-liste';
    liste.append(...worte.map(({ w, n }) => {
      const p = document.createElement('p');
      p.textContent = w + (n > 1 ? ` (${n}×)` : '');
      p.style.borderColor = farbe(w);
      if (!vorher.has(p.textContent)) p.className = 'live-neu';
      return p;
    }));
    ziel.replaceChildren(liste);
  };
  window.liveErgebnis = function (ziel, runde) {
    if (ziel.dataset.runde !== String(runde.id)) { ziel.dataset.runde = runde.id; ziel.removeAttribute('data-o'); ziel.replaceChildren(); }
    if (runde.art === 'auswahl') liveBalken(ziel, runde.optionen, runde.worte); else if (runde.art === 'frei') liveListe(ziel, runde.worte); else wortWolke(ziel, runde.worte);
  };
  document.head.append(Object.assign(document.createElement('style'), { textContent: `
    .wolke { position: relative; overflow: hidden; }
    .wolke span { position: absolute; left: 0; top: 0; white-space: nowrap; font-weight: 800; line-height: 1.15; transition: transform .7s ease, font-size .7s ease, opacity .5s; }
    .wolke span.live-neu { opacity: 0; transition: none; }
    .live-zeile { margin-bottom: 1em; }
    .live-zeile > div:first-child { display: flex; justify-content: space-between; gap: 1em; margin-bottom: .3em; }
    .live-zeile b { overflow-wrap: anywhere; min-width: 0; }
    .live-zeile span { flex: none; }
    .live-balken { height: .8em; border-radius: 1em; background: rgba(255, 255, 255, .16); overflow: hidden; }
    .live-balken i { display: block; height: 100%; width: 0; border-radius: 1em; background: #d7ec2d; transition: width .7s ease; }
    .live-liste { columns: 15em; column-gap: .8em; }
    .live-ergebnis .live-liste p, .live-liste p { break-inside: avoid; margin: 0 0 .8em; padding: .7em 1em; border-left: 4px solid; border-radius: .8em; background: #1c1c1f; color: #fff; line-height: 1.35; overflow-wrap: anywhere; }
    .live-liste .live-neu { animation: live-rein .6s ease; }
    @keyframes live-rein { from { opacity: 0; transform: translateY(-10px); } }
    @media (prefers-reduced-motion: reduce) { .wolke span, .live-balken i { transition: none; } .live-liste .live-neu { animation: none; } }` }));
})();
