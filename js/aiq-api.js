/* AIQ Ecommerce (Blueprint) API client — base URL + header per AIQ docs.
   Direct mode : AIQ.init({ key:'...' })            -> calls api.dispenseapp.com (key visible in browser: TEST ONLY)
   Proxy mode  : AIQ.init({ base:'/aiq' })          -> your server adds the key (use this in production) */
window.AIQ = (function () {
  var cfg = { base: 'https://api.dispenseapp.com/2023-03', key: '' };
  function init(o) { for (var k in o) cfg[k] = o[k]; }
  function qs(p) {
    var s = Object.keys(p || {}).filter(function (k) { return p[k] != null && p[k] !== ''; })
      .map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(p[k]); }).join('&');
    return s ? '?' + s : '';
  }
  function req(method, path, params, body) {
    var h = { Accept: 'application/json' };
    if (cfg.key) h['x-dispense-api-key'] = cfg.key;
    if (body) h['Content-Type'] = 'application/json';
    var t0 = performance.now();
    return fetch(cfg.base + path + (method === 'GET' ? qs(params) : ''), { method: method, headers: h, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) {
        return r.text().then(function (txt) {
          var data; try { data = JSON.parse(txt); } catch (e) { data = txt; }
          var out = { ok: r.ok, status: r.status, ms: Math.round(performance.now() - t0), data: data };
          if (!r.ok) { var err = new Error('HTTP ' + r.status); err.result = out; throw err; }
          return out;
        });
      });
  }
  return {
    init: init, request: req,
    ping: function () { return req('GET', '/ping'); },
    venues: function (p) { return req('GET', '/venues', p); },
    venue: function (id) { return req('GET', '/venues/' + encodeURIComponent(id)); },
    categories: function (p) { return req('GET', '/categories', p); },
    products: function (p) { return req('GET', '/products', p); },
    product: function (id) { return req('GET', '/products/' + encodeURIComponent(id)); },
    banners: function (p) { return req('GET', '/banners', p); },
    offers: function (p) { return req('GET', '/offers', p); },
    saveCart: function (cart) { return req('POST', '/carts', null, cart); },
    cart: function (id) { return req('GET', '/carts/' + encodeURIComponent(id)); }
  };
})();
