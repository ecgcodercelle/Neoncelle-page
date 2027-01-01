// =============================================
// NEON CELLE — Admin-App fürs Handy
// Anmeldung und Rechte laufen über dieselben Supabase-Konten wie die Admin-Seiten.
// =============================================
const $ = s => document.querySelector(s);
const blatt = $('#blatt');

// Baut Elemente ohne innerHTML, damit eingegebene Texte nie als HTML ausgeführt werden
function el(tag, eigenschaften = {}, ...kinder) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(eigenschaften)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k in e && k !== 'list') e[k] = v;
    else e.setAttribute(k, v);
  }
  e.append(...kinder.flat().filter(x => x !== null && x !== undefined && x !== false));
  return e;
}

// ---------- Supabase ----------
// "sb", "SITE", "datenLaden", "bildUrl" und "bildHochladen" kommen aus ../config.js
let konto = null; // { id, email, rechte }

function klartext(e) {
  const text = e?.message || String(e);
  if (/fetch|network|load failed/i.test(text)) return new Error('Keine Verbindung zu Supabase. Prüfe dein Internet.');
  if (e?.code === '42501' || /row-level security/i.test(text)) return new Error('Dafür hat dein Konto kein Recht.');
  return new Error(text);
}
async function frage(anfrage) {
  let antwort;
  try { antwort = await anfrage; } catch (e) { throw klartext(e); }
  if (antwort.error) throw klartext(antwort.error);
  return antwort.data;
}
// Fehlt das Recht, ändert Supabase stillschweigend nichts. Deshalb prüfen, ob eine Zeile zurückkommt.
async function aendere(anfrage) {
  const zeilen = await frage(anfrage.select('id'));
  if (!zeilen.length) throw new Error('Nicht gespeichert: Der Eintrag wurde gelöscht oder dein Konto hat kein Recht dafür.');
  return zeilen[0];
}
const speichere = (tabelle, zeile, id) => aendere(id
  ? sb.from(tabelle).update(zeile).eq('id', id)
  : sb.from(tabelle).insert({ site: SITE, ...zeile }));
const loesche = (tabelle, id) => aendere(sb.from(tabelle).delete().eq('id', id));

async function hole(name) {
  if (name === 'umfragen') return await frage(sb.from('umfragen_uebersicht').select('*').eq('site', SITE).order('erstellt_am', { ascending: false }));
  try { return await datenLaden(name); } catch (e) { throw klartext(e); }
}

let meldungTimer;
function melde(text) {
  const m = $('#meldung');
  m.textContent = text;
  m.classList.add('an');
  // Offene Dialoge liegen über allem, deshalb die Meldung dort hineinhängen
  (blatt.open ? blatt : document.body).append(m);
  clearTimeout(meldungTimer);
  meldungTimer = setTimeout(() => m.classList.remove('an'), 3500);
}

// ---------- Eingabe-Blatt ----------
function oeffneBlatt(...inhalt) {
  document.body.append($('#meldung'));
  blatt.classList.remove('klein');
  blatt.replaceChildren(...inhalt.flat());
  if (!blatt.open) blatt.showModal();
  blatt.scrollTop = 0;
}
blatt.addEventListener('close', () => document.body.append($('#meldung')));

function kopf(titel, schliessen = () => blatt.close()) {
  const x = el('button', { type: 'button', class: 'rund', 'aria-label': 'Schließen', onclick: schliessen });
  x.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  return el('div', { class: 'blatt-kopf' }, x, el('h2', {}, titel));
}

function feld(beschriftung, eingabe, hinweis) {
  return el('label', { class: 'feld' }, el('span', {}, beschriftung), eingabe, hinweis && el('small', {}, hinweis));
}
const eingabe = (name, wert = '', mehr = {}) => el('input', { name, type: 'text', autocomplete: 'off', ...mehr, value: wert ?? '' });
const textfeld = (name, wert = '', mehr = {}) => el('textarea', { name, ...mehr, value: wert ?? '' });

// Formular mit Speichern, optionalem Löschen und Rückfrage bei ungespeicherten Änderungen
function zeigeFormular({ titel, felder, speichern, loeschen, loeschFrage, knopf = 'Speichern' }) {
  let geaendert = false;
  const fehler = el('p', { class: 'fehler', role: 'alert' });
  const absenden = el('button', { class: 'knopf voll' }, knopf);
  const zu = () => {
    if (!geaendert || confirm('Änderungen verwerfen?')) { blatt.oncancel = null; blatt.close(); }
  };

  async function ausfuehren(aktion, text) {
    fehler.textContent = '';
    form.querySelectorAll('button').forEach(b => b.disabled = true);
    try {
      await aktion();
      blatt.oncancel = null;
      blatt.close();
      zeichne();
      melde(text);
    } catch (e) {
      fehler.textContent = e.message;
      fehler.scrollIntoView({ block: 'center' });
    } finally {
      form.querySelectorAll('button').forEach(b => b.disabled = false);
    }
  }

  const form = el('form', {
    class: 'blatt-inhalt',
    oninput: () => { geaendert = true; },
    onsubmit: e => {
      e.preventDefault();
      ausfuehren(() => speichern(Object.fromEntries(new FormData(form)), form), 'Gespeichert');
    }
  }, felder, fehler, absenden,
  loeschen && el('button', {
    type: 'button', class: 'knopf voll gefahr',
    onclick: () => { if (confirm(loeschFrage)) ausfuehren(loeschen, 'Gelöscht'); }
  }, 'Löschen'));

  oeffneBlatt(kopf(titel, zu), form);
  blatt.oncancel = e => { e.preventDefault(); zu(); };
}

