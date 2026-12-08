/* Usage: node build-pages.js  -> adds the AIQ site layer to every page except index.html, menu.html, *-menu.html, aiq-test.html.
   (index.html: node build-index.js).  Backups: <name>.backup.html. Run it once; it skips pages already updated. */
const fs = require('fs');
const skip = f => /^(index|menu|aiq-test)\.html$/.test(f) || /-menu\.html$/.test(f) || /\.backup\.html$/.test(f);
fs.readdirSync('.').filter(f => f.endsWith('.html') && !skip(f)).forEach(f => {
  const h = fs.readFileSync(f, 'utf8');
  if (!h.includes('</body>')) { console.log('skip', f); return; }
  const dl = /id="(freshGrid|twChips)"/.test(h) && !h.includes('aiq-delivery.js') ? '<script src="aiq-delivery.js"></script>\n' : '';
  const site = h.includes('aiq-site.js') ? '' : '<script src="aiq-api.js"></script>\n<script src="aiq-site.js"></script>\n';
  if (!dl && !site) { console.log('skip', f); return; }
  if (!fs.existsSync(f.replace('.html', '.backup.html'))) fs.copyFileSync(f, f.replace('.html', '.backup.html'));
  fs.writeFileSync(f, h.replace('</body>', site + dl + '</body>'));
  console.log('updated', f);
});
