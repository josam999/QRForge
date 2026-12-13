// QRForge — page wiring. The QR work itself lives in qr-core.js.

import {
  buildPayload, generateMatrix, renderRGBA, buildSVG, snapSize,
  parseColor, contrastRatio, QrError
} from './qr-core.js';
import { CARD_THEMES } from './card-core.js';

const S = {
  ar: {
    pill_free: 'مجاني · بدون حساب · مفيش رفع',
    options: 'الخيارات', reset: 'رجّع الافتراضي',
    fg_color: 'لون الكود', bg_color: 'لون الخلفية',
    margin: 'الهامش (quiet zone)', ecc: 'مستوى التصحيح',
    logo: 'لوجو في النص', logo_pick: 'اختار صورة', logo_remove: 'شيل اللوجو',
    logo_hint: 'اللوجو بيقعد في النص والتصحيح بيترفع لـ H تلقائيًا.',
    logo_size: 'حجم اللوجو', logo_size_hint: 'من 12% لـ {max}% من عرض الكود. فوق {max}% الكود مش بيتفك، عشان كده السلايدر بيقف عندها.',
    logo_shape: 'شكل اللوجو', shape_circle: 'دائري', shape_square: 'مربع',
    logo_plate: 'بلاطة خلف اللوجو',
    png_size: 'مقاس PNG', dl_png: 'تنزيل PNG', dl_svg: 'تنزيل SVG', copy: 'نسخ الصورة',
    payload: 'البيانات اللي هتتقرا من الكود',
    foot_note: 'الكود بيتولد في المتصفح على جهازك. مفيش سيرفر، ومفيش تحليل، ومفيش حاجة بتترفع.',
    foot_source: 'الكود المصدري على GitHub',
    t_link: 'لينك', t_text: 'نص', t_wifi: 'واي فاي', t_vcard: 'كارت شخصي', t_card: 'بطاقة رقمية', t_whatsapp: 'واتساب',
    t_email: 'إيميل', t_sms: 'SMS', t_phone: 'تليفون', t_location: 'مكان', t_event: 'موعد',
    h_link: 'أي لينك: موقع، فيديو، منيو، أو صفحة دفع.',
    h_text: 'نص بيتقرا زي ما هو على شاشة الموبايل.',
    h_wifi: 'الضيف يمسح الكود فيدخل على الواي فاي من غير ما يكتب كلمة السر.',
    h_vcard: 'بيتضاف في جهات الاتصال على طول.',
    h_card: 'الكود بيفتح صفحة فيها اسمك ومسمالك وأرقامك، وأزرار اتصال وواتساب وإيميل وخريطة، وزرار يحفظك في جهات اتصال اللي بيبص.',
    h_whatsapp: 'بيفتح شات واتساب على الرقم، ومعاه رسالة جاهزة لو كتبتها.',
    h_email: 'بيفتح الإيميل والموضوع والرسالة جاهزين.',
    h_sms: 'بيفتح رسالة جديدة على الرقم.',
    h_phone: 'الرقم يظهر جاهز للاتصال.',
    h_location: 'بيفتح المكان على الخريطة.',
    h_event: 'بيتضاف في تقويم الموبايل بموعده.',
    f_url: 'اللينك', f_text: 'النص', f_ssid: 'اسم الشبكة (SSID)', f_password: 'كلمة السر',
    f_encryption: 'التشفير', f_hidden: 'شبكة مخفية', f_fullname: 'الاسم', f_org: 'الشركة',
    f_job: 'المسمى الوظيفي', f_phone: 'التليفون', f_email: 'الإيميل', f_website: 'الموقع',
    f_address: 'العنوان', f_note: 'ملاحظات', f_message: 'الرسالة', f_to: 'إلى', f_subject: 'الموضوع',
    f_whatsapp: 'واتساب (اختياري)', f_about: 'نبذة قصيرة', f_theme: 'شكل البطاقة', f_card_lang: 'لغة البطاقة',
    th_paper: 'ورقي', th_midnight: 'ليلي', th_ivory: 'عاجي', lang_ar: 'العربية', lang_en: 'English',
    open_card: 'افتح البطاقة', st_card_link: 'البطاقة بتفتح من اللينك اللي في الكود.',
    f_body: 'الرسالة', f_lat: 'خط العرض (lat)', f_lng: 'خط الطول (lng)', f_place: 'اسم المكان',
    f_event_title: 'اسم الموعد', f_start: 'البداية', f_end: 'النهاية', f_allday: 'اليوم كله',
    f_description: 'تفاصيل',
    ph_url: 'https://example.com', ph_text: 'اكتب أي نص…', ph_ssid: 'Cafe-Guest',
    ph_message: 'رسالة جاهزة (اختياري)', ph_email: 'name@example.com', ph_phone: '+201234567890',
    ph_lat: '30.0444', ph_lng: '31.2357', ph_place: 'فرع وسط البلد', ph_subject: 'استفسار',
    err_url: 'اكتب لينك صحيح.', err_text: 'اكتب نص.', err_ssid: 'اكتب اسم الشبكة.',
    err_password: 'اكتب كلمة السر، أو اختار "بدون كلمة سر".', err_name: 'اكتب الاسم.',
    err_phone: 'اكتب رقم صحيح.', err_email: 'اكتب إيميل صحيح.',
    err_lat: 'خط العرض لازم يكون بين -90 و90.', err_lng: 'خط الطول لازم يكون بين -180 و180.',
    err_start: 'اختار وقت البداية.', err_end: 'وقت النهاية مش صحيح.',
    err_end_before: 'وقت النهاية قبل البداية.', err_event_title: 'اكتب اسم الموعد.',
    err_too_long: 'البيانات طويلة أوي على كود واحد. قصّر النص أو خلي التصحيح L.',
    err_empty: 'اكتب البيانات الأول.', err_generic: 'حصلت مشكلة، جرّب تاني.',
    st_waiting: 'اكتب البيانات عشان يظهر الكود.',
    st_png: 'اتنزّل ملف PNG.', st_svg: 'اتنزّل ملف SVG.', st_copy: 'الصورة اتنسخت.',
    st_copy_fail: 'المتصفح ده مش سامح بنسخ الصورة. نزّل PNG أو SVG.',
    st_contrast: 'التباين بين اللونين ضعيف والماسح ممكن ميشوفش الكود. الأسود على أبيض أضمن حاجة.',
    st_logo_ecc: 'مع اللوجو بنرفع التصحيح لـ H تلقائيًا عشان الكود يفضل يتقرا.',
    st_logo_big: 'اللوجو كبير شوية — لو الكود مش بيتقرا صغّره.',
    meta_modules: 'موديول', meta_version: 'نسخة', no_data: 'لسه مفيش بيانات',
    opt_hint: 'الأسود على أبيض هو اللي كل الماسحات بتقراه. غيّر الألوان بس لو لازم.'
  },
  en: {
    pill_free: 'Free · no account · nothing uploaded',
    options: 'Options', reset: 'Reset to default',
    fg_color: 'Code colour', bg_color: 'Background',
    margin: 'Margin (quiet zone)', ecc: 'Error correction',
    logo: 'Centre logo', logo_pick: 'Choose image', logo_remove: 'Remove logo',
    logo_hint: 'The logo sits in the middle and correction goes up to H automatically.',
    logo_size: 'Logo size', logo_size_hint: 'From 12% to {max}% of the code width. Past {max}% the code stops decoding, so the slider stops there.',
    logo_shape: 'Logo shape', shape_circle: 'Round', shape_square: 'Square',
    logo_plate: 'Plate behind the logo',
    png_size: 'PNG size', dl_png: 'Download PNG', dl_svg: 'Download SVG', copy: 'Copy image',
    payload: 'What the code actually contains',
    foot_note: 'The code is generated in your browser on your device. No server, no tracking, nothing uploaded.',
    foot_source: 'Source on GitHub',
    t_link: 'Link', t_text: 'Text', t_wifi: 'WiFi', t_vcard: 'Contact', t_card: 'Digital card', t_whatsapp: 'WhatsApp',
    t_email: 'Email', t_sms: 'SMS', t_phone: 'Phone', t_location: 'Place', t_event: 'Event',
    h_link: 'Any link: a site, a video, a menu, a payment page.',
    h_text: 'Plain text, shown as typed on the phone.',
    h_wifi: 'Guests scan it and join the WiFi without typing the password.',
    h_vcard: 'Adds straight to contacts.',
    h_card: 'The code opens a page with your name, role and numbers, call and WhatsApp buttons, email, a map link, and a save-to-contacts button.',
    h_whatsapp: 'Opens a WhatsApp chat with the number, with a ready message if you write one.',
    h_email: 'Opens the mail app with address, subject and body filled in.',
    h_sms: 'Opens a new message to the number.',
    h_phone: 'Shows the number ready to call.',
    h_location: 'Opens the place on a map.',
    h_event: 'Adds to the phone calendar at the right time.',
    f_url: 'Link', f_text: 'Text', f_ssid: 'Network name (SSID)', f_password: 'Password',
    f_encryption: 'Encryption', f_hidden: 'Hidden network', f_fullname: 'Name', f_org: 'Company',
    f_job: 'Job title', f_phone: 'Phone', f_email: 'Email', f_website: 'Website',
    f_address: 'Address', f_note: 'Notes', f_message: 'Message', f_to: 'To', f_subject: 'Subject',
    f_whatsapp: 'WhatsApp (optional)', f_about: 'Short intro', f_theme: 'Card style', f_card_lang: 'Card language',
    th_paper: 'Paper', th_midnight: 'Midnight', th_ivory: 'Ivory', lang_ar: 'العربية', lang_en: 'English',
    open_card: 'Open the card', st_card_link: 'The card opens from the link inside the code.',
    f_body: 'Message', f_lat: 'Latitude', f_lng: 'Longitude', f_place: 'Place name',
    f_event_title: 'Event title', f_start: 'Starts', f_end: 'Ends', f_allday: 'All day',
    f_description: 'Details',
    ph_url: 'https://example.com', ph_text: 'Type anything…', ph_ssid: 'Cafe-Guest',
    ph_message: 'Ready-made message (optional)', ph_email: 'name@example.com', ph_phone: '+201234567890',
    ph_lat: '30.0444', ph_lng: '31.2357', ph_place: 'Downtown branch', ph_subject: 'Enquiry',
    err_url: 'Enter a valid link.', err_text: 'Enter some text.', err_ssid: 'Enter the network name.',
    err_password: 'Enter the password, or pick "no password".', err_name: 'Enter a name.',
    err_phone: 'Enter a valid number.', err_email: 'Enter a valid email.',
    err_lat: 'Latitude must be between -90 and 90.', err_lng: 'Longitude must be between -180 and 180.',
    err_start: 'Pick a start time.', err_end: 'End time is not valid.',
    err_end_before: 'The end is before the start.', err_event_title: 'Enter an event title.',
    err_too_long: 'Too much data for one QR code. Shorten the text or set correction to L.',
    err_empty: 'Enter the data first.', err_generic: 'Something went wrong, try again.',
    st_waiting: 'Enter the data and the code appears.',
    st_png: 'PNG downloaded.', st_svg: 'SVG downloaded.', st_copy: 'Image copied.',
    st_copy_fail: 'This browser will not let a page copy an image. Download the PNG or SVG instead.',
    st_contrast: 'These two colours are too close for a scanner. Black on white is the safe choice.',
    st_logo_ecc: 'With a logo the correction level is raised to H automatically so the code still reads.',
    st_logo_big: 'That logo is large — shrink it if the code will not scan.',
    meta_modules: 'modules', meta_version: 'v', no_data: 'No data yet',
    opt_hint: 'Black on white is what every scanner reads. Change the colours only if you need to.'
  }
};