// ---------- Bilder fürs Hochladen verkleinern ----------
async function verkleinere(datei, max = 1600) {
  try {
    const bild = await createImageBitmap(datei, { imageOrientation: 'from-image' });
    const faktor = Math.min(1, max / Math.max(bild.width, bild.height));
    const flaeche = el('canvas', { width: Math.round(bild.width * faktor), height: Math.round(bild.height * faktor) });
    flaeche.getContext('2d').drawImage(bild, 0, 0, flaeche.width, flaeche.height);
    const blob = await new Promise(r => flaeche.toBlob(r, 'image/jpeg', 0.85));
    if (!blob) throw new Error();
    return { blob, breite: flaeche.width, hoehe: flaeche.height };
  } catch {
    throw new Error('Dieses Bild kann nicht gelesen werden. Nimm am besten ein JPG oder PNG.');
  }
}
async function ladeHoch(thema, datei) {
  const { blob } = await verkleinere(datei);
  try {
    return await bildHochladen(thema, new File([blob], datei.name.replace(/\.[^.]*$/, '') + '.jpg', { type: 'image/jpeg' }));
  } catch (e) { throw klartext(e); }
}
const bildwahl = mehr => el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', ...mehr });

function leer(titel, text) {
  return el('div', { class: 'leer' }, el('b', {}, titel), text);
}

// ---------- Termine ----------
const TYPEN = { default: 'Standard', neon: 'NEON Jugendabend', special: 'Special Highlight', freizeit: 'Freizeit / Camp' };
const tagText = iso => new Date(iso.slice(0, 10) + 'T12:00').toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'long' });
// "19" oder "18.30 Uhr" -> "19:00" / "18:30" (das Uhrzeit-Feld nimmt nur dieses Format)
function uhrzeit(wert) {
  const m = String(wert || '').trim().match(/^(\d{1,2})(?:[:.](\d{2}))?(?:\s*uhr)?$/i);
  return m ? `${m[1].padStart(2, '0')}:${m[2] || '00'}` : '';
}
const heute = () => new Date().toLocaleDateString('sv-SE');

function terminZeile(t) {
  const d = new Date(t.date.slice(0, 10) + 'T12:00');
  const mehrtaegig = t.endDate && t.endDate.slice(0, 10) > t.date.slice(0, 10);
  const zeit = [
    mehrtaegig ? `bis ${tagText(t.endDate)}` : d.toLocaleDateString('de-DE', { weekday: 'long' }),
    t.time && `${uhrzeit(t.time) || t.time} Uhr`,
    d.getFullYear() !== new Date().getFullYear() && d.getFullYear()
  ].filter(Boolean).join(' · ');
  const vorbei = (t.endDate || t.date).slice(0, 10) < heute();
  return el('button', { class: 'zeile' + (vorbei ? ' vorbei' : ''), onclick: () => terminFormular(t) },
    el('span', { class: 'tag' }, el('b', {}, d.getDate()), el('span', {}, d.toLocaleDateString('de-DE', { month: 'short' }).replace('.', ''))),
    el('div', {}, el('b', {}, t.title), el('small', {}, zeit), t.link && el('small', {}, 'Mit Anmeldung')));
}

// ---------- Verschiebbare Glas-Blase ----------
// Legt eine Blase hinter die Knöpfe einer Leiste. Antippen geht wie bisher, Ziehen wählt beim Loslassen.
function glasBlase(leiste, waehle) {
  const knoepfe = () => [...leiste.querySelectorAll('button')].filter(b => !b.hidden);
  const setze = i => leiste.style.setProperty('--platz', i);
  let start = null, zieht = false, ziel = 0, ebenGezogen = false;
  leiste.classList.add('schiebbar');
  leiste.prepend(el('span', { class: 'blase', 'aria-hidden': 'true' }));

  const ende = gewaehlt => {
    if (zieht) {
      ebenGezogen = true;
      setTimeout(() => { ebenGezogen = false; }, 50);
      leiste.classList.remove('zieht');
      knoepfe().forEach(b => b.classList.remove('unter'));
      if (gewaehlt) { setze(ziel); waehle(knoepfe()[ziel]); } else zeige();
    }
    start = null;
    zieht = false;
  };
  leiste.addEventListener('pointerdown', e => { if (e.isPrimary && e.button === 0) start = e.clientX; });
  leiste.addEventListener('pointermove', e => {
    if (start === null || !e.isPrimary) return;
    if (!zieht) {
      if (Math.abs(e.clientX - start) < 8) return;
      zieht = true;
      leiste.setPointerCapture(e.pointerId);
      leiste.classList.add('zieht');
    }
    const alle = knoepfe(), links = alle[0].getBoundingClientRect().left, breite = alle[0].offsetWidth;
    const platz = Math.max(0, Math.min(alle.length - 1, (e.clientX - links) / breite - .5));
    ziel = Math.round(platz);
    setze(platz);
    alle.forEach((b, i) => b.classList.toggle('unter', i === ziel));
  });
  leiste.addEventListener('pointerup', () => ende(true));
  leiste.addEventListener('pointercancel', () => ende(false));
  document.addEventListener('pointerup', () => { if (!zieht) start = null; });
  // Der Klick direkt nach dem Ziehen zählt nicht
  leiste.addEventListener('click', e => { if (ebenGezogen) { e.stopPropagation(); e.preventDefault(); } }, true);

  function zeige() {
    const alle = knoepfe();
    leiste.style.setProperty('--anzahl', alle.length || 1);
    setze(Math.max(0, alle.findIndex(b => b.getAttribute('aria-current') || b.getAttribute('aria-pressed') === 'true')));
  }
  zeige();
  return zeige;
}

// ---------- Monatskalender ----------
const kalender = { ansicht: 'monat', monat: heute().slice(0, 7), tag: null };
const erster = t => t.date.slice(0, 10);
const letzter = t => { const e = (t.endDate || '').slice(0, 10); return e > erster(t) ? e : erster(t); };
const amTag = (liste, iso) => liste.filter(t => erster(t) <= iso && iso <= letzter(t));
const nachDatum = liste => [...liste].sort((a, b) => a.date.localeCompare(b.date) || uhrzeit(a.time).localeCompare(uhrzeit(b.time)));

function blaettere(schritt) {
  const [j, m] = kalender.monat.split('-').map(Number);
  kalender.monat = new Date(j, m - 1 + schritt, 1, 12).toLocaleDateString('sv-SE').slice(0, 7);
  kalender.tag = null;
  zeichne();
}

function termineInhalt(liste) {
  const wahl = (wert, text) => el('button', { value: wert, 'aria-pressed': String(kalender.ansicht === wert), onclick: e => nimm(e.currentTarget) }, text);
  const nimm = b => {
    if (kalender.ansicht === b.value) return;
    kalender.ansicht = b.value;
    kalender.tag = null;
    umschalter.style.setProperty('--platz', b.value === 'monat' ? 0 : 1);
    setTimeout(() => { if (tab === 'termine') zeichne(); }, 220); // erst gleitet die Blase, dann wechselt der Inhalt
  };
  const umschalter = el('div', { class: 'umschalter', role: 'group', 'aria-label': 'Ansicht' }, wahl('monat', 'Kalender'), wahl('liste', 'Liste'));
  glasBlase(umschalter, nimm);
  return [umschalter, ...(kalender.ansicht === 'monat' ? monatsAnsicht(liste) : listenAnsicht(liste))];
}

function listenAnsicht(liste) {
  if (!liste.length) return [leer('Noch keine Termine', 'Mit dem Plus legst du den ersten an.')];
  const sortiert = nachDatum(liste);
  const kommend = sortiert.filter(t => letzter(t) >= heute());
  const alt = sortiert.filter(t => letzter(t) < heute()).reverse();
  return [
    el('h2', {}, 'Kommende'),
    ...(kommend.length ? kommend.map(terminZeile) : [el('p', { class: 'nichts' }, 'Nichts geplant. Mit dem Plus legst du einen Termin an.')]),
    ...(alt.length ? [el('h2', {}, 'Vergangene'), ...alt.map(terminZeile)] : [])
  ];
}

