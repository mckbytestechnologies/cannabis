/* Shared cart + wishlist for index.html and menu.html.
   Stored in localStorage -> survives refresh, page changes and syncs across tabs.
   Load it BEFORE the page script:  <script src="cart-store.js"></script>
   Cart item : { key, name, opt, price, qty, src, store, productId, units }
   Wish item : { key, name, sub, price, src, store, productId }
   An order can only go to ONE store: add() removes items of another store and reports how many (cleared). */
(function () {
  'use strict';
  var KEY = 'ga-cart-v2', state = { cart: [], wish: [] }, listeners = [];

  function load() {
    try {
      var d = JSON.parse(localStorage.getItem(KEY) || '{}');
      state = { cart: Array.isArray(d.cart) ? d.cart : [], wish: Array.isArray(d.wish) ? d.wish : [] };
    } catch (e) { state = { cart: [], wish: [] }; }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  function num(v, d) { v = parseFloat(v); return isFinite(v) ? v : d; }
  function str(v) { return v == null ? '' : String(v); }
  function img(v) { return str(v) || 'assest/can.png'; }
  function cleanCart(it) {
    var o = { key: str(it.key), name: str(it.name) || 'Product', opt: str(it.opt), price: Math.max(0, num(it.price, 0)),
      qty: Math.max(1, Math.min(99, parseInt(it.qty, 10) || 1)), src: img(it.src), store: str(it.store) };
    if (it.productId != null && it.productId !== '') o.productId = str(it.productId);
    if (it.units) o.units = Math.max(1, parseInt(it.units, 10) || 1);
    return o;
  }
  function cleanWish(w) {
    var o = { key: str(w.key), name: str(w.name), sub: str(w.sub), price: Math.max(0, num(w.price, 0)), src: img(w.src), store: str(w.store) };
    if (w.productId != null && w.productId !== '') o.productId = str(w.productId);
    return o;
  }
  function find(list, key) { key = str(key); for (var i = 0; i < list.length; i++) if (list[i].key === key) return i; return -1; }
  function fire() { listeners.forEach(function (f) { try { f(); } catch (x) {} }); }

  load();
  window.addEventListener('storage', function (e) { if (e.key === KEY || e.key === null) { load(); fire(); } });

  window.GACart = {
    cartList: function () { return state.cart.map(function (c) { return Object.assign({}, c); }); },
    cartCount: function () { return state.cart.reduce(function (n, c) { return n + c.qty; }, 0); },
    cartTotal: function () { return state.cart.reduce(function (n, c) { return n + c.qty * c.price; }, 0); },
    add: function (item) {
      load(); var it = cleanCart(item), cleared = 0;
      if (!it.key) return { cleared: 0 };
      if (it.store) {
        var keep = state.cart.filter(function (c) { return !c.store || c.store === it.store; });
        cleared = state.cart.length - keep.length; state.cart = keep;
      }
      var i = find(state.cart, it.key);
      if (i > -1) state.cart[i].qty = Math.min(99, state.cart[i].qty + it.qty); else state.cart.push(it);
      save(); return { cleared: cleared };
    },
    change: function (key, delta) {
      load(); var i = find(state.cart, key); if (i < 0) return;
      state.cart[i].qty += delta;
      if (state.cart[i].qty < 1) state.cart.splice(i, 1); else state.cart[i].qty = Math.min(99, state.cart[i].qty);
      save();
    },
    remove: function (key) { load(); var i = find(state.cart, key); if (i > -1) { state.cart.splice(i, 1); save(); } },
    clearCart: function () { load(); state.cart = []; save(); },
    /* drop every cart line that belongs to another store; returns how many were removed */
    clearOtherStores: function (store) {
      load(); var keep = state.cart.filter(function (c) { return !c.store || c.store === store; }), n = state.cart.length - keep.length;
      if (n) { state.cart = keep; save(); } return n;
    },

    wishList: function () { return state.wish.map(function (w) { return Object.assign({}, w); }); },
    wishHas: function (key) { return find(state.wish, key) > -1; },
    wishAdd: function (w) { load(); var o = cleanWish(w); if (o.key && find(state.wish, o.key) < 0) { state.wish.push(o); save(); } },
    wishRemove: function (key) { load(); var i = find(state.wish, key); if (i > -1) { state.wish.splice(i, 1); save(); } },

    /* called when ANOTHER tab changes the cart/wishlist (a page re-renders itself for its own changes) */
    onRemote: function (fn) { listeners.push(fn); }
  };
})();