const ICONS = {
  link: 'M8.5 12.5a3.5 3.5 0 0 0 5 0l3-3a3.5 3.5 0 0 0-5-5l-1 1M15.5 11.5a3.5 3.5 0 0 0-5 0l-3 3a3.5 3.5 0 0 0 5 5l1-1',
  text: 'M5 6h14M5 11h14M5 16h9',
  wifi: 'M2.5 8.5a14 14 0 0 1 19 0M5.5 12a9.5 9.5 0 0 1 13 0M8.5 15.5a5 5 0 0 1 7 0M12 19h.01',
  vcard: 'M4 6h16v12H4zM8 12a1.6 1.6 0 1 0 0-3.2A1.6 1.6 0 0 0 8 12zM5.5 16c.4-1.6 1.4-2.4 2.5-2.4s2.1.8 2.5 2.4M13 10h5M13 13h5',
  card: 'M3 5.5h18v13H3zM3 9.5h18M7 13h4M7 15.5h7M16 13h1',
  whatsapp: 'M12 3.8a8 8 0 0 0-6.9 12l-1.1 4 4.1-1.1A8 8 0 1 0 12 3.8zM9 9.2c.2-.5.4-.5.6-.5h.5c.2 0 .4 0 .5.4l.6 1.4c0 .2 0 .3-.1.5l-.4.5c-.1.1-.2.3 0 .5.5.8 1.2 1.5 2 1.9.2.1.4.1.5 0l.6-.7c.1-.2.3-.2.5-.1l1.4.7c.2.1.3.2.3.4 0 .5-.2 1.2-.7 1.4-.4.2-1 .3-1.6.1-1.9-.6-3.4-2-4.2-3.9-.2-.6-.2-1.2 0-1.6z',
  email: 'M3.5 6.5h17v11h-17zM3.5 7.5l8.5 6 8.5-6',
  sms: 'M4 5.5h16v10H9l-4 3.5v-3.5H4z',
  phone: 'M6.5 3.5h3l1.5 4-2 1.5a11 11 0 0 0 5 5l1.5-2 4 1.5v3c0 1-.8 1.8-1.8 1.8A15.2 15.2 0 0 1 4.7 5.3c0-1 .8-1.8 1.8-1.8z',
  location: 'M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  event: 'M4 6.5h16v14H4zM4 10.5h16M8 3.5v4M16 3.5v4M8 14h3v3H8z'
};

