// QRForge core — payload building, QR matrix, pixel raster and SVG.
//
// This file is shared by the page (app.js) and by the test harness
// (test-decode.mjs). The tests decode the exact pixels this file produces,
// so a passing test means the app's own renderer makes a scannable code.

import { qrcode } from './qrcode-generator.js';
import { cardUrl, normalizeCard } from './card-core.js';

// The vendored generator defaults to latin-1. Every payload here is UTF-8,
// so a scanner returns Arabic text instead of mojibake.
const utf8Bytes = (s) => Array.from(new TextEncoder().encode(String(s)));
qrcode.stringToBytes = utf8Bytes;

export class QrError extends Error {
  constructor(key, field) {
    super(key);
    this.key = key;      // i18n key for the message
    this.field = field || null;
  }
}

/* ------------------------------------------------------------------ */
/* payload builders                                                    */
/* ------------------------------------------------------------------ */

const trim = (v) => String(v == null ? '' : v).trim();
const need = (v, key, field) => {
  const t = trim(v);
  if (!t) throw new QrError(key, field);
  return t;
};

// WIFI: escape the characters the format reserves.
const wifiEsc = (s) => String(s).replace(/([\\;,:"])/g, '\\$1');
// vCard 3.0 text escaping.
const vcardEsc = (s) => String(s).replace(/\\/g, '\\\\').replace(/\n/g, '\\n')
  .replace(/;/g, '\\;').replace(/,/g, '\\,');
// iCalendar text escaping.
const icalEsc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;')
  .replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

const digits = (s) => String(s || '').replace(/[^\d]/g, '');
const phoneOk = (s, key) => {
  const t = trim(s);
  if (!t) throw new QrError(key, 'phone');
  if (!/^\+?[\d\s().-]{5,20}$/.test(t)) throw new QrError('err_phone', 'phone');
  return t.replace(/[\s().-]/g, '');
};

const pad2 = (n) => String(n).padStart(2, '0');
function icalStamp(date) {
  return date.getUTCFullYear() + pad2(date.getUTCMonth() + 1) + pad2(date.getUTCDate()) +
    'T' + pad2(date.getUTCHours()) + pad2(date.getUTCMinutes()) + pad2(date.getUTCSeconds()) + 'Z';
}

export function buildPayload(type, d) {
  d = d || {};
  switch (type) {
    case 'link': {
      let url = need(d.url, 'err_url', 'url');
      if (!/^[a-z][a-z0-9+.-]*:/i.test(url)) {
        if (!/^[\w-]+(\.[\w-]+)+/.test(url)) throw new QrError('err_url', 'url');
        url = 'https://' + url;
      }
      return url;
    }

    case 'text':
      return need(d.text, 'err_text', 'text');

    case 'wifi': {
      const ssid = need(d.ssid, 'err_ssid', 'ssid');
      const enc = ['WPA', 'WEP', 'nopass'].includes(d.encryption) ? d.encryption : 'WPA';
      const pass = enc === 'nopass' ? '' : String(d.password || '');
      if (enc !== 'nopass' && !pass) throw new QrError('err_password', 'password');
      let s = 'WIFI:T:' + enc + ';S:' + wifiEsc(ssid) + ';';
      if (enc !== 'nopass') s += 'P:' + wifiEsc(pass) + ';';
      if (d.hidden) s += 'H:true;';
      return s + ';';
    }

    case 'vcard': {
      const first = trim(d.first), last = trim(d.last);
      const fn = trim(d.fullname) || trim([first, last].filter(Boolean).join(' '));
      if (!fn) throw new QrError('err_name', 'fullname');
      const lines = ['BEGIN:VCARD', 'VERSION:3.0'];
      lines.push('N:' + vcardEsc(last) + ';' + vcardEsc(first) + ';;;');
      lines.push('FN:' + vcardEsc(fn));
      if (trim(d.org)) lines.push('ORG:' + vcardEsc(trim(d.org)));
      if (trim(d.title)) lines.push('TITLE:' + vcardEsc(trim(d.title)));
      if (trim(d.phone)) lines.push('TEL;TYPE=CELL:' + trim(d.phone).replace(/[\s().-]/g, ''));
      if (trim(d.email)) lines.push('EMAIL;TYPE=INTERNET:' + trim(d.email));
      if (trim(d.website)) lines.push('URL:' + trim(d.website));
      if (trim(d.address)) lines.push('ADR;TYPE=WORK:;;' + vcardEsc(trim(d.address)) + ';;;;');
      if (trim(d.note)) lines.push('NOTE:' + vcardEsc(trim(d.note)));
      lines.push('END:VCARD');
      return lines.join('\r\n');
    }

    case 'whatsapp': {
      const num = digits(need(d.phone, 'err_phone', 'phone'));
      if (num.length < 6) throw new QrError('err_phone', 'phone');
      let url = 'https://wa.me/' + num;
      const msg = trim(d.message);
      if (msg) url += '?text=' + encodeURIComponent(msg);
      return url;
    }

    case 'email': {
      const to = need(d.to, 'err_email', 'to');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) throw new QrError('err_email', 'to');
      const params = [];
      if (trim(d.subject)) params.push('subject=' + encodeURIComponent(trim(d.subject)));
      if (trim(d.body)) params.push('body=' + encodeURIComponent(trim(d.body)));
      return 'mailto:' + to + (params.length ? '?' + params.join('&') : '');
    }

    case 'sms': {
      const num = phoneOk(d.phone, 'err_phone');
      const body = trim(d.message);
      return 'SMSTO:' + num + ':' + body;
    }

    case 'phone':
      return 'tel:' + phoneOk(d.phone, 'err_phone');

    case 'location': {
      const lat = Number(String(d.lat).replace(',', '.'));
      const lng = Number(String(d.lng).replace(',', '.'));
      if (!Number.isFinite(lat) || lat < -90 || lat > 90) throw new QrError('err_lat', 'lat');
      if (!Number.isFinite(lng) || lng < -180 || lng > 180) throw new QrError('err_lng', 'lng');
      const label = trim(d.label);
      let geo = 'geo:' + lat + ',' + lng;
      if (label) geo += '?q=' + lat + ',' + lng + '(' + encodeURIComponent(label).replace(/%2C/g, ',') + ')';
      return geo;
    }

    case 'event': {
      const summary = need(d.title, 'err_event_title', 'title');
      const allDay = !!d.allday;
      const toDate = (v, key) => {
        if (!trim(v)) throw new QrError(key, key === 'err_start' ? 'start' : 'end');
        const dt = new Date(trim(v));
        if (isNaN(dt.getTime())) throw new QrError(key, key === 'err_start' ? 'start' : 'end');
        return dt;
      };
      const start = toDate(d.start, 'err_start');
      const end = trim(d.end) ? toDate(d.end, 'err_end') : new Date(start.getTime() + 3600000);
      if (end.getTime() < start.getTime()) throw new QrError('err_end_before', 'end');
      const dateOnly = (dt) => dt.getUTCFullYear() + pad2(dt.getUTCMonth() + 1) + pad2(dt.getUTCDate());
      const lines = [
        'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//QRForge//QR//EN', 'BEGIN:VEVENT',
        'UID:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8) + '@qrforge',
        'DTSTAMP:' + icalStamp(new Date())
      ];
      if (allDay) {
        lines.push('DTSTART;VALUE=DATE:' + dateOnly(start));
        lines.push('DTEND;VALUE=DATE:' + dateOnly(new Date(end.getTime() + 86400000)));
      } else {
        lines.push('DTSTART:' + icalStamp(start));
        lines.push('DTEND:' + icalStamp(end));
      }
      lines.push('SUMMARY:' + icalEsc(summary));
      if (trim(d.location)) lines.push('LOCATION:' + icalEsc(trim(d.location)));
      if (trim(d.description)) lines.push('DESCRIPTION:' + icalEsc(trim(d.description)));
      lines.push('END:VEVENT', 'END:VCALENDAR');
      return lines.join('\r\n');
    }

    case 'card': {
      const card = normalizeCard(d);
      if (!card.name) throw new QrError('err_name', 'name');
      if (card.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(card.email)) {
        throw new QrError('err_email', 'email');
      }
      if (card.phone && !/^\+?[\d\s().-]{5,20}$/.test(card.phone)) {
        throw new QrError('err_phone', 'phone');
      }
      if (card.whatsapp && !/^\+?[\d\s().-]{5,20}$/.test(card.whatsapp)) {
        throw new QrError('err_phone', 'whatsapp');
      }
      return cardUrl(card);
    }

    default:
      throw new QrError('err_type');
  }
}

/* ------------------------------------------------------------------ */
/* matrix                                                              */
/* ------------------------------------------------------------------ */

export function generateMatrix(payload, ecc) {
  const level = ['L', 'M', 'Q', 'H'].includes(ecc) ? ecc : 'M';
  if (!payload) throw new QrError('err_empty');
  let qr;
  try {
    qr = qrcode(0, level);
    qr.addData(payload, 'Byte');
    qr.make();
  } catch (e) {
    throw new QrError('err_too_long');
  }
  const count = qr.getModuleCount();
  const modules = new Uint8Array(count * count);
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) modules[r * count + c] = qr.isDark(r, c) ? 1 : 0;
  }
  return { count, modules, ecc: level, version: (count - 17) / 4 };
}

