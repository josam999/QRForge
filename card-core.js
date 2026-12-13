// QRForge — the digital card's data, packed into the link itself.
//
// A card is a version byte, a theme + language byte, then one length-prefixed
// UTF-8 field per value. That buffer is compressed with a small LZSS pass and
// base64url-encoded into the URL fragment, so the page needs no server and no
// database: the data is in the link the QR carries.
//
// This file is shared by the page (app.js), the card page (card.js) and the
// tests (test-card.mjs), so the encoder and decoder are the same code that
// gets tested.

export const CARD_BASE = 'https://josam999.github.io/QRForge/card.html';
export const CARD_VERSION = 1;

// The three looks. The id is what travels in the link; card.css owns the real
// palette, and the swatches here are only for the generator's picker.
export const CARD_THEMES = [
  { id: 'paper', key: 'th_paper', bg: '#f4f1ea', surface: '#fffdf9', accent: '#1b5cff' },
  { id: 'midnight', key: 'th_midnight', bg: '#0b1220', surface: '#141d30', accent: '#5b9bff' },
  { id: 'ivory', key: 'th_ivory', bg: '#f2ead9', surface: '#fffaf0', accent: '#0f6b5c' }
];

// Fixed order: the decoder reads them in this order, so the link never stores
// a field name.
export const CARD_FIELDS = [
  'name', 'title', 'org', 'phone', 'whatsapp', 'email', 'website', 'address', 'note'
];

// A guard for the decoder: a link longer than this is not a card.
const MAX_PLAIN = 8192;

const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8');

const trim = (v) => String(v == null ? '' : v).trim();

function withScheme(url) {
  const v = trim(url);
  if (!v) return '';
  if (/^[a-z][a-z0-9+.-]*:/i.test(v)) return v;
  if (/^\/\//.test(v)) return 'https:' + v;
  return 'https://' + v;
}

export function normalizeCard(input) {
  const d = input || {};
  const card = {};
  CARD_FIELDS.forEach((k) => { card[k] = trim(d[k]); });
  card.website = withScheme(card.website);
  card.email = card.email.replace(/^mailto:/i, '');
  card.phone = card.phone.replace(/^tel:/i, '');
  card.whatsapp = card.whatsapp.replace(/^tel:/i, '');
  card.theme = CARD_THEMES.some((t) => t.id === d.theme) ? d.theme : CARD_THEMES[0].id;
  card.lang = d.lang === 'en' ? 'en' : 'ar';
  return card;
}

/* ---------------- links the page builds from the same data ---------------- */

export const telHref = (card) => (card.phone ? 'tel:' + card.phone.replace(/[^\d+]/g, '') : '');
export const waHref = (card) => {
  const num = (card.whatsapp || card.phone).replace(/[^\d]/g, '');
  return num ? 'https://wa.me/' + num : '';
};
export const mailHref = (card) => (card.email ? 'mailto:' + card.email : '');
export const siteHref = (card) => card.website || '';
export const mapHref = (card) => (card.address
  ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(card.address)
  : '');

export function initials(name) {
  const full = trim(name);
  const parts = full.split(/\s+/).filter(Boolean);
  if (!parts.length) return '•';
  // Two Latin initials read as a monogram. Arabic letters join into a word, so
  // there the first letter alone is the clean mark.
  const latin = /^[A-Za-z\s.'’-]+$/.test(full);
  const first = Array.from(parts[0])[0] || '';
  if (!latin) return first.toUpperCase();
  const second = parts.length > 1 ? (Array.from(parts[parts.length - 1])[0] || '') : '';
  return (first + second).toUpperCase();
}

/* ---------------- vCard, built in the browser ---------------- */

const vcardEsc = (s) => String(s).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n')
  .replace(/;/g, '\\;').replace(/,/g, '\\,');

export function buildVCard(input) {
  const card = normalizeCard(input);
  const name = card.name || 'Contact';
  const parts = name.split(/\s+/);
  const last = parts.length > 1 ? parts.pop() : '';
  const first = parts.join(' ');
  const lines = ['BEGIN:VCARD', 'VERSION:3.0'];
  lines.push('N:' + vcardEsc(last) + ';' + vcardEsc(first) + ';;;');
  lines.push('FN:' + vcardEsc(name));
  if (card.org) lines.push('ORG:' + vcardEsc(card.org));
  if (card.title) lines.push('TITLE:' + vcardEsc(card.title));
  if (card.phone) lines.push('TEL;TYPE=CELL:' + card.phone.replace(/[^\d+]/g, ''));
  if (card.email) lines.push('EMAIL;TYPE=INTERNET:' + card.email);
  if (card.website) lines.push('URL:' + card.website);
  if (card.address) lines.push('ADR;TYPE=WORK:;;' + vcardEsc(card.address) + ';;;;');
  if (card.note) lines.push('NOTE:' + vcardEsc(card.note));
  lines.push('END:VCARD');
  return lines.join('\r\n') + '\r\n';
}

/* ---------------- LZSS: short matches, 4 KB window ---------------- */

const MIN_MATCH = 3;
const MAX_MATCH = 18;
const WINDOW = 4096;

export function lzCompress(src) {
  const out = [];
  const n = src.length;
  let i = 0;
  let flags = 0;
  let flagAt = -1;
  let room = 0;

  while (i < n) {
    if (room === 0) {
      flagAt = out.length;
      out.push(0);
      flags = 0;
      room = 8;
    }
    let bestLen = 0;
    let bestOff = 0;
    const from = Math.max(0, i - WINDOW);
    for (let j = i - 1; j >= from; j--) {
      let len = 0;
      while (len < MAX_MATCH && i + len < n && src[j + len] === src[i + len]) len++;
      if (len > bestLen) {
        bestLen = len;
        bestOff = i - j;
        if (len === MAX_MATCH) break;
      }
    }
    if (bestLen >= MIN_MATCH) {
      out.push((bestOff >> 4) & 0xff);
      out.push(((bestOff & 0x0f) << 4) | (bestLen - MIN_MATCH));
      i += bestLen;
    } else {
      flags |= 1 << (room - 1);
      out.push(src[i]);
      i += 1;
    }
    room -= 1;
    out[flagAt] = flags;
  }
  return out;
}

export function lzDecompress(src, limit) {
  const out = [];
  let i = 0;
  while (i < src.length) {
    const flags = src[i++];
    for (let bit = 7; bit >= 0 && i < src.length; bit--) {
      if (flags & (1 << bit)) {
        out.push(src[i++]);
      } else {
        if (i + 1 >= src.length) return out;
        const b1 = src[i++];
        const b2 = src[i++];
        const off = (b1 << 4) | (b2 >> 4);
        const len = (b2 & 0x0f) + MIN_MATCH;
        if (!off || off > out.length) throw new Error('card: bad match');
        const start = out.length - off;
        for (let k = 0; k < len; k++) out.push(out[start + k]);
      }
      if (out.length > limit) throw new Error('card: too large');
    }
  }
  return out;
}

/* ---------------- base64url, no padding ---------------- */

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

export function toBase64Url(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const n = (a << 16) | (b << 8) | c;
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63];
    if (i + 1 < bytes.length) out += B64[(n >> 6) & 63];
    if (i + 2 < bytes.length) out += B64[n & 63];
  }
  return out;
}

