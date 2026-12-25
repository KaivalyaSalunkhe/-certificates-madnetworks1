import { Resvg } from '@resvg/resvg-js';
import qrcode from 'qrcode-generator';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const font = p => require.resolve(`@expo-google-fonts/${p}`);
const fontFiles = [
  'inter/400Regular/Inter_400Regular.ttf', 'inter/600SemiBold/Inter_600SemiBold.ttf', 'inter/700Bold/Inter_700Bold.ttf',
  'cormorant-garamond/700Bold/CormorantGaramond_700Bold.ttf',
  'noto-sans-devanagari/400Regular/NotoSansDevanagari_400Regular.ttf', 'noto-sans-devanagari/700Bold/NotoSansDevanagari_700Bold.ttf'
].map(font);

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const W = 1600, H = 1131, X = 200;

// Real logo.png / signature.png from the public folder, if present
const picture = (dirs, name) => {
  for (const d of dirs) {
    const f = path.join(d, name);
    if (existsSync(f)) return 'data:image/png;base64,' + readFileSync(f).toString('base64');
  }
  return null;
};

export function certificateSvg(c, site, url, dirs) {
  const [heading, line] = site.types[c.type];
  const date = new Date(c.issue_date + 'T00:00:00Z').toLocaleDateString('en-GB',
    { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const fit = (value, size, max) => Math.min(size, Math.floor(max / (Math.max([...value].length, 1) * 0.52)));
  const T = (value, y, size, attrs, max = 1180, x = X) =>
    `<text x="${x}" y="${y}" font-size="${fit(value, size, max)}" ${attrs}>${esc(value)}</text>`;
  const sans = 'font-family="Inter, Noto Sans Devanagari"';

  const q = qrcode(0, 'M'); q.addData(url); q.make();
  const n = q.getModuleCount(), cell = 130 / n;
  let qr = '';
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++)
    if (q.isDark(r, k)) qr += `<rect x="${(k * cell).toFixed(2)}" y="${(r * cell).toFixed(2)}" width="${(cell + 0.4).toFixed(2)}" height="${(cell + 0.4).toFixed(2)}"/>`;

  const logo = picture(dirs, 'logo.png'), sign = picture(dirs, 'signature.png');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f1030"/><stop offset="1" stop-color="#4f46e5"/></linearGradient></defs>
  <rect width="${W}" height="${H}" fill="#fff"/>
  <rect x="32" y="32" width="${W - 64}" height="${H - 64}" fill="none" stroke="#c9a24b" stroke-width="3"/>
  <rect x="44" y="44" width="${W - 88}" height="${H - 88}" fill="none" stroke="#c9a24b" stroke-width="1.5"/>
  <rect x="44" y="44" width="78" height="${H - 88}" fill="url(#g)"/>
  ${logo ? `<image href="${logo}" x="${X}" y="100" height="84" preserveAspectRatio="xMinYMid meet"/>`
         : T(site.company, 160, 46, `${sans} font-weight="700" fill="#0f1030"`)}
  ${T(heading.toUpperCase(), 292, 25, `${sans} font-weight="600" fill="#8a6a1f" letter-spacing="7"`)}
  ${T('This is to certify that', 372, 26, `${sans} fill="#555a75"`)}
  ${T(c.name, 475, 96, 'font-family="Cormorant Garamond, Noto Sans Devanagari" font-weight="700" fill="#0f1030"', 1250)}
  ${T(line, 548, 26, `${sans} fill="#555a75"`)}
  ${T(c.course, 622, 44, `${sans} font-weight="600" fill="#14162b"`, 1200)}
  ${T(`Issued on ${date}` + (c.hours ? `  |  Duration: ${c.hours}` : ''), 700, 24, `${sans} fill="#555a75"`)}
  ${sign ? `<image href="${sign}" x="${X}" y="855" height="80" width="300" preserveAspectRatio="xMinYMax meet"/>` : ''}
  <line x1="${X}" y1="950" x2="${X + 330}" y2="950" stroke="#14162b" stroke-width="1.5"/>
  ${T(site.signatory_name, 985, 26, `${sans} font-weight="700" fill="#14162b"`, 330)}
  ${T(site.signatory_title, 1018, 22, `${sans} fill="#555a75"`, 330)}
  ${T(`Certificate no: ${c.id}`, 975, 22, `${sans} font-weight="600" fill="#555a75"`, 560, 1060)
     .replace('<text', '<text text-anchor="end"').replace(/x="1060"/, 'x="1370"')}
  ${T(`Certificate URL: ${url}`, 1012, 19, `${sans} fill="#555a75"`, 560, 1370)
     .replace('<text', '<text text-anchor="end"')}
  <g transform="translate(1390 885)" fill="#000">${qr}</g>
</svg>`;
}

export function certificatePng(c, site, url, dirs) {
  return new Resvg(certificateSvg(c, site, url, dirs), {
    font: { fontFiles, loadSystemFonts: false, defaultFontFamily: 'Inter' }
  }).render().asPng();
}
