/* js/delivery.js — dynamic delivery page for Cannabis Realm of NY */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var money = function (n) { return '$' + (Number(n) || 0).toFixed(2); };
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ============================================================
     0. LOGIN TAB + SIGNED-IN NAV (matches menu.html)
     ============================================================ */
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
  addEventListener('storage', function (e) {
    if (!e.key) return;
    if (/user|auth|account|crUser/i.test(e.key)) refreshAccountUI();
  });
  ['auth:change', 'auth-change', 'ga:auth'].forEach(function (ev) { addEventListener(ev, refreshAccountUI); });
  if (window.GAAuth && typeof GAAuth.onChange === 'function') GAAuth.onChange(refreshAccountUI);
  if (window.AuthStore && typeof AuthStore.subscribe === 'function') AuthStore.subscribe(refreshAccountUI);

  /* ============================================================
     1. AIQ setup + helpers
     ============================================================ */
  var CFG = Object.assign({ base: '/aiq', freshLimit: 8, relatedLimit: 4 }, window.AIQ_CONFIG || {});
  if (window.AIQ) AIQ.init({ base: CFG.base, key: CFG.key || '' });

  var KNOWN = {
    'cannabis realm of ny - rockland (rec)':     { key: 'rockland',     menu: 'menu.html?store=rockland',     img: 'assest/rockland-location.avif' },
    'cannabis realm of ny - white plains (rec)': { key: 'white-plains', menu: 'menu.html?store=white-plains', img: 'assest/white-location.avif' },
    'cannabis realm of ny - queens (rec)':       { key: 'queens',       menu: 'menu.html?store=queens',       img: 'assest/queens-location.avif' }
  };
  function slugOf(name) {
    return String(name || '').replace(/^cannabis realm of ny\s*-\s*/i, '').replace(/\(rec\)/ig, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'store';
  }
  function cleanName(name) {
    return String(name || '').replace(/^cannabis realm of ny\s*-\s*/i, '').replace(/\s*\(rec\)\s*/ig, ' ')
      .replace(/\s+/g, ' ').trim() || String(name || '');
  }
  function keyFor(v) {
    var k = String(v && v.name || '').toLowerCase();
    return (KNOWN[k] && KNOWN[k].key) || slugOf(v && v.name);
  }
  function addrOf(v) {
    if (typeof v.address === 'string') return v.address;
    var a = (v && v.address) || v || {};
    return [a.street || a.street1 || a.address1, a.city, a.state, a.zip || a.postalCode]
      .filter(Boolean).join(', ') || 'Address unavailable';
  }
  function list(r) {
    var d = r && r.data;
    return Array.isArray(d) ? d : (d && Array.isArray(d.data) ? d.data : []);
  }
  function deepList(d, n) {
    if (Array.isArray(d)) return d;
    if (!d || typeof d !== 'object' || (n || 0) > 3) return [];
    var ks = Object.keys(d), i, a;
    for (i = 0; i < ks.length; i++) if (Array.isArray(d[ks[i]])) return d[ks[i]];
    for (i = 0; i < ks.length; i++) { a = deepList(d[ks[i]], (n || 0) + 1); if (a.length) return a; }
    return [];
  }
  function pImg(p) {
    var im = p.image || (p.images && p.images[0] && (p.images[0].fileUrl || p.images[0].originalFileUrl)) || '';
    return /default-/i.test(im) ? '' : im;
  }
  function pType(p) {
    var t = String(p.cannabisType || '');
    return /SATIVA/.test(t) ? 'S' : /INDICA/.test(t) ? 'I' : /HYBRID/.test(t) ? 'H' : '';
  }
  var TY = { S: 'Sativa', I: 'Indica', H: 'Hybrid' };

  /* ============================================================
     2. STATE
     ============================================================ */
  var VENUES = [];             // [{ id, name, key, addr, open, raw }]
  var storeKey = '';           // current store slug
  var TOKEN = 0;               // bumped on every store change to discard stale responses

  /* towns data (kept for the "Find your town" section + areas counts) */
  var TW = [
    ['Rockland', 'menu.html?store=rockland', 'm', 'Airmont,Blauvelt,Chestnut Ridge,Congers,Garnerville,Haverstraw,Hillcrest,Monsey,Montebello,Mount Ivy,Nanuet,New City,New Hempstead,New Square,Nyack,Orangeburg,Palisades,Pearl River,Piermont,Pomona,Sloatsburg,South Nyack,Spring Valley,Stony Point,Suffern,Tappan,Thiells,Upper Nyack,Valley Cottage,Viola,Wesley Hills,West Haverstraw'],
    ['Westchester', 'menu.html?store=white-plains', 'y', 'Ardsley,Bronxville,Dobbs Ferry,Eastchester,Elmsford,Greenburgh,Harrison,Hartsdale,Hastings,Irvington,Larchmont,Mamaroneck,Mount Vernon,New Rochelle,Pelham,Port Chester,Rye,Scarsdale,Tarrytown,Tuckahoe,Valhalla,White Plains,Yonkers'],
    ['Queens', 'menu.html?store=queens', 'k', 'Astoria,Bayside,Corona,Flushing,Forest Hills,Jackson Heights,Jamaica,Long Island City,Ridgewood,Woodside'],
    ['Bronx', 'menu.html?store=white-plains', 'y', 'Riverdale,Fordham,Pelham Bay,Kingsbridge,Morris Park,Throggs Neck'],
    ['Nassau', 'menu.html?store=queens', 'k', 'Floral Park,Franklin Square,Garden City,Hempstead,Mineola,New Hyde Park,Valley Stream'],
    ['Putnam', 'menu.html?store=white-plains', 'y', 'Brewster,Carmel,Mahopac']
  ];
  var TOWN_TOTAL = TW.reduce(function (s, c) { return s + c[3].split(',').length; }, 0);
  var TOWN_BY_STORE = {};
  TW.forEach(function (c) { TOWN_BY_STORE[c[1]] = (TOWN_BY_STORE[c[1]] || 0) + c[3].split(',').length; });

  function areaCountFor(storeMenuHref) {
    return TOWN_BY_STORE[storeMenuHref] || 0;
  }
  function menuHrefFor(v) {
    var known = KNOWN[String(v.name).toLowerCase()];
    return (known && known.menu) || ('menu.html?store=' + encodeURIComponent(keyFor(v)));
  }
  function photoFor(v) {
    var known = KNOWN[String(v.name).toLowerCase()];
    return (known && known.img) || 'assest/rockland-location.avif';
  }

  /* ============================================================
     3. RENDER: header marquee, nav, drawers, FAQ, etc.
     ============================================================ */
  var msgs = ['Free delivery over $99', 'Same-day delivery · Sun–Wed 11–7 · Thu–Sat 11–9', 'Prepaid by bank · ID at the door · 21+'];
  var one = msgs.map(function (t) { return '<span>' + t + '</span>'; }).join('');
  document.querySelectorAll('.track').forEach(function (t) { t.innerHTML = one + one + one + one; });

  var site = $('site');
  if (site) addEventListener('scroll', function () { site.classList.toggle('scrolled', scrollY > 40); }, { passive: true });

  var nav = $('nav'), burger = $('burger');
  if (burger) burger.onclick = function () { burger.setAttribute('aria-expanded', nav.classList.toggle('open')); };
  if (nav) nav.onclick = function (e) {
    if (e.target.closest('a')) { nav.classList.remove('open'); if (burger) burger.setAttribute('aria-expanded', 'false'); }
  };

  /* drawers */
  function openDrawer(w) { document.body.classList.remove('open-cart', 'open-wish'); document.body.classList.add('open-' + w); }
  function closeDrawers() { document.body.classList.remove('open-cart', 'open-wish'); }
  if ($('cartBtn')) $('cartBtn').onclick = function () { openDrawer('cart'); };
  if ($('wishBtn')) $('wishBtn').onclick = function () { openDrawer('wish'); };
  if ($('veil')) $('veil').onclick = closeDrawers;
  document.querySelectorAll('[data-close]').forEach(function (b) { b.onclick = closeDrawers; });
  addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDrawers(); });

  /* FAQ accordion */
  document.querySelectorAll('.faq-q').forEach(function (btn) {
    btn.onclick = function () {
      var item = btn.parentElement, open = item.classList.contains('open');
      document.querySelectorAll('.faq-item').forEach(function (i) {
        i.classList.remove('open');
        var a = i.querySelector('.faq-a'); if (a) a.style.maxHeight = null;
      });
      if (!open) {
        item.classList.add('open');
        var ans = item.querySelector('.faq-a');
        if (ans) ans.style.maxHeight = ans.scrollHeight + 'px';
      }
    };
  });

  /* ============================================================
     4. LOCATION POPUP (opens from header + FAB)
     ============================================================ */
  var locBtn = $('locationBtn'), locPop = $('locationDropdown'), locVeil = $('locVeil');
  var locFab = $('locFab'), locLabel = $('locLabel'), locClose = $('locationClose');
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
  if (locClose) locClose.addEventListener('click', closeLoc);
  if (locVeil) locVeil.addEventListener('click', closeLoc);
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && locPop && locPop.classList.contains('show')) closeLoc(); });

  if ($('locationZipForm')) {
    $('locationZipForm').addEventListener('submit', function (e) {
      e.preventDefault();
      handleZip($('locationZip'));
    });
  }
  if ($('heroZipBtn')) $('heroZipBtn').onclick = function () { handleZip($('heroZip')); };
  if ($('ctaZipBtn'))  $('ctaZipBtn').onclick  = function () { handleZip($('ctaZip'));  };

  function handleZip(input) {
    if (!input) return;
    var zip = String(input.value || '').trim(), fb = $('locationFeedback');
    if (!/^\d{5}$/.test(zip)) {
      if (fb) { fb.style.color = '#d33'; fb.textContent = 'Please enter a valid 5-digit ZIP code.'; }
      input.focus(); return;
    }
    var suggested = suggestStoreForZip(zip);
    if (fb) {
      fb.style.color = '#2d6a3e';
      fb.textContent = suggested
        ? 'ZIP ' + zip + ' routes to ' + suggested.name + '. Opening its menu…'
        : 'ZIP ' + zip + ' is outside our current coverage — see the town list above.';
    }
    if (suggested) {
      setStore(suggested.key, { silent: true });
      closeLoc();
      var href = menuHrefFor({ name: suggested.name });
      setTimeout(function () { location.href = href; }, 500);
    }
  }
  function suggestStoreForZip(zip) {
    /* Simple, editable ZIP prefix routing. Replace with a real lookup when ready. */
    var p = parseInt(zip.slice(0, 3), 10);
    if (p >= 108 && p <= 109) return VENUES.find(function (v) { return v.key === 'rockland'; });
    if (p >= 105 && p <= 107) return VENUES.find(function (v) { return v.key === 'white-plains'; });
    if (p >= 110 && p <= 114) return VENUES.find(function (v) { return v.key === 'queens'; });
    return null;
  }

  /* ============================================================
     5. STORE CHANGE — single source of truth
     ============================================================ */
  function setStore(key, opts) {
    opts = opts || {};
    if (!key) return;
    var v = VENUES.find(function (x) { return x.key === key; }) || VENUES[0];
    if (!v) return;
    storeKey = v.key;
    TOKEN++;
    try { sessionStorage.setItem('aiqStore', storeKey); } catch (e) {}
    try {
      var u = new URL(location.href);
      u.searchParams.set('store', storeKey);
      history.replaceState(null, '', u);
    } catch (e) {}
    if (locLabel) locLabel.textContent = v.name;
    refreshHeroBox();
    refreshLocationPopupActive();
    refreshLocStripActive();
    renderBanners(v);
    renderRelatedProducts(v);
    renderFleetGrid();         /* re-render to highlight active card, but not required */
    renderCompareGrid();
  }

  function refreshHeroBox() {
    document.querySelectorAll('.wb-store').forEach(function (b) {
      b.setAttribute('aria-pressed', b.dataset.store === storeKey);
    });
    var v = VENUES.find(function (x) { return x.key === storeKey; });
    if (!v) return;
    if ($('wbName')) $('wbName').textContent = v.name;
    if ($('wbFee'))  $('wbFee').textContent  = feeLineFor(v);
    if ($('wbGo'))   { $('wbGo').href = menuHrefFor(v); $('wbGo').textContent = 'Shop ' + v.name + ' →'; }
    var rn = $('relatedStoreName'); if (rn) rn.textContent = v.name;
    var ra = $('relatedAllLink');  if (ra) ra.href = menuHrefFor(v);
    var fa = $('freshAllLink');    if (fa) fa.href = menuHrefFor(v);
  }

  function refreshLocationPopupActive() {
    document.querySelectorAll('.location-card').forEach(function (c) {
      var a = c.querySelector('.store-shop');
      c.classList.toggle('active', !!a && a.dataset.store === storeKey);
    });
  }
  function refreshLocStripActive() {
    document.querySelectorAll('.loc-chip').forEach(function (c) {
      c.classList.toggle('active', c.dataset.store === storeKey);
    });
  }

  function feeLineFor(v) {
    var raw = v.raw || {};
    if (raw.deliveryFee != null) return 'Delivery · ' + raw.deliveryFee;
    if (raw.deliveryMinimum != null) return 'Minimum ' + raw.deliveryMinimum;
    if (v.key === 'rockland') return 'Free delivery · $0 minimum';
    return 'Free over $99 · $0 minimum';
  }

  /* ============================================================
     6. HERO STORE PICKER (dynamic)
     ============================================================ */
  function renderHeroStores() {
    var host = $('wbStores'); if (!host) return;
    if (!VENUES.length) {
      host.innerHTML = '<p class="footnote">Loading stores…</p>';
      return;
    }
    host.innerHTML = VENUES.map(function (v) {
      return '<button type="button" class="wb-store" data-store="' + esc(v.key) + '" aria-pressed="false">'
        + '<b>' + esc(v.name) + '</b>'
        + '<small>' + esc(feeLineFor(v)) + '</small>'
        + '</button>';
    }).join('');
    host.querySelectorAll('.wb-store').forEach(function (b) {
      b.addEventListener('click', function () { setStore(b.dataset.store); });
    });
    refreshHeroBox();
  }

  /* ============================================================
     7. LOCATION POPUP CARDS (dynamic)
     ============================================================ */
  function renderLocCards() {
    var host = $('locCards'); if (!host) return;
    if (!VENUES.length) { host.innerHTML = '<p class="footnote">Loading stores…</p>'; return; }
    host.innerHTML = VENUES.map(function (v) {
      return '<div class="location-card" data-store="' + esc(v.key) + '">'
        + '<h4>' + esc(v.name) + '</h4>'
        + '<p class="store-status">' + (v.open ? '● Open now' : '● Closed') + '</p>'
        + '<p class="store-rating">' + esc(addrOf(v.raw || v)) + '</p>'
        + '<a class="store-shop" href="' + esc(menuHrefFor(v)) + '" data-store="' + esc(v.key) + '" data-location="' + esc(v.name) + '">Shop</a>'
        + '</div>';
    }).join('');
    host.querySelectorAll('.store-shop').forEach(function (a) {
      a.addEventListener('click', function (e) {
        /* Keep navigation (so the link still works if JS fails) but also set state */
        setStore(a.dataset.store, { silent: true });
        closeLoc();
      });
    });
    refreshLocationPopupActive();
  }

  /* ============================================================
     8. LOCATION STRIP (all locations)
     ============================================================ */
  function renderLocStrip() {
    var host = $('locStrip'); if (!host) return;
    if (!VENUES.length) {
      host.innerHTML = '<div class="loc-empty"><b>No locations available right now</b><span>Check back shortly, or view the full <a href="location.html" style="text-decoration:underline">locations page</a>.</span></div>';
      return;
    }
    host.innerHTML = VENUES.map(function (v) {
      return '<button type="button" class="loc-chip" role="listitem" data-store="' + esc(v.key) + '" data-open="' + (v.open ? 'true' : 'false') + '">'
        + '<i class="lc-dot" aria-hidden="true"></i>'
        + '<div class="lc-info"><b>' + esc(v.name) + '</b><small>' + esc(addrOf(v.raw || v)) + '</small></div>'
        + '<span class="lc-arrow" aria-hidden="true">→</span>'
        + '</button>';
    }).join('');
    host.querySelectorAll('.loc-chip').forEach(function (b) {
      b.addEventListener('click', function () { setStore(b.dataset.store); });
    });
    refreshLocStripActive();
  }

  /* ============================================================
     9. FLEET GRID (dynamic)
     ============================================================ */
  function renderFleetGrid() {
    var host = $('fleetGrid'); if (!host) return;
    if (!VENUES.length) {
      host.innerHTML = '<div class="loc-empty"><b>No fleets available right now</b><span>Try again in a moment.</span></div>';
      return;
    }
    host.innerHTML = VENUES.map(function (v) {
      var raw = v.raw || {};
      var rating = (raw.rating || raw.averageRating || 5).toFixed(1);
      var reviews = raw.reviewCount != null ? raw.reviewCount : (raw.reviewsCount != null ? raw.reviewsCount : '');
      var windowLine = raw.window || 'Sun–Wed 11–7<br>Thu–Sat 11–9';
      var areas = areaCountFor(menuHrefFor(v)) || raw.coverage || '—';
      var counties = raw.counties || raw.areas || v.name;
      return '<article class="fleet-card">'
        + '<div class="fleet-photo">'
        +   '<img src="' + esc(photoFor(v)) + '" alt="' + esc(v.name) + ' storefront" onerror="this.parentElement.style.background=\'#171b26\'">'
        +   '<span class="tag">' + (v.open ? 'Open now' : 'Closed') + '</span>'
        + '</div>'
        + '<div class="fleet-body">'
        +   '<h3>' + esc(v.name) + '</h3>'
        +   '<div class="rating"><span class="star">★</span><b>' + esc(rating) + '</b>' + (reviews !== '' ? '<span>·</span><span>' + esc(reviews) + ' reviews</span>' : '') + '</div>'
        +   '<dl>'
        +     '<dt>Delivery fee</dt><dd>' + esc(feeLineFor(v)) + '</dd>'
        +     '<dt>Minimum</dt><dd>$0</dd>'
        +     '<dt>Coverage</dt><dd>' + esc(areas) + ' towns</dd>'
        +     '<dt>Window</dt><dd>' + windowLine + '</dd>'
        +     '<dt>Areas</dt><dd>' + esc(counties) + '</dd>'
        +     '<dt>Payment</dt><dd>AeroPay, CanPay</dd>'
        +   '</dl>'
        +   '<div class="fleet-actions">'
        +     '<a href="' + esc(menuHrefFor(v)) + '" class="btn-primary">Shop ' + esc(v.name) + ' →</a>'
        +     '<a href="#towns" class="btn-secondary">' + esc(v.name) + ' towns</a>'
        +   '</div>'
        + '</div>'
        + '</article>';
    }).join('');
  }

  /* ============================================================
     10. STORE-BY-STORE COMPARE CARDS (dynamic)
     ============================================================ */
  function renderCompareGrid() {
    var host = $('cmpGrid'); if (!host) return;
    if (!VENUES.length) {
      host.innerHTML = '<div class="loc-empty"><b>No store data available</b></div>';
      return;
    }
    var colors = ['mint', 'yellow', 'kraft'];
    host.innerHTML = VENUES.map(function (v, i) {
      var raw = v.raw || {};
      var areas = areaCountFor(menuHrefFor(v)) || raw.coverage || '—';
      var counties = raw.counties || raw.areas || v.name;
      var windowLine = raw.window || 'Sun–Wed 11–7<br>Thu–Sat 11–9';
      return '<div class="strike-slot">'
        + '<div class="strike-placeholder" aria-hidden="true"></div>'
        + '<article class="cmp-card ' + colors[i % colors.length] + ' strike-card">'
        +   '<div class="cmp-top"><span>' + esc(v.name) + '</span><b>' + esc(areas) + '</b><small>areas covered</small></div>'
        +   '<ul>'
        +     '<li><span>Delivery fee</span><b>' + esc(feeLineFor(v)) + '</b></li>'
        +     '<li><span>Minimum</span><b>$0</b></li>'
        +     '<li><span>Counties</span><b>' + esc(counties) + '</b></li>'
        +     '<li><span>Window</span><b>' + windowLine + '</b></li>'
        +     '<li><span>Payment</span><b>AeroPay, CanPay</b></li>'
        +   '</ul>'
        + '</article>'
        + '</div>';
    }).join('');
    if (typeof window.__strikeRefresh === 'function') window.__strikeRefresh();
  }

  /* ============================================================
     11. BANNERS (dynamic, falls back to static slides)
     ============================================================ */
  var bn = $('bn'), bnTrack = $('bnTrack'), bnDots = $('bnDots');
  var bnIndex = 0, bnTimer = null, bnSX = null;

  function bannerOn(x) {
    var v = x.status != null ? x.status : (x.enabled != null ? x.enabled : (x.active != null ? x.active : (x.isActive != null ? x.isActive : (x.visible != null ? x.visible : true))));
    return !(v === false || /^(inactive|disabled|off|hidden|draft)$/i.test(String(v)));
  }
  function bannerPos(x, i) {
    var n = parseFloat(x.order != null ? x.order : (x.position != null ? x.position : (x.sortOrder != null ? x.sortOrder : (x.rank != null ? x.rank : x.index))));
    return isNaN(n) ? 1e6 + i : n;
  }
  function bannerImg(x) {
    var u = x.image || x.imageUrl || x.imageURL || x.fileUrl || x.originalFileUrl || x.url || '';
    if (u && typeof u === 'object') u = u.fileUrl || u.originalFileUrl || u.url || '';
    return (typeof u === 'string' && u) ? u : '';
  }

  function renderBanners(v) {
    if (!bn || !bnTrack) return;
    var wantedVenueId = (v && v.id) || '';
    if (!wantedVenueId || !window.AIQ || !AIQ.banners) { initBannerSlider(); return; }
    var tok = TOKEN;
    AIQ.banners({ venueId: wantedVenueId }).then(function (r) {
      if (tok !== TOKEN) return;
      var slides = deepList(r.data)
        .map(function (x, i) { return { x: x, i: i }; })
        .filter(function (e) { return e.x && bannerOn(e.x); })
        .sort(function (p, q) { return bannerPos(p.x, p.i) - bannerPos(q.x, q.i); })
        .map(function (e) {
          return { src: bannerImg(e.x), alt: e.x.description || e.x.title || e.x.name || 'Promotion' };
        })
        .filter(function (b) { return b.src; });
      if (!slides.length) { initBannerSlider(); return; }
      bnTrack.innerHTML = slides.map(function (s) {
        return '<article class="bn-slide">'
          + '<img src="' + esc(s.src) + '" alt="' + esc(s.alt) + '" onerror="this.remove()">'
          + '</article>';
      }).join('');
      initBannerSlider();
    }).catch(function () { initBannerSlider(); });
  }

  function initBannerSlider() {
    if (!bn || !bnTrack) return;
    var slides = [].slice.call(bnTrack.children);
    if (!slides.length) return;
    bnTrack.style.transform = 'translateX(0%)';
    bnIndex = 0;
    if (!bnDots) return;
    bnDots.innerHTML = slides.map(function (_, k) {
      return '<button type="button" aria-label="Go to slide ' + (k + 1) + '"><i></i></button>';
    }).join('');
    var ds = [].slice.call(bnDots.children);
    function go(n) {
      bnIndex = (n + slides.length) % slides.length;
      bnTrack.style.transform = 'translateX(-' + bnIndex * 100 + '%)';
      slides.forEach(function (s, k) { s.classList.toggle('on', k === bnIndex); s.setAttribute('aria-hidden', k !== bnIndex); });
      ds.forEach(function (d) { d.classList.remove('on'); });
      void bnDots.offsetWidth;
      if (ds[bnIndex]) ds[bnIndex].classList.add('on');
    }
    function auto() {
      clearInterval(bnTimer);
      if (!reduce && slides.length > 1) bnTimer = setInterval(function () { go(bnIndex + 1); }, 6000);
    }
    ds.forEach(function (d, k) { d.onclick = function () { go(k); auto(); }; });
    var prev = bn.querySelector('.bn-prev'), next = bn.querySelector('.bn-next');
    if (prev) prev.onclick = function () { go(bnIndex - 1); auto(); };
    if (next) next.onclick = function () { go(bnIndex + 1); auto(); };
    bn.addEventListener('mouseenter', function () { clearInterval(bnTimer); });
    bn.addEventListener('mouseleave', function () { go(bnIndex); auto(); });
    bn.addEventListener('pointerdown', function (e) { bnSX = e.clientX; });
    bn.addEventListener('pointerup', function (e) {
      if (bnSX === null) return;
      var d = e.clientX - bnSX; bnSX = null;
      if (Math.abs(d) > 50) { go(bnIndex + (d < 0 ? 1 : -1)); auto(); }
    });
    bn.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { go(bnIndex - 1); auto(); }
      if (e.key === 'ArrowRight') { go(bnIndex + 1); auto(); }
    });
    go(0); auto();
  }

  /* ============================================================
     12. PRODUCTS (related + fresh in store, dynamic)
     ============================================================ */
  function productCardHTML(p) {
    var img = pImg(p) || 'assest/can.png';
    var name = String(p.name || 'Product');
    var brand = String((p.brand && (p.brand.name || p.brand)) || p.productCategoryName || '');
    var wt = String(p.weightFormatted || '');
    var type = pType(p);
    return '<article class="product" data-pid="' + esc(p.id || '') + '">'
      + '<button class="cardheart" type="button" aria-pressed="false" aria-label="Save ' + esc(name) + '"><svg viewBox="0 0 24 24"><path d="M12 21s-7-4.6-9.3-9A5.2 5.2 0 0 1 12 6.6 5.2 5.2 0 0 1 21.3 12C19 16.4 12 21 12 21z"/></svg></button>'
      + '<div class="p-img"><img src="' + esc(img) + '" alt="' + esc(name) + '" loading="lazy" onerror="this.onerror=null;this.src=\'assest/can.png\'"></div>'
      + '<h3>' + esc(name) + '</h3>'
      + '<p class="spec">' + (type ? esc(TY[type]) + '<br>' : '') + esc(wt || brand || '') + '</p>'
      + '<button class="add" type="button" data-pid="' + esc(p.id || '') + '">Add to cart ↗</button>'
      + '</article>';
  }

  function fetchProducts(venueId, limit) {
    if (!venueId || !window.AIQ) return Promise.resolve([]);
    return AIQ.products({ venueId: venueId, enable: true, sort: 'name', limit: limit })
      .then(function (r) { return list(r).filter(function (p) { return p && p.enable !== false; }); })
      .catch(function () { return []; });
  }

  function renderRelatedProducts(v) {
    var grid = $('relatedGrid'); if (!grid) return;
    grid.innerHTML = '<p class="related-empty">Loading products for ' + esc(v.name) + '…</p>';
    var tok = TOKEN;
    fetchProducts(v.id, CFG.relatedLimit).then(function (items) {
      if (tok !== TOKEN) return;
      if (!items.length) {
        grid.innerHTML = '<div class="related-empty"><b>No products yet at ' + esc(v.name) + '</b><span>Try another store above, or check back soon.</span></div>';
        return;
      }
      grid.innerHTML = items.slice(0, CFG.relatedLimit).map(productCardHTML).join('');
    });
  }

  function renderFreshGrid(v) {
    var grid = $('freshGrid'); if (!grid) return;
    grid.innerHTML = '<p class="related-empty">Loading new drops from ' + esc(v.name) + '…</p>';
    var tok = TOKEN;
    fetchProducts(v.id, CFG.freshLimit).then(function (items) {
      if (tok !== TOKEN) return;
      if (!items.length) {
        grid.innerHTML = '<div class="related-empty"><b>Nothing fresh to show</b><span>We\'re restocking — check the full <a href="' + esc(menuHrefFor(v)) + '" style="text-decoration:underline">' + esc(v.name) + ' menu</a>.</span></div>';
        return;
      }
      grid.innerHTML = items.slice(0, CFG.freshLimit).map(productCardHTML).join('');
    });
  }

  /* add-to-cart + heart (mirrors the home page) */
  document.addEventListener('click', function (e) {
    var h = e.target.closest('#relatedGrid .cardheart, #freshGrid .cardheart');
    var a = e.target.closest('#relatedGrid .add, #freshGrid .add');
    if (h) { h.classList.toggle('on'); h.setAttribute('aria-pressed', h.classList.contains('on')); }
    if (a) {
      var t = a.innerHTML; a.classList.add('ok'); a.textContent = 'Added ✓';
      setTimeout(function () { a.classList.remove('ok'); a.innerHTML = t; }, 1300);
      if (window.GACart && typeof GACart.add === 'function') {
        var card = a.closest('.product');
        var pid = a.dataset.pid;
        var nameEl = card && card.querySelector('h3');
        var priceEl = card && card.querySelector('.spec');
        if (pid && nameEl) {
          GACart.add({
            key: pid, productId: pid,
            name: nameEl.textContent.trim(),
            opt: priceEl ? priceEl.textContent.replace(/\s+/g, ' ').trim() : '',
            price: 0, qty: 1,
            src: (card.querySelector('.p-img img') || {}).src || 'assest/can.png',
            store: storeKey
          });
          if (window.__renderCartBadges) window.__renderCartBadges();
        }
      }
    }
  });

  /* ============================================================
     13. TOWNS (unchanged static data, drives the tw-section)
     ============================================================ */
  var chipsEl = $('twChips');
  if (chipsEl) {
    var cur = 'All', q = '', fEl = $('twFilters');
    var total = TOWN_TOTAL;
    fEl.innerHTML = [['All', total]].concat(TW.map(function (c) { return [c[0], c[3].split(',').length]; })).map(function (f) {
      return '<button type="button" class="tw-f' + (f[0] === 'All' ? ' active' : '') + '" data-c="' + f[0] + '">' + f[0] + '<small>' + f[1] + '</small></button>';
    }).join('');
    var hl = function (n) {
      var i = q ? n.toLowerCase().indexOf(q) : -1;
      return i < 0 ? n : n.slice(0, i) + '<mark>' + n.slice(i, i + q.length) + '</mark>' + n.slice(i + q.length);
    };
    var renderTowns = function () {
      var shown = 0;
      chipsEl.innerHTML = TW.filter(function (c) { return cur === 'All' || c[0] === cur; }).map(function (c) {
        var names = c[3].split(',').filter(function (n) { return n.toLowerCase().indexOf(q) > -1; });
        if (!names.length) return '';
        shown += names.length;
        return '<div class="tw-grp"><h4><i class="dot-' + c[2] + '"></i>' + c[0] + '<small>' + names.length + ' areas</small></h4><div class="tw-chips">'
          + names.map(function (n) { return '<a class="tw-chip" href="' + c[1] + '"><i class="dot-' + c[2] + '"></i>' + hl(n) + '</a>'; }).join('')
          + '</div></div>';
      }).join('');
      if ($('twCount')) $('twCount').textContent = 'Showing ' + shown + ' area' + (shown === 1 ? '' : 's') + (cur === 'All' ? '' : ' in ' + cur);
      if ($('twEmpty')) $('twEmpty').hidden = shown > 0;
    };
    fEl.addEventListener('click', function (e) {
      var b = e.target.closest('.tw-f'); if (!b) return;
      cur = b.dataset.c;
      fEl.querySelectorAll('.tw-f').forEach(function (x) { x.classList.toggle('active', x === b); });
      renderTowns();
    });
    if ($('twSearch')) $('twSearch').addEventListener('input', function () { q = this.value.trim().toLowerCase(); renderTowns(); });
    renderTowns();
  }

  /* ============================================================
     14. STEPS + floating leaves + strike reveal (kept from original)
     ============================================================ */
  var sg = $('stepsGrid');
  if (sg) {
    var cs = sg.children;
    var stepsUpdate = function () {
      var r = sg.getBoundingClientRect(), vh = innerHeight;
      var p = reduce ? 1 : Math.min(1, Math.max(0, (vh * .92 - r.top) / (vh * .5)));
      var e2 = p * p * (3 - 2 * p), m = cs[1], stacked = innerWidth <= 960;
      [0, 2].forEach(function (i) {
        var c = cs[i], k = i ? 1 : -1;
        var dx = stacked ? 0 : m.offsetLeft - c.offsetLeft, dy = stacked ? m.offsetTop - c.offsetTop : 0;
        c.style.transform = 'translate(' + (dx * (1 - e2)).toFixed(1) + 'px,' + (dy * (1 - e2)).toFixed(1) + 'px) scale(' + (.9 + .1 * e2).toFixed(3) + ') rotate(' + (stacked ? 0 : k * (1 - e2) * 4).toFixed(2) + 'deg)';
      });
    };
    addEventListener('scroll', stepsUpdate, { passive: true });
    addEventListener('resize', stepsUpdate); addEventListener('load', stepsUpdate);
    stepsUpdate();
  }