const TYPES = ['link', 'text', 'wifi', 'vcard', 'card', 'whatsapp', 'email', 'sms', 'phone', 'location', 'event'];

const FIELDS = {
  link: [{ n: 'url', l: 'f_url', t: 'url', dir: 'ltr', req: 1, ph: 'ph_url' }],
  text: [{ n: 'text', l: 'f_text', t: 'textarea', req: 1, ph: 'ph_text' }],
  wifi: [
    { n: 'ssid', l: 'f_ssid', t: 'text', req: 1, ph: 'ph_ssid', dir: 'auto' },
    { n: 'password', l: 'f_password', t: 'password' },
    { n: 'encryption', l: 'f_encryption', t: 'select', opts: [['WPA', 'WPA / WPA2 / WPA3'], ['WEP', 'WEP'], ['nopass', 'nopass']] },
    { n: 'hidden', l: 'f_hidden', t: 'check' }
  ],
  vcard: [
    { n: 'fullname', l: 'f_fullname', t: 'text', req: 1, dir: 'auto' },
    { n: 'phone', l: 'f_phone', t: 'tel', dir: 'ltr', ph: 'ph_phone' },
    { n: 'email', l: 'f_email', t: 'email', dir: 'ltr', ph: 'ph_email' },
    { n: 'org', l: 'f_org', t: 'text', dir: 'auto' },
    { n: 'title', l: 'f_job', t: 'text', dir: 'auto' },
    { n: 'website', l: 'f_website', t: 'url', dir: 'ltr', ph: 'ph_url' },
    { n: 'address', l: 'f_address', t: 'text', dir: 'auto' },
    { n: 'note', l: 'f_note', t: 'textarea', dir: 'auto' }
  ],
  card: [
    { n: 'name', l: 'f_fullname', t: 'text', req: 1, dir: 'auto' },
    { n: 'title', l: 'f_job', t: 'text', dir: 'auto' },
    { n: 'org', l: 'f_org', t: 'text', dir: 'auto' },
    { n: 'phone', l: 'f_phone', t: 'tel', dir: 'ltr', ph: 'ph_phone' },
    { n: 'whatsapp', l: 'f_whatsapp', t: 'tel', dir: 'ltr', ph: 'ph_phone' },
    { n: 'email', l: 'f_email', t: 'email', dir: 'ltr', ph: 'ph_email' },
    { n: 'website', l: 'f_website', t: 'url', dir: 'ltr', ph: 'ph_url' },
    { n: 'address', l: 'f_address', t: 'text', dir: 'auto' },
    { n: 'note', l: 'f_about', t: 'textarea', dir: 'auto' },
    { n: 'theme', l: 'f_theme', t: 'themes', wide: 1 },
    { n: 'lang', l: 'f_card_lang', t: 'select', opts: [['ar', 'العربية'], ['en', 'English']] }
  ],
  whatsapp: [
    { n: 'phone', l: 'f_phone', t: 'tel', req: 1, dir: 'ltr', ph: 'ph_phone' },
    { n: 'message', l: 'f_message', t: 'textarea', dir: 'auto', ph: 'ph_message' }
  ],
  email: [
    { n: 'to', l: 'f_to', t: 'email', req: 1, dir: 'ltr', ph: 'ph_email' },
    { n: 'subject', l: 'f_subject', t: 'text', dir: 'auto', ph: 'ph_subject' },
    { n: 'body', l: 'f_body', t: 'textarea', dir: 'auto' }
  ],
  sms: [
    { n: 'phone', l: 'f_phone', t: 'tel', req: 1, dir: 'ltr', ph: 'ph_phone' },
    { n: 'message', l: 'f_message', t: 'textarea', dir: 'auto', ph: 'ph_message' }
  ],
  phone: [{ n: 'phone', l: 'f_phone', t: 'tel', req: 1, dir: 'ltr', ph: 'ph_phone' }],
  location: [
    { n: 'lat', l: 'f_lat', t: 'text', req: 1, dir: 'ltr', ph: 'ph_lat', mode: 'decimal' },
    { n: 'lng', l: 'f_lng', t: 'text', req: 1, dir: 'ltr', ph: 'ph_lng', mode: 'decimal' },
    { n: 'label', l: 'f_place', t: 'text', dir: 'auto', ph: 'ph_place' }
  ],
  event: [
    { n: 'title', l: 'f_event_title', t: 'text', req: 1, dir: 'auto' },
    { n: 'start', l: 'f_start', t: 'datetime-local', req: 1 },
    { n: 'end', l: 'f_end', t: 'datetime-local' },
    { n: 'allday', l: 'f_allday', t: 'check' },
    { n: 'location', l: 'f_place', t: 'text', dir: 'auto', ph: 'ph_place' },
    { n: 'description', l: 'f_description', t: 'textarea', dir: 'auto' }
  ]
};

