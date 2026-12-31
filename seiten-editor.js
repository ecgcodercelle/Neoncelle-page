// =============================================
// NEON CELLE — Website-Editor (nur mit ?edit=1 und Admin-Konto mit dem Recht "texte")
// Texte antippen und schreiben, Bilder antippen, größer ziehen oder austauschen, Links ändern, Bereiche ausblenden.
// Die Rechte prüft Supabase beim Speichern (supabase/editor.sql).
// =============================================
(function () {
  const S = window.SeitenInhalt;
  if (!S || window.__seitenEditor) return;
  window.__seitenEditor = true;

  const SEITEN = [['index.html', 'Startseite'], ['lifeplan.html', 'Life-Plan'], ['datenschutz.html', 'Datenschutz']];
  const offen = new Map(); // noch nicht gespeicherte Änderungen
  const urtext = new WeakMap(), urlink = new WeakMap(), urbild = new WeakMap();
  let gewaehlt = null, angetippterLink = null;

  document.head.append(Object.assign(document.createElement('style'), { textContent: `
    #seiten-editor { position: fixed; left: 0; right: 0; bottom: 0; z-index: 100001; display: flex; flex-wrap: wrap; gap: 8px; align-items: center;
      padding: 10px 14px calc(10px + env(safe-area-inset-bottom)); background: #111; color: #fff; border-top: 2px solid #D7EC2D; font: 15px/1.3 system-ui, sans-serif; }
    #seiten-editor button, #seiten-editor select, #seiten-editor input { min-height: 44px; border-radius: 12px; border: 1px solid #555; background: #262626; color: #fff; padding: 0 14px; font: inherit; font-weight: 600; }
    #seiten-editor input { flex: 1 1 200px; font-weight: 400; }
    #seiten-editor button { cursor: pointer; }
    #seiten-editor button:disabled { opacity: .45; cursor: default; }
    #seiten-editor .haupt { background: #D7EC2D; color: #000; border-color: #D7EC2D; }
    #seiten-editor .stand { flex: 1 1 180px; }
    #seiten-editor .fehler { color: #ff8fa3; }
    #seiten-editor .groesse { display: flex; align-items: center; gap: 8px; flex: 1 1 220px; min-height: 44px; }
    #seiten-editor .groesse input { flex: 1; min-width: 90px; padding: 0; accent-color: #D7EC2D; }
    #seiten-editor .groesse output { min-width: 3.4em; text-align: right; }
    #seiten-editor .se-griff { position: fixed; width: 44px; height: 44px; min-height: 0; padding: 0; margin: -22px 0 0 -22px; border: 3px solid #000; border-radius: 50%;
      background: #D7EC2D; color: #000; font-size: 20px; line-height: 1; cursor: nwse-resize; touch-action: none; z-index: -1; }
    #seiten-editor a { color: #D7EC2D; }
    #seiten-editor [hidden] { display: none; }
    body.se-an { padding-bottom: 170px; }
    @media (max-width: 600px) {
      #seiten-editor { gap: 6px; padding: 8px 8px calc(8px + env(safe-area-inset-bottom)); font-size: 14px; }
      #seiten-editor button:not(.se-griff) { flex: 1 1 auto; padding: 0 9px; }
      #seiten-editor .stand { flex: 1 1 140px; }
      body.se-an { padding-bottom: 300px; }
    }
    body.se-an .theme-switch { display: none; }
    .se-ueber { outline: 2px dashed #D7EC2D !important; outline-offset: 3px; cursor: pointer; }
    .se-wahl { outline: 3px solid #D7EC2D !important; outline-offset: 3px; }
    .sc-versteckt { opacity: .3 !important; outline: 2px dashed #ff5c7a !important; }
  ` }));

  const leiste = Object.assign(document.createElement('div'), { id: 'seiten-editor' });
  leiste.innerHTML = `
    <select data-t="seite" aria-label="Seite wechseln"></select>
    <span class="stand" data-t="stand" role="status">Prüfe Anmeldung …</span>
    <input data-t="link" type="text" inputmode="url" aria-label="Link-Ziel" placeholder="Link, z. B. https://…" hidden>
    <label class="groesse" data-t="groesse" hidden>Größe <input type="range" min="20" max="400" step="5"><output></output></label>
    <button data-t="bild" hidden>Anderes Bild</button>
    <button data-t="hoch" title="Den Bereich darüber auswählen">↑ Bereich</button>
    <button data-t="weg">Ausblenden</button>
    <button data-t="zurueck">Original</button>
    <button data-t="speichern" class="haupt" disabled>Speichern</button>
    <button data-t="ende">Beenden</button>
    <button data-t="griff" class="se-griff" aria-label="Größe ziehen" tabindex="-1" hidden>⤡</button>`;
  document.body.append(leiste);
  document.body.classList.add('se-an');
  const t = name => leiste.querySelector(`[data-t="${name}"]`);
  SEITEN.forEach(([datei, name]) => t('seite').append(new Option(name, datei, false, datei === S.SEITE)));

  let meldungUhr;
  function melde(text, fehler) {
    t('stand').textContent = text;
    t('stand').classList.toggle('fehler', !!fehler);
    clearTimeout(meldungUhr);
    meldungUhr = setTimeout(stand, fehler ? 9000 : 3500);
  }
  function stand() {
    t('stand').classList.remove('fehler');
    t('stand').textContent = offen.size ? `${offen.size} ungespeichert` : 'Tippe auf einen Text oder ein Bild';
    t('speichern').disabled = !offen.size;
  }
  const klartext = e => /seiten_aenderungen/.test(e.message) && /find|exist/.test(e.message) ? 'Die Tabelle fehlt noch. Führe supabase/editor.sql in Supabase aus.'
    : e.code === '42501' || /row-level security/i.test(e.message) ? 'Dein Konto darf das nicht. Es braucht das Recht „Texte“.' : e.message;

  // ---------- Merken ----------
  function merke(e, art, wert, original) {
    const r = { seite: S.bereichVon(e), selector: S.wegZu(e), art, wert };
    const k = S.schluessel(r), frueher = offen.get(k) || S.zeilen.get(k);
    offen.set(k, { ...r, orig: frueher && frueher.orig != null ? frueher.orig : original });
    clearTimeout(meldungUhr);
    stand();
  }

  // ---------- Auswählen ----------
  function finde(ziel) {
    if (!ziel.closest || leiste.contains(ziel) || S.tabu(ziel)) return null;
    for (let n = ziel; n && n !== document.body; n = n.parentElement) {
      if (n.tagName === 'IMG') return n;
      if (S.istText(n)) {
        // Farbige Wörter und Links gehören zum ganzen Satz
        while (S.istText(n.parentElement) && S.eigenerText(n.parentElement)) n = n.parentElement;
        return n;
      }
    }
    return null;
  }
  function waehle(e, ziel) {
    if (gewaehlt) { gewaehlt.classList.remove('se-wahl'); gewaehlt.removeAttribute('contenteditable'); }
    gewaehlt = e;
    angetippterLink = e && ((ziel && e.contains(ziel) && ziel.closest('a')) || e.closest('a'));
    t('link').hidden = !angetippterLink;
    if (angetippterLink) t('link').value = angetippterLink.getAttribute('href') || '';
    t('link').style.outline = '';
    if (e) e.classList.add('se-wahl');
    const istBild = !!e && e.tagName === 'IMG';
    ['groesse', 'bild', 'griff'].forEach(n => { t(n).hidden = !istBild; });
    if (istBild) zeigeGroesse();
    t('weg').textContent = e && e.classList.contains('sc-versteckt') ? 'Einblenden' : 'Ausblenden';
  }

  function starte() {
    window.__editorBereit = true;
    stand();
    let ueber = null;
    document.addEventListener('mouseover', ev => {
      if (ueber) ueber.classList.remove('se-ueber');
      ueber = finde(ev.target);
      if (ueber && ueber !== gewaehlt) ueber.classList.add('se-ueber');
    });

    // Im Editor führt kein Klick weg von der Seite
    document.addEventListener('click', ev => {
      if (leiste.contains(ev.target) || ev.target.closest('.nav-toggle')) return;
      if (ev.target.closest('a, button, label, summary')) ev.preventDefault();
      ev.stopPropagation();
      if (ueber) ueber.classList.remove('se-ueber');
      const e = finde(ev.target);
      if (e && e === gewaehlt && e.tagName !== 'IMG') { linkImText(ev.target); return; }
      waehle(e, ev.target);
      if (!e) return;
      if (e.tagName === 'IMG') return;
      if (!urtext.has(e)) urtext.set(e, e.innerHTML);
      e.setAttribute('contenteditable', 'true');
      e.focus();
    }, true);
    document.addEventListener('submit', ev => ev.preventDefault(), true);

    document.addEventListener('input', ev => {
      if (ev.target === gewaehlt && gewaehlt.isContentEditable) merkeText();
    });
    document.addEventListener('keydown', ev => {
      if (ev.key === 'Escape') waehle(null);
      if (ev.key === 'Enter' && ev.target === gewaehlt) { ev.preventDefault(); document.execCommand('insertLineBreak'); }
    });
    document.addEventListener('paste', ev => {
      if (ev.target !== gewaehlt && !(gewaehlt && gewaehlt.contains(ev.target))) return;
      ev.preventDefault();
      document.execCommand('insertText', false, ev.clipboardData.getData('text/plain'));
    });
    addEventListener('beforeunload', ev => { if (offen.size) ev.preventDefault(); });
  }
  // Im gewählten Text einen anderen Link antippen
  function linkImText(ziel) {
    const a = ziel.closest('a');
    if (a && gewaehlt.contains(a)) { angetippterLink = a; t('link').hidden = false; t('link').value = a.getAttribute('href') || ''; }
  }
  const merkeText = () => merke(gewaehlt, 'text', S.saeubere(gewaehlt.innerHTML), urtext.get(gewaehlt));

  // ---------- Knöpfe ----------
  t('link').oninput = () => {
    const u = S.sichereUrl(t('link').value), a = angetippterLink;
    t('link').style.outline = u ? '' : '2px solid #ff5c7a';
    if (!u || !a) return;
    if (!urlink.has(a)) urlink.set(a, a.getAttribute('href') || '');
    a.setAttribute('href', u);
    // Links mitten im Satz werden mit dem Satz gespeichert
    if (a !== gewaehlt && gewaehlt.contains(a)) merkeText(); else merke(a, 'link', u, urlink.get(a));
  };
  t('hoch').onclick = () => {
    const p = gewaehlt && gewaehlt.parentElement;
    if (!gewaehlt) return melde('Tippe zuerst etwas an.', true);
    if (!p || p === document.body || p.tagName === 'MAIN' || p.id === 'site-header') return melde('Mehr geht nicht.', true);
    waehle(p);
  };
  t('weg').onclick = () => {
    const e = gewaehlt;
    if (!e) return melde('Tippe zuerst etwas an.', true);
    const r = { seite: S.bereichVon(e), selector: S.wegZu(e), art: 'hide' }, k = S.schluessel(r);
    if (e.classList.toggle('sc-versteckt')) {
      if (S.zeilen.has(k)) offen.delete(k); else offen.set(k, { ...r, wert: '1', orig: S.kennung(e) });
    } else if (S.zeilen.has(k)) offen.set(k, { ...r, loeschen: true });
    else offen.delete(k);
    t('weg').textContent = e.classList.contains('sc-versteckt') ? 'Einblenden' : 'Ausblenden';
    stand();
  };
  t('zurueck').onclick = () => {
    const e = gewaehlt;
    if (!e) return melde('Tippe zuerst etwas an.', true);
    let etwas = false;
    const a = e.closest('a');
    [[e, 'text'], [e, 'bild'], [e, 'hide'], [a, 'link']].forEach(([x, art]) => {
      if (!x) return;
      const r = { seite: S.bereichVon(x), selector: S.wegZu(x), art }, k = S.schluessel(r);
      const da = offen.get(k), alt = S.zeilen.get(k), orig = (alt || da || {}).orig;
      if (!alt && (!da || da.loeschen)) return;
      etwas = true;
      if (art === 'text') { x.innerHTML = orig; urtext.set(x, orig); }
      if (art === 'bild') { x.setAttribute('src', orig); S.setzeGroesse(x, 100); zeigeGroesse(); }
      if (art === 'link') { x.setAttribute('href', orig); t('link').value = orig; }
      if (art === 'hide') { x.classList.remove('sc-versteckt'); t('weg').textContent = 'Ausblenden'; }
      if (alt) offen.set(k, { ...r, loeschen: true }); else offen.delete(k);
    });
    stand();
    melde(etwas ? 'Original ist zurück. Zum Übernehmen speichern.' : 'Hier wurde nichts geändert.');
  };
  const verlassen = () => !offen.size || confirm('Ungespeicherte Änderungen gehen verloren. Trotzdem weiter?');
  t('seite').onchange = () => {
    if (!verlassen()) { t('seite').value = S.SEITE; return; }
    offen.clear();
    location.href = t('seite').value + '?edit=1';
  };
  t('ende').onclick = () => { if (verlassen()) { offen.clear(); location.href = 'admin-editor.html'; } };

  t('speichern').onclick = async () => {
    const liste = [...offen.entries()];
    t('speichern').disabled = true;
    t('stand').textContent = 'Speichere …';
    try {
      const neu = liste.filter(([, r]) => !r.loeschen).map(([, r]) => ({ site: SITE, ...r, geaendert: new Date().toISOString() }));
      if (neu.length) {
        const { error } = await sb.from('seiten_aenderungen').upsert(neu, { onConflict: 'site,seite,selector,art' });
        if (error) throw error;
      }
      for (const [, r] of liste.filter(([, x]) => x.loeschen)) {
        const { data, error } = await sb.from('seiten_aenderungen').delete().match({ site: SITE, seite: r.seite, selector: r.selector, art: r.art }).select('selector');
        if (error) throw error;
        if (!data.length) throw new Error('Nicht gespeichert. Hat dein Konto das Recht „Texte“?');
      }
      liste.forEach(([k, r]) => {
        if (r.loeschen) S.zeilen.delete(k); else S.zeilen.set(k, r);
        if (offen.get(k) === r) offen.delete(k); // während des Speicherns Getipptes bleibt offen
      });
      try { sessionStorage.removeItem(S.merkname); } catch { /* egal */ }
      stand();
      melde('Gespeichert, ist jetzt online ✔');
    } catch (e) { stand(); melde(klartext(e), true); }
  };

  // ---------- Bilder ----------
  const prozentVon = img => (S.groessen.get(img) || { prozent: 100 }).prozent;
  // Adresse und Größe gehören zusammen in eine Zeile
  function merkeBild(img) {
    const r = { seite: S.bereichVon(img), selector: S.wegZu(img), art: 'bild' }, k = S.schluessel(r);
    const adresse = img.getAttribute('src') || '', prozent = prozentVon(img);
    const alt = S.zeilen.get(k), orig = alt ? alt.orig : urbild.get(img);
    if (adresse === orig && prozent === 100) { // wieder wie am Anfang
      if (alt) offen.set(k, { ...r, loeschen: true }); else offen.delete(k);
      return stand();
    }
    merke(img, 'bild', adresse + (prozent === 100 ? '' : '#groesse=' + prozent), orig);
  }
  function zeigeGroesse() {
    if (!gewaehlt || gewaehlt.tagName !== 'IMG') return;
    const p = prozentVon(gewaehlt), k = gewaehlt.getBoundingClientRect();
    t('groesse').querySelector('input').value = p;
    t('groesse').querySelector('output').textContent = p + ' %';
    // Griff an der Ecke unten rechts, aber immer sichtbar
    t('griff').style.left = Math.min(Math.max(k.right, 24), innerWidth - 24) + 'px';
    t('griff').style.top = Math.min(k.bottom, leiste.getBoundingClientRect().top - 26) + 'px';
    t('griff').style.visibility = k.bottom < 0 || k.top > innerHeight ? 'hidden' : '';
  }
  function aendereGroesse(prozent) {
    const img = gewaehlt;
    if (!urbild.has(img)) urbild.set(img, img.getAttribute('src') || '');
    S.setzeGroesse(img, Math.min(400, Math.max(20, Math.round(prozent / 5) * 5)));
    merkeBild(img);
    zeigeGroesse();
  }
  t('groesse').querySelector('input').oninput = ev => aendereGroesse(+ev.target.value);
  t('bild').onclick = () => bildWaehlen(gewaehlt);
  t('griff').onpointerdown = ev => {
    ev.preventDefault();
    const griff = t('griff'), k = gewaehlt.getBoundingClientRect(), x = ev.clientX, y = ev.clientY, p = prozentVon(gewaehlt);
    griff.setPointerCapture(ev.pointerId);
    griff.onpointermove = m => aendereGroesse(p * (1 + ((m.clientX - x) / k.width + (m.clientY - y) / k.height) / 2));
    griff.onpointerup = griff.onpointercancel = () => { griff.onpointermove = null; };
  };
  addEventListener('scroll', zeigeGroesse, { capture: true, passive: true });
  addEventListener('resize', zeigeGroesse);

  function bildWaehlen(img) {
    const wahl = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/jpeg,image/png,image/webp' });
    wahl.onchange = async () => {
      if (!wahl.files[0]) return;
      t('stand').textContent = 'Lade Bild hoch …';
      try {
        const adresse = bildUrl(await bildHochladen('website', wahl.files[0])); // aus config.js, verkleinert große Fotos
        if (!urbild.has(img)) urbild.set(img, img.getAttribute('src') || '');
        img.addEventListener('load', zeigeGroesse, { once: true });
        img.setAttribute('src', adresse);
        S.setzeGroesse(img, prozentVon(img));
        merkeBild(img);
      } catch (e) { melde('Bild nicht hochgeladen: ' + klartext(e), true); }
    };
    wahl.click();
  }

  // ---------- Anmeldung prüfen ----------
  (async () => {
    try {
      const { data } = await sb.auth.getSession();
      const nutzer = data.session && data.session.user;
      const r = nutzer && await sb.from('admin_rechte').select('rechte').eq('site', SITE).eq('user_id', nutzer.id).maybeSingle();
      if (r && r.data && (r.data.rechte || []).includes('texte')) return starte();
      const a = Object.assign(document.createElement('a'), { href: 'admin-editor.html', textContent: 'Zur Anmeldung' });
      t('stand').replaceChildren(nutzer ? 'Dein Konto braucht das Recht „Texte“. ' : 'Du bist nicht angemeldet. ', a);
      ['hoch', 'weg', 'zurueck'].forEach(n => { t(n).disabled = true; });
    } catch { t('stand').textContent = 'Keine Verbindung zu Supabase.'; }
  })();
})();
