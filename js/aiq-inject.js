/* Shared by aiq-proxy.js and build-index.js — adds responsive + AIQ code to your index.html */
const ANCHOR = 'PRODUCTS.forEach(function (p) { p.src = p.img || canUri(p.c[0], p.c[1]); });';
const GA = '\n  window.GA = { PRODUCTS: PRODUCTS, canUri: canUri, notify: notify, renderWish: renderWish, addItem: addItem, setWish: setWish, refresh: refresh, openDrawer: openDrawer, byName: byName, money: money,\n    get PACKS() { return PACKS; }, get sel() { return sel; }, get qty() { return qty; }, get subscribe() { return subscribe; }, get cart() { return cart; }, get wish() { return wish; }, get ICON() { return ICON; } };';
const JS = 'js/'; // scripts live in the js/ folder

module.exports = function inject(h) {
  if (h.includes('aiq-dynamic.js')) return h; // already injected

  // head: responsive patch (only add what isn't already there)
  let head = '';
  if (!h.includes('responsive-patch.css')) head += '<link rel="stylesheet" href="responsive-patch.css">\n';
  if (!h.includes('responsive-patch.js')) head += '<script src="' + JS + 'responsive-patch.js"></script>\n';
  if (head) h = h.replace('</head>', head + '</head>');

  // expose page internals to the AIQ scripts
  if (h.includes(ANCHOR)) h = h.replace(ANCHOR, ANCHOR + GA);
  else console.warn('[aiq] Anchor not found — your page script differs from the one I was given; AIQ data will not render.');

  // body: AIQ scripts, skipping any already in the page (index.html already loads aiq-api.js)
  const tags = ['aiq-api.js', 'aiq-dynamic.js', 'aiq-dynamic-full.js']
    .filter(f => !h.includes(JS + f))
    .map(f => '<script src="' + JS + f + '"></script>')
    .join('\n');
  return h.replace('</body>', tags + '\n</body>');
};