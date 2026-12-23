/* Ocean Rise 3PL public pages. Plain script, no libraries, no server calls. Used by the seven pages that home/build.py writes. */
'use strict';
/* ---------- fill these in: an empty value keeps its line off the page until it is known ---------- */
const CONTACT = {
  phone: '',                      // e.g. '+9665XXXXXXXX' (also makes the WhatsApp link)
  email: 'info@oceanrise3pl.com',
  address: { ar: '', en: '' },
  cr: '7055157536',               // commercial registration
  license: '',                    // light transport licence number from the Transport General Authority
  linkedin: '', x: ''
};
/* partners: { name: 'اسم الشريك', logo: 'home/img/partners/name.webp' }. The section stays hidden while the list is empty. */
const PARTNERS = [];
/* ------------------------------------------------------------------------------------------- */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, bar = $('#top'), form = $('#form');
let EN = false;
const L = (ar, en) => (EN ? en : ar);
/* the same words as drawn text, when the page carries them (see home/build.py) */
const art = s => { const t = $$('template[data-ink]').find(x => x.dataset.ink === s); return t ? t.innerHTML : s; };
const ink = (ar, en) => (EN ? en : art(ar));

/* ---------- partners ---------- */
function partners() {
  if (!$('#partners')) return;
  $('#partners').hidden = !PARTNERS.length;
  $('#logos').replaceChildren(...PARTNERS.map(p => { const li = document.createElement('li'), i = new Image(); i.src = p.logo; i.alt = p.name; i.loading = 'lazy'; li.append(i); return li; }));
}

/* ---------- language ---------- */
const store = { get() { try { return localStorage.getItem('or-home-lang'); } catch (e) { return null; } }, set(v) { try { localStorage.setItem('or-home-lang', v); } catch (e) { /* private mode */ } } };
const texts = $$('[data-en]').map(el => ({ el, ar: el.innerHTML, en: el.dataset.en })), alts = $$('[data-en-alt]').map(el => ({ el, ar: el.alt, en: el.dataset.enAlt }));
const TITLE = document.title, TITLE_EN = $('title').dataset.titleEn;
function setLang(en) {
  EN = en; root.lang = en ? 'en' : 'ar'; root.dir = en ? 'ltr' : 'rtl';
  texts.forEach(x => { if (en) x.el.textContent = x.en; else x.el.innerHTML = x.ar; });   // x.ar is this page's own markup: a heading keeps its drawn words alts.forEach(x => { x.el.alt = en ? x.en : x.ar; });
  document.title = en ? TITLE_EN : TITLE;
  $$('.lang').forEach(b => { b.innerHTML = art(en ? 'العربية' : 'English'); b.lang = en ? 'ar' : 'en'; b.setAttribute('href', en ? '#ar' : '#en'); });
  $('#menu').setAttribute('aria-label', L('القائمة الرئيسية', 'Main menu')); $('#burger').setAttribute('aria-label', L('القائمة', 'Menu'));
  contacts(); partners(); if (form) { stub(); if (!$('#done').hidden) showDone(); $('#q-err').textContent = ''; }
}
$$('.lang').forEach(b => b.addEventListener('click', e => { e.preventDefault(); store.set(EN ? 'ar' : 'en'); setLang(!EN); }));

/* ---------- menu on small screens ---------- */
const burger = $('#burger');
function menu(open) { bar.classList.toggle('open', open); burger.setAttribute('aria-expanded', open); document.body.style.overflow = open ? 'hidden' : ''; }
burger.addEventListener('click', () => menu(burger.getAttribute('aria-expanded') !== 'true'));
bar.addEventListener('click', e => { if (e.target.closest('a')) menu(false); });
addEventListener('keydown', e => { if (e.key === 'Escape' && bar.classList.contains('open')) { menu(false); burger.focus(); } });
matchMedia('(min-width:1121px)').addEventListener('change', () => menu(false));

