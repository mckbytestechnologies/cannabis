/* delivery.html (and any page with #freshGrid / #twChips): makes "Fresh in store" and "Find your town" live from AIQ.
   - Fresh in store : newest products of the chosen store (or a mix of all three stores), real images/prices, link to that store's menu.
   - Find your town : delivery towns / ZIPs read from each store's AIQ venue record. If AIQ has no town list in the
     venue record, the page keeps its built-in list (nothing breaks) and the console explains what it found.
   Config (optional): window.AIQ_CONFIG = { freshSort:'-createdAt', freshCount:4 }   window.AIQ_STORES = { queens:{ venueId:'...' } } */
(function () {
  if (!window.AIQ) { console.error('[AIQ] delivery layer: aiq-api.js not loaded'); return; }
  var CFG = Object.assign({ base: '/aiq', freshSort: '-createdAt', freshCount: 4, per: 24 }, window.AIQ_CONFIG || {});
  AIQ.init({ base: CFG.base });
  var ORDER = ['rockland', 'white-plains', 'queens'], DOT = { 'rockland': 'm', 'white-plains': 'y', 'queens': 'k' };
  var STORES = {
    'rockland':     { name: 'Rockland',     venueName: 'Cannabis Realm of NY - Rockland (Rec)',     venueId: '', rec: null },
    'white-plains': { name: 'White Plains', venueName: 'Cannabis Realm of NY - White Plains (Rec)', venueId: '', rec: null },
    'queens':       { name: 'Queens',       venueName: 'Cannabis Realm of NY - Queens (Rec)',       venueId: '', rec: null }
  };
  var OV = window.AIQ_STORES || {}; Object.keys(OV).forEach(function (k) { STORES[k] = Object.assign(STORES[k] || {}, OV[k]); });
  var $ = function (i) { return document.getElementById(i); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var saved = ''; try { saved = sessionStorage.getItem('aiqStore') || ''; } catch (e) {}
  function list(r) { var d = r && r.data; return Array.isArray(d) ? d : (d && Array.isArray(d.data) ? d.data : []); }
  function nm(x) { return x && typeof x === 'object' ? (x.name || x.title || '') : (x || ''); }
  function pImg(p) { var im = p.image || (p.images && p.images[0] && (p.images[0].fileUrl || p.images[0].originalFileUrl)) || ''; return /default-/i.test(im) ? '' : im; }
  function menuUrl(k) { return 'menu.html?store=' + k; }

  var venuesP = null;
  function venues() {
    venuesP = venuesP || AIQ.venues().then(function (r) {
      var all = list(r); console.log('[AIQ] venues (full records):', all);
      ORDER.forEach(function (k) {
        var st = STORES[k];
        st.rec = (st.venueId && all.filter(function (x) { return String(x.id) === st.venueId; })[0]) ||
                 all.filter(function (x) { return x.name === st.venueName; })[0] ||
                 all.filter(function (x) { return String(x.name).toLowerCase().indexOf(st.name.toLowerCase()) > -1; })[0] || null;
        if (st.rec) st.venueId = String(st.rec.id);
      });
    });
    return venuesP;
  }

  /* ================= FRESH IN STORE ================= */
  function dateOf(p) { var t = Date.parse(p.createdAt || p.created || p.createdOn || p.dateCreated || p.updatedAt || p.modifiedAt); return isNaN(t) ? 0 : t; }
  function fetchFresh(k) {
    var q = { venueId: STORES[k].venueId, enable: true, sort: CFG.freshSort, limit: CFG.per };
    return AIQ.products(q).catch(function (e) { if (e.result && e.result.status === 400) { q.sort = 'name'; return AIQ.products(q); } throw e; })
      .then(function (r) { return list(r).filter(function (p) { return p.enable !== false; }).map(function (p) { return { p: p, k: k }; }); })
      .catch(function () { return []; });
  }
  function initFresh() {
    var old = $('freshGrid'); if (!old) return;
    var keys = STORES[saved] ? [saved] : ORDER;
    venues().then(function () {
      return Promise.all(keys.filter(function (k) { return STORES[k].venueId; }).map(fetchFresh));
    }).then(function (groups) {
      var all = [].concat.apply([], groups); if (!all.length) { console.warn('[AIQ] Fresh in store: no products returned, keeping the built-in cards.'); return; }
      var N = CFG.freshCount, pick = [], seen = {};
      if (all.some(function (x) { return dateOf(x.p); })) all.sort(function (a, b) { return dateOf(b.p) - dateOf(a.p); }), all.forEach(function (x) { if (pick.length < N && !seen[x.p.id]) { seen[x.p.id] = 1; pick.push(x); } });
      else for (var i = 0; pick.length < N && i < CFG.per; i++) groups.forEach(function (g) { if (g[i] && pick.length < N) pick.push(g[i]); });
      var grid = old.cloneNode(false); old.parentNode.replaceChild(grid, old);          // drops the old fake add-to-cart handler
      grid.innerHTML = pick.map(function (x) {
        var p = x.p, name = p.name || 'Product', price = parseFloat(p.price) || 0, st = STORES[x.k];
        return '<article class="product"><button class="cardheart" type="button" aria-pressed="false" aria-label="Save ' + esc(name) + '"><svg viewBox="0 0 24 24"><path d="M12 21s-7-4.6-9.3-9A5.2 5.2 0 0 1 12 6.6 5.2 5.2 0 0 1 21.3 12C19 16.4 12 21 12 21z"/></svg></button>' +
          '<div class="p-img"><img src="' + esc(pImg(p) || 'assest/can.png') + '" alt="' + esc(name) + '" loading="lazy" onerror="this.onerror=null;this.src=\'assest/can.png\'"></div>' +
          '<h3>' + esc(name) + '</h3><p class="spec">' + esc(nm(p.brand) || p.productCategoryName || '') + (p.weightFormatted ? '<br>' + esc(p.weightFormatted) : '') + (price ? '<br>$' + price.toFixed(2) : '') + '</p>' +
          '<a class="add" href="' + menuUrl(x.k) + '">Shop ' + esc(st.name) + ' ↗</a></article>';
      }).join('');
      grid.addEventListener('click', function (e) { var h = e.target.closest('.cardheart'); if (h) { h.classList.toggle('on'); h.setAttribute('aria-pressed', h.classList.contains('on')); } });
      var more = document.querySelector('.new-drops .sec-link'); if (more) more.href = menuUrl(STORES[saved] ? saved : ORDER[0]);
    }).catch(function (e) { console.warn('[AIQ] Fresh in store failed', e); });
  }

  /* ================= FIND YOUR TOWN + ZIP ================= */
  function extract(rec) {                                   // longest array under a delivery/zone/area/zip/town-like key
    var best = [];
    (function walk(o, d) {
      if (!o || typeof o !== 'object' || d > 4) return;
      Object.keys(o).forEach(function (k) {
        var v = o[k];
        if (Array.isArray(v) && v.length > best.length && /deliver|zone|area|serv|zip|town|cit/i.test(k) && v.every(function (x) { return typeof x === 'string' || typeof x === 'number' || (x && typeof x === 'object'); })) best = v;
        else if (v && typeof v === 'object') walk(v, d + 1);
      });
    })(rec, 0);
    return best;
  }
  function norm(arr) {
    var out = [];
    arr.forEach(function (x) {
      if (typeof x === 'string' || typeof x === 'number') { x = String(x).trim(); out.push(/^\d{5}$/.test(x) ? { zips: [x] } : { name: x }); return; }
      var n = x.name || x.city || x.town || x.title || x.label || x.zone || '', zs = x.zipCodes || x.zips || x.zip || x.zipCode || x.postalCode || [];
      out.push({ name: String(n), group: String(x.county || x.region || x.area || ''), zips: [].concat(zs).map(String).filter(function (z) { return /^\d{5}$/.test(z); }) });
    });
    return out;
  }
  function initTowns() {
    var chipsEl = $('twChips'); if (!chipsEl) return;
    venues().then(function () {
      var groups = [], zipMap = {}, perStore = {}, tried = [];
      ORDER.forEach(function (k) {
        var rec = STORES[k].rec; if (!rec) return;
        var items = norm(extract(rec)); tried.push(k + ': ' + items.length);
        var byG = {}, n = 0;
        items.forEach(function (it) {
          (it.zips || []).forEach(function (z) { zipMap[z] = k; });
          if (!it.name) return; n++;
          var g = it.group || STORES[k].name; (byG[g] = byG[g] || []).push(it.name);
        });
        perStore[k] = n;
        Object.keys(byG).forEach(function (g) { groups.push({ name: g, key: k, dot: DOT[k], names: byG[g].sort() }); });
      });
      console.log('[AIQ] delivery data found per store ->', tried.join(' | '), '| towns:', perStore, '| zip entries:', Object.keys(zipMap).length);
      if (Object.keys(zipMap).length) wireZip(zipMap);
      if (!groups.length) { console.warn('[AIQ] No delivery towns in the AIQ venue records (see the "venues (full records)" log above). Keeping the built-in town list. Send me one venue record and I will map the right field.'); return; }
      renderTowns(groups, perStore);
    }).catch(function (e) { console.warn('[AIQ] towns failed', e); });
  }
  function renderTowns(G, perStore) {
    var total = G.reduce(function (s, g) { return s + g.names.length; }, 0), cur = 'All', q = '';
    var sOld = $('twSearch'), s = sOld.cloneNode(true); sOld.parentNode.replaceChild(s, sOld); s.value = '';
    var fOld = $('twFilters'), fEl = fOld.cloneNode(false); fOld.parentNode.replaceChild(fEl, fOld);       // drops the page's static handlers
    var chipsEl = $('twChips');
    var em = document.querySelector('.tw-left h2 em'); if (em) em.textContent = total + ' delivery areas';
    var sb = document.querySelectorAll('.tw-stats b');
    if (sb[0]) sb[0].textContent = total; if (sb[1]) sb[1].textContent = G.length; if (sb[2]) sb[2].textContent = Object.keys(perStore).filter(function (k) { return perStore[k]; }).length;
    document.querySelectorAll('.fleet-card').forEach(function (c, i) { var k = ORDER[i]; if (!perStore[k]) return; c.querySelectorAll('dt').forEach(function (dt) { if (/coverage/i.test(dt.textContent) && dt.nextElementSibling) dt.nextElementSibling.textContent = perStore[k] + ' towns'; }); });
    document.querySelectorAll('.cmp-card').forEach(function (c, i) { var k = ORDER[i], b = c.querySelector('.cmp-top b'); if (b && perStore[k]) b.textContent = perStore[k]; });
    fEl.innerHTML = [['All', total]].concat(G.map(function (g) { return [g.name + (G.filter(function (x) { return x.name === g.name; }).length > 1 ? ' · ' + STORES[g.key].name : ''), g.names.length, g]; })).map(function (f, i) {
      return '<button type="button" class="tw-f' + (i ? '' : ' active') + '" data-i="' + (i - 1) + '">' + esc(f[0]) + '<small>' + f[1] + '</small></button>';
    }).join('');
    var hl = function (n) { var i = q ? n.toLowerCase().indexOf(q) : -1; n = esc(n); return i < 0 ? n : esc(n.slice(0, i)) + '<mark>' + esc(n.slice(i, i + q.length)) + '</mark>' + esc(n.slice(i + q.length)); };
    function render() {
      var shown = 0;
      chipsEl.innerHTML = G.filter(function (g, i) { return cur === 'All' || +cur === i; }).map(function (g) {
        var names = g.names.filter(function (n) { return n.toLowerCase().indexOf(q) > -1; }); if (!names.length) return ''; shown += names.length;
        return '<div class="tw-grp"><h4><i class="dot-' + g.dot + '"></i>' + esc(g.name) + '<small>' + names.length + ' areas</small></h4><div class="tw-chips">' +
          names.map(function (n) { return '<a class="tw-chip" href="' + menuUrl(g.key) + '"><i class="dot-' + g.dot + '"></i>' + (q ? esc(n).replace(new RegExp('(' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'i'), '<mark>$1</mark>') : esc(n)) + '</a>'; }).join('') + '</div></div>';
      }).join('');
      $('twCount').textContent = 'Showing ' + shown + ' area' + (shown === 1 ? '' : 's') + (cur === 'All' ? '' : ' in ' + G[+cur].name);
      $('twEmpty').hidden = shown > 0;
    }
    fEl.addEventListener('click', function (e) {
      var b = e.target.closest('.tw-f'); if (!b) return; cur = b.dataset.i === '-1' ? 'All' : b.dataset.i;
      fEl.querySelectorAll('.tw-f').forEach(function (x) { x.classList.toggle('active', x === b); }); render();
    });
    s.addEventListener('input', function () { q = this.value.trim().toLowerCase(); render(); });
    render();
  }

  function wireZip(map) {
    function answer(zip, box) {
      var k = map[zip], html = k ? 'Good news — we deliver to <b>' + esc(zip) + '</b> from <b>' + esc(STORES[k].name) + '</b>. <a href="' + menuUrl(k) + '"><b>Shop ' + esc(STORES[k].name) + ' →</b></a>'
                                 : 'Sorry, we don\'t deliver to <b>' + esc(zip) + '</b> yet. We\'re adding new zones every week.';
      if (box) { box.innerHTML = html; box.style.color = k ? '#2d6a3e' : '#d33'; }
    }
    document.querySelectorAll('.zip-row').forEach(function (row) {
      var inp = row.querySelector('input'), btn = row.querySelector('button'), box = row.parentNode.querySelector('.footnote');
      function go() { var z = inp.value.trim(); if (!/^\d{5}$/.test(z)) { if (box) { box.textContent = 'Please enter a valid 5-digit ZIP code.'; box.style.color = '#d33'; } return; } answer(z, box); }
      btn.addEventListener('click', go); inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); go(); } });
    });
    var f = $('locationZipForm');
    if (f) f.addEventListener('submit', function (e) {
      e.preventDefault(); e.stopImmediatePropagation();
      var z = $('locationZip').value.trim(), box = $('locationFeedback');
      if (!/^\d{5}$/.test(z)) { box.style.color = '#d33'; box.textContent = 'Please enter a valid 5-digit ZIP code.'; return; }
      answer(z, box);
    }, true);
  }

  initFresh(); initTowns();
})();
