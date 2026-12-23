/* Ocean Rise 3PL home page. Plain script, no libraries, no server calls. Used by /index.html only. */
'use strict';
/* ---------- fill these in: a [bracketed] value is still waiting for the real one ---------- */
const CONTACT = {
  phone: '',                      // e.g. '+9665XXXXXXXX' (also makes the WhatsApp link)
  email: 'info@oceanrise3pl.com',
  address: { ar: '', en: '' },
  linkedin: '', x: ''
};
/* ------------------------------------------------------------------------------------------- */
const GRID = [[[169.7,37.2],[178.8,93.0],[176.9,145.7],[174.8,179.8],[172.0,213.9],[168.2,254.2],[169.6,294.5],[184.1,325.5],[200.1,359.6],[222.7,396.8],[250.6,434.0],[278.4,468.1],[313.2,505.3],[334.9,539.4]],[[196.0,37.2],[202.7,93.0],[209.0,145.7],[213.1,179.8],[220.3,213.9],[230.8,254.2],[241.4,294.5],[249.5,325.5],[261.5,359.6],[280.3,396.8],[299.0,434.0],[316.3,468.1],[334.4,505.3],[343.9,539.4]],[[229.5,37.2],[237.7,93.0],[245.5,145.7],[250.5,179.8],[258.0,213.9],[268.5,254.2],[279.1,294.5],[287.2,325.5],[297.8,359.6],[312.4,396.8],[327.0,434.0],[340.4,468.1],[354.5,505.3],[362.5,539.4]],[[265.1,37.2],[274.1,93.0],[282.5,145.7],[288.0,179.8],[295.7,213.9],[306.2,254.2],[316.8,294.5],[324.9,325.5],[334.3,359.6],[345.4,396.8],[356.6,434.0],[366.8,468.1],[377.4,505.3],[382.2,539.4]],[[305.7,37.2],[314.7,93.0],[323.1,145.7],[328.6,179.8],[335.5,213.9],[344.5,254.2],[353.6,294.5],[360.5,325.5],[367.6,359.6],[374.0,396.8],[380.5,434.0],[386.4,468.1],[392.9,505.3],[398.8,539.4]],[[346.3,37.2],[355.3,93.0],[363.7,145.7],[369.2,179.8],[375.3,213.9],[382.8,254.2],[390.3,294.5],[396.1,325.5],[401.4,359.6],[404.8,396.8],[408.3,434.0],[411.5,468.1],[415.1,505.3],[419.9,539.4]],[[399.4,37.2],[409.1,93.0],[418.2,145.7],[424.1,179.8],[430.8,213.9],[439.1,254.2],[447.4,294.5],[453.7,325.5],[458.9,359.6],[460.9,396.8],[462.8,434.0],[464.7,468.1],[466.7,505.3],[468.5,539.4]],[[456.1,37.2],[467.3,93.0],[477.9,145.7],[484.7,179.8],[491.7,213.9],[500.0,254.2],[508.3,294.5],[514.6,325.5],[519.8,359.6],[521.8,396.8],[523.7,434.0],[525.6,468.1],[527.6,505.3],[529.4,539.4]]];
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement; root.classList.add('js');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let EN = false;
const L = (ar, en) => (EN ? en : ar);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/* ---------- the trip engine: same rules as the original page ---------- */
const COL = ['#E8A91C', '#FFFFFF', '#5FD3C6'];
const rnd = n => Math.floor(Math.random() * n);
const node = () => [rnd(GRID.length), 1 + rnd(GRID[0].length - 2)];
const far = a => { let b; do { b = node(); } while (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < 5); return b; };
const route = (a, b) => {
  const out = []; let [i, j] = a;
  const goJ = t => { while (j !== t) { j += Math.sign(t - j); out.push([i, j]); } };
  const goI = t => { while (i !== t) { i += Math.sign(t - i); out.push([i, j]); } };
  goJ(j + Math.round((b[1] - j) * Math.random())); goI(b[0]); goJ(b[1]);
  return out;
};
const xy = n => GRID[n[0]][n[1]];
const lenOf = (pos, path) => { let p = pos, s = 0; for (const n of path) { const q = xy(n); s += Math.hypot(q[0] - p[0], q[1] - p[1]); p = q; } return s; };
const leg = (d, path) => { d.path = path; d.total = lenOf(d.pos, path) || 1; };
const newOrder = from => { const shop = far(from), d = { at: from, pos: xy(from), shop, home: far(shop), phase: 0, wait: 0 }; leg(d, route(from, shop)); return d; };
const SPEED = 32.5;                                    // map units a second (2.6 every 80 ms, as before)
function step(d, dt) {
  if (d.wait > 0) { d.wait -= dt; return d.wait <= 0 && d.phase === 2 ? newOrder(d.at) : d; }
  let left = SPEED * dt;
  while (left > 0 && d.path.length) {
    const t = xy(d.path[0]), dx = t[0] - d.pos[0], dy = t[1] - d.pos[1], len = Math.hypot(dx, dy);
    if (len <= left) { d.pos = t; d.at = d.path.shift(); left -= len; } else { d.pos = [d.pos[0] + dx / len * left, d.pos[1] + dy / len * left]; left = 0; }
  }
  if (!d.path.length) { if (d.phase === 0) { d.phase = 1; leg(d, route(d.at, d.home)); d.wait = 1.2; } else { d.phase = 2; d.wait = 2.4; } }
  return d;
}
let drivers = [newOrder([1, 3]), newOrder([4, 8]), newOrder([6, 5])];
const WORDS = [['في الطريق إلى المطعم', 'On the way to the restaurant'], ['استلم الطلب، متجه للعميل', 'Order picked up, heading to the customer'], ['تم التسليم', 'Delivered']];

