/* Makes the rest of the page dynamic: featured product (PDP), packs, reviews, banners/offers marquee, hero image, and real checkout. */
(function () {
  var GA = window.GA; if (!GA || !window.AIQ) return;
  var CFG = Object.assign({ venueParam: 'venueId', reviewsParam: 'productId', pack4: .93, pack12: .857 }, window.AIQ_CONFIG || {});
  var $ = function (i) { return document.getElementById(i); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var st = document.createElement('style'); st.textContent = '.can-stage img,.can-x{object-fit:contain}'; document.head.appendChild(st);
  function findArr(d, depth) { if (Array.isArray(d)) return d; if (!d || typeof d !== 'object' || depth > 3) return null; var ks = Object.keys(d), i, a; for (i = 0; i < ks.length; i++) if (Array.isArray(d[ks[i]])) return d[ks[i]]; for (i = 0; i < ks.length; i++) { a = findArr(d[ks[i]], depth + 1); if (a) return a; } return null; }
  function list(r) { return findArr(r.data, 0) || []; }
  function imgOf(o) { var best = ''; (function walk(v, d) { if (best || d > 4 || v == null) return; if (typeof v === 'string') { if (/^(https?:)?\/\/\S+\.(png|jpe?g|webp|avif|gif|svg)(\?\S*)?$/i.test(v) || /^https?:\/\/\S*(image|img|photo|cdn|media)\S*$/i.test(v)) best = v; return; } if (typeof v === 'object') Object.keys(v).forEach(function (k) { walk(v[k], d + 1); }); })(o, 0); return best; }
  function plain(h) { var d = document.createElement('div'); d.innerHTML = h; return (d.textContent || '').trim(); }
  function venue() { try { return window.AIQ_VENUE || sessionStorage.getItem('aiqVenue') || ''; } catch (e) { return ''; } }
  function bq() { var q = {}; q[CFG.venueParam] = venue(); return q; }
  var money2 = function (n) { return Math.round(n * 100) / 100; };

  /* ---- featured product + packs + reviews ---- */
  var cur = null;
  function applyFeatured(items) {
    var f = items && items[0]; if (!f) return; cur = f;
    document.querySelector('.info h2').textContent = f.name;
    var t = plain(f.desc); if (t) document.querySelector('.info .tagline').textContent = t.length > 190 ? t.slice(0, 187) + '…' : t;
    $('can').src = f.src; $('can').alt = f.name; document.querySelectorAll('.can-x').forEach(function (i) { i.src = f.src; });
    var P = GA.PACKS, u = f.price || 0;
    P[0].price = u; P[0].sub = '1 unit'; P[1].price = money2(u * 4 * CFG.pack4); P[1].sub = '4 units'; P[2].price = money2(u * 12 * CFG.pack12); P[2].sub = '12 units';
    $('packs').innerHTML = P.map(function (p, i) { return '<button type="button" class="pack" data-i="' + i + '" aria-pressed="false">' + (p.tag ? '<i>' + p.tag + '</i>' : '') + '<b>' + p.label + '</b><small>' + p.sub + '</small><em>' + GA.money(p.price) + '</em></button>'; }).join('');
    GA.refresh();
    var wm = $('wishMain'); wm.dataset.wish = f.name; wm.onclick = function () { GA.setWish(f.name, !GA.wish[f.name], this); };
    $('addMain').onclick = function () {
      var btn = this, r = $('can').getBoundingClientRect(), s = GA.sel, sub = GA.subscribe, unit = s.price * (sub ? .85 : 1), w = Math.min(r.width, 70);
      btn.classList.add('done'); setTimeout(function () { btn.classList.remove('done'); }, 1600);
      GA.addItem({ key: f.id + '-' + s.id + sub, name: f.name + ' – ' + s.sub, opt: sub ? 'Subscribe & save' : 'One-time', price: unit, qty: GA.qty, src: f.src, productId: f.id, units: +s.id },
        { x: r.left + r.width / 2, y: r.top + r.height / 2, w: w, h: w / (578 / 1545) });
    };
    var q = bq(); q[CFG.reviewsParam] = f.id;
    AIQ.request('GET', '/reviews', q).then(function (r) {
      var rs = list(r).map(function (x) { return parseFloat(x.rating != null ? x.rating : (x.stars != null ? x.stars : x.score)); }).filter(function (n) { return !isNaN(n); });
      if (!rs.length) return; var avg = rs.reduce(function (a, b) { return a + b; }, 0) / rs.length, k = Math.max(0, Math.min(5, Math.round(avg)));
      document.querySelector('.rating').innerHTML = '<span class="stars">' + '★'.repeat(k) + '☆'.repeat(5 - k) + '</span> ' + avg.toFixed(1) + ' · ' + rs.length + ' review' + (rs.length > 1 ? 's' : '');
    }).catch(function () {});
  }
  var lastV = null;
  document.addEventListener('aiq:products', function (e) { applyFeatured(e.detail); runBanners(); });

  /* ---- banners + offers: hero image and announcement bar ---- */
  function msgs(arr) { return arr.map(function (o) { return o.title || o.name || o.text || o.message || ''; }).filter(Boolean); }
  /* AIQ > Menu > Banners -> homepage carousel. Order, Status and Locations are managed in AIQ. */
  function bannerOn(x) { var v = x.status != null ? x.status : (x.enabled != null ? x.enabled : (x.active != null ? x.active : (x.isActive != null ? x.isActive : (x.visible != null ? x.visible : true)))); return !(v === false || /^(inactive|disabled|off|hidden|draft)$/i.test(String(v))); }
  function bannerPos(x, i) { var n = parseFloat(x.order != null ? x.order : (x.position != null ? x.position : (x.sortOrder != null ? x.sortOrder : (x.rank != null ? x.rank : x.index)))); return isNaN(n) ? 1e6 + i : n; }
  function bannerImg(x) { var u = x.image || x.imageUrl || x.imageURL || x.fileUrl || x.originalFileUrl || x.url || ''; if (u && typeof u === 'object') u = u.fileUrl || u.originalFileUrl || u.url || ''; return (typeof u === 'string' && u) ? u : imgOf(x); }
  function msgs(arr) { return arr.map(function (o) { return o.title || o.name || o.text || o.message || ''; }).filter(Boolean); }
  var bannerKey = null;
  function runBanners() {
    var key = venue(); if (bannerKey === key) return; bannerKey = key;
    Promise.all([AIQ.banners(bq()).catch(function () { return { data: [] }; }), AIQ.offers(bq()).catch(function () { return { data: [] }; })]).then(function (rr) {
      var b = list(rr[0]), o = list(rr[1]);
      var slides = b.map(function (x, i) { return { x: x, i: i }; }).filter(function (e) { return bannerOn(e.x); })
        .sort(function (p, q) { return bannerPos(p.x, p.i) - bannerPos(q.x, q.i); })
        .map(function (e) { return { src: bannerImg(e.x), alt: e.x.description || e.x.title || e.x.name || 'Promotion' }; })
        .filter(function (s) { return s.src; });
      if (slides.length && window.HeroSlider) window.HeroSlider.set(slides);   /* none returned -> static fallback banners stay */
      var m = msgs(o); if (!m.length) return;   /* announcement bar: offers only (banner descriptions now live in the carousel alt text) */
      var one = m.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('');
      document.querySelectorAll('.track').forEach(function (t) { t.innerHTML = one + one + one + one; });
    });
  }
  runBanners();   /* load on page open (all-location banners), reload when a store is chosen */

  /* ---- checkout: create cart in AIQ, show AIQ's hosted checkout ---- */
  function lines() {
    return GA.cart.map(function (it) { var p = it.productId ? { id: it.productId } : (GA.byName(it.key) || {}); return { productId: p.id, quantity: it.qty * (it.units || 1) }; });
  }
  function overlay(url) {
    var d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;z-index:1500;background:#fff;display:flex;flex-direction:column';
    d.innerHTML = '<button type="button" aria-label="Close checkout" style="align-self:flex-end;margin:10px;width:44px;height:44px;border:0;border-radius:50%;background:#171b26;color:#c6f2a8;font-size:22px">&times;</button><iframe src="' + esc(url) + '" style="flex:1;width:100%;border:0"></iframe>';
    d.querySelector('button').onclick = function () { d.remove(); }; document.body.appendChild(d);
  }
  $('checkout').onclick = function () {
    if (!GA.cart.length) { GA.notify({ kind: 'cart', img: 'assest/logo.avif', title: 'Cart is empty', msg: 'Add something first.' }); return; }
    if (!venue()) { GA.notify({ kind: 'cart', img: 'assest/logo.avif', title: 'Choose your store', msg: 'Select a store before checkout.' }); $('locationBtn').click(); return; }
    var payload = CFG.buildCart ? CFG.buildCart(GA.cart, venue()) : { venueId: venue(), items: lines() };
    AIQ.saveCart(payload).then(function (r) {
      var d = r.data || {}, url = d.checkoutUrl || (d.data && d.data.checkoutUrl);
      if (url) overlay(url); else GA.notify({ kind: 'cart', img: 'assest/logo.avif', title: 'Cart saved', msg: 'No checkoutUrl in response — see console.' });
      console.log('[AIQ] cart response', r);
    }).catch(function (e) {
      var res = e.result || {}; console.warn('[AIQ] cart failed', payload, res);
      GA.notify({ kind: 'cart', img: 'assest/logo.avif', title: 'Checkout failed (' + (res.status || 'network') + ')', msg: esc(JSON.stringify(res.data || e.message).slice(0, 120)) });
    });
  };
})();