/* ------------------------------------------------------------------ */
/* colours                                                             */
/* ------------------------------------------------------------------ */

export function parseColor(value) {
  let s = String(value || '').trim();
  if (!s) return { r: 0, g: 0, b: 0, a: 255 };
  if (s[0] === '#') s = s.slice(1);
  if (s.length === 3) s = s.split('').map((c) => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(s)) return { r: 0, g: 0, b: 0, a: 255 };
  return {
    r: parseInt(s.slice(0, 2), 16),
    g: parseInt(s.slice(2, 4), 16),
    b: parseInt(s.slice(4, 6), 16),
    a: 255
  };
}

export function toHex(c) {
  return '#' + [c.r, c.g, c.b].map((v) => v.toString(16).padStart(2, '0')).join('');
}

// Relative luminance, used to warn about a code nobody can scan.
export function contrastRatio(a, b) {
  const lum = (c) => {
    const f = [c.r, c.g, c.b].map((v) => {
      const x = v / 255;
      return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2];
  };
  const l1 = lum(a), l2 = lum(b);
  const hi = Math.max(l1, l2), lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

/* ------------------------------------------------------------------ */
/* raster                                                              */
/* ------------------------------------------------------------------ */

// Nearest-neighbour is wrong for a logo, so scale bilinearly here and keep
// the browser code path identical to the tested one.
function sampleBilinear(img, fx, fy) {
  const x0 = Math.min(img.width - 1, Math.max(0, Math.floor(fx)));
  const y0 = Math.min(img.height - 1, Math.max(0, Math.floor(fy)));
  const x1 = Math.min(img.width - 1, x0 + 1);
  const y1 = Math.min(img.height - 1, y0 + 1);
  const dx = fx - x0, dy = fy - y0;
  const at = (x, y) => (y * img.width + x) * 4;

  // Interpolate premultiplied, or a transparent logo gets a dark fringe: the
  // colour of a transparent pixel is black, so straight-alpha blending drags
  // it into the edge and prints a grey ring around the logo.
  let r = 0, g = 0, b = 0, a = 0;
  const taps = [
    [(1 - dx) * (1 - dy), x0, y0],
    [dx * (1 - dy), x1, y0],
    [(1 - dx) * dy, x0, y1],
    [dx * dy, x1, y1]
  ];
  for (const [w, x, y] of taps) {
    const o = at(x, y);
    const al = img.data[o + 3] / 255;
    r += img.data[o] * al * w;
    g += img.data[o + 1] * al * w;
    b += img.data[o + 2] * al * w;
    a += al * w;
  }
  if (a <= 0) return [0, 0, 0, 0];
  return [r / a, g / a, b / a, a * 255];
}

/**
 * Snap a requested pixel size to whole modules per side.
 * Uneven module widths (3.3 px each) are what makes a small code fail to
 * decode, so the output is always modulePx * total pixels.
 */
export function snapSize(requested, total) {
  const modulePx = Math.max(1, Math.round((requested || 512) / total));
  return { size: modulePx * total, modulePx };
}

/**
 * Render a QR to an RGBA buffer.
 * opts: { count, modules, size, quiet, fg, bg, logo, logoRatio }
 * logo: { width, height, data } — any size; it is scaled into the plate.
 */
export function renderRGBA(opts) {
  const { count, modules } = opts;
  const quiet = Math.max(0, Math.min(16, opts.quiet == null ? 4 : opts.quiet));
  const fg = parseColor(opts.fg);
  const bg = parseColor(opts.bg);
  const total = count + quiet * 2;
  const size = snapSize(Math.max(32, Math.round(opts.size || 512)), total).size;
  const px = new Uint8ClampedArray(size * size * 4);

  for (let i = 0; i < size * size; i++) {
    px[i * 4] = bg.r; px[i * 4 + 1] = bg.g; px[i * 4 + 2] = bg.b; px[i * 4 + 3] = 255;
  }

  // Module edges rounded independently so there are no seams at odd sizes.
  const edge = new Float64Array(total + 1);
  for (let i = 0; i <= total; i++) edge[i] = Math.round((i * size) / total);

  const fill = (x0, y0, x1, y1, col, alpha) => {
    const xa = Math.max(0, Math.round(x0)), xb = Math.min(size, Math.round(x1));
    const ya = Math.max(0, Math.round(y0)), yb = Math.min(size, Math.round(y1));
    const a = alpha == null ? 1 : alpha;
    for (let y = ya; y < yb; y++) {
      let o = (y * size + xa) * 4;
      for (let x = xa; x < xb; x++, o += 4) {
        px[o] = px[o] + (col.r - px[o]) * a;
        px[o + 1] = px[o + 1] + (col.g - px[o + 1]) * a;
        px[o + 2] = px[o + 2] + (col.b - px[o + 2]) * a;
        px[o + 3] = 255;
      }
    }
  };

  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (!modules[r * count + c]) continue;
      fill(edge[quiet + c], edge[quiet + r], edge[quiet + c + 1], edge[quiet + r + 1], fg);
    }
  }

  if (opts.logo && opts.logo.data && opts.logo.width > 0) {
    const qrPx = (size * count) / total;
    const ratio = opts.logoRatio == null ? 0.22 : opts.logoRatio;
    const box = Math.max(8, Math.round(qrPx * ratio));
    const shape = opts.logoShape === 'square' ? 'square' : 'circle';
    const plateOn = opts.logoPlate !== false;
    // A quiet ring of the code's own background, measured in modules, so the
    // logo never sits hard against a module edge.
    const modulePx = size / total;
    const gap = Math.max(1, Math.round((opts.logoQuiet == null ? 1 : opts.logoQuiet) * modulePx));
    const plateSize = box + gap * 2;
    const cx = size / 2, cy = size / 2;

    const inside = (x, y, side, isCircle) => {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
      if (isCircle) return dx * dx + dy * dy <= (side / 2) * (side / 2);
      const r = side * 0.12;
      const ox = Math.abs(dx) - (side / 2 - r);
      const oy = Math.abs(dy) - (side / 2 - r);
      if (ox <= 0 || oy <= 0) return Math.abs(dx) <= side / 2 && Math.abs(dy) <= side / 2;
      return ox * ox + oy * oy <= r * r;
    };

    if (plateOn) {
      const p0 = Math.round(cx - plateSize / 2), p1 = Math.round(cx + plateSize / 2);
      for (let y = Math.max(0, p0); y < Math.min(size, p1); y++) {
        for (let x = Math.max(0, p0); x < Math.min(size, p1); x++) {
          if (!inside(x, y, plateSize, shape === 'circle')) continue;
          const o = (y * size + x) * 4;
          px[o] = bg.r; px[o + 1] = bg.g; px[o + 2] = bg.b; px[o + 3] = 255;
        }
      }
    }

    const logo = opts.logo;
    const b0 = Math.round(cx - box / 2), b1 = Math.round(cx + box / 2);
    for (let y = Math.max(0, b0); y < Math.min(size, b1); y++) {
      for (let x = Math.max(0, b0); x < Math.min(size, b1); x++) {
        if (!inside(x, y, box, shape === 'circle')) continue;
        const gx = ((x - b0) + 0.5) * (logo.width / box) - 0.5;
        const gy = ((y - b0) + 0.5) * (logo.height / box) - 0.5;
        const smp = sampleBilinear(logo, Math.max(0, gx), Math.max(0, gy));
        const alpha = smp[3] / 255;
        if (alpha <= 0) continue;
        const o = (y * size + x) * 4;
        px[o] = px[o] + (smp[0] - px[o]) * alpha;
        px[o + 1] = px[o + 1] + (smp[1] - px[o + 1]) * alpha;
        px[o + 2] = px[o + 2] + (smp[2] - px[o + 2]) * alpha;
        px[o + 3] = 255;
      }
    }
  }

  return { width: size, height: size, data: px };
}

