// NEON CELLE — App für alle: Termine, Vers des Tages, Galerie, Umfragen, Team.
// Ohne Anmeldung und ohne Chat. Zeigt dieselben Daten wie die Website (config.js / Supabase).
(function () {
  const $ = (s, w = document) => w.querySelector(s);
  const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const KURZ = ['JAN', 'FEB', 'MÄR', 'APR', 'MAI', 'JUN', 'JUL', 'AUG', 'SEP', 'OKT', 'NOV', 'DEZ'];
  const TITEL = { start: 'Start', termine: 'Termine', galerie: 'Galerie', umfragen: 'Umfragen', team: 'Team', optionen: 'Einstellungen' };
  const leer = (titel, text) => `<div class="leer"><b>${titel}</b>${text}</div>`;
  const bild = wert => { const u = bildUrl(wert); return u.startsWith('bilder/') ? '../' + u : u; };

  // ---------- Reiter ----------
  const leiste = $('#tabs'), knoepfe = [...leiste.querySelectorAll('button')];
  const stelle = {}; // Scrollhöhe je Reiter merken
  let aktiv = '';
  function zeige(name, merken = true) {
    if (!TITEL[name]) name = 'start';
    if (aktiv === name) { if (merken) scrollTo({ top: 0, behavior: 'smooth' }); return; }
    stelle[aktiv] = scrollY;
    aktiv = name;
    document.querySelectorAll('[data-seite]').forEach(s => { s.hidden = s.dataset.seite !== name; });
    knoepfe.forEach((k, i) => {
      if (k.dataset.tab === name) { k.setAttribute('aria-current', 'page'); leiste.style.setProperty('--platz', i); }
      else k.removeAttribute('aria-current');
    });
    $('#titel').textContent = TITEL[name];
    scrollTo(0, stelle[name] || 0);
    if (merken) history.pushState(null, '', '#' + name);
  }
  addEventListener('popstate', () => zeige(location.hash.slice(1), false));

  // Leiste mit Glas-Blase: antippen oder schieben. Beim Loslassen wird gewählt.
  function glasBlase(leiste, waehle) {
    const alle = [...leiste.querySelectorAll('button')];
    let start = null, zieht = false, vorher = 0, geradeGezogen = false;
    const platz = e => {
      const links = alle[0].getBoundingClientRect().left;
      return Math.max(0, Math.min(alle.length - 1, (e.clientX - links) / alle[0].offsetWidth - .5));
    };
    const setze = p => leiste.style.setProperty('--platz', p);
    leiste.addEventListener('pointerdown', e => { if (e.isPrimary && e.button === 0) { start = e.clientX; geradeGezogen = false; } });
    leiste.addEventListener('pointermove', e => {
      if (start === null || !e.isPrimary) return;
      if (!zieht) {
        if (Math.abs(e.clientX - start) < 8) return;
        zieht = true;
        vorher = leiste.style.getPropertyValue('--platz') || 0;
        leiste.setPointerCapture(e.pointerId);
        leiste.classList.add('zieht');
      }
      const p = platz(e);
      setze(p);
      alle.forEach((k, i) => k.classList.toggle('unter', i === Math.round(p)));
    });
    const ende = (e, gilt) => {
      if (zieht) {
        leiste.classList.remove('zieht');
        alle.forEach(k => k.classList.remove('unter'));
        geradeGezogen = true;
        setTimeout(() => { geradeGezogen = false; }, 50);
        if (gilt) { const i = Math.round(platz(e)); setze(i); waehle(alle[i], true); } else setze(vorher);
      }
      start = null; zieht = false;
    };
    leiste.addEventListener('pointerup', e => ende(e, true));
    leiste.addEventListener('pointercancel', e => ende(e, false));
    document.addEventListener('pointerup', () => { if (!zieht) start = null; });
    leiste.addEventListener('click', e => {
      const k = e.target.closest('button');
      if (!k || geradeGezogen) return;
      setze(alle.indexOf(k));
      waehle(k, false);
    });
  }
  glasBlase(leiste, (k, gezogen) => { if (!gezogen || k.dataset.tab !== aktiv) zeige(k.dataset.tab); });

  // ---------- Daten: erst den letzten Stand vom Gerät, dann frisch aus Supabase ----------
  const speicher = {
    lies(n) { try { return JSON.parse(localStorage.getItem('neon_app_' + n)); } catch (e) { return null; } },
    merke(n, d) { try { localStorage.setItem('neon_app_' + n, JSON.stringify(d)); } catch (e) { /* privater Modus */ } }
  };
  const fehlt = new Set();
  const netzHinweis = () => { $('#offline').hidden = navigator.onLine && !fehlt.size; };
  addEventListener('offline', netzHinweis);
  async function hole(name, laden, malen, ziel) {
    const alt = speicher.lies(name);
    if (alt) malen(alt);
    try {
      if (!sb) throw new Error('Supabase nicht geladen');
      const neu = await laden();
      fehlt.delete(name);
      if (JSON.stringify(neu) !== JSON.stringify(alt)) malen(neu);
      speicher.merke(name, neu);
    } catch (e) {
      console.warn('Nicht geladen:', name, e);
      fehlt.add(name);
      if (!alt) ziel.forEach(z => { $(z).innerHTML = leer('Das hat nicht geladen.', 'Prüf dein Internet und öffne die App noch mal.'); });
    }
    netzHinweis();
  }

  // ---------- Termine ----------
  const datum = s => { const [y, m, t] = String(s || '').slice(0, 10).split('-').map(Number); return new Date(y, m - 1, t); };
  const heute = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  function wann(ev) {
    const tage = Math.round((datum(ev.date) - heute()) / 864e5);
    const wochentag = datum(ev.date).toLocaleDateString('de-DE', { weekday: 'long' });
    const zeit = ev.time ? `, ${ev.time}${/uhr/i.test(ev.time) ? '' : ' Uhr'}` : '';
    return (tage < 0 ? 'Läuft gerade' : tage === 0 ? 'Heute' : tage === 1 ? 'Morgen' : tage < 7 ? wochentag : `${wochentag}, in ${tage} Tagen`) + zeit;
  }
  function terminZeile(ev) {
    const d = datum(ev.date), e = ev.endDate && ev.endDate !== ev.date ? datum(ev.endDate) : null;
    const link = sicherUrl(ev.link), vorbei = (e || d) < heute();
    return `<article class="zeile${vorbei ? ' vorbei' : d <= heute() ? ' jetzt' : ''}">
      <span class="tag"><b>${d.getDate()}</b><span>${KURZ[d.getMonth()]}</span>${e ? `<span class="bis">bis ${e.getDate()}.${e.getMonth() + 1}.</span>` : ''}</span>
      <div><b>${esc(ev.title)}</b><small class="hinweis">${vorbei ? 'Vorbei' : esc(wann(ev))}</small>
      ${ev.desc ? `<small class="voll-text">${esc(ev.desc)}</small>` : ''}
      ${link ? `<a class="mehr" href="${esc(link)}" target="_blank" rel="noopener">Mehr Infos</a>` : ''}${!vorbei && ev.id ? zusageKnopf(ev.id) : ''}</div></article>`;
  }
  // Drei Ansichten: Monatskalender, Liste, Jahr. Die Wahl bleibt gespeichert.
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const erster = ev => String(ev.date).slice(0, 10);
  const letzter = ev => { const e = String(ev.endDate || '').slice(0, 10); return e > erster(ev) ? e : erster(ev); };
  const imMonat = m => termine.filter(ev => erster(ev).slice(0, 7) <= m && m <= letzter(ev).slice(0, 7));
  const kal = { ansicht: speicher.lies('ansicht') || 'monat', monat: iso(new Date()).slice(0, 7), tag: null, jahr: new Date().getFullYear() };
  const pfeil = (ziel, text, form) => `<button type="button" class="rund" data-blaettern="${ziel}" aria-label="${text}"><svg viewBox="0 0 24 24"><path d="${form}"/></svg></button>`;
  const LINKS = 'm15 5-7 7 7 7', RECHTS = 'm9 5 7 7-7 7';
  let termine = [];

  function maleTermine(daten) {
    termine = daten.concat(window.FREIZEIT || []).filter(ev => !isNaN(datum(ev.date)))
      .sort((a, b) => datum(a.date) - datum(b.date) || String(a.time || '').localeCompare(b.time || ''));
    const naechster = termine.find(ev => letzter(ev) >= iso(new Date()));
    $('#naechstes').innerHTML = naechster ? terminZeile(naechster) : `<div class="karte"><b>Gerade steht kein Termin an.</b><p>Neue Events stehen hier, sobald sie feststehen.</p></div>`;
    maleAnsicht();
  }
  function zeilen(ziel, liste) {
    liste.forEach(ev => {
      ziel.insertAdjacentHTML('beforeend', terminZeile(ev));
      if (ev === window.FREIZEIT && window.freizeitStreams && letzter(ev) >= iso(new Date())) ziel.append(window.freizeitStreams());
    });
  }
  function maleAnsicht() {
    const ziel = $('#termine');
    ziel.innerHTML = '';
    const umschalter = [...$('#ansicht').querySelectorAll('button')];
    if (!umschalter.some(b => b.value === kal.ansicht)) kal.ansicht = 'monat';
    umschalter.forEach((b, i) => {
      b.setAttribute('aria-pressed', b.value === kal.ansicht);
      if (b.value === kal.ansicht) $('#ansicht').style.setProperty('--platz', i);
    });
    ({ monat: maleMonat, liste: maleListe, jahr: maleJahr })[kal.ansicht](ziel);
  }
  function maleListe(ziel) {
    const kommend = termine.filter(ev => letzter(ev) >= iso(new Date()));
    if (!kommend.length) { ziel.innerHTML = leer('Gerade steht kein Termin an.', 'Neue Events stehen hier, sobald sie feststehen.'); return; }
    let monat = '';
    kommend.forEach(ev => {
      const d = datum(ev.date), m = `${MONATE[d.getMonth()]} ${d.getFullYear()}`;
      if (m !== monat) { monat = m; ziel.insertAdjacentHTML('beforeend', `<h2>${m}</h2>`); }
      zeilen(ziel, [ev]);
    });
  }
  function maleMonat(ziel) {
    const [j, m] = kal.monat.split('-').map(Number), name = `${MONATE[m - 1]} ${j}`;
    const luecke = (new Date(j, m - 1, 1).getDay() + 6) % 7; // Woche beginnt am Montag
    const jetzt = iso(new Date());
    let felder = '';
    for (let t = 1; t <= new Date(j, m, 0).getDate(); t++) {
      const tag = `${kal.monat}-${String(t).padStart(2, '0')}`;
      const da = termine.filter(ev => erster(ev) <= tag && tag <= letzter(ev));
      const text = `${t}. ${MONATE[m - 1]}, ${da.length ? da.map(ev => ev.title).join(', ') : 'kein Termin'}`;
      felder += `<button type="button" class="kal-tag${tag === jetzt ? ' heute' : ''}${da.length ? ' voll' : ''}" data-tag="${tag}" aria-pressed="${tag === kal.tag}" aria-label="${esc(text)}"${t === 1 ? ` style="grid-column-start:${luecke + 1}"` : ''}>${t}<span class="punkte">${da.slice(0, 3).map(ev => `<i class="art-${/^(neon|special|freizeit)$/.test(ev.type) ? ev.type : 'default'}"></i>`).join('')}</span></button>`;
    }
    ziel.innerHTML = `<section class="kalender" aria-label="${name}">
      <div class="kal-kopf">${pfeil(-1, 'Vorheriger Monat', LINKS)}<b aria-live="polite">${name}</b>${pfeil(1, 'Nächster Monat', RECHTS)}</div>
      <div class="kal-woche" aria-hidden="true">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(t => `<span>${t}</span>`).join('')}</div>
      <div class="kal-gitter">${felder}</div>
      ${kal.monat !== jetzt.slice(0, 7) ? '<button type="button" class="kal-heute">Zurück zu heute</button>' : ''}</section>
      <h2>${kal.tag ? datum(kal.tag).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }) : 'Termine im ' + name}</h2>`;
    const gezeigt = kal.tag ? termine.filter(ev => erster(ev) <= kal.tag && kal.tag <= letzter(ev)) : imMonat(kal.monat);
    if (gezeigt.length) zeilen(ziel, gezeigt);
    else ziel.insertAdjacentHTML('beforeend', `<p class="nichts">${kal.tag ? 'An diesem Tag' : 'In diesem Monat'} steht nichts an.</p>`);
  }
  function maleJahr(ziel) {
    const jetzt = iso(new Date()).slice(0, 7);
    ziel.innerHTML = `<div class="kal-kopf jahr-kopf">${pfeil(-1, 'Vorheriges Jahr', LINKS)}<b aria-live="polite">${kal.jahr}</b>${pfeil(1, 'Nächstes Jahr', RECHTS)}</div>
      <div class="jahr">${MONATE.map((name, i) => {
        const m = `${kal.jahr}-${String(i + 1).padStart(2, '0')}`, da = imMonat(m);
        return `<button type="button" class="monat${m === jetzt ? ' heute' : ''}${da.length ? ' voll' : ''}" data-monat="${m}"><b>${name}</b>${da.slice(0, 2).map(ev => `<small>${esc(ev.title)}</small>`).join('')}${da.length > 2 ? `<small>und ${da.length - 2} mehr</small>` : ''}</button>`;
      }).join('')}</div>`;
  }
  function blaettern(schritt) {
    if (kal.ansicht === 'jahr') kal.jahr += schritt;
    else {
      const [j, m] = kal.monat.split('-').map(Number);
      kal.monat = iso(new Date(j, m - 1 + schritt, 1)).slice(0, 7);
      kal.tag = null;
    }
    maleAnsicht();
    const knopf = $(`#termine [data-blaettern="${schritt}"]`);
    if (knopf) knopf.focus({ preventScroll: true });
  }
  $('#termine').addEventListener('click', e => {
    const k = e.target.closest('button');
    if (!k) return;
    if (k.dataset.blaettern) blaettern(Number(k.dataset.blaettern));
    else if (k.dataset.tag) {
      kal.tag = kal.tag === k.dataset.tag ? null : k.dataset.tag;
      maleAnsicht();
      $(`#termine [data-tag="${k.dataset.tag}"]`).focus({ preventScroll: true });
    } else if (k.dataset.monat) { kal.monat = k.dataset.monat; kal.tag = null; kal.ansicht = 'monat'; maleAnsicht(); scrollTo(0, 0); }
    else if (k.classList.contains('kal-heute')) { kal.monat = iso(new Date()).slice(0, 7); kal.tag = null; maleAnsicht(); }
  });
  // Wischen blättert um
  let wisch = null;
  $('#termine').addEventListener('touchstart', e => {
    wisch = e.touches.length === 1 && e.target.closest('.kal-gitter, .jahr') ? [e.touches[0].clientX, e.touches[0].clientY] : null;
  }, { passive: true });
  $('#termine').addEventListener('touchend', e => {
    if (!wisch) return;
    const x = e.changedTouches[0].clientX - wisch[0], y = e.changedTouches[0].clientY - wisch[1];
    wisch = null;
    if (Math.abs(x) > 50 && Math.abs(x) > Math.abs(y) * 1.5) { e.preventDefault(); blaettern(x < 0 ? 1 : -1); }
  });
  glasBlase($('#ansicht'), k => {
    if (kal.ansicht === k.value) return;
    kal.ansicht = k.value;
    kal.tag = null;
    speicher.merke('ansicht', k.value);
    setTimeout(maleAnsicht, 220); // erst gleitet die Blase, dann wechselt der Inhalt
  });

  // ---------- "Ich komme": Alle sehen nur die Zahl ----------
  // Live-Frage und Kennung teilt sich die App mit der Website (live.js)
  const { geraet, liveOeffnen, liveBlatt } = neonLive({ speicher, zurueck: '#start', beimSchliessen: () => standLaden() });
  let zahlen = null; // null = Funktion in Supabase noch nicht eingerichtet oder kein Internet
  let dabei = speicher.lies('dabei') || [];
  function zusageKnopf(id) {
    if (!zahlen) return '';
    const an = dabei.includes(id), n = zahlen[id] || 0;
    const text = !n ? 'Noch keine Zusagen' : an ? (n === 1 ? 'Du bist dabei' : `Du und ${n - 1} ${n === 2 ? 'weitere Person' : 'andere'}`) : n === 1 ? '1 kommt schon' : `${n} kommen schon`;
    return `<span class="zusage"><button type="button" data-zusage="${id}" aria-pressed="${an}">${an ? 'Bin dabei' : 'Ich komme'}</button><small>${text}</small></span>`;
  }
  document.addEventListener('click', async e => {
    const k = e.target.closest('[data-zusage]');
    if (!k) return;
    const id = Number(k.dataset.zusage), an = !dabei.includes(id);
    document.querySelectorAll(`[data-zusage="${id}"]`).forEach(b => { b.disabled = true; });
    try {
      const { data, error } = await sb.rpc('zusage_setzen', { p_event: id, p_geraet: geraet(), p_dabei: an });
      if (error) throw error;
      zahlen[id] = data;
      dabei = an ? [...dabei, id] : dabei.filter(x => x !== id);
      speicher.merke('dabei', dabei);
      document.querySelectorAll(`[data-zusage="${id}"]`).forEach(b => { b.parentElement.outerHTML = zusageKnopf(id); });
      if (an && k.dataset.zusage && !matchMedia('(prefers-reduced-motion: reduce)').matches) konfetti();
    } catch (err) {
      console.warn('Zusage nicht gespeichert', err);
      document.querySelectorAll(`[data-zusage="${id}"]`).forEach(b => { b.disabled = false; b.nextElementSibling.textContent = 'Hat nicht geklappt, versuch es noch mal'; });
    }
  });
  function konfetti() {
    const feld = document.createElement('div');
    feld.className = 'konfetti';
    feld.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 36; i++) {
      const s = document.createElement('i');
      s.style.cssText = `left:${Math.random() * 100}%;background:${['#d7ec2d', '#de5d93', '#fff', '#6fd3ff'][i % 4]};animation-delay:${Math.random() * .35}s;--weg:${(Math.random() * 160 - 80).toFixed()}px;--dreh:${(Math.random() * 900).toFixed()}deg`;
      feld.append(s);
    }
    document.body.append(feld);
    setTimeout(() => feld.remove(), 2600);
  }

  // ---------- Gebetsanliegen: lesen können nur Leiter mit dem Recht "gebete" ----------
  $('#gebet-karte').onclick = () => {
    const blatt = umfrageBlatt('Gebetsanliegen', `<p class="umfrage-text">Schreib uns, wofür wir beten sollen. Nur Leiter mit Zugang können es lesen.</p><form>
      <label class="feld"><span>Dein Anliegen</span><textarea name="text" rows="6" maxlength="1000" required></textarea></label>
      <label class="feld"><span>Dein Name (freiwillig)</span><input name="name" maxlength="60" autocomplete="off"><small>Ohne Namen wissen wir nicht, von wem es ist.</small></label>
      <label class="antwort"><input type="checkbox" required><span>Ich bin einverstanden, dass Neon Celle mein Anliegen speichert und die Leiter es lesen. Es wird nach 90 Tagen gelöscht.</span></label>
      <p class="fehler" role="alert"></p><button class="knopf voll">Absenden</button></form>
      <div class="hilfe"><b>Geht es dir gerade richtig schlecht?</b><p>Hier hört dir sofort jemand zu, kostenlos und anonym:</p>
        <a href="tel:116111">Nummer gegen Kummer: 116 111</a><a href="tel:08001110111">Telefonseelsorge: 0800 111 0 111</a><p>In Lebensgefahr: <a href="tel:112">112</a></p></div>`);
    const form = $('form', blatt);
    form.onsubmit = async e => {
      e.preventDefault();
      const knopf = $('.knopf', form), fehler = $('.fehler', form), text = form.elements.text.value.trim();
      if (text.length < 3) { fehler.textContent = 'Schreib bitte ein paar Worte.'; return; }
      fehler.textContent = '';
      knopf.disabled = true;
      try {
        const { error } = await sb.rpc('gebet_senden', { p_site: SITE, p_text: text, p_name: form.elements.name.value.trim() || null });
        if (error) throw error;
        form.outerHTML = leer('Danke für dein Vertrauen.', 'Dein Anliegen ist angekommen.');
      } catch (err) {
        console.warn('Gebet nicht gesendet', err);
        fehler.textContent = 'Das hat nicht geklappt. Dein Text ist noch da, versuch es gleich noch mal.';
        knopf.disabled = false;
      }
    };
  };

  // ---------- Live-Frage mit Wortwolke ----------
  async function standLaden() {
    try {
      const { data, error } = await sb.rpc('app_stand', { p_site: SITE });
      if (error) throw error;
      const neu = JSON.stringify(data.zusagen) !== JSON.stringify(zahlen);
      zahlen = data.zusagen;
      if (neu && speicher.lies('termine')) maleTermine(speicher.lies('termine'));
      $('#gebet-karte').hidden = false;
      $('#live-karte').hidden = !data.live;
      if (data.live) $('#live-karte-frage').textContent = data.live.frage;
      return data;
    } catch (e) { console.warn('Mitmachen nicht geladen', e); }
  }
  $('#live-karte').onclick = liveOeffnen;

  // ---------- Vers des Tages (gleiche Rechnung wie bibelversladen.js) ----------
  function maleVers(verse) {
    const n = new Date();
    const imJahr = Math.floor((Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) - Date.UTC(n.getFullYear(), 0, 0)) / 864e5);
    const tag = (n.getFullYear() % 3) * 365 + imJahr;
    const v = verse.find(x => Number(x.tag) === tag) || verse[tag % verse.length];
    if (!v) { $('#vers-text').textContent = 'Heute ist kein Vers eingetragen.'; return; }
    $('#vers-text').textContent = v.vers;
    $('#vers-stelle').textContent = v.stelle;
    herz('verse_day_' + v.tag);
    $('#vers-teilen').hidden = false;
    $('#vers-teilen').onclick = () => versTeilen(v, '../logo_ohne_text.png');
  }
  async function herz(schluessel) {
    const knopf = $('#herz'), merker = 'user_liked_' + schluessel;
    let an = false, zahl = 0;
    try { an = localStorage.getItem(merker) === 'true'; } catch (e) { /* privater Modus */ }
    const zeigen = () => { knopf.setAttribute('aria-pressed', an); $('#herz-zahl').textContent = zahl || ''; };
    try {
      const { data, error } = await sb.from('vers_likes').select('anzahl').eq('site', SITE).eq('vers_key', schluessel).maybeSingle();
      if (error) throw error;
      zahl = data ? data.anzahl : 0;
    } catch (e) { knopf.hidden = true; return; } // ohne Internet kein Herz
    zeigen();
    knopf.hidden = false;
    knopf.onclick = async () => {
      knopf.disabled = true;
      try {
        const { data, error } = await sb.rpc('vers_like', { p_site: SITE, p_key: schluessel, p_delta: an ? -1 : 1 });
        if (error) throw error;
        zahl = data; an = !an;
        try { localStorage.setItem(merker, String(an)); } catch (e) { /* privater Modus */ }
        zeigen();
      } catch (e) { console.warn('Herz nicht gespeichert', e); }
      knopf.disabled = false;
    };
  }

  // ---------- Galerie ----------
  function maleGalerie(liste) {
    // Beim Hochladen landet oft nur der Dateiname in der Beschreibung, den will keiner lesen
    liste = liste.map(b => ({ ...b, beschreibung: /\.(jpe?g|png|webp|gif|heic)$/i.test((b.beschreibung || '').trim()) ? '' : b.beschreibung }));
    const ziel = $('#galerie'), gross = $('#bilder');
    if (!liste.length) { ziel.innerHTML = leer('Noch keine Bilder.', 'Schau solange auf Instagram vorbei.'); return; }
    ziel.innerHTML = `<div class="bilder">${liste.map((b, i) => `<button type="button" data-bild="${i}" aria-label="${esc(b.beschreibung || 'Bild ' + (i + 1))} groß ansehen"><img src="${esc(bild(b.bilderpfad))}" alt="" loading="lazy"></button>`).join('')}</div>`;
    ziel.onclick = e => {
      const k = e.target.closest('[data-bild]');
      if (!k) return;
      gross.innerHTML = `<button type="button" class="zu">Schließen</button><div class="reihe" tabindex="0">${liste.map((b, i) => `<figure><img src="${esc(bild(b.bilderpfad))}" alt="${esc(b.beschreibung || 'Bild ' + (i + 1))}" loading="lazy">${b.beschreibung ? `<figcaption>${esc(b.beschreibung)}</figcaption>` : ''}</figure>`).join('')}</div>`;
      $('.zu', gross).onclick = () => gross.close();
      gross.showModal();
      const reihe = $('.reihe', gross);
      reihe.scrollLeft = reihe.clientWidth * k.dataset.bild;
    };
  }

  // ---------- Team ----------
  function maleTeam(liste) {
    const ziel = $('#team'), blatt = $('#blatt');
    if (!liste.length) { ziel.innerHTML = leer('Hier steht bald unser Team.', ''); return; }
    const foto = m => m.image ? `<img class="foto" src="${esc(bild(m.image))}" alt="" loading="lazy">` : `<span class="foto">${esc((m.name || '?')[0])}</span>`;
    ziel.innerHTML = liste.map((m, i) => `<button type="button" class="zeile" data-person="${i}">${foto(m)}<div><b>${esc(m.name)}</b>${m.ueberMich ? `<small class="kurz">${esc(m.ueberMich)}</small>` : ''}</div></button>`).join('');
    ziel.onclick = e => {
      const k = e.target.closest('[data-person]');
      if (!k) return;
      const m = liste[k.dataset.person];
      const punkt = (t, w) => w ? `<dt>${t}</dt><dd>${esc(w)}</dd>` : '';
      blatt.innerHTML = `<div class="person">${m.image ? `<img src="${esc(bild(m.image))}" alt="${esc(m.name)}">` : ''}<h2>${esc(m.name)}</h2>
        <dl>${punkt('Dabei seit', m.dabeiSeit)}${punkt('Über mich', m.ueberMich)}${punkt('Fun Fact', m.funFact)}</dl>
        ${m.instagram ? `<a class="knopf zweit" href="https://instagram.com/${encodeURIComponent(m.instagram.replace(/^@/, ''))}" target="_blank" rel="noopener">Instagram</a>` : ''}
        ${m.email ? `<a class="knopf zweit" href="mailto:${esc(m.email)}">E-Mail schreiben</a>` : ''}
        <button type="button" class="knopf voll">Schließen</button></div>`;
      $('button', blatt).onclick = () => blatt.close();
      blatt.showModal();
      blatt.scrollTop = 0;
    };
  }
  // ---------- Umfragen (gleiche Tabellen wie abstimmen.js) ----------
  const mitgemacht = () => speicher.lies('mitgemacht') || [];
  let umfragenListe = [];
  function maleUmfragen(liste) {
    umfragenListe = liste;
    const ziel = $('#umfragen'), fertig = mitgemacht();
    if (!liste.length) { ziel.innerHTML = leer('Gerade läuft keine Umfrage.', 'Schau später noch mal vorbei.'); return; }
    ziel.innerHTML = liste.map(u => {
      const innen = `<div><b>${esc(u.titel)}</b>${u.beschreibung ? `<small>${esc(u.beschreibung)}</small>` : ''}</div>`;
      if (u.custom_link) { const l = sicherUrl(u.custom_link); return l ? `<a class="zeile" href="${esc(l)}" target="_blank" rel="noopener">${innen}<span class="status an">Öffnen</span></a>` : ''; }
      const war = fertig.includes(u.id);
      return `<button type="button" class="zeile" data-umfrage="${u.id}">${innen}<span class="status${war ? '' : ' an'}">${war ? 'Mitgemacht' : 'Mitmachen'}</span></button>`;
    }).join('');
  }
  $('#umfragen').addEventListener('click', e => {
    const k = e.target.closest('[data-umfrage]');
    if (k) oeffneUmfrage(Number(k.dataset.umfrage));
  });
  function umfrageBlatt(titel, inhalt) {
    const blatt = $('#umfrage-blatt');
    blatt.innerHTML = `<div class="blatt-kopf"><button type="button" class="rund" aria-label="Schließen"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button><h2>${esc(titel)}</h2></div><div class="blatt-inhalt">${inhalt}</div>`;
    $('.blatt-kopf button', blatt).onclick = () => blatt.close();
    if (!blatt.open) blatt.showModal();
    blatt.scrollTop = 0;
    return blatt;
  }
  async function oeffneUmfrage(id) {
    umfrageBlatt('Umfrage', '<p>Lädt …</p>');
    let u;
    try {
      const { data, error } = await sb.from('umfragen')
        .select('id,titel,beschreibung,fragen:umfrage_fragen(id,frage_text,frage_typ,reihenfolge,optionen:umfrage_optionen(id,option_text,reihenfolge))')
        .eq('id', id).eq('site', SITE).eq('aktiv', true).maybeSingle();
      if (error) throw error;
      u = data;
    } catch (e) {
      console.warn('Umfrage nicht geladen', e);
      umfrageBlatt('Umfrage', leer('Das hat nicht geladen.', 'Prüf dein Internet und versuch es noch mal.'));
      return;
    }
    if (!$('#umfrage-blatt').open) return; // schon wieder geschlossen
    if (!u) { umfrageBlatt('Umfrage', leer('Diese Umfrage ist beendet.', '')); return; }
    const sortiert = l => [...l].sort((a, b) => a.reihenfolge - b.reihenfolge);
    const fragen = sortiert(u.fragen);
    const blatt = umfrageBlatt(u.titel, `${u.beschreibung ? `<p class="umfrage-text">${esc(u.beschreibung)}</p>` : ''}<form>${fragen.map(f => {
      const name = `frage-${f.id}`, wahl = sortiert(f.optionen);
      if (f.frage_typ === 'choice' || f.frage_typ === 'checkbox') return `<fieldset class="frage"><legend>${esc(f.frage_text)}</legend>${f.frage_typ === 'checkbox' ? '<small>Mehrere Antworten möglich</small>' : ''}${wahl.map(o => `<label class="antwort"><input type="${f.frage_typ === 'choice' ? 'radio' : 'checkbox'}" name="${name}" value="${o.id}"${f.frage_typ === 'choice' ? ' required' : ''}><span>${esc(o.option_text)}</span></label>`).join('')}</fieldset>`;
      const feld = f.frage_typ === 'dropdown'
        ? `<select name="${name}" required><option value="">Bitte wählen</option>${wahl.map(o => `<option value="${o.id}">${esc(o.option_text)}</option>`).join('')}</select>`
        : `<textarea name="${name}" rows="3"></textarea>`;
      return `<div class="frage"><label class="feld"><span>${esc(f.frage_text)}</span>${feld}</label></div>`;
    }).join('')}<p class="fehler" role="alert"></p><button class="knopf voll">Absenden</button><p class="umfrage-info">Wir speichern keinen Namen zu deinen Antworten.</p></form>`);
    const form = $('form', blatt), fehler = $('.fehler', form), knopf = $('.knopf', form);
    form.onsubmit = async e => {
      e.preventDefault();
      const werte = new FormData(form), antworten = [];
      fragen.forEach(f => werte.getAll(`frage-${f.id}`).forEach(w => {
        if (!w.trim()) return;
        if (['choice', 'checkbox', 'dropdown'].includes(f.frage_typ)) antworten.push({ frage_id: f.id, option_id: Number(w) });
        else antworten.push({ frage_id: f.id, freitext: w.trim() });
      }));
      if (!antworten.length) { fehler.textContent = 'Beantworte bitte mindestens eine Frage.'; return; }
      fehler.textContent = '';
      knopf.disabled = true;
      try {
        const { error } = await sb.rpc('umfrage_abstimmen', { p_umfrage_id: u.id, p_antworten: antworten });
        if (error) throw error;
        speicher.merke('mitgemacht', [...new Set([...mitgemacht(), u.id])]);
        maleUmfragen(umfragenListe);
        umfrageBlatt(u.titel, leer('Danke fürs Mitmachen!', 'Deine Antwort ist gespeichert.'));
      } catch (err) {
        console.warn('Umfrage nicht gesendet', err);
        fehler.textContent = 'Das hat nicht geklappt. Prüf dein Internet und versuch es noch mal.';
        knopf.disabled = false;
      }
    };
  }
  $('#blatt').addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.close(); });

  // ---------- Auf den Startbildschirm ----------
  const installiert = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const knopf = $('#installieren');
  if (!installiert && iphone) {
    knopf.hidden = false;
    knopf.onclick = iphoneHilfe;
  }
  function iphoneHilfe() { location.href = 'laden.html'; } // Anleitung mit Bildern
  addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    knopf.hidden = false;
    knopf.onclick = async () => { knopf.hidden = true; e.prompt(); };
  });
  addEventListener('appinstalled', () => { knopf.hidden = true; });

  // ---------- Benachrichtigungen (Supabase-Funktion "hyper-worker") ----------
  // Solange die Funktion nicht eingerichtet ist, bleibt der Schalter versteckt.
  const PUSH = SUPABASE_URL + '/functions/v1/hyper-worker';
  const glocke = $('#glocke'), glockeText = $('#glocke-text');
  const ruf = async daten => {
    const r = await fetch(PUSH, daten && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(daten) });
    if (!r.ok) throw new Error('Benachrichtigung: ' + r.status);
    return r.json();
  };
  // Ruhezeit in vollen Stunden. Ausgeschaltet heißt für die Funktion: von = bis. Die gewählten Zeiten bleiben gemerkt
  const ruhe = speicher.lies('ruhezeit') || { an: true, von: 21, bis: 9 };
  const ruheSenden = () => ruhe.an ? { von: ruhe.von, bis: ruhe.bis } : { von: 0, bis: 0 };
  function ruheZeigen(text) {
    $('#ruhe-schalter').setAttribute('aria-checked', ruhe.an);
    $('#ruhe-wahl').hidden = !ruhe.an;
    $('#ruhe-von').value = ruhe.von;
    $('#ruhe-bis').value = ruhe.bis;
    $('#ruhe-text').textContent = text || (ruhe.an ? 'Dein Handy bleibt still. Was neu ist, kommt danach.' : 'Aus. Nachrichten können auch nachts kommen.');
  }
  function glockeZeigen(an, text) {
    glocke.setAttribute('aria-checked', an);
    $('#glocke-tipp').hidden = an;
    $('#push-test').hidden = !an;
    $('#push-test-text').textContent = '';
    glockeText.textContent = text || (an ? 'An. Du hörst von neuen Events und am Tag davor.' : 'Neue Events, Erinnerungen und Wichtiges');
  }
  $('#glocke-tipp').onclick = () => zeige('optionen');
  // Ganz frische Anmeldungen lehnt der Push-Dienst manchmal erst ab, darum zweimal versuchen
  async function anmelden(abo) {
    const daten = { aktion: 'an', abo: abo.toJSON(), ruhe: ruheSenden() };
    try { return await ruf(daten); } catch (e) { await new Promise(r => setTimeout(r, 3000)); return ruf(daten); }
  }
  async function glockeStart() {
    const geht = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    if (!geht && !(iphone && !installiert)) return;
    let schluessel;
    try { const a = await ruf(); schluessel = a.schluessel; $('#ruhe').hidden = !a.ruhe || !geht; } catch (e) { $('#glocke-fehlt').textContent = 'Gerade nicht erreichbar. Öffne die App später mit Internet noch mal.'; return; }
    ruheZeigen();
    glocke.hidden = false;
    $('#glocke-fehlt').hidden = true;
    if (!geht) { // iPhone: geht nur in der App auf dem Home-Bildschirm
      glockeZeigen(false, 'Leg die App zuerst auf den Home-Bildschirm.');
      glocke.onclick = iphoneHilfe;
      return;
    }
    const sw = await navigator.serviceWorker.ready;
    let abo = await sw.pushManager.getSubscription();
    const gesperrt = 'Gesperrt. Erlaube Mitteilungen in den Handy-Einstellungen.';
    glockeZeigen(!!abo, !abo && Notification.permission === 'denied' ? gesperrt : '');
    // Kennt der Server dieses Handy nicht mehr, meldet es sich selbst neu an
    if (abo) ruf({ aktion: 'ruhe', abo: abo.toJSON(), ruhe: ruheSenden() })
      .catch(e => { if (/404/.test(e.message)) return anmelden(abo); })
      .catch(e => console.warn(e));
    glocke.onclick = async () => {
      glocke.disabled = true;
      try {
        if (abo) {
          await ruf({ aktion: 'aus', abo: abo.toJSON() });
          await abo.unsubscribe();
          abo = null;
          glockeZeigen(false);
        } else if (await Notification.requestPermission() !== 'granted') {
          glockeZeigen(false, Notification.permission === 'denied' ? gesperrt : '');
        } else {
          glockeText.textContent = 'Wird eingeschaltet … Das kann bis zu einer halben Minute dauern. Lass die App so lange offen.';
          const roh = atob(schluessel.replace(/-/g, '+').replace(/_/g, '/'));
          const neu = await sw.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(roh, c => c.charCodeAt(0)) });
          try { await anmelden(neu); } catch (e) { await neu.unsubscribe(); throw e; }
          abo = neu;
          glockeZeigen(true);
        }
      } catch (e) {
        console.warn(e);
        glockeZeigen(!!abo, 'Das hat nicht geklappt. Versuch es gleich noch mal.');
      }
      glocke.disabled = false;
    };
    $('#push-test').onclick = async () => { // meldet das Handy dabei auch neu an, falls die Anmeldung verloren ging
      const text = $('#push-test-text');
      $('#push-test').disabled = true;
      text.textContent = 'Schickt …';
      try {
        await anmelden(abo);
        text.textContent = 'Verschickt. Kommt nichts an? Dann erlaube in den Handy-Einstellungen Mitteilungen für Neon und schalte „Nicht stören“ oder den Fokus aus.';
      } catch (e) {
        console.warn(e);
        text.textContent = 'Das hat nicht geklappt. Schalte „Bescheid bei Events“ aus und wieder an.';
      }
      $('#push-test').disabled = false;
    };
    async function ruheAendern(neu) {
      if (neu.von === neu.bis) { ruheZeigen('Wähle zwei verschiedene Zeiten.'); return; }
      const vorher = { ...ruhe };
      Object.assign(ruhe, neu);
      ruheZeigen('Speichert …');
      $('#ruhe-schalter').disabled = true;
      try {
        if (abo) await ruf({ aktion: 'ruhe', abo: abo.toJSON(), ruhe: ruheSenden() }); // sonst geht sie beim Einschalten mit
        speicher.merke('ruhezeit', ruhe);
        ruheZeigen();
      } catch (e) {
        console.warn(e);
        Object.assign(ruhe, vorher);
        ruheZeigen('Nicht gespeichert. Versuch es gleich noch mal.');
      }
      $('#ruhe-schalter').disabled = false;
    }
    $('#ruhe-schalter').onclick = () => ruheAendern({ ...ruhe, an: !ruhe.an });
    $('#ruhe-wahl').onchange = () => ruheAendern({ an: true, von: Number($('#ruhe-von').value), bis: Number($('#ruhe-bis').value) });
  }
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if (e.data === 'termine' || e.data === 'start') { if (aktiv !== e.data) zeige(e.data); allesLaden(); } });

  // ---------- Start ----------
  let zuletzt = 0;
  // ---------- Ankündigungen (geschrieben in admin-ankuendigungen.html) ----------
  const altGesehen = speicher.lies('ank_gesehen') || 0; // bleibt bis zum nächsten Öffnen der App als "Neu" markiert
  let alleAnk = false;
  function maleAnkuendigungen(liste) {
    const jetzt = iso(new Date()), da = liste.filter(a => !a.bis || a.bis >= jetzt), ziel = $('#ankuendigungen');
    ziel.innerHTML = !da.length ? '' : `<h2>Ankündigungen</h2>${(alleAnk ? da : da.slice(0, 3)).map(a => {
      const lang = a.text.length > 320 || a.text.split('\n').length > 8;
      return `<article class="karte ank"><small>${new Date(a.erstellt_am).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}${a.id > altGesehen ? ' <span class="status an">Neu</span>' : ''}</small>
        ${a.titel ? `<h3>${esc(a.titel)}</h3>` : ''}<div class="ank-text${lang ? ' kurz' : ''}">${waText(a.text)}</div>${lang ? '<button type="button" class="mehr">Mehr lesen</button>' : ''}</article>`;
    }).join('')}${!alleAnk && da.length > 3 ? '<button type="button" class="knopf zweit voll" id="ank-alle">Ältere Ankündigungen</button>' : ''}`;
    ziel.querySelectorAll('.mehr').forEach(k => { k.onclick = () => { const zu = k.previousElementSibling.classList.toggle('kurz'); k.textContent = zu ? 'Mehr lesen' : 'Weniger'; }; });
    if ($('#ank-alle')) $('#ank-alle').onclick = () => { alleAnk = true; maleAnkuendigungen(liste); };
    if (da.length) speicher.merke('ank_gesehen', Math.max(altGesehen, ...da.map(a => a.id)));
  }

  function allesLaden() {
    zuletzt = Date.now();
    standLaden();
    hole('ankuendigungen', async () => {
      const { data, error } = await sb.from('ankuendigungen').select('id,titel,text,bis,erstellt_am').eq('site', SITE).order('erstellt_am', { ascending: false }).limit(30);
      if (error && error.code === 'PGRST205') return []; // Tabelle noch nicht eingerichtet
      if (error) throw error;
      return data;
    }, maleAnkuendigungen, []);
    hole('termine', () => datenLaden('events'), maleTermine, ['#naechstes', '#termine']);
    hole('galerie', () => datenLaden('galerie'), maleGalerie, ['#galerie']);
    // Eingeloggte Admins bekommen auch ausgeblendete Personen, hier sollen sie nie stehen
    hole('team', async () => (await datenLaden('team')).filter(m => m.sichtbar !== false), maleTeam, ['#team']);
    hole('umfragen', async () => {
      const { data, error } = await sb.from('umfragen').select('id,titel,beschreibung,custom_link').eq('site', SITE).eq('aktiv', true).order('erstellt_am', { ascending: false });
      if (error) throw error;
      return data;
    }, maleUmfragen, ['#umfragen']);
    hole('verse', async () => {
      const { data, error } = await sb.from('bibelverse').select('tag,vers,stelle').eq('site', SITE).order('tag');
      if (error) throw error;
      return data;
    }, maleVers, ['#vers-text']);
  }
  zeige(location.hash.slice(1), false);
  maleAnsicht();
  netzHinweis();
  allesLaden();
  addEventListener('online', allesLaden);
  if (location.hash === '#live') liveOeffnen();
  addEventListener('hashchange', () => { if (location.hash === '#live' && !liveBlatt.open) liveOeffnen(); });
  // Solange die Startseite offen ist, jede halbe Minute nach einer Live-Frage sehen
  setInterval(() => { if (!document.hidden && !liveBlatt.open) standLaden(); }, 30000);
  // Wer die App nach einer Weile wieder öffnet, sieht frische Daten
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - zuletzt > 5 * 60e3) allesLaden(); });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  glockeStart();
})();
