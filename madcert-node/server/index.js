import 'dotenv/config';
import express from 'express';
import { parse } from 'csv-parse/sync';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb, TYPES } from './db.js';
import { certificatePng } from './image.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = process.env;
const PORT = env.PORT || 4000;
const BASE_URL = (env.BASE_URL || `http://localhost:${PORT}`).replace(/\/$/, '');
const PASSWORD = env.ADMIN_PASSWORD || '';
const site = {
  company: env.COMPANY || 'MAD Networks',
  website: env.WEBSITE || 'https://madnetworks.in',
  signatory_name: env.SIGNATORY_NAME || 'Authorised Signatory',
  signatory_title: env.SIGNATORY_TITLE || 'MAD Networks',
  base_url: BASE_URL,
  types: TYPES
};
const { db, find, add } = openDb(path.resolve(root, env.DATA_DIR || 'data'), env.ID_PREFIX || 'MN');

// ---- login: signed, expiring cookie (a restart logs the admin out) ----
const secret = randomBytes(32);
const sign = v => createHmac('sha256', secret).update(v).digest('hex');
const same = (a, b) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());
const cookieOpts = { httpOnly: true, sameSite: 'strict', secure: BASE_URL.startsWith('https'), path: '/' };
const isAdmin = req => {
  const [exp, mac] = (/(?:^|;\s*)admin=([^;]+)/.exec(req.headers.cookie || '')?.[1] || '').split('.');
  return Boolean(mac) && same(mac, sign(exp)) && Number(exp) > Date.now();
};
const fails = new Map();

const app = express();
app.disable('x-powered-by');
if (env.TRUST_PROXY) app.set('trust proxy', Number(env.TRUST_PROXY));
app.use((req, res, next) => {
  res.set({ 'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff' });
  next();
});

const api = express.Router();
api.use(express.json({ limit: '2mb' }));
api.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (req.method === 'POST' && req.get('X-Requested-With') !== 'madcert') return res.status(400).json({ error: 'Bad request' });
  next();
});

api.get('/me', (req, res) => res.json({ site, admin: isAdmin(req), locked: PASSWORD.length < 10 }));

api.get('/cert', (req, res) => { // public: never returns the email
  const c = find(req.query.id || '');
  if (!c) return res.status(404).json({ error: 'Certificate not found' });
  if (c.revoked) return res.status(410).json({ error: 'This certificate has been revoked' });
  const { email, revoked, created_at, ...cert } = c;
  res.json({ cert });
});

api.post('/login', (req, res) => {
  if (PASSWORD.length < 10) return res.status(403).json({ error: 'Set ADMIN_PASSWORD (10+ characters) in .env first.' });
  const now = Date.now();
  const recent = (fails.get(req.ip) || []).filter(t => now - t < 15 * 60e3);
  if (recent.length >= 5) return res.status(429).json({ error: 'Too many attempts. Wait 15 minutes.' });
  if (!same(String(req.body?.password ?? ''), PASSWORD)) {
    fails.set(req.ip, [...recent, now]);
    return res.status(401).json({ error: 'Wrong password.' });
  }
  const exp = String(now + 8 * 3600e3);
  res.cookie('admin', `${exp}.${sign(exp)}`, { ...cookieOpts, maxAge: 8 * 3600e3 }).json({ ok: true });
});

// Everything below needs an admin login.
api.use((req, res, next) => (isAdmin(req) ? next() : res.status(401).json({ error: 'Please log in.' })));

api.post('/logout', (req, res) => res.clearCookie('admin', cookieOpts).json({ ok: true }));

api.get('/list', (req, res) => {
  const q = `%${String(req.query.q || '').trim()}%`;
  res.json({ rows: db.prepare(`SELECT * FROM certificates WHERE name LIKE ? OR course LIKE ? OR id LIKE ? OR email LIKE ?
    ORDER BY created_at DESC LIMIT 200`).all(q, q, q, q) });
});

api.post('/create', (req, res) => {
  const { id, error } = add(req.body);
  if (error) return res.status(422).json({ error });
  res.json({ id, url: `${BASE_URL}/${id}` });
});

