/* js/menu.js — Menu page logic (moved out of menu.html) */
(function () {
  try { if (sessionStorage.getItem("ageVerified") !== "true") location.replace("age-gate.html"); } catch (e) {}
  var $ = function (id) { return document.getElementById(id); };
  var money = function (n) { return "$" + n.toFixed(2); };
  var TY = { S: "Sativa", I: "Indica", H: "Hybrid" };
  var ICON = {
    heart: '<svg viewBox="0 0 24 24"><path d="M12 21s-7-4.6-9.3-9A5.2 5.2 0 0 1 12 6.6 5.2 5.2 0 0 1 21.3 12C19 16.4 12 21 12 21z"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>'
  };

  var msgs = ['Free Shipping on Orders $75+', 'Better products start in the lab: <a href="#top">every batch tested</a>', 'Order now · ready 9am', 'Adults 21+ only'];
  var one = msgs.map(function (t) { return "<span>" + t + "</span>"; }).join("");
  $("mq").innerHTML = one + one + one + one;

  /* ===================== NEW: LOGIN TAB + SIGNED-IN NAV ===================== */
  // Wire these to whatever auth-store.js exposes. Fallback guesses below.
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

  /* ===================== STORES + AIQ ===================== */
  var CFG = Object.assign({ base: '/aiq', perCat: 12, more: 24, hideOutOfStock: false }, window.AIQ_CONFIG || {});
  var STORES = {
    'rockland':     { name: 'Rockland',     venueName: 'Cannabis Realm of NY - Rockland (Rec)',     venueId: '', banner: 'assest/rockland.avif' },
    'white-plains': { name: 'White Plains', venueName: 'Cannabis Realm of NY - White Plains (Rec)', venueId: '', banner: 'assest/white-plains.avif' },
    'queens':       { name: 'Queens',       venueName: 'Cannabis Realm of NY - Queens (Rec)',       venueId: '', banner: 'assest/queens.avif' }
  };
  var OV = window.AIQ_STORES || {};
  Object.keys(OV).forEach(function (k) { STORES[k] = Object.assign(STORES[k] || {}, OV[k]); });
  var storeKey = '', venuesP = null, P = [], CATS = [], token = 0, io = null, qT = 0, ALLV = [];
  var MENU_KEYS = { 'cannabis realm of ny - rockland (rec)': 'rockland', 'cannabis realm of ny - white plains (rec)': 'white-plains', 'cannabis realm of ny - queens (rec)': 'queens' };
  function slugOf(name) { return String(name).replace(/^cannabis realm of ny\s*-\s*/i, '').replace(/\(rec\)/ig, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'store'; }
  function cleanName(name) { return String(name).replace(/^cannabis realm of ny\s*-\s*/i, '').replace(/\s*\(rec\)\s*/ig, ' ').replace(/\s+/g, ' ').trim() || String(name); }
  function keyFor(v) { return MENU_KEYS[String(v.name).toLowerCase()] || slugOf(v.name); }
  function venueAddr(v) {
    if (typeof v.address === 'string') return v.address;
    var a = v.address || v;
    return [a.street || a.street1 || a.address1, a.city, a.state, a.zip || a.postalCode].filter(Boolean).join(', ') || 'Address unavailable';
  }
  var AR = '<svg viewBox="0 0 24 24">';
  if (window.AIQ) AIQ.init({ base: CFG.base, key: CFG.key || '' });

  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  function list(r) { var d = r && r.data; return Array.isArray(d) ? d : (d && Array.isArray(d.data) ? d.data : []); }
  function plist(r) { var a = list(r); return a.length ? a : deepList(r && r.data); }
  function nm(x) { return x && typeof x === 'object' ? (x.name || x.title || '') : (x || ''); }
  function pImg(p) { var im = p.image || (p.images && p.images[0] && (p.images[0].fileUrl || p.images[0].originalFileUrl)) || ''; return /default-/i.test(im) ? '' : im; }
  function pType(p) { var t = String(p.cannabisType || ''); return /SATIVA/.test(t) ? 'S' : /INDICA/.test(t) ? 'I' : /HYBRID/.test(t) ? 'H' : ''; }
  function toItem(p) {
    return { id: p.id, b: esc(nm(p.brand) || p.productCategoryName || ''), n: esc(p.name || 'Product'), t: pType(p), w: esc(p.weightFormatted || ''),
      p: parseFloat(p.price) || 0, o: 0, name: String(p.name || 'Product'), brand: String(nm(p.brand) || p.productCategoryName || ''), wt: String(p.weightFormatted || ''), img: pImg(p) || 'assest/can.png' };
  }
  function card(u, x) {
    var off = x.o ? Math.round((1 - x.p / x.o) * 100) : 0;
    return '<article class="card" data-k="' + (x.b + ' ' + x.n).toLowerCase() + '"><div class="pimg">' + (off ? '<span class="off">' + off + '% OFF</span>' : '') + (x.t ? '<span class="ty ' + x.t + '">' + TY[x.t] + '</span>' : '') +
      '<img src="' + esc(x.img) + '" alt="' + x.n + '" loading="lazy" onerror="this.onerror=null;this.src=\'assest/can.png\'"><button class="heart cardheart' + (GACart.wishHas(curKey(x)) ? ' on' : '') + '" type="button" data-w="' + u + '" aria-pressed="' + GACart.wishHas(curKey(x)) + '" aria-label="Save ' + x.n + ' to wishlist">' + ICON.heart + '</button></div>' +
      '<small>' + x.b + '</small><h3>' + x.n + '</h3><p class="w">' + x.w + '</p>' +
      '<div class="buy"><div class="pr">' + money(x.p) + (x.o ? '<s>' + money(x.o) + '</s>' : '') + '</div><button class="add" type="button" data-u="' + u + '">Add</button></div></article>';
  }
  function addCards(host, items) {
    var shown = 0;
    items.forEach(function (it) {
      try { var html = card(P.length, it); P.push(it); host.insertAdjacentHTML('beforeend', html); shown++; }
      catch (err) { console.error('[menu] product skipped:', err, it); }
    });
    return shown;
  }
  function msg(t) { $("secs").innerHTML = '<p class="none show">' + t + '</p>'; $("chips").innerHTML = ''; secs = []; }

  /* ===================== NEW: EMPTY STORE STATE ===================== */
  var emptyTimer = null;
  function showStoreEmpty(key, reason) {
    var st = STORES[key] || {};
    var host = $('secs'); if (!host) return;
    host.innerHTML = '';
    var chips = $('chips'); if (chips) chips.innerHTML = '';
    CATS = [];
    $('sres').hidden = true;
    $('none').classList.remove('show');
    var title = reason === 'no-categories'
      ? 'No products at ' + esc(st.name || 'this store') + ' yet'
      : 'No products available at ' + esc(st.name || 'this store');
    host.innerHTML =
      '<div class="store-empty" role="status">' +
        '<div class="se-icon" aria-hidden="true">🌿</div>' +
        '<b>' + title + '</b>' +
        '<p>We\'re restocking this location. Try another store or check back soon — inventory updates through the day.</p>' +
        '<div class="se-actions">' +
          '<button type="button" class="add" id="seSwitch">Choose another store</button>' +
          '<a class="ghost" href="location.html">View all locations</a>' +
        '</div>' +
      '</div>';
    var sw = $('seSwitch');
    if (sw) sw.onclick = function () { if (typeof openLoc === 'function') openLoc(); };
  }
  function maybeShowStoreEmpty() {
    if (!CATS.length) return;
    var all = [].slice.call(document.querySelectorAll('#secs .sec'));
    if (!all.length) return;
    var anyLoading = all.some(function (s) { return !s._loaded; });
    if (anyLoading) return;
    var anyVisible = all.some(function (s) { return !s.hidden; });
    if (anyVisible) return;
    clearTimeout(emptyTimer);
    emptyTimer = setTimeout(function () {
      var stillEmpty = [].slice.call(document.querySelectorAll('#secs .sec')).every(function (s) { return s.hidden; });
      if (stillEmpty && CATS.length) showStoreEmpty(storeKey, 'all-empty');
    }, 250);
  }

  // one category = one request (server-side filters: venueId, categoryId, enable)
  function loadCat(sec, more) {
    var c = sec._c, row = sec.querySelector('.row'), tok = token;
    var q = { venueId: STORES[storeKey].venueId, categoryId: c.id, enable: true, sort: 'name', limit: more ? CFG.more : CFG.perCat, skip: c.skip };
    if (CFG.hideOutOfStock) q.quantityMin = 1;
    return AIQ.products(q).then(function (r) {
      if (tok !== token) return;
      var raw = plist(r), total = (r.data && r.data.count) || 0;
      console.log('[menu] ' + c.name + ': ' + raw.length + ' product(s) returned', raw[0] || '(none)');
      row.querySelectorAll('.skel,.more').forEach(function (n) { n.remove(); });
      c.skip += raw.length; c.n = (c.n || 0) + raw.length;
      var items = []; raw.forEach(function (p) { try { if (p && p.enable !== false) items.push(toItem(p)); } catch (err) { console.error('[menu] bad product record:', err, p); } });
      var shown = addCards(row, items);
      if (raw.length && !shown) row.insertAdjacentHTML('afterbegin', '<p class="skel">Products were returned but could not be displayed – see the browser console.</p>');
      if (!c.n) { sec.hidden = true; var ch = $("chips").querySelector('[data-c="' + c.id + '"]'); if (ch) ch.hidden = true; }
      else if (total && c.skip < total) row.insertAdjacentHTML('beforeend', '<button class="card more" type="button">Load more<small>' + (total - c.skip) + ' left</small></button>');
      maybeShowStoreEmpty();
    }).catch(function (e) { row.innerHTML = '<p class="skel">Could not load products (' + esc(e.message) + ').</p>'; });
  }

  function buildSections() {
    $("secs").innerHTML = CATS.map(function (c, i) {
      c.skip = 0; c.n = 0;
      return '<section class="sec" id="s' + i + '" data-cat="' + esc(c.id) + '"><div class="sh"><div><h2>' + esc(c.name) + '</h2></div><div class="arrows"><button type="button" data-d="-1" aria-label="Previous">' + AR + '<polyline points="15 18 9 12 15 6"/></svg></button><button type="button" data-d="1" aria-label="Next">' + AR + '<polyline points="9 18 15 12 9 6"/></svg></button></div></div><div class="row"><p class="skel">Loading…</p></div></section>';
    }).join('');
    secs = [].slice.call(document.querySelectorAll('#secs .sec'));
    secs.forEach(function (s, i) { s._c = CATS[i]; });
    if (io) io.disconnect();
    io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting && !e.target._loaded) { e.target._loaded = 1; io.unobserve(e.target); loadCat(e.target); } }); }, { rootMargin: '700px 0px' });
    secs.forEach(function (s) { io.observe(s); });
    $("chips").innerHTML = CATS.map(function (c, i) { return '<button class="chip' + (i ? '' : ' on') + '" type="button" data-c="' + esc(c.id) + '">' + esc(c.name) + '</button>'; }).join('');
    var pr = CATS.filter(function (c) { return /pre.?roll/i.test(c.name); })[0];
    $("gcta").href = pr ? '#s' + CATS.indexOf(pr) : '#top';
  }

  function ensureVenue(st) { return st && st.venueId ? Promise.resolve() : loadVenues(); }
  function loadVenues() {
    if (venuesP) return venuesP;
    venuesP = (window.AIQ ? AIQ.venues() : Promise.reject(new Error('AIQ client missing'))).then(function (r) {
      ALLV = list(r).filter(function (v) { return v && (v.id || v._id) && v.name; });
      console.table(ALLV.map(function (v) { return { id: v.id || v._id, name: v.name, key: keyFor(v) }; }));
      ALLV.forEach(function (v) {
        var k = keyFor(v), st = STORES[k] = STORES[k] || { name: cleanName(v.name), venueName: v.name, banner: '' };
        st.venueId = st.venueId || String(v.id || v._id); st.raw = v;
      });
      renderStorePopup();
    }).catch(function (e) { console.warn('[AIQ] venues:', e.message); });
    return venuesP;
  }
  function renderStorePopup() {
    var host = document.querySelector('.location-cards'); if (!host || !ALLV.length) return;
    host.innerHTML = ALLV.map(function (v) {
      var k = keyFor(v);
      return '<div class="location-card' + (k === storeKey ? ' active' : '') + '"><h4>' + esc(v.name) + '</h4><p class="store-status">' + esc(venueAddr(v)) + '</p><p class="store-rating">' + (v.isOpen === true ? 'Open now' : v.isOpen === false ? 'Closed' : 'Hours unavailable') + '</p><a class="store-shop" href="menu.html?store=' + encodeURIComponent(k) + '" data-store="' + esc(k) + '">Shop</a></div>';
    }).join('');
  }
  function loadStoreData(key) {
    var s = STORES[key], tok = token;
    msg('Loading ' + esc(s.name) + ' menu…');
    ensureVenue(s).then(function () {
      if (tok !== token) return;
      if (!s.venueId) { msg('Store not found in AIQ. Check <b>venueName</b> for ' + esc(s.name) + ' (the console lists every venue).'); return; }
      loadBanners(key, tok);
      return AIQ.categories({ venueId: s.venueId, limit: 50 }).then(function (r) {
        if (tok !== token) return;
        CATS = list(r).map(function (c) { return { id: c.id || c._id, name: nm(c) }; }).filter(function (c) { return c.id && c.name; });
        if (!CATS.length) { showStoreEmpty(key, 'no-categories'); return; }
        buildSections();
      });
    }).catch(function (e) { msg('Could not reach the menu (' + esc(e.message) + ').'); });
  }

  /* AIQ > Menu > Banners for this store's venue -> hero carousel */
  function deepList(d, n) { if (Array.isArray(d)) return d; if (!d || typeof d !== 'object' || (n || 0) > 3) return []; var ks = Object.keys(d), i, a; for (i = 0; i < ks.length; i++) if (Array.isArray(d[ks[i]])) return d[ks[i]]; for (i = 0; i < ks.length; i++) { a = deepList(d[ks[i]], (n || 0) + 1); if (a.length) return a; } return []; }
  function deepImg(o) { var best = ''; (function walk(v, d) { if (best || d > 4 || v == null) return; if (typeof v === 'string') { if (/^(https?:)?\/\/\S+\.(png|jpe?g|webp|avif|gif|svg)(\?\S*)?$/i.test(v) || /^https?:\/\/\S*(image|img|photo|cdn|media)\S*$/i.test(v)) best = v; return; } if (typeof v === 'object') Object.keys(v).forEach(function (k) { walk(v[k], d + 1); }); })(o, 0); return best; }
  function bannerOn(x) { var v = x.status != null ? x.status : (x.enabled != null ? x.enabled : (x.active != null ? x.active : (x.isActive != null ? x.isActive : (x.visible != null ? x.visible : true)))); return !(v === false || /^(inactive|disabled|off|hidden|draft)$/i.test(String(v))); }
  function bannerPos(x, i) { var n = parseFloat(x.order != null ? x.order : (x.position != null ? x.position : (x.sortOrder != null ? x.sortOrder : (x.rank != null ? x.rank : x.index)))); return isNaN(n) ? 1e6 + i : n; }
  function bannerImg(x) { var u = x.image || x.imageUrl || x.imageURL || x.fileUrl || x.originalFileUrl || x.url || ''; if (u && typeof u === 'object') u = u.fileUrl || u.originalFileUrl || u.url || ''; return (typeof u === 'string' && u) ? u : deepImg(x); }
  function loadBanners(key, tok) {
    var st = STORES[key]; if (!st || !st.venueId || !window.AIQ || !AIQ.banners) return;
    AIQ.banners({ venueId: st.venueId }).then(function (r) {
      if (tok !== token) return;
      var slides = deepList(r.data).map(function (x, i) { return { x: x, i: i }; }).filter(function (e) { return e.x && bannerOn(e.x); })
        .sort(function (p, q) { return bannerPos(p.x, p.i) - bannerPos(q.x, q.i); })
        .map(function (e) { return { src: bannerImg(e.x), alt: e.x.description || e.x.title || e.x.name || 'Promotion' }; })
        .filter(function (b) { return b.src; });
      if (slides.length) initHero(Object.assign({}, st, { banners: slides }));
    }).catch(function () {});
  }

  var heroIndex = 0, heroTimer = null, heroPaused = matchMedia('(prefers-reduced-motion: reduce)').matches, heroItems = [], heroHover = false, heroFocus = false;
  var hero = $('banner');
  function heroShow(i) {
    if (!heroItems.length) return;
    heroIndex = (i + heroItems.length) % heroItems.length;
    $('heroSlides').querySelectorAll('.hero-slide').forEach(function(el,n){el.classList.toggle('active',n===heroIndex);el.setAttribute('aria-hidden',String(n!==heroIndex));});
    $('heroDots').querySelectorAll('button').forEach(function(el,n){el.setAttribute('aria-current',String(n===heroIndex));});
  }
  function heroSchedule() {
    clearInterval(heroTimer);
    if (!heroPaused && !heroHover && !heroFocus && !document.hidden && heroItems.length>1) heroTimer=setInterval(function(){heroShow(heroIndex+1);},5000);
  }
  function heroPauseLabel(){ $('heroPause').textContent=heroPaused?'▶':'Ⅱ'; $('heroPause').setAttribute('aria-label',heroPaused?'Play slideshow':'Pause slideshow'); }
  function initHero(s) {
    heroItems = Array.isArray(s.banners) && s.banners.length ? s.banners.slice() : [s.banner].concat(Object.keys(STORES).map(function(k){return STORES[k].banner;}).filter(function(b){return b && b!==s.banner;}));
    heroItems=heroItems.filter(Boolean).map(function(b){return typeof b==='string'?{src:b,alt:''}:b;});
    $('heroSlides').replaceChildren(); $('heroDots').replaceChildren();
    heroItems.forEach(function(it,i){
      var src=it.src, slide=document.createElement('div'); slide.className='hero-slide'; slide.style.backgroundImage='url('+JSON.stringify(src)+')'; slide.setAttribute('role','img');
      var match=Object.keys(STORES).find(function(k){return STORES[k].banner===src;}); slide.setAttribute('aria-label',match?STORES[match].name+' banner':(it.alt||'Banner '+(i+1))); $('heroSlides').appendChild(slide);
      var dot=document.createElement('button'); dot.type='button';dot.className='hero-dot';dot.setAttribute('aria-label','Show banner '+(i+1));dot.addEventListener('click',function(){heroShow(i);heroSchedule();});$('heroDots').appendChild(dot);
    });
    ['heroPrev','heroNext','heroControls'].forEach(function(id){$(id).hidden=heroItems.length<2;});
    heroShow(0);heroPauseLabel();heroSchedule();
  }
  $('heroPrev').onclick=function(){heroShow(heroIndex-1);heroSchedule();};
  $('heroNext').onclick=function(){heroShow(heroIndex+1);heroSchedule();};
  $('heroPause').onclick=function(){heroPaused=!heroPaused;heroPauseLabel();heroSchedule();};
  hero.addEventListener('mouseenter',function(){heroHover=true;heroSchedule();});hero.addEventListener('mouseleave',function(){heroHover=false;heroSchedule();});
  hero.addEventListener('focusin',function(){heroFocus=true;heroSchedule();});hero.addEventListener('focusout',function(e){heroFocus=hero.contains(e.relatedTarget);heroSchedule();});
  document.addEventListener('visibilitychange',heroSchedule);
  var heroTouch=null;
  hero.addEventListener('touchstart',function(e){heroTouch={x:e.changedTouches[0].clientX,y:e.changedTouches[0].clientY};},{passive:true});
  hero.addEventListener('touchend',function(e){if(!heroTouch)return;var dx=e.changedTouches[0].clientX-heroTouch.x,dy=e.changedTouches[0].clientY-heroTouch.y;heroTouch=null;if(Math.abs(dx)>45 && Math.abs(dx)>Math.abs(dy)*1.5){heroShow(heroIndex+(dx<0?1:-1));heroSchedule();}},{passive:true});

  function setStore(key) {
    var s = STORES[key]; if (!s) return;
    storeKey = key; token++;
    try { sessionStorage.setItem('aiqStore', key); } catch (e) {}
    try { history.replaceState(null, '', '?store=' + key); } catch (e) {}
    $("locLabel").textContent = s.name; document.title = s.name + ' Menu – General Admission';
    initHero(s);
    document.querySelectorAll('.location-card').forEach(function (c) { var a = c.querySelector('.store-shop'); c.classList.toggle('active', !!a && a.dataset.store === key); });
    var gone = GACart.clearOtherStores(key);
    P.length = 0; renderCart(); renderWish();
    if (gone) notify({ kind: 'cart', img: 'assest/logo.avif', title: 'Store changed', msg: 'Your cart was cleared for ' + esc(s.name) + '.' });
    $("q").value = ''; showSearch(null);
    loadStoreData(key);
  }

  function showSearch(v) {
    var on = v != null, box = $("sres");
    $("secs").style.display = on ? 'none' : ''; $("grenade").style.display = on ? 'none' : ''; box.hidden = !on;
    box.innerHTML = on ? '<section class="sec"><div class="sh"><div><h2>Results for “' + esc(v) + '”</h2></div></div><div class="row" id="sresRow"></div></section>' : '';
    $("none").classList.remove('show');
  }
  function runSearch(v) {
    var s = STORES[storeKey], tok = token; if (!s || !s.venueId) return;
    AIQ.products({ venueId: s.venueId, enable: true, search: v, limit: 40, sort: 'name' }).then(function (r) {
      if (tok !== token || $("q").value.trim() !== v) return;
      showSearch(v);
      var items = []; plist(r).forEach(function (p) { try { if (p && p.enable !== false) items.push(toItem(p)); } catch (err) { console.error('[menu] bad product record:', err, p); } });
      var shown = addCards($("sresRow"), items); $("none").classList.toggle('show', !shown);
    }).catch(function (e) { console.warn('[menu] search failed:', e); });
  }
  $("q").addEventListener('input', function () {
    var v = this.value.trim(); clearTimeout(qT);
    if (v.length < 2) { showSearch(null); return; }
    qT = setTimeout(function () { runSearch(v); }, 350);
  });

  $("chips").onclick = function (e) {
    var b = e.target.closest('.chip'); if (!b) return;
    var t = document.querySelector('#secs .sec[data-cat="' + b.dataset.c + '"]'); if (t) t.scrollIntoView();
  };
  $("secs").addEventListener('click', function (e) {
    var a = e.target.closest('.arrows button'), m = e.target.closest('.more');
    if (a) { var r = a.closest('.sec').querySelector('.row'); r.scrollBy({ left: +a.dataset.d * r.offsetWidth * .8, behavior: 'smooth' }); }
    if (m) { m.disabled = true; loadCat(m.closest('.sec'), true); }
  });

  var secs = [], chips = $("chips"), queued = false;
  function spy() {
    queued = false;
    var cur = CATS[0] ? String(CATS[0].id) : '';
    secs.forEach(function (s) { if (!s.hidden && s.getBoundingClientRect().top <= 220) cur = s.dataset.cat; });
    chips.querySelectorAll('.chip').forEach(function (c) {
      var on = c.dataset.c === cur;
      if (on && !c.classList.contains('on')) chips.scrollTo({ left: c.offsetLeft - 16, behavior: 'smooth' });
      c.classList.toggle('on', on);
    });
  }
  addEventListener('scroll', function () { if (!queued) { queued = true; requestAnimationFrame(spy); } }, { passive: true });

  var nav = $("nav"), burger = $("burger");
  burger.onclick = function () { burger.setAttribute("aria-expanded", nav.classList.toggle("open")); };
  nav.onclick = function (e) { if (e.target.closest("a")) nav.classList.remove("open"); };

  var site = $("site");
  function hs() { site.classList.toggle("scrolled", scrollY > 40); }
  addEventListener("scroll", hs, { passive: true }); hs();
  $("searchBtn").onclick = function () { $("q").scrollIntoView({ block: "center" }); $("q").focus(); };

  /* ===== add to cart + wishlist ===== */
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function bump(el) { el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); }
  function fly(x, y, w, h, src, done) {
    if (reduce) { done(); return; }
    var t = $("cartBtn").getBoundingClientRect(), tx = t.left + t.width / 2, ty = t.top + t.height / 2;
    var d = document.createElement("div"); d.className = "fly";
    d.style.cssText = "left:" + x + "px;top:" + y + "px;width:" + w + "px;height:" + h + "px;margin:" + (-h / 2) + "px 0 0 " + (-w / 2) + "px;background:url(\"" + src + "\") center/contain no-repeat";
    document.body.appendChild(d);
    var dx = tx - x, dy = ty - y;
    d.animate([
      { transform: "translate(0,0) scale(1) rotate(0)", opacity: 1 },
      { transform: "translate(" + dx * .45 + "px," + (dy * .45 - 90) + "px) scale(.75) rotate(140deg)", opacity: 1, offset: .5 },
      { transform: "translate(" + dx + "px," + dy + "px) scale(.12) rotate(300deg)", opacity: .4 }
    ], { duration: 800, easing: "cubic-bezier(.5,0,.3,1)" }).onfinish = function () { d.remove(); done(); };
  }
  function notify(o) {
    var t = document.createElement("div"); t.className = "toast";
    t.innerHTML = '<div class="tt"><img src="' + esc(o.img) + '" alt=""><span class="st' + (o.kind === "wish" ? " h" : "") + '">' + (o.kind === "wish" ? ICON.heart : ICON.check) + '</span></div>' +
      '<div class="tb"><b>' + o.title + '</b><p>' + o.msg + '</p></div>' +
      (o.action ? '<button class="act" type="button">' + o.action + '</button>' : "") +
      '<button class="xb" type="button" aria-label="Dismiss">' + ICON.x + '</button>';
    var box = $("toasts"); box.prepend(t);
    while (box.children.length > 3) box.lastChild.remove();
    var gone = false;
    function close() { if (gone) return; gone = true; t.classList.add("out"); setTimeout(function () { t.remove(); }, 260); }
    t.querySelector(".xb").onclick = close;
    if (o.action) t.querySelector(".act").onclick = function () { close(); o.onAction(); };
    setTimeout(close, 3600);
  }

  function openDrawer(w) { document.body.classList.remove("open-cart", "open-wish"); document.body.classList.add("open-" + w); }
  function closeDrawers() { document.body.classList.remove("open-cart", "open-wish"); }
  $("cartBtn").onclick = function () { openDrawer("cart"); };
  $("wishBtn").onclick = function () { openDrawer("wish"); };
  $("veil").onclick = closeDrawers;
  document.querySelectorAll("[data-close]").forEach(function (b) { b.onclick = closeDrawers; });
  addEventListener("keydown", function (e) { if (e.key === "Escape") closeDrawers(); });

  function curKey(x) { return String(x.id != null ? x.id : x.name); }
  function visibleWish() { return GACart.wishList().filter(function (w) { return !w.store || !storeKey || w.store === storeKey; }); }
  function syncHearts() {
    document.querySelectorAll(".cardheart[data-w]").forEach(function (b) {
      var x = P[b.dataset.w], on = !!x && GACart.wishHas(curKey(x));
      b.classList.toggle("on", on); b.setAttribute("aria-pressed", on);
    });
  }
  function renderCart() {
    var list = GACart.cartList(), q = GACart.cartCount(), h = "";
    list.forEach(function (c) {
      h += '<div class="line"><div class="th"><img src="' + esc(c.src) + '" alt="" onerror="this.onerror=null;this.src=\'assest/can.png\'"></div><div><h4>' + esc(c.name) + '</h4><small>' + esc(c.opt) + '</small><div class="stp"><button type="button" data-m="' + esc(c.key) + '" aria-label="Less of ' + esc(c.name) + '">−</button><span>' + c.qty + '</span><button type="button" data-p="' + esc(c.key) + '" aria-label="More of ' + esc(c.name) + '">+</button></div></div><div class="end"><span>' + money(c.qty * c.price) + '</span><button class="link" type="button" data-rm="' + esc(c.key) + '">Remove</button></div></div>';
    });
    $("count").textContent = q; $("sub").textContent = money(GACart.cartTotal()); $("cartN").textContent = q ? " (" + q + ")" : "";
    $("lines").innerHTML = h || '<div class="empty"><b>Your cart is empty</b><span>Add a product to get started.</span></div>';
  }
  function addItem(u, from) {
    var x = P[u]; if (!x) return;
    var r = GACart.add({ key: curKey(x), name: x.name, opt: x.wt, price: x.p, qty: 1, src: x.img, store: storeKey, productId: x.id });
    function landed() { renderCart(); bump($("count")); bump($("cartBtn")); }
    if (from) fly(from.x, from.y, from.w, from.h, x.img, landed); else landed();
    notify({ kind: "cart", img: x.img, title: "Added to cart", msg: "1 × " + esc(x.name) + (x.wt ? " · " + esc(x.wt) : ""), action: "View cart", onAction: function () { openDrawer("cart"); } });
    if (r.cleared) notify({ kind: "cart", img: x.img, title: "Cart updated", msg: "Items from another store were removed – one order goes to one store." });
  }
  $("lines").onclick = function (e) {
    var m = e.target.closest("[data-m]"), p = e.target.closest("[data-p]"), r = e.target.closest("[data-rm]");
    if (m) GACart.change(m.dataset.m, -1); else if (p) GACart.change(p.dataset.p, 1); else if (r) GACart.remove(r.dataset.rm); else return;
    renderCart();
  };
  function checkoutOverlay(url) {
    var d = document.createElement("div"); d.style.cssText = "position:fixed;inset:0;z-index:1500;background:#fff;display:flex;flex-direction:column";
    d.innerHTML = '<button type="button" aria-label="Close checkout" style="align-self:flex-end;margin:10px;width:44px;height:44px;border:0;border-radius:50%;background:#171b26;color:#c6f2a8;font-size:22px">&times;</button><iframe src="' + esc(url) + '" style="flex:1;width:100%;border:0"></iframe>';
    d.querySelector("button").onclick = function () { d.remove(); }; document.body.appendChild(d);
  }
  function checkoutMsg(title, m) { notify({ kind: "cart", img: "assest/logo.avif", title: title, msg: m }); }
  $("checkout").onclick = function () {
    var btn = this, st = STORES[storeKey];
    if (!st || !st.venueId) { checkoutMsg("Choose your store", "Select a store before checkout."); openLoc(); return; }
    if (GACart.clearOtherStores(storeKey)) { renderCart(); checkoutMsg("Cart updated", "Items from another store were removed."); }
    var items = GACart.cartList().filter(function (c) { return c.productId; })
      .map(function (c) { return { productId: c.productId, quantity: c.qty * (c.units || 1) }; });
    if (!items.length) { checkoutMsg("Cart is empty", "Add something first."); return; }
    var payload = CFG.buildCart ? CFG.buildCart(GACart.cartList(), st.venueId) : { venueId: st.venueId, items: items };
    btn.disabled = true; btn.textContent = "Please wait…";
    function done() { btn.disabled = false; btn.textContent = "Checkout"; }
    AIQ.saveCart(payload).then(function (r) {
      var d = r.data || {}, url = d.checkoutUrl || (d.data && d.data.checkoutUrl);
      if (url) checkoutOverlay(url); else checkoutMsg("Cart saved", "No checkoutUrl in response – see console.");
      console.log("[AIQ] cart response", r); done();
    }).catch(function (e) {
      var res = e.result || {}; console.warn("[AIQ] cart failed", payload, res); done();
      checkoutMsg("Checkout failed (" + (res.status || "network") + ")", esc(JSON.stringify(res.data || e.message).slice(0, 120)));
    });
  };

  function renderWish() {
    var list = visibleWish(), h = "";
    list.forEach(function (w) {
      h += '<div class="line"><div class="th"><img src="' + esc(w.src) + '" alt="" onerror="this.onerror=null;this.src=\'assest/can.png\'"></div><div><h4>' + esc(w.name) + '</h4><small>' + esc(w.sub) + (w.price ? (w.sub ? ' · ' : '') + money(w.price) : '') + '</small></div><div class="end"><button class="pill" type="button" data-move="' + esc(w.key) + '">Add to cart</button><button class="link" type="button" data-unwish="' + esc(w.key) + '">Remove</button></div></div>';
    });
    $("wcount").textContent = list.length; $("wishN").textContent = list.length ? " (" + list.length + ")" : "";
    $("wlines").innerHTML = h || '<div class="empty">' + ICON.heart + '<b>Your wishlist is empty</b><span>Tap the heart on a product to save it here.</span></div>';
    syncHearts();
  }
  function setWish(u, on, btn, quiet) {
    var x = P[u]; if (!x) return;
    if (on) GACart.wishAdd({ key: curKey(x), name: x.name, sub: [x.brand, x.wt].filter(Boolean).join(" · "), price: x.p, src: x.img, store: storeKey, productId: x.id });
    else GACart.wishRemove(curKey(x));
    renderWish(); bump($("wcount"));
    if (btn && on && !reduce) { btn.classList.remove("ping"); void btn.offsetWidth; btn.classList.add("ping"); setTimeout(function () { btn.classList.remove("ping"); }, 650); }
    if (!quiet) notify({ kind: "wish", img: x.img, title: on ? "Saved to wishlist" : "Removed from wishlist", msg: esc(x.name), action: on ? "View wishlist" : "", onAction: function () { openDrawer("wish"); } });
  }
  $("wlines").onclick = function (e) {
    var m = e.target.closest("[data-move]"), u = e.target.closest("[data-unwish]");
    if (u) { GACart.wishRemove(u.dataset.unwish); renderWish(); }
    if (m) {
      var w = GACart.wishList().filter(function (x) { return x.key === m.dataset.move; })[0]; if (!w) return;
      var r = GACart.add({ key: w.productId || w.key, name: w.name, opt: w.sub, price: w.price, qty: 1, src: w.src, store: w.store || storeKey, productId: w.productId });
      renderCart(); bump($("count")); bump($("cartBtn"));
      notify({ kind: "cart", img: w.src, title: "Added to cart", msg: "1 × " + esc(w.name), action: "View cart", onAction: function () { openDrawer("cart"); } });
      if (r.cleared) notify({ kind: "cart", img: w.src, title: "Cart updated", msg: "Items from another store were removed – one order goes to one store." });
    }
  };

  $("top").addEventListener("click", function (e) {
    var h = e.target.closest(".cardheart"), a = e.target.closest(".add");
    if (h) { var hx = P[h.dataset.w]; if (hx) setWish(+h.dataset.w, !GACart.wishHas(curKey(hx)), h); }
    if (a) {
      var u = +a.dataset.u, im = a.closest(".card").querySelector(".pimg img").getBoundingClientRect();
      a.classList.add("ok"); a.textContent = "Added";
      setTimeout(function () { a.classList.remove("ok"); a.textContent = "Add"; }, 1200);
      addItem(u, { x: im.left + im.width / 2, y: im.top + im.height / 2, w: im.width, h: im.height });
    }
  });
  GACart.onRemote(function () { renderCart(); renderWish(); });
  renderCart(); renderWish();

  /* ===== Grape Grenade: section-local 3D scene ===== */
  var sec = $("grenade"), stage = $("gstage"), world = $("world"), flashEl = $("flash");
  var PX = 0, PY = 0, qJ = false;
  function ease(t) { return t * t * (3 - 2 * t); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v) { return Math.min(1, Math.max(0, v)); }
  function measureJ() { tickJ(); }
  function tickJ() {
    qJ = false;
    var vh = innerHeight, sr = sec.getBoundingClientRect();
    var hand = 1;
    var range = sec.offsetHeight - stage.offsetHeight, begin = vh * .6;
    var t = clamp((begin - sr.top) / (begin + range));
    function seg(a, b2) { return clamp((t - a) / (b2 - a)); }
    var spin = ease(seg(.5, 1));
    stage.style.setProperty("--hand", hand);
    stage.style.setProperty("--fx", ease(seg(.2, .34)).toFixed(3));
    stage.style.setProperty("--g", ease(seg(.27, .5)).toFixed(3));
    stage.style.setProperty("--tx1", ease(seg(.24, .38)).toFixed(3));
    stage.style.setProperty("--tx2", ease(seg(.32, .46)).toFixed(3));
    stage.style.setProperty("--tx3", ease(seg(.4, .54)).toFixed(3));
    flashEl.style.opacity = (Math.max(0, 1 - Math.abs(t - .235) / .03) * .85).toFixed(3);
    world.style.setProperty("--ry", (lerp(-14, 16, spin) + PX * 8).toFixed(2) + "deg");
    world.style.setProperty("--rx", (5 * Math.sin(spin * Math.PI) - PY * 6).toFixed(2) + "deg");
    world.style.setProperty("--zm", (1 + .1 * spin).toFixed(3));
  }
  function schedJ() { if (!qJ) { qJ = true; requestAnimationFrame(tickJ); } }
  addEventListener("scroll", schedJ, { passive: true });
  addEventListener("resize", measureJ); addEventListener("load", measureJ);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureJ);
  if (!reduce && matchMedia("(hover:hover) and (pointer:fine)").matches) {
    addEventListener("pointermove", function (e) { PX = e.clientX / innerWidth - .5; PY = e.clientY / innerHeight - .5; schedJ(); }, { passive: true });
  }
  measureJ();

  /* ===== location popup ===== */
  var locBtn = $("locationBtn"), locPop = $("locationDropdown"), locVeil = $("locVeil");
  function openLoc() { locPop.classList.add("show"); locVeil.classList.add("show"); locBtn.setAttribute("aria-expanded", "true"); document.body.style.overflow = "hidden"; setTimeout(function () { $("locationClose").focus(); }, 60); }
  function closeLoc() { locPop.classList.remove("show"); locVeil.classList.remove("show"); locBtn.setAttribute("aria-expanded", "false"); document.body.style.overflow = ""; }
  locBtn.addEventListener("click", openLoc);
  $("locationClose").addEventListener("click", closeLoc);
  locVeil.addEventListener("click", closeLoc);
  addEventListener("keydown", function (e) { if (e.key === "Escape" && locPop.classList.contains("show")) closeLoc(); });
  locPop.addEventListener("click", function (e) {
    var a = e.target.closest('.store-shop[data-store]'); if (!a) return;
    e.preventDefault(); closeLoc(); setStore(a.dataset.store);
  });
  $("locationZipForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var zip = $("locationZip").value.trim(), fb = $("locationFeedback");
    if (!/^\d{5}$/.test(zip)) { fb.style.color = "#d33"; fb.textContent = "Please enter a valid 5-digit ZIP code."; return; }
    fb.style.color = "#2d6a3e"; fb.textContent = "ZIP entered: " + zip + ". Connect your store ZIP lookup to find the matching location.";
  });

  /* ===== start ===== */
  (function () {
    if (!window.AIQ) { msg('AIQ client (aiq-api.js) is missing.'); return; }
    var qp = new URLSearchParams(location.search), qs = (qp.get('store') || '').toLowerCase(), vid = qp.get('venueId') || '', saved = '';
    try { saved = sessionStorage.getItem('aiqStore') || ''; } catch (e) {}
    msg('Loading stores…');
    loadVenues().then(function () {
      if (qs && !STORES[qs] && vid) STORES[qs] = { name: qs.replace(/-/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); }), venueName: '', venueId: vid, banner: '' };
      var key = STORES[qs] ? qs : (STORES[saved] ? saved : '');
      if (key) setStore(key); else { msg('Choose your store to see its menu.'); openLoc(); }
    });
  })();
})();