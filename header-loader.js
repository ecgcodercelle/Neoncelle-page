/* =============================================
   NEON CELLE — Header Loader
   Lädt header.html (normal) oder header-admin.html (admin)
   in <div id="site-header"></div> und markiert die aktive Seite.
   ============================================= */
(function () {
  var script = document.currentScript;
  var type = script.getAttribute('data-type') || 'public';
  var targetId = script.getAttribute('data-target') || 'site-header';
  var file = type === 'admin' ? 'header-admin.html' : 'header.html';

  fetch(file)
    .then(function (res) { return res.text(); })
    .then(function (html) {
      var el = document.getElementById(targetId);
      if (!el) return;
      el.innerHTML = html;
      setupHeader(el);
    })
    .catch(function (err) {
      console.error('Header konnte nicht geladen werden:', err);
    });

  function setupHeader(el) {
    var path = location.pathname.split('/').pop() || 'index.html';
    var onIndex = path === 'index.html' || path === '';

    // Auf der Startseite reichen reine Anker (#about statt index.html#about)
    el.querySelectorAll('a[href^="index.html#"]').forEach(function (a) {
      if (onIndex) {
        a.setAttribute('href', a.getAttribute('href').replace('index.html', ''));
      }
    });

    // Hamburger-Menü (Handy/Tablet): auf-/zuklappen, schließt bei Link-Klick, Esc oder Klick daneben
    var nav = el.querySelector('.navbar');
    var toggle = el.querySelector('.nav-toggle');
    if (nav && toggle) {
      function setOffen(offen) {
        nav.classList.toggle('nav-open', offen);
        toggle.setAttribute('aria-expanded', offen ? 'true' : 'false');
        toggle.setAttribute('aria-label', offen ? 'Menü schließen' : 'Menü öffnen');
        toggle.textContent = offen ? '✕' : '☰';
      }
      toggle.addEventListener('click', function () { setOffen(!nav.classList.contains('nav-open')); });
      nav.querySelectorAll('.navbar-links a').forEach(function (a) {
        a.addEventListener('click', function () { setOffen(false); });
      });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setOffen(false); });
      document.addEventListener('click', function (e) { if (!nav.contains(e.target)) setOffen(false); });
    }

    // Aktuelle Seite in der Navigation hervorheben
    el.querySelectorAll('a[href]').forEach(function (a) {
      var hrefFile = a.getAttribute('href').split('#')[0];
      if (hrefFile && hrefFile === path) a.classList.add('active');
    });
  }
})();
