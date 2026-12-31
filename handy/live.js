// NEON CELLE — Live-Frage mit Wortwolke: mitmachen und Ergebnis ansehen (App und Website). Braucht wolke.js und <dialog id="live-blatt">
window.neonLive = function (o) {
  const $ = (s, w = document) => w.querySelector(s), speicher = o.speicher;
  const leer = (titel, text) => `<div class="leer"><b>${titel}</b>${text}</div>`;

  // Zufällige Kennung erst anlegen, wenn jemand wirklich mitmacht
  let kennung = speicher.lies('geraet');
  function geraet() {
    if (!kennung) {
      const z = crypto.getRandomValues(new Uint8Array(16));
      z[6] = z[6] & 15 | 64; z[8] = z[8] & 63 | 128;
      kennung = [...z].map(b => b.toString(16).padStart(2, '0')).join('').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
      speicher.merke('geraet', kennung);
    }
    return kennung;
  }

  const liveBlatt = $('#live-blatt');
  let liveUhr = null, liveRunde = null, nurSehen = null;
  function liveOeffnen() {
    liveRunde = null;
    liveBlatt.innerHTML = `<div class="blatt-kopf"><button type="button" class="rund" aria-label="Schließen"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button><h2>Live</h2><span class="live-zahl"></span></div><div class="blatt-inhalt"><div class="live-frage"></div><div class="live-ergebnis"></div></div>`;
    $('.blatt-kopf button', liveBlatt).onclick = () => liveBlatt.close();
    if (!liveBlatt.open) liveBlatt.showModal();
    liveLaden();
  }
  liveBlatt.addEventListener('close', () => { clearTimeout(liveUhr); if (location.hash === '#live') history.replaceState(null, '', o.zurueck); o.beimSchliessen(); });
  async function liveLaden() {
    clearTimeout(liveUhr);
    if (!document.hidden) try {
      const { data, error } = await sb.rpc('live_stand', { p_site: SITE });
      if (error) throw error;
      if (liveBlatt.open) liveMalen(data);
    } catch (e) { console.warn('Live nicht geladen', e); if (!liveRunde && liveBlatt.open) $('.live-frage', liveBlatt).innerHTML = leer('Keine Verbindung.', 'Wir versuchen es weiter.'); }
    if (liveBlatt.open) liveUhr = setTimeout(liveLaden, 3000);
  }
  function liveMalen(r) {
    const oben = $('.live-frage', liveBlatt), unten = $('.live-ergebnis', liveBlatt);
    if (!r) {
      if (liveRunde !== 'keine') { liveRunde = 'keine'; oben.innerHTML = leer('Gerade läuft nichts.', 'Sobald eine Frage startet, erscheint sie hier.'); unten.replaceChildren(); unten.removeAttribute('data-runde'); $('.live-zahl', liveBlatt).textContent = ''; }
      return;
    }
    const meine = (speicher.lies('live') || {})[r.id];
    const stand = r.id + '|' + r.offen + '|' + !!meine + '|' + r.endet;
    if (liveRunde !== stand) { liveRunde = stand; liveFormular(oben, r, meine); }
    $('.live-zahl', liveBlatt).textContent = r.teilnehmer === 1 ? '1 macht mit' : `${r.teilnehmer} machen mit`;
    unten.hidden = !meine && r.offen && nurSehen !== r.id; // erst antworten, dann schauen, außer man will nur zusehen
    unten.classList.toggle('ist-wolke', r.art === 'wolke');
    if (!unten.hidden) liveErgebnis(unten, r);
  }
  function liveFormular(ziel, r, meine) {
    const ende = r.endet && r.offen ? `<p class="live-ende">Offen bis ${new Date(r.endet).toLocaleString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })} Uhr</p>` : '';
    const titel = `<h3>${esc(r.frage)}</h3>${ende}`;
    if (!r.offen) { ziel.innerHTML = titel + '<p class="umfrage-text">Die Antworten sind geschlossen.</p>'; return; }
    if (meine) {
      ziel.innerHTML = `${titel}<p class="umfrage-text">Deine Antwort: <b>${meine.map(esc).join(', ')}</b></p><button type="button" class="knopf zweit">Antwort ändern</button>`;
      $('button', ziel).onclick = () => liveFormular(ziel, r, null);
      return;
    }
    ziel.innerHTML = `${titel}<form>${r.art === 'auswahl'
      ? `<fieldset class="frage"><legend class="nur-vorlesen">Antworten</legend>${r.optionen.map(o => `<label class="antwort"><input type="radio" name="w" value="${esc(o)}" required><span>${esc(o)}</span></label>`).join('')}</fieldset>`
      : r.art === 'frei' ? '<label class="feld"><span>Deine Antwort</span><textarea name="w" rows="4" maxlength="200" required></textarea><small>Höchstens 200 Zeichen. Alle können sie lesen, also schreib bitte keine Namen oder Telefonnummern.</small></label>'
      : [1, 2, 3].map(i => `<label class="feld"><span>${i === 1 ? 'Dein Wort' : i + '. Wort (freiwillig)'}</span><input name="w" maxlength="25" autocomplete="off" enterkeyhint="${i === 3 ? 'send' : 'next'}"${i === 1 ? ' required' : ''}></label>`).join('')}
      <p class="fehler" role="alert"></p><button class="knopf voll">Absenden</button>${nurSehen === r.id ? '' : '<button type="button" class="knopf zweit voll nur-sehen">Nur Ergebnis ansehen</button>'}</form>`;
    const form = $('form', ziel);
    const sehen = $('.nur-sehen', form);
    if (sehen) sehen.onclick = () => { nurSehen = r.id; sehen.remove(); liveLaden(); };
    form.onsubmit = async e => {
      e.preventDefault();
      const worte = new FormData(form).getAll('w').map(w => w.trim()).filter(Boolean), knopf = $('.knopf', form), fehler = $('.fehler', form);
      if (!worte.length) { fehler.textContent = 'Schreib bitte etwas rein.'; return; }
      knopf.disabled = true;
      const { error } = await sb.rpc('live_antworten_senden', { p_runde: r.id, p_geraet: geraet(), p_worte: worte }).then(x => x, err => ({ error: err }));
      knopf.disabled = false;
      if (error) { fehler.textContent = error.code === 'P0001' ? error.message : 'Das hat nicht geklappt. Versuch es noch mal.'; return; }
      speicher.merke('live', { [r.id]: worte });
      liveRunde = null; // auch nach "Antwort ändern" neu zeichnen
      liveLaden();
    };
  }
  return { geraet, liveOeffnen, liveBlatt };
};