/* ------------------------------------------------------------------ */
/* SVG                                                                 */
/* ------------------------------------------------------------------ */

/**
 * Vector output for print. Physical size defaults to 50mm and the viewBox is
 * in module units, so it scales to any size without blurring.
 */
export function buildSVG(opts) {
  const { count, modules } = opts;
  const quiet = Math.max(0, Math.min(16, opts.quiet == null ? 4 : opts.quiet));
  const fg = toHex(parseColor(opts.fg));
  const bg = toHex(parseColor(opts.bg));
  const total = count + quiet * 2;
  const mm = opts.sizeMM || 50;
  const parts = [];
  parts.push('<?xml version="1.0" encoding="UTF-8"?>');
  parts.push('<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ' +
    'width="' + mm + 'mm" height="' + mm + 'mm" viewBox="0 0 ' + total + ' ' + total + '" ' +
    'shape-rendering="crispEdges">');
  parts.push('<title>' + (opts.title || 'QRForge') + '</title>');
  parts.push('<rect width="' + total + '" height="' + total + '" fill="' + bg + '"/>');

  // One path per row of horizontal runs keeps the file small.
  let d = '';
  for (let r = 0; r < count; r++) {
    let c = 0;
    while (c < count) {
      if (!modules[r * count + c]) { c++; continue; }
      let run = 1;
      while (c + run < count && modules[r * count + c + run]) run++;
      d += 'M' + (quiet + c) + ' ' + (quiet + r) + 'h' + run + 'v1h-' + run + 'z';
      c += run;
    }
  }
  parts.push('<path d="' + d + '" fill="' + fg + '"/>');

  if (opts.logoDataUrl) {
    const ratio = opts.logoRatio == null ? 0.22 : opts.logoRatio;
    const shape = opts.logoShape === 'square' ? 'square' : 'circle';
    const plateOn = opts.logoPlate !== false;
    const gap = opts.logoQuiet == null ? 1 : opts.logoQuiet;
    const box = count * ratio;
    const plateSize = box + gap * 2;
    const c = total / 2;
    const p = c - plateSize / 2;
    const b = c - box / 2;
    parts.push('<defs><clipPath id="logoClip">' + (shape === 'circle'
      ? '<circle cx="' + c + '" cy="' + c + '" r="' + (box / 2) + '"/>'
      : '<rect x="' + b + '" y="' + b + '" width="' + box + '" height="' + box + '" rx="' + (box * 0.12) + '"/>') +
      '</clipPath></defs>');
    if (plateOn) {
      parts.push(shape === 'circle'
        ? '<circle cx="' + c + '" cy="' + c + '" r="' + (plateSize / 2) + '" fill="' + bg + '"/>'
        : '<rect x="' + p + '" y="' + p + '" width="' + plateSize + '" height="' + plateSize + '" rx="' + (plateSize * 0.12) + '" fill="' + bg + '"/>');
    }
    parts.push('<image x="' + b + '" y="' + b + '" width="' + box + '" height="' + box +
      '" preserveAspectRatio="xMidYMid meet" clip-path="url(#logoClip)" xlink:href="' + opts.logoDataUrl + '"/>');
  }

  parts.push('</svg>');
  return parts.join('\n');
}
