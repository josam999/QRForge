// QRForge test harness.
//
// It does not look at a screenshot. For every case it builds the payload with
// the same code the page uses, renders the same pixels the page renders,
// writes them to a real PNG, reads the PNG back, decodes it with jsQR, and
// checks the decoded text is byte-for-byte what was typed in.
//
//   npm install
//   npm test

import jsQR from 'jsqr';
import { buildPayload, generateMatrix, renderRGBA, buildSVG } from './qr-core.js';
import { encodePNG, decodePNG } from './png-encode.js';

const utf8 = new TextDecoder('utf-8');

const CASES = [
  { name: 'link', type: 'link', data: { url: 'https://josam999.github.io/QRForge/' } },
  { name: 'text (Arabic)', type: 'text', data: { text: 'مرحبا بيك في QRForge — كود عربي بيتقرا صح على أي ماسح.' } },
  {
    name: 'text (mixed, 3 lines)', type: 'text',
    data: { text: 'QRForge v1.0\nمولّد QR مجاني\nworks offline — أوفلاين' }
  },
  {
    name: 'wifi', type: 'wifi',
    data: { ssid: 'Cafe القاهرة', password: 'P@ssw0rd;1', encryption: 'WPA', hidden: true }
  },
  {
    name: 'wifi (no password)', type: 'wifi',
    data: { ssid: 'Guest-Net', encryption: 'nopass' }
  },
  {
    name: 'vcard', type: 'vcard',
    data: {
      fullname: 'يوسف سامي', phone: '+201114007566', email: 'ofasamy001@gmail.com',
      org: 'Forge Tools', title: 'Data Analyst', website: 'https://josam999.github.io/',
      address: 'القاهرة، مصر', note: 'بيشتغل على أدوات مجانية في المتصفح.'
    }
  },
  {
    name: 'whatsapp', type: 'whatsapp',
    data: { phone: '+20 111 400 7566', message: 'أهلاً، عايز أستفسر عن المنيو' }
  },
  {
    name: 'email', type: 'email',
    data: { to: 'ofasamy001@gmail.com', subject: 'استفسار عن الأسعار', body: 'السلام عليكم،\nممكن أعرف أسعار المنيو؟' }
  },
  {
    name: 'sms', type: 'sms',
    data: { phone: '+201114007566', message: 'الحجز اتأكد الساعة ٨' }
  },
  { name: 'phone', type: 'phone', data: { phone: '+20 111 400 7566' } },
  {
    name: 'location', type: 'location',
    data: { lat: '30.0444', lng: '31.2357', label: 'وسط البلد، القاهرة' }
  },
  {
    name: 'event', type: 'event',
    data: {
      title: 'اجتماع المنيو', start: '2026-12-20T19:00', end: '2026-12-20T20:30',
      location: 'مقهى النيل', description: 'مراجعة أسعار المنيو الجديد'
    }
  }
];

// A synthetic centre logo: blue disc, white ring, transparent corners.
function makeLogo(size) {
  const data = new Uint8ClampedArray(size * size * 4);
  const c = (size - 1) / 2;
  const r = size * 0.46;
  const ring = size * 0.36;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x - c, y - c);
      const o = (y * size + x) * 4;
      if (d <= r) {
        const white = d > ring && d <= r;
        data[o] = white ? 255 : 27;
        data[o + 1] = white ? 255 : 92;
        data[o + 2] = white ? 255 : 255;
        data[o + 3] = 255;
      }
    }
  }
  return { width: size, height: size, data };
}

const LOGO = makeLogo(96);

