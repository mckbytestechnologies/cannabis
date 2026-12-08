/* Site-wide AIQ layer for every page except index.html and menu.html (they have their own).
   - remembers the chosen store (same key menu.html uses: sessionStorage.aiqStore)
   - shows the store name on the header location button (#locLabel)
   - turns old links (rockland-menu.html ...) into  menu.html?store=<slug>
   - fills any element with  data-aiq-field="<path>"  from the store's live AIQ venue record, e.g.
       <span data-aiq-store="queens" data-aiq-field="address.city"></span>      (omit data-aiq-store to use the chosen store)
     Open the browser console: every venue's full record is printed so you can see the available field paths. */
(function () {
  if (!window.AIQ) return;
  AIQ.init({ base: (window.AIQ_CONFIG && window.AIQ_CONFIG.base) || '/aiq' });
  var STORES = {
    'rockland':     { name: 'Rockland',     venueName: 'Cannabis Realm of NY - Rockland (Rec)' },
    'white-plains': { name: 'White Plains', venueName: 'Cannabis Realm of NY - White Plains (Rec)' },
    'queens':       { name: 'Queens',       venueName: 'Cannabis Realm of NY - Queens (Rec)' }
  };
  var OV = window.AIQ_STORES || {}; Object.keys(OV).forEach(function (k) { STORES[k] = Object.assign(STORES[k] || {}, OV[k]); });
  var saved = ''; try { saved = sessionStorage.getItem('aiqStore') || ''; } catch (e) {}

  function label() { var l = document.getElementById('locLabel'); if (l && STORES[saved]) l.textContent = STORES[saved].name; }
  function fixLinks() {
    document.querySelectorAll('a[href]').forEach(function (a) {
      var m = (a.getAttribute('href') || '').match(/^(?:\.\/|\/)?([a-z0-9-]+)-menu\.html(#.*)?$/i);
      if (m && m[1] !== 'menu') a.setAttribute('href', 'menu.html?store=' + m[1].toLowerCase() + (m[2] || ''));
    });
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href*="store="]'); if (!a) return;
    var m = a.getAttribute('href').match(/store=([a-z0-9-]+)/i);
    if (m) { try { sessionStorage.setItem('aiqStore', m[1].toLowerCase()); } catch (x) {} }
  });
  label(); fixLinks();

  var els = document.querySelectorAll('[data-aiq-field]'); if (!els.length) return;
  function path(o, p) { return p.split('.').reduce(function (v, k) { return v == null ? v : v[k]; }, o); }
  function show(v) { if (v == null) return ''; if (typeof v !== 'object') return String(v); return Object.keys(v).map(function (k) { return v[k]; }).filter(function (x) { return x && typeof x !== 'object'; }).join(', '); }
  AIQ.venues().then(function (r) {
    var d = r.data, all = Array.isArray(d) ? d : (d && Array.isArray(d.data) ? d.data : []);
    console.log('[AIQ] venues (full records):', all);
    els.forEach(function (el) {
      var st = STORES[el.dataset.aiqStore || saved]; if (!st) return;
      var v = all.filter(function (x) { return x.name === st.venueName; })[0]; if (!v) return;
      var val = show(path(v, el.dataset.aiqField)); if (val) el.textContent = val;
    });
  }).catch(function (e) { console.warn('[AIQ] venue lookup failed', e); });
})();
