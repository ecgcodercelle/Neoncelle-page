// =============================================
// NEON CELLE — Freizeit-Streams von YouTube
// Neue Streams erscheinen von selbst: Die Playlist enthält immer alle Streams des Kanals, den neuesten zuerst.
// YouTube wird erst geladen, wenn jemand auf einen Knopf tippt (Datenschutz).
// =============================================
(function () {
  const KANAL = 'UC0y5qWHIWWnLWA7IVHEkpZw'; // youtube.com/@ecclesiaworship8656
  const KANAL_LINK = 'https://www.youtube.com/@ecclesiaworship8656/streams';
  // Termin im Kalender. Nach dem Enddatum verschwinden Termin und Streams von selbst.
  window.FREIZEIT = { title: 'Freizeit', date: '2026-12-28', endDate: '2027-01-01', type: 'freizeit', desc: 'Schau live zu oder hol die Sessions nach.' };
  const SESSIONS = [ // einzelne Sessions zum direkten Antippen, neueste zuerst
    ['wfk2ebx6Nr4', 'Session 6', 'Lukas Schneider'],
    ['2chiGcyNbds', 'Session 5', ''],
    ['nkhxlL3bjpE', 'Session 4', 'Joni Sessler'],
    ['pM8wXa0BoHk', 'Session 2', 'Marie & Lukas Bischof'],
    ['FbuN-YzrR2k', 'Session 1', 'Theo Ehemann']
  ];
  const EINBETTEN = 'https://www.youtube-nocookie.com/embed/';
  const NEUESTER = `${EINBETTEN}videoseries?list=UULV${KANAL.slice(2)}&autoplay=1&playsinline=1`;
  const LIVE = `${EINBETTEN}live_stream?channel=${KANAL}&autoplay=1&playsinline=1`;

  function el(tag, eigenschaften, ...kinder) {
    const e = Object.assign(document.createElement(tag), eigenschaften);
    e.append(...kinder.filter(Boolean));
    return e;
  }

  // ---------- Video-Fenster ----------
  const flaeche = el('div', { className: 'stream-video' });
  const titel = el('h3', {});
  const hinweis = el('p', { className: 'stream-hinweis' });
  const fenster = el('dialog', { className: 'stream-fenster' },
    el('div', { className: 'stream-kopf' }, titel, el('button', { type: 'button', className: 'btn btn-abo', textContent: 'Schließen', onclick: () => fenster.close() })),
    flaeche, hinweis);
  fenster.addEventListener('close', () => flaeche.replaceChildren()); // stoppt den Ton
  fenster.addEventListener('click', e => { if (e.target === fenster) fenster.close(); });

  function spiele(name, adresse, text, extern = KANAL_LINK) {
    titel.textContent = name;
    flaeche.replaceChildren(el('iframe', { src: adresse, title: name, allow: 'autoplay; encrypted-media; fullscreen; picture-in-picture', allowFullscreen: true, referrerPolicy: 'strict-origin-when-cross-origin' }));
    hinweis.replaceChildren(text ? text + ' ' : '', el('a', { href: extern, target: '_blank', rel: 'noopener', textContent: 'Auf YouTube öffnen' }));
    if (!fenster.open) fenster.showModal();
  }
  const zeigeVideo = (id, name) => spiele(name, `${EINBETTEN}${id}?autoplay=1&playsinline=1`, '', `https://www.youtube.com/watch?v=${id}`);

  // ---------- Block unter dem Freizeit-Termin im Kalender (eingesetzt von lifeplan.js) ----------
  window.freizeitStreams = () => el('div', { className: 'stream-block' },
    el('div', { className: 'stream-knoepfe' },
      el('button', { type: 'button', className: 'btn btn-primary', textContent: '🔴 Live-Stream', onclick: () =>
        spiele('Live von der Freizeit', LIVE, 'Kein Bild? Dann läuft gerade kein Stream. Schau dir solange den neuesten an.') }),
      el('button', { type: 'button', className: 'btn btn-abo', textContent: '▶ Neuester Stream', onclick: () =>
        spiele('Neuester Stream', NEUESTER, 'Mit den Pfeilen im Video kommst du zu den älteren.') })),
    el('div', { className: 'stream-liste' }, ...SESSIONS.map(([id, name, wer]) =>
      el('button', { type: 'button', onclick: () => zeigeVideo(id, wer ? `${name} mit ${wer}` : name) },
        el('span', { className: 'stream-play', textContent: '▶', ariaHidden: 'true' }), el('span', {}, el('b', { textContent: name }), wer && el('small', { textContent: wer }))))),
    el('p', { className: 'stream-info', textContent: 'Beim Abspielen wird YouTube geladen.' }));

  document.head.append(el('style', { textContent: `
    .stream-block { margin: 8px 0 32px; }
    .stream-info { margin: 14px 0 0; font-size: .9rem; opacity: .75; }
    .stream-knoepfe { display: flex; flex-wrap: wrap; gap: 12px; margin: 20px 0 24px; }
    .stream-knoepfe .btn, .stream-kopf .btn { background-image: none; }
    .stream-knoepfe .btn-abo, .stream-kopf .btn-abo { background: transparent; color: var(--text-primary); border: 2px solid var(--accent-neon); }
    .stream-liste { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr)); gap: 12px; }
    .stream-liste button { display: flex; align-items: center; gap: 14px; text-align: left; padding: 14px 16px; border-radius: 16px; border: 1px solid var(--border-color); background: var(--bg-card); color: var(--text-primary); font: inherit; cursor: pointer; }
    .stream-liste button:hover, .stream-liste button:focus-visible { border-color: var(--accent-neon); }
    .stream-liste b, .stream-liste small { display: block; }
    .stream-liste small { opacity: .75; font-size: .9rem; }
    .stream-play { flex: none; width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center; background: var(--accent-pink); color: #fff; }
    .stream-fenster { width: min(960px, calc(100vw - 24px)); max-width: none; margin: auto; padding: 16px; border: 2px solid var(--accent-neon, #D7EC2D); border-radius: 20px; background: #111; color: #fff; box-sizing: border-box; }
    .stream-fenster::backdrop { background: rgba(0, 0, 0, .85); }
    .stream-kopf { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
    .stream-kopf h3 { margin: 0; font-size: 1.15rem; color: #fff; overflow-wrap: anywhere; }
    .stream-kopf .btn-abo { color: #fff; flex: none; }
    .stream-video { aspect-ratio: 16 / 9; background: #000; border-radius: 12px; overflow: hidden; }
    .stream-video iframe { width: 100%; height: 100%; border: 0; display: block; }
    .stream-hinweis { margin: 12px 0 0; font-size: .95rem; color: #ccc; }
    .stream-hinweis a { color: var(--accent-neon, #D7EC2D); }` }));
  document.body.append(fenster);
})();