function decodeCase(payload, { ecc = 'M', size = 512, quiet = 4, logo = null, ratio = 0.22, shape = 'circle', plate = true } = {}) {
  const matrix = generateMatrix(payload, ecc);
  const img = renderRGBA({
    count: matrix.count, modules: matrix.modules, size, quiet,
    fg: '#000000', bg: '#ffffff', logo, logoRatio: ratio, logoShape: shape, logoPlate: plate
  });
  const png = encodePNG(img.width, img.height, img.data);
  const back = decodePNG(png);
  const found = jsQR(back.data, back.width, back.height, { inversionAttempts: 'dontInvert' });
  const decoded = found && found.binaryData ? utf8.decode(new Uint8Array(found.binaryData)) : null;
  return {
    ok: decoded === payload,
    decoded,
    modules: matrix.count,
    version: matrix.version,
    bytes: png.length
  };
}

const rows = [];
let failed = 0;

function check(label, payload, opts) {
  const r = decodeCase(payload, opts);
  if (!r.ok) failed++;
  rows.push({
    label,
    size: String(opts.size || 512),
    ecc: opts.ecc || 'M',
    logo: opts.logo ? opts.shape + ' ' + Math.round((opts.ratio || 0.22) * 100) + '%' + (opts.plate === false ? ' no plate' : '') : '—',
    modules: String(r.modules),
    bytes: String(r.bytes),
    result: r.ok ? 'PASS' : 'FAIL',
    detail: r.ok ? '' : 'decoded: ' + JSON.stringify(r.decoded)
  });
}

// 1. every ready-made type, at the default 512px
for (const c of CASES) {
  const payload = buildPayload(c.type, c.data);
  check(c.name, payload, { size: 512, ecc: 'M' });
}

// 2. every type again at the smallest PNG size the app offers
for (const c of CASES) {
  const payload = buildPayload(c.type, c.data);
  check(c.name + ' @ smallest', payload, { size: 256, ecc: 'M' });
}

// 3. the logo, at the sizes and settings the UI allows.
// The slider stops at 35%, so 35% is the case that has to hold everywhere.
const CEIL = { circle: 0.30, square: 0.20 };
const DEFAULT_RATIO = 0.18;
const SMALL_PAYLOADS = [
  ['link', buildPayload('link', CASES[0].data)],
  ['wifi open', buildPayload('wifi', CASES[4].data)],
  ['phone', buildPayload('phone', CASES[9].data)],
  ['vcard', buildPayload('vcard', CASES[5].data)],
  ['event', buildPayload('event', CASES[11].data)],
  ['arabic', buildPayload('text', CASES[1].data)]
];

for (const shape of ['circle', 'square']) {
  // 3a. the default size, smallest and largest output
  for (const size of [256, 512, 1024]) {
    check('logo default ' + shape + ' @ ' + size, SMALL_PAYLOADS[0][1],
      { size, ecc: 'H', logo: LOGO, ratio: DEFAULT_RATIO, shape });
    check('logo default ' + shape + ' vcard @ ' + size, SMALL_PAYLOADS[3][1],
      { size, ecc: 'H', logo: LOGO, ratio: DEFAULT_RATIO, shape });
  }

  // 3b. the ceiling, every payload, every size the slider can meet
  for (const size of [256, 512, 1024]) {
    for (const [name, payload] of SMALL_PAYLOADS) {
      check('logo ceiling ' + shape + ' ' + name + ' @ ' + size, payload,
        { size, ecc: 'H', logo: LOGO, ratio: CEIL[shape], shape });
    }
  }

  // 3c. the ceiling at the largest size
  for (const [name, payload] of [SMALL_PAYLOADS[0], SMALL_PAYLOADS[3]]) {
    check('logo ceiling ' + shape + ' ' + name + ' @ 2048', payload,
      { size: 2048, ecc: 'H', logo: LOGO, ratio: CEIL[shape], shape });
  }

  // 3d. plate off, at both ends
  for (const size of [256, 1024]) {
    for (const [name, payload] of [SMALL_PAYLOADS[0], SMALL_PAYLOADS[3]]) {
      check('logo no plate ' + shape + ' ' + name + ' @ ' + size, payload,
        { size, ecc: 'H', logo: LOGO, ratio: CEIL[shape], shape, plate: false });
    }
  }
}

