/* Usage:  node patch-cart.js index.html menu.html
   Makes the cart + wishlist shared between pages (needs cart-store.js next to them).
   Each file is backed up as <name>.bak first. A file is only written if EVERY change matched. */
const fs = require('fs');

const INDEX_BLOCK = String.raw`  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function renderCart() {
    var list = GACart.cartList(), q = GACart.cartCount();
    $("count").textContent = q; $("sub").textContent = money(GACart.cartTotal()); $("cartN").textContent = q ? " (" + q + ")" : "";
    $("lines").innerHTML = list.length ? list.map(function (c) {
      return '<div class="line"><div class="th"><img src="' + esc(c.src) + '" alt=""></div><div><h4>' + esc(c.name) + '</h4><small>' + esc(c.opt) + ' · Qty ' + c.qty + '</small></div><div class="end"><span>' + money(c.qty * c.price) + '</span><button class="link" type="button" data-rm="' + esc(c.key) + '">Remove</button></div></div>';
    }).join("") : '<div class="empty"><b>Your cart is empty</b><span>Add a drink to get started.</span></div>';
  }
  function addItem(item, from) {
    GACart.add(item);
    function landed() { renderCart(); bump($("count")); bump($("cartBtn")); }
    if (from) fly(from.x, from.y, from.w, from.h, item.src, landed); else landed();
    notify({ kind: "cart", img: item.src, title: "Added to cart", msg: item.qty + " × " + esc(item.name) + " · " + esc(item.opt), action: "View cart", onAction: function () { openDrawer("cart"); } });
  }
  $("lines").onclick = function (e) { var b = e.target.closest("[data-rm]"); if (b) { GACart.remove(b.dataset.rm); renderCart(); } };
  $("checkout").onclick = function () { notify({ kind: "cart", img: "assest/can.png", title: "Checkout", msg: "Connect your payment page here." }); };

  function renderWish() {
    var list = GACart.wishList();
    $("wcount").textContent = list.length; $("wishN").textContent = list.length ? " (" + list.length + ")" : "";
    $("wlines").innerHTML = list.length ? list.map(function (w) {
      return '<div class="line"><div class="th"><img src="' + esc(w.src) + '" alt=""></div><div><h4>' + esc(w.name) + '</h4><small>' + esc(w.sub) + (w.price ? ' · ' + money(w.price) : '') + '</small></div><div class="end"><button class="pill" type="button" data-move="' + esc(w.key) + '">Add to cart</button><button class="link" type="button" data-unwish="' + esc(w.key) + '">Remove</button></div></div>';
    }).join("") : '<div class="empty">' + ICON.heart + '<b>Your wishlist is empty</b><span>Tap the heart on a product to save it here.</span></div>';
  }
  function syncHearts() {
    document.querySelectorAll('[data-wish]').forEach(function (b) { var on = GACart.wishHas(b.dataset.wish); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
  }
  function setWish(name, on, btn, quiet) {
    var p = byName(name), src = p ? p.src : "assest/can.png";
    if (on) GACart.wishAdd({ key: name, name: name, sub: p ? p.l1 + " · " + p.l2 : "", price: p ? p.price : 0, src: src }); else GACart.wishRemove(name);
    syncHearts(); renderWish(); bump($("wcount"));
    if (btn && on && !reduce) { btn.classList.remove("ping"); void btn.offsetWidth; btn.classList.add("ping"); setTimeout(function () { btn.classList.remove("ping"); }, 650); }
    if (!quiet) notify({ kind: "wish", img: src, title: on ? "Saved to wishlist" : "Removed from wishlist", msg: esc(name), action: on ? "View wishlist" : "", onAction: function () { openDrawer("wish"); } });
  }
  $("wishMain").onclick = function () { setWish("Strawberry Lemonade", !GACart.wishHas("Strawberry Lemonade"), this); };
  $("wlines").onclick = function (e) {
    var m = e.target.closest("[data-move]"), u = e.target.closest("[data-unwish]");
    if (u) setWish(u.dataset.unwish, false, null, true);
    if (m) { var w = GACart.wishList().filter(function (x) { return x.key === m.dataset.move; })[0]; if (w) addItem({ key: w.key, name: w.name, opt: "One-time", price: w.price, qty: 1, src: w.src, store: w.store }, null); }
  };

`;

