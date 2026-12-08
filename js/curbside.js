/* js/curbside.js — dynamic curbside page */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  /* ---------- 0. LOGIN TAB + SIGNED-IN NAV (matches menu/delivery) ---------- */
  function isSignedIn() {
    if (window.AuthStore && typeof AuthStore.getUser === 'function') return !!AuthStore.getUser();
    if (window.GAAuth && typeof GAAuth.user === 'function') return !!GAAuth.user();
    try {
      return !!(localStorage.getItem('crUser') || sessionStorage.getItem('crUser') ||
                localStorage.getItem('authUser') || sessionStorage.getItem('authUser'));
    } catch (e) { return false; }
  }
  function refreshAccountUI() {
    var signed = isSignedIn();
    var tab = $('loginTab'), label = $('loginLabel');
    if (tab) {
      tab.classList.toggle('signed-in', signed);
      tab.href = signed ? 'account.html' : 'login.html';
      tab.setAttribute('aria-label', signed ? 'Your account' : 'Sign in');
    }
    if (label) label.textContent = signed ? 'Account' : 'Login';
    var navMenu = $('navMenu'), navLoc = $('navLocations');
    if (navMenu) navMenu.classList.toggle('is-hidden', signed);
    if (navLoc)  navLoc.classList.toggle('is-hidden', signed);
  }
  refreshAccountUI();
  addEventListener('storage', function (e) { if (e.key && /user|auth|account|crUser/i.test(e.key)) refreshAccountUI(); });
  ['auth:change', 'auth-change', 'ga:auth'].forEach(function (ev) { addEventListener(ev, refreshAccountUI); });
  if (window.GAAuth && typeof GAAuth.onChange === 'function') GAAuth.onChange(refreshAccountUI);
  if (window.AuthStore && typeof AuthStore.subscribe === 'function') AuthStore.subscribe(refreshAccountUI);

  /* ---------- 1. AIQ init + helpers ---------- */
  var CFG = Object.assign({ base: '/aiq' }, window.AIQ_CONFIG || {});
  if (window.AIQ) AIQ.init({ base: CFG.base, key: CFG.key || '' });

  var KNOWN = {
    'cannabis realm of ny - rockland (rec)':     { key: 'rockland',     img: 'assest/rockland-location.avif', addr: '76 NY-59, Spring Valley · ★ 5.0 · 1,347 Google reviews' },
    'cannabis realm of ny - white plains (rec)': { key: 'white-plains', img: 'assest/white-location.avif',    addr: '475 Central Ave · ★ 5.0 · 4,208 Google reviews' },
    'cannabis realm of ny - queens (rec)':       { key: 'queens',       img: 'assest/queens-location.avif',   addr: '172-02 Hillside Ave · ★ 4.9 · 511 Google reviews' }
  };
  function slugOf(n) { return String(n || '').replace(/^cannabis realm of ny\s*-\s*/i, '').replace(/\(rec\)/ig, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'store'; }
  function cleanName(n) { return String(n || '').replace(/^cannabis realm of ny\s*-\s*/i, '').replace(/\s*\(rec\)\s*/ig, ' ').replace(/\s+/g, ' ').trim() || String(n || ''); }
  function keyFor(v) { var k = String(v && v.name || '').toLowerCase(); return (KNOWN[k] && KNOWN[k].key) || slugOf(v && v.name); }
  function menuHref(v) { return 'menu.html?store=' + encodeURIComponent(keyFor(v)) + '&fulfillment=curbside'; }
  function photoFor(v) { var k = KNOWN[String(v.name).toLowerCase()]; return (k && k.img) || 'assest/rockland-location.avif'; }
  function addrLine(v) { var k = KNOWN[String(v.name).toLowerCase()]; return (k && k.addr) || 'Address unavailable'; }
  function list(r) { var d = r && r.data; return Array.isArray(d) ? d : (d && Array.isArray(d.data) ? d.data : []); }

  /* ---------- 2. State ---------- */
  var VENUES = [];
  var storeKey = '';
  var TOKEN = 0;

  /* ---------- 3. Global UI: marquee, header, drawers, FAQ ---------- */
  var msgs = ['Stay in the Car · We Come to You · 21+', 'Rockland: free delivery over $50 · Westchester & Queens: free over $99', 'Prepaid by bank · ID at the window · 21+'];
  var one = msgs.map(function (t) { return '<span>' + t + '</span>'; }).join('');
  document.querySelectorAll('.track').forEach(function (t) { t.innerHTML = one + one + one + one; });

  var site = $('site');
  if (site) addEventListener('scroll', function () { site.classList.toggle('scrolled', scrollY > 40); }, { passive: true });

  var nav = $('nav'), burger = $('burger');
  if (burger) burger.onclick = function () { burger.setAttribute('aria-expanded', nav.classList.toggle('open')); };
  if (nav) nav.onclick = function (e) { if (e.target.closest('a')) { nav.classList.remove('open'); if (burger) burger.setAttribute('aria-expanded', 'false'); } };

  function openDrawer(w) { document.body.classList.remove('open-cart', 'open-wish'); document.body.classList.add('open-' + w); }
  function closeDrawers() { document.body.classList.remove('open-cart', 'open-wish'); }
  if ($('cartBtn')) $('cartBtn').onclick = function () { openDrawer('cart'); };
  if ($('wishBtn')) $('wishBtn').onclick = function () { openDrawer('wish'); };
  if ($('veil')) $('veil').onclick = closeDrawers;
  document.querySelectorAll('[data-close]').forEach(function (b) { b.onclick = closeDrawers; });
  addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDrawers(); });

  document.querySelectorAll('.faq-q').forEach(function (btn) {
    btn.onclick = function () {
      var item = btn.parentElement, open = item.classList.contains('open');
      document.querySelectorAll('.faq-item').forEach(function (i) { i.classList.remove('open'); var a = i.querySelector('.faq-a'); if (a) a.style.maxHeight = null; });
      if (!open) { item.classList.add('open'); var ans = item.querySelector('.faq-a'); if (ans) ans.style.maxHeight = ans.scrollHeight + 'px'; }
    };
  });

  /* ---------- 4. Location popup ---------- */
  var locBtn = $('locationBtn'), locPop = $('locationDropdown'), locVeil = $('locVeil'), locClose = $('locationClose');
  function openLoc() {
    if (!locPop) return;
    locPop.classList.add('show'); locVeil.classList.add('show');
    if (locBtn) locBtn.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
    setTimeout(function () { if (locClose) locClose.focus(); }, 60);
  }
  function closeLoc() {
    if (!locPop) return;
    locPop.classList.remove('show'); locVeil.classList.remove('show');
    if (locBtn) locBtn.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  }
  if (locBtn) locBtn.addEventListener('click', openLoc);
  if (locClose) locClose.addEventListener('click', closeLoc);
  if (locVeil) locVeil.addEventListener('click', closeLoc);
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && locPop && locPop.classList.contains('show')) closeLoc(); });

  if ($('locationZipForm')) $('locationZipForm').addEventListener('submit', function (e) { e.preventDefault(); handleZip($('locationZip')); });
  if ($('heroZipForm')) $('heroZipForm').addEventListener('submit', function (e) { e.preventDefault(); handleZip($('heroZip')); });

  function handleZip(input) {
    if (!input) return;
    var zip = String(input.value || '').trim(), fb = $('locationFeedback');
    if (!/^\d{5}$/.test(zip)) { if (fb) { fb.style.color = '#d33'; fb.textContent = 'Please enter a valid 5-digit ZIP code.'; } input.focus(); return; }
    var v = suggestStoreForZip(zip);
    if (fb) {
      fb.style.color = v ? '#2d6a3e' : '#d33';
      fb.textContent = v ? 'ZIP ' + zip + ' routes to ' + v.name + '. Opening curbside menu…' : 'ZIP ' + zip + ' is outside our current coverage.';
    }
    if (v) {
      setStore(v.key, { silent: true });
      closeLoc();
      setTimeout(function () { location.href = menuHref(v.raw); }, 500);
    }
  }
  function suggestStoreForZip(zip) {
    var p = parseInt(zip.slice(0, 3), 10);
    if (p >= 108 && p <= 109) return VENUES.find(function (v) { return v.key === 'rockland'; });
    if (p >= 105 && p <= 107) return VENUES.find(function (v) { return v.key === 'white-plains'; });
    if (p >= 110 && p <= 114) return VENUES.find(function (v) { return v.key === 'queens'; });
    return null;
  }

  /* ---------- 5. Store change (single source of truth) ---------- */
  function setStore(key) {
    var v = VENUES.find(function (x) { return x.key === key; }) || VENUES[0];
    if (!v) return;
    storeKey = v.key; TOKEN++;
    try { sessionStorage.setItem('aiqStore', storeKey); } catch (e) {}
    try { var u = new URL(location.href); u.searchParams.set('store', storeKey); history.replaceState(null, '', u); } catch (e) {}
    if ($('locLabel')) $('locLabel').textContent = v.name;
    refreshHeroBox();
    refreshPopupActive();
    refreshStoreCardActive();
  }

  function refreshHeroBox() {
    document.querySelectorAll('.wb-store').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.store === storeKey); });
    var v = VENUES.find(function (x) { return x.key === storeKey; });
    if (!v) return;
    if ($('wbName')) $('wbName').textContent = v.name;
    if ($('wbFee'))  $('wbFee').textContent  = 'Curbside · prepaid by bank';
    if ($('wbGo'))   { $('wbGo').href = menuHref(v.raw); $('wbGo').textContent = 'Order ' + v.name + ' →'; }
    if ($('browseMenuLink')) $('browseMenuLink').href = menuHref(v.raw);
  }
  function refreshPopupActive() { document.querySelectorAll('.location-card').forEach(function (c) { var a = c.querySelector('.store-shop'); c.classList.toggle('active', !!a && a.dataset.store === storeKey); }); }
  function refreshStoreCardActive() { document.querySelectorAll('.curb-store').forEach(function (c) { c.classList.toggle('active', c.dataset.store === storeKey); }); }

  /* ---------- 6. Render: hero store buttons ---------- */
  function renderHeroStores() {
    var host = $('wbStores'); if (!host) return;
    if (!VENUES.length) { host.innerHTML = '<p class="footnote">Loading stores…</p>'; return; }
    host.innerHTML = VENUES.map(function (v) {
      return '<button type="button" class="wb-store" data-store="' + esc(v.key) + '" aria-pressed="false">'
        + '<b>' + esc(v.name) + '</b>'
        + '<small>Prepaid · curbside</small>'
        + '</button>';
    }).join('');
    host.querySelectorAll('.wb-store').forEach(function (b) { b.addEventListener('click', function () { setStore(b.dataset.store); }); });
    refreshHeroBox();
  }

  /* ---------- 7. Render: popup store cards ---------- */
  function renderPopup() {
    var host = $('locCards'); if (!host) return;
    if (!VENUES.length) { host.innerHTML = '<p class="footnote">Loading stores…</p>'; return; }
    host.innerHTML = VENUES.map(function (v) {
      return '<div class="location-card" data-store="' + esc(v.key) + '">'
        + '<h4>' + esc(v.name) + '</h4>'
        + '<p class="store-status">● Order now · curbside from 9am</p>'
        + '<p class="store-rating">' + esc(addrLine(v.raw)) + '</p>'
        + '<a class="store-shop" href="' + esc(menuHref(v.raw)) + '" data-store="' + esc(v.key) + '">ORDER →</a>'
        + '</div>';
    }).join('');
    host.querySelectorAll('.store-shop').forEach(function (a) { a.addEventListener('click', function () { setStore(a.dataset.store); closeLoc(); }); });
    refreshPopupActive();
  }

  /* ---------- 8. Render: main store cards ---------- */
  function renderStoreCards() {
    var host = $('curbStores'); if (!host) return;
    if (!VENUES.length) { host.innerHTML = '<div class="empty" style="grid-column:1/-1"><b>No locations loaded</b><span>Try refreshing.</span></div>'; return; }
    host.innerHTML = VENUES.map(function (v) {
      var raw = v.raw || {};
      var rating = (raw.rating || raw.averageRating || 5).toFixed(1);
      var addr = addrLine(v.raw);
      return '<article class="curb-store" data-store="' + esc(v.key) + '">'
        + '<div class="curb-photo">'
        +   '<img src="' + esc(photoFor(v.raw)) + '" alt="' + esc(v.name) + ' storefront" onerror="this.parentElement.style.background=\'#171b26\'">'
        +   '<span class="tag">Order now · curbside from 9am</span>'
        + '</div>'
        + '<div class="curb-body">'
        +   '<h3>' + esc(v.name) + '</h3>'
        +   '<p class="addr"><b>★ ' + esc(rating) + '</b> · ' + esc(addr) + '</p>'
        +   '<dl>'
        +     '<dt>Curbside hours</dt><dd>Store hours</dd>'
        +     '<dt>Prepay</dt><dd>AeroPay · CanPay</dd>'
        +     '<dt>At the window</dt><dd>ID 21+ · sealed bag</dd>'
        +     '<dt>Stay in your car</dt><dd>Rewards points</dd>'
        +   '</dl>'
        +   '<div class="curb-actions-2">'
        +     '<a class="btn-primary" href="' + esc(menuHref(v.raw)) + '">Order curbside →</a>'
        +     '<a class="btn-secondary" href="' + esc(directionsHref(v.raw, addr)) + '" target="_blank" rel="noopener">Directions</a>'
        +   '</div>'
        + '</div>'
        + '</article>';
    }).join('');
    refreshStoreCardActive();
  }
  function directionsHref(v, addr) {
    var q = encodeURIComponent((v && v.name ? v.name + ' ' : '') + (addr || ''));
    return 'https://maps.google.com/?q=' + q;
  }

  /* ---------- 9. Boot ---------- */
  function boot() {
    if (!window.AIQ) { renderError('AIQ client (aiq-api.js) missing'); return; }
    var qp = new URLSearchParams(location.search);
    var requested = (qp.get('store') || '').toLowerCase();
    var saved = '';
    try { saved = (sessionStorage.getItem('aiqStore') || '').toLowerCase(); } catch (e) {}

    AIQ.venues().then(function (r) {
      var raw = list(r).filter(function (v) { return v && (v.id || v._id) && v.name; });
      if (!raw.length) throw new Error('No venues returned from AIQ.');
      VENUES = raw.map(function (v) {
        return { raw: v, id: String(v.id || v._id), name: cleanName(v.name), key: keyFor(v), open: v.isOpen !== false };
      });
      var priority = { rockland: 0, 'white-plains': 1, queens: 2 };
      VENUES.sort(function (a, b) {
        var pa = priority[a.key] != null ? priority[a.key] : 99;
        var pb = priority[b.key] != null ? priority[b.key] : 99;
        return pa - pb || a.name.localeCompare(b.name);
      });
      renderHeroStores();
      renderPopup();
      renderStoreCards();
      var pick = VENUES.find(function (v) { return v.key === requested; })
              || VENUES.find(function (v) { return v.key === saved; })
              || VENUES[0];
      if (pick) setStore(pick.key);
    }).catch(function (e) {
      console.warn('[curbside] venues:', e);
      renderError(e.message || 'Could not load locations');
    });
  }

  function renderError(msg) {
    if ($('locCards')) $('locCards').innerHTML = '<p class="footnote">Could not load stores: ' + esc(msg) + '</p>';
    if ($('curbStores')) $('curbStores').innerHTML = '<div class="empty" style="grid-column:1/-1"><b>Could not load locations</b><span>' + esc(msg) + '</span></div>';
    if ($('wbStores')) $('wbStores').innerHTML = '<p class="footnote">Could not load stores.</p>';
  }

  boot();
})();