/* ---------- contact ---------- */
function contacts() {
  if (!$('#contactList')) return;
  const c = CONTACT, a = (h, s) => `<a href="${h}" ${h.startsWith('http') ? 'target="_blank" rel="noopener"' : ''} dir="ltr">${s}</a>`;
  const soc = [c.linkedin && a(c.linkedin, 'LinkedIn'), c.x && a(c.x, 'X')].filter(Boolean).join(' · ');
  $('#contactList').innerHTML = [
    [ink('الهاتف وواتساب', 'Phone and WhatsApp'), c.phone ? a('tel:' + c.phone, c.phone) + ' · ' + a('https://wa.me/' + c.phone.replace(/\D/g, ''), 'WhatsApp') : ''],
    [ink('البريد الإلكتروني', 'Email'), c.email ? a('mailto:' + c.email, ink(c.email, c.email)) : ''],
    [ink('السجل التجاري', 'Commercial registration'), c.cr ? `<span dir="ltr">${ink(c.cr, c.cr)}</span>` : ''],
    [ink('المقر', 'Head office'), c.address.ar ? L(c.address.ar, c.address.en || c.address.ar) : ''],
    [ink('ترخيص النقل الخفيف', 'Light transport licence'), c.license ? `<span dir="ltr">${c.license}</span>` : ''],
    ['LinkedIn · X', soc]
  ].filter(([, v]) => v).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
}

/* ---------- quote: opens a ready e-mail; nothing is stored or sent from this page ---------- */
const F = form && form.elements;
const service = () => $(`label[for=s${+F.service.value + 1}] span`).textContent.trim();
function stub() { $('#stubName').textContent = F.org.value.trim() || F.name.value.trim(); $('#stubCity').textContent = F.city.value.trim(); $('#stubSvc').innerHTML = $(`label[for=s${+F.service.value + 1}] span`).innerHTML; }
const body = () => [[L('الاسم', 'Name'), F.name], [L('اسم المنشأة', 'Business name'), F.org], [L('رقم الجوال', 'Mobile number'), F.phone], [L('البريد الإلكتروني', 'Email'), F.mail], [L('المدينة', 'City'), F.city], [L('نوع الطلب', 'Request type'), { value: service() }], [L('متوسط الطلبات أو الطرود اليومية، وتفاصيل أخرى', 'Average daily orders or parcels, and other details'), F.more]]
  .filter(([, f]) => f.value.trim()).map(([k, f]) => `${k}: ${f.value.trim()}`).join('\n');
const mailto = () => `mailto:${CONTACT.email}?subject=${encodeURIComponent(L('طلب عرض سعر', 'Quote request') + ' · ' + (F.org.value.trim() || F.name.value.trim()))}&body=${encodeURIComponent(body())}`;
if (form) {
form.addEventListener('input', e => { e.target.removeAttribute('aria-invalid'); stub(); });
form.addEventListener('submit', e => {
  e.preventDefault();
  const bad = [F.name, F.phone].filter(f => !f.value.trim()); [F.name, F.phone].forEach(f => f.toggleAttribute('aria-invalid', false)); bad.forEach(f => f.setAttribute('aria-invalid', 'true'));
  $('#q-err').innerHTML = bad.length ? ink('فضلًا اكتب الاسم ورقم الجوال.', 'Please enter your name and mobile number.') : '';
  if (bad.length) { bad[0].focus(); return; }
  form.hidden = true; form.style.display = 'none'; showDone(); $('#done').focus(); location.href = mailto();
});
}
function showDone() {
  const d = $('#done'); d.hidden = false;
  d.innerHTML = `<h3>${ink('طلبك جاهز في بريدك', 'Your request is ready in your email')}</h3><div>${ink('اضغط إرسال في برنامج البريد ليصلنا طلبك. إذا لم يفتح البريد، انسخ الطلب وأرسله إلى', 'Press send in your email app so it reaches us. If it did not open, copy the request and send it to')} <b dir="ltr">${ink(CONTACT.email, CONTACT.email)}</b></div>
    <p><a class="btn" href="#" id="d-open">${ink('افتح البريد', 'Open email')}</a><button class="btn line" type="button" id="d-copy">${ink('انسخ الطلب', 'Copy request')}</button><button class="btn line" type="button" id="d-back">${ink('تعديل', 'Edit')}</button></p>`;
  $('#d-open').href = mailto();
  $('#d-copy').onclick = async ev => { const b = ev.currentTarget; try { await navigator.clipboard.writeText(body()); b.innerHTML = ink('تم النسخ', 'Copied'); } catch (x) { b.innerHTML = ink('تعذّر النسخ', 'Copy failed'); } };
  $('#d-back').onclick = () => { d.hidden = true; d.innerHTML = ''; form.hidden = false; form.style.display = ''; F.name.focus(); };
}

/* /contact/?service=2 opens the form with that request chosen */
function choose(n) { if (form && F.service[n]) { F.service.value = String(n); stub(); } }
const asked = new URLSearchParams(location.search).get('service'); if (asked) choose(asked);

setLang(location.hash === '#en' || (location.hash !== '#ar' && store.get() === 'en'));
