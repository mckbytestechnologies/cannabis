/* Usage: node build-menus.js            -> rockland-menu.html, white-plains-menu.html, queens-menu.html become redirects to menu.html?store=...
          node build-menus.js bronx       -> bronx-menu.html (any slugs you pass)
   Old files are saved as *.backup.html first. menu.html is the one dynamic menu page for every store. */
const fs = require('fs');
const slugs = process.argv.length > 2 ? process.argv.slice(2) : ['rockland', 'white-plains', 'queens'];
slugs.forEach(s => {
  const f = s + '-menu.html', u = 'menu.html?store=' + s;
  if (fs.existsSync(f) && !fs.readFileSync(f, 'utf8').includes('http-equiv="refresh"')) fs.copyFileSync(f, f.replace('.html', '.backup.html'));
  fs.writeFileSync(f, `<!DOCTYPE html>\n<html lang="en"><head><meta charset="UTF-8"><title>Redirecting…</title><meta http-equiv="refresh" content="0;url=${u}"><script>location.replace(${JSON.stringify(u)}+location.hash)</script></head><body><a href="${u}">Continue to the menu</a></body></html>\n`);
  console.log('Wrote', f, '->', u);
});