// Measured, not chosen: the largest logo that still decodes at ECC H at every
// PNG size, for the smallest code a QR can be (21 modules, version 1). A
// square plate covers more area at the same width, so its ceiling is lower.
const LOGO_MAX = { circle: 30, square: 20 };
const LOGO_DEFAULT = 18;

const DEFAULT_OPTS = { fg: '#000000', bg: '#ffffff', quiet: 4, ecc: 'M', size: '1024', logoRatio: LOGO_DEFAULT, logoShape: 'circle', logoPlate: true };
const STORE_KEY = 'qrforge.v1';

const state = {
  lang: 'ar',
  type: 'link',
  data: {},
  opts: { ...DEFAULT_OPTS },
  logo: null,
  logoDataUrl: null,
  payload: '',
  matrix: null
};

const $ = (id) => document.getElementById(id);
const t = (key) => (S[state.lang] && S[state.lang][key]) || S.ar[key] || key;

/* ---------------- language ---------------- */

function applyLang() {
  const html = document.documentElement;
  html.lang = state.lang;
  html.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
  $('langBtn').textContent = state.lang === 'ar' ? 'EN' : 'AR';
  $('langBtn').setAttribute('aria-label', state.lang === 'ar' ? 'Switch to English' : 'التبديل للعربي');
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (S[state.lang][key]) el.textContent = S[state.lang][key];
  });
  document.title = state.lang === 'ar' ? 'QRForge — مولّد أكواد QR مجاني' : 'QRForge — free QR code generator';
  showLogoControls(!!state.logo);
  $('typeTitle').textContent = t('t_' + state.type);
  $('typeHint').textContent = t('h_' + state.type);
  refreshLogoNote();
  applyLogoLimits();
  renderTabs();
  renderFields();
  render();
}

/* ---------------- type tabs ---------------- */