const BAG = c => `<rect x="-10" y="-10" width="20" height="20" rx="5" fill="${c}"/><path d="M-5 -2H5L4 6H-4ZM-2.5 -2V-4A2.5 2.5 0 0 1 2.5 -4V-2" fill="none" stroke="#121517" stroke-width="1.6"/>`;
const HOUSE = c => `<circle r="12" fill="#121517" stroke="${c}" stroke-width="2.5"/><path d="M-6 0L0 -6L6 0M-4 -1V5H4V-1" fill="none" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"/>`;
const CAT = c => `<path d="M0 3C-6 -7 -17 -14 -17 -25A17 17 0 1 1 17 -25C17 -14 6 -7 0 3Z" fill="${c}"/><image href="home/img/pin-s.webp" x="-14" y="-40" width="28" height="39"/>`;
const order = c => `<g><path data-k="p" fill="none" stroke="${c}" stroke-width="3" stroke-dasharray="7 5" stroke-linejoin="round"/><g data-k="s">${BAG(c)}<circle class="ring" r="12" stroke="${c}" visibility="hidden"/></g><g data-k="h">${HOUSE(c)}<circle class="ring" r="13" stroke="${c}" visibility="hidden"/></g></g>`;
const cat = c => `<g data-k="d">${CAT(c)}<circle class="ring" r="13" cy="-25" stroke="${c}" visibility="hidden"/></g>`;
const live = $('#live'); live.innerHTML = COL.map(order).join('') + COL.map(cat).join('');
const V = COL.map((_, k) => { const g = live.children[k], d = live.children[k + 3], f = s => g.querySelector(`[data-k=${s}]`); return { g, d, p: f('p'), s: f('s'), h: f('h') }; });
const at = (el, p) => el.setAttribute('transform', `translate(${p[0].toFixed(1)} ${p[1].toFixed(1)})`);
const line = d => (d.path.length ? 'M' + [d.pos, ...d.path.map(xy)].map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') : 'M0 0');
const ring = (el, on) => { const r = el.querySelector('.ring'), v = on ? 'visible' : 'hidden'; if (r.getAttribute('visibility') !== v) r.setAttribute('visibility', v); };

/* the camera follows the step being read */
const map = $('#map'), stage = $('#stage'), cam = { x: 280, y: 280, w: 560 };
let stepNow = -1, box = { w: 1, h: 1 };
const measure = () => { const b = stage.getBoundingClientRect(); box = { w: b.width || 1, h: b.height || 1 }; };
function shot() {
  const d = drivers[0], wide = { x: 300, y: 290, w: 560 };
  if (stepNow === 0) { const s = xy(d.shop); return { x: s[0], y: s[1], w: 260 }; }
  if (stepNow === 1) return wide;
  if (stepNow === 2) return { x: d.pos[0], y: d.pos[1] - 12, w: 220 };
  if (stepNow === 3) { const h = xy(d.home); return { x: h[0], y: h[1], w: 280 }; }
  return wide;
}
function paintMap(dt) {
  const t = shot(), k = calm.matches ? 1 : 1 - Math.exp(-dt * 2.6), r = box.h / box.w;
  cam.x += (t.x - cam.x) * k; cam.y += (t.y - cam.y) * k; cam.w += (t.w - cam.w) * k;
  let w = Math.min(cam.w, 560, 560 / r), h = w * r;
  const x = clamp(cam.x - w / 2, 0, 560 - w), y = clamp(cam.y - h / 2, 0, 560 - h);
  map.setAttribute('viewBox', `${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)}`);
  drivers.forEach((d, i) => {
    const v = V[i]; at(v.d, d.pos); at(v.s, xy(d.shop)); at(v.h, xy(d.home)); v.p.setAttribute('d', line(d));
    const solo = stepNow === 0 || stepNow === 2 || stepNow === 3;
    v.g.classList.toggle('dim', solo && i > 0); v.d.classList.toggle('dim', solo && i > 0);
    ring(v.s, i === 0 && stepNow === 0); ring(v.h, i === 0 && stepNow === 3); ring(v.d, i === 0 ? stepNow === 1 || stepNow === 2 : false);
  });
}
let said = '';
function words() {
  const key = EN + stepNow + drivers.map(d => d.phase).join(''); if (key === said) return; said = key;
  $('#status').innerHTML = drivers.map((d, i) => `<li class="${i ? '' : 'focus'}" style="--c:${COL[i]}"><i></i><b>${L('مندوب', 'Courier')} ${i + 1}</b> ${L(...WORDS[d.phase])}</li>`).join('');
  const d = drivers[1]; $('#pState').textContent = L(...WORDS[d.phase]);
  $$('#pSteps li').forEach((li, i) => li.classList.toggle('on', i === d.phase));
}
/* the phone in the first service shows courier 2 of the same trip */
const mini = $('#mini'), ml = $('#miniLive'); ml.innerHTML = order('#E8A91C') + cat('#E8A91C');
const M = { p: ml.querySelector('[data-k=p]'), s: ml.querySelector('[data-k=s]'), h: ml.querySelector('[data-k=h]'), d: ml.querySelector('[data-k=d]') };
function paintMini() {
  const d = drivers[1]; at(M.d, d.pos); at(M.s, xy(d.shop)); at(M.h, xy(d.home)); M.p.setAttribute('d', line(d));
  mini.setAttribute('viewBox', `${clamp(d.pos[0] - 80, 0, 400).toFixed(1)} ${clamp(d.pos[1] - 110, 0, 360).toFixed(1)} 160 200`);
  const part = d.path.length ? 1 - lenOf(d.pos, d.path) / d.total : 1;
  $('#pBar').style.scale = `${(d.phase === 2 ? 1 : d.phase * .5 + part * .5).toFixed(3)} 1`;
}

/* ---------- scroll: one frame loop, only for what is on screen ---------- */
const seen = new Set(), vis = new IntersectionObserver(es => { es.forEach(e => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target))); wake(); });
const px = $$('[data-px]'), hero = $('#start'), door = $('#door'), disc = $('#disc'), phone = $('.phone'), steps = $$('#steps li');
const drawn = door.querySelector('.draw'), runner = door.querySelector('.runner');
[stage, phone, hero, door, disc, ...px].forEach(e => vis.observe(e));
const stops = $$('[data-stop]'), rail = $('#rail'), bar = $('#top');
let dirty = true, raf = 0, last = 0;
function onScroll() {
  const H = innerHeight, Y = scrollY, max = root.scrollHeight - H;
  bar.style.setProperty('--p', clamp(Y / max).toFixed(4));
  bar.classList.toggle('mid', Y > 8);
  bar.classList.toggle('solid', Y > hero.offsetHeight - 80);
  let here = 0; stops.forEach((s, i) => { if (s.getBoundingClientRect().top < H * .5) here = i; });
  if (Y >= max - 4) here = stops.length - 1;
  if (rail.dataset.i !== String(here)) {
    rail.dataset.i = here; const a = $$('a', rail)[here];
    rail.style.setProperty('--y', a.offsetTop + 'px');
    $$('a', rail).forEach((x, i) => (i === here ? x.setAttribute('aria-current', 'step') : x.removeAttribute('aria-current')));
    $$('#menu a').forEach(x => x.classList.toggle('here', x.hash === '#' + stops[here].id));
  }
  let n = -1; const mid = H * (innerWidth <= 760 ? .74 : .55);
  steps.forEach((li, i) => { if (li.getBoundingClientRect().top < mid) n = i; });
  if (steps[3].getBoundingClientRect().bottom < 0) n = -1;
  if (n !== stepNow) { stepNow = n; steps.forEach((li, i) => li.classList.toggle('on', i === Math.max(0, n))); }
  if (calm.matches) return;
  if (seen.has(hero)) hero.style.setProperty('--s', clamp(Y / H).toFixed(3));
  px.forEach(e => { if (!seen.has(e)) return; const b = e.parentElement.getBoundingClientRect(); e.style.transform = `translateY(${((b.top + b.height / 2 - H / 2) * e.dataset.px).toFixed(1)}px)`; });
  if (seen.has(door)) {
    const b = door.getBoundingClientRect(), d = clamp((H * .92 - b.top) / (H * .62 + b.height * .4)); door.style.setProperty('--d', d.toFixed(4)); place(d);
  }
  if (seen.has(disc)) { const b = disc.getBoundingClientRect(); disc.style.setProperty('--o', clamp((H - b.top) / (H * .55 + b.height * .5)).toFixed(4)); }
}
/* the door-to-door route has its own drawing on phones */
const phoneW = matchMedia('(max-width:760px)'); let doorLen = 1;
function doorShape() {
  const m = phoneW.matches, d = m ? 'M306 50V150H60V260H306V370H70' : 'M1130 70H860V230H560V90H300V210H78';
  door.setAttribute('viewBox', m ? '0 0 350 430' : '0 0 1200 300'); door.querySelectorAll('.ghost,.draw').forEach(p => p.setAttribute('d', d));
  door.querySelector('.from').setAttribute('transform', m ? 'translate(306 50) scale(.86)' : 'translate(1130 70)');
  door.querySelector('.home').setAttribute('transform', m ? 'translate(46 370) scale(.86)' : 'translate(70 210)');
  door.style.setProperty('--sw', m ? 6 : 7); doorLen = drawn.getTotalLength();
}
doorShape(); phoneW.addEventListener('change', () => { doorShape(); touch(); });
function place(d) { const p = drawn.getPointAtLength(doorLen * d); runner.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`); door.classList.toggle('arrived', d > .985); }
place(1);
function frame(now) {
  raf = 0; const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
  if (dirty) { dirty = false; onScroll(); }
  const m = seen.has(stage), f = seen.has(phone);
  if (m || f) { if (!calm.matches) drivers = drivers.map(d => step(d, dt)); if (m) paintMap(dt); if (f) paintMini(); words(); }
  if (((m || f) && !calm.matches) || dirty) wake();
}
function wake() { if (!raf && !document.hidden) raf = requestAnimationFrame(frame); }
const touch = () => { dirty = true; wake(); };
addEventListener('scroll', touch, { passive: true }); addEventListener('resize', () => { measure(); rail.dataset.i = ''; touch(); });
document.addEventListener('visibilitychange', wake); calm.addEventListener('change', touch);

/* reveal once */
const rev = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); rev.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
$$('[data-r]').forEach(e => rev.observe(e));

/* ---------- drawn parts ---------- */
$('#streaks').innerHTML = [[4, 40], [15, 58], [27, 88], [39, 72], [51, 100], [63, 80], [75, 92], [86, 60], [97, 44]].map(([y, w], i) => `<i style="top:${y}%;width:${w}%;animation-delay:${-i * .37}s"></i>`).join('');
$('#shift').innerHTML = [[[4, 34], [52, 40]], [[16, 44], [70, 26]], [[0, 26], [36, 52]], [[24, 62]]].map((r, i) => `<div><img src="home/img/pin-s.webp" alt="" width="222" height="310" loading="lazy"><span class="lane">${r.map(([a, l], j) => `<i style="--a:${a}%;--l:${l}%;--c:${COL[(i + j) % 3]};--t:${(i * .12 + j * .2).toFixed(2)}s"></i>`).join('')}</span></div>`).join('');
rev.observe($('#shift'));

/* ---------- language ---------- */
const store = { get() { try { return localStorage.getItem('or-home-lang'); } catch (e) { return null; } }, set(v) { try { localStorage.setItem('or-home-lang', v); } catch (e) { /* private mode */ } } };
const texts = $$('[data-en]').map(el => ({ el, ar: el.textContent, en: el.dataset.en })), alts = $$('[data-en-alt]').map(el => ({ el, ar: el.alt, en: el.dataset.enAlt }));
const TITLE = document.title;
function setLang(en) {
  EN = en; root.lang = en ? 'en' : 'ar'; root.dir = en ? 'ltr' : 'rtl';
  texts.forEach(x => { x.el.textContent = en ? x.en : x.ar; }); alts.forEach(x => { x.el.alt = en ? x.en : x.ar; });
  document.title = en ? 'Ocean Rise 3PL · Last-mile delivery' : TITLE;
  $$('.lang').forEach(b => { b.textContent = en ? 'العربية' : 'English'; b.lang = en ? 'ar' : 'en'; b.setAttribute('href', en ? '#ar' : '#en'); });
  $('#menu').setAttribute('aria-label', L('القائمة الرئيسية', 'Main menu')); $('#burger').setAttribute('aria-label', L('القائمة', 'Menu')); rail.setAttribute('aria-label', L('مراحل الصفحة', 'Page sections'));
  map.setAttribute('aria-label', L('خريطة مبسطة لجدة عليها مناديب ومطاعم وعملاء ومسارات متغيرة', 'Simplified map of Jeddah with couriers, restaurants, customers and changing routes'));
  rail.innerHTML = stops.map(s => `<a href="#${s.id}"><span>${en ? s.dataset.stopEn : s.dataset.stop}</span></a>`).join('') + '<img src="home/img/pin-s.webp" alt="" width="222" height="310">';
  rail.dataset.i = ''; contacts(); stub(); if (!$('#done').hidden) showDone(); $('#q-err').textContent = ''; said = ''; words(); touch();
}
$$('.lang').forEach(b => b.addEventListener('click', e => { e.preventDefault(); store.set(EN ? 'ar' : 'en'); setLang(!EN); }));

/* ---------- menu on small screens ---------- */
const burger = $('#burger');
function menu(open) { bar.classList.toggle('open', open); burger.setAttribute('aria-expanded', open); document.body.style.overflow = open ? 'hidden' : ''; if (open) bar.classList.add('solid'); else touch(); }
burger.addEventListener('click', () => menu(burger.getAttribute('aria-expanded') !== 'true'));
bar.addEventListener('click', e => { if (e.target.closest('a')) menu(false); });
addEventListener('keydown', e => { if (e.key === 'Escape' && bar.classList.contains('open')) { menu(false); burger.focus(); } });
matchMedia('(min-width:1001px)').addEventListener('change', () => menu(false));

/* ---------- contact ---------- */
function contacts() {
  const c = CONTACT, todo = s => `<span class="todo">${s}</span>`, a = (h, s) => `<a href="${h}" ${h.startsWith('http') ? 'target="_blank" rel="noopener"' : ''} dir="ltr">${s}</a>`;
  const soc = [c.linkedin && a(c.linkedin, 'LinkedIn'), c.x && a(c.x, 'X')].filter(Boolean).join(' · ');
  $('#contactList').innerHTML = [
    [L('الهاتف وواتساب', 'Phone and WhatsApp'), c.phone ? a('tel:' + c.phone, c.phone) + ' · ' + a('https://wa.me/' + c.phone.replace(/\D/g, ''), 'WhatsApp') : todo(L('[رقم الجوال]', '[Mobile number]'))],
    [L('البريد الإلكتروني', 'Email'), c.email ? a('mailto:' + c.email, c.email) : todo(L('[البريد الرسمي]', '[Official email]'))],
    [L('المقر', 'Head office'), c.address.ar ? L(c.address.ar, c.address.en || c.address.ar) : todo(L('[عنوان الشركة]', '[Company address]'))],
    ['LinkedIn · X', soc || todo(L('[روابط الحسابات]', '[Account links]'))]
  ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
}

/* ---------- quote: opens a ready e-mail; nothing is stored or sent from this page ---------- */
const form = $('#form'), F = form.elements;
const service = () => $(`label[for=s${+F.service.value + 1}] span`).textContent;
function stub() { $('#stubName').textContent = F.org.value.trim() || F.name.value.trim(); $('#stubCity').textContent = F.city.value.trim(); $('#stubSvc').textContent = service(); }
const body = () => [[L('الاسم', 'Name'), F.name], [L('اسم المنشأة', 'Business name'), F.org], [L('رقم الجوال', 'Mobile number'), F.phone], [L('البريد الإلكتروني', 'Email'), F.mail], [L('المدينة', 'City'), F.city], [L('الخدمة المطلوبة', 'Service needed'), { value: service() }], [L('متوسط الطلبات اليومية وتفاصيل أخرى', 'Average daily orders and other details'), F.more]]
  .filter(([, f]) => f.value.trim()).map(([k, f]) => `${k}: ${f.value.trim()}`).join('\n');
const mailto = () => `mailto:${CONTACT.email}?subject=${encodeURIComponent(L('طلب عرض سعر', 'Quote request') + ' · ' + (F.org.value.trim() || F.name.value.trim()))}&body=${encodeURIComponent(body())}`;
form.addEventListener('input', e => { e.target.removeAttribute('aria-invalid'); stub(); });
form.addEventListener('submit', e => {
  e.preventDefault();
  const bad = [F.name, F.phone].filter(f => !f.value.trim()); [F.name, F.phone].forEach(f => f.toggleAttribute('aria-invalid', false)); bad.forEach(f => f.setAttribute('aria-invalid', 'true'));
  $('#q-err').textContent = bad.length ? L('فضلًا اكتب الاسم ورقم الجوال.', 'Please enter your name and mobile number.') : '';
  if (bad.length) { bad[0].focus(); return; }
  form.hidden = true; form.style.display = 'none'; showDone(); $('#done').focus(); location.href = mailto();
});
function showDone() {
  const d = $('#done'); d.hidden = false;
  d.innerHTML = `<h3>${L('طلبك جاهز في بريدك', 'Your request is ready in your email')}</h3><div>${L('اضغط إرسال في برنامج البريد ليصلنا طلبك. إذا لم يفتح البريد، انسخ الطلب وأرسله إلى', 'Press send in your email app so it reaches us. If it did not open, copy the request and send it to')} <b dir="ltr">${CONTACT.email}</b></div>
    <p><a class="btn" href="#" id="d-open">${L('افتح البريد', 'Open email')}</a><button class="btn line" type="button" id="d-copy">${L('انسخ الطلب', 'Copy request')}</button><button class="btn line" type="button" id="d-back">${L('تعديل', 'Edit')}</button></p>`;
  $('#d-open').href = mailto();
  $('#d-copy').onclick = async ev => { const b = ev.currentTarget; try { await navigator.clipboard.writeText(body()); b.textContent = L('تم النسخ', 'Copied'); } catch (x) { b.textContent = L('تعذّر النسخ', 'Copy failed'); } };
  $('#d-back').onclick = () => { d.hidden = true; d.innerHTML = ''; form.hidden = false; form.style.display = ''; F.name.focus(); };
}

measure(); setLang(location.hash === '#en' || (location.hash !== '#ar' && store.get() === 'en')); paintMap(1); paintMini();
