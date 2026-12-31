// =============================================
// NEON CELLE — Änderungen aus dem Website-Editor anzeigen
// Texte, Bilder, Links und ausgeblendete Bereiche liegen in Supabase (Tabelle seiten_aenderungen).
// Mit ?edit=1 lädt diese Datei zusätzlich den Editor (seiten-editor.js).
// =============================================
(function () {
  const EDIT = new URLSearchParams(location.search).get('edit') === '1';
  const SEITE = location.pathname.split('/').pop() || 'index.html';

  // Bereiche, die von Skripten gefüllt werden. Die pflegt man in den anderen Admin-Bereichen.
  const TABU = [
    '#seiten-editor', '.neujahr', '#eventsTimeline', '#bild-galerie', '#team-cards-target', '#main-faq-target', '.bible-container',
    '#countdown', '#countdown-label', '.year-progress-wrap', '#monthCards', '.stat-num',
    '[data-kalender-abo]', '[data-theme-toggle]', '.nav-toggle', 'dialog', 'script', 'style', 'template'
  ].join(',');

  const glatt = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  const tabu = e => !!e.closest(TABU);
  const eigenerText = e => [...e.childNodes].some(k => k.nodeType === 3 && k.textContent.trim());

  // Nur Text mit einfacher Formatierung, Farb-Spans und Links
  function istText(e) {
    if (!e || e.nodeType !== 1 || tabu(e) || /^(IMG|INPUT|TEXTAREA|SELECT|IFRAME|SVG|VIDEO|BODY|HTML|MAIN|UL|OL)$/i.test(e.tagName)) return false;
    if (e.querySelector(TABU) || e.querySelector('[id]')) return false;
    return [...e.querySelectorAll('*')].every(k => /^(B|STRONG|I|EM|U|BR|SPAN|A)$/.test(k.tagName)) && glatt(e.textContent) !== '';
  }

  function sichereUrl(u) {
    u = String(u || '').trim();
    return /^(https?:\/\/|mailto:|tel:|#)/i.test(u) || /^[a-z0-9_\-./]+(\?\S*)?(#\S*)?$/i.test(u) ? u : '';
  }

  // Gespeichertes HTML neu aufbauen: nur erlaubte Elemente, bei Spans die Klasse, bei Links das Ziel
  function saeubere(html) {
    const t = document.createElement('template');
    t.innerHTML = String(html || '');
    const ERLAUBT = { B: 'strong', STRONG: 'strong', I: 'em', EM: 'em', U: 'u', BR: 'br', SPAN: 'span', A: 'a' };
    (function gehe(n) {
      [...n.childNodes].forEach(k => {
        if (k.nodeType === 3) return;
        if (k.nodeType !== 1 || /^(script|style|template)$/i.test(k.tagName)) return k.remove();
        gehe(k);
        const name = ERLAUBT[k.tagName];
        if (!name) {
          if (k.tagName === 'DIV' || k.tagName === 'P') k.before(document.createElement('br'));
          return k.replaceWith(...k.childNodes);
        }
        const neu = document.createElement(name);
        const klasse = (k.getAttribute('class') || '').replace(/[^\w\- ]/g, '').trim();
        if (klasse && (name === 'span' || name === 'a')) neu.className = klasse;
        if (name === 'a') {
          const ziel = sichereUrl(k.getAttribute('href'));
          if (ziel) neu.setAttribute('href', ziel);
          if (k.getAttribute('target') === '_blank') { neu.target = '_blank'; neu.rel = 'noopener'; }
        }
        neu.append(...k.childNodes);
        k.replaceWith(neu);
      });
    })(t.content);
    return t.innerHTML.replace(/(<br>)+$/, '');
  }

  // Das Menü ist auf allen Seiten gleich, der Rest gehört zur jeweiligen Seite
  const bereichVon = e => e.closest('.navbar') ? '*' : SEITE;

  function wegZu(e) {
    const teile = [];
    for (let n = e; n && n !== document.body; n = n.parentElement) {
      if (n.classList.contains('navbar')) { teile.unshift('.navbar'); return teile.join(' > '); }
      if (n.id) { teile.unshift('#' + CSS.escape(n.id)); return teile.join(' > '); }
      let i = 1;
      for (let s = n.previousElementSibling; s; s = s.previousElementSibling) if (s.tagName === n.tagName) i++;
      teile.unshift(`${n.tagName.toLowerCase()}:nth-of-type(${i})`);
    }
    return ['body', ...teile].join(' > ');
  }
  // Erkennungszeichen, damit nach einem Umbau der Seite nicht der falsche Bereich verschwindet
  const kennung = e => e.tagName + '.' + [...e.classList].filter(k => !/^(se|sc)-/.test(k) && k !== 'active').join('.');
  const ohneIndex = u => String(u || '').replace(/^index\.html(?=#)/, '');

  // Die Bildgröße steht als Anhang an der Adresse, z. B. Logo.png#groesse=140 (Prozent der normalen Größe)
  function zerlegeBild(wert) {
    const t = /^(.*?)#groesse=(\d{2,3})$/.exec(wert || '');
    return t ? { adresse: t[1], groesse: Math.min(400, Math.max(20, +t[2])) } : { adresse: wert || '', groesse: 100 };
  }
  const groessen = new Map(); // Bild -> { prozent, stand }
  function setzeGroesse(img, prozent) {
    if (prozent === 100 && !groessen.has(img)) return;
    const g = groessen.get(img) || {};
    groessen.set(img, g);
    g.prozent = prozent;
    if (!img.complete || !img.naturalWidth) return img.addEventListener('load', () => setzeGroesse(img, g.prozent), { once: true });
    const stand = [prozent, innerWidth, img.src].join();
    if (g.stand === stand) return;
    // Erst die normale Größe auf diesem Gerät messen, dann vergrößern: so passt es auf Handy und Computer
    const stil = img.style;
    ['width', 'height', 'max-width', 'max-height', 'flex-shrink'].forEach(n => stil.removeProperty(n));
    const w = img.offsetWidth, h = img.offsetHeight;
    if (!w) { g.stand = ''; return; } // gerade ausgeblendet
    g.stand = stand;
    if (prozent === 100) return;
    const leiste = img.closest('.navbar'); // im Menü muss der Menü-Knopf frei bleiben
    const platz = leiste ? leiste.clientWidth * .55 : document.documentElement.clientWidth - 24;
    const faktor = Math.min(prozent / 100, Math.max(1, platz / w));
    stil.setProperty('max-width', 'none');
    stil.setProperty('max-height', 'none');
    stil.setProperty('flex-shrink', '0');
    stil.setProperty('width', Math.round(w * faktor) + 'px', 'important');
    stil.setProperty('height', Math.round(h * faktor) + 'px', 'important');
  }
  addEventListener('resize', () => groessen.forEach((g, img) => { g.stand = ''; setzeGroesse(img, g.prozent); }));

  function wendeAn(r) {
    let e;
    try { e = document.querySelector(r.selector); } catch { return; }
    if (!e || tabu(e)) return;
    if (r.art === 'text') {
      if (document.activeElement === e) return;
      const neu = saeubere(r.wert);
      if (glatt(e.innerHTML) === glatt(r.orig) && e.innerHTML !== neu) e.innerHTML = neu;
    } else if (r.art === 'bild') {
      const { adresse, groesse } = zerlegeBild(sichereUrl(r.wert));
      if (e.tagName !== 'IMG' || !adresse) return;
      if (e.getAttribute('src') === r.orig && adresse !== r.orig) e.setAttribute('src', adresse);
      if (e.getAttribute('src') === adresse) setzeGroesse(e, groesse);
    } else if (r.art === 'link') {
      const u = sichereUrl(r.wert);
      if (e.tagName === 'A' && u && ohneIndex(e.getAttribute('href')) === ohneIndex(r.orig)) e.setAttribute('href', u);
    } else if (r.art === 'hide' && kennung(e) === r.orig) {
      if (EDIT) e.classList.add('sc-versteckt'); else e.style.display = 'none';
    }
  }

  const zeilen = new Map(); // "seite|selector|art" -> Zeile
  const schluessel = r => `${r.seite}|${r.selector}|${r.art}`;
  const merkname = 'seiten-aenderungen-' + SEITE;

  async function lade() {
    if (typeof sb === 'undefined' || !sb) return [];
    if (!EDIT) {
      try {
        const m = JSON.parse(sessionStorage.getItem(merkname));
        if (m && Date.now() - m.zeit < 60000) return m.liste;
      } catch { /* neu laden */ }
    }
    const { data, error } = await sb.from('seiten_aenderungen').select('seite,selector,art,wert,orig').eq('site', SITE).in('seite', ['*', SEITE]);
    if (error) return [];
    try { sessionStorage.setItem(merkname, JSON.stringify({ zeit: Date.now(), liste: data })); } catch { /* privater Modus */ }
    return data;
  }

  window.SeitenInhalt = { SEITE, tabu, istText, eigenerText, saeubere, sichereUrl, bereichVon, wegZu, kennung, zerlegeBild, setzeGroesse, groessen, zeilen, schluessel, merkname };

  (async () => {
    const liste = await lade().catch(() => []);
    liste.forEach(r => zeilen.set(schluessel(r), r));
    const alle = () => liste.forEach(r => { if (zeilen.has(schluessel(r))) wendeAn(r); });
    alle();
    // Menü und Texte aus dem Bereich "Texte" kommen etwas später dazu
    if (liste.length) {
      let n = 0;
      const uhr = setInterval(() => { alle(); if (++n > 10 || window.__editorBereit) clearInterval(uhr); }, 400);
    }
    if (EDIT) document.body.append(Object.assign(document.createElement('script'), { src: 'seiten-editor.js' }));
  })();
})();