function renderTabs() {
  const box = $('types');
  box.innerHTML = '';
  TYPES.forEach((type) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'type';
    b.setAttribute('role', 'tab');
    b.dataset.type = type;
    b.setAttribute('aria-selected', String(type === state.type));
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICONS[type] +
      '" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg><span></span>';
    b.querySelector('span').textContent = t('t_' + type);
    b.addEventListener('click', () => selectType(type));
    box.appendChild(b);
  });
  const active = box.querySelector('[aria-selected="true"]');
  if (active && active.scrollIntoView && box.scrollWidth > box.clientWidth) {
    active.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}

function selectType(type) {
  if (state.type === type) return;
  state.type = type;
  document.querySelectorAll('.type').forEach((el) => {
    el.setAttribute('aria-selected', String(el.dataset.type === type));
  });
  $('typeTitle').textContent = t('t_' + type);
  $('typeHint').textContent = t('h_' + type);
  renderFields();
  render();
  flash($('fields'));
}

function dataFor(type) {
  if (!state.data[type]) state.data[type] = {};
  return state.data[type];
}

/* ---------------- fields ---------------- */

function renderFields() {
  const box = $('fields');
  const type = state.type;
  const values = dataFor(type);
  box.innerHTML = '';

  FIELDS[type].forEach((f) => {
    const wide = f.t === 'textarea' || f.t === 'check' || f.wide;
    const wrap = document.createElement('div');
    wrap.className = 'field' + (wide ? ' field-wide' : '');
    wrap.dataset.field = f.n;

    if (f.t === 'check') {
      const label = document.createElement('label');
      label.className = 'check';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.id = 'f_' + f.n;
      input.checked = !!values[f.n];
      input.addEventListener('change', () => {
        values[f.n] = input.checked;
        if (f.n === 'allday') {
          document.querySelectorAll('.field[data-field="start"], .field[data-field="end"]').forEach((el) => {
            const inp = el.querySelector('input');
            if (inp) inp.type = input.checked ? 'date' : 'datetime-local';
          });
        }
        render();
      });
      const span = document.createElement('span');
      span.textContent = t(f.l);
      label.appendChild(input);
      label.appendChild(span);
      wrap.appendChild(label);
      box.appendChild(wrap);
      return;
    }

    if (f.t === 'themes') {
      const label = document.createElement('label');
      label.textContent = t(f.l);
      wrap.appendChild(label);
      const pick = document.createElement('div');
      pick.className = 'theme-pick';
      pick.setAttribute('role', 'group');
      pick.setAttribute('aria-label', t(f.l));
      if (!values[f.n]) values[f.n] = CARD_THEMES[0].id;
      CARD_THEMES.forEach((theme) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'theme-chip';
        b.dataset.theme = theme.id;
        b.setAttribute('aria-pressed', String(values[f.n] === theme.id));
        const dot = document.createElement('span');
        dot.className = 'theme-dot';
        dot.style.background = theme.bg;
        dot.style.borderColor = theme.accent;
        const name = document.createElement('span');
        name.textContent = t(theme.key);
        b.appendChild(dot);
        b.appendChild(name);
        b.addEventListener('click', () => {
          values[f.n] = theme.id;
          pick.querySelectorAll('.theme-chip').forEach((x) => {
            x.setAttribute('aria-pressed', String(x === b));
          });
          render();
        });
        pick.appendChild(b);
      });
      wrap.appendChild(pick);
      box.appendChild(wrap);
      return;
    }

    const label = document.createElement('label');
    label.setAttribute('for', 'f_' + f.n);
    label.textContent = t(f.l);
    if (f.req) {
      const req = document.createElement('span');
      req.className = 'req';
      req.textContent = '*';
      req.setAttribute('aria-hidden', 'true');
      label.appendChild(req);
    }
    wrap.appendChild(label);

    let input;
    if (f.t === 'textarea') {
      input = document.createElement('textarea');
      input.rows = 3;
    } else if (f.t === 'select') {
      input = document.createElement('select');
      f.opts.forEach(([v, lab]) => {
        const o = document.createElement('option');
        o.value = v;
        o.textContent = lab;
        input.appendChild(o);
      });
    } else {
      input = document.createElement('input');
      input.type = f.t;
    }
    input.id = 'f_' + f.n;
    if (f.dir) input.dir = f.dir;
    if (f.ph) input.placeholder = t(f.ph);
    if (f.mode) input.inputMode = f.mode;
    if (f.req) input.required = true;

    if (f.t === 'select') input.value = values[f.n] || (f.opts && f.opts[0] ? f.opts[0][0] : '');
    else if (f.t !== 'check') input.value = values[f.n] == null ? '' : values[f.n];

    input.addEventListener('input', () => {
      values[f.n] = input.value;
      wrap.classList.remove('invalid');
      const err = wrap.querySelector('.field-error');
      if (err) err.remove();
      render();
    });
    input.addEventListener('change', () => {
      values[f.n] = input.value;
      render();
    });

    wrap.appendChild(input);
    box.appendChild(wrap);
  });
}

/* ---------------- render ---------------- */

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function flash(el) {
  if (!el || reduceMotion) return;
  el.classList.remove('is-in');
  void el.offsetWidth;
  el.classList.add('is-in');
}

function status(msg, kind) {
  const el = $('status');
  el.textContent = msg || '';
  el.className = 'status' + (kind ? ' ' + kind : '');
}

