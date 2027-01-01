// NEON CELLE — Chat der App. Aus, bis er in admin-chat.html eingeschaltet wird; dabei ist nur, wer dort genehmigt wurde.
// Das Handy weist sich mit einem geheimen Schlüssel aus (supabase/chat.sql), E-Mail und Passwort gibt es nicht.
window.neonChat = function ({ speicher, umfrageBlatt, zeige, tabZeigen, pushRuf }) {
  const $ = (s, w = document) => w.querySelector(s);
  const leer = (titel, text) => `<div class="leer"><b>${titel}</b>${text}</div>`;
  const blatt = $('#chat-blatt'), menue = $('#blatt'), punkt = $('#chat-punkt');
  let stand = { an: false }, gruppen = [], offen = null, anzahl = 50, zuletztGemalt = '', uhr = null;
  let pushAdresse, pushAn = null; // Adresse: undefined = geht hier nicht, null = Benachrichtigungen sind aus

  const schluessel = () => speicher.lies('chat_schluessel');
  const ruf = async (name, daten = {}) => {
    const { data, error } = await sb.rpc('chat_' + name, { p_geraet: schluessel() || '', ...daten });
    if (error) throw error;
    return data;
  };
  // Eigene Texte der Datenbank zeigen, technische Fehler nicht
  const klartext = e => e && e.code === 'P0001' ? e.message : 'Das hat nicht geklappt. Prüf dein Internet und versuch es noch mal.';
  const keinZugang = e => e && e.code === 'P0001' && /Kein Zugang/.test(e.message);

  async function statusLaden() {
    try { stand = await ruf('status', { p_site: SITE }); }
    catch (e) {
      if (navigator.onLine && e.code) stand = { an: false }; // noch nicht eingerichtet
      console.warn('Chat-Stand nicht geladen', e.code || e);
    }
    const dabei = stand.an && stand.status === 'aktiv';
    tabZeigen('chat', dabei);
    if (!dabei) { gruppen = []; if (blatt.open) blatt.close(); }
    maleOption();
    if (dabei) { pushMelden(); await gruppenLaden(); }
  }

  // ---------- Push bei neuen Nachrichten (supabase/chat-push.sql). Standard: an, sobald Benachrichtigungen an sind ----------
  function push(adresse) { pushAdresse = adresse; return pushMelden(); }
  async function pushMelden() {
    if (pushAdresse === undefined || !stand.an || stand.status !== 'aktiv') return;
    try { pushAn = await ruf('push', { p_endpoint: speicher.lies('chat_push') === false ? null : pushAdresse }); }
    catch (e) { pushAn = null; console.warn('Chat-Push geht nicht', e.code || e); }
    maleOption();
  }
  async function pushSchalten(k) {
    k.disabled = true;
    const vorher = speicher.lies('chat_push'), will = !pushAn;
    speicher.merke('chat_push', will);
    await pushMelden();
    if (pushAn !== will) { speicher.merke('chat_push', vorher !== false); if (pushAn === null) pushAn = !will; maleOption('Das hat nicht geklappt. Versuch es gleich noch mal.'); }
    const neu = $('#chat-push');
    if (neu) neu.focus();
  }

  // ---------- Reiter "Optionen": anmelden ----------
  function maleOption(pushText) {
    const ziel = $('#chat-option');
    ziel.hidden = !stand.an;
    if (!stand.an) { ziel.replaceChildren(); return; }
    const text = {
      keine: ['Beim Chat anmelden', 'Ein Leiter schaltet dich frei'],
      wartet: ['Deine Anmeldung wartet', `Als „${esc(stand.name)}“. Ein Leiter schaltet dich frei.`],
      aktiv: ['Du bist im Chat dabei', `Als „${esc(stand.name)}“`],
      gesperrt: ['Du bist im Chat gesperrt', 'Sprich bitte einen Leiter an.']
    }[stand.status];
    const symbol = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H10l-5 4v-4H4z"/></svg>';
    ziel.innerHTML = `<h2>Chat</h2><${stand.status === 'gesperrt' ? 'div' : 'button type="button"'} class="zeile">${symbol}<div><b>${text[0]}</b><small>${text[1]}</small></div></${stand.status === 'gesperrt' ? 'div' : 'button'}>`;
    if (stand.status === 'aktiv' && pushAn !== null) {
      ziel.insertAdjacentHTML('beforeend', `<button type="button" id="chat-push" class="zeile" role="switch" aria-checked="${pushAn}"${pushAdresse ? '' : ' disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 6-2.5 7.5-2.5 7.5h17S18 15 18 9ZM10 20a2.3 2.3 0 0 0 4 0"/></svg>
        <div><b>Bescheid bei neuen Nachrichten</b><small role="status">${pushText || (!pushAdresse ? 'Schalte zuerst oben „Bescheid bei Events“ ein.' : pushAn ? 'An. Deine Ruhezeit gilt auch hier.' : 'Aus')}</small></div><span class="schalter" aria-hidden="true"></span></button>`);
      $('#chat-push').onclick = e => pushSchalten(e.currentTarget);
    }
    const k = $('button:not(#chat-push)', ziel);
    if (k) k.onclick = stand.status === 'keine' ? anmelden : abmelden;
  }
  function anmelden() {
    const b = umfrageBlatt('Beim Chat anmelden', `<p class="umfrage-text">Ein Leiter schaut sich deine Anmeldung an und schaltet dich frei. Danach siehst du unten den Punkt „Chat“.</p><form>
      <label class="feld"><span>Dein Name</span><input name="name" minlength="2" maxlength="40" autocomplete="name" required><small>Vor- und Nachname, damit wir dich erkennen. Alle im Chat sehen ihn.</small></label>
      <fieldset class="frage"><legend>Wie alt bist du?</legend>
        <label class="antwort"><input type="radio" name="alter" value="16" required><span>16 oder älter</span></label>
        <label class="antwort"><input type="radio" name="alter" value="13"><span>13 bis 15, und meine Eltern sind einverstanden</span></label></fieldset>
      <div class="hilfe"><b>So läuft der Chat</b><ul><li>Sei freundlich. Keine Beleidigungen und keine peinlichen Sachen über andere.</li><li>Die Leiter können alle Nachrichten lesen und löschen.</li><li>Nachrichten werden nach einiger Zeit automatisch gelöscht.</li><li>Ist etwas nicht okay? Tippe auf die Nachricht und melde sie.</li></ul></div>
      <label class="antwort"><input type="checkbox" required><span>Ich halte mich daran und bin einverstanden, dass Neon Celle meinen Namen und meine Nachrichten speichert. <a href="../datenschutz.html" target="_blank" rel="noopener">Datenschutz</a></span></label>
      <p class="fehler" role="alert"></p><button class="knopf voll">Anmeldung abschicken</button></form>`);
    const form = $('form', b);
    form.onsubmit = async e => {
      e.preventDefault();
      const knopf = $('.knopf', form), ab16 = form.elements.alter.value === '16';
      knopf.disabled = true;
      if (!schluessel()) speicher.merke('chat_schluessel', [...crypto.getRandomValues(new Uint8Array(32))].map(x => x.toString(16).padStart(2, '0')).join(''));
      try {
        if (!schluessel()) throw { code: 'P0001', message: 'Dein Browser speichert nichts. Nimm die App vom Home-Bildschirm.' };
        await ruf('anmelden', { p_site: SITE, p_name: form.elements.name.value, p_ab16: ab16, p_eltern: !ab16 });
        form.parentElement.innerHTML = leer('Deine Anmeldung ist da.', 'Ein Leiter schaut sie sich an. Öffne die App später noch mal.');
        statusLaden();
      } catch (err) { $('.fehler', form).textContent = klartext(err); knopf.disabled = false; }
    };
  }
  function abmelden() {
    const wartet = stand.status === 'wartet';
    const b = umfrageBlatt('Chat', `<p class="umfrage-text">${wartet ? 'Deine Anmeldung wartet noch auf einen Leiter.' : 'Du bist dabei. Wenn du dich abmeldest, löschen wir deinen Namen und alle deine Nachrichten. Für den Chat musst du dich dann neu anmelden.'}</p>
      ${wartet ? '' : '<button type="button" class="knopf voll" data-was="hin">Zum Chat</button>'}<button type="button" class="knopf zweit voll" data-was="weg" style="margin-top:12px">${wartet ? 'Anmeldung zurückziehen' : 'Abmelden und alles löschen'}</button><p class="fehler" role="alert"></p>`);
    if (!wartet) $('[data-was=hin]', b).onclick = () => { b.close(); zeige('chat'); };
    $('[data-was=weg]', b).onclick = async e => {
      const k = e.currentTarget;
      if (!wartet && !k.dataset.sicher) { k.dataset.sicher = 1; k.textContent = 'Wirklich alles löschen? Noch mal tippen'; return; }
      k.disabled = true;
      try { await ruf('abmelden'); b.close(); await statusLaden(); }
      catch (err) { $('.fehler', b).textContent = klartext(err); k.disabled = false; }
    };
  }

  // ---------- Reiter "Chat": Gruppen ----------
  const gelesen = () => speicher.lies('chat_gelesen') || {};
  const neu = g => g.letzte_id && g.letzte_id > (gelesen()[g.id] || 0);
  const zeit = s => {
    const d = new Date(s), heute = new Date().toDateString() === d.toDateString();
    return heute ? d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' }) + '.';
  };
  async function gruppenLaden() {
    try { gruppen = await ruf('uebersicht'); } catch (e) { if (keinZugang(e)) return statusLaden(); console.warn('Gruppen nicht geladen', e); return; }
    maleGruppen();
  }
  function maleGruppen() {
    punkt.hidden = !gruppen.some(neu);
    $('#chat').innerHTML = gruppen.map(g => `<button type="button" class="zeile" data-gruppe="${g.id}"><span class="foto chat-bild" aria-hidden="true">${esc([...g.name][0])}</span><div><b>${esc(g.name)}</b>
      <small class="kurz">${g.letzter_text ? `${esc(g.letzter_name)}: ${esc(g.letzter_text)}` : esc(g.beschreibung || 'Noch keine Nachrichten')}</small></div>${g.zeit ? `<span class="chat-zeit">${zeit(g.zeit)}${neu(g) ? '<span class="status an">Neu</span>' : ''}</span>` : ''}</button>`).join('')
      || leer('Noch keine Gruppe.', 'Die Leiter legen bald eine an.');
  }
  $('#chat').onclick = e => { const k = e.target.closest('[data-gruppe]'); if (k) oeffne(gruppen.find(g => g.id === Number(k.dataset.gruppe))); };

  // ---------- Eine Gruppe ----------
  function oeffne(g) {
    if (!g) return;
    offen = g; anzahl = 50; zuletztGemalt = '';
    blatt.setAttribute('aria-label', g.name);
    blatt.innerHTML = `<div class="blatt-kopf"><button type="button" class="rund" aria-label="Zurück"><svg viewBox="0 0 24 24"><path d="m15 5-7 7 7 7"/></svg></button><h2>${esc(g.name)}</h2></div>
      <div class="chat-verlauf" tabindex="0"><p class="chat-info">Lädt …</p></div><p class="fehler" role="alert"></p>
      ${g.schreiben ? '<form class="chat-eingabe"><textarea rows="1" maxlength="1000" aria-label="Nachricht" placeholder="Nachricht"></textarea><button class="rund" aria-label="Senden"><svg viewBox="0 0 24 24"><path d="M12 20V5M6 11l6-6 6 6"/></svg></button></form>' : '<p class="chat-info chat-nur">Hier schreiben nur Leiter.</p>'}`;
    $('.blatt-kopf button', blatt).onclick = () => blatt.close();
    $('.chat-verlauf', blatt).onclick = e => {
      if (e.target.closest('a')) return;
      if (e.target.closest('[data-mehr]')) { anzahl += 100; laden(); return; }
      const n = e.target.closest('[data-id]');
      if (n) nachrichtMenue(n.dataset);
    };
    if (g.schreiben) eingabe($('form', blatt));
    if (!blatt.open) blatt.showModal();
    if ('serviceWorker' in navigator) navigator.serviceWorker.ready.then(r => r.getNotifications({ tag: 'chat-' + g.id })).then(l => l.forEach(n => n.close())).catch(() => {});
    passend();
    laden();
  }
  function eingabe(form) {
    const feld = $('textarea', form), knopf = $('button', form);
    feld.oninput = () => { feld.style.height = 'auto'; feld.style.height = Math.min(feld.scrollHeight + 2, 140) + 'px'; };
    feld.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && matchMedia('(pointer: fine)').matches) { e.preventDefault(); form.requestSubmit(); } };
    form.onsubmit = async e => {
      e.preventDefault();
      const text = feld.value.trim();
      if (!text || knopf.disabled) return;
      knopf.disabled = true;
      $('.fehler', blatt).textContent = '';
      try { await ruf('senden', { p_gruppe: offen.id, p_text: text }); pushRuf({ aktion: 'chat' }).catch(() => {}); feld.value = ''; feld.oninput(); await laden(true); }
      catch (err) { if (keinZugang(err)) { statusLaden(); return; } $('.fehler', blatt).textContent = klartext(err); }
      knopf.disabled = false;
      feld.focus();
    };
  }
  async function laden(nachUnten) {
    clearTimeout(uhr);
    const g = offen;
    if (!document.hidden) try {
      const liste = await ruf('lesen', { p_gruppe: g.id, p_anzahl: anzahl });
      if (offen !== g || !blatt.open) return;
      maleVerlauf(liste, nachUnten);
    } catch (e) {
      if (offen !== g || !blatt.open) return;
      if (keinZugang(e)) { statusLaden(); return; }
      if (e.code === 'P0001') { blatt.close(); return; } // Gruppe gelöscht
      if (!zuletztGemalt) $('.chat-verlauf', blatt).innerHTML = '<p class="chat-info">Keine Verbindung. Wir versuchen es weiter.</p>';
    }
    if (blatt.open && offen === g) uhr = setTimeout(laden, 4000);
  }
  function maleVerlauf(liste, nachUnten) {
    const ziel = $('.chat-verlauf', blatt), neuStand = JSON.stringify(liste);
    const letzte = liste.length ? liste[liste.length - 1].id : 0;
    if (letzte > (gelesen()[offen.id] || 0)) {
      speicher.merke('chat_gelesen', { ...gelesen(), [offen.id]: letzte });
      ruf('gelesen', { p_gruppe: offen.id, p_bis: letzte }).catch(() => {}); // dann kommt dafür kein Push mehr
    }
    if (neuStand === zuletztGemalt) return;
    const erstesMal = !zuletztGemalt, unten = ziel.scrollHeight - ziel.scrollTop - ziel.clientHeight < 80, vonUnten = ziel.scrollHeight - ziel.scrollTop;
    zuletztGemalt = neuStand;
    let tag = '', vorher = '';
    ziel.innerHTML = `<p class="chat-info">Leiter können hier mitlesen. Nachrichten löschen sich nach ${offen.loeschen_nach === 1 ? 'einem Tag' : offen.loeschen_nach + ' Tagen'}.</p>${liste.length >= anzahl ? '<button type="button" class="knopf zweit voll" data-mehr>Ältere Nachrichten</button>' : ''}${liste.map(n => {
      const d = new Date(n.zeit), heute = d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
      const kopf = heute !== tag ? `<p class="chat-tag">${heute}</p>` : '';
      const wer = !n.ich && (kopf || vorher !== n.name) ? `<b>${esc(n.name)}${n.leiter ? ' <i>Leiter</i>' : ''}</b>` : '';
      tag = heute; vorher = n.ich ? '' : n.name;
      return `${kopf}<div class="chat-blase${n.ich ? ' ich' : ''}" data-id="${n.id}" data-ich="${n.ich ? 1 : ''}">${wer}<div>${waText(n.text)}</div><button type="button" class="chat-uhr" aria-label="Nachricht von ${esc(n.ich ? 'dir' : n.name)}: Optionen">${d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} ⋯</button></div>`;
    }).join('')}${liste.length ? '' : leer('Noch keine Nachrichten.', offen.schreiben ? 'Schreib die erste.' : '')}`;
    ziel.scrollTop = nachUnten === true || erstesMal || unten ? ziel.scrollHeight : ziel.scrollHeight - vonUnten;
  }
  function nachrichtMenue({ id, ich }) {
    const darfLoeschen = ich || stand.rolle === 'leiter';
    menue.innerHTML = `<div class="chat-menue">${darfLoeschen ? '<button type="button" class="knopf voll" data-was="loeschen">Nachricht löschen</button>' : ''}${ich ? '' : `<label class="feld"><span>Was ist nicht okay? (freiwillig)</span><input maxlength="300" autocomplete="off"></label><button type="button" class="knopf ${darfLoeschen ? 'zweit ' : ''}voll" data-was="melden">An die Leiter melden</button>`}<button type="button" class="knopf zweit voll" data-was="zu">Schließen</button><p class="fehler" role="alert"></p></div>`;
    menue.showModal();
    $('.chat-menue', menue).onclick = async e => {
      const k = e.target.closest('[data-was]');
      if (!k) return;
      if (k.dataset.was === 'zu') { menue.close(); return; }
      k.disabled = true;
      try {
        if (k.dataset.was === 'loeschen') { await ruf('loeschen', { p_nachricht: Number(id) }); menue.close(); laden(); }
        else {
          await ruf('melden', { p_nachricht: Number(id), p_grund: $('input', menue).value });
          menue.innerHTML = '<div class="chat-menue"><p>Danke. Die Leiter schauen sich das an.</p><button type="button" class="knopf voll">Schließen</button></div>';
          $('button', menue).onclick = () => menue.close();
        }
      } catch (err) { $('.fehler', menue).textContent = klartext(err); k.disabled = false; }
    };
  }
  blatt.addEventListener('close', () => { clearTimeout(uhr); offen = null; if (stand.status === 'aktiv' && stand.an) gruppenLaden(); });

  // Am Handy schiebt sich die Tastatur über die Seite: das Blatt bleibt immer so hoch wie der sichtbare Teil
  function passend() {
    const v = window.visualViewport;
    if (!v || !blatt.open) return;
    const ziel = $('.chat-verlauf', blatt), unten = ziel && ziel.scrollHeight - ziel.scrollTop - ziel.clientHeight < 80;
    blatt.style.height = v.height + 'px';
    blatt.style.top = v.offsetTop + 'px';
    if (unten) ziel.scrollTop = ziel.scrollHeight;
  }
  if (window.visualViewport) { visualViewport.addEventListener('resize', passend); visualViewport.addEventListener('scroll', passend); }

  setInterval(() => { if (!document.hidden && !blatt.open && stand.an && stand.status === 'aktiv') gruppenLaden(); }, 30000);
  return { statusLaden, push };
};
