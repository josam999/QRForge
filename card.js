// QRForge — the digital card page.
//
// Everything on this page comes out of the link's fragment. Nothing is
// fetched, nothing is stored, and the page works offline once loaded.

import {
  readCardFromHash, normalizeCard, initials, buildVCard,
  telHref, waHref, mailHref, siteHref, mapHref
} from './card-core.js';

const ICONS = {
  phone: '<path d="M6.5 3.5h3l1.5 4-2 1.5a11 11 0 0 0 5 5l1.5-2 4 1.5v3c0 1-.8 1.8-1.8 1.8A15.2 15.2 0 0 1 4.7 5.3c0-1 .8-1.8 1.8-1.8z"/>',
  whatsapp: '<path d="M12 3.8a8 8 0 0 0-6.9 12l-1.1 4 4.1-1.1A8 8 0 1 0 12 3.8zM9 9.2c.2-.5.4-.5.6-.5h.5c.2 0 .4 0 .5.4l.6 1.4c0 .2 0 .3-.1.5l-.4.5c-.1.1-.2.3 0 .5.5.8 1.2 1.5 2 1.9.2.1.4.1.5 0l.6-.7c.1-.2.3-.2.5-.1l1.4.7c.2.1.3.2.3.4 0 .5-.2 1.2-.7 1.4-.4.2-1 .3-1.6.1-1.9-.6-3.4-2-4.2-3.9-.2-.6-.2-1.2 0-1.6z"/>',
  email: '<path d="M3.5 6.5h17v11h-17zM3.5 7.5l8.5 6 8.5-6"/>',
  website: '<path d="M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM3.8 12h16.4M12 3.5c2.2 2.3 3.3 5.2 3.3 8.5S14.2 18.2 12 20.5c-2.2-2.3-3.3-5.2-3.3-8.5S9.8 5.8 12 3.5z"/>',
  address: '<path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z"/>',
  save: '<path d="M12 4v10m0 0 3.6-3.6M12 14l-3.6-3.6M5 17.5v1.2c0 .7.6 1.3 1.3 1.3h11.4c.7 0 1.3-.6 1.3-1.3v-1.2"/>',
  card: '<path d="M3.5 6.5h17v11h-17zM3.5 10.5h17M7 14.5h4"/>',
  chevron: '<path d="M9 6l6 6-6 6"/>'
};

const TEXT = {
  ar: {
    call: 'اتصال', phone: 'التليفون', whatsapp: 'واتساب', email: 'الإيميل', website: 'الموقع',
    address: 'العنوان', save: 'حفظ في جهات الاتصال', saved: 'جهزنا ملف جهات الاتصال.',
    shared: 'اختر «حفظ جهة الاتصال» من قائمة المشاركة.',
    note: 'اضغط على أي سطر عشان يفتح على طول.',
    emptyTitle: 'البطاقة مش موجودة',
    emptyBody: 'اللينك ده مفيهوش بيانات بطاقة. امسح كود البطاقة تاني، أو اعمل بطاقة جديدة من QRForge.',
    emptyLink: 'افتح QRForge',
    title: 'بطاقة رقمية'
  },
  en: {
    call: 'Call', phone: 'Phone', whatsapp: 'WhatsApp', email: 'Email', website: 'Website',
    address: 'Address', save: 'Save to contacts', saved: 'Your contact file is ready.',
    shared: 'Pick “Save contact” from the share sheet.',
    note: 'Tap any row to open it straight away.',
    emptyTitle: 'This card is empty',
    emptyBody: 'The link carries no card data. Scan the card code again, or make a new card in QRForge.',
    emptyLink: 'Open QRForge',
    title: 'Digital card'
  }
};

const $ = (id) => document.getElementById(id);

function svg(name, stroke) {
  return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="' +
    (stroke || 1.7) + '" stroke-linecap="round" stroke-linejoin="round">' + ICONS[name] + '</svg>';
}

function paintIcons(root) {
  root.querySelectorAll('[data-icon]').forEach((el) => {
    el.innerHTML = svg(el.getAttribute('data-icon'));
  });
}