function showError(err) {
  document.querySelectorAll('.field.invalid').forEach((el) => el.classList.remove('invalid'));
  document.querySelectorAll('.field-error').forEach((el) => el.remove());
  if (!err) return;
  if (err instanceof QrError && err.field) {
    const wrap = document.querySelector('.field[data-field="' + err.field + '"]');
    if (wrap) {
      wrap.classList.add('invalid');
      const p = document.createElement('p');
      p.className = 'field-error';
      p.textContent = t(err.key);
      wrap.appendChild(p);
    }
  }
}

function drawPreview(matrix) {
  const canvas = $('preview');
  const cssW = canvas.clientWidth || 220;
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const size = Math.max(96, Math.round(cssW * dpr));
  const { width, height, data } = renderRGBA({
    count: matrix.count,
    modules: matrix.modules,
    size,
    quiet: state.opts.quiet,
    fg: state.opts.fg,
    bg: state.opts.bg,
    logo: state.logo,
    logoRatio: state.opts.logoRatio / 100,
    logoShape: state.opts.logoShape,
    logoPlate: state.opts.logoPlate
  });
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.putImageData(new ImageData(data, width, height), 0, 0);
}

let lastVersion = 0;

function requiredMissing(type, v) {
  const miss = [];
  FIELDS[type].forEach((f) => {
    if (f.req && !String(v[f.n] == null ? '' : v[f.n]).trim()) miss.push(f.n);
  });
  // WPA without a password is an empty form, not an invalid one.
  if (type === 'wifi' && (v.encryption || 'WPA') !== 'nopass' && !String(v.password || '').trim()) {
    miss.push('password');
  }
  return miss;
}

function setEmpty() {
  state.payload = '';
  state.matrix = null;
  const card = document.querySelector('.preview-card');
  if (card) card.classList.add('is-empty');
  $('previewHint').textContent = t('st_waiting');
  const canvas = $('preview');
  canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
  $('metaSize').textContent = '—';
  $('metaVersion').textContent = '—';
  $('payloadText').textContent = '';
  if ($('openCard')) $('openCard').hidden = true;
  ['pngBtn', 'svgBtn', 'copyBtn'].forEach((id) => { $(id).disabled = true; });
  $('contrastWarn').hidden = true;
  status('', '');
}

function render() {
  const card = document.querySelector('.preview-card');

  // Nothing typed yet is the empty state, never an error.
  if (requiredMissing(state.type, dataFor(state.type)).length) {
    showError(null);
    setEmpty();
    return;
  }

  let payload;
  try {
    payload = buildPayload(state.type, dataFor(state.type));
    showError(null);
  } catch (err) {
    showError(err);
    setEmpty();
    status(t(err && err.key ? err.key : 'err_generic'), 'err');
    return;
  }

  let matrix;
  try {
    matrix = generateMatrix(payload, state.opts.ecc);
  } catch (err) {
    showError(err);
    setEmpty();
    status(t(err && err.key ? err.key : 'err_generic'), 'err');
    return;
  }

  state.payload = payload;
  state.matrix = matrix;
  if (card) card.classList.remove('is-empty');

  drawPreview(matrix);

  const out = snapSize(Number(state.opts.size) || 1024, matrix.count + state.opts.quiet * 2);
  $('metaSize').textContent = out.size + '×' + out.size + ' px';
  $('metaVersion').textContent = 'v' + matrix.version + ' · ' + matrix.ecc;
  $('payloadText').textContent = payload;
  const open = $('openCard');
  if (open) {
    open.hidden = state.type !== 'card';
    if (state.type === 'card') open.href = payload;
  }
  ['pngBtn', 'svgBtn', 'copyBtn'].forEach((id) => { $(id).disabled = false; });
  if (!reduceMotion && matrix.version !== lastVersion && lastVersion !== 0) flash($('preview').parentElement);
  lastVersion = matrix.version;
  status('', '');

  const c = contrastRatio(parseColor(state.opts.fg), parseColor(state.opts.bg));
  const warn = $('contrastWarn');
  if (c < 3) {
    warn.textContent = t('st_contrast');
    warn.hidden = false;
  } else {
    warn.hidden = true;
  }
}

/* ---------------- export ---------------- */

function canvasFor(size) {
  const { width, height, data } = renderRGBA({
    count: state.matrix.count,
    modules: state.matrix.modules,
    size,
    quiet: state.opts.quiet,
    fg: state.opts.fg,
    bg: state.opts.bg,
    logo: state.logo,
    logoRatio: state.opts.logoRatio / 100,
    logoShape: state.opts.logoShape,
    logoPlate: state.opts.logoPlate
  });
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d').putImageData(new ImageData(data, width, height), 0, 0);
  return canvas;
}

function stamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes());
}

function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function markDone(btn) {
  if (reduceMotion) return;
  btn.classList.add('is-done');
  setTimeout(() => btn.classList.remove('is-done'), 700);
}

async function downloadPNG() {
  if (!state.matrix) return;
  const size = Number(state.opts.size) || 1024;
  const canvas = canvasFor(size);
  canvas.toBlob((blob) => {
    if (!blob) { status(t('err_generic'), 'err'); return; }
    saveBlob(blob, 'qrforge-' + state.type + '-' + canvas.width + '.png');
    status(t('st_png') + ' ' + canvas.width + '×' + canvas.height + ' px', 'ok');
    markDone($('pngBtn'));
  }, 'image/png');
}

function downloadSVG() {
  if (!state.matrix) return;
  const svg = buildSVG({
    count: state.matrix.count,
    modules: state.matrix.modules,
    quiet: state.opts.quiet,
    fg: state.opts.fg,
    bg: state.opts.bg,
    sizeMM: 50,
    title: 'QRForge — ' + t('t_' + state.type),
    logoDataUrl: state.logoDataUrl,
    logoRatio: state.opts.logoRatio / 100,
    logoShape: state.opts.logoShape,
    logoPlate: state.opts.logoPlate
  });
  saveBlob(new Blob([svg], { type: 'image/svg+xml' }), 'qrforge-' + state.type + '.svg');
  status(t('st_svg'), 'ok');
  markDone($('svgBtn'));
}

async function copyImage() {
  if (!state.matrix) return;
  const canvas = canvasFor(Number(state.opts.size) || 1024);
  try {
    if (!window.ClipboardItem || !navigator.clipboard || !navigator.clipboard.write) throw new Error('unsupported');
    const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    status(t('st_copy'), 'ok');
    markDone($('copyBtn'));
  } catch (e) {
    status(t('st_copy_fail'), 'err');
  }
}

/* ---------------- logo ---------------- */

let prevEcc = null;

function refreshLogoNote() {
  const note = $('logoNote');
  if (!note) return;
  if (!state.logo) { note.textContent = ''; return; }
  // With correction at H the static hint already says so; only warn when it is not.
  note.textContent = state.opts.ecc === 'H' ? '' : t('st_logo_big');
}

async function loadLogo(file) {
  if (!file || !/^image\//.test(file.type)) return;
  try {
    const bitmap = await createImageBitmap(file);
    const max = 320;
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(8, Math.round(bitmap.width * scale));
    const h = Math.max(8, Math.round(bitmap.height * scale));

    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.drawImage(bitmap, 0, 0, w, h);
    const pixels = ctx.getImageData(0, 0, w, h).data;
    state.logo = { width: w, height: h, data: pixels };

    // A round logo has transparent corners; pick the frame to match it.
    const corners = [[2, 2], [w - 3, 2], [2, h - 3], [w - 3, h - 3]];
    let clear = 0;
    corners.forEach(([x, y]) => { if (pixels[(y * w + x) * 4 + 3] < 40) clear++; });
    state.opts.logoShape = clear >= 3 ? 'circle' : 'square';
    document.querySelectorAll('.seg-btn').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.shape === state.opts.logoShape));
    });

    const s = document.createElement('canvas');
    const sm = Math.min(1, 192 / Math.max(bitmap.width, bitmap.height));
    s.width = Math.max(8, Math.round(bitmap.width * sm));
    s.height = Math.max(8, Math.round(bitmap.height * sm));
    s.getContext('2d').drawImage(bitmap, 0, 0, s.width, s.height);
    state.logoDataUrl = s.toDataURL('image/png');

    if (bitmap.close) bitmap.close();

    if (state.opts.ecc !== 'H') {
      prevEcc = state.opts.ecc;
      state.opts.ecc = 'H';
      $('ecc').value = 'H';
    }
    refreshLogoNote();
    $('logoClear').hidden = false;
    showLogoControls(true);
    save();
    render();
  } catch (e) {
    status(t('err_generic'), 'err');
  }
}

function clearLogo() {
  state.logo = null;
  state.logoDataUrl = null;
  $('logoFile').value = '';
  $('logoClear').hidden = true;
  showLogoControls(false);
  $('logoNote').textContent = '';
  if (prevEcc) {
    state.opts.ecc = prevEcc;
    $('ecc').value = prevEcc;
    prevEcc = null;
  }
  refreshLogoNote();
  save();
  render();
}

/* ---------------- options ---------------- */

function setColor(which, value) {
  const ok = /^#?[0-9a-f]{3}([0-9a-f]{3})?$/i.test(String(value).trim());
  if (!ok) return false;
  let hex = String(value).trim();
  if (hex[0] !== '#') hex = '#' + hex;
  state.opts[which] = hex.toLowerCase();
  const colorEl = $(which === 'fg' ? 'fgColor' : 'bgColor');
  const textEl = $(which === 'fg' ? 'fgHex' : 'bgHex');
  const six = hex.length === 4 ? '#' + hex.slice(1).split('').map((c) => c + c).join('') : hex;
  colorEl.value = six;
  textEl.value = state.opts[which];
  save();
  render();
  return true;
}

function wireOptions() {
  $('fgColor').addEventListener('input', (e) => setColor('fg', e.target.value));
  $('bgColor').addEventListener('input', (e) => setColor('bg', e.target.value));
  $('fgHex').addEventListener('change', (e) => {
    if (!setColor('fg', e.target.value)) e.target.value = state.opts.fg;
  });
  $('bgHex').addEventListener('change', (e) => {
    if (!setColor('bg', e.target.value)) e.target.value = state.opts.bg;
  });

  $('quiet').addEventListener('input', (e) => {
    state.opts.quiet = Number(e.target.value);
    $('quietOut').textContent = String(state.opts.quiet);
    save();
    render();
  });

  $('ecc').addEventListener('change', (e) => {
    state.opts.ecc = e.target.value;
    refreshLogoNote();
    save();
    render();
  });

  $('size').addEventListener('change', (e) => {
    state.opts.size = e.target.value;
    save();
  });

  $('logoFile').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) loadLogo(file);
  });
  $('logoClear').addEventListener('click', clearLogo);

  $('logoSize').addEventListener('input', (e) => {
    state.opts.logoRatio = Number(e.target.value);
    $('logoSizeOut').textContent = state.opts.logoRatio + '%';
    save();
    render();
  });

  $('logoPlate').addEventListener('change', (e) => {
    state.opts.logoPlate = e.target.checked;
    save();
    render();
  });

  document.querySelectorAll('.seg-btn').forEach((b) => {
    b.addEventListener('click', () => {
      state.opts.logoShape = b.dataset.shape;
      document.querySelectorAll('.seg-btn').forEach((x) => {
        x.setAttribute('aria-pressed', String(x === b));
      });
      applyLogoLimits();
      save();
      render();
    });
  });

  $('resetBtn').addEventListener('click', () => {
    state.opts = { ...DEFAULT_OPTS };
    syncOptions();
    if (state.logo) clearLogo();
    save();
    render();
    status(t('opt_hint'), '');
  });

  $('pngBtn').addEventListener('click', downloadPNG);
  $('svgBtn').addEventListener('click', downloadSVG);
  $('copyBtn').addEventListener('click', copyImage);
}

function syncOptions() {
  $('fgColor').value = state.opts.fg;
  $('fgHex').value = state.opts.fg;
  $('bgColor').value = state.opts.bg;
  $('bgHex').value = state.opts.bg;
  $('quiet').value = String(state.opts.quiet);
  $('quietOut').textContent = String(state.opts.quiet);
  $('ecc').value = state.opts.ecc;
  $('size').value = state.opts.size;
  applyLogoLimits();
  $('logoPlate').checked = state.opts.logoPlate;
  document.querySelectorAll('.seg-btn').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.shape === state.opts.logoShape));
  });
}

function applyLogoLimits() {
  const max = LOGO_MAX[state.opts.logoShape] || LOGO_MAX.circle;
  if (state.opts.logoRatio > max) state.opts.logoRatio = max;
  const slider = $('logoSize');
  slider.max = String(max);
  slider.value = String(state.opts.logoRatio);
  $('logoSizeOut').textContent = state.opts.logoRatio + '%';
  $('logoSizeHint').textContent = t('logo_size_hint').split('{max}').join(String(max));
}

function showLogoControls(on) {
  ['logoSizeOpt', 'logoShapeOpt', 'logoPlateOpt'].forEach((id) => { $(id).hidden = !on; });
}

/* ---------------- persistence ---------------- */

function save() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify({
      lang: state.lang, type: state.type, opts: state.opts
    }));
  } catch (e) { /* private mode: nothing breaks, it just forgets */ }
}

function restore() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return;
    const v = JSON.parse(raw);
    if (v.lang === 'ar' || v.lang === 'en') state.lang = v.lang;
    if (TYPES.includes(v.type)) state.type = v.type;
    if (v.opts && typeof v.opts === 'object') {
      const o = v.opts;
      if (/^#[0-9a-f]{6}$/i.test(o.fg || '')) state.opts.fg = o.fg;
      if (/^#[0-9a-f]{6}$/i.test(o.bg || '')) state.opts.bg = o.bg;
      if (Number.isInteger(o.quiet) && o.quiet >= 0 && o.quiet <= 10) state.opts.quiet = o.quiet;
      if (['L', 'M', 'Q', 'H'].includes(o.ecc)) state.opts.ecc = o.ecc;
      if (['256', '384', '512', '768', '1024', '2048'].includes(String(o.size))) state.opts.size = String(o.size);
      if (Number.isFinite(o.logoRatio) && o.logoRatio >= 12 && o.logoRatio <= 30) state.opts.logoRatio = Math.round(o.logoRatio);
      if (o.logoShape === 'circle' || o.logoShape === 'square') state.opts.logoShape = o.logoShape;
      if (typeof o.logoPlate === 'boolean') state.opts.logoPlate = o.logoPlate;
    }
  } catch (e) { /* ignore a broken entry */ }
}

/* ---------------- chrome: header height, scroll settle ---------------- */

function measureHeader() {
  const bar = document.querySelector('.topbar');
  document.documentElement.style.setProperty('--header-h', Math.round(bar.offsetHeight) + 'px');
}

function wireChrome() {
  measureHeader();
  if (window.ResizeObserver) new ResizeObserver(measureHeader).observe(document.querySelector('.topbar'));
  window.addEventListener('resize', measureHeader);

  const bar = document.querySelector('.topbar');
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      bar.classList.toggle('is-scrolled', window.scrollY > 6);
      ticking = false;
    });
  }, { passive: true });

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { if (state.matrix) drawPreview(state.matrix); }, 150);
  });
}

/* ---------------- boot ---------------- */

function init() {
  restore();
  syncOptions();
  wireOptions();
  wireChrome();

  $('langBtn').addEventListener('click', () => {
    state.lang = state.lang === 'ar' ? 'en' : 'ar';
    save();
    applyLang();
  });

  showLogoControls(!!state.logo);
  $('typeTitle').textContent = t('t_' + state.type);
  $('typeHint').textContent = t('h_' + state.type);
  applyLang();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => { /* offline is a bonus, not a blocker */ });
    });
  }
}

init();