export function fromBase64Url(str) {
  const clean = String(str || '').replace(/[^A-Za-z0-9\-_]/g, '');
  const out = [];
  let buf = 0;
  let bits = 0;
  for (const ch of clean) {
    const v = B64.indexOf(ch);
    if (v < 0) continue;
    buf = ((buf << 6) | v) & 0xffffff;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((buf >> bits) & 0xff);
    }
  }
  return out;
}

/* ---------------- pack / unpack ---------------- */

function writeVarint(out, n) {
  let v = n >>> 0;
  while (v >= 0x80) {
    out.push((v & 0x7f) | 0x80);
    v >>>= 7;
  }
  out.push(v);
}

function readVarint(src, at) {
  let value = 0;
  let shift = 0;
  let i = at;
  while (i < src.length) {
    const b = src[i++];
    value |= (b & 0x7f) << shift;
    if (!(b & 0x80)) return [value >>> 0, i];
    shift += 7;
    if (shift > 28) break;
  }
  throw new Error('card: bad length');
}

export function packCard(input) {
  const card = normalizeCard(input);
  const theme = Math.max(0, CARD_THEMES.findIndex((t) => t.id === card.theme));
  const header = ((CARD_VERSION & 3) << 6) | ((theme & 7) << 2) | (card.lang === 'en' ? 1 : 0);
  const plain = [header];
  const values = CARD_FIELDS.map((k) => encoder.encode(card[k]));

  // Trailing empty fields cost nothing: the decoder stops when the buffer ends.
  let last = values.length - 1;
  while (last >= 0 && values[last].length === 0) last--;

  for (let i = 0; i <= last; i++) {
    writeVarint(plain, values[i].length);
    for (let j = 0; j < values[i].length; j++) plain.push(values[i][j]);
  }

  const packed = lzCompress(plain);
  // On tiny cards the match overhead can lose; keep the smaller of the two.
  const body = packed.length < plain.length ? [0x1a].concat(packed) : [0x00].concat(plain);
  return toBase64Url(body);
}

export function unpackCard(token) {
  const bytes = fromBase64Url(token);
  if (!bytes.length) throw new Error('card: empty');
  const mode = bytes[0];
  let plain;
  if (mode === 0x1a) plain = lzDecompress(bytes.slice(1), MAX_PLAIN);
  else if (mode === 0x00) plain = bytes.slice(1);
  else throw new Error('card: bad header');
  if (!plain.length) throw new Error('card: empty');

  const header = plain[0];
  const version = (header >> 6) & 3;
  if (version !== CARD_VERSION) throw new Error('card: version');
  const theme = CARD_THEMES[(header >> 2) & 7];
  const lang = (header & 1) ? 'en' : 'ar';

  const out = { theme: theme ? theme.id : CARD_THEMES[0].id, lang };
  let at = 1;
  for (const key of CARD_FIELDS) {
    if (at >= plain.length) { out[key] = ''; continue; }
    const [len, next] = readVarint(plain, at);
    at = next;
    if (at + len > plain.length) throw new Error('card: truncated');
    out[key] = decoder.decode(Uint8Array.from(plain.slice(at, at + len)));
    at += len;
  }
  return out;
}

export function cardUrl(input) {
  return CARD_BASE + '#c=' + packCard(input);
}

// Accepts '#c=…', 'c=…' or a whole URL, because a hash can arrive either way.
export function tokenFromHash(hash) {
  const s = String(hash || '');
  const at = s.indexOf('c=');
  if (at < 0) return '';
  return s.slice(at + 2).split('&')[0];
}

export function readCardFromHash(hash) {
  const token = tokenFromHash(hash);
  if (!token) throw new Error('card: no data');
  return unpackCard(token);
}
