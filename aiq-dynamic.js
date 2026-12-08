/* index.html: the store popup / store list now load that store's AIQ menu IN PLACE (no page change).
   Choose a store -> categories + products load into the existing sections, then the page scrolls to the menu.
   Same venue names + session key as menu.html, so the choice carries over between pages.
   Config (optional, before this script):  window.AIQ_STORES = { queens: { venueId: '...' } }   window.AIQ_CONFIG = { limit: 24 } */
(function () {
  var GA = window.GA;
  if (!GA || !window.AIQ) { console.error('[AIQ] index layer NOT started. Missing: ' + (!GA ? 'window.GA (the one-line hook after the PRODUCTS.forEach(...) line in index.html)' : '') + (!window.AIQ ? ' window.AIQ (aiq-api.js not loaded)' : '') + '. Open the site via http://localhost:8787/ so the server adds them, or run: node build-index.js'); return; }
  console.log('[AIQ] index layer started');
  var CFG = Object.assign({ base: '/aiq', limit: 24 }, window.AIQ_CONFIG || {});
  AIQ.init({ base: CFG.base, key: CFG.key || '' });
  var STORES = {
    'rockland':     { name: 'Rockland',     venueName: 'Cannabis Realm of NY - Rockland (Rec)',     venueId: '' },
    'white-plains': { name: 'White Plains', venueName: 'Cannabis Realm of NY - White Plains (Rec)', venueId: '' },
    'queens':       { name: 'Queens',       venueName: 'Cannabis Realm of NY - Queens (Rec)',       venueId: '' }
  };
  var OV = window.AIQ_STORES || {}; Object.keys(OV).forEach(function (k) { STORES[k] = Object.assign(STORES[k] || {}, OV[k]); });

  var $ = function (i) { return document.getElementById(i); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var COLORS = [['#c6f2a8', '#171b26'], ['#f6e63a', '#171b26'], ['#c9a874', '#171b26'], ['#bfe3f5', '#171b26'], ['#d9d5ca', '#171b26'], ['#171b26', '#c6f2a8']];
  var ARROW = '<svg viewBox="0 0 24 24"><path d="M7 17 17 7M8 7h9v9"/></svg>';
  var storeKey = '', venuesP = null, catId = '', skip = 0, total = 0, token = 0, firstLoad = true;

  function list(r) { var d = r && r.data; return Array.isArray(d) ? d : (d && Array.isArray(d.data) ? d.data : []); }
  function nm(x) { return x && typeof x === 'object' ? (x.name || x.title || '') : (x || ''); }
  function deepImg(o) { var best = ''; (function walk(v, d) { if (best || d > 4 || v == null) return; if (typeof v === 'string') { if (/^https?:\/\/\S+\.(png|jpe?g|webp|avif|gif|svg)(\?\S*)?$/i.test(v) && !/default-/i.test(v)) best = v; return; } if (typeof v === 'object') Object.keys(v).forEach(function (k) { walk(v[k], d + 1); }); })(o, 0); return best; }
  function pImg(p) { var im = p.image || (p.images && p.images[0] && (p.images[0].fileUrl || p.images[0].originalFileUrl)) || ''; return /default-/i.test(im) ? '' : im; }
  function toProduct(p) {
    var name = p.name || p.title || 'Product';
    return { id: p.id, name: name, n: esc(name), l1: esc(nm(p.brand) || p.productCategoryName || ''), l2: esc(p.weightFormatted || ''), price: parseFloat(p.price) || 0,
      src: pImg(p) || GA.canUri('#c6f2a8', '#2f8fc4'), c: ['#c6f2a8', '#2f8fc4'], desc: String(p.description || '') };
  }
  function slug(s) { return String(s || '').toLowerCase().trim().replace(/\s+/g, '-'); }

  /* ---------- products grid (same markup as before, supports Load more) ---------- */
  function moreBtn() {
    var b = $('aiqMore');
    if (!b) { var w = document.createElement('div'); w.style.cssText = 'text-align:center;margin-top:28px'; w.innerHTML = '<button id="aiqMore" class="add" type="button">Load more</button>'; $('grid').parentNode.appendChild(w); b = $('aiqMore'); b.onclick = function () { fetchProducts(true); }; }
    return b;
  }
  function render(items, append) {
    var P = GA.PRODUCTS, g = $('grid');
    if (!append) { P.length = 0; g.innerHTML = ''; }
    items.forEach(function (p) {
      P.push(p); var i = P.length - 1;
      g.insertAdjacentHTML('beforeend', '<article class="product"><button class="heart cardheart" type="button" data-wish="' + esc(p.name) + '" aria-pressed="false" aria-label="Save ' + esc(p.name) + ' to wishlist"><svg viewBox="0 0 24 24"><path d="M12 21s-7-4.6-9.3-9A5.2 5.2 0 0 1 12 6.6 5.2 5.2 0 0 1 21.3 12C19 16.4 12 21 12 21z"/></svg></button>' +
        '<div class="p-img"><img src="' + esc(p.src) + '" alt="' + esc(p.name) + '" loading="lazy" onerror="this.onerror=null;this.src=\'assest/can.png\'"></div><h3>' + p.n + '</h3><p class="spec">' + p.l1 + (p.l2 ? '<br>' + p.l2 : '') + (p.price ? '<br>$' + p.price.toFixed(2) : '') + '</p>' +
        '<button class="add" type="button" data-i="' + i + '">Add to cart <svg width="9" height="9" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 8 8 2M3 2h5v5"/></svg></button></article>');
    });
    if (!P.length) g.innerHTML = '<p style="grid-column:1/-1;text-align:center;padding:40px 0">No products found in this category.</p>';
    moreBtn().parentNode.style.display = skip < total ? '' : 'none';
    GA.renderWish();
  }
  function say(t) { $('grid').innerHTML = '<p style="grid-column:1/-1;text-align:center;padding:40px 0">' + t + '</p>'; if ($('aiqMore')) $('aiqMore').parentNode.style.display = 'none'; }
  function fetchProducts(append) {
    var s = STORES[storeKey], tok = token; if (!s || !s.venueId) return Promise.resolve();
    var q = { venueId: s.venueId, enable: true, sort: 'name', limit: CFG.limit, skip: append ? skip : 0 }; if (catId) q.categoryId = catId;
    $('grid').style.opacity = '.5';
    return AIQ.products(q).then(function (r) {
      if (tok !== token) return;
      var raw = list(r); total = (r.data && r.data.count) || 0; skip = (append ? skip : 0) + raw.length;
      var items = raw.filter(function (p) { return p.enable !== false; }).map(toProduct);
      render(items, append);
      if (!append && !catId) document.dispatchEvent(new CustomEvent('aiq:products', { detail: items }));
    }).catch(function (e) { GA.notify({ kind: 'cart', img: 'assest/logo.avif', title: 'Menu unavailable', msg: esc(e.message) }); })
      .then(function () { $('grid').style.opacity = ''; });
  }

  /* ---------- categories (server-side filter by categoryId) ---------- */
  function loadCategories() {
    var s = STORES[storeKey], tok = token;
    return AIQ.categories({ venueId: s.venueId, limit: 50 }).then(function (r) {
      if (tok !== token) return; var cs = list(r); if (!cs.length) return;
      $('catTrack').innerHTML = cs.map(function (c, i) {
        var col = COLORS[i % COLORS.length], im = deepImg(c), name = nm(c);
        return '<a class="cat-card" href="#shop" data-cat="' + esc(c.id || c._id) + '" style="--bg:' + col[0] + ';--fg:' + col[1] + '">' + (im ? '<img src="' + esc(im) + '" alt="" onerror="this.remove()">' : '') +
          '<div class="cat-txt"><h3>' + esc(name) + '</h3><p>Shop ' + esc(name) + '</p></div><span class="cat-go">' + ARROW + '</span></a>';
      }).join('');
    }).catch(function () {});
  }
  document.addEventListener('click', function (e) {
    var c = e.target.closest('.cat-card[data-cat]'); if (!c) return;
    catId = catId === c.dataset.cat ? '' : c.dataset.cat;
    document.querySelectorAll('.cat-card[data-cat]').forEach(function (x) { x.style.outline = x.dataset.cat === catId ? '3px solid #171b26' : ''; });
    fetchProducts(false);
  });

  /* ---------- stores: popup cards and "Find your store" rows keep their design, open the menu in place ---------- */
  function ensureVenues() {
    venuesP = venuesP || AIQ.venues().then(function (r) {
      var all = list(r); console.table(all.map(function (v) { return { id: v.id, name: v.name }; }));
      Object.keys(STORES).forEach(function (k) {
        var st = STORES[k]; if (st.venueId) return;
        var v = all.filter(function (x) { return x.name === st.venueName; })[0] || all.filter(function (x) { return String(x.name).toLowerCase().indexOf(st.name.toLowerCase()) > -1; })[0];
        if (v) st.venueId = String(v.id);
      });
    });
    return venuesP;
  }
  function mark(key) {
    var nmn = STORES[key].name;
    $('locLabel').textContent = nmn;
    document.querySelectorAll('.store-row').forEach(function (r) { r.classList.toggle('mine', (r.dataset.store || slug(r.dataset.location)) === key); });
    document.querySelectorAll('.location-card').forEach(function (c) { var a = c.querySelector('.store-shop'); c.classList.toggle('active', !!a && (a.dataset.store || slug(a.dataset.location)) === key); });
  }
  function selectStore(key, user) {
    var s = STORES[key]; if (!s) return;
    storeKey = key; token++; catId = ''; skip = 0; total = 0;
    try { sessionStorage.setItem('aiqStore', key); } catch (e) {}
    mark(key); say('Loading ' + esc(s.name) + ' menu…');
    ensureVenues().then(function () {
      if (!s.venueId) { say('Store not found in AIQ (' + esc(s.venueName) + '). Check the venue name in aiq-dynamic.js.'); return; }
      window.AIQ_VENUE = s.venueId;
      return Promise.all([loadCategories(), fetchProducts(false)]);
    }).then(function () {
      if (user) { GA.notify({ kind: 'cart', img: 'assest/logo.avif', title: s.name + ' menu', msg: 'Now showing ' + esc(s.name) + ' products.' }); $('shop').scrollIntoView({ behavior: 'smooth' }); }
    });
  }
  // capture phase: runs before the page's own handlers, so nothing navigates away
  function keyOf(el) {
    if (el.dataset.store) return el.dataset.store.toLowerCase();
    if (el.dataset.location) return slug(el.dataset.location);
    var h = el.getAttribute('href') || '', m = h.match(/store=([a-z0-9-]+)/i) || h.match(/^\.?\/?([a-z0-9-]+)-menu\.html/i);
    return m ? m[1].toLowerCase() : '';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-store],.store-shop,.store-row,a[href*="-menu.html"],a[href*="menu.html?store="]');
    if (b) {
      var key = keyOf(b);
      if (STORES[key]) {
        e.preventDefault(); e.stopImmediatePropagation();
        var cl = $('locationClose'); if (cl) cl.click();
        try {
            sessionStorage.setItem('aiqStore', key);
        } catch (err) {}

        window.location.assign(
            'menu.html?store=' + encodeURIComponent(key)
        );

        return;
      }
    }
    // any other "shop" link that points at the menu: no store yet -> ask for one first
    var l = e.target.closest('a[href="#shop"]');
    if (l && !storeKey) { e.preventDefault(); e.stopImmediatePropagation(); var lb = $('locationBtn'); if (lb) lb.click(); }
  }, true);

  // start: ?store=…  ->  last chosen store  ->  ask (the page's popup opens by itself)
  var qs = new URLSearchParams(location.search).get('store'), saved = ''; try { saved = sessionStorage.getItem('aiqStore') || ''; } catch (e) {}
  var key = STORES[qs] ? qs : (STORES[saved] ? saved : '');
  if (key) selectStore(key, false); else say('Choose your store to see its menu.');
})();
