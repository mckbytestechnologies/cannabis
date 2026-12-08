/* js/location.js — dynamic Locations page */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  try { $('yr').textContent = new Date().getFullYear(); } catch (e) {}

  /* ---------- 0. LOGIN TAB + SIGNED-IN NAV (matches all other pages) ---------- */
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
    'cannabis realm of ny - rockland (rec)':     { key: 'rockland',     bg: '#c6f2a8', img: 'assest/can.png', region: 'Rockland County' },
    'cannabis realm of ny - white plains (rec)': { key: 'white-plains', bg: '#f6e63a', img: 'assest/can.png', region: 'Westchester County' },
    'cannabis realm of ny - queens (rec)':       { key: 'queens',       bg: '#c9a874', img: 'assest/can.png', region: 'Queens, New York City' }
  };
  var FALLBACK_BG = ['#c6f2a8', '#f6e63a', '#c9a874', '#bfe3f5', '#f4c6d7'];

  function slugOf(n) { return String(n || '').replace(/^cannabis realm of ny\s*-\s*/i, '').replace(/\(rec\)/ig, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'store'; }
  function cleanName(n) { return String(n || '').replace(/^cannabis realm of ny\s*-\s*/i, '').replace(/\s*\(rec\)\s*/ig, ' ').replace(/\s+/g, ' ').trim() || String(n || ''); }
  function keyFor(v) { var k = String(v && v.name || '').toLowerCase(); return (KNOWN[k] && KNOWN[k].key) || slugOf(v && v.name); }
  function metaFor(v) { return KNOWN[String(v && v.name || '').toLowerCase()] || {}; }
  function menuHref(v) { return 'menu.html?store=' + encodeURIComponent(keyFor(v)); }
  function photoFor(v) { return metaFor(v).img || 'assest/can.png'; }
  function tileBg(v, i) { return metaFor(v).bg || FALLBACK_BG[i % FALLBACK_BG.length]; }
  function regionFor(v) { return metaFor(v).region || 'New York'; }
  function addrOf(v) {
    if (typeof v.address === 'string') return v.address;
    var a = (v && v.address) || v || {};
    return [a.street || a.street1 || a.address1, a.city, a.state, a.zip || a.postalCode].filter(Boolean).join(', ') || 'Address unavailable';
  }
  function list(r) { var d = r && r.data; return Array.isArray(d) ? d : (d && Array.isArray(d.data) ? d.data : []); }
  function ratingsFor(v) {
    var raw = v.raw || {};
    var r = raw.rating != null ? Number(raw.rating) : (raw.averageRating != null ? Number(raw.averageRating) : 5);
    var n = raw.reviewCount != null ? raw.reviewCount : (raw.reviewsCount != null ? raw.reviewsCount : null);
    return { rating: r.toFixed(1), reviews: n };
  }
  function servicesFor(v) {
    var raw = v.raw || {};
    var list = raw.services || raw.fulfillment || ['Pickup', 'Delivery', 'Curbside'];
    if (typeof list === 'string') list = list.split(',');
    return list.filter(Boolean).map(function (s) { return String(s).trim(); }).slice(0, 4);
  }

  /* ---------- 2. State ---------- */
  var VENUES = [];
  var storeKey = '';

  /* ---------- 3. Global UI ---------- */
  var msgs = ['3 licensed NY dispensaries', 'Pickup · Curbside · Delivery', 'Prepaid by bank · ID at the door · 21+'];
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

  /* ---------- 4. Location popup ---------- */
  var locBtn = $('locationBtn'), locPop = $('locationDropdown'), locVeil = $('locVeil'), locClose = $('locationClose');
  var locFab = $('locFab');
  function openLoc() {
    if (!locPop) return;
    locPop.classList.add('show'); locVeil.classList.add('show');
    if (locFab) locFab.classList.add('hide');
    if (locBtn) locBtn.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
    setTimeout(function () { if (locClose) locClose.focus(); }, 60);
  }
  function closeLoc() {
    if (!locPop) return;
    locPop.classList.remove('show'); locVeil.classList.remove('show');
    if (locFab) locFab.classList.remove('hide');
    if (locBtn) locBtn.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  }
  if (locBtn) locBtn.addEventListener('click', openLoc);
  if (locFab) locFab.addEventListener('click', openLoc);
  if ($('storesZip')) $('storesZip').addEventListener('click', openLoc);
  if (locClose) locClose.addEventListener('click', closeLoc);
  if (locVeil) locVeil.addEventListener('click', closeLoc);
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && locPop && locPop.classList.contains('show')) closeLoc(); });

  if ($('locationZipForm')) $('locationZipForm').addEventListener('submit', function (e) { e.preventDefault(); handleZip($('locationZip')); });

  function handleZip(input) {
    if (!input) return;
    var zip = String(input.value || '').trim(), fb = $('locationFeedback');
    if (!/^\d{5}$/.test(zip)) { if (fb) { fb.style.color = '#d33'; fb.textContent = 'Please enter a valid 5-digit ZIP code.'; } input.focus(); return; }
    var v = suggestStoreForZip(zip);
    if (fb) {
      fb.style.color = v ? '#2d6a3e' : '#d33';
      fb.textContent = v ? 'ZIP ' + zip + ' routes to ' + v.name + '. Opening its menu…' : 'ZIP ' + zip + ' is outside our current coverage — see the store list below.';
    }
    if (v) { setStore(v.key); setTimeout(function () { location.href = menuHref(v.raw); }, 500); }
  }
  function suggestStoreForZip(zip) {
    var p = parseInt(zip.slice(0, 3), 10);
    if (p >= 108 && p <= 109) return VENUES.find(function (v) { return v.key === 'rockland'; });
    if (p >= 105 && p <= 107) return VENUES.find(function (v) { return v.key === 'white-plains'; });
    if (p >= 110 && p <= 114) return VENUES.find(function (v) { return v.key === 'queens'; });
    return null;
  }

  /* ---------- 5. Store change ---------- */
  function setStore(key) {
    var v = VENUES.find(function (x) { return x.key === key; }) || VENUES[0];
    if (!v) return;
    storeKey = v.key;
    try { sessionStorage.setItem('aiqStore', storeKey); } catch (e) {}
    if ($('locLabel')) $('locLabel').textContent = v.name;
    document.querySelectorAll('.location-card').forEach(function (c) { var a = c.querySelector('.store-shop'); c.classList.toggle('active', !!a && a.dataset.store === storeKey); });
    document.querySelectorAll('.store-row').forEach(function (r) { r.classList.toggle('mine', r.dataset.store === storeKey); });
  }

  /* ---------- 6. Render: store popup ---------- */
  function renderLocCards() {
    var host = $('locCards'); if (!host) return;
    if (!VENUES.length) { host.innerHTML = '<p class="location-note">Loading stores…</p>'; return; }
    host.innerHTML = VENUES.map(function (v) {
      var rt = ratingsFor(v);
      return '<div class="location-card" data-store="' + esc(v.key) + '">'
        + '<h4>' + esc(v.name) + '</h4>'
        + '<p class="store-status">' + (v.open ? '● Order now' : '● Closed') + '</p>'
        + '<p class="store-rating">' + esc(addrOf(v.raw || v)) + ' · ★ ' + esc(rt.rating) + (rt.reviews != null ? ' · ' + esc(rt.reviews) + ' reviews' : '') + '</p>'
        + '<a class="store-shop" href="' + esc(menuHref(v.raw)) + '" data-store="' + esc(v.key) + '" data-location="' + esc(v.name) + '">Shop</a>'
        + '</div>';
    }).join('');
    host.querySelectorAll('.store-shop').forEach(function (a) {
      a.addEventListener('click', function () { setStore(a.dataset.store); closeLoc(); });
    });
  }

  /* ---------- 7. Render: main store list ---------- */
  function renderStoreRows() {
    var host = $('storesList'); if (!host) return;
    if (!VENUES.length) {
      host.innerHTML = '<div class="empty" style="padding:48px 12px;color:#5d6370;text-align:center"><b style="display:block;color:#171b26;margin-bottom:6px">No stores available right now</b><span>Check back shortly, or see our <a href="delivery.html" style="text-decoration:underline">delivery areas</a>.</span></div>';
      return;
    }
    host.innerHTML = VENUES.map(function (v, i) {
      var rt = ratingsFor(v);
      var svc = servicesFor(v);
      return '<a class="store-row" href="' + esc(menuHref(v.raw)) + '" data-store="' + esc(v.key) + '" data-location="' + esc(v.name) + '">'
        + '<span class="st-tile" style="--bg:' + esc(tileBg(v.raw, i)) + '"><img src="' + esc(photoFor(v.raw)) + '" alt="" onerror="this.remove()"></span>'
        + '<div class="st-name"><h3>' + esc(v.name) + '</h3><p>' + esc(regionFor(v.raw)) + '<span class="st-mine">Your store</span></p></div>'
        + '<div class="st-info">'
        +   '<span class="st-live' + (v.open ? '' : ' closed') + '">' + (v.open ? 'Order now' : 'Closed') + ' · ready 9am</span>'
        +   '<span class="st-rate"><b>★ ' + esc(rt.rating) + '</b>' + (rt.reviews != null ? ' · ' + esc(rt.reviews) + ' reviews' : '') + '</span>'
        + '</div>'
        + '<div class="st-svc">' + svc.map(function (s) { return '<span>' + esc(s) + '</span>'; }).join('') + '</div>'
        + '<span class="st-go"><svg viewBox="0 0 24 24"><path d="M7 17 17 7M8 7h9v9"/></svg></span>'
        + '</a>';
    }).join('');
    host.querySelectorAll('.store-row').forEach(function (a) {
      a.addEventListener('click', function () { setStore(a.dataset.store); });
    });
  }

  /* ---------- 8. Boot ---------- */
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
      renderLocCards();
      renderStoreRows();
      var pick = VENUES.find(function (v) { return v.key === requested; })
              || VENUES.find(function (v) { return v.key === saved; });
      if (pick) setStore(pick.key);
      else if ($('locLabel')) $('locLabel').textContent = 'Location';
    }).catch(function (e) {
      console.warn('[location] venues:', e);
      renderError(e.message || 'Could not load locations');
    });
  }

  function renderError(msg) {
    if ($('locCards')) $('locCards').innerHTML = '<p class="location-note">Could not load stores: ' + esc(msg) + '</p>';
    if ($('storesList')) $('storesList').innerHTML = '<div style="padding:48px 12px;color:#5d6370;text-align:center"><b style="display:block;color:#171b26;margin-bottom:6px">Could not load stores</b><span>' + esc(msg) + '</span></div>';
  }

  boot();
})();