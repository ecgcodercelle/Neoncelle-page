// =============================================================
// NEON CELLE — Admin-Anmeldung (Login-Maske + Rechte pro Seite)
// Einbinden NACH config.js und header-loader.js:
//   <script src="admin-auth.js" data-recht="events"></script>
// data-recht = welches Recht die Seite braucht (events, team, faq, galerie,
// texte, umfrage, fotos, gebete, chat, admins). Ohne Anmeldung/Recht bleibt eine Maske über der Seite.
//
// WICHTIG: Die Rechte werden von Supabase (Row Level Security) auf dem Server
// erzwungen — diese Maske ist nur Komfort (jede Person sieht nur "ihre" Bereiche).
// =============================================================
(function () {
  var SEITE_RECHT = document.currentScript.getAttribute('data-recht') || '';

  // Menüpunkt -> benötigtes Recht
  var NAV_RECHTE = {
    'admin.html': 'events', 'admin-team.html': 'team', 'admin-faq.html': 'faq',
    'adminumfrag.html': 'umfrage', 'admin-texte.html': 'texte', 'admin-editor.html': 'texte', 'admin-bibelverse.html': 'texte',
    'editor.html': 'galerie', 'admin-konten.html': 'admins', 'admin-fotos.html': 'fotos',
    'admin-live.html': 'umfrage', 'admin-gebete.html': 'gebete', 'admin-ankuendigungen.html': 'texte', 'admin-chat.html': 'chat'
  };

  var info = null; // { benutzer, rechte, id }
  var overlay = null;

  function el(html) { var d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function css() {
    var st = document.createElement('style');
    st.textContent =
      '.auth-overlay{position:fixed;inset:0;z-index:99999;background:#050505;display:flex;align-items:center;justify-content:center;padding:20px;overflow:auto}' +
      '.auth-box{width:100%;max-width:380px;background:#111;border:2px solid var(--accent-neon,#D7EC2D);border-radius:18px;padding:26px;box-sizing:border-box;color:#fff;font-family:inherit}' +
      '.auth-box h2{margin:0 0 6px;color:var(--accent-neon,#D7EC2D)}' +
      '.auth-box p{color:#aaa;font-size:.9rem;margin:0 0 16px}' +
      '.auth-box input{width:100%;box-sizing:border-box;padding:12px;margin-bottom:12px;border-radius:8px;border:1px solid #444;background:#1a1a1a;color:#fff;font-size:1rem}' +
      '.auth-box button,.auth-box a.auth-btn{display:block;width:100%;box-sizing:border-box;text-align:center;padding:12px;border-radius:10px;border:0;background:var(--accent-neon,#D7EC2D);color:#000;font-weight:700;font-size:1rem;cursor:pointer;text-decoration:none;margin-top:8px}' +
      '.auth-fehler{color:#ff0055;font-size:.9rem;min-height:1.2em;margin-bottom:6px}';
    document.head.appendChild(st);
  }

  function zeigeOverlay(inhalt) {
    if (!overlay) { overlay = el('<div class="auth-overlay"></div>'); document.body.appendChild(overlay); }
    overlay.innerHTML = '<div class="auth-box">' + inhalt + '</div>';
    return overlay;
  }
  function entferneOverlay() { if (overlay) { overlay.remove(); overlay = null; } }

  function zeigeLogin(hinweis) {
    var o = zeigeOverlay(
      '<h2>Admin-Login 🔐</h2><p>Melde dich mit deinem Konto an.</p>' +
      '<form id="auth-form"><input id="auth-user" type="email" placeholder="E-Mail" autocomplete="username" required>' +
      '<input id="auth-pw" type="password" placeholder="Passwort" autocomplete="current-password" required>' +
      '<div class="auth-fehler" id="auth-fehler">' + esc(hinweis || '') + '</div>' +
      '<button type="submit">Anmelden</button></form>' +
      '<a class="auth-btn" style="background:#222;color:#fff" href="index.html">← Zur Website</a>');
    o.querySelector('#auth-user').focus();
    o.querySelector('#auth-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var fehler = o.querySelector('#auth-fehler');
      fehler.textContent = 'Prüfe …';
      sb.auth.signInWithPassword({ email: o.querySelector('#auth-user').value.trim(), password: o.querySelector('#auth-pw').value })
        .then(function (r) {
          if (r.error) { fehler.textContent = 'E-Mail oder Passwort falsch.'; return; }
          return rechteLaden(r.data.user).then(angemeldet);
        }).catch(function () { fehler.textContent = 'Keine Verbindung zum Server.'; });
    });
  }

  function rechteLaden(user) {
    return sb.from('admin_rechte').select('rechte').eq('site', SITE).eq('user_id', user.id).maybeSingle()
      .then(function (r) {
        return { id: user.id, benutzer: user.email, rechte: (r.data && r.data.rechte) || [] };
      });
  }

  function hat(recht) { return info && info.rechte.indexOf(recht) >= 0; }

  // Menü: nur erlaubte Punkte zeigen + "Abmelden"
  function menueAnpassen() {
    var header = document.getElementById('site-header');
    if (!info || !header) return;
    var liste = header.querySelector('.navbar-links');
    if (!liste) return;
    liste.querySelectorAll('li:not(.nav-gruppe)').forEach(function (li) {
      var a = li.querySelector('a');
      var ziel = a && a.getAttribute('href');
      if (ziel && NAV_RECHTE[ziel] && !hat(NAV_RECHTE[ziel])) li.style.display = 'none';
    });
    // Gruppen ohne erlaubten Punkt ganz ausblenden
    liste.querySelectorAll('.nav-gruppe').forEach(function (g) {
      var sichtbar = Array.from(g.querySelectorAll('.nav-unter li')).some(function (li) { return li.style.display !== 'none'; });
      g.style.display = sichtbar ? '' : 'none';
    });
    if (!liste.querySelector('.auth-logout')) {
      var li = el('<li class="auth-logout"><a href="#">🚪 Abmelden (' + esc(info.benutzer) + ')</a></li>');
      li.querySelector('a').addEventListener('click', function (e) {
        e.preventDefault();
        sb.auth.signOut().finally(function () { location.reload(); });
      });
      (liste.querySelector('.nav-konto') || liste).appendChild(li);
    }
  }

  function angemeldet(i) {
    info = i;
    window.ADMIN_INFO = i;
    menueAnpassen();
    if (SEITE_RECHT && !hat(SEITE_RECHT)) {
      var links = Object.keys(NAV_RECHTE).filter(function (f) { return hat(NAV_RECHTE[f]); })
        .map(function (f) { return '<a class="auth-btn" style="background:#222;color:#fff" href="' + f + '">' + f + '</a>'; }).join('');
      zeigeOverlay('<h2>Kein Zugriff ⛔</h2><p>Dein Konto (' + esc(i.benutzer) + ') hat für diesen Bereich kein Recht.' +
        (links ? ' Das kannst du öffnen:' : '') + '</p>' + links +
        '<button id="auth-wechsel">Mit anderem Konto anmelden</button>');
      overlay.querySelector('#auth-wechsel').addEventListener('click', function () { sb.auth.signOut().finally(function () { location.reload(); }); });
      return;
    }
    entferneOverlay();
    document.dispatchEvent(new CustomEvent('admin-angemeldet', { detail: i }));
  }

  function start() {
    css();
    zeigeOverlay('<h2>Lade …</h2>');
    if (!sb) {
      zeigeOverlay('<h2>Noch nicht eingerichtet</h2><p>Trage in <code>config.js</code> die Supabase-URL und den anon-Key ein (siehe supabase/ANLEITUNG.md), damit die Anmeldung funktioniert.</p>' +
        '<a class="auth-btn" href="index.html">← Zur Website</a>');
      return;
    }
    var header = document.getElementById('site-header');
    if (header) new MutationObserver(menueAnpassen).observe(header, { childList: true, subtree: true });

    sb.auth.getSession().then(function (r) {
      var sess = r.data && r.data.session;
      if (!sess) { zeigeLogin(); return; }
      // Sitzung beim Server prüfen (Konto evtl. gelöscht?)
      return sb.auth.getUser().then(function (u) {
        if (u.error || !u.data.user) { return sb.auth.signOut().then(function () { zeigeLogin('Bitte neu anmelden.'); }); }
        return rechteLaden(u.data.user).then(angemeldet);
      });
    }).catch(function () { zeigeLogin('Keine Verbindung zum Server.'); });
  }

  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