/* ============================================================
   14b. STRIKE REVEAL — re-queries slots on every update,
        so it works even when #cmpGrid is populated later.
   ============================================================ */
(function () {
  var runway = document.getElementById('storeStrikeRunway');
  if (!runway) return;
  var motion = matchMedia('(prefers-reduced-motion: reduce)');
  var ticking = false;
  var clamp = function (n) { return Math.max(0, Math.min(1, n)); };

  function update() {
    ticking = false;
    var stage = runway.querySelector('.strike-stage');
    if (!stage) return;
    var slots = [].slice.call(runway.querySelectorAll('.strike-slot'));

    /* If there are no slots yet, nothing to do — but don't force-hide the section. */
    var enabled = !motion.matches && CSS.supports('overflow-x', 'clip') && slots.length > 0;
    runway.classList.toggle('strike-enabled', enabled);

    var head = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--head')) || 76) + 16;
    var vh = window.innerHeight;
    var fits = innerWidth > 960 && stage.scrollHeight <= vh - head - 16;
    var pinned = enabled && fits;
    runway.classList.toggle('strike-pinned', pinned);
    runway.style.setProperty('--strike-stage-height', stage.offsetHeight + 'px');

    var padTop = parseFloat(getComputedStyle(runway).paddingTop) || 0;
    var distance = Math.max(1, runway.offsetHeight - stage.offsetHeight - padTop);
    var progress = pinned
      ? clamp((head - runway.getBoundingClientRect().top - padTop) / distance)
      : 0;

    slots.forEach(function (slot, i) {
      var shown = !enabled || (pinned
        ? progress >= [.12, .48, .84][i]
        : slot.getBoundingClientRect().top < vh * .88);
      slot.classList.toggle('is-revealed', shown);
    });
  }

  function schedule() {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }

  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule, { passive: true });
  addEventListener('load', schedule);
  if (motion.addEventListener) motion.addEventListener('change', schedule);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);

  /* Expose so renderCompareGrid() can ask for a re-check after it injects cards */
  window.__strikeRefresh = schedule;

  /* Initial pass (in case the cards already exist — e.g. hard-coded fallback) */
  update();
})();

  /* ============================================================
     15. BOOT: load venues → wire everything
     ============================================================ */
  function boot() {
    if (!window.AIQ) {
      renderLocCardsError('AIQ client (aiq-api.js) missing');
      return;
    }
    var qp = new URLSearchParams(location.search);
    var requested = (qp.get('store') || '').toLowerCase();
    var saved = '';
    try { saved = (sessionStorage.getItem('aiqStore') || '').toLowerCase(); } catch (e) {}

    AIQ.venues().then(function (r) {
      var raw = list(r).filter(function (v) { return v && (v.id || v._id) && v.name; });
      if (!raw.length) throw new Error('No venues returned from AIQ.');
      VENUES = raw.map(function (v) {
        return {
          raw: v,
          id: String(v.id || v._id),
          name: cleanName(v.name),
          key: keyFor(v),
          open: v.isOpen !== false,
        };
      });
      /* Order by the known keys first so Rockland/White Plains/Queens lead */
      var priority = { rockland: 0, 'white-plains': 1, queens: 2 };
      VENUES.sort(function (a, b) {
        var pa = priority[a.key] != null ? priority[a.key] : 99;
        var pb = priority[b.key] != null ? priority[b.key] : 99;
        return pa - pb || a.name.localeCompare(b.name);
      });

      renderHeroStores();
      renderLocCards();
      renderLocStrip();
      renderFleetGrid();
      renderCompareGrid();

      if ($('storesCount')) $('storesCount').textContent = VENUES.length;
      if ($('townsCount')) $('townsCount').textContent = TOWN_TOTAL;
      if ($('townsCountTitle')) $('townsCountTitle').textContent = TOWN_TOTAL + ' delivery areas';
      if ($('countiesCount')) $('countiesCount').textContent = TW.length;

      var pick = VENUES.find(function (v) { return v.key === requested; })
              || VENUES.find(function (v) { return v.key === saved; })
              || VENUES[0];
      if (pick) {
        setStore(pick.key, { silent: true });
        renderFreshGrid(pick);
      }
      /* Re-render fresh grid on store change (lightweight, don't re-fetch banners unnecessarily) */
      var _origSetStore = setStore;
      setStore = function (key, opts) {
        _origSetStore(key, opts);
        var v = VENUES.find(function (x) { return x.key === key; });
        if (v) renderFreshGrid(v);
      };
    }).catch(function (e) {
      console.warn('[delivery] venues:', e);
      renderLocCardsError(e.message || 'Could not load locations');
    });
  }

  function renderLocCardsError(msg) {
    if ($('locCards')) $('locCards').innerHTML = '<div class="loc-empty"><b>Could not load locations</b><span>' + esc(msg) + '</span></div>';
    if ($('locStrip')) $('locStrip').innerHTML = '<div class="loc-empty"><b>Could not load locations</b><span>' + esc(msg) + '</span></div>';
    if ($('fleetGrid')) $('fleetGrid').innerHTML = '<div class="loc-empty"><b>Could not load fleets</b><span>' + esc(msg) + '</span></div>';
    if ($('cmpGrid')) $('cmpGrid').innerHTML = '<div class="loc-empty"><b>Could not load comparison</b></div>';
    if ($('wbStores')) $('wbStores').innerHTML = '<p class="footnote">Could not load stores. Try refreshing.</p>';
  }

  boot();
})();