function monatsAnsicht(liste) {
  const [j, m] = kalender.monat.split('-').map(Number);
  const name = new Date(j, m - 1, 1, 12).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
  const tage = new Date(j, m, 0).getDate();
  const luecke = (new Date(j, m - 1, 1).getDay() + 6) % 7; // Woche beginnt am Montag
  const pfeil = (schritt, text, form) => {
    const b = el('button', { class: 'rund', 'aria-label': text, onclick: () => blaettere(schritt) });
    b.innerHTML = `<svg viewBox="0 0 24 24"><path d="${form}"/></svg>`;
    return b;
  };

  const felder = Array.from({ length: tage }, (_, i) => {
    const iso = `${kalender.monat}-${String(i + 1).padStart(2, '0')}`;
    const da = amTag(liste, iso);
    return el('button', {
      class: 'kal-tag' + (iso === heute() ? ' heute' : '') + (da.length ? ' voll' : ''),
      style: i ? null : `grid-column-start:${luecke + 1}`,
      'aria-pressed': String(iso === kalender.tag),
      'aria-label': `${tagText(iso)}, ${da.length ? da.map(t => t.title).join(', ') : 'kein Termin'}`,
      onclick: () => { kalender.tag = kalender.tag === iso ? null : iso; zeichne(); }
    }, i + 1, el('span', { class: 'punkte' }, da.slice(0, 3).map(t => el('i', { class: 'art-' + (TYPEN[t.type] ? t.type : 'default') }))));
  });

  const gitter = el('div', { class: 'kal-gitter' }, felder);
  // Wischen blättert den Monat um
  let start = null;
  gitter.addEventListener('touchstart', e => { start = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
  gitter.addEventListener('touchend', e => {
    if (!start) return;
    const x = e.changedTouches[0].clientX - start[0], y = e.changedTouches[0].clientY - start[1];
    start = null;
    if (Math.abs(x) > 50 && Math.abs(x) > Math.abs(y) * 1.5) { e.preventDefault(); blaettere(x < 0 ? 1 : -1); }
  });

  const karte = el('section', { class: 'kalender', 'aria-label': name },
    el('div', { class: 'kal-kopf' },
      pfeil(-1, 'Vorheriger Monat', 'm15 5-7 7 7 7'), el('b', { 'aria-live': 'polite' }, name), pfeil(1, 'Nächster Monat', 'm9 5 7 7-7 7')),
    el('div', { class: 'kal-woche', 'aria-hidden': 'true' }, ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(t => el('span', {}, t))),
    gitter,
    kalender.monat !== heute().slice(0, 7) && el('button', { class: 'kal-heute', onclick: () => { kalender.monat = heute().slice(0, 7); kalender.tag = null; zeichne(); } }, 'Zurück zu heute'));

  const gezeigt = nachDatum(kalender.tag ? amTag(liste, kalender.tag)
    : liste.filter(t => erster(t).slice(0, 7) <= kalender.monat && kalender.monat <= letzter(t).slice(0, 7)));
  return [
    karte,
    el('h2', {}, kalender.tag ? tagText(kalender.tag) : `Termine im ${name}`),
    ...(gezeigt.length ? gezeigt.map(terminZeile) : [el('p', { class: 'nichts' }, kalender.tag ? 'An diesem Tag steht nichts an.' : 'In diesem Monat steht nichts an.')]),
    kalender.tag && el('button', { class: 'knopf voll zweit', onclick: () => terminFormular({ date: kalender.tag }) },
      `Termin am ${new Date(kalender.tag + 'T12:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })} anlegen`)
  ].filter(Boolean);
}

function terminFormular(t = {}) {
  const typ = el('select', { name: 'type' }, Object.entries(TYPEN).map(([k, v]) => el('option', { value: k }, v)));
  if (t.type && !TYPEN[t.type]) typ.append(el('option', { value: t.type }, t.type));
  typ.value = t.type || 'default';
  zeigeFormular({
    titel: t.id ? 'Termin bearbeiten' : 'Neuer Termin',
    felder: [
      feld('Titel', eingabe('title', t.title, { required: true, maxLength: 200 })),
      el('div', { class: 'paar' },
        feld('Datum', eingabe('date', t.date?.slice(0, 10), { type: 'date', required: true })),
        feld('Uhrzeit', eingabe('time', uhrzeit(t.time), { type: 'time' }))),
      feld('Letzter Tag', eingabe('endDate', t.endDate?.slice(0, 10), { type: 'date' }), 'Nur ausfüllen, wenn der Termin mehrere Tage dauert.'),
      feld('Art', typ),
      feld('Beschreibung', textfeld('desc', t.desc)),
      feld('Link zur Anmeldung', eingabe('link', t.link, { inputMode: 'url', placeholder: 'https://' }), 'Kann leer bleiben.')
    ],
    speichern: async w => {
      if (w.endDate && w.endDate < w.date) throw new Error('Der letzte Tag muss nach dem Startdatum liegen.');
      let link = w.link.trim();
      if (link && !/^https?:\/\//i.test(link)) link = 'https://' + link;
      await speichere('events', {
        titel: w.title.trim(), datum: w.date, end_datum: w.endDate || null, uhrzeit: w.time,
        typ: w.type, beschreibung: w.desc, link: link || null
      }, t.id);
      kalender.monat = w.date.slice(0, 7); // den gespeicherten Termin gleich zeigen
      kalender.tag = w.date;
      await aktualisiere('termine');
    },
    loeschen: t.id && (async () => { await loesche('events', t.id); await aktualisiere('termine'); }),
    loeschFrage: `„${t.title}“ löschen? Der Termin verschwindet auch aus den abonnierten Kalendern.`
  });
}

// ---------- Team ----------
// Alte Bilder liegen im Projektordner, also eine Ebene über der App
function bildAdresse(wert) {
  const adresse = bildUrl(wert);
  return adresse.startsWith('bilder/') ? '../' + adresse : adresse;
}

function teamFormular(m = {}, index = daten.team.length) {
  const plaetze = daten.team.length + (m.id ? 0 : 1);
  const platz = el('select', { name: 'platz' }, Array.from({ length: plaetze }, (_, i) => el('option', { value: i }, i + 1)));
  platz.value = index;
  const bild = el('img', { class: 'vorschau', alt: 'Profilbild', src: m.image ? bildAdresse(m.image) : undefined, hidden: !m.image });
  const datei = bildwahl({ onchange: () => {
    if (datei.files[0]) { bild.src = URL.createObjectURL(datei.files[0]); bild.hidden = false; }
  } });
  zeigeFormular({
    titel: m.id ? 'Mitglied bearbeiten' : 'Neues Mitglied',
    felder: [
      bild,
      feld(m.image ? 'Neues Foto' : 'Foto', datei),
      feld('Name', eingabe('name', m.name, { required: true })),
      feld('Dabei seit', eingabe('dabeiSeit', m.dabeiSeit, { placeholder: 'z. B. 2024' })),
      feld('Über mich', textfeld('ueberMich', m.ueberMich)),
      feld('Fun Fact', eingabe('funFact', m.funFact)),
      feld('Instagram', eingabe('instagram', m.instagram, { placeholder: 'Benutzername', autocapitalize: 'none' })),
      feld('E-Mail', eingabe('email', m.email, { type: 'email' })),
      feld('Position auf der Website', platz),
      el('label', { class: 'haken' }, el('input', { type: 'checkbox', name: 'sichtbar', checked: m.sichtbar !== false }), 'Auf der Website anzeigen')
    ],
    speichern: async w => {
      if (!/^@?[\w.]*$/.test(w.instagram.trim())) throw new Error('Der Instagram-Name darf keine Leerzeichen haben, zum Beispiel neon.celle.');
      let bildPfad = m.image || null;
      if (datei.files[0]) bildPfad = await ladeHoch('team', datei.files[0]);
      const { id } = await speichere('team', {
        name: w.name.trim(), dabei_seit: w.dabeiSeit, ueber_mich: w.ueberMich, fun_fact: w.funFact,
        instagram: w.instagram.trim().replace(/^@/, ''), email: w.email.trim(), bild: bildPfad, sichtbar: w.sichtbar === 'on',
        ...(m.id ? {} : { reihenfolge: 9999 })
      }, m.id);
      await aktualisiere('team');
      const von = daten.team.findIndex(x => x.id === id);
      const nach = Number(w.platz);
      if (von !== nach) {
        const liste = [...daten.team];
        liste.splice(nach, 0, ...liste.splice(von, 1));
        await Promise.all(liste.map((x, i) => aendere(sb.from('team').update({ reihenfolge: i }).eq('id', x.id))));
        await aktualisiere('team');
      }
    },
    loeschen: m.id && (async () => { await loesche('team', m.id); await aktualisiere('team'); }),
    loeschFrage: `${m.name} aus dem Team löschen?`
  });
}

// ---------- FAQ ----------
function faqFormular(f = {}) {
  zeigeFormular({
    titel: f.id ? 'Frage bearbeiten' : 'Neue Frage',
    felder: [feld('Frage', eingabe('frage', f.frage, { required: true })), feld('Antwort', textfeld('antwort', f.antwort, { required: true, rows: 6 }))],
    speichern: async w => {
      await speichere('faq', { frage: w.frage.trim(), antwort: w.antwort.trim(), ...(f.id ? {} : { reihenfolge: daten.faq.length }) }, f.id);
      await aktualisiere('faq');
    },
    loeschen: f.id && (async () => { await loesche('faq', f.id); await aktualisiere('faq'); }),
    loeschFrage: 'Diese Frage löschen?'
  });
}

// ---------- Galerie ----------
// Zeigt einen Knopf, wenn noch zu große Bilder in der Galerie sind (sie machen die Website langsam)
function verkleinerKnopf() {
  const knopf = el('button', { class: 'knopf', hidden: true, style: 'margin-bottom:16px' });
  (async () => {
    const { data } = await sb.storage.from(BUCKET).list(`${SITE}/galerie/bilder`, { limit: 1000 });
    const zuGross = new Set((data || []).filter(f => f.metadata?.size > 700 * 1024).map(f => `${SITE}/galerie/bilder/${f.name}`));
    const pfade = [...new Set(daten.galerie.map(b => b.bilderpfad))].filter(p => zuGross.has(p));
    if (!pfade.length) return;
    knopf.textContent = pfade.length === 1 ? '1 großes Bild verkleinern' : `${pfade.length} große Bilder verkleinern`;
    knopf.hidden = false;
    knopf.onclick = async () => {
      knopf.disabled = true;
      const neu = new Map();
      try {
        for (const pfad of pfade) {
          knopf.textContent = `Bild ${neu.size + 1} von ${pfade.length} …`;
          const antwort = await fetch(bildUrl(pfad));
          if (!antwort.ok) throw new Error('Ein Bild konnte nicht geladen werden.');
          neu.set(pfad, await ladeHoch('galerie', new File([await antwort.blob()], pfad.split('/').pop())));
        }
        // Position und Größe auf der Website bleiben gleich, nur die Datei wird kleiner
        await aendereGalerie(liste => liste.map(b => neu.has(b.bilderpfad) ? { ...b, bilderpfad: neu.get(b.bilderpfad) } : b));
        melde('Bilder verkleinert');
      } catch (e) { melde(klartext(e).message); }
      if (tab === 'galerie') zeichne();
    };
  })().catch(() => {});
  return knopf;
}
// Supabase ersetzt beim Speichern die ganze Galerie. Darum vorher frisch laden,
// damit nichts verloren geht, was gerade im Galerie-Editor geändert wurde.
async function aendereGalerie(aenderung) {
  const liste = aenderung(await hole('galerie'));
  await frage(sb.rpc('galerie_speichern', { p_site: SITE, p: liste }));
  await aktualisiere('galerie');
}
function ladeBilderHoch() {
  const wahl = bildwahl({ multiple: true, onchange: async () => {
    const dateien = [...wahl.files];
    let fertig = 0;
    try {
      for (const datei of dateien) {
        melde(`Bild ${fertig + 1} von ${dateien.length} wird hochgeladen …`);
        const { breite, hoehe } = await verkleinere(datei);
        const pfad = await ladeHoch('galerie', datei);
        await aendereGalerie(liste => [...liste, {
          bilderpfad: pfad, beschreibung: datei.name,
          // Unter alle vorhandenen Bilder, Breite wie im Galerie-Editor
          position: { x: 20, y: liste.reduce((unten, b) => Math.max(unten, b.position.y + b.hoehe), 0) + 20 },
          breite: 300, hoehe: Math.round(300 * hoehe / breite)
        }]);
        fertig++;
      }
      melde(fertig === 1 ? 'Bild hochgeladen' : `${fertig} Bilder hochgeladen`);
    } catch (e) {
      melde(fertig ? `${fertig} von ${dateien.length} hochgeladen. ${e.message}` : e.message);
    }
    if (tab === 'galerie') zeichne();
  } });
  wahl.click();
}

function zeigeBild(b) {
  oeffneBlatt(kopf('Bild'), el('div', { class: 'blatt-inhalt' },
    el('img', { class: 'vorschau', src: bildAdresse(b.bilderpfad), alt: b.beschreibung || '' }),
    el('button', { class: 'knopf voll gefahr', onclick: async e => {
      if (!confirm('Bild aus der Galerie entfernen?')) return;
      e.target.disabled = true;
      try {
        await aendereGalerie(liste => liste.filter(x => x.id !== b.id));
        blatt.close(); zeichne(); melde('Bild entfernt');
      } catch (f) { e.target.disabled = false; melde(f.message); }
    } }, 'Aus der Galerie entfernen')));
}

// ---------- Umfragen ----------
const FRAGETYPEN = { choice: 'Eine Antwort', checkbox: 'Mehrere Antworten', dropdown: 'Auswahlliste', text: 'Freier Text' };

function frageBlock() {
  const optionen = el('div');
  const neueOption = () => optionen.append(feld(`Antwort ${optionen.children.length + 1}`, el('input', { type: 'text', class: 'option' })));
  neueOption(); neueOption();
  const auswahl = el('div', {}, optionen, el('button', { type: 'button', class: 'knopf voll zweit', onclick: neueOption }, 'Weitere Antwort'));
  const typ = el('select', { class: 'typ', onchange: () => { auswahl.hidden = typ.value === 'text'; } },
    Object.entries(FRAGETYPEN).map(([k, v]) => el('option', { value: k }, v)));
  const block = el('div', { class: 'frage' },
    feld('Frage', el('input', { type: 'text', class: 'fragetext' })), feld('Art der Antwort', typ), auswahl,
    el('button', { type: 'button', class: 'knopf voll gefahr', onclick: () => block.remove() }, 'Frage entfernen'));
  return block;
}

function umfrageFormular() {
  const fragen = el('div', {}, frageBlock());
  const eigene = el('div', {}, fragen, el('button', { type: 'button', class: 'knopf voll zweit', onclick: () => fragen.append(frageBlock()) }, 'Weitere Frage'), el('p', {}, '\u00a0'));
  const link = feld('Link zur Umfrage', eingabe('custom_link', '', { type: 'url', placeholder: 'https://' }));
  link.hidden = true;
  const extern = el('input', { type: 'checkbox', onchange: () => { link.hidden = !extern.checked; eigene.hidden = extern.checked; } });
  zeigeFormular({
    titel: 'Neue Umfrage', knopf: 'Umfrage veröffentlichen',
    felder: [
      feld('Titel', eingabe('titel', '', { required: true, maxLength: 255 })),
      feld('Beschreibung', textfeld('beschreibung')),
      el('label', { class: 'haken' }, extern, 'Umfrage liegt woanders, z. B. bei Google Forms'),
      link, eigene
    ],
    speichern: async werte => {
      const paket = { titel: werte.titel.trim(), beschreibung: werte.beschreibung.trim(), custom_link: null, fragen: [] };
      if (extern.checked) {
        if (!/^https?:\/\//i.test(werte.custom_link)) throw new Error('Bitte den Link zur Umfrage eingeben. Er beginnt mit https://');
        paket.custom_link = werte.custom_link;
      } else {
        paket.fragen = [...fragen.children].map((b, i) => {
          const frage = { frage_text: b.querySelector('.fragetext').value.trim(), frage_typ: b.querySelector('.typ').value };
          if (!frage.frage_text) throw new Error(`Frage ${i + 1} hat noch keinen Text.`);
          if (frage.frage_typ !== 'text') {
            frage.optionen = [...b.querySelectorAll('.option')].map(o => o.value.trim()).filter(Boolean);
            if (frage.optionen.length < 2) throw new Error(`Frage ${i + 1} braucht mindestens zwei Antworten.`);
          }
          return frage;
        });
        if (!paket.fragen.length) throw new Error('Bitte mindestens eine Frage hinzufügen.');
      }
      await frage(sb.rpc('umfrage_anlegen', { p_site: SITE, p: paket }));
      await aktualisiere('umfragen');
    }
  });
}

async function zeigeUmfrage(u) {
  const ergebnis = el('div', {}, u.custom_link ? el('p', {}, el('a', { href: u.custom_link, target: '_blank', rel: 'noopener', style: 'color:var(--neon);overflow-wrap:anywhere' }, u.custom_link)) : 'Ergebnisse werden geladen …');
  const aktion = (tun, text) => async e => {
    e.target.disabled = true;
    try {
      await tun();
      await aktualisiere('umfragen');
      blatt.close(); zeichne(); melde(text);
    } catch (f) { e.target.disabled = false; melde(f.message); }
  };
  const loeschen = aktion(() => loesche('umfragen', u.id), 'Umfrage gelöscht');
  oeffneBlatt(kopf(u.titel), el('div', { class: 'blatt-inhalt' }, ergebnis, el('p', {}, '\u00a0'),
    el('button', { class: 'knopf voll', onclick: aktion(() => speichere('umfragen', { aktiv: !u.aktiv }, u.id), u.aktiv ? 'Umfrage beendet' : 'Umfrage gestartet') }, u.aktiv ? 'Umfrage beenden' : 'Umfrage wieder starten'),
    el('button', { class: 'knopf voll gefahr', onclick: e => { if (confirm('Umfrage mit allen Antworten löschen?')) loeschen(e); } }, 'Löschen')));
  if (u.custom_link) return;
  try {
    const d = await frage(sb.rpc('umfrage_ergebnis', { p_id: u.id }));
    ergebnis.replaceChildren(
      el('h2', {}, d.teilnehmer === 1 ? '1 Person hat teilgenommen' : `${d.teilnehmer} Personen haben teilgenommen`),
      ...d.fragen.map(f => el('div', { class: 'frage' }, el('h3', { style: 'margin-bottom:12px' }, f.frage_text),
        f.frage_typ === 'text'
          ? (f.freitexte.length ? el('ul', { style: 'padding-left:16px' }, f.freitexte.map(t => el('li', {}, t))) : 'Noch keine Antworten')
          : f.optionen.map(o => {
            const prozent = Math.round(o.anzahl / (f.optionen.reduce((s, x) => s + x.anzahl, 0) || 1) * 100);
            return el('div', {}, el('div', { class: 'stimme' }, el('span', {}, o.option_text), el('b', {}, `${o.anzahl} (${prozent} %)`)),
              el('div', { class: 'balken' }, el('i', { style: `width:${prozent}%` })));
          }))));
  } catch (e) { ergebnis.textContent = e.message; }
}

// ---------- Bereiche ----------
const daten = {};
async function aktualisiere(bereich) { daten[bereich] = await hole(BEREICHE[bereich].quelle); }
const BEREICHE = {
  termine: {
    titel: 'Termine', quelle: 'events', recht: 'events', neu: () => terminFormular({ date: kalender.tag || undefined }),
    inhalt: termineInhalt
  },
  team: {
    titel: 'Team', quelle: 'team', recht: 'team', neu: () => teamFormular(),
    inhalt: liste => liste.length ? liste.map((m, i) => el('button', { class: 'zeile' + (m.sichtbar === false ? ' vorbei' : ''), onclick: () => teamFormular(m, i) },
      m.image ? el('img', { class: 'foto', src: bildAdresse(m.image), alt: '', loading: 'lazy' }) : el('span', { class: 'foto' }, (m.name || '?')[0]),
      el('div', {}, el('b', {}, m.name), m.dabeiSeit && el('small', {}, `Dabei seit ${m.dabeiSeit}`)),
      m.sichtbar === false && el('span', { class: 'status' }, 'Ausgeblendet')))
      : [leer('Noch niemand im Team', 'Mit dem Plus fügst du jemanden hinzu.')]
  },
  galerie: {
    titel: 'Galerie', quelle: 'galerie', recht: 'galerie', neu: ladeBilderHoch,
    inhalt: liste => liste.length ? [verkleinerKnopf(), el('div', { class: 'bilder' }, liste.map(b => el('button', { onclick: () => zeigeBild(b), 'aria-label': b.beschreibung || 'Bild' },
      el('img', { src: bildAdresse(b.bilderpfad), alt: '', loading: 'lazy' }))))]
      : [leer('Noch keine Bilder', 'Mit dem Plus lädst du Fotos vom Handy hoch.')]
  },
  umfragen: {
    titel: 'Umfragen', quelle: 'umfragen', recht: 'umfrage', neu: umfrageFormular,
    inhalt: liste => liste.length ? liste.map(u => el('button', { class: 'zeile', onclick: () => zeigeUmfrage(u) },
      el('div', {}, el('b', {}, u.titel), el('small', {}, u.custom_link ? 'Externer Link' : `${u.antworten} ${u.antworten === 1 ? 'Antwort' : 'Antworten'}`)),
      el('span', { class: 'status' + (u.aktiv ? ' an' : '') }, u.aktiv ? 'Läuft' : 'Beendet')))
      : [leer('Noch keine Umfragen', 'Mit dem Plus erstellst du eine.')]
  },
  faq: {
    titel: 'FAQ', quelle: 'faq', recht: 'faq', neu: () => faqFormular(),
    inhalt: liste => liste.length ? liste.map(f => el('button', { class: 'zeile', onclick: () => faqFormular(f) },
      el('div', {}, el('b', {}, f.frage), el('small', { class: 'kurz' }, f.antwort))))
      : [leer('Noch keine Fragen', 'Mit dem Plus legst du die erste an.')]
  }
};

let tab = 'termine';
function zeichne() {
  $('#inhalt').replaceChildren(...BEREICHE[tab].inhalt(daten[tab] || []));
}

async function lade() {
  const ziel = tab;
  $('#neu').hidden = !daten[ziel];
  if (daten[ziel]) zeichne();
  else $('#inhalt').replaceChildren(el('p', { class: 'leer' }, 'Wird geladen …'));
  try {
    await aktualisiere(ziel);
    if (tab === ziel) { zeichne(); $('#neu').hidden = false; }
  } catch (e) {
    if (tab !== ziel) return;
    if (daten[ziel]) return melde(e.message);
    $('#inhalt').replaceChildren(el('div', { class: 'leer' },
      el('b', {}, 'Laden fehlgeschlagen'),
      e.message, el('br'),
      el('button', { class: 'knopf', onclick: lade }, 'Nochmal versuchen')));
  }
}

function wechsle(neu) {
  tab = neu;
  $('#titel').textContent = BEREICHE[tab].titel;
  document.querySelectorAll('#tabs button').forEach(b => {
    if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  zeigeBlase();
  scrollTo(0, 0);
  lade();
}

// ---------- Menü, Login, Start ----------
const hat = recht => konto?.rechte.includes(recht);
const ADMIN_SEITEN = [
  ['texte', '../admin-ankuendigungen.html', 'Ankündigungen schreiben'],
  ['texte', '../admin-editor.html', 'Website bearbeiten'],
  ['texte', '../admin-texte.html', 'Texte bearbeiten'],
  ['texte', '../admin-bibelverse.html', 'Bibelverse bearbeiten'],
  ['galerie', '../editor.html', 'Galerie anordnen'],
  ['fotos', '../admin-fotos.html', 'Fotos freigeben'],
  ['umfrage', '../admin-live.html', 'Live-Fragen'],
  ['gebete', '../admin-gebete.html', 'Gebetsanliegen'],
  ['chat', '../admin-chat.html', 'Chat'],
  ['admins', '../admin-konten.html', 'Konten und Rechte']
];

async function abmelden() {
  // "local": nur dieses Gerät, andere bleiben angemeldet
  await sb.auth.signOut({ scope: 'local' }).catch(() => {});
  konto = null;
  for (const k in daten) delete daten[k];
  if (blatt.open) blatt.close();
  zeigeLogin();
}

$('#menue-knopf').onclick = () => {
  oeffneBlatt(
    ADMIN_SEITEN.filter(([recht]) => hat(recht)).map(([, href, text]) => el('a', { class: 'menue', href }, text)),
    el('a', { class: 'menue', href: '../index.html' }, 'Website ansehen'),
    el('button', { class: 'menue', onclick: abmelden }, 'Abmelden', el('small', {}, konto.email)),
    el('button', { class: 'menue', style: 'color:var(--leise)', onclick: () => blatt.close() }, 'Schließen'));
  blatt.classList.add('klein');
  blatt.oncancel = null;
};
blatt.addEventListener('click', e => { if (e.target === blatt && blatt.classList.contains('klein')) blatt.close(); });
const zeigeBlase = glasBlase($('#tabs'), b => { if (b.dataset.tab !== tab) wechsle(b.dataset.tab); });
$('#tabs').onclick = e => { const b = e.target.closest('button'); if (b) wechsle(b.dataset.tab); };
$('#neu').onclick = () => BEREICHE[tab].neu();

function zeigeLogin(hinweis = '') {
  $('#haupt').hidden = true;
  $('#login').hidden = false;
  $('#login .fehler').textContent = hinweis;
}

async function oeffneApp(benutzer) {
  const zeile = await frage(sb.from('admin_rechte').select('rechte').eq('site', SITE).eq('user_id', benutzer.id).maybeSingle());
  konto = { id: benutzer.id, email: benutzer.email, rechte: zeile?.rechte || [] };
  const erlaubt = Object.keys(BEREICHE).filter(b => hat(BEREICHE[b].recht));
  document.querySelectorAll('#tabs button').forEach(b => { b.hidden = !erlaubt.includes(b.dataset.tab); });
  $('#login').hidden = true;
  $('#haupt').hidden = false;
  if (erlaubt.length) return wechsle(erlaubt.includes(tab) ? tab : erlaubt[0]);
  $('#titel').textContent = 'Admin';
  $('#neu').hidden = true;
  $('#inhalt').replaceChildren(leer('Noch keine Rechte', 'Dein Konto darf hier noch nichts bearbeiten. Frag jemanden, der die Konten verwaltet.'));
}

$('#login-form').onsubmit = async e => {
  e.preventDefault();
  const form = e.target;
  const knopf = form.querySelector('button');
  $('#login .fehler').textContent = '';
  knopf.disabled = true;
  try {
    const { data, error } = await sb.auth.signInWithPassword({ email: form.elements.email.value.trim(), password: form.elements.passwort.value });
    if (error) throw /invalid login/i.test(error.message) ? new Error('E-Mail oder Passwort stimmt nicht.') : klartext(error);
    await oeffneApp(data.user);
    form.reset();
  } catch (f) { $('#login .fehler').textContent = f.message; }
  knopf.disabled = false;
};

(async () => {
  if (typeof sb === 'undefined' || !sb) return zeigeLogin('Die App konnte nicht geladen werden. Prüfe dein Internet und öffne sie neu.');
  const { data } = await sb.auth.getSession();
  if (!data.session) return zeigeLogin();
  try {
    // Beim Server nachfragen, ob es das Konto noch gibt
    const { data: d, error } = await sb.auth.getUser();
    if (error && /fetch/i.test(error.message)) throw klartext(error);
    if (error || !d.user) return abmelden();
    await oeffneApp(d.user);
  } catch (e) { zeigeLogin(e.message); }
})();

// Beim Zurückkehren in die App neu laden, falls jemand anderes etwas geändert hat
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && !$('#haupt').hidden && !blatt.open && daten[tab]) lade();
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