const MENU_BLOCK = String.raw`  function renderCart() {
    var list = GACart.cartList(), q = GACart.cartCount();
    $("count").textContent = q; $("sub").textContent = money(GACart.cartTotal()); $("cartN").textContent = q ? " (" + q + ")" : "";
    $("lines").innerHTML = list.length ? list.map(function (c) {
      var st = c.store && STORES[c.store] ? ' · ' + esc(STORES[c.store].name) : '';
      return '<div class="line"><div class="th"><img src="' + esc(c.src) + '" alt=""></div><div><h4>' + esc(c.name) + '</h4><small>' + esc(c.opt) + st + '</small><div class="stp"><button type="button" data-m="' + esc(c.key) + '" aria-label="Less">−</button><span>' + c.qty + '</span><button type="button" data-p="' + esc(c.key) + '" aria-label="More">+</button></div></div><div class="end"><span>' + money(c.qty * c.price) + '</span><button class="link" type="button" data-rm="' + esc(c.key) + '">Remove</button></div></div>';
    }).join('') : '<div class="empty"><b>Your cart is empty</b><span>Add a product to get started.</span></div>';
  }
  function addStored(item, from) {
    var res = GACart.add(item);
    function landed() { renderCart(); bump($("count")); bump($("cartBtn")); }
    if (from) fly(from.x, from.y, from.w, from.h, item.src, landed); else landed();
    if (res.cleared) notify({ kind: "cart", img: 'assest/logo.avif', title: "Cart switched", msg: "Items from another store were removed." });
    notify({ kind: "cart", img: item.src, title: "Added to cart", msg: "1 × " + esc(item.name) + " · " + esc(item.opt), action: "View cart", onAction: function () { openDrawer("cart"); } });
  }
  function addItem(u, from) { var x = P[u]; addStored({ key: x.id, name: x.name, opt: x.w, price: x.p, qty: 1, src: x.img, store: storeKey }, from); }
  $("lines").onclick = function (e) {
    var m = e.target.closest("[data-m]"), p = e.target.closest("[data-p]"), r = e.target.closest("[data-rm]");
    if (m) GACart.change(m.dataset.m, -1);
    if (p) GACart.change(p.dataset.p, 1);
    if (r) GACart.remove(r.dataset.rm);
    renderCart();
  };
  $("checkout").onclick = function () { notify({ kind: "cart", img: "assest/can.png", title: "Checkout", msg: "Connect your payment page here." }); };

  function renderWish() {
    var list = GACart.wishList();
    $("wcount").textContent = list.length; $("wishN").textContent = list.length ? " (" + list.length + ")" : "";
    $("wlines").innerHTML = list.length ? list.map(function (w) {
      return '<div class="line"><div class="th"><img src="' + esc(w.src) + '" alt=""></div><div><h4>' + esc(w.name) + '</h4><small>' + esc(w.sub) + (w.price ? ' · ' + money(w.price) : '') + '</small></div><div class="end"><button class="pill" type="button" data-move="' + esc(w.key) + '">Add to cart</button><button class="link" type="button" data-unwish="' + esc(w.key) + '">Remove</button></div></div>';
    }).join('') : '<div class="empty">' + ICON.heart + '<b>Your wishlist is empty</b><span>Tap the heart on a product to save it here.</span></div>';
  }
  function syncHearts() {
    P.forEach(function (x, i) {
      var on = GACart.wishHas(x.id); x.wish = on;
      document.querySelectorAll('[data-w="' + i + '"]').forEach(function (b) { b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
    });
  }
  function setWish(u, on, btn, quiet) {
    var x = P[u];
    if (on) GACart.wishAdd({ key: x.id, name: x.name, sub: x.b + (x.w ? ' · ' + x.w : ''), price: x.p, src: x.img, store: storeKey }); else GACart.wishRemove(x.id);
    syncHearts(); renderWish(); bump($("wcount"));
    if (btn && on && !reduce) { btn.classList.remove("ping"); void btn.offsetWidth; btn.classList.add("ping"); setTimeout(function () { btn.classList.remove("ping"); }, 650); }
    if (!quiet) notify({ kind: "wish", img: x.img, title: on ? "Saved to wishlist" : "Removed from wishlist", msg: x.n, action: on ? "View wishlist" : "", onAction: function () { openDrawer("wish"); } });
  }
  $("wlines").onclick = function (e) {
    var m = e.target.closest("[data-move]"), u = e.target.closest("[data-unwish]");
    if (u) { GACart.wishRemove(u.dataset.unwish); syncHearts(); renderWish(); }
    if (m) { var w = GACart.wishList().filter(function (x) { return x.key === m.dataset.move; })[0]; if (w) addStored({ key: w.key, name: w.name, opt: w.sub, price: w.price, qty: 1, src: w.src, store: w.store }, null); }
  };

`;