// 3f. the binding case the ceiling is derived from: the smallest code a QR can
// be (version 1, 21 modules) at the ceiling of each shape, every size.
const tiniest = buildPayload('text', { text: 'a' });
for (const shape of ['circle', 'square']) {
  for (const size of [256, 384, 512, 768, 1024, 2048]) {
    check('smallest code ' + shape + ' @ ceiling ' + size, tiniest,
      { size, ecc: 'H', logo: LOGO, ratio: CEIL[shape], shape });
  }
}

// 3e. the SVG carries the logo, with the plate when it is on
const svgMatrix = generateMatrix(SMALL_PAYLOADS[0][1], 'H');
const svgWith = buildSVG({
  count: svgMatrix.count, modules: svgMatrix.modules, quiet: 4, fg: '#000000', bg: '#ffffff',
  logoDataUrl: 'data:image/png;base64,AAAA', logoRatio: 0.30, logoShape: 'circle', logoPlate: true
});
const svgWithout = buildSVG({
  count: svgMatrix.count, modules: svgMatrix.modules, quiet: 4, fg: '#000000', bg: '#ffffff',
  logoDataUrl: 'data:image/png;base64,AAAA', logoRatio: 0.30, logoShape: 'circle', logoPlate: false
});
rows.push({
  label: 'svg has logo image', size: '—', ecc: 'H', logo: 'circle 30%', modules: String(svgMatrix.count),
  bytes: String(svgWith.length), result: svgWith.includes('<image') && svgWith.includes('clipPath') ? 'PASS' : 'FAIL',
  detail: svgWith.includes('<image') ? '' : 'no <image> element'
});
if (!(svgWith.includes('<image') && svgWith.includes('clipPath'))) failed++;
rows.push({
  label: 'svg plate follows the toggle', size: '—', ecc: 'H', logo: 'circle 30% no plate', modules: String(svgMatrix.count),
  bytes: String(svgWithout.length),
  result: (svgWithout.match(/<circle cx/g) || []).length === 1 ? 'PASS' : 'FAIL',
  detail: ''
});
if ((svgWithout.match(/<circle cx/g) || []).length !== 1) failed++;

// 4. every correction level, and the quiet zone at both ends of the slider
for (const ecc of ['L', 'M', 'Q', 'H']) {
  check('link ecc ' + ecc, buildPayload('link', CASES[0].data), { size: 512, ecc });
}
check('link quiet 0', buildPayload('link', CASES[0].data), { size: 512, quiet: 0 });
check('link quiet 10', buildPayload('link', CASES[0].data), { size: 512, quiet: 10 });

// 5. a long Arabic text payload — the worst case for byte mode
const longArabic = ('ده نص عربي طويل عشان نتأكد إن الكود بيتقرا مع بيانات كتير. ').repeat(6).trim();
check('long Arabic text', buildPayload('text', { text: longArabic }), { size: 768, ecc: 'M' });

// 6. a dense vCard at the smallest size — version 10+ territory
check('dense vcard @ smallest', buildPayload('vcard', CASES[5].data), { size: 256, ecc: 'M' });

const cols = ['label', 'size', 'ecc', 'logo', 'modules', 'bytes', 'result'];
const widths = cols.map((c) => Math.max(c.length, ...rows.map((r) => String(r[c]).length)));
const line = (vals) => vals.map((v, i) => String(v).padEnd(widths[i])).join('  ');

console.log('');
console.log(line(cols.map((c) => c.toUpperCase())));
console.log(widths.map((w) => '-'.repeat(w)).join('  '));
for (const r of rows) console.log(line(cols.map((c) => r[c])));
console.log('');
console.log(rows.length + ' checks, ' + (rows.length - failed) + ' passed, ' + failed + ' failed');
const bad = rows.filter((r) => r.result === 'FAIL');
if (bad.length) {
  for (const r of bad) console.log('  FAILED: ' + r.label + ' — ' + r.detail);
  process.exit(1);
}
console.log('Decoded payload equals the input on every case.');
