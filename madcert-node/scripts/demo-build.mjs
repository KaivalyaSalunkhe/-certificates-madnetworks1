// After the React build: create a picture and a share-preview page for every demo certificate.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { DEMO_CERTS, DEMO_SITE } from '../src/demoData.js';
import { TYPES } from '../server/db.js';
import { certificatePng } from '../server/image.js';

// `npm run build` also runs this; do nothing unless we are on Netlify
if (process.argv.includes('--netlify-only') && process.env.NETLIFY !== 'true') process.exit(0);

const base = (process.env.DEMO_URL || process.env.URL || 'http://localhost:8888').replace(/\/$/, '');
const site = { ...DEMO_SITE, base_url: base, types: TYPES };
const html = readFileSync('dist/index.html', 'utf8');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
mkdirSync('dist/img', { recursive: true });

for (const c of DEMO_CERTS) {
  const url = `${base}/${c.id}`;
  writeFileSync(`dist/img/${c.id}.png`, certificatePng(c, site, url, ['dist', 'public']));
  const title = esc(`${c.name} - ${c.course}`);
  const meta = `<title>${title}</title><meta property="og:title" content="${title}">`
    + `<meta property="og:description" content="${esc(TYPES[c.type][0] + ' from ' + site.company)}">`
    + `<meta property="og:image" content="${base}/img/${c.id}.png"><meta property="og:image:width" content="1600"><meta property="og:image:height" content="1131">`
    + `<meta property="og:type" content="website"><meta name="twitter:card" content="summary_large_image"><meta property="og:url" content="${url}">`;
  mkdirSync(`dist/${c.id}`, { recursive: true });
  writeFileSync(`dist/${c.id}/index.html`, html.replace(/<title>.*<\/title>/, () => meta));
}
writeFileSync('dist/_redirects', '/*  /index.html  200\n');
console.log(`Demo built for ${base}`);