const REMOTE = 'GACart.onRemote(function () { renderCart(); renderWish(); syncHearts(); });';

function patch(file) {
  const raw = fs.readFileSync(file, 'utf8');
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  let h = raw.replace(/\r\n/g, '\n');
  const isMenu = h.includes('===== STORES + AIQ =====');
  const isIndex = !isMenu && h.includes('var PACKS = [');
  if (!isMenu && !isIndex) throw new Error('not recognised as index.html or menu.html');
  if (h.includes('GACart')) throw new Error('already patched');
  const steps = [];
  const must = (cond, what) => { if (!cond) throw new Error('could not find: ' + what); steps.push(what); };
  const between = (startStr, endStr, repl, what) => {
    const a = h.indexOf(startStr), b = a < 0 ? -1 : h.indexOf(endStr, a);
    must(a > -1 && b > a, what); h = h.slice(0, a) + repl + h.slice(b);
  };
  const swap = (oldStr, newStr, what) => { must(h.includes(oldStr), what); h = h.replace(oldStr, () => newStr); };
  const swapRe = (re, fn, what) => { must(re.test(h), what); h = h.replace(re, fn); };

  // load the shared store first
  if (isMenu) swap('<script src="aiq-api.js"></script>', '<script src="cart-store.js"></script>\n<script src="aiq-api.js"></script>', 'script tag (aiq-api.js)');
  else swapRe(/<script>\n\(function \(\) \{\n/, () => '<script src="cart-store.js"></script>\n<script>\n(function () {\n', 'main <script> tag');

  if (isIndex) {
    between('  var cart = [];', '  var PACKS = [', INDEX_BLOCK, 'cart + wishlist code');
    swap('setWish(h.dataset.wish, !wish[h.dataset.wish], h)', 'setWish(h.dataset.wish, !GACart.wishHas(h.dataset.wish), h)', 'product heart click');
    swapRe(/renderCart\(\); renderWish\(\);(\s*\n\s*\n\s*var vid)/, (m, tail) => 'renderCart(); renderWish(); syncHearts(); ' + REMOTE + tail, 'first render call');
  } else {
    between('  function renderCart() {', '  $("top").addEventListener("click"', MENU_BLOCK, 'cart + wishlist code');
    swap("p: parseFloat(p.price) || 0, o: 0, q: 0, wish: false,", "p: parseFloat(p.price) || 0, o: 0, q: 0, wish: GACart.wishHas(p.id), name: String(p.name || 'Product'),", 'toItem()');
    swap('<button class="heart cardheart" type="button" data-w="', '<button class="heart cardheart\' + (x.wish ? \' on\' : \'\') + \'" type="button" data-w="', 'card() heart');
    swapRe(/    var had = P\.some\([^\n]*\n[^\n]*P\.length = 0; renderCart\(\); renderWish\(\);[^\n]*\n[^\n]*if \(had\) notify\([^\n]*\n/, () => '    P.length = 0;\n', 'setStore() cart reset');
    swapRe(/renderCart\(\); renderWish\(\);(\s*\n\s*\n\s*\/\/ =====)/, (m, tail) => 'renderCart(); renderWish(); ' + REMOTE + tail, 'first render call');
  }
  fs.copyFileSync(file, file + '.bak');
  fs.writeFileSync(file, h.replace(/\n/g, eol));
  return (isMenu ? 'menu' : 'index') + ': ' + steps.length + ' changes applied (backup: ' + file + '.bak)';
}

let failed = 0;
const files = process.argv.slice(2);
if (!files.length) { console.log('Usage: node patch-cart.js index.html menu.html'); process.exit(1); }
files.forEach(f => { try { console.log('OK  ', f, '->', patch(f)); } catch (e) { failed++; console.log('FAIL', f, '->', e.message, '(file left unchanged)'); } });
process.exit(failed ? 1 : 0);
