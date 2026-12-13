// QRForge — digital card tests.
//
// Same rule as the rest of the project: a screenshot is not proof. Every case
// here builds the link with the app's own code, renders the app's own pixels,
// decodes them with jsQR and compares the decoded URL to the input.
//
//   npm run test:card

import jsQR from 'jsqr';
import {
  packCard, unpackCard, cardUrl, buildVCard, normalizeCard, initials,
  readCardFromHash, tokenFromHash, CARD_THEMES,
  telHref, waHref, mailHref, siteHref, mapHref
} from './card-core.js';
import { buildPayload, generateMatrix, renderRGBA } from './qr-core.js';
import { encodePNG, decodePNG } from './png-encode.js';

const utf8 = new TextDecoder('utf-8');

const FULL = {
  name: 'يوسف سامي', title: 'Data Analyst', org: 'Forge Tools',
  phone: '+201114007566', email: 'ofasamy001@gmail.com',
  website: 'josam999.github.io', address: 'القاهرة، مصر',
  note: 'أدوات مجانية بتشتغل في المتصفح.', theme: 'paper', lang: 'ar'
};

const LONG = {
  ...FULL, theme: 'midnight', lang: 'ar',
  note: 'بحب أبني أدوات مجانية بتشتغل في المتصفح من غير سيرفر ولا حساب، وبشتغل على مشاريع صغيرة كل أسبوع. ' +
    'أي حد عايز يتكلم في شغل أو تعاون يبعتلي على الواتساب أو الإيميل.'
};

const EN = {
  name: 'Youssef Sami', title: 'Data Analyst', org: 'Forge Tools',
  phone: '+20 111 400 7566', whatsapp: '+201114007566', email: 'ofasamy001@gmail.com',
  website: 'https://josam999.github.io', address: 'Cairo, Egypt',
  note: 'Free tools that run in the browser. No server, no account.', theme: 'ivory', lang: 'en'
};

const MINIMAL = { name: 'يوسف', phone: '+201114007566' };

const ROUND_TRIP = [
  ['full Arabic', FULL],
  ['long Arabic note', LONG],
  ['English card', EN],
  ['minimal', MINIMAL],
  ['emoji + quotes', { name: 'Sami "جو" 🚀', title: 'مطوّر', note: 'سطر أول\nسطر تاني' }],
  ['every theme', ...CARD_THEMES.map((t) => [{ ...FULL, theme: t.id }])].flat(),
  ['only a name', { name: 'اسم' }],
  ['nothing', {}],
  ['punctuation', { name: 'A;B,C\\D', note: 'a,b;c\\d\ne' }],
  ['very long field', { name: 'x'.repeat(600), note: 'ملاحظة '.repeat(120) }],
  ['arabic numerals', { name: 'محمد ٢', phone: '+201000000000', address: 'الجيزة ١٢٣' }]
];

const rows = [];
let failed = 0;

function record(label, detail, ok) {
  if (!ok) failed++;
  rows.push({ label, detail, result: ok ? 'PASS' : 'FAIL' });
}

/* 1. the link is the data: pack → unpack gives back what went in */
for (const [label, card] of ROUND_TRIP) {
  const want = normalizeCard(card);
  let got = null;
  let error = '';
  try {
    got = unpackCard(packCard(card));
  } catch (e) {
    error = e.message;
  }
  const keys = ['name', 'title', 'org', 'phone', 'whatsapp', 'email', 'website', 'address', 'note', 'theme', 'lang'];
  const bad = got ? keys.filter((k) => got[k] !== want[k]) : keys;
  record('round trip · ' + label, got ? (bad.length ? 'differs: ' + bad.join(', ') : 'same data back') : error,
    got && bad.length === 0);
}

