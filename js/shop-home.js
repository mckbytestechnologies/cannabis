/* js/shop-home.js — main page logic for index.html */
(function () {
  try { if (sessionStorage.getItem("ageVerified") !== "true") location.replace("age-gate.html"); } catch (e) {}
  var $ = function (id) { return document.getElementById(id); };
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var money = function (n) { return "$" + n.toFixed(2); };

  var msgs = ['Free Shipping on Orders $75+', 'Better products start in the lab: <a href="#shop">every batch tested</a>', 'Not sure where to start? <a href="#shop">Take our quiz</a>', 'Adults 21+ only'];
  var one = msgs.map(function (t) { return "<span>" + t + "</span>"; }).join("");
  document.querySelectorAll(".track").forEach(function (t) { t.innerHTML = one + one + one + one; });

  var site = $("site"), nav = $("nav"), burger = $("burger");
  if (burger) burger.onclick = function () { burger.setAttribute("aria-expanded", nav.classList.toggle("open")); };
  if (nav) nav.onclick = function (e) { if (e.target.closest("a")) { nav.classList.remove("open"); if (burger) burger.setAttribute("aria-expanded", "false"); } };
  if ($("searchBtn")) $("searchBtn").onclick = function () { $("shop").scrollIntoView(); };

  var mainEl = document.querySelector(".gallery .main");

  var stage = $("stage"), story = $("story"), hero = $("hero"), slot = $("featSlot");
  var RATIO = 578 / 1545, W = 0, H = 0, s0 = 1, dist = 1, queued = false, start = { x: 0, y: 0 }, end = { x: 0, y: 0 };

  function measure() {
    var narrow = innerWidth < 960;
    H = Math.round(Math.max(260, Math.min(innerHeight * (narrow ? .5 : .74), 620)));
    W = Math.round(H * RATIO);
    document.documentElement.style.setProperty("--canH", H + "px");
    document.documentElement.style.setProperty("--canW", W + "px");
    var sr = story.getBoundingClientRect(), hr = hero.getBoundingClientRect(), fr = slot.getBoundingClientRect(), hh = site.offsetHeight;
    var br = document.querySelector(".hero-bar").getBoundingClientRect();
    s0 = narrow ? .6 : .7;
    start = { x: hr.left - sr.left + hr.width * (narrow ? .5 : .72), y: br.bottom - sr.top - H * s0 * .56 - 64 };
    end = { x: fr.left - sr.left + fr.width / 2, y: fr.top - sr.top + fr.height / 2 };
    dist = Math.max(200, end.y - innerHeight * .5);
    update();
  }

  function update() {
    queued = false;
    var p = Math.min(1, Math.max(0, scrollY / dist)), e = p * p * (3 - 2 * p);
    var x = start.x + (end.x - start.x) * e, y = start.y + (end.y - start.y) * p;
    var angle = reduce ? 0 : 25 + 335 * e, sc = s0 + (1 - s0) * e;
    if (stage) stage.style.transform = "translate3d(" + (x - W / 2).toFixed(1) + "px," + (y - H / 2).toFixed(1) + "px,0) rotate(" + angle.toFixed(1) + "deg) scale(" + sc.toFixed(3) + ")";
    site.classList.toggle("scrolled", scrollY > 40);
    if (mainEl) {
      var q = Math.min(1, Math.max(0, (scrollY - dist) / 320));
      mainEl.style.setProperty("--q", (q * q * (3 - 2 * q)).toFixed(3));
    }
  }
  addEventListener("scroll", function () { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
  addEventListener("resize", measure); addEventListener("load", measure);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
  if (window.ResizeObserver) new ResizeObserver(measure).observe(hero);
  measure();

  var PRODUCTS = [
    { name: "Strawberry Lemonade", n: "Strawberry<br>Lemonade", l1: "10MG THC", l2: "355ML", price: 7,   img: "assest/can.png", c: ["#ff6f6f", "#e0a040"] },
    { name: "Blood Orange",        n: "Buzzed<br>Blood Orange", l1: "10MG THC", l2: "355ML", price: 6.5, img: "assest/can.png", c: ["#ff7a3c", "#d63a2a"] },
    { name: "Grape Haze",          n: "Ghosted<br>Grape",       l1: "10MG THC", l2: "355ML", price: 6.5, img: "assest/can.png", c: ["#a86bff", "#5b2bd6"] },
    { name: "Peach Punch",         n: "Peak<br>Punch",          l1: "10MG THC", l2: "355ML", price: 5.5, img: "assest/can.png", c: ["#ff8f8f", "#d63a5a"] }
  ];
  function canUri(c1, c2) {
    var svg = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 260'><defs><linearGradient id='g' x1='0' x2='1'><stop offset='0' stop-color='" + c1 + "'/><stop offset='1' stop-color='" + c2 + "'/></linearGradient></defs><path d='M14 40h92l4 14v152l-4 14H14l-4-14V54z' fill='url(#g)'/><ellipse cx='60' cy='38' rx='46' ry='12' fill='#dfe3ec'/><ellipse cx='60' cy='36' rx='30' ry='7' fill='#b9bfcc'/><path d='M10 206h100v14c0 8-100 8-100 0z' fill='#c9cfdb'/><rect x='24' y='94' width='72' height='70' rx='10' fill='rgba(20,16,31,.85)'/><text x='60' y='138' text-anchor='middle' font-family='Arial Black,Arial,sans-serif' font-weight='900' font-size='26' fill='#fff'>GA</text></svg>";
    return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
  }
  PRODUCTS.forEach(function (p) { p.src = p.img || canUri(p.c[0], p.c[1]); });
  function byName(n) { return PRODUCTS.filter(function (p) { return p.name === n; })[0]; }

  var ICON = {
    heart: '<svg viewBox="0 0 24 24"><path d="M12 21s-7-4.6-9.3-9A5.2 5.2 0 0 1 12 6.6 5.2 5.2 0 0 1 21.3 12C19 16.4 12 21 12 21z"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    arrow: '<svg width="9" height="9" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 8 8 2M3 2h5v5"/></svg>'
  };
  var ADD = "Add to cart " + ICON.arrow;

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

  function openDrawer(which) { document.body.classList.remove("open-cart", "open-wish"); document.body.classList.add("open-" + which); }
  function closeDrawers() { document.body.classList.remove("open-cart", "open-wish"); }
  $("cartBtn").onclick = function () { openDrawer("cart"); };
  $("wishBtn").onclick = function () { openDrawer("wish"); };
  $("veil").onclick = closeDrawers;
  document.querySelectorAll("[data-close]").forEach(function (b) { b.onclick = closeDrawers; });
  addEventListener("keydown", function (e) { if (e.key === "Escape") closeDrawers(); });

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function unesc(s) { return String(s == null ? '' : s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&'); }
  function curStore() { try { return sessionStorage.getItem("aiqStore") || ""; } catch (e) { return ""; } }

  var cart = [], wish = {};
  function visibleWish() {
    var cs = curStore();
    return GACart.wishList().filter(function (w) { return !w.store || !cs || w.store === cs; });
  }
  function syncState() {
    cart = GACart.cartList(); wish = {};
    visibleWish().forEach(function (w) { wish[w.name] = true; });
  }
  function syncHearts() {
    document.querySelectorAll("[data-wish]").forEach(function (b) { var on = !!wish[b.dataset.wish]; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
  }
  function renderCart() {
    syncState();
    var q = GACart.cartCount(), sum = GACart.cartTotal();
    $("count").textContent = q; $("sub").textContent = money(sum); $("cartN").textContent = q ? " (" + q + ")" : "";
    $("lines").innerHTML = cart.length ? cart.map(function (c) {
      return '<div class="line"><div class="th"><img src="' + esc(c.src) + '" alt="" onerror="this.onerror=null;this.src=\'assest/can.png\'"></div><div><h4>' + esc(c.name) + '</h4><small>' + esc(c.opt) + '</small>' +
        '<div class="stp"><button type="button" data-m="' + esc(c.key) + '" aria-label="Less of ' + esc(c.name) + '">−</button><span>' + c.qty + '</span><button type="button" data-p="' + esc(c.key) + '" aria-label="More of ' + esc(c.name) + '">+</button></div></div>' +
        '<div class="end"><span>' + money(c.qty * c.price) + '</span><button class="link" type="button" data-rm="' + esc(c.key) + '">Remove</button></div></div>';
    }).join("") : '<div class="empty">' + ICON.heart.replace("<svg", '<svg style="display:none"') + '<b>Your cart is empty</b><span>Add a product to get started.</span></div>';
  }
  function addItem(item, from) {
    item.store = item.store || curStore();
    if (!item.productId) { var bp = byName(item.name); if (bp && bp.id) item.productId = bp.id; }
    var r = GACart.add(item);
    function landed() { renderCart(); bump($("count")); bump($("cartBtn")); }
    if (from) fly(from.x, from.y, from.w, from.h, item.src, landed); else landed();
    notify({ kind: "cart", img: item.src, title: "Added to cart", msg: item.qty + " × " + esc(item.name) + (item.opt ? " · " + esc(item.opt) : ""), action: "View cart", onAction: function () { openDrawer("cart"); } });
    if (r.cleared) notify({ kind: "cart", img: item.src, title: "Cart updated", msg: "Items from another store were removed – one order goes to one store." });
  }
  $("lines").onclick = function (e) {
    var m = e.target.closest("[data-m]"), p = e.target.closest("[data-p]"), r = e.target.closest("[data-rm]");
    if (m) GACart.change(m.dataset.m, -1); else if (p) GACart.change(p.dataset.p, 1); else if (r) GACart.remove(r.dataset.rm); else return;
    renderCart();
  };
  $("checkout").onclick = function () { notify({ kind: "cart", img: "assest/can.png", title: "Checkout", msg: "Connect your payment page here." }); };

  function renderWish() {
    syncState();
    var list = visibleWish();
    $("wcount").textContent = list.length; $("wishN").textContent = list.length ? " (" + list.length + ")" : "";
    $("wlines").innerHTML = list.length ? list.map(function (w) {
      return '<div class="line"><div class="th"><img src="' + esc(w.src) + '" alt="" onerror="this.onerror=null;this.src=\'assest/can.png\'"></div><div><h4>' + esc(w.name) + '</h4><small>' + esc(w.sub) + (w.price ? (w.sub ? ' · ' : '') + money(w.price) : '') + '</small></div><div class="end"><button class="pill" type="button" data-move="' + esc(w.key) + '">Add to cart</button><button class="link" type="button" data-unwish="' + esc(w.key) + '">Remove</button></div></div>';
    }).join("") : '<div class="empty">' + ICON.heart + '<b>Your wishlist is empty</b><span>Tap the heart on a product to save it here.</span></div>';
    syncHearts();
  }
  function wishKey(name) {
    var f = GACart.wishList().filter(function (w) { return w.name === name; })[0]; if (f) return f.key;
    var p = byName(name); return String(p && p.id != null ? p.id : name);
  }
  function setWish(name, on, btn, quiet) {
    var p = byName(name), src = p ? p.src : ($("can") ? $("can").src : "assest/can.png");
    if (on) {
      GACart.wishAdd({ key: wishKey(name), name: name, sub: p ? [unesc(p.l1), unesc(p.l2)].filter(Boolean).join(" · ") : "", price: p ? p.price : (PACKS && PACKS[0] ? PACKS[0].price : 0), src: src, store: curStore(), productId: p && p.id != null ? p.id : "" });
    } else GACart.wishRemove(wishKey(name));
    renderWish(); bump($("wcount"));
    if (btn && on && !reduce) { btn.classList.remove("ping"); void btn.offsetWidth; btn.classList.add("ping"); setTimeout(function () { btn.classList.remove("ping"); }, 650); }
    if (!quiet) notify({ kind: "wish", img: src, title: on ? "Saved to wishlist" : "Removed from wishlist", msg: esc(name), action: on ? "View wishlist" : "", onAction: function () { openDrawer("wish"); } });
  }
  $("wishMain").onclick = function () { var n = this.dataset.wish || "Strawberry Lemonade"; setWish(n, !wish[n], this); };
  $("wlines").onclick = function (e) {
    var m = e.target.closest("[data-move]"), u = e.target.closest("[data-unwish]");
    if (u) { GACart.wishRemove(u.dataset.unwish); renderWish(); }
    if (m) {
      var w = GACart.wishList().filter(function (x) { return x.key === m.dataset.move; })[0]; if (!w) return;
      addItem({ key: w.productId || w.key, name: w.name, opt: "One-time", price: w.price, qty: 1, src: w.src, productId: w.productId, store: w.store }, null);
    }
  };
  GACart.onRemote(function () { renderCart(); renderWish(); });

  var PACKS = [
    { id: "1", label: "Single", sub: "1 can", price: 7 },
    { id: "4", label: "Party Starter", sub: "4 cans", price: 26, tag: "Save 7%" },
    { id: "12", label: "Festival Ready", sub: "12 cans", price: 72, tag: "Best value" }
  ];
  var sel = PACKS[0], subscribe = false, qty = 1;
  $("packs").innerHTML = PACKS.map(function (p, i) {
    return '<button type="button" class="pack" data-i="' + i + '" aria-pressed="' + (i === 0) + '">' + (p.tag ? "<i>" + p.tag + "</i>" : "") + "<b>" + p.label + "</b><small>" + p.sub + "</small><em>" + money(p.price) + "</em></button>";
  }).join("");
  function refresh() {
    var unit = sel.price * (subscribe ? .85 : 1);
    $("price").innerHTML = money(unit) + (subscribe ? "<s>" + money(sel.price) + "</s>" : "");
    $("onePrice").textContent = money(sel.price); $("subPrice").textContent = money(sel.price * .85);
    $("total").textContent = money(unit * qty); $("qty").textContent = qty;
    $("oneTime").setAttribute("aria-pressed", !subscribe); $("subOpt").setAttribute("aria-pressed", subscribe);
    document.querySelectorAll(".pack").forEach(function (b) { b.setAttribute("aria-pressed", PACKS[b.dataset.i] === sel); });
  }
  $("packs").onclick = function (e) { var b = e.target.closest(".pack"); if (b) { sel = PACKS[b.dataset.i]; refresh(); } };
  $("oneTime").onclick = function () { subscribe = false; refresh(); };
  $("subOpt").onclick = function () { subscribe = true; refresh(); };
  $("minus").onclick = function () { qty = Math.max(1, qty - 1); refresh(); };
  $("plus").onclick = function () { qty = Math.min(20, qty + 1); refresh(); };
  $("addMain").onclick = function () {
    var btn = this, r = $("can").getBoundingClientRect(), unit = sel.price * (subscribe ? .85 : 1), w = Math.min(r.width, 70);
    btn.classList.add("done"); setTimeout(function () { btn.classList.remove("done"); }, 1600);
    addItem({ key: "sl-" + sel.id + subscribe, name: "Strawberry Lemonade – " + sel.sub, opt: subscribe ? "Subscribe & save" : "One-time", price: unit, qty: qty, src: "assest/can.png" },
      { x: r.left + r.width / 2, y: r.top + r.height / 2, w: w, h: w / RATIO });
  };
  refresh();

  $("grid").innerHTML = PRODUCTS.map(function (p, i) {
    return '<article class="product"><button class="heart cardheart" type="button" data-wish="' + p.name + '" aria-pressed="false" aria-label="Save ' + p.name + ' to wishlist">' + ICON.heart + '</button>' +
      '<div class="p-img"><img src="' + p.src + '" alt="' + p.name + '" loading="lazy"></div>' +
      '<h3>' + p.n + '</h3><p class="spec">' + p.l1 + '<br>' + p.l2 + '</p>' +
      '<button class="add" type="button" data-i="' + i + '">' + ADD + '</button></article>';
  }).join("");
  $("grid").onclick = function (e) {
    var h = e.target.closest(".cardheart"), a = e.target.closest(".add");
    if (h) setWish(h.dataset.wish, !wish[h.dataset.wish], h);
    if (a) {
      var p = PRODUCTS[a.dataset.i], im = a.closest(".product").querySelector(".p-img img").getBoundingClientRect();
      a.classList.add("ok"); a.innerHTML = "Added " + ICON.check.replace("<svg", '<svg width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.4"');
      setTimeout(function () { a.classList.remove("ok"); a.innerHTML = ADD; }, 1300);
      addItem({ key: p.id || p.name, name: p.name, opt: "One-time", price: p.price, qty: 1, src: p.src, productId: p.id }, { x: im.left + im.width / 2, y: im.top + im.height / 2, w: im.width, h: im.height });
    }
  };
  renderCart(); renderWish();

  var vid = $("vid"), vplay = $("vplay"), vmute = $("vmute"), userPaused = false;
  function play() { var p = vid.play(); if (p && p.catch) p.catch(function () {}); }
  new IntersectionObserver(function (en) { if (en[0].isIntersecting) { if (!userPaused) play(); } else vid.pause(); }, { threshold: .35 }).observe($("film"));
  vid.addEventListener("play", function () { vplay.textContent = "❚❚"; vplay.setAttribute("aria-label", "Pause video"); });
  vid.addEventListener("pause", function () { vplay.textContent = "▶"; vplay.setAttribute("aria-label", "Play video"); });
  vplay.onclick = function () { if (vid.paused) { userPaused = false; play(); } else { userPaused = true; vid.pause(); } };
  vmute.onclick = function () { vid.muted = !vid.muted; vmute.textContent = vid.muted ? "🔇" : "🔊"; vmute.setAttribute("aria-label", vid.muted ? "Turn sound on" : "Turn sound off"); };

  document.querySelectorAll('.faq-q').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var item = this.parentElement;
      var isOpen = item.classList.contains('open');
      document.querySelectorAll('.faq-item').forEach(function (i) {
        i.classList.remove('open');
        i.querySelector('.faq-a').style.maxHeight = null;
      });
      if (!isOpen) {
        item.classList.add('open');
        var ans = item.querySelector('.faq-a');
        ans.style.maxHeight = ans.scrollHeight + "px";
      }
    });
  });

  var track = $('journalTrack');
  $('j-prev').addEventListener('click', function () { track.scrollBy({ left: -track.offsetWidth / 2, behavior: 'smooth' }); });
  $('j-next').addEventListener('click', function () { track.scrollBy({ left: track.offsetWidth / 2, behavior: 'smooth' }); });

  var ct = $('catTrack');
  $('c-prev').addEventListener('click', function () { ct.scrollBy({ left: -ct.offsetWidth / 2, behavior: 'smooth' }); });
  $('c-next').addEventListener('click', function () { ct.scrollBy({ left: ct.offsetWidth / 2, behavior: 'smooth' }); });

  // ===== SHOP BY LOCATION POPUP =====
  var locBtn = $('locationBtn'), locPop = $('locationDropdown'), locVeil = $('locVeil');
  var locFab = $('locFab'), locLabel = $('locLabel'), locClose = $('locationClose');
  var selectedStore = '';

  function openLoc() {
    locPop.classList.add('show'); locVeil.classList.add('show'); locFab.classList.add('hide');
    locBtn.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
    setTimeout(function () { locClose.focus(); }, 60);
  }
  function closeLoc() {
    locPop.classList.remove('show'); locVeil.classList.remove('show'); locFab.classList.remove('hide');
    locBtn.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  }
  locBtn.addEventListener('click', openLoc);
  locFab.addEventListener('click', openLoc);
  $('storesZip').addEventListener('click', openLoc);
  locClose.addEventListener('click', closeLoc);
  locVeil.addEventListener('click', closeLoc);
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && locPop.classList.contains('show')) closeLoc(); });

  $('locationZipForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var zip = $('locationZip').value.trim(), fb = $('locationFeedback');
    if (!/^\d{5}$/.test(zip)) {
      fb.style.color = '#d33';
      fb.textContent = 'Please enter a valid 5-digit ZIP code.';
      return;
    }
    fb.style.color = '#2d6a3e';
    fb.textContent = 'ZIP entered: ' + zip + '. Connect your store ZIP lookup to find the matching location.';
  });
})();