api.post('/toggle', (req, res) => {
  db.prepare('UPDATE certificates SET revoked = 1 - revoked WHERE id = ?').run(String(req.body?.id || ''));
  res.json({ ok: true });
});

api.post('/bulk', (req, res) => {
  let rows;
  try {
    rows = parse(String(req.body?.csv || ''), {
      bom: true, skip_empty_lines: true, relax_column_count: true,
      columns: head => {
        const names = head.map(h => h.trim().toLowerCase());
        if (!names.includes('name') || !names.includes('course')) throw new Error('header');
        return names;
      }
    });
  } catch {
    return res.status(422).json({ error: 'Invalid CSV. The first row must contain the columns name and course.' });
  }
  let made = 0;
  const errors = [];
  db.transaction(() => rows.forEach((row, i) => {
    const { error } = add(row);
    if (error) errors.push(`row ${i + 2}: ${error}`); else made++;
  }))();
  res.json({ made, errors });
});

api.get('/export', (req, res) => {
  const cell = v => {
    let s = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // stop spreadsheets running it as a formula
    return `"${s.replaceAll('"', '""')}"`;
  };
  const lines = [['certificate_no', 'name', 'email', 'course', 'type', 'issue_date', 'status', 'url']];
  for (const r of db.prepare('SELECT * FROM certificates ORDER BY created_at DESC').all())
    lines.push([r.id, r.name, r.email, r.course, r.type, r.issue_date, r.revoked ? 'revoked' : 'valid', `${BASE_URL}/${r.id}`]);
  res.attachment('certificates.csv').send('\ufeff' + lines.map(l => l.map(cell).join(',')).join('\r\n'));
});

api.use((req, res) => res.status(404).json({ error: 'Unknown request' }));
app.use('/api', api);

// The certificate as a picture: shown on the page, downloaded, and used by LinkedIn/WhatsApp previews
const imgDirs = [path.join(root, 'dist'), path.join(root, 'public')];
app.get('/img/:id.png', (req, res) => {
  const c = find(req.params.id);
  if (!c || c.revoked) return res.sendStatus(404);
  const png = certificatePng(c, site, `${BASE_URL}/${c.id}`, imgDirs);
  res.type('png').set('Cache-Control', 'public, max-age=300');
  if (req.query.download) res.attachment(`${c.name} - ${c.course}.png`.replace(/[^\w .-]+/g, ''));
  res.send(png);
});

// ---- React app (after "npm run build") ----
const dist = path.join(root, 'dist');
if (existsSync(dist)) {
  const html = readFileSync(path.join(dist, 'index.html'), 'utf8');
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  app.use(express.static(dist, { index: false }));
  app.use((req, res) => {
    if (req.method !== 'GET' || path.extname(req.path)) return res.sendStatus(404);
    const c = find(req.path.slice(1));
    if (!c || c.revoked) return res.send(html);
    // name and course in the preview when the link is shared
    const title = esc(`${c.name} - ${c.course}`);
    const meta = `<title>${title}</title><meta property="og:title" content="${title}">`
      + `<meta property="og:description" content="${esc(TYPES[c.type][0] + ' from ' + site.company)}">`
      + `<meta property="og:image" content="${esc(`${BASE_URL}/img/${c.id}.png`)}">`
      + `<meta property="og:image:width" content="1600"><meta property="og:image:height" content="1131">`
      + `<meta property="og:type" content="website"><meta name="twitter:card" content="summary_large_image">`
      + `<meta property="og:url" content="${esc(BASE_URL + '/' + c.id)}"><meta name="robots" content="noindex">`;
    res.send(html.replace(/<title>.*<\/title>/, () => meta));
  });
}

app.use((err, req, res, next) => {
  if (!err.status) console.error(err);
  res.status(err.status || 500).json({ error: err.status === 413 ? 'File is too large.' : 'Request failed.' });
});

app.listen(PORT, () => console.log(`Certificate server running on port ${PORT} (${BASE_URL})`));
