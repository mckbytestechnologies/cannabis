GENERAL ADMISSION + AIQ API (local test package)

1. Copy YOUR site into this folder (next to aiq-proxy.js): all your .html pages and the assest/ folder.
2. Rename .env.example to .env and put your NEW AIQ Ecommerce key in it:   AIQ_API_KEY=xxxxxxxx-...
3. Run  node aiq-proxy.js   (Node 18+), open  http://localhost:8787/
   API console: http://localhost:8787/aiq-test.html

HOW THE PAGES ARE CONNECTED
- menu.html                : your dynamic menu (one page for every store: menu.html?store=rockland | white-plains | queens). Untouched.
- rockland-menu.html, white-plains-menu.html, queens-menu.html : redirect to menu.html?store=...
- index.html               : AIQ layer added on the fly (stores, products, categories, featured product, checkout)
- every other page         : site layer (aiq-site.js): remembers the store, shows it on the header button,
                             fixes old store links, fills data-aiq-field elements from the live venue record.

The proxy does all of this automatically while serving. To WRITE it into the files (needed for real hosting):
   node build-menus.js   (3 store pages -> redirects, backups kept)
   node build-index.js   (index.html)
   node build-pages.js   (all other pages)

Never put the API key in HTML/JS. For a live website run aiq-proxy.js on your server.
Always open via http://localhost:8787 - not by double-clicking the HTML files.
