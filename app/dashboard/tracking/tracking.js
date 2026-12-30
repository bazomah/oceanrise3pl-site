/* oceanrise · لوحة التتبع للإدارة (live map, running shifts, shift details with route + photos, alerts, history)
   - uses the dashboard's own sign-in (same tab session); access is decided by the database (shift_staff + row level security)
   - read-only: this page never writes anything
   - map: Leaflet + OpenStreetMap tiles (free, no key); refresh every 30 s while the page is visible */
import { openViewer, closeViewer } from './viewer.js?v=1';

const CFG = {
  url: 'https://cvldaddhjgaaqkacdfpe.supabase.co',
  anonKey: 'sb_publishable_0zb_UzC0JYKDWDP0fPgLWQ_4h4PHctW',
  dashboard: '/app/dashboard/',
  bucket: 'shift-photos',
  refreshMs: 30000,
  freshMin: 3,          // a point newer than this is "live" (green)
  gapMin: 5,            // no point for this long inside a shift = an interruption on the timeline
  center: [24.7136, 46.6753], zoom: 11   // Riyadh until the first couriers appear
};
const SIDES = ['front', 'right', 'back', 'left'];

/* ---------- language ---------- */
const LANG = (() => { try { return localStorage.getItem('or5_lang') === 'ar' ? 'ar' : 'en'; } catch (e) { return 'en'; } })();
const D = {
  ar: {
    title: 'التتبع المباشر', back: 'لوحة الإدارة', live: 'مباشر', history: 'سجل المناوبات', updated: 'آخر تحديث {t}', refresh: 'تحديث',
    app_ok: 'تطبيق أندرويد · جاهز للتتبع بالخلفية', app_bad: 'تطبيق أندرويد · ناقص: {m}', app_web: 'من المتصفح · يتوقف التتبع إذا طلع من التطبيق',
    m_location: 'الموقع', m_gps: 'الـ GPS', m_notifications: 'الإشعارات', m_battery: 'توفير البطارية', a_app: 'جوال {n} غير جاهز للتتبع بالخلفية ({m})',
    k_on: 'في مناوبة', k_fresh: 'الموقع محدّث', k_stale: 'متأخر', k_off: 'الموقع معطّل',
    st_fresh: 'محدّث', st_stale: 'متأخر · التطبيق مغلق أو لا توجد إشارة', st_off: 'خدمة الموقع معطّلة في الجوال', st_none: 'لم يصل الموقع بعد',
    lastSeen: 'آخر موقع {t}', since: 'منذ {t}', dur: 'المدة', vehicle: 'المركبة', courier: 'المندوب', start: 'البداية', end: 'النهاية', running: 'جارية',
    alerts: 'التنبيهات', noAlerts: 'لا توجد تنبيهات حاليًا', a_off: '{n}: عُطِّلت خدمة الموقع أثناء المناوبة', a_stale: '{n}: لم يصل الموقع منذ {m} دقيقة',
    a_evOff: 'عطّل {n} خدمة الموقع {t}', a_evOn: 'أعاد {n} تشغيل خدمة الموقع {t}', today: 'اليوم',
    activeT: 'المناوبات الجارية', noActive: 'لا يوجد مندوب في مناوبة حاليًا', fit: 'عرض الكل', open: 'التفاصيل',
    route: 'مسار المناوبة', points: '{n} نقطة', noRoute: 'لا توجد نقاط مسار لهذه المناوبة',
    timeline: 'الأحداث', ev_start: 'بدء المناوبة', ev_end: 'انتهاء المناوبة', ev_auto: 'أُغلقت تلقائياً بعد 11 ساعة', ev_off: 'تعطيل خدمة الموقع', ev_on: 'إعادة تشغيل خدمة الموقع', ev_gap: 'انقطاع التحديث {m} دقيقة',
    photos: 'صور المركبة: البداية والنهاية', removed: 'حُذفت تلقائيًا بعد 7 أيام', notYet: 'لم تُلتقط بعد', photoErr: 'تعذّر عرض الصورة',
    np_due: 'بانتظار صور التسليم', np_late: 'صور متأخرة', np_covered: 'بلا صور تسليم', np_waived: 'أُعفي من الصور', a_np: '{n}: أُغلقت المناوبة دون تصوير المركبة ({t})',
    npD_due: 'أُغلقت المناوبة تلقائياً دون تصوير المركبة. لا يستطيع المندوب بدء مناوبة جديدة قبل تصويرها.', npD_late: 'التُقطت صور النهاية بعد الإغلاق التلقائي، ووصلت {t}.',
    npD_covered: 'استلم {n} المركبة {t} قبل أن يصورها هذا المندوب. صور بداية مناوبته تبيّن حالتها.', npD_waived: 'أعفاه {n} من التصوير {t}. السبب: {r}',
    npBtn: 'إعفاء من التصوير', npWhy: 'سبب الإعفاء (مثال: المركبة في الورشة)', npNeed: 'اكتب سبب الإعفاء.', npErr: 'تعذّر حفظ الإعفاء.',
    side_front: 'الأمامية', side_right: 'اليمنى', side_back: 'الخلفية', side_left: 'اليسرى', test: 'تجريبي',
    from: 'من', to: 'إلى', all: 'الكل', status: 'الحالة', st_active: 'جارية', st_ended: 'منتهية', search: 'عرض', noRows: 'لا توجد مناوبات في هذه الفترة', rows: '{n} مناوبة',
    noSession: 'سجّل دخولك إلى لوحة الإدارة أولًا، ثم افتح صفحة التتبع من القائمة.', noAccess: 'ليست لديك صلاحية عرض التتبع؛ إذ تتطلب صلاحية عرض العمليات أو الأسطول.',
    loadErr: 'تعذّر تحميل البيانات. تحقق من الاتصال.', close: 'إغلاق', mapNote: 'الخريطة: © مساهمو OpenStreetMap',
    acc: 'دقة {m} م', kb: '{n} KB', minAgo: 'قبل {n} د', hAgo: 'قبل {n} س', now: 'الآن',
    pv_title: 'صور المركبة', pv_compare: 'قارن البداية والنهاية', pv_compareOf: 'الجهة {s}: البداية والنهاية', pv_in: 'تكبير', pv_out: 'تصغير', pv_fit: 'ملاءمة الشاشة', pv_orig: 'الصورة الأصلية', pv_prev: 'الصورة السابقة', pv_next: 'الصورة التالية',
    hot: 'النقاط الساخنة', hotWhen: 'الوقت', b_now: 'الوقت الحالي', b_morning: 'الصباح 6–11', b_lunch: 'الغداء 11–4', b_afternoon: 'العصر 4–7', b_dinner: 'العشاء 7–12', b_late: 'آخر الليل 12–6',
    withTest: 'تضمين مناوبات التجربة', hotHow: 'تُحسب من وقفات المناديب (2–20 دقيقة في نفس المكان) خلال آخر 28 يوماً، وتتحدث كل ساعة. تظهر النقطة للمناديب بعد 10 وقفات من مندوبين اثنين على الأقل.',
    hotStops: '{n} وقفة خلال 28 يوماً', hotUpd: 'آخر تحديث للنقاط {t}', hotNone: 'لا توجد نقاط ساخنة بعد. تبدأ بالظهور بعد ما يشتغل المناديب ويتوقفون عند المطاعم.',
    lv_high: 'قوية', lv_mid: 'متوسطة', lv_none: 'لا وقفات في هذا الوقت', lv_wait: 'بيانات قليلة · لا تظهر للمناديب بعد',
    spotsT: 'النقاط', spotLine: '{b} وقفة في هذا الوقت · {c} مندوب · {d} يوم', prod: '{n} طلب/ساعة', covT: 'قرب المناديب من النقاط القوية (آخر 7 أيام)',
    covNote: 'نسبة مواقع المندوب أثناء المناوبة اللي كانت على بعد 400 م أو أقل من نقطة قوية في الوقت المختار. الأقل في الأعلى.', covLine: '{p}٪ من {n} موقع', covNone: 'لا توجد مواقع خلال آخر 7 أيام', testSpot: 'تجربة',
    pv_hint: 'كبِّر الصورة بعجلة الفأرة أو بإصبعين أو بالنقر المزدوج، واسحبها للتنقل فيها. يعرض زر «قارن» صورتي البداية والنهاية متجاورتين ويكبّرهما معًا.', pv_tap: 'انقر للتكبير'
  },
  en: {
    title: 'Live tracking', back: 'Dashboard', live: 'Live', history: 'Shift history', updated: 'Updated {t}', refresh: 'Refresh',
    app_ok: 'Android app · ready for background tracking', app_bad: 'Android app · missing: {m}', app_web: 'Browser · tracking stops when the app is left',
    m_location: 'location', m_gps: 'GPS', m_notifications: 'notifications', m_battery: 'battery saving', a_app: "{n}'s phone is not ready for background tracking ({m})",
    k_on: 'On shift', k_fresh: 'Location live', k_stale: 'Late', k_off: 'Location off',
    st_fresh: 'Live', st_stale: 'Late · app closed or no signal', st_off: 'Location switched off on the phone', st_none: 'No location yet',
    lastSeen: 'Last location {t}', since: 'Since {t}', dur: 'Duration', vehicle: 'Vehicle', courier: 'Courier', start: 'Start', end: 'End', running: 'Running',
    alerts: 'Alerts', noAlerts: 'No alerts right now', a_off: '{n}: location switched off during the shift', a_stale: '{n}: no location for {m} min',
    a_evOff: '{n} switched location off {t}', a_evOn: '{n} switched location back on {t}', today: 'Today',
    activeT: 'Running shifts', noActive: 'No courier is on shift right now', fit: 'Show all', open: 'Details',
    route: 'Shift route', points: '{n} points', noRoute: 'No route points for this shift',
    timeline: 'Events', ev_start: 'Shift started', ev_end: 'Shift ended', ev_auto: 'Closed automatically after 11 hours', ev_off: 'Location switched off', ev_on: 'Location back on', ev_gap: 'No updates for {m} min',
    photos: 'Car photos: start and end', removed: 'Deleted automatically after 7 days', notYet: 'Not taken yet', photoErr: 'Could not show the photo',
    np_due: 'Waiting for hand-over photos', np_late: 'Late photos', np_covered: 'No hand-over photos', np_waived: 'Photos waived', a_np: '{n}: shift closed without car photos ({t})',
    npD_due: 'The shift closed automatically without photos of the car. The courier cannot start a new shift before taking them.', npD_late: 'The end photos were taken after the automatic closing and arrived {t}.',
    npD_covered: '{n} took over the car {t} before this courier photographed it. The start photos of that shift show its condition.', npD_waived: '{n} waived the photos {t}. Reason: {r}',
    npBtn: 'Waive the photos', npWhy: 'Reason (for example: the car is in the workshop)', npNeed: 'Write the reason.', npErr: 'Could not save.',
    side_front: 'Front', side_right: 'Right', side_back: 'Back', side_left: 'Left', test: 'Test',
    from: 'From', to: 'To', all: 'All', status: 'Status', st_active: 'Running', st_ended: 'Ended', search: 'Show', noRows: 'No shifts in this period', rows: '{n} shifts',
    noSession: 'Sign in to the dashboard first, then open tracking from its menu.', noAccess: 'You do not have access to tracking. It needs view access to Operations or Fleet.',
    loadErr: 'Could not load the data. Check the connection.', close: 'Close', mapNote: 'Map: © OpenStreetMap contributors',
    acc: '±{m} m', kb: '{n} KB', minAgo: '{n} min ago', hAgo: '{n} h ago', now: 'now',
    pv_title: 'Car photos', pv_compare: 'Compare start and end', pv_compareOf: '{s}: start and end', pv_in: 'Zoom in', pv_out: 'Zoom out', pv_fit: 'Fit', pv_orig: 'Original photo', pv_prev: 'Previous photo', pv_next: 'Next photo',
    hot: 'Hotspots', hotWhen: 'Time', b_now: 'Right now', b_morning: 'Morning 6–11', b_lunch: 'Lunch 11–4', b_afternoon: 'Afternoon 4–7', b_dinner: 'Dinner 7–12', b_late: 'Late night 12–6',
    withTest: 'Include test shifts', hotHow: 'Built from courier stops (2–20 minutes in one place) over the last 28 days, refreshed every hour. Couriers see a spot once it has 10 stops from at least two couriers.',
    hotStops: '{n} stops in 28 days', hotUpd: 'Hotspots updated {t}', hotNone: 'No hotspots yet. They appear once couriers work and stop at restaurants.',
    lv_high: 'Strong', lv_mid: 'Medium', lv_none: 'No stops at this time', lv_wait: 'Little data · not shown to couriers yet',
    spotsT: 'Spots', spotLine: '{b} stops at this time · {c} couriers · {d} days', prod: '{n} orders/hour', covT: 'How close couriers stay to strong spots (last 7 days)',
    covNote: 'Share of a courier\'s shift locations within 400 m of a strong spot at the chosen time. Lowest first.', covLine: '{p}% of {n} locations', covNone: 'No locations in the last 7 days', testSpot: 'Test',
    pv_hint: 'Zoom with the mouse wheel, two fingers or a double click, and drag to move around. "Compare" shows start and end side by side and zooms them together.', pv_tap: 'Click to zoom'
  }
};
const t = (k, v) => { let s = D[LANG][k] ?? D.en[k] ?? k; if (v) for (const x in v) s = s.split('{' + x + '}').join(v[x]); return s; };
const loc = LANG === 'ar' ? 'ar-SA-u-nu-latn-ca-gregory' : 'en-GB';
const fmtT = d => new Intl.DateTimeFormat(loc, { hour: '2-digit', minute: '2-digit' }).format(new Date(d));
const fmtDT = d => new Intl.DateTimeFormat(loc, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(d));
const fmtD = d => new Intl.DateTimeFormat(loc, { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(d));
const mins = (a, b) => Math.max(0, Math.round((new Date(b || Date.now()) - new Date(a)) / 60000));
const durTxt = m => (LANG === 'ar' ? `${Math.floor(m / 60)} س ${m % 60} د` : `${Math.floor(m / 60)}h ${m % 60}m`);
const ago = d => { const m = mins(d); return m < 1 ? t('now') : m < 60 ? t('minAgo', { n: m }) : t('hAgo', { n: Math.floor(m / 60) }); };
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const iso = d => { const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };

/* ---------- state ---------- */
const S = { hot: null, hb: 'now', ht: false, tab: 'live', live: [], events: [], history: [], hf: null, at: null, err: false, sel: null, photos: [] };
let sb = null, map = null, layer = null, fitted = false, timer = null, dmap = null, ready = false, liveBusy = false;   // ready: signed in and allowed
const markers = new Map();   // shiftId -> { marker, iconKey, tip, lat, lng }

/* ---------- data (read only; row level security decides what comes back) ---------- */
async function q(p) { const r = await p; if (r.error) throw r.error; return r.data; }
const nameOf = s => s.emp_name || s.emp_id || '—';
const iso8 = v => '\u2068' + v + '\u2069';   // keeps an Arabic name in one piece inside an English sentence (and the reverse)

async function loadLive() {
  const since = new Date(); since.setHours(0, 0, 0, 0);
  const shiftsAndLocsP = q(sb.from('shifts').select('*').eq('status', 'active').order('started_at', { ascending: true }).limit(500))
    .then(async shifts => {
      const ids = [...new Set(shifts.map(s => s.user_id))];
      const locs = ids.length ? await q(sb.from('courier_locations').select('*').in('user_id', ids)) : [];
      return [shifts, locs];
    });
  const evP = q(sb.from('shift_events').select('*').gte('at', since.toISOString()).order('at', { ascending: false }).limit(200));
  /* shifts that closed automatically and still wait for photos (v43; none before the migration) */
  const dueP = sb.from('shifts').select('*').eq('photos_state', 'due').order('ended_at', { ascending: false }).limit(100);
  const [[shifts, locs], ev, due] = await Promise.all([shiftsAndLocsP, evP, dueP]);
  const byUser = Object.fromEntries(locs.map(l => [l.user_id, l]));
  S.live = shifts.map(s => {
    const l = byUser[s.user_id] || null;
    const st = !l || l.lat == null ? 'none' : l.state === 'denied' ? 'off' : mins(l.updated_at) <= CFG.freshMin ? 'fresh' : 'stale';
    return { ...s, loc: l, st };
  });
  const names = Object.fromEntries(shifts.map(s => [s.id, nameOf(s)]));
  S.events = ev.map(e => ({ ...e, name: names[e.shift_id] || e.emp_id }));
  S.due = due.error ? [] : due.data || [];
  S.at = new Date(); S.err = false;
}

async function loadHistory() {
  const f = S.hf;
  let qr = sb.from('shifts').select('*').gte('started_at', new Date(f.from + 'T00:00:00').toISOString())
    .lt('started_at', new Date(new Date(f.to + 'T00:00:00').getTime() + 864e5).toISOString()).order('started_at', { ascending: false }).limit(500);
  if (f.emp) qr = qr.eq('emp_id', f.emp);
  if (f.veh) qr = qr.eq('vehicle_id', f.veh);
  if (f.status) qr = qr.eq('status', f.status);
  S.history = await q(qr);
}

async function loadShift(id) {
  const [shift, pts, photos, ev] = await Promise.all([
    q(sb.from('shifts').select('*').eq('id', id).single()),
    q(sb.from('location_log').select('lat,lng,acc,at').eq('shift_id', id).order('at', { ascending: true }).limit(5000)),
    q(sb.from('shift_photos').select('*').eq('shift_id', id)),
    q(sb.from('shift_events').select('*').eq('shift_id', id).order('at', { ascending: true }))
  ]);
  const live = photos.filter(p => !p.removed_at).map(p => p.path);
  let urls = {};
  if (live.length) {
    const r = await sb.storage.from(CFG.bucket).createSignedUrls(live, 3600);
    if (!r.error) (r.data || []).forEach(x => { if (x.signedUrl) urls[x.path] = x.signedUrl; });
  }
  return { shift, pts, photos: photos.map(p => ({ ...p, url: urls[p.path] || null })), ev };
}

/* ---------- drawing ---------- */
const dot = st => `<i class="sd ${st}" aria-hidden="true"></i>`;
const stLabel = r => t(r.st === 'fresh' ? 'st_fresh' : r.st === 'stale' ? 'st_stale' : r.st === 'off' ? 'st_off' : 'st_none');

function shell() {
  $('#app').innerHTML = `<header class="top">
      <a class="btn ghost" href="${CFG.dashboard}">${LANG === 'ar' ? '→' : '←'} ${esc(t('back'))}</a>
      <h1>${esc(t('title'))}</h1>
      <nav class="tabs" role="tablist">
        <button role="tab" data-tab="live" aria-selected="${S.tab === 'live'}">${esc(t('live'))}</button>
        <button role="tab" data-tab="history" aria-selected="${S.tab === 'history'}">${esc(t('history'))}</button>
        <button role="tab" data-tab="hot" aria-selected="${S.tab === 'hot'}">${esc(t('hot'))}</button>
      </nav>
      <span class="grow"></span>
      <span class="mut sm" id="stamp"></span>
      <button class="btn ghost" data-act="refresh" title="${esc(t('refresh'))}">⟳</button>
    </header>
    <main id="main"></main>
    <div id="drawer" hidden></div><div id="lightbox" hidden></div>`;
}

function liveView() {
  $('#main').innerHTML = `<div class="live">
      <section class="mapwrap card"><div id="map" dir="ltr" role="region" aria-label="${esc(t('title'))}"></div>
        <div class="mapbar"><button class="btn sm" data-act="fit">${esc(t('fit'))}</button><span class="mut xs">${esc(t('mapNote'))}</span></div></section>
      <aside class="side">
        <div class="kpis" id="kpis"></div>
        <section class="card"><h2>${esc(t('alerts'))}</h2><div id="alerts"></div></section>
        <section class="card"><h2>${esc(t('activeT'))}</h2><div id="active"></div></section>
      </aside>
    </div>`;
  initMap();
}

/* how the courier sends location: the Android app (and is the phone ready?) or the browser */
const appMissing = l => ['location', 'gps', 'notifications', 'battery'].filter(k => l.app_info && l.app_info[k] === false).map(k => t('m_' + k)).join(LANG === 'ar' ? '، ' : ', ');
function appLine(r) {
  const l = r.loc;
  if (!l || !l.app) return '';
  if (l.app === 'android') return l.app_ready ? `<span class="xs fresh">${esc(t('app_ok'))}</span>` : `<span class="xs stale">${esc(t('app_bad', { m: appMissing(l) }))}</span>`;
  return `<span class="mut xs">${esc(t('app_web'))}</span>`;
}
function paintLive() {
  const L_ = S.live;
  const n = k => L_.filter(r => r.st === k).length;
  $('#kpis').innerHTML = [['k_on', L_.length, ''], ['k_fresh', n('fresh'), 'fresh'], ['k_stale', n('stale') + n('none'), 'stale'], ['k_off', n('off'), 'off']]
    .map(([k, v, c]) => `<div class="kpi ${c}"><b>${v}</b><span>${esc(t(k))}</span></div>`).join('');
  /* alerts: now (off / late) + today's switch-off events */
  const now = L_.filter(r => r.st === 'off' || r.st === 'stale').map(r => ({ sev: r.st, id: r.id,
    txt: r.st === 'off' ? t('a_off', { n: iso8(nameOf(r)) }) : t('a_stale', { n: iso8(nameOf(r)), m: mins(r.loc.updated_at) }) }))
    .concat(L_.filter(r => r.loc && r.loc.app === 'android' && r.loc.app_ready === false).map(r => ({ sev: 'stale', id: r.id, txt: t('a_app', { n: iso8(nameOf(r)), m: appMissing(r.loc) }) })));
  (S.due || []).forEach(s => now.push({ sev: 'stale', id: s.id, txt: t('a_np', { n: iso8(nameOf(s)), t: fmtDT(s.ended_at) }) }));
  const evs = S.events.map(e => ({ sev: e.kind === 'loc_off' ? 'off' : 'ok', id: e.shift_id, txt: t(e.kind === 'loc_off' ? 'a_evOff' : 'a_evOn', { n: iso8(e.name), t: fmtT(e.at) }) }));
  $('#alerts').innerHTML = now.length || evs.length
    ? `<ul class="alist">${now.map(a => `<li class="${a.sev}"><button data-act="open" data-id="${esc(a.id)}">${dot(a.sev)}<span>${esc(a.txt)}</span></button></li>`).join('')}
       ${evs.length ? `<li class="sub mut xs">${esc(t('today'))}</li>` + evs.map(a => `<li class="${a.sev}"><button data-act="open" data-id="${esc(a.id)}">${dot(a.sev === 'ok' ? 'fresh' : 'off')}<span>${esc(a.txt)}</span></button></li>`).join('') : ''}</ul>`
    : `<p class="mut empty">${esc(t('noAlerts'))}</p>`;
  $('#active').innerHTML = L_.length ? `<ul class="slist">${L_.map(r => `<li><button data-act="open" data-id="${esc(r.id)}" data-focus="1">
      <span class="av ${r.st}">${esc(nameOf(r).trim().charAt(0) || '?')}</span>
      <span class="grow"><span class="nm"><b>${esc(nameOf(r))}</b>${r.is_test ? `<em class="tag">${esc(t('test'))}</em>` : ''}</span>
        <span class="mut xs" dir="auto">${esc(r.vehicle_label || r.vehicle_id)}</span>
        <span class="xs ${r.st}">${dot(r.st)} ${esc(stLabel(r))}${r.loc && r.loc.lat != null ? ' · ' + esc(ago(r.loc.updated_at)) : ''}</span>${appLine(r)}</span>
      <span class="meta"><span class="mut xs">${esc(t('since', { t: fmtT(r.started_at) }))}</span><b class="xs">${esc(durTxt(mins(r.started_at)))}</b></span>
    </button></li>`).join('')}</ul>` : `<p class="mut empty">${esc(t('noActive'))}</p>`;
  paintMap();
  stamp();
}
function stamp() { const e = $('#stamp'); if (e) e.textContent = S.err ? t('loadErr') : S.at ? t('updated', { t: fmtT(S.at) }) : ''; if (e) e.classList.toggle('bad', S.err); }

/* ---------- map ---------- */
function tiles(m) {
  window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(m);
}
function initMap() {
  markers.clear();
  if (!window.L) { $('#map').innerHTML = `<p class="mut empty">${esc(t('loadErr'))}</p>`; return; }
  map = window.L.map('map', { zoomControl: true, attributionControl: true }).setView(CFG.center, CFG.zoom);
  tiles(map);
  layer = window.L.layerGroup().addTo(map);
  fitted = false;
  setTimeout(() => map && map.invalidateSize(), 250);
}
function pin(r) {
  const nm = esc(nameOf(r));
  return window.L.divIcon({ className: 'pinw', iconSize: [34, 34], iconAnchor: [17, 17],
    html: `<span class="pin ${r.st}">${esc(nameOf(r).trim().charAt(0) || '?')}</span><span class="pinlbl">${nm}</span>` });
}
function paintMap() {
  if (!map || !layer) return;
  const pts = [], activeIds = new Set();
  S.live.forEach(r => {
    if (!r.loc || r.loc.lat == null) return;
    const id = r.id, lat = r.loc.lat, lng = r.loc.lng, ll = [lat, lng];
    pts.push(ll); activeIds.add(id);
    const nm = nameOf(r);
    const iconKey = `${r.st}|${nm}`;
    const tip = `<b>${esc(nm)}</b><br>${esc(r.vehicle_label || r.vehicle_id)}<br>${esc(stLabel(r))} · ${esc(ago(r.loc.updated_at))}`;
    const entry = markers.get(id);
    if (entry) {
      if (entry.lat !== lat || entry.lng !== lng) { entry.marker.setLatLng(ll); entry.lat = lat; entry.lng = lng; }
      if (entry.iconKey !== iconKey) { entry.marker.setIcon(pin(r)); entry.iconKey = iconKey; }
      if (entry.tip !== tip) { entry.marker.setTooltipContent(tip); entry.tip = tip; }
      r._m = entry.marker;
    } else {
      const m = window.L.marker(ll, { icon: pin(r), title: nm }).addTo(layer);
      m.bindTooltip(tip, { direction: 'top', offset: [0, -16] });
      m.on('click', () => openShift(id));
      markers.set(id, { marker: m, iconKey, tip, lat, lng });
      r._m = m;
    }
  });
  for (const [id, entry] of markers) {
    if (!activeIds.has(id)) {
      layer.removeLayer(entry.marker);
      markers.delete(id);
    }
  }
  if (!fitted && pts.length) { fitAll(pts); fitted = true; }
}
function fitAll(pts) {
  pts = pts || S.live.filter(r => r.loc && r.loc.lat != null).map(r => [r.loc.lat, r.loc.lng]);
  if (!map || !pts.length) return;
  map.invalidateSize();   // measure the box first, or the view lands at the wrong zoom
  if (pts.length === 1) map.setView(pts[0], 15); else map.fitBounds(window.L.latLngBounds(pts), { padding: [40, 40], maxZoom: 15 });
}

/* ---------- shift details (drawer) ---------- */
const npTag = s => s.photos_state ? ` <em class="tag">${esc(t('np_' + s.photos_state))}</em>` : '';
function photoNote(s) {
  if (!s.photos_state) return '';
  const txt = t('npD_' + s.photos_state, { n: iso8(s.photos_by || '—'), t: s.photos_at ? fmtDT(s.photos_at) : '', r: s.photos_note || '' });
  return `<p class="npnote sm">${esc(txt)}</p>${s.photos_state === 'due' && S.canWaive ? `<form class="npform" id="npform" data-id="${esc(s.id)}"><input name="why" maxlength="300" placeholder="${esc(t('npWhy'))}" aria-label="${esc(t('npWhy'))}"><button class="btn sm">${esc(t('npBtn'))}</button><span class="xs bad" id="nperr" role="alert"></span></form>` : ''}`;
}
async function openShift(id) {
  const dr = $('#drawer');
  dr.hidden = false; dr.innerHTML = `<div class="scrim" data-act="close"></div><section class="panel" role="dialog" aria-modal="true"><p class="mut empty">…</p></section>`;
  document.body.classList.add('noscroll');
  let d;
  try { d = await loadShift(id); } catch (e) { $('.panel', dr).innerHTML = `<p class="bad empty">${esc(t('loadErr'))}</p>`; return; }
  if (dr.hidden) return;
  S.sel = id;
  const s = d.shift, end = s.ended_at;
  /* timeline: start, location off/on, gaps without points, end */
  const tl = [{ at: s.started_at, k: 'start' }];
  d.ev.forEach(e => tl.push({ at: e.at, k: e.kind === 'loc_off' ? 'off' : 'on' }));
  for (let i = 1; i < d.pts.length; i++) { const g = mins(d.pts[i - 1].at, d.pts[i].at); if (g >= CFG.gapMin) tl.push({ at: d.pts[i - 1].at, k: 'gap', m: g }); }
  if (!end && d.pts.length) { const g = mins(d.pts[d.pts.length - 1].at); if (g >= CFG.gapMin) tl.push({ at: d.pts[d.pts.length - 1].at, k: 'gap', m: g }); }
  if (end) tl.push({ at: end, k: s.auto_closed ? 'auto' : 'end' });
  tl.sort((a, b) => new Date(a.at) - new Date(b.at));
  const evTxt = e => e.k === 'gap' ? t('ev_gap', { m: e.m }) : t('ev_' + e.k);
  const ph = (kind, side) => d.photos.find(p => p.kind === kind && p.side === side);
  /* the photos the viewer can page through: start then end, front-right-back-left */
  const capOf = p => `${fmtDT(p.taken_at)}${p.lat != null ? ` · ${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}` : ''}${p.bytes ? ' · ' + t('kb', { n: Math.round(p.bytes / 1024) }) : ''}`;
  S.photos = ['start', 'end'].flatMap(k => SIDES.map(sd => ph(k, sd))).filter(p => p && p.url && !p.removed_at)
    .map(p => ({ id: p.id, url: p.url, side: p.side, kind: p.kind, label: `${t('side_' + p.side)} · ${p.kind === 'end' && s.photos_state === 'late' ? t('np_late') : t(p.kind === 'start' ? 'start' : 'end')}`, cap: capOf(p) }));
  const cell = p => !p ? `<div class="ph none">${esc(t('notYet'))}</div>`
    : p.removed_at ? `<div class="ph none">${esc(t('removed'))}</div>`
    : p.url ? `<button class="ph" data-act="zoom" data-idx="${S.photos.findIndex(x => x.id === p.id)}" title="${esc(t('pv_tap'))}"><span class="zoomi" aria-hidden="true">⤢</span><img src="${esc(p.url)}" alt="" loading="lazy" data-err="1"><span class="cap xs">${esc(fmtDT(p.taken_at))}${p.lat != null ? ` · ${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}` : ''}${p.bytes ? ' · ' + esc(t('kb', { n: Math.round(p.bytes / 1024) })) : ''}</span></button>`
    : `<div class="ph none">${esc(t('photoErr'))}</div>`;
  $('.panel', dr).innerHTML = `<header class="phead">
      <div><h2>${esc(nameOf(s))} ${s.is_test ? `<em class="tag">${esc(t('test'))}</em>` : ''}</h2>
        <span class="mut sm" dir="auto">${esc(s.vehicle_label || s.vehicle_id)} · ${esc(fmtD(s.started_at))}</span></div>
      <button class="btn ghost" data-act="close" aria-label="${esc(t('close'))}">✕</button></header>
    <div class="facts">
      <div><span class="mut xs">${esc(t('start'))}</span><b>${esc(fmtT(s.started_at))}</b></div>
      <div><span class="mut xs">${esc(t('end'))}</span><b>${end ? esc(fmtT(end)) : `<span class="okc">${esc(t('running'))}</span>`}</b></div>
      <div><span class="mut xs">${esc(t('dur'))}</span><b>${esc(durTxt(mins(s.started_at, end)))}</b></div>
      <div><span class="mut xs">${esc(t('route'))}</span><b>${esc(t('points', { n: d.pts.length }))}</b></div>
    </div>
    <h3>${esc(t('route'))}</h3>
    <div id="dmap" class="dmap" dir="ltr">${d.pts.length ? '' : `<p class="mut empty">${esc(t('noRoute'))}</p>`}</div>
    <h3>${esc(t('timeline'))}</h3>
    <ol class="tl">${tl.map(e => `<li class="${e.k}"><span class="xs mut">${esc(fmtT(e.at))}</span><span>${esc(evTxt(e))}</span></li>`).join('')}</ol>
    <h3>${esc(t('photos'))}</h3>${photoNote(s)}
    <div class="cmp"><div class="cmph"><span></span><b>${esc(t('start'))}</b><b>${esc(t('end'))}${s.photos_state === 'late' ? ` <em class="tag">${esc(t('np_late'))}</em>` : ''}</b></div>
      ${SIDES.map(sd => `<div class="cmpr"><b class="sdn">${esc(t('side_' + sd))}</b>${cell(ph('start', sd))}${cell(ph('end', sd))}</div>`).join('')}</div>`;
  $$('img[data-err]', dr).forEach(img => img.addEventListener('error', () => { const b = img.closest('.ph'); if (b) b.outerHTML = `<div class="ph none">${esc(t('photoErr'))}</div>`; }, { once: true }));
  if (d.pts.length && window.L) {
    if (dmap) { dmap.remove(); dmap = null; }
    dmap = window.L.map('dmap', { zoomControl: true });
    tiles(dmap);
    const ll = d.pts.map(p => [p.lat, p.lng]);
    window.L.polyline(ll, { color: '#2ee6d6', weight: 4, opacity: 0.9 }).addTo(dmap);
    window.L.circleMarker(ll[0], { radius: 7, color: '#0a8a5c', fillColor: '#3be8a0', fillOpacity: 1 }).bindTooltip(t('ev_start')).addTo(dmap);
    window.L.circleMarker(ll[ll.length - 1], { radius: 7, color: end ? '#d23c2a' : '#2a68ee', fillColor: end ? '#ff7a6b' : '#6aa8ff', fillOpacity: 1 })
      .bindTooltip(end ? t(s.auto_closed ? 'ev_auto' : 'ev_end') : t('lastSeen', { t: fmtT(d.pts[d.pts.length - 1].at) })).addTo(dmap);
    dmap.invalidateSize();
    if (ll.length === 1) dmap.setView(ll[0], 15); else dmap.fitBounds(window.L.latLngBounds(ll), { padding: [24, 24], maxZoom: 16 });
  }
  if (S.tab === 'live' && map) { const r = S.live.find(x => x.id === id); if (r && r.loc && r.loc.lat != null) map.panTo([r.loc.lat, r.loc.lng]); }
}
function closeShift() {
  const dr = $('#drawer'); if (dr.hidden) return;
  closeViewer();
  if (dmap) { dmap.remove(); dmap = null; }
  dr.hidden = true; dr.innerHTML = ''; S.sel = null; document.body.classList.remove('noscroll');
}

/* ---------- history ---------- */
function historyView() {
  if (!S.hf) { const to = new Date(), from = new Date(Date.now() - 6 * 864e5); S.hf = { from: iso(from), to: iso(to), emp: '', veh: '', status: '' }; }
  const f = S.hf;
  const emps = [...new Map([...S.history, ...S.live].map(s => [s.emp_id, nameOf(s)])).entries()];
  const vehs = [...new Map([...S.history, ...S.live].map(s => [s.vehicle_id, s.vehicle_label || s.vehicle_id])).entries()];
  const opt = (list, v) => `<option value="">${esc(t('all'))}</option>` + list.map(([k, l]) => `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${esc(l)}</option>`).join('');
  $('#main').innerHTML = `<section class="card">
      <form class="filters" id="hform">
        <label>${esc(t('from'))}<input type="date" name="from" value="${esc(f.from)}" required></label>
        <label>${esc(t('to'))}<input type="date" name="to" value="${esc(f.to)}" required></label>
        <label>${esc(t('courier'))}<select name="emp">${opt(emps, f.emp)}</select></label>
        <label>${esc(t('vehicle'))}<select name="veh">${opt(vehs, f.veh)}</select></label>
        <label>${esc(t('status'))}<select name="status"><option value="">${esc(t('all'))}</option><option value="active" ${f.status === 'active' ? 'selected' : ''}>${esc(t('st_active'))}</option><option value="ended" ${f.status === 'ended' ? 'selected' : ''}>${esc(t('st_ended'))}</option></select></label>
        <button class="btn pri" type="submit">${esc(t('search'))}</button>
      </form>
      <div id="hlist"></div></section>`;
  paintHistory();
}
function paintHistory() {
  const rows = S.history, el = $('#hlist'); if (!el) return;
  el.innerHTML = rows.length ? `<p class="mut sm">${esc(t('rows', { n: rows.length }))}</p><div class="tablew"><table>
      <thead><tr><th>${esc(t('courier'))}</th><th>${esc(t('vehicle'))}</th><th>${esc(t('start'))}</th><th>${esc(t('end'))}</th><th>${esc(t('dur'))}</th><th></th></tr></thead>
      <tbody>${rows.map(s => `<tr data-act="open" data-id="${esc(s.id)}" tabindex="0">
        <td><b>${esc(nameOf(s))}</b>${s.is_test ? ` <em class="tag">${esc(t('test'))}</em>` : ''}${npTag(s)}</td><td dir="auto">${esc(s.vehicle_label || s.vehicle_id)}</td>
        <td>${esc(fmtDT(s.started_at))}</td><td>${s.ended_at ? esc(fmtDT(s.ended_at)) : `<span class="okc">${esc(t('running'))}</span>`}</td>
        <td>${esc(durTxt(mins(s.started_at, s.ended_at)))}</td><td><span class="lnk">${esc(t('open'))}</span></td></tr>`).join('')}</tbody></table></div>`
    : `<p class="mut empty">${esc(t('noRows'))}</p>`;
}

/* ---------- hotspots ---------- */
const BANDS = ['now', 'morning', 'lunch', 'afternoon', 'dinner', 'late'];
const LV_COLOR = { high: '#22c55e', mid: '#f5b301', none: '#7c8a9a', wait: '#7c8a9a' };
const spotLv = x => !x.eligible ? 'wait' : x.level;
async function loadHot() {
  S.hot = await q(sb.rpc('hotspots_staff', { p_band: S.hb === 'now' ? null : S.hb, p_test: S.ht }));
  S.at = new Date(); S.err = false;
}
function hotView() {
  $('#main').innerHTML = `<div class="live">
      <section class="mapwrap card"><div id="map" dir="ltr" role="region" aria-label="${esc(t('hot'))}"></div>
        <div class="mapbar"><span class="legend xs"><i style="background:${LV_COLOR.high}"></i>${esc(t('lv_high'))}<i style="background:${LV_COLOR.mid}"></i>${esc(t('lv_mid'))}<i class="dash"></i>${esc(t('lv_wait'))}</span><span class="mut xs">${esc(t('mapNote'))}</span></div></section>
      <aside class="side">
        <section class="card"><form class="filters" id="hotform">
          <label>${esc(t('hotWhen'))}<select name="band">${BANDS.map(b => `<option value="${b}" ${S.hb === b ? 'selected' : ''}>${esc(t('b_' + b))}</option>`).join('')}</select></label>
          <label class="chk"><input type="checkbox" name="test" ${S.ht ? 'checked' : ''}> ${esc(t('withTest'))}</label>
        </form><p class="mut xs">${esc(t('hotHow'))}</p><p class="xs" id="hothead"></p></section>
        <section class="card"><h2>${esc(t('spotsT'))}</h2><div id="spots"></div></section>
        <section class="card"><h2>${esc(t('covT'))}</h2><p class="mut xs">${esc(t('covNote'))}</p><div id="cov"></div></section>
      </aside></div>`;
  initMap();
}
function paintHot() {
  const h = S.hot; if (!h || !$('#spots')) return;
  const spots = h.spots || [];
  $('#hothead').textContent = [t('hotStops', { n: h.stops28 || 0 }), h.updated ? t('hotUpd', { t: fmtDT(h.updated) }) : ''].filter(Boolean).join(' · ');
  $('#spots').innerHTML = spots.length ? `<ul class="slist">${spots.map((x, i) => `<li><button data-act="spot" data-i="${i}">
      <span class="av" style="background:${LV_COLOR[spotLv(x)]}">${i + 1}</span>
      <span class="grow"><span class="nm"><b>${esc(t(spotLv(x) === 'wait' ? 'lv_wait' : 'lv_' + x.level))}</b>${x.test_only ? `<em class="tag">${esc(t('testSpot'))}</em>` : ''}</span>
        <span class="mut xs">${esc(t('spotLine', { b: x.band_stops, c: x.couriers, d: x.days }))}${x.prod != null ? ' · ' + esc(t('prod', { n: x.prod })) : ''}</span></span>
    </button></li>`).join('')}</ul>` : `<p class="mut empty">${esc(t('hotNone'))}</p>`;
  const cov = h.coverage || [];
  $('#cov').innerHTML = cov.length ? `<ul class="slist">${cov.map(c => `<li><div class="covr"><span class="grow"><b>${esc(c.name || c.emp || '—')}</b>
      <span class="mut xs">${esc(t('covLine', { p: c.share ?? 0, n: c.points }))}</span></span><span class="bar"><i style="width:${Math.min(100, c.share || 0)}%"></i></span></div></li>`).join('')}</ul>`
    : `<p class="mut empty">${esc(t('covNone'))}</p>`;
  if (!map || !layer) return;
  layer.clearLayers();
  const ll = [];
  spots.forEach((x, i) => {
    const lv = spotLv(x), col = LV_COLOR[lv];
    const c = window.L.circle([x.lat, x.lng], { radius: x.radius, color: col, weight: 2, dashArray: lv === 'wait' ? '6 6' : null, fillColor: col, fillOpacity: lv === 'high' ? 0.35 : lv === 'mid' ? 0.22 : 0.08 }).addTo(layer);
    c.bindTooltip(`<b>${i + 1} · ${esc(t(lv === 'wait' ? 'lv_wait' : 'lv_' + x.level))}</b><br>${esc(t('spotLine', { b: x.band_stops, c: x.couriers, d: x.days }))}${x.prod != null ? '<br>' + esc(t('prod', { n: x.prod })) : ''}`);
    x._c = c; ll.push([x.lat, x.lng]);
  });
  if (ll.length) { map.invalidateSize(); if (ll.length === 1) map.setView(ll[0], 15); else map.fitBounds(window.L.latLngBounds(ll), { padding: [40, 40], maxZoom: 15 }); }
}
async function refreshHot() {
  try { await loadHot(); } catch (e) { console.warn('tracking: hot', e); S.err = true; }
  paintHot(); stamp();
}

/* ---------- flow ---------- */
async function refresh() {
  if (!ready || S.tab !== 'live' || document.hidden || !$('#kpis') || liveBusy) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    if (S.at && !$('#kpis').children.length) paintLive();
    return;
  }
  liveBusy = true;
  try { await loadLive(); } catch (e) { console.warn('tracking: live', e); S.err = true; }
  finally { liveBusy = false; }
  if (S.tab === 'live' && $('#kpis')) paintLive();
}
async function setTab(tab) {
  S.tab = tab; $$('.tabs button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
  markers.clear();
  if (map) { map.remove(); map = null; layer = null; }
  if (tab === 'live') { liveView(); await refresh(); }
  else if (tab === 'hot') { hotView(); await refreshHot(); }
  else { historyView(); try { await loadHistory(); } catch (e) { S.err = true; stamp(); } historyView(); }
}

document.addEventListener('click', async ev => {
  const el = ev.target.closest('[data-act],[data-tab]'); if (!el) return;
  if (el.dataset.tab) { setTab(el.dataset.tab); return; }
  const a = el.dataset.act;
  if (a === 'refresh') { S.tab === 'live' ? refresh() : S.tab === 'hot' ? refreshHot() : setTab('history'); }
  else if (a === 'spot') { const x = S.hot && S.hot.spots[Number(el.dataset.i)]; if (x && map) { map.setView([x.lat, x.lng], 16); if (x._c) x._c.openTooltip(); } }
  else if (a === 'fit') fitAll();
  else if (a === 'open') openShift(el.dataset.id);
  else if (a === 'close') closeShift();
  else if (a === 'zoom') {
    const i = Number(el.dataset.idx); if (!(i >= 0) || !S.photos[i]) return;
    openViewer(S.photos, i, { title: t('pv_title'), compare: t('pv_compare'), compareOf: sd => t('pv_compareOf', { s: t('side_' + sd) }), zoomIn: t('pv_in'), zoomOut: t('pv_out'), fit: t('pv_fit'), original: t('pv_orig'), close: t('close'), prev: t('pv_prev'), next: t('pv_next'), hint: t('pv_hint') });
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (!closeViewer()) closeShift(); }
  if (e.key === 'Enter' && e.target.matches('tr[data-act="open"]')) openShift(e.target.dataset.id);
});
document.addEventListener('change', e => {
  const f = e.target.closest('#hotform'); if (!f) return;
  S.hb = f.band.value; S.ht = f.test.checked; refreshHot();
});
document.addEventListener('submit', async e => {
  if (e.target.id === 'hotform') { e.preventDefault(); return; }
  if (e.target.id === 'npform') {
    e.preventDefault();
    const f = e.target, why = f.why.value.trim(), er = $('#nperr');
    if (why.length < 3) { er.textContent = t('npNeed'); return; }
    const b = $('button', f); b.disabled = true;
    const r = await sb.rpc('shift_photos_waive', { p_shift: f.dataset.id, p_note: why });
    if (r.error) { b.disabled = false; er.textContent = t('npErr'); return; }
    await openShift(f.dataset.id); refresh(); return;
  }
  if (e.target.id !== 'hform') return; e.preventDefault();
  const fd = new FormData(e.target); S.hf = { from: fd.get('from'), to: fd.get('to'), emp: fd.get('emp'), veh: fd.get('veh'), status: fd.get('status') };
  if (S.hf.to < S.hf.from) [S.hf.from, S.hf.to] = [S.hf.to, S.hf.from];
  try { await loadHistory(); S.err = false; } catch (er) { S.err = true; }
  historyView(); stamp();
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
window.addEventListener('online', () => { if (!ready) return; if (S.tab === 'live') refresh(); else if (S.tab === 'hot') refreshHot(); });

function block(msg) {
  $('#app').innerHTML = `<div class="gate card"><h1>${esc(t('title'))}</h1><p>${esc(msg)}</p><a class="btn pri" href="${CFG.dashboard}">${esc(t('back'))}</a></div>`;
}

async function boot() {
  document.title = 'oceanrise · ' + t('title');
  if (!window.supabase) { block(t('loadErr')); return; }
  /* same settings as the dashboard, so the dashboard's sign-in in this tab is reused */
  sb = window.supabase.createClient(CFG.url, CFG.anonKey, { auth: { storage: window.sessionStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
  const { data } = await sb.auth.getSession();
  if (!data.session) { block(t('noSession')); return; }
  const ok = await sb.rpc('shift_staff');
  if (ok.error || ok.data !== true) { block(t('noAccess')); return; }
  shell();
  ready = true;
  /* who may waive the photos: edit rights on operations or fleet (the database checks again) */
  const w = await Promise.all(['ops', 'fleet'].map(p => sb.rpc('can_do', { page: p, lvl: 'edit' })));
  S.canWaive = w.some(r => !r.error && r.data === true);
  await setTab('live');
  /* opened from an alert on the dashboard */
  const m = /^#s=([0-9a-f-]{36})$/i.exec(location.hash); if (m) { history.replaceState(null, '', location.pathname); openShift(m[1]); }
  timer = setInterval(refresh, CFG.refreshMs);
}
boot();