function row(label, value, href, kind, icon) {
  const li = document.createElement('li');
  li.className = 'row';
  li.dataset.kind = kind;
  const a = document.createElement('a');
  a.href = href;
  if (/^https?:/.test(href)) {
    a.target = '_blank';
    a.rel = 'noopener';
  }
  a.innerHTML = '<span class="row-icon">' + svg(icon) + '</span>' +
    '<span class="row-body"><span class="row-label"></span><span class="row-value"></span></span>' +
    '<span class="row-go">' + svg('chevron', 2) + '</span>';
  a.querySelector('.row-label').textContent = label;
  a.querySelector('.row-value').textContent = value;
  a.setAttribute('aria-label', label + ': ' + value);
  li.appendChild(a);
  return li;
}

function showEmpty(t) {
  $('card').hidden = true;
  $('empty').hidden = false;
  $('emptyTitle').textContent = t.emptyTitle;
  $('emptyBody').textContent = t.emptyBody;
  $('emptyLink').textContent = t.emptyLink;
  paintIcons($('empty'));
  document.title = t.title + ' — QRForge';
}

function saveContact(card, t) {
  const vcf = buildVCard(card);
  // Some browsers throw away a non-Latin file name and save "download" with no
  // extension, which then opens in nothing. Keep the name when it survives, and
  // fall back to the number so the file is always a .vcf the phone can import.
  const clean = (card.name || '').replace(/[\\/:*?"<>|]+/g, ' ').trim();
  const ascii = /^[\x20-\x7e]+$/.test(clean) && clean.length > 0;
  const filename = (ascii ? clean : 'contact-' + (card.phone.replace(/[^\d]/g, '') || 'card')) + '.vcf';
  const file = new File([vcf], filename, { type: 'text/vcard' });
  const status = $('status');

  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    navigator.share({ files: [file], title: card.name })
      .then(() => { status.textContent = t.shared; })
      .catch(() => { download(file, filename, t, status); });
    return;
  }
  download(file, filename, t, status);
}

function download(file, filename, t, status) {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  status.textContent = t.saved;
}

function render(raw) {
  const card = normalizeCard(raw);
  const t = TEXT[card.lang];

  document.documentElement.lang = card.lang;
  document.documentElement.dir = card.lang === 'ar' ? 'rtl' : 'ltr';
  document.body.dataset.theme = card.theme;
  const themeColor = getComputedStyle(document.body).getPropertyValue('--bg').trim();
  if (themeColor) $('themeColor').setAttribute('content', themeColor);

  $('monogram').textContent = initials(card.name);
  $('name').textContent = card.name;
  $('role').textContent = card.title;
  $('org').textContent = card.org;

  const call = $('callBtn');
  const callHref = telHref(card);
  if (callHref) {
    call.href = callHref;
    $('callLabel').textContent = t.call;
    call.hidden = false;
  }

  const wa = $('waBtn');
  const waLink = waHref(card);
  if (waLink) {
    wa.href = waLink;
    $('waLabel').textContent = t.whatsapp;
    wa.hidden = false;
  }

  // A card without a number has no call or WhatsApp button at all, and the
  // button row is removed from the grid rather than left as an empty gap.
  $('actions').hidden = !(callHref || waLink);

  const rows = $('rows');
  rows.innerHTML = '';
  if (card.phone) rows.appendChild(row(t.phone, card.phone, callHref, 'phone', 'phone'));
  if (card.email) rows.appendChild(row(t.email, card.email, mailHref(card), 'email', 'email'));
  if (card.website) {
    const shown = card.website.replace(/^https?:\/\//, '').replace(/\/$/, '');
    rows.appendChild(row(t.website, shown, siteHref(card), 'website', 'website'));
  }
  if (card.address) rows.appendChild(row(t.address, card.address, mapHref(card), 'address', 'address'));

  $('note').textContent = card.note;
  $('note').hidden = !card.note;

  $('saveLabel').textContent = t.save;
  $('saveBtn').addEventListener('click', () => saveContact(card, t));

  $('card').hidden = false;
  $('empty').hidden = true;
  paintIcons($('card'));
  document.title = card.name + (card.title ? ' — ' + card.title : '') + ' · QRForge';
}

function boot() {
  let card = null;
  try {
    card = readCardFromHash(location.hash);
  } catch (e) {
    card = null;
  }
  if (!card || !card.name) {
    showEmpty(TEXT.ar);
    document.documentElement.lang = 'ar';
    document.documentElement.dir = 'rtl';
    return;
  }
  render(card);
}

boot();