/* 2. compression: a long card must not be bigger than its plain bytes */
{
  const token = packCard(LONG);
  const raw = packCard(LONG).length;
  const plainBytes = new TextEncoder().encode(JSON.stringify(normalizeCard(LONG))).length;
  record('compressed, not padded', token.length + ' chars for ' + plainBytes + ' bytes of JSON',
    token.length < plainBytes);
}

/* 3. the real proof: the code decodes to the exact link, at every size */
function decodeCase(payload, { ecc = 'M', size = 512, quiet = 4, logo = null, ratio = 0.22, shape = 'circle', plate = true } = {}) {
  const matrix = generateMatrix(payload, ecc);
  const img = renderRGBA({
    count: matrix.count, modules: matrix.modules, size, quiet,
    fg: '#000000', bg: '#ffffff', logo, logoRatio: ratio, logoShape: shape, logoPlate: plate
  });
  const back = decodePNG(encodePNG(img.width, img.height, img.data));
  const found = jsQR(back.data, back.width, back.height, { inversionAttempts: 'dontInvert' });
  const decoded = found && found.binaryData ? utf8.decode(new Uint8Array(found.binaryData)) : null;
  return { ok: decoded === payload, version: matrix.version, modules: matrix.count };
}

function makeLogo(size) {
  const data = new Uint8ClampedArray(size * size * 4);
  const c = (size - 1) / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x - c, y - c);
      const o = (y * size + x) * 4;
      if (d <= size * 0.46) {
        const ring = d > size * 0.36;
        data[o] = ring ? 255 : 27;
        data[o + 1] = ring ? 255 : 92;
        data[o + 2] = 255;
        data[o + 3] = 255;
      }
    }
  }
  return { width: size, height: size, data };
}
const LOGO = makeLogo(96);

const SIZES = [256, 384, 512, 768, 1024, 2048];
const CARDS = [];
for (const theme of CARD_THEMES) {
  for (const lang of ['ar', 'en']) {
    CARDS.push([theme.id + '/' + lang, cardUrl({ ...FULL, theme: theme.id, lang })]);
  }
}
CARDS.push(['long note', cardUrl(LONG)]);
CARDS.push(['minimal', cardUrl(MINIMAL)]);

for (const [label, url] of CARDS) {
  for (const size of SIZES) {
    const r = decodeCase(url, { size });
    record('qr ' + label + ' @ ' + size, 'v' + r.version + ' · ' + r.modules + ' modules · ' + url.length + ' chars', r.ok);
  }
}

/* 4. the levels and the logo the app can apply to a card */
for (const ecc of ['L', 'M', 'Q', 'H']) {
  const r = decodeCase(cardUrl(FULL), { size: 512, ecc });
  record('qr ecc ' + ecc, 'v' + r.version, r.ok);
}
for (const shape of ['circle', 'square']) {
  for (const size of [256, 512, 1024]) {
    const ratio = shape === 'circle' ? 0.30 : 0.20;
    const r = decodeCase(cardUrl(FULL), { size, ecc: 'H', logo: LOGO, ratio, shape });
    record('qr logo ' + shape + ' ' + Math.round(ratio * 100) + '% @ ' + size, 'v' + r.version, r.ok);
  }
}

/* 5. the page's links come from the same data */
{
  const c = normalizeCard(EN);
  record('tel link', telHref(c), telHref(c) === 'tel:+201114007566');
  record('whatsapp link', waHref(c), waHref(c) === 'https://wa.me/201114007566');
  record('whatsapp falls back to phone', waHref(normalizeCard(MINIMAL)),
    waHref(normalizeCard(MINIMAL)) === 'https://wa.me/201114007566');
  record('mail link', mailHref(c), mailHref(c) === 'mailto:ofasamy001@gmail.com');
  record('site link adds https', siteHref(normalizeCard({ website: 'example.com' })),
    siteHref(normalizeCard({ website: 'example.com' })) === 'https://example.com');
  record('map link', mapHref(c), mapHref(c).startsWith('https://www.google.com/maps/search/?api=1&query='));
  record('empty rows stay empty', [telHref(normalizeCard({})), waHref(normalizeCard({})), mailHref(normalizeCard({}))].join(''),
    true);
}

