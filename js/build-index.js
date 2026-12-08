/* Usage: node build-index.js   -> backs up index.html to index.backup.html and updates index.html in place */
const fs = require('fs'), inject = require('./aiq-inject.js');
if (!fs.existsSync('index.html')) { console.error('index.html not found in this folder.'); process.exit(1); }
const h = fs.readFileSync('index.html', 'utf8');
if (h.includes('aiq-dynamic.js')) { console.log('index.html already updated.'); process.exit(0); }
fs.writeFileSync('index.backup.html', h); fs.writeFileSync('index.html', inject(h)); console.log('Updated index.html (backup: index.backup.html)');
