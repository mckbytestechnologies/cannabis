/* Local test server (Node 18+, no dependencies).
   - Serves your site folder, and AUTO-INJECTS the responsive + AIQ code into index.html on the fly
     (you do not have to edit your HTML to test).
   - Proxies /aiq/* to the AIQ API and adds your key server-side (key never reaches the browser).
   Key: set AIQ_API_KEY, or create a file named .env next to this script containing:  AIQ_API_KEY=your-key
   Run: node aiq-proxy.js   ->  http://localhost:8787/        (API console: /aiq-test.html) */
const http = require('http'), fs = require('fs'), path = require('path');
try { fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split(/\r?\n/).forEach(l => { const m = l.match(/^\s*([A-Z_]+)\s*=\s*(.+?)\s*$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, ''); }); } catch (e) {}
const KEY = process.env.AIQ_API_KEY, UP = 'https://api.dispenseapp.com/2023-03', PORT = process.env.PORT || 8787;
if (!KEY) { console.error('Missing AIQ_API_KEY (env var or .env file).'); process.exit(1); }
console.log('AIQ key loaded: ' + KEY.slice(0, 4) + '…' + KEY.slice(-4) + ' (' + KEY.length + ' chars)' + (/\s|["']/.test(KEY) ? '  WARNING: key contains spaces or quotes' : ''));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.avif': 'image/avif', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.webp': 'image/webp' };
const inject = require('./aiq-inject.js');
http.createServer(async (req, res) => {
  try {
    if (req.url.startsWith('/aiq/')) {
      const chunks = []; for await (const c of req) chunks.push(c);
      const r = await fetch(UP + req.url.slice(4), {
        method: req.method,
        headers: { 'x-dispense-api-key': KEY, 'content-type': req.headers['content-type'] || 'application/json', accept: 'application/json' },
        body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks)
      });
      const buf = Buffer.from(await r.arrayBuffer());
      console.log(req.method, req.url, '->', r.status);
      res.writeHead(r.status, { 'content-type': r.headers.get('content-type') || 'application/json' });
      return res.end(buf);
    }
    let rel = decodeURIComponent(req.url.split('?')[0]); if (rel === '/') rel = '/index.html';
    const mm = rel.match(/^\/([a-z0-9-]+)-menu\.html$/i);
    if (mm && mm[1] !== 'menu' && fs.existsSync(path.join(__dirname, 'menu.html'))) {   // old store pages -> the one dynamic menu
      res.writeHead(302, { location: '/menu.html?store=' + mm[1].toLowerCase() }); return res.end();
    }
    const f = path.join(__dirname, path.normalize(rel).replace(/^(\.\.[\/\\])+/, ''));
    if (!f.startsWith(__dirname) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end('Not found: ' + rel); }
    const ext = path.extname(f).toLowerCase();
    res.writeHead(200, { 'content-type': types[ext] || 'application/octet-stream' });
    const base = path.basename(f);
    if (base === 'index.html') return res.end(inject(fs.readFileSync(f, 'utf8')));
    if (ext === '.html' && !/^(menu|aiq-test)\.html$/.test(base) && !/\.backup\.html$/.test(base)) {
      const h = fs.readFileSync(f, 'utf8');
      const dl = /id="(freshGrid|twChips)"/.test(h) ? '\n<script src="aiq-delivery.js"></script>' : '';
      return res.end(h.includes('aiq-site.js') ? h : h.replace('</body>', '<script src="aiq-api.js"></script>\n<script src="aiq-site.js"></script>' + dl + '\n</body>'));
    }
    fs.createReadStream(f).pipe(res);
  } catch (e) { res.writeHead(502); res.end(JSON.stringify({ error: e.message })); }
}).listen(PORT, () => console.log('Site: http://localhost:' + PORT + '/   |   API console: http://localhost:' + PORT + '/aiq-test.html'));