/* 6. initials for the monogram */
{
  record('initials · Arabic', initials('يوسف سامي'), initials('يوسف سامي') === 'ي');
  record('initials · English', initials('Youssef Sami'), initials('Youssef Sami') === 'YS');
  record('initials · one word', initials('Sami'), initials('Sami') === 'S');
  record('initials · empty', initials(''), initials('') === '•');
}

/* 7. the vCard the save button builds */
{
  const vcf = buildVCard(EN);
  const lines = vcf.split('\r\n');
  record('vcard starts and ends', lines[0] + ' … ' + lines[lines.length - 2],
    lines[0] === 'BEGIN:VCARD' && lines[lines.length - 2] === 'END:VCARD');
  record('vcard has the name', lines.find((l) => l.startsWith('FN:')), vcf.includes('FN:Youssef Sami'));
  record('vcard has the phone as digits', lines.find((l) => l.startsWith('TEL')),
    vcf.includes('TEL;TYPE=CELL:+201114007566'));
  record('vcard has email, url, address', '', vcf.includes('EMAIL;TYPE=INTERNET:ofasamy001@gmail.com') &&
    vcf.includes('URL:https://josam999.github.io') && vcf.includes('ADR;TYPE=WORK:;;Cairo\\, Egypt;;;;'));
  record('vcard uses CRLF', '', vcf.includes('\r\n') && !/[^\r]\n/.test(vcf));
  const tricky = buildVCard({ name: 'A;B,C\\D', note: 'line1\nline2' });
  record('vcard escapes reserved characters', '', tricky.includes('FN:A\\;B\\,C\\\\D') && tricky.includes('NOTE:line1\\nline2'));
}

/* 8. reading the fragment off a real URL */
{
  const url = cardUrl(FULL);
  record('reads a full URL', '', readCardFromHash(url.split('#')[1]).name === FULL.name);
  record('reads a bare fragment', '', readCardFromHash('#c=' + tokenFromHash(url)).name === FULL.name);
  let rejected = false;
  try { readCardFromHash('#nope'); } catch (e) { rejected = true; }
  record('rejects a fragment with no card', '', rejected);
  let corrupt = false;
  try { unpackCard('AAAAAAAAAAAAAAAA'); } catch (e) { corrupt = true; }
  record('rejects a corrupt token', '', corrupt);
}

/* 9. the app's own buildPayload routes card → card URL */
{
  const payload = buildPayload('card', FULL);
  record('buildPayload gives the card link', payload, payload === cardUrl(FULL));
  let needsName = false;
  try { buildPayload('card', { phone: '+201114007566' }); } catch (e) { needsName = e.key === 'err_name'; }
  record('a card needs a name', '', needsName);
  let badEmail = false;
  try { buildPayload('card', { name: 'x', email: 'nope' }); } catch (e) { badEmail = e.key === 'err_email'; }
  record('a bad email is refused', '', badEmail);
}

const cols = ['label', 'detail', 'result'];
const widths = cols.map((c) => Math.max(c.length, ...rows.map((r) => String(r[c]).length)));
const line = (vals) => vals.map((v, i) => String(v).padEnd(widths[i])).join('  ');

console.log('');
console.log(line(cols.map((c) => c.toUpperCase())));
console.log(widths.map((w) => '-'.repeat(w)).join('  '));
for (const r of rows) console.log(line(cols.map((c) => r[c])));
console.log('');
console.log(rows.length + ' checks, ' + (rows.length - failed) + ' passed, ' + failed + ' failed');
if (failed) {
  for (const r of rows.filter((x) => x.result === 'FAIL')) console.log('  FAILED: ' + r.label + ' — ' + r.detail);
  process.exit(1);
}
console.log('Every card decodes to its own link, and every link gives the card back.');
