/* oceanrise · Dashboard translations (EN / AR) and SVG icon registry */
const DICT = { en: {}, ar: {} };
function defineI18n(raw) {
  raw.split('\n').forEach(line => {
    if (!line.trim()) return;
    const p = line.split('|');
    DICT.en[p[0].trim()] = p[1].trim();
    DICT.ar[p[0].trim()] = (p[2] || p[1]).trim();
  });
}

const ICONS = {
    'check': '<path pathLength="1" d="M20 6 9 17l-5-5"/>',
    'plus': '<path d="M12 5v14M5 12h14"/>',
    'arrow-left': '<path d="m12 19-7-7 7-7M19 12H5"/>',
    'arrow-right': '<path d="M5 12h14m-7-7 7 7-7 7"/>',
    'arrow-up': '<path d="m5 12 7-7 7 7M12 19V5"/>',
    'flag': '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><path d="M4 22v-7"/>',
    'users': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    'truck': '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
    'upload': '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
    'download': '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
    'shield': '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
    'wrench': '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94z"/>',
    'calendar': '<path d="M8 2v4M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
    'refresh': '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    'circle-check': '<circle cx="12" cy="12" r="10"/><path class="mk" pathLength="1" d="m9 12 2 2 4-4"/>',
    'alert': '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>',
    'info': '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    'x': '<path d="M18 6 6 18M6 6l12 12"/>',
    'file': '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z"/><path d="M14 2v4a2 2 0 0 0 2 2h4M10 9H8M16 13H8M16 17H8"/>',
    'clock': '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    'layout': '<rect width="7" height="9" x="3" y="3" rx="1.5"/><rect width="7" height="5" x="14" y="3" rx="1.5"/><rect width="7" height="9" x="14" y="12" rx="1.5"/><rect width="7" height="5" x="3" y="16" rx="1.5"/>',
    'chart': '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9M13 17V5M8 17v-3"/>',
    'user-cog': '<circle cx="18" cy="15" r="3"/><circle cx="9" cy="7" r="4"/><path d="M10 15H6a4 4 0 0 0-4 4v2"/><path d="m21.7 16.4-.9-.3M15.2 13.9l-.9-.3M16.6 18.7l.3-.9M19.1 12.2l.3-.9M19.6 18.7l-.4-1M16.8 12.3l-.4-1M14.3 16.6l1-.4M20.7 13.8l1-.4"/>',
    'user-circle': '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="10" r="3"/><path d="M7 20.662V19a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v1.662"/>',
    'clipboard': '<rect width="8" height="4" x="8" y="2" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4M12 16h4M8 11h.01M8 16h.01"/>',
    'settings': '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
    'target': '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    'hourglass': '<path d="M5 22h14M5 2h14M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"/>',
    'paperclip': '<path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
    'receipt': '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8M12 17.5v-11"/>',
    'user': '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    'package': '<path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12"/>',
    'activity': '<path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/>',
    'bell': '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    'dot': '<circle cx="12" cy="12" r="2.2" fill="currentColor"/>',
    'moon': '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    'sun': '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2m-7.07-2.93 1.41-1.41m11.32-11.32 1.41-1.41M2 12h2m16 0h2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41"/>',
    'menu': '<path d="M4 6h16M4 12h16M4 18h16"/>',
    'collapse': '<path d="m11 17-5-5 5-5M18 17l-5-5 5-5"/>'
  };
ICONS.star = '<path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>';
ICONS['map-pin'] = '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>';
ICONS['external-link'] = '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3"/>';
ICONS.printer = '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>';
ICONS['file-pdf'] = '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M9 15h1.5a1.5 1.5 0 0 0 0-3H9v6M15 18v-6h2M15 15h1.5"/>';
ICONS.key = '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M14 9l3 3"/>';
ICONS.eye = '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>';
ICONS['eye-off'] = '<path d="M17.9 17.9A10.1 10.1 0 0 1 12 19c-6.4 0-10-7-10-7a18 18 0 0 1 5.1-5.9M9.9 4.2A9.7 9.7 0 0 1 12 4c6.4 0 10 8 10 8a18 18 0 0 1-2.2 3.2M1 1l22 22"/>';
ICONS.copy = '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>';
ICONS.logout = '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>';
ICONS.globe = '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>';
ICONS.radar = '<circle cx="12" cy="12" r="2"/><path d="M16.24 7.76a6 6 0 0 1 0 8.49M7.76 16.24a6 6 0 0 1 0-8.49M19.07 4.93a10 10 0 0 1 0 14.14M4.93 19.07a10 10 0 0 1 0-14.14"/>';
ICONS.letter = '<path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><path d="m22 6-10 7L2 6"/>';
ICONS.bold = '<path d="M6 12h9a4 4 0 0 1 0 8H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7a4 4 0 0 1 0 8"/>';
ICONS.italic = '<path d="M19 4h-9M14 20H5M15 4 9 20"/>';
ICONS.underline = '<path d="M6 4v6a6 6 0 0 0 12 0V4M4 20h16"/>';
ICONS['al-left'] = '<path d="M21 6H3M15 12H3M17 18H3"/>';
ICONS['al-center'] = '<path d="M21 6H3M17 12H7M19 18H5"/>';
ICONS['al-right'] = '<path d="M21 6H3M21 12H9M21 18H7"/>';
ICONS['al-justify'] = '<path d="M3 6h18M3 12h18M3 18h18"/>';
ICONS.ul = '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>';
ICONS.ol = '<path d="M10 6h11M10 12h11M10 18h11M4 6h1v4M4 10h2M6 18H4c0-1 2-2 2-3s-1-1.5-2-1"/>';
ICONS.table = '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>';
ICONS['row-add'] = '<rect x="3" y="3" width="18" height="12" rx="2"/><path d="M3 9h18M12 17v5M9.5 19.5h5"/>';
ICONS['row-del'] = '<rect x="3" y="3" width="18" height="12" rx="2"/><path d="M3 9h18M9.5 19.5h5"/>';
ICONS.eraser = '<path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21M22 21H7M5 11l9 9"/>';
ICONS.undo = '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/>';
ICONS.redo = '<path d="M21 7v6h-6"/><path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3l3 2.7"/>';
ICONS.copy = '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>';
ICONS.save = '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>';
ICONS.inbox = '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>';
ICONS.send = ICONS.send || '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>';
ICONS.archive = '<rect x="2" y="3" width="20" height="5" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8M10 12h4"/>';
ICONS.reply = '<path d="M9 17 4 12l5-5"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/>';
ICONS.forward = '<path d="m15 17 5-5-5-5"/><path d="M4 18v-2a4 4 0 0 1 4-4h12"/>';
ICONS.history = '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l4 2"/>';
ICONS.layers = '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>';

defineI18n(`
emp.nat|Nationality|الجنسية
emp.nat.sa|Saudi|سعودي
emp.nat.non|Non-Saudi|غير سعودي
emp.kind|Employee type|نوع الموظف
emp.kind.courier|Courier — number starts with C|مندوب — رقمه يبدأ بـ C
emp.kind.staff|Office employee — number starts with E|موظف إداري — رقمه يبدأ بـ E
emp.kind.technician|Maintenance technician — number starts with M|فني صيانة — رقمه يبدأ بـ M
emp.kindH|The employee number is also the sign-in username.|رقم الموظف هو نفسه اسم المستخدم لتسجيل الدخول.
`);
defineI18n(`
opt.tab.today|Today|اليوم
opt.tab.perf|Performance|الأداء
opt.tab.quality|Quality and segments|الجودة والفئات
opt.tab.viol|Violations|المخالفات
opt.title|Today|اليوم
opt.offT|Needs the server|يحتاج الاتصال بالخادم
opt.offD|The today screen reads the app shifts and locations, which live on the server.|شاشة اليوم تقرأ شفتات التطبيق والمواقع، وهي محفوظة على الخادم.
opt.todayIs|Today {d} · Riyadh time|اليوم {d} · بتوقيت الرياض
opt.refresh|Refresh|تحديث
opt.couriers|Active couriers|المناديب النشطون
opt.test|Test|تجربة
opt.asOf|as of {t}|حتى الساعة {t}
opt.nowIn|In a shift now|في الشفت الآن
opt.endedN|{n} ended their shift today|{n} أنهوا شفتهم اليوم
opt.notStarted|Not started|لم يبدأ
opt.notStartedFoot|No shift in the app today and no approved leave|لا شفت في التطبيق اليوم ولا إجازة معتمدة
opt.onLeave|On leave|في إجازة
opt.leaveFoot|Approved leave covering today|إجازة معتمدة تشمل اليوم
opt.silentT|Location silent|الموقع منقطع
opt.silentFoot|In a shift with no location for 30+ minutes|في الشفت ولم يصل موقعه منذ 30 دقيقة أو أكثر
opt.silent|No location for {n} min|بلا موقع منذ {n} دقيقة
opt.inShift|In shift since {t}|في الشفت منذ {t}
opt.ended|Shift {a}–{b}|شفت {a}–{b}
opt.nowT|Now, from the app|الآن من التطبيق
opt.nowSub|Who started a shift, who did not, who is on leave and whose location stopped|من بدأ الشفت ومن لم يبدأ ومن في إجازة ومن انقطع موقعه
opt.lastLoc|Last location|آخر موقع
opt.noCouriers|No active courier accounts|لا توجد حسابات مناديب نشطة
opt.hsDay|HungerStation report of {d}|تقرير هنقرستيشن ليوم {d}
opt.hsNone|HungerStation report|تقرير هنقرستيشن
opt.hsDaySub|{n} of {all} couriers need a look: no-shows, lost hours, no app shift, or app and HungerStation hours {h}+ hour apart|{n} من {all} مندوب يحتاجون متابعة: غياب، ساعات ضائعة، لا شفت في التطبيق، أو فرق ساعة فأكثر بين ساعات التطبيق وهنقرستيشن
opt.notYday|Not yesterday's report|ليس تقرير أمس
opt.hsClean|No no-shows, no lost hours and the hours match.|لا غياب ولا ساعات ضائعة والساعات متطابقة.
opt.hsNoneD|No HungerStation performance report has been uploaded yet.|لم يُرفع تقرير أداء من هنقرستيشن بعد.
opt.hsH|HungerStation hours|ساعات هنقرستيشن
opt.appH|App hours|ساعات التطبيق
opt.hdiff|App − HungerStation|الفرق (التطبيق − هنقر)
opt.noApp|No app shift|لا شفت في التطبيق
opt.cash|Cash above {l} SAR|نقد أعلى من {l} ريال
opt.cashSub|{n} couriers, from the newest wallet report of each|{n} مندوب، من أحدث تقرير محفظة لكل واحد
opt.cashNone|Nobody holds more than the limit.|لا أحد يحمل أكثر من الحد.
opt.cashNotice|{n} holds cash above the limit|{n} يحمل نقداً أعلى من الحد
opt.cashLimit|limit {l} SAR|الحد {l} ريال
al.cash|Cash above the limit|نقد أعلى من الحد
al.shphoto|Shifts closed without car photos|مناوبات أُغلقت دون تصوير المركبة
shp.title|{n}: hand-over photos missing|{n}: لم يصوّر المركبة عند التسليم
shp.chip|Waiting for photos|بانتظار الصور
opt.dayAch|Day achievement|تحقيق اليوم
opt.dayAchFoot|Average orders per worked day against {d} ({m} ÷ {n})|متوسط الطلبات لكل يوم عمل مقابل {d} ({m} ÷ {n})
opt.monAch|Month achievement|تحقيق الشهر
opt.monAchFoot|Orders {from} – {to} against {m}|الطلبات من {from} إلى {to} مقابل {m}
opt.dayAvg|Orders / day|الطلبات/اليوم
opt.utr|UTR (orders / hour)|UTR (طلب/ساعة)
opt.utrFoot|Team average · {n} below it|متوسط الفريق · {n} أقل منه
opt.teamAvg|team average {n}|متوسط الفريق {n}
opt.ded|Deducted|مخصومة
opt.stacked|Stacked|مجمّعة
opt.dedTile|Deducted orders|الطلبات المخصومة
opt.dedFoot|Stacked {s} · no-shows {n}|المجمّعة {s} · الغياب {n}
opt.walletFoot|On {d} · {n} couriers · {o} above {l}|بتاريخ {d} · {n} مندوب · {o} فوق {l}
opt.walletOld|{n} older balances not counted|{n} أرصدة أقدم غير محسوبة
opt.podiumSub|By the revenue each courier brought from HungerStation|حسب الدخل الذي جلبه كل مندوب من هنقرستيشن
opt.rankSub|Ranked by revenue from HungerStation · UTR below the team average ({n}) is marked · tap a courier for his days|الترتيب حسب الدخل من هنقرستيشن · يُعلَّم من معدله UTR أقل من متوسط الفريق ({n}) · اضغط على المندوب لعرض أيامه
opt.rankCol|Rank|الترتيب
opt.segTrend|Segments: this month against last month|الفئات: هذا الشهر مقابل الشهر الماضي
opt.segTrendSub|From the newest quality report of each month|من أحدث تقرير جودة لكل شهر
opt.lastMonth|Last month|الشهر الماضي
opt.thisMonth|This month|هذا الشهر
opt.risk|Dropped since last month|تراجعوا عن الشهر الماضي
opt.riskSub|{n} couriers whose quality score, completion ratio or on-time ratio fell|{n} مندوب نزلت عندهم نسبة الجودة أو نسبة الإنجاز أو نسبة الالتزام بالوقت
opt.riskNone|Nobody dropped against last month.|لا أحد تراجع عن الشهر الماضي.
opt.qScore|Quality score|نسبة الجودة
opt.qDone|Completed ÷ gross|المنفذة ÷ الإجمالية
opt.qOntime|On time|في الوقت
opt.qNoneT|No quality reports|لا توجد تقارير جودة
opt.qNoneD|Upload the quality / segment report to compare the months.|ارفع تقرير التقييم والفئة لمقارنة الأشهر.
opt.viol|Violations follow-up|متابعة المخالفات
opt.violSub|{n} open of {all} · the operations manager closes them|{n} مفتوحة من {all} · يغلقها مدير العمليات
opt.violSubMgr|{n} open of {all} · close each one with what was done|{n} مفتوحة من {all} · أغلق كل واحدة مع ما تم
opt.vIssue|Violation|المخالفة
opt.vAction|Required action|الإجراء المطلوب
opt.vOpen|Open|مفتوحة
opt.vClosed|Closed|مغلقة
opt.vClose|Close|إغلاق
opt.vNote|What was done|ما الذي تم
opt.vClosedOk|Violation closed|تم إغلاق المخالفة
opt.vNoneT|No violations|لا توجد مخالفات
opt.vNoneD|No operational notes from HungerStation in this period.|لا توجد ملاحظات تشغيلية من هنقرستيشن في هذه الفترة.
`);
defineI18n(`
fin.tab.report|Expense report|تقرير المصروفات
fin.tab.export|Accounting export|الربط والتصدير
fin.err.closed|This month is closed. Ask the CEO to reopen it.|هذا الشهر مقفل. اطلب من التنفيذي إعادة فتحه.
fin.err.receiver|Only the receiver can confirm this.|التأكيد للمستلم نفسه فقط.
fin.err.closeFirst|Close the month before marking it exported.|أقفل الشهر قبل تعليمه كمُصدَّر.
fin.err.stale|This record changed. The page has been refreshed.|تغيّر هذا السجل، وتم تحديث الصفحة.
fin.err.own|You cannot approve your own clearance.|ما تقدر تعتمد تصفية قدّمتها بنفسك.
fin.err.reopen|Only the CEO reopens a month.|إعادة فتح الشهر للتنفيذي فقط.
clr.title|Custody clearance|تصفية العهدة
clr.submit|Submit clearance|تقديم تصفية العهدة
clr.submitT|Clear this custody|تصفية العهدة
clr.invoices|Invoices and receipts|الفواتير والإيصالات
clr.invHint|Attach every invoice for what you spent.|أرفق كل فواتير المبلغ اللي صرفته.
clr.needInv|Attach the invoices for the amount spent.|أرفق فواتير المبلغ المصروف.
clr.sent|Clearance sent to Finance|أُرسلت التصفية للمالية
clr.review|Review clearance|مراجعة التصفية
clr.decideT|Review custody clearance|مراجعة تصفية العهدة
clr.decision|Decision|القرار
clr.approve|Approve clearance|اعتماد التصفية
clr.reject|Return to the holder|رفض وإعادتها لصاحب العهدة
clr.preview|Custody {a}, spent {s}.|العهدة {a}، والمصروف {s}.
clr.toReturn|The holder returns {n}.|يرجّع صاحب العهدة {n}.
clr.toPay|The company owes the holder {n}.|للموظف على الشركة {n}.
clr.even|Nothing left to settle.|ما فيه فرق للتسوية.
clr.approved|Clearance approved|تم اعتماد التصفية
clr.rejected|Clearance returned to the holder|أُعيدت التصفية لصاحب العهدة
clr.by|Submitted by|قدّمها
clr.decidedBy|Decided by|قرار
clr.decisionNote|Finance note|ملاحظة المالية
clr.st.none|Not cleared yet|لم تُصفَّ بعد
clr.st.review|Clearance under review|التصفية قيد المراجعة
clr.st.approved|Cleared|مُصفّاة
clr.st.rejected|Clearance returned|التصفية مرفوضة
exp.cat|Expense category|تصنيف المصروف
ecat.fuel|Fuel|وقود
ecat.maintenance|Maintenance|صيانة
ecat.government|Government fees|رسوم حكومية
ecat.rent|Rent|إيجار
ecat.telecom|Telecom|اتصالات
ecat.office|Office supplies|مستلزمات مكتبية
ecat.transport|Transport|نقل ومواصلات
ecat.other|Other|أخرى
fev.pay|Paid out|صرف
fev.collect|Returned|استرداد
fev.deduction|Salary deduction|خصم من الراتب
fev.clear|Custody spent|مصروف من عهدة
fev.t.custody_clear|Custody settlement|تسوية عهدة
fev.t.maint_settle|Maintenance settlement|تسوية صيانة
fx.ref|Reference|المرجع
fx.period|Month|الشهر
fx.kind|Movement|الحركة
fx.source|Source|المصدر
fx.account|Account code|رمز الحساب
fx.cc|Cost centre|مركز التكلفة
fx.party|Person / party|الطرف
fx.vehicle|Vehicle|المركبة
fx.st.pending|Not exported|لم يُصدَّر
fx.st.exported|Exported|مُصدَّر
fx.closed|closed|مقفل
fx.close|Close month|إقفال الشهر
fx.reopen|Reopen month|إعادة فتح الشهر
fx.csv|Download for the accounting program|تنزيل للبرنامج المحاسبي
fx.mark|Mark as exported|تعليم كمُصدَّر
fx.map|Account codes and cost centres|أكواد الحسابات ومراكز التكلفة
fx.mapDesc|Codes from your accounting program. Each movement is exported with its account code and cost centre.|الأكواد من برنامجكم المحاسبي. كل حركة تُصدَّر برمز حسابها ومركز تكلفتها.
fx.mapSaved|Codes saved|تم حفظ الأكواد
fx.isOpen|{m} is open: movements can still be added.|شهر {m} مفتوح: ممكن تنضاف له حركات.
fx.isClosed|{m} is closed by {b}: nothing can be added or changed.|شهر {m} مقفل بواسطة {b}: ما ينضاف له شيء ولا يتعدّل.
fx.isClosedN|{m} is closed: nothing can be added or changed.|شهر {m} مقفل: ما ينضاف له شيء ولا يتعدّل.
fx.howto|Download the file, import it into the accounting program, then mark the month as exported.|نزّل الملف، استورده في البرنامج المحاسبي، ثم علّم الشهر كمُصدَّر.
fx.loading|Loading…|جارٍ التحميل…
fx.totals|Paid out {p} · Returned {c} · Deducted {d} · Spent from custody {x} · {n} movements|المصروف {p} · المسترد {c} · المخصوم {d} · المصروف من العهد {x} · {n} حركة
fx.noAccount|{n} movements have no account code yet. Add the codes before exporting.|{n} حركة بدون رمز حساب. أضف الأكواد قبل التصدير.
fx.none|No code|بدون رمز
fx.emptyT|No movements this month|ما فيه حركات هذا الشهر
fx.emptyD|Confirmed payments, settlements and deductions appear here.|المدفوعات والتسويات والخصومات المؤكدة تظهر هنا.
fx.closeQ|Close {m}? After closing, nothing dated in this month can be added or changed. Only the CEO can reopen it.|إقفال شهر {m}؟ بعد الإقفال ما ينضاف ولا يتعدّل شيء في هذا الشهر، وإعادة الفتح للتنفيذي فقط.
fx.closedOk|{m} closed|تم إقفال شهر {m}
fx.reopenQ|Reopen {m}? Finance will be able to record movements in it again.|إعادة فتح شهر {m}؟ المالية تقدر تسجّل فيه حركات من جديد.
fx.reopened|{m} reopened|تمت إعادة فتح شهر {m}
fx.markQ|Download {m} and mark its movements as exported?|تنزيل شهر {m} وتعليم حركاته كمُصدَّرة؟
fx.marked|Movements marked as exported|تم تعليم الحركات كمُصدَّرة
fx.srvOnly|Available when signed in to the server.|متاح عند الاتصال بالخادم.
frp.allYear|Whole year|السنة كاملة
frp.year|Year|السنة
frp.out|Paid out|المصروف
frp.back|Returned|المسترد
frp.net|Net|الصافي
frp.ded|Deducted|المخصوم
frp.count|Movements|الحركات
frp.byType|By request type|حسب نوع الطلب
frp.byCat|By expense category|حسب تصنيف المصروف
frp.byVeh|Cost per vehicle|تكلفة كل مركبة
frp.byEmp|By employee / courier|حسب الموظف / المندوب
frp.section|Section|القسم
frp.item|Item|البند
frp.note|Paid out is money that left the company; returned is unspent custody that came back; deductions are advances and penalties taken from salaries.|المصروف: مبالغ خرجت من الشركة. المسترد: متبقي عهد رجع للشركة. المخصوم: سلف وجزاءات انخصمت من الرواتب.
frp.emptyT|No movements in this period|ما فيه حركات في هذه الفترة
frp.emptyD|Confirmed payments and settlements appear here.|المدفوعات والتسويات المؤكدة تظهر هنا.
`);
defineI18n(`
wf.hrx|HR manager|مدير الموارد البشرية
fin.tab.deductions|Deductions|الخصومات
ded.due|Awaiting deduction|بانتظار الخصم
ded.done|Deducted|تم الخصم
ded.all|All|الكل
ded.waiting|Awaiting approval|بانتظار الاعتماد
ded.state|Deduction status|حالة الخصم
ded.month|Payroll month|شهر الراتب
ded.mark|Mark as deducted|تسجيل الخصم
ded.markT|Record the deduction|تسجيل الخصم من الراتب
ded.marked|Deduction recorded|تم تسجيل الخصم
ded.approvedOn|Approved on|تاريخ الاعتماد
ded.totals|Awaiting: {due} · Deducted: {done}|بانتظار الخصم: {due} · تم خصمه: {done}
ded.emptyT|No deductions|ما فيه خصومات
ded.emptyD|Approved deduction notices appear here for payroll.|إشعارات الخصم المعتمدة تظهر هنا للخصم من الراتب.
ded.title|Deductions|الخصومات
ded.totalDone|Total deducted|إجمالي المخصوم
nf.title.warning|Warning notice|إشعار إنذار
nf.title.deduction|Deduction notice|إشعار خصم
nf.info|Notice information|بيانات الإشعار
nf.employee|Employee|بيانات الموظف
nf.name|Name|الاسم
nf.deduction|Deduction|الخصم
nf.reason|Reason|السبب
emp.nameEn|Name in English|الاسم بالإنجليزي
emp.nameEnH|Used on English printouts|يُستخدم في المطبوعات الإنجليزية
notice.reasonEn|Reason in English|السبب بالإنجليزي
notice.reasonEnHint|Printed on the English copy and shown to employees whose app is in English|يُطبع في النسخة الإنجليزية ويظهر للموظف اللي تطبيقه بالإنجليزي
notice.reasonEnReq|Write the reason in English too|اكتب السبب بالإنجليزي أيضاً
notice.reasonEnAdd|Add the reason in English|أضف السبب بالإنجليزي
nf.issued|Issued by|جهة الإصدار
nf.issuedBy|Issued by|أصدره
nf.ackT|Employee acknowledgement|إقرار الموظف
nf.ack|I acknowledge that I have received and read this warning notice.|أقر بأنني استلمت هذا الإنذار واطلعت على ما فيه.
nf.ackDed|I acknowledge that I have received and read this notice, including a deduction of {a} from my salary.|أقر بأنني استلمت هذا الإشعار واطلعت على ما فيه، ومنه خصم {a} من راتبي.
nf.empSign|Employee|الموظف
nf.printAr|Print (Arabic)|طباعة بالعربي
nf.printEn|Print (English)|طباعة بالإنجليزي
`);
defineI18n(`
app.title|Operations Platform|منصة العمليات
nav.main|Main|الرئيسية
nav.system|System|النظام
crumb.small|oceanrise / Command Center|oceanrise / مركز القيادة
cmd.search|Search or jump to…|ابحث أو انتقل إلى…
cmd.ph|Type a page or an action…|اكتب اسم صفحة أو إجراء…
cmd.pages|Pages|الصفحات
cmd.actions|Actions|الإجراءات
cmd.none|Nothing matches your search|لا توجد نتائج مطابقة
cmd.addEmp|Add employee|إضافة موظف
cmd.addVeh|Add vehicle|إضافة مركبة
cmd.newMaint|Report a maintenance issue|الإبلاغ عن عطل صيانة
cmd.addLic|Add company license|إضافة ترخيص للشركة
cmd.newReq|Submit a request|تقديم طلب
cmd.theme|Switch light / dark theme|تبديل المظهر فاتح / داكن
cmd.lang|Switch language|تبديل اللغة
usr.switch|Switch user|تبديل المستخدم
page.overview|Command Center|مركز القيادة
page.people|Human Resources|الموارد البشرية
page.fleet|Fleet|الأسطول
page.ops|Operations|العمليات
page.licenses|Licenses|التراخيص
page.approvals|Approvals|الموافقات
page.reports|Reports|التقارير
page.alerts|Alerts|التنبيهات
page.portal|My Portal|بوابتي
page.inbox|Notifications|الإشعارات
nt.desc|Messages from management. Tap a notification to read it.|رسائل الإدارة لك. اضغط على الإشعار لقراءته.
nt.list|Your notifications|إشعاراتك
nt.unreadN|{n} unread|{n} غير مقروء
nt.allRead|All read|كلها مقروءة
nt.readAll|Mark all as read|تحديد الكل كمقروء
nt.markRead|Mark as read|تحديد كمقروء
nt.new|New|جديد
nt.loading|Loading notifications…|جاري تحميل الإشعارات…
nt.loadFail|Notifications could not be loaded|تعذّر تحميل الإشعارات
nt.emptyT|No notifications yet|لا توجد إشعارات بعد
nt.emptyD|Messages from management will appear here.|ستظهر هنا رسائل الإدارة.
nt.from|From|من
nt.linked|Linked to|مرتبط بـ
nt.openReq|Open the request|فتح الطلب
nt.refHidden|This notification refers to a request you cannot view.|هذا الإشعار مرتبط بطلب لا تملك صلاحية عرضه.
nt.now|Just now|الآن
nt.min|{n} min ago|قبل {n} د
nt.hour|{n} h ago|قبل {n} س
nt.day|{n} d ago|قبل {n} يوم
nk.circular|Circular|تعميم إداري
nk.admin|From management|إشعار من الإدارة
nk.general|General notice|إشعار عام للمناديب
nk.task_new|New task|مهمة جديدة
nk.task_update|Task update|تحديث مهمة
nk.schedule|Schedule change|تغيير موعد
nk.loc_stale|Location reminder|تنبيه الموقع
push.askT|Turn on notifications.|فعّل الإشعارات.
push.askD|Get management messages on your phone even when the app is closed.|توصلك رسائل الإدارة على جوالك حتى والتطبيق مقفل.
push.enable|Turn on|تفعيل
push.later|Later|لاحقاً
push.enableT|Turn on device notifications|تفعيل إشعارات الجهاز
push.why|When this is on, management messages reach your phone straight away:|لما تفعّلها، توصلك رسائل الإدارة على جوالك مباشرة:
push.why1|New tasks and task updates|المهام الجديدة وتحديثاتها
push.why2|Schedule changes and circulars|تغيير المواعيد والتعاميم
push.why3|Even while the app is closed|حتى والتطبيق مقفل
push.done|Notifications are on for this device|تم تفعيل الإشعارات على هذا الجهاز
push.fail|Notifications could not be turned on on this device|تعذّر تفعيل الإشعارات على هذا الجهاز
push.saveFail|This device could not be registered, try again|تعذّر تسجيل الجهاز، حاول مرة ثانية
push.onT|Notifications are on.|الإشعارات مفعّلة.
push.onD|This device receives management messages.|هذا الجهاز يستقبل رسائل الإدارة.
push.off|Turn off|إيقاف
push.offD|This device will stop receiving notifications. You can still read them here.|هذا الجهاز بيوقف استقبال الإشعارات، وتقدر تقرأها هنا.
push.offDone|Notifications are off for this device|تم إيقاف الإشعارات على هذا الجهاز
push.deniedT|Notifications are blocked.|الإشعارات موقوفة.
push.deniedD|They are blocked in the phone settings for this app.|موقوفة من إعدادات الجوال لهذا التطبيق.
push.how|How to turn on|طريقة التفعيل
push.howT|Turn notifications back on|إعادة تفعيل الإشعارات
push.howApp|If the app is installed on the home screen:|إذا كان التطبيق مثبّت على الشاشة الرئيسية:
push.h1|Press and hold the Ocean Rise icon, then tap App info.|اضغط مطوّلاً على أيقونة Ocean Rise، ثم اختر معلومات التطبيق.
push.h2|Open Notifications.|افتح الإشعارات.
push.h3|Turn notifications on, then come back to the app.|فعّل الإشعارات، ثم ارجع للتطبيق.
push.howChrome|If you use it in Chrome:|إذا تستخدمه من Chrome:
push.c1|Tap ⋮ at the top of Chrome, then Settings.|اضغط ⋮ أعلى Chrome، ثم الإعدادات.
push.c2|Open Site settings, then Notifications.|افتح إعدادات المواقع، ثم الإشعارات.
push.c3|Find oceanrise3pl.com and choose Allow.|ابحث عن oceanrise3pl.com واختر سماح.
push.c4|Reload the page.|حدّث الصفحة.
push.unsupported|This browser does not support device notifications. Use Chrome on Android.|هذا المتصفح لا يدعم إشعارات الجهاز. استخدم Chrome على أندرويد.
push.noKey|Device notifications are not set up yet.|إشعارات الجهاز لم تُجهّز بعد.
net.off|No internet connection. What you see may not be up to date, and nothing will be saved until you are back online.|لا يوجد اتصال بالإنترنت. البيانات المعروضة قد لا تكون محدّثة، ولن يُحفظ شيء حتى يرجع الاتصال.
net.back|Back online|رجع الاتصال
net.noSave|No internet connection, nothing was saved|لا يوجد اتصال بالإنترنت، لم يُحفظ شيء
upd.ready|A new version of the app is ready.|يتوفر إصدار جديد من التطبيق.
upd.now|Update|تحديث
cour.staffT|This app is for couriers|هذا التطبيق مخصص للمناديب
cour.staffD|{n}, this account is not a courier account. Use the dashboard.|{n}، هذا الحساب ليس حساب مندوب. استخدم لوحة التحكم.
cour.toDash|Open the dashboard|فتح لوحة التحكم
ps.btn|Notify couriers|إرسال إشعار للمناديب
ps.title|Send a notification to couriers|إرسال إشعار للمناديب
ps.desc|Sent only to accounts with the Courier role. It appears in the courier app and on their phones (for devices with notifications on).|يُرسل فقط للحسابات بدور «مندوب»، ويظهر في تطبيق المندوب وعلى جواله (للأجهزة المفعّل فيها الإشعارات).
ps.kind|Type|نوع الإشعار
ps.to|Recipients|المستلمون
ps.toAll|All couriers ({n})|جميع المناديب ({n})
ps.toPick|Choose couriers|اختيار مناديب
ps.search|Search by name or number|ابحث بالاسم أو الرقم
ps.selected|{n} selected|تم اختيار {n}
ps.pickOne|Choose at least one courier|اختر مندوب واحد على الأقل
ps.tTitle|Title|العنوان
ps.tBody|Message|نص الإشعار
ps.ref|Linked request (optional)|طلب مرتبط (اختياري)
ps.private|The text shows on the phone's lock screen: do not write amounts, ID numbers or other private details.|النص يظهر على شاشة الجوال: لا تكتب مبالغ أو أرقام هويات أو بيانات خاصة.
ps.send|Send|إرسال
ps.sending|Sending…|جاري الإرسال…
ps.fail|The notification was not sent|لم يُرسل الإشعار
ps.noCouriers|No active account has the Courier role yet. Set the role for courier accounts on the Users page.|لا يوجد حساب نشط بدور «مندوب». حدّد دور المناديب من صفحة المستخدمين.
ps.doneT|Notification sent|تم إرسال الإشعار
ps.rTargets|Recipients|المستهدفون
ps.rDevices|Registered devices|الأجهزة المسجّلة
ps.rOk|Delivered to devices|أُرسل للأجهزة بنجاح
ps.rFail|Failed|فشل
ps.rExpired|Expired devices removed|أجهزة منتهية أُزيلت
ps.rNoDevice|Recipients without a device|مستلمون بلا جهاز مسجّل
ps.inboxNote|Every recipient also finds it in the app's notifications list.|كل المستلمين يلقونه أيضاً في قائمة الإشعارات داخل التطبيق.
ps.log|Sent notifications|سجل الإشعارات
ps.read|Read|قُرئ
ps.logEmptyT|Nothing sent yet|لم يُرسل شيء بعد
ps.logEmptyD|Notifications you send will be listed here.|ستظهر هنا الإشعارات المرسلة.
page.users|Users & Access|المستخدمون والصلاحيات
page.settings|Settings|الإعدادات
act.close|Close|إغلاق
act.cancel|Cancel|إلغاء
act.save|Save|حفظ
act.confirm|Confirm|تأكيد
act.approve|Approve|اعتماد
act.reject|Reject|رفض
act.complete|Mark done|تم الإنجاز
act.details|Details|التفاصيل
act.edit|Edit|تعديل
act.delete|Delete|حذف
act.renew|Renew|تجديد
act.assign|Assign|تعيين
act.submit|Submit|إرسال
act.dismiss|Dismiss|إخفاء
act.viewAll|View all|عرض الكل
act.open|Open|فتح
act.log|History|السجل
sar|SAR|ريال
unit.d|d|ي
unit.days|days|يوم
toast.storage|Could not save to browser storage|تعذر الحفظ في مخزن المتصفح
toast.approved|Step approved|تم اعتماد المرحلة
toast.rejected|Request rejected|تم رفض الطلب
toast.taskDone|Task marked as done|تم إنجاز المهمة
toast.taskIssued|Task order issued|تم إصدار أمر المهمة
toast.submitted|Request submitted|تم إرسال الطلب
toast.saved|Saved|تم الحفظ
toast.added|Added successfully|تمت الإضافة
toast.deleted|Deleted|تم الحذف
toast.renewed|Renewed successfully|تم التجديد
toast.assigned|Driver assigned|تم تعيين السائق
toast.handover|Handover recorded|تم تسجيل التسليم
toast.maintOpened|Maintenance request opened|تم فتح طلب الصيانة
toast.maintClosed|Maintenance closed, vehicle released|أُغلقت الصيانة وأُفرج عن المركبة
err.required|Please fill in the required fields|يرجى تعبئة الحقول المطلوبة
err.reason|A reason is required to reject|يلزم ذكر السبب عند الرفض
err.dates|The end date must be after the start date|يجب أن يكون تاريخ النهاية بعد البداية
err.balance|Not enough annual leave. Balance: {n} days. You can request a balance extension.|الرصيد غير كافٍ. المتبقي: {n} يوم. يمكنك تقديم طلب تمديد رصيد.
err.amount|Please enter an amount|يرجى إدخال المبلغ
err.newdate|Choose a new date or an extension period|اختر تاريخاً جديداً أو مدة تمديد
err.future|The new date must be in the future|يجب أن يكون التاريخ الجديد في المستقبل
err.driver|Choose an employee or type a driver name|اختر موظفاً أو اكتب اسم السائق
err.needVeh|Add a vehicle first|أضف مركبة أولاً
err.noaccess|You do not have access to this page|ليس لديك صلاحية لهذه الصفحة
err.self|You cannot do this to your own account|لا يمكنك تنفيذ ذلك على حسابك
opt.self|Myself|نفسي
opt.choose|— Select —|— اختر —
opt.none|— None —|— بدون —
greet.morning|Good morning|صباح الخير
greet.afternoon|Good afternoon|مساء الخير
greet.evening|Good evening|مساء الخير
hero.start|Your workspace is clean and ready. Start by adding employees, vehicles or licenses, and the dashboard will come alive.|مساحة عملك نظيفة وجاهزة. ابدأ بإضافة الموظفين أو المركبات أو التراخيص وستنبض لوحة القيادة بالحياة.
hero.alerts|{n} items need your attention within the next 30 days.|يوجد {n} عناصر تحتاج انتباهك خلال الثلاثين يوماً القادمة.
hero.clear|Everything is on course. No document expires in the next 30 days.|كل شيء على المسار الصحيح. لا توجد وثائق تنتهي خلال 30 يوماً.
g.fleet|Fleet readiness|جاهزية الأسطول
g.compliance|Compliance|الامتثال
g.target|Target reached|تحقيق المستهدف
g.monAch|Month achievement|تحقيق الشهر
g.dayAch|Day achievement|تحقيق اليوم
exec.period|{a} – {b}|من {a} إلى {b}
exec.asOf|{t}|{t}
exec.nowLine|As of now · {t}|حتى الآن · {t}
exec.perfLine|Performance {p} · newest HungerStation report {d} · {n} couriers worked|الأداء {p} · آخر تقرير هنقرستيشن {d} · {n} مندوب اشتغلوا
exec.noHsMonth|Performance {p} · no HungerStation report for this period yet|الأداء {p} · لا يوجد تقرير هنقرستيشن لهذه الفترة بعد
exec.noHs|No HungerStation report this month yet|لا يوجد تقرير هنقرستيشن لهذا الشهر بعد
exec.perfHead|Performance: {p}|الأداء: {p}
exec.nowHead|As of now|الوضع حتى الآن
exec.lastHs|Newest HungerStation report in the period: {d}. Month = orders since the 1st ÷ monthly target; day = orders per worked day ÷ (target ÷ 25); averaged over couriers who worked.|آخر تقرير هنقرستيشن في الفترة: {d}. تحقيق الشهر = طلبات المندوب من أول الشهر ÷ المستهدف الشهري، وتحقيق اليوم = طلباته لكل يوم عمل ÷ (المستهدف ÷ 25)، والمتوسط على المناديب الذين اشتغلوا.
exec.ridersWorked|Couriers who worked|المناديب الذين اشتغلوا
exec.amtApproved|Approved amount|المبلغ المعتمد
exec.amtPending|Pending amount|المبلغ المعلّق
exec.issued|issued {t}|صدر في {t}
kpi.emps|Employees|الموظفون
kpi.fleet|Vehicles ready|المركبات الجاهزة
kpi.pending|Pending approvals|موافقات معلقة
kpi.orders|Orders delivered|الطلبات المنفذة
kpi.couriers|{n} couriers|{n} مندوب
kpi.ofVeh|of {n} vehicles|من أصل {n} مركبة
kpi.tasks|{n} open tasks|{n} مهام مفتوحة
kpi.fromFile|From {f}|من الملف {f}
kpi.noReport|No report uploaded yet|لم يُرفع تقرير بعد
radar.title|Expiry radar|رادار الانتهاءات
radar.sub|Documents expiring within 60 days|وثائق تنتهي خلال 60 يوماً
radar.emptyT|Calm waters|مياه هادئة
radar.emptyD|Nothing is expiring soon. Add employees, vehicles or licenses to start tracking.|لا شيء ينتهي قريباً. أضف موظفين أو مركبات أو تراخيص لبدء المتابعة.
inbox.title|Approvals inbox|صندوق الموافقات
inbox.sub|Requests waiting for a decision|طلبات بانتظار القرار
inbox.emptyT|Inbox is empty|الصندوق فارغ
inbox.emptyD|New requests will appear here as soon as they are submitted.|ستظهر الطلبات الجديدة هنا فور إرسالها.
qa.title|Quick actions|إجراءات سريعة
qa.sub|Jump straight into the most common tasks|انتقل مباشرة إلى أكثر المهام استخداماً
qa.emp|Add employee|إضافة موظف
qa.veh|Add vehicle|إضافة مركبة
qa.maint|Report an issue|الإبلاغ عن عطل
qa.lic|Add license|إضافة ترخيص
qa.ops|Upload report|رفع تقرير
qa.req|New request|طلب جديد
note.tasks|{n} task order(s) completed. Latest:|اكتملت {n} من أوامر المهام. آخرها:
task.new|New task order|أمر مهمة جديد
task.desc|Issue a clear instruction with an owner. It stays open until marked done.|أصدر تعليمات واضحة لمسؤول محدد. تبقى مفتوحة حتى يتم إنجازها.
task.issue|Issue task|إصدار المهمة
task.title|Task title|عنوان المهمة
task.details|Instructions|التعليمات
task.assignee|Assigned to|المسند إليه
task.pick|— Choose who —|— اختر الموظف —
task.pickErr|Choose who the task is for|اختر الموظف المسند إليه المهمة
req.new|New request|طلب جديد
req.newDesc|Leave, balance extension, advance, custody or general request. It follows its approval path.|إجازة أو تمديد رصيد أو سلفة أو عهدة أو طلب عام. يمر على مسار الاعتماد الخاص به.
req.onBehalf|On behalf of|نيابةً عن
req.type|Request type|نوع الطلب
req.details|Details|التفاصيل
req.amount|Amount|المبلغ
req.amountHint|Advance requests only|لطلبات السلف فقط
req.leave|Leave|الإجازة
req.from_d|From|من
req.to_d|To|إلى
req.from|Requested by|مقدم الطلب
req.date|Date|التاريخ
req.status|Status|الحالة
req.note|Note|ملاحظة
req.title|Request|الطلب
req.flow|Approval workflow|مسار الاعتماد
req.decision|Decision note|ملاحظة القرار
req.decisionPh|Add a note for your decision…|أضف ملاحظة لقرارك…
req.id|Reference|المرجع
req.daysN|{n} day(s)|{n} يوم
req.emptyT|No requests yet|لا توجد طلبات بعد
req.emptyD|Leave, advance and general requests will be listed here with their approval progress.|ستُعرض هنا طلبات الإجازة والسلف والطلبات العامة مع تقدم اعتمادها.
rtype.leave|Leave|إجازة
rtype.advance|Advance|سلفة
rtype.general|General|عام
rtype.task|Task order|أمر مهمة
st.pending|Pending|قيد الاعتماد
st.approved|Approved|معتمد
st.rejected|Rejected|مرفوض
st.in_progress|In progress|قيد التنفيذ
st.done|Done|منجز
wf.direct|Line manager|المدير المباشر
wf.hr|Human resources|الموارد البشرية
wf.ceo|CEO|المدير التنفيذي
wfs.done|Approved|اعتمد
wfs.current|Waiting|بالانتظار
wfs.pending|Queued|في الانتظار
wfs.rejected|Rejected|رفض
lk.label|Leave type|نوع الإجازة
lk.annual|Annual|سنوية
lk.sick|Sick|مرضية
lk.emergency|Emergency|اضطرارية
leave.new|Request leave|طلب إجازة
leave.balance|Leave balance|رصيد الإجازات
leave.entitled|Entitled|المستحق
leave.used|Used|المستخدم
leave.last|Last leave ended|آخر إجازة
leave.title|Leave balances|أرصدة الإجازات
leave.sub|Annual entitlement versus approved leave|الاستحقاق السنوي مقابل الإجازات المعتمدة
leave.reqs|Leave requests|طلبات الإجازة
leave.reqsSub|Latest requests and their progress|آخر الطلبات وتقدمها
renew.which|Which document|أي وثيقة
renew.extend|Extend by|التمديد بمقدار
renew.m3|3 months|3 أشهر
renew.m6|6 months|6 أشهر
renew.m9|9 months|9 أشهر
renew.hintRange|Or pick the new expiry date: between {a} and {b} months after the current one|أو اختر تاريخ الانتهاء الجديد: من {a} إلى {b} شهراً بعد التاريخ الحالي
err.renewRange|The residency renews for {a} to {b} months only|تجديد الإقامة من {a} أشهر إلى {b} شهراً فقط
renew.m12|12 months|12 شهراً
renew.m24|24 months|24 شهراً
renew.m36|36 months|36 شهراً
renew.custom|Pick a date instead|اختيار تاريخ بدلاً من ذلك
renew.newDate|New expiry date|تاريخ الانتهاء الجديد
renew.hint|Optional. Overrides the extension period.|اختياري، ويتجاوز مدة التمديد.
renew.note|Note (optional)|ملاحظة (اختياري)
people.desc|Employee records, document renewals and leave, all in one place.|ملفات الموظفين وتجديد الوثائق والإجازات في مكان واحد.
tab.employees|Employees|الموظفون
tab.documents|Documents|الوثائق
tab.leave|Leave|الإجازات
tab.vehicles|Vehicles|المركبات
tab.maint|Maintenance|الصيانة
emp.id|ID|الرقم
emp.name|Full name|الاسم الكامل
emp.job|Job title|المسمى الوظيفي
emp.dept|Department|الإدارة
emp.phone|Phone|الجوال
emp.email|Email|البريد الإلكتروني
emp.joined|Joining date|تاريخ المباشرة
emp.annual|Annual leave days|أيام الإجازة السنوية
emp.rider|HungerStation rider ID|رقم المندوب في هنقرستيشن (Rider ID)
emp.docs|Documents|الوثائق
emp.vehicle|Vehicle|المركبة
emp.add|Add employee|إضافة موظف
emp.edit|Edit employee|تعديل موظف
emp.desc|Core details and document expiry dates used for tracking.|البيانات الأساسية وتواريخ انتهاء الوثائق للمتابعة.
emp.delConfirm|This employee will be removed permanently.|سيتم حذف هذا الموظف نهائياً.
emp.search|Search by name, title or ID…|ابحث بالاسم أو المسمى أو الرقم…
emp.emptyT|No employees yet|لا يوجد موظفون بعد
emp.emptyD|Add your first employee to start tracking documents and leave.|أضف أول موظف لبدء متابعة الوثائق والإجازات.
dept.operations|Operations|العمليات
dept.hr|Human resources|الموارد البشرية
dept.fleet|Fleet|الأسطول
dept.admin|Administration|الإدارة العامة
doc.iqama|Residency permit|الإقامة
doc.ajeer|Ajeer contract|عقد أجير
doc.driver|Driver card|بطاقة السائق
doc.registration|Registration|الاستمارة
doc.inspection|Inspection|الفحص الدوري
doc.opcard|Operating card|كرت التشغيل
doc.license|License|الترخيص
docs.title|Document renewals|تجديد الوثائق
docs.sub|Sorted by urgency, the closest expiry first|مرتبة حسب الأولوية، الأقرب انتهاءً أولاً
docs.doc|Document|الوثيقة
docs.expiry|Expiry date|تاريخ الانتهاء
docs.status|Status|الحالة
docs.emptyT|No documents tracked|لا توجد وثائق قيد المتابعة
docs.emptyD|Employee documents appear here once you add employees.|ستظهر وثائق الموظفين هنا بعد إضافتهم.
empty.noMatch|No results match your filters|لا توجد نتائج مطابقة
exp.none|No date|بلا تاريخ
exp.expired|Expired {n}d ago|منتهية منذ {n} يوم
exp.left|{n}d left|متبقي {n} يوم
exp.valid|Valid · {n}d|سارية · {n} يوم
exp.expShort|Expired|منتهية
fleet.desc|Vehicles, drivers, handovers, document validity and maintenance.|المركبات والسائقون والتسليم وصلاحية الوثائق والصيانة.
veh.vehicle|Vehicle|المركبة
veh.type|Brand|الماركة
veh.typePh|Toyota Hiace, Isuzu, Honda…|تويوتا هايس، إيسوزو، هوندا…
veh.plate|Plate number|رقم اللوحة
veh.lastMaint|Last maintenance|آخر صيانة
veh.add|Add vehicle|إضافة مركبة
veh.edit|Edit vehicle|تعديل مركبة
veh.desc|Vehicle details, plate and the dates that must stay valid.|بيانات المركبة واللوحة والتواريخ التي يجب إبقاؤها سارية.
veh.delConfirm|This vehicle and its maintenance records will be removed.|ستُحذف هذه المركبة وسجلات صيانتها.
veh.search|Search by type or plate…|ابحث بالنوع أو اللوحة…
veh.emptyT|No vehicles yet|لا توجد مركبات بعد
veh.emptyD|Add your first vehicle to track drivers, documents and maintenance.|أضف أول مركبة لمتابعة السائقين والوثائق والصيانة.
veh.logDesc|Drivers, handovers and maintenance for this vehicle|السائقون والتسليم والصيانة لهذه المركبة
f.all|All|الكل
vst.ready|Ready|جاهزة
vst.maintenance|In maintenance|في الصيانة
drv.add|Assign driver|تعيين سائق
drv.emp|Employee|الموظف
drv.name|Or type a driver name|أو اكتب اسم السائق
drv.nameHint|Used when the driver is not in the employee list|يُستخدم إذا لم يكن السائق في قائمة الموظفين
drv.since|Pickup date|تاريخ الاستلام
drv.current|Current|حالياً
drv.none|No driver assigned|لا يوجد سائق معين
drv.handover|Record handover|تسجيل تسليم
drv.history|Driver history|سجل السائقين
log.title|Activity log|سجل النشاط
log.none|Nothing recorded yet|لا يوجد نشاط مسجل
log.renewed|{d} renewed until {x}|تم تجديد {d} حتى {x}
log.assigned|{n} assigned as driver|تم تعيين {n} كسائق
log.handover|{n} handed the vehicle over|سلّم {n} المركبة
log.maint|Maintenance completed: {i}|اكتملت الصيانة: {i}
mnt.new|Report an issue|الإبلاغ عن عطل
mnt.desc|The vehicle is marked as in maintenance until the request is closed.|تُعتبر المركبة في الصيانة حتى إغلاق الطلب.
mnt.open|Open request|فتح الطلب
mnt.issue|What is wrong|وصف العطل
mnt.priority|Priority|الأولوية
mnt.buy|Parts purchased|تم شراء القطع
mnt.buyDesc|Record the vendor and the cost.|سجّل المورد والتكلفة.
mnt.vendor|Vendor|المورد
mnt.cost|Cost|التكلفة
mnt.close|Close & release|إغلاق وتسليم
mnt.closeDesc|The vehicle will be marked as ready again.|ستعود المركبة إلى حالة جاهزة.
mnt.note|Closing note|ملاحظة الإغلاق
mnt.emptyT|No maintenance requests|لا توجد طلبات صيانة
mnt.emptyD|Report an issue to track it from open to closed.|أبلغ عن عطل لمتابعته من الفتح حتى الإغلاق.
pr.low|Low|منخفضة
pr.medium|Medium|متوسطة
pr.high|High|عالية
mst.open|Open|مفتوح
mst.purchased|Parts bought|تم الشراء
mst.closed|Closed|مغلق
ops.desc|Upload the HungerStation report (orders, distance, shifts, rating, notes) and measure every courier against the monthly target.|ارفع تقرير هنقرستيشن (الطلبات والمسافة والمناوبات والتقييم والملاحظات) وقِس أداء كل مندوب مقابل المستهدف الشهري.
ops.upload|Upload report|رفع تقرير
ops.replace|Replace report|استبدال التقرير
ops.choose|Choose a file|اختيار ملف
ops.template|Download template|تنزيل القالب
ops.dropT|Drop the HungerStation report here|أسقط تقرير هنقرستيشن هنا
ops.dropD|CSV or Excel. Courier name and orders are required; distance, shifts, hours, rating and notes are picked up automatically.|ملف CSV أو Excel. اسم المندوب وعدد الطلبات مطلوبان، وتُقرأ المسافة والمناوبات والساعات والتقييم والملاحظات تلقائياً.
ops.parseFail|No courier rows were found in this file|لم يتم العثور على صفوف مناديب في الملف
ops.readFail|Could not read this file. Try CSV.|تعذرت قراءة الملف. جرّب CSV.
ops.loaded|{n} couriers loaded|تم تحميل {n} مندوب
ops.colName|Courier|المندوب
ops.colOrders|Orders|الطلبات
ops.clear|Clear report|مسح التقرير
ops.clearConfirm|The uploaded report will be removed from the system.|سيتم حذف التقرير المرفوع من النظام.
ops.target|Monthly target|المستهدف الشهري
ops.targetDesc|Orders expected from each courier per month.|عدد الطلبات المتوقع من كل مندوب شهرياً.
ops.targetLabel|Orders per courier|الطلبات لكل مندوب
ops.couriers|Couriers|المناديب
ops.total|Total orders|إجمالي الطلبات
ops.avg|Average achievement|متوسط الإنجاز
ops.top|Top performer|الأفضل أداءً
ops.orders|orders|طلب
ops.vsTarget|Target {n} each|المستهدف {n} لكل مندوب
ops.podium|Top three|الثلاثة الأوائل
ops.podiumSub|The couriers leading this period|المناديب المتصدرون في هذه الفترة
ops.rank|Full ranking|الترتيب الكامل
ops.rankSub|Achievement against the monthly target|الإنجاز مقابل المستهدف الشهري
ops.courier|Courier|المندوب
ops.achieve|Achievement|الإنجاز
ops.hit|Target met|تحقق المستهدف
ops.near|On track|قريب
ops.low|Behind|متأخر
lic.add|Add license|إضافة ترخيص
lic.edit|Edit license|تعديل ترخيص
lic.desc|Company licenses and permits you need to keep valid.|تراخيص وتصاريح الشركة التي يجب إبقاؤها سارية.
lic.name|License name|اسم الترخيص
lic.authority|Issuing authority|الجهة المصدرة
lic.ref|Reference number|رقم المرجع
lic.delConfirm|This license will be removed.|سيتم حذف هذا الترخيص.
lic.pageDesc|Every company license with a live countdown to its expiry.|كل تراخيص الشركة مع عدّاد حي لتاريخ الانتهاء.
lic.emptyT|No licenses yet|لا توجد تراخيص بعد
lic.emptyD|Add your commercial registration, municipality and other permits.|أضف السجل التجاري ورخصة البلدية وغيرها من التصاريح.
appr.desc|Every request and its journey through the approval workflow.|كل الطلبات ورحلتها عبر مسار الاعتماد.
appr.search|Request no., employee no. or name…|رقم الطلب أو الرقم الوظيفي أو الاسم…
af.from|From|من
af.to|To|إلى
af.clearDates|Clear dates|مسح التاريخ
af.all|All|الكل
af.pending|Pending|قيد الاعتماد
af.approved|Approved|معتمدة
af.rejected|Rejected|مرفوضة
af.tasks|Tasks|المهام
rep.desc|Export Excel (CSV) files or branded PDF reports with the company letterhead, and see the health of your operation.|صدّر ملفات إكسل (CSV) أو تقارير PDF بترويسة الشركة، وتابع صحة عملياتك بنظرة واحدة.
rep.employees|Employees|الموظفون
rep.vehicles|Vehicles|المركبات
rep.licenses|Licenses|التراخيص
rep.requests|Requests|الطلبات
rep.ops|Courier performance|أداء المناديب
rep.couriers|Couriers|المناديب
kpi.couriersOnly|Operations couriers|مناديب قسم العمليات
ops.descView|HungerStation results for each courier against the monthly target (view only).|نتائج هنقرستيشن لكل مندوب مقابل المستهدف الشهري (اطلاع فقط).
ops.noneYetT|No report uploaded yet|لم يُرفع تقرير بعد
ops.noneYetD|The results will show here once the operations manager uploads the HungerStation report.|بتظهر النتائج هنا أول ما يرفع مدير العمليات تقرير هنقرستيشن.
rep.export|Excel (CSV)|إكسل (CSV)
rep.nodata|No data to show yet|لا توجد بيانات للعرض بعد
rep.health|Document health|صحة الوثائق
rep.healthSub|Share of tracked documents by validity|نسبة الوثائق المتابعة حسب الصلاحية
rep.valid|Valid|سارية
rep.soon|Expiring in 30d|تنتهي خلال 30 يوماً
rep.expired|Expired|منتهية
rep.flow|Request flow|حركة الطلبات
rep.flowSub|Where your requests stand right now|أين تقف طلباتك الآن
rep.tasks|Tasks|المهام
al.desc|Everything that is expired or about to expire, grouped by urgency.|كل ما انتهى أو يوشك على الانتهاء مرتباً حسب الأولوية.
al.expired|Expired|منتهية
al.soon|Within 30 days|خلال 30 يوماً
al.next|Within 60 days|خلال 60 يوماً
al.count|{n} item(s)|{n} عنصر
al.maint|Urgent maintenance|صيانة عاجلة
al.clearT|All clear|كل شيء سليم
al.clearD|No document is expired or expiring soon, and no urgent maintenance is open.|لا توجد وثائق منتهية أو توشك على الانتهاء ولا صيانة عاجلة.
portal.desc|Your profile, leave balance and requests.|ملفك الشخصي ورصيد إجازاتك وطلباتك.
portal.noProfile|No employee profile is linked to this account yet. Ask an administrator to link one in Users & Access.|لا يوجد ملف موظف مرتبط بهذا الحساب بعد. اطلب من المسؤول ربطه من المستخدمون والصلاحيات.
portal.balSub|Remaining annual leave|المتبقي من الإجازة السنوية
portal.noBalT|No balance yet|لا يوجد رصيد بعد
portal.noBalD|Your balance appears once a profile is linked.|سيظهر رصيدك بعد ربط ملفك الشخصي.
portal.mine|My requests|طلباتي
portal.mineSub|Everything you have submitted|كل ما قدمته
usr.add|Add user|إضافة مستخدم
usr.desc|Create an account and choose its role.|أنشئ حساباً وحدد دوره.
usr.name|Name|الاسم
usr.role|Role|الدور
usr.link|Linked employee|الموظف المرتبط
usr.pageDesc|Who can sign in, and exactly what each role is allowed to do.|من يمكنه الدخول، وما الذي يُسمح لكل دور بفعله بالضبط.
usr.accounts|Accounts|الحسابات
usr.accountsSub|Each employee gets an account automatically. The username is the employee number and the system generates the password.|يحصل كل موظف على حساب تلقائياً. اسم المستخدم هو الرقم الوظيفي والنظام يولّد كلمة السر.
usr.toggle|Enable or disable|تفعيل أو تعطيل
usr.delConfirm|This account will be removed.|سيتم حذف هذا الحساب.
role.ceo|CEO|المدير التنفيذي
role.hr|HR Manager|مدير الموارد البشرية
role.ops|Operations Manager|مدير العمليات
role.fleet|Fleet Manager|مدير الأسطول
role.employee|Courier|مندوب
ust.active|Active|نشط
ust.disabled|Disabled|معطل
perm.title|Permission matrix|مصفوفة الصلاحيات
perm.sub|Choose the access level of every role on every module|حدد مستوى وصول كل دور إلى كل وحدة
perm.module|Module|الوحدة
lv.none|No access|بدون وصول
lv.view|View|عرض
lv.edit|Edit|تعديل
lv.approve|Approve|اعتماد
set.desc|Appearance, targets and your data.|المظهر والمستهدفات وبياناتك.
set.look|Appearance|المظهر
set.lookSub|Language and theme are remembered on this device|تُحفظ اللغة والمظهر على هذا الجهاز
set.language|Language|اللغة
set.theme|Theme|المظهر
set.dark|Dark|داكن
set.light|Light|فاتح
lang.arName|Arabic|العربية
set.ops|Operations|العمليات
set.opsSub|Monthly orders target per courier|المستهدف الشهري للطلبات لكل مندوب
set.data|Your data|بياناتك
set.dataSub|Everything is stored in this browser. Back it up or move it to another device.|كل شيء محفوظ في هذا المتصفح. احفظ نسخة احتياطية أو انقلها إلى جهاز آخر.
set.export|Export backup|تصدير نسخة احتياطية
set.import|Import backup|استيراد نسخة احتياطية
set.exported|Backup downloaded|تم تنزيل النسخة الاحتياطية
set.imported|Backup restored|تمت استعادة النسخة الاحتياطية
set.badFile|This is not a valid backup file|هذا ليس ملف نسخة احتياطية صالحاً
set.danger|Danger zone|منطقة الخطر
set.dangerSub|Remove all data and start from a clean workspace|احذف كل البيانات وابدأ من مساحة نظيفة
set.reset|Reset everything|إعادة ضبط كل شيء
set.resetConfirm|All employees, vehicles, licenses, requests and reports will be deleted permanently.|سيتم حذف كل الموظفين والمركبات والتراخيص والطلبات والتقارير نهائياً.
set.resetDone|Workspace reset|تمت إعادة ضبط المساحة
emp.secPersonal|Personal details|البيانات الشخصية
emp.secPersonalD|Name and contact information|الاسم وبيانات التواصل
emp.secWork|Work details|بيانات العمل
emp.secWorkD|Role, department and leave entitlement|المسمى والإدارة واستحقاق الإجازة
emp.secIqamaD|Residency number and expiry date. Both are required.|رقم الإقامة وتاريخ انتهائها. كلاهما مطلوب.
emp.secAjeerD|Optional. Enter the number and the expiry date together.|اختياري. أدخل الرقم وتاريخ الانتهاء معاً.
emp.secDriverD|For couriers and drivers. Enter the number and the expiry date together.|للمناديب والسائقين. أدخل الرقم وتاريخ الانتهاء معاً.
emp.iqamaNo|Residency number|رقم الإقامة
emp.iqamaExp|Residency expiry date|تاريخ انتهاء الإقامة
emp.ajeerNo|Ajeer contract number|رقم عقد أجير
emp.ajeerExp|Ajeer expiry date|تاريخ انتهاء عقد أجير
emp.driverNo|Driver card number|رقم بطاقة السائق
emp.driverExp|Driver card expiry date|تاريخ انتهاء بطاقة السائق
emp.newPrev|New employee|موظف جديد
emp.newPrevD|Fill in the details below|عبّئ البيانات أدناه
docs.number|Number|الرقم
err.pair|Enter both the number and the expiry date, or leave both empty|أدخل الرقم وتاريخ الانتهاء معاً أو اتركهما فارغين
err.dupIqama|An employee with this residency number already exists|يوجد موظف بنفس رقم الإقامة
err.vehOrPlate|Choose a vehicle or type its plate number|اختر مركبة أو اكتب رقم لوحتها
svc.title|Services|الخدمات
svc.sub|Start any request in a couple of taps|ابدأ أي طلب بنقرتين
svc.leave|Request leave|طلب إجازة
svc.advance|Request an advance|طلب سلفة
svc.general|General request|طلب عام
svc.maint|Vehicle maintenance|صيانة مركبة
portal.maint|Request vehicle maintenance|طلب صيانة مركبة
portal.maintDesc|Your request goes straight to the Fleet Manager.|يصل طلبك مباشرة إلى مسؤول الأسطول.
portal.maintSend|Send to Fleet Manager|إرسال إلى مسؤول الأسطول
portal.maintSent|Sent to the Fleet Manager|تم الإرسال إلى مسؤول الأسطول
portal.maintMine|My maintenance requests|طلبات الصيانة الخاصة بي
portal.maintMineSub|Track each request from sent to closed|تابع كل طلب من الإرسال حتى الإغلاق
mnt.vehOther|Other / not in the list|أخرى / غير موجودة في القائمة
mnt.plateText|Plate number|رقم اللوحة
mnt.plateHint|Needed only if the vehicle is not in the list|مطلوب فقط إذا لم تكن المركبة في القائمة
mnt.issuePh|Describe the problem you noticed…|صف المشكلة التي لاحظتها…
mnt.fromEmployee|Employee request|طلب موظف
mnt.accept|Accept & open|قبول وفتح
mnt.decline|Decline|رفض الطلب
mnt.declineDesc|The employee will see your reason.|سيظهر السبب للموظف.
mnt.declineReason|Reason|السبب
mst.requested|Requested|مُرسل
mst.declined|Declined|مرفوض
toast.maintAccepted|Request accepted, maintenance opened|تم قبول الطلب وفتح الصيانة
toast.maintDeclined|Request declined|تم رفض الطلب
log.maintOpen|Maintenance opened: {i}|فُتحت الصيانة: {i}
note.maintReq|{n} maintenance request(s) from employees are waiting for you|{n} طلب(ات) صيانة من الموظفين بانتظارك
veh.secVehicle|Vehicle|المركبة
veh.secVehicleD|Brand and plate number|الماركة ورقم اللوحة
veh.secRegD|Registration number and expiry date. Both are required.|رقم الاستمارة وتاريخ انتهائها. كلاهما مطلوب.
veh.secInspD|Periodic inspection expiry date|تاريخ انتهاء الفحص الدوري
veh.secOpD|Optional. Enter the number and the expiry date together.|اختياري. أدخل الرقم وتاريخ الانتهاء معاً.
veh.secMaint|Maintenance|الصيانة
veh.secMaintD|When the vehicle was last serviced|تاريخ آخر صيانة للمركبة
veh.regNo|Registration number|رقم الاستمارة
veh.regExp|Registration expiry date|تاريخ انتهاء الاستمارة
veh.inspExp|Inspection expiry date|تاريخ انتهاء الفحص الدوري
veh.opNo|Operating card number|رقم كرت التشغيل
veh.opExp|Operating card expiry date|تاريخ انتهاء كرت التشغيل
veh.plateLetters|Letter|حرف
veh.plateDigits|Digit|رقم
veh.plateHint|Seven cells: 3 letters then 4 digits. You can also paste the full plate.|سبع خانات: 3 أحرف ثم 4 أرقام. يمكنك أيضاً لصق اللوحة كاملة.
err.dupPlate|A vehicle with this plate number already exists|توجد مركبة بنفس رقم اللوحة
auth.title|Sign in|تسجيل الدخول
auth.sub|Use your employee number and password.|استخدم رقمك الوظيفي وكلمة السر.
auth.user|Employee number|الرقم الوظيفي
auth.pass|Password|كلمة السر
auth.show|Show password|إظهار كلمة السر
auth.signin|Sign in|دخول
auth.bad|Wrong employee number or password|الرقم الوظيفي أو كلمة السر غير صحيحة
auth.expired|Your session ended. Please sign in again.|انتهت الجلسة، سجّل دخولك مرة أخرى.
auth.locked|Too many attempts. Try again in {s} minutes.|محاولات كثيرة. حاول بعد {s} دقيقة.
auth.offline|Cannot reach the server|تعذّر الوصول إلى الخادم
auth.logout|Sign out|تسجيل الخروج
auth.changePw|Change password|تغيير كلمة السر
auth.old|Current password|كلمة السر الحالية
auth.new|New password|كلمة السر الجديدة
auth.new2|Repeat new password|أعد كتابة كلمة السر الجديدة
auth.must|Choose your own password before continuing.|اختر كلمة سر خاصة بك قبل المتابعة.
auth.pwHint|At least 8 characters with letters and numbers.|8 أحرف على الأقل وتحتوي على أحرف وأرقام.
auth.wrongOld|Current password is incorrect|كلمة السر الحالية غير صحيحة
auth.leaked|This password appeared in known data leaks. Choose another one.|كلمة السر هذه ظهرت في تسريبات معروفة. اختر كلمة أخرى.
file.badName|File name is not allowed|اسم الملف غير مسموح
file.badType|This file type is not allowed|نوع الملف غير مسموح
file.badContent|The file content does not match its type|محتوى الملف لا يطابق نوعه
file.empty|The file is empty|الملف فارغ
file.tooBigX|Larger than {n} MB|أكبر من {n} ميجابايت
file.refused|Not uploaded: {f}|لم يتم رفع: {f}
auth.weak|Password must be 8+ characters with letters and numbers|يجب أن تكون 8 أحرف على الأقل مع أحرف وأرقام
auth.mismatch|The two passwords do not match|كلمتا السر غير متطابقتين
auth.same|New password must be different|يجب أن تختلف كلمة السر الجديدة
auth.pwDone|Password updated|تم تحديث كلمة السر
acct.created|Account created|تم إنشاء الحساب
acct.reset|Password reset|تمت إعادة تعيين كلمة السر
acct.createdD|Give these sign-in details to the employee. The password is shown only now.|سلّم بيانات الدخول هذه للموظف. تظهر كلمة السر الآن فقط.
acct.user|Username (employee number)|اسم المستخدم (الرقم الوظيفي)
acct.pass|Temporary password|كلمة السر المؤقتة
acct.once|The employee must set a new password at first sign-in. If this one is lost, use Reset password.|يجب على الموظف تعيين كلمة سر جديدة عند أول دخول. إذا فُقدت هذه، استخدم إعادة تعيين كلمة السر.
acct.copy|Copy|نسخ
acct.copied|Copied|تم النسخ
acct.copyBoth|Copy both|نسخ الاثنين
acct.print|Print|طباعة
acct.done|Done|تم
acct.resetBtn|Reset password|إعادة تعيين كلمة السر
acct.resetConfirm|A new temporary password will be generated and the user will be signed out.|سيتم توليد كلمة سر مؤقتة جديدة وسيتم تسجيل خروج المستخدم.
acct.clash|This username already belongs to another account|اسم المستخدم مستخدم لحساب آخر
acct.fail|Could not create the login. Use Reset password to try again.|تعذّر إنشاء الدخول. استخدم إعادة تعيين كلمة السر للمحاولة مجدداً.
usr.username|Username|اسم المستخدم
sync.conflict|Someone else changed the data. Your last change was not saved; the latest data is loaded.|قام شخص آخر بتغيير البيانات. لم يُحفظ تعديلك الأخير وتم تحميل أحدث البيانات.
sync.selfLock|You cannot make this change because it would lock you out.|لا يمكنك هذا التغيير لأنه سيقفل حسابك.
sync.fail|Could not save to the server|تعذّر الحفظ على الخادم
sync.denied|You do not have permission to make this change|ليست لديك صلاحية لإجراء هذا التغيير
acct.badUser|Username must be 2-40 letters, numbers, dot, dash or underscore|يجب أن يكون اسم المستخدم من 2 إلى 40 حرفاً أو رقماً أو نقطة أو شرطة
usr.usernameHint|Leave empty to use the linked employee number.|اتركه فارغاً لاستخدام الرقم الوظيفي للموظف المرتبط.
rtype.balance|Leave balance extension|تمديد رصيد الإجازة
rtype.custody|Employee custody|عهدة موظف
rtype.parts|Parts purchase|شراء قطع
rtype.custody_maint|Maintenance custody|عهدة صيانة
wf.ops|Operations manager|مدير العمليات
wf.fleet|Fleet manager|مسؤول الأسطول
req.days|Days|الأيام
req.items|Parts|القطع
req.vendor|Vendor|المورد
req.holder|Custody holder|المستلم للعهدة
req.maint|Maintenance order|أمر الصيانة
req.files|Attachments|المرفقات
req.assigned|Assigned to|المُسنَد إليه
req.assignLog|Assignment|الإسناد
bal.days|Days to add|عدد الأيام المطلوب إضافتها
bal.hint|Added to your annual balance once approved.|تُضاف إلى رصيدك السنوي بعد الاعتماد.
bal.adjust|Adjust leave balance|تعديل رصيد الإجازات
bal.adjDays|Days (use a minus to deduct)|الأيام (استخدم الناقص للخصم)
bal.adjHint|Example: 5 adds five days, -2 removes two.|مثال: 5 تضيف خمسة أيام و-2 تخصم يومين.
bal.reason|Reason|السبب
bal.log|Balance adjustments|تعديلات الرصيد
parts.items|Parts needed|القطع المطلوبة
parts.itemsPh|One per line, e.g. Brake pads x 2|قطعة في كل سطر، مثل: فحمات فرامل × 2
quote.label|Price quote|عرض السعر
quote.hint|Attach the vendor quotation (PDF or image). Required.|أرفق عرض سعر المورد (PDF أو صورة). إلزامي.
cust.other|Other (write it in the details)|آخر (اكتبه في التفاصيل)
file.title|Attachments|المرفقات
file.choose|Attach files|إرفاق ملفات
file.hint|PDF, images, Word or Excel. Up to {n} MB each.|PDF أو صور أو Word أو Excel. حتى {n} ميجابايت للملف.
file.tooBig|File is larger than {n} MB|حجم الملف أكبر من {n} ميجابايت
file.max|You can attach up to 6 files|يمكن إرفاق 6 ملفات كحد أقصى
file.uploading|Uploading files...|جارٍ رفع الملفات...
file.fail|Could not upload the files|تعذّر رفع الملفات
file.view|View|عرض
file.download|Download|تنزيل
fk.quote|Quote|عرض سعر
fk.invoice|Invoice|فاتورة
fk.receipt|Receipt|إيصال
fk.attach|Attachment|مرفق
mnt.title|Maintenance|الصيانة
mnt.photos|Photos or documents (optional)|صور أو مستندات (اختياري)
mnt.receipt|Purchase receipt (optional)|إيصال الشراء (اختياري)
mnt.invNo|Invoice number|رقم الفاتورة
mnt.invAmount|Invoice amount|مبلغ الفاتورة
mnt.invoice|Invoice|الفاتورة
mnt.invHint|Attach the final invoice so it can be reviewed later.|أرفق الفاتورة النهائية لتتم مراجعتها لاحقاً.
mnt.by|Reported by|المُبلِّغ
mnt.details|Maintenance order|أمر الصيانة
mnt.assigned|Assigned to|المُسنَد إليه
mnt.partsReq|Request parts|طلب شراء قطع
mnt.custodyReq|Request custody|طلب عهدة
mnt.linked|Parts and custody requests|طلبات القطع والعهدة
mnt.noLinked|No parts or custody requests yet|لا توجد طلبات قطع أو عهدة بعد
mnt.path|Maintenance path|مسار الصيانة
mnt.partsPending|The parts purchase request is not approved yet.|طلب شراء القطع لم يُعتمد بعد.
mnt.acceptedOn|Accepted on|تاريخ القبول
mnt.purchasedOn|Purchased on|تاريخ الشراء
mnt.closedOn|Closed on|تاريخ الإغلاق
assign.to|Assign to|إسناد إلى
assign.none|Unassigned|غير مُسنَد
assign.btn|Assign|إسناد
assign.hint|The assignee can approve or reject the current step.|يستطيع المُسنَد إليه اعتماد الخطوة الحالية أو رفضها.
assign.toMe|Assigned to you|مُسند إليك
assign.done|Assigned|تم الإسناد
assign.maintHint|Pick a team member or write a technician name.|اختر موظفاً أو اكتب اسم الفني.
assign.tech|Technician or workshop (optional)|الفني أو الورشة (اختياري)
al.faults|New fault reports|بلاغات أعطال جديدة
al.actions|Needs your action|بانتظار إجرائك
al.updates|Updates on your requests|مستجدات على طلباتك
af.mine|Needs my action|بانتظار إجرائي
kpi.maintOpen|Open maintenance|الصيانة المفتوحة
kpi.maintFoot|{n} new fault report(s)|{n} بلاغ عطل جديد
kpi.parts|Parts requests|طلبات القطع
kpi.partsFoot|Awaiting approval: {n}|بانتظار الاعتماد: {n}
kpi.custody|Custody requests|طلبات العهدة
kpi.custFoot|Approved custody: {n}|عهد معتمدة: {n}
kpi.mine|Awaiting you|بانتظارك
kpi.mineFoot|Requests you can act on|طلبات يمكنك البتّ فيها
pipe.title|Maintenance pipeline|مسار الصيانة
pipe.sub|Where every maintenance order stands|موقع كل أمر صيانة في المسار
svc.balance|Extend leave balance|تمديد رصيد الإجازة
svc.custody|Request custody|طلب عهدة
err.needMaint|Choose an open maintenance order first|اختر أمر صيانة مفتوحاً أولاً
err.needEmp|Your account is not linked to an employee record|حسابك غير مرتبط بسجل موظف
err.days|Enter a number of days|أدخل عدد الأيام
rep.pdf|PDF report|تقرير PDF
rep.maintenance|Maintenance orders|أوامر الصيانة
rep.custody|Custody, parts and advances|العهد والقطع والسلف
print.form|Print form|طباعة النموذج
print.by|Printed by {u} on {d}|طُبع بواسطة {u} في {d}
print.fail|Could not open the print dialog|تعذّر فتح نافذة الطباعة
print.reqForm|Request form|نموذج طلب
print.mntForm|Maintenance order form|نموذج أمر صيانة
print.reqInfo|Request information|بيانات الطلب
print.requester|Requester|مقدّم الطلب
print.reqDetails|Request particulars|تفاصيل الطلب
print.mntInfo|Order information|بيانات الأمر
print.empNo|Employee number|الرقم الوظيفي
print.step|Approval step|خطوة الاعتماد
print.approver|Approved by|المعتمِد
print.file|File|الملف
print.kind|Type|النوع
print.size|Size|الحجم
print.none|None|لا يوجد
print.nameSign|Name and signature|الاسم والتوقيع
print.dateLine|Date|التاريخ
print.requesterSign|Requester|مقدّم الطلب
print.reporter|Reported by|المُبلِّغ
print.custodyAck|Custody acknowledgement|إقرار استلام العهدة
print.custodyText|I confirm that I received the custody described in this form, that I will use it only for its stated purpose, and that I will settle it with the supporting invoices or return it when requested.|أقرّ بأنني استلمت العهدة الموضّحة في هذا النموذج، وأنني سأستخدمها في الغرض المحدد فقط، وسأقوم بتسويتها بالفواتير المؤيدة أو إعادتها عند الطلب.
print.receiver|Receiver|المستلم
print.issuer|Issued by|المُسلِّم
print.total|Total|الإجمالي
print.records|{n} record(s)|{n} سجل
print.summary|Operations summary report|تقرير ملخص العمليات
print.summarySub|Key figures, document health, requests and maintenance in one page|الأرقام الرئيسية وصحة الوثائق والطلبات والصيانة في صفحة واحدة
print.keyFigures|Key figures|الأرقام الرئيسية
print.compliance|Compliance|الالتزام
print.count|Count|العدد
print.subject|Subject|الجهة
cs.title|Remaining custody|العهدة المتبقية
cs.issued|Funds issued|المبلغ المصروف
cs.spent|Actual spend|المصروف الفعلي
cs.left|Remaining with employee|المتبقي على الموظف
cs.over|Paid by employee (owed to them)|زيادة دفعها الموظف (مستحقة له)
cs.holder|Held by|بعهدة
cs.st.due|To be settled|بانتظار التسوية
cs.st.settled|Settled|تمت التسوية
cs.settle|Settle remaining|تسوية المتبقي
cs.settleTitle|Settle remaining custody|تسوية العهدة المتبقية
cs.confirm|Confirm settlement|تأكيد التسوية
cs.method|Settlement method|طريقة التسوية
cs.m.cash|Returned in cash|أُعيد نقداً
cs.m.transfer|Bank transfer|تحويل بنكي
cs.m.salary|Deducted from salary|خصم من الراتب
cs.m.carry|Carried to another order|مرحّل لأمر آخر
cs.m.reimb|Reimbursed to employee|صُرف للموظف
cs.proof|Proof (receipt or transfer)|إثبات (إيصال أو حوالة)
cs.settled|Settlement recorded|تم تسجيل التسوية
cs.mine|Custody to settle|عهدة بحاجة لتسويتها
cs.mineSub|Unspent money from maintenance orders assigned to you|مبالغ متبقية من أوامر صيانة أُسندت إليك
cs.noHolder|the assigned employee|الموظف المسند له
cs.closeHint|Funds issued for this order: {a}. Anything left after the invoice will be recorded on {h}.|المبلغ المصروف لهذا الأمر: {a}. أي مبلغ يتبقى بعد الفاتورة يُسجَّل على {h}.
cs.toastLeft|Order closed. {n} remains with {h} to be settled|تم إغلاق الأمر. تبقّى {n} على {h} بانتظار التسوية
al.settle|Custody to settle|عهد بحاجة لتسوية
kpi.custLeft|{n} remaining with staff|{n} متبقي لدى الموظفين
print.preview|Print preview|معاينة الطباعة
print.printPdf|Print / Save as PDF|طباعة / حفظ PDF
print.newTab|Open in new tab|فتح في تبويب جديد
print.dlHtml|Download page|تنزيل الصفحة
print.hint|Press "Print / Save as PDF", then choose "Save as PDF" as the destination to get a PDF file.|اضغط «طباعة / حفظ PDF» ثم اختر «حفظ كـ PDF» كوجهة للحصول على ملف PDF.
print.useTab|Printing is blocked here. Use Ctrl+P in the new tab.|الطباعة محجوبة هنا، استخدم Ctrl+P في التبويب الجديد.
role.finance|Finance Officer|المسؤول المالي
page.finance|Finance|المالية
wf.fin|Finance|المالية
wf.claim|Receipt confirmation|تأكيد الاستلام
rep.payments|Payments register|سجل المدفوعات
rep.vouchers|Receipt vouchers|سندات القبض
rep.entitlement|HungerStation entitlement|مستحق هنقرستيشن
al.pay|Awaiting payment|بانتظار الصرف
al.ack|Confirm receipt|تأكيد الاستلام
ops.search|Search couriers…|ابحث عن مندوب…
ops.hsDetail|HungerStation performance|أداء هنقرستيشن
hs.brand|HungerStation|هنقرستيشن
hs.name|Courier|المندوب
hs.empNo|Employee no.|الرقم الوظيفي
hs.orders|Orders|الطلبات
hs.km|Distance (km)|المسافة (كم)
hs.shifts|Shifts|المناوبات
hs.hours|Hours|الساعات
hs.rating|Rating|التقييم
hs.notes|Notes|الملاحظات
hs.accept|Acceptance rate|نسبة القبول
hs.cancel|Cancelled|الملغاة
hs.late|Late|المتأخرة
hs.prod|Productivity|الإنتاجية
hs.productivity|Productivity|الإنتاجية
hs.perHour|orders per hour|طلب لكل ساعة
hs.perShift|orders per shift|طلب لكل مناوبة
hs.kmFoot|Total distance|إجمالي المسافة
hs.shiftsFoot|{n} orders per shift|{n} طلب لكل مناوبة
hs.avgRating|Average rating|متوسط التقييم
hs.ratedN|{n} rated couriers|{n} مندوب مُقيَّم
hs.detected|Columns detected|الأعمدة المكتشفة
hs.mine|My performance|أدائي
hs.mineSub|From the HungerStation report|من تقرير هنقرستيشن
hsr.desc|HungerStation daily reports, kept day by day. Each upload adds its days; totals add up over the chosen period.|تقارير هنقرستيشن اليومية محفوظة يوماً بيوم. كل رفع يضيف أيامه، والمجاميع تتراكم حسب الفترة المختارة.
hsr.upload|Upload daily reports|رفع تقارير اليوم
hsr.k.perf|Performance|الأداء
hsr.k.quality|Quality / segment|التقييم والفئة
hsr.k.wallet|Wallet|المحفظة
hsr.k.distance|Distance|المسافات
hsr.k.actions|Operational notes|الملاحظات التشغيلية
hsr.importT|Add HungerStation reports|إضافة تقارير هنقرستيشن
hsr.importD|These days are added to the record. A day uploaded again replaces only that day.|تُضاف هذه الأيام إلى السجل. اليوم الذي يُرفع مرة ثانية يُستبدل وحده فقط.
hsr.importGo|Add to record|إضافة للسجل
hsr.rowsN|{n} rows|{n} صف
hsr.skipped|Not a HungerStation report, skipped: {f}|ليست تقارير هنقرستيشن وتم تجاهلها: {f}
hsr.repDate|Report date (performance, quality, wallet)|تاريخ التقرير (الأداء، التقييم، المحفظة)
hsr.repDateOf|Report date:|تاريخ تقرير
hsr.fromName|Taken from the file name; change it if it is wrong.|مأخوذ من اسم الملف؛ عدّله إذا كان غير صحيح.
hsr.repDateHint|This file carries no date. Choose the day it covers; distance and notes files keep their own dates.|هذا الملف بلا تاريخ. اختر اليوم الذي يخصه؛ ملفات المسافات والملاحظات تحتفظ بتواريخها.
hsr.future|The report date cannot be in the future|لا يمكن أن يكون تاريخ التقرير في المستقبل
hsr.none|No HungerStation report was recognised in these files|لم يتم التعرف على تقارير هنقرستيشن في هذه الملفات
hsr.fail|Some reports could not be saved|تعذر حفظ بعض التقارير
hsr.done|{n} rows added to the record|تمت إضافة {n} صف إلى السجل
hsr.pYday|Yesterday|أمس
hsr.p7|Last 7 days|آخر 7 أيام
hsr.pMonth|This month|هذا الشهر
hsr.pPrev|Last month|الشهر الماضي
hsr.period|Period|الفترة
hsr.lastUp|Last update:|آخر تحديث:
hsr.emptyT|No reports in this period|لا توجد تقارير في هذه الفترة
hsr.emptyD|Choose another period or upload the day's reports.|اختر فترة أخرى أو ارفع تقارير اليوم.
hsr.loading|Loading the reports…|جارٍ تحميل التقارير…
hsr.active|Active couriers|المناديب النشطون
hsr.ofRiders|of {n} in the reports|من {n} في التقارير
hsr.completed|Completed orders|الطلبات المنفذة
hsr.notified|Assigned orders|الطلبات المسندة
hsr.accepted|Accepted|المقبولة
hsr.declined|Declined orders|الطلبات المرفوضة
hsr.cancelled|Cancelled|الملغاة
hsr.notAccepted|Not accepted|غير المقبولة
hsr.ofNotified|of {n} assigned|من {n} مسندة
hsr.acceptRate|Acceptance {n}%|نسبة القبول {n}%
hsr.workH|Working hours|ساعات العمل
hsr.plannedH|Planned hours|الساعات المخططة
hsr.ofPlanned|of {n} planned|من {n} مخططة
hsr.lostH|Lost hours|الساعات الضائعة
hsr.breakH|Break hours|ساعات البريك
hsr.breakFoot|Break {n} h|البريك {n} ساعة
hsr.kmPay|Payable km|الكيلومترات المدفوعة
hsr.kmTotal|Total km|إجمالي الكيلومترات
hsr.ofKm|of {n} km driven|من {n} كم مقطوعة
hsr.wallet|Wallet|المحفظة
hsr.walletFoot|Latest balance with HungerStation|آخر رصيد لدى هنقرستيشن
hsr.seg|Segment|الفئة
hsr.daily|Day by day|الإنجاز اليومي
hsr.dailySub|Totals for each reported day|مجاميع كل يوم مرفوع
hsr.rankSub|Totals for the chosen period · tap a courier for his days|مجاميع الفترة المختارة · اضغط على المندوب لعرض أيامه
hsr.unlinked|not linked to an employee|غير مربوط بموظف
hsr.riderNo|Rider ID|رقم المندوب
hsr.days|Working days|أيام العمل
hsr.noShows|No-shows|الغياب
hsr.qMonth|Month quality (completed / gross)|جودة الشهر (المنفذة / الإجمالية)
hsr.failed|failed|فاشلة
hsr.contract|Contract · vehicle · city|العقد · المركبة · المدينة
hsr.noDays|No days in this period|لا توجد أيام في هذه الفترة
hsr.actions|Operational notes|الملاحظات التشغيلية
hsr.link|Link to employee|ربط بموظف
hsr.noFree|Every employee file already has a rider ID|كل ملفات الموظفين لديها رقم مندوب
hsr.clearDay|Delete a day|حذف يوم
hsr.clearDayD|Removes every HungerStation report of that day so it can be uploaded again.|يحذف كل تقارير هنقرستيشن لذلك اليوم لإعادة رفعها.
hsr.dailyBtn|Day by day|التفاصيل اليومية
fin.desc|Pay approved requests, settle custody and maintenance balances, and issue electronic receipt vouchers.|اصرف الطلبات المعتمدة، وصفِّ العهد وأرصدة الصيانة، وأصدر سندات القبض الإلكترونية.
fin.rates|Entitlement rates|أسعار الاستحقاق
fin.ratesDesc|Amounts per order and per kilometre, excluding VAT.|المبالغ لكل طلب ولكل كيلومتر بدون الضريبة.
fin.rateOrder|Rate per order|سعر الطلب
fin.rateKm|Rate per km|سعر الكيلومتر
fin.vat|VAT|الضريبة
fin.entTitle|HungerStation entitlement|مستحق هنقرستيشن
fin.entOrders|Orders amount|مبلغ الطلبات
fin.entKm|Distance amount|مبلغ المسافة
fin.entBonus|Quality bonus|مكافأة التقييم
fin.bonusFoot|Per completed order by segment, for the company|لكل طلب منفذ حسب الفئة، للشركة
fin.segRates|Bonus per order (A–F)|المكافأة لكل طلب (A–F)
fin.segSec|Quality bonus by segment|مكافأة التقييم حسب الفئة
fin.segSecD|Added to the company's entitlement for every completed order, by the courier's HungerStation segment.|تُضاف لاستحقاق الشركة عن كل طلب منفذ حسب فئة المندوب في هنقرستيشن.
fin.rateSeg|Segment {s} per order|الفئة {s} لكل طلب
hsr.kmFoot|Distance driven in the period|المسافة المقطوعة في الفترة
fin.entSub|Total excl. VAT|الإجمالي بدون الضريبة
fin.entTotal|Total incl. VAT|الإجمالي مع الضريبة
fin.exclVat|Total excl. VAT|الإجمالي بدون الضريبة
fin.inclVat|Incl. VAT|مع الضريبة
fin.pay|Pay|صرف
fin.process|Process|معالجة
fin.confirmPay|Confirm payment|تأكيد الصرف
fin.payTitle|Pay request|صرف الطلب
fin.refNo|Reference no.|رقم المرجع
fin.docType|Documentation|التوثيق
fin.docProof|Attach transfer or payment proof|إرفاق إيصال التحويل أو الدفع
fin.docVoucher|Issue electronic receipt voucher|إصدار سند قبض إلكتروني
fin.docBoth|Both|الاثنان
fin.proof|Transfer or payment proof|إيصال التحويل أو الدفع
fin.proofHint|Required when you choose to attach proof.|مطلوب عند اختيار إرفاق الإيصال.
fin.proofRequired|Attach the transfer or payment proof, or choose the electronic voucher.|أرفق إيصال التحويل أو الدفع، أو اختر السند الإلكتروني.
fin.sentToClaimant|Sent to the claimant for confirmation|أُرسل لصاحب المطالبة للتأكيد
fin.ackTitle|Confirm receipt|تأكيد الاستلام
fin.ackDesc|I confirm the settlement of {a} ({m}). A receipt voucher will be issued.|أؤكد تسوية مبلغ {a} ({m}). سيتم إصدار سند قبض.
fin.ackConfirm|Confirm and issue voucher|اعتماد وإصدار السند
fin.voucherIssued|Receipt voucher {n} issued|تم إصدار سند القبض {n}
fin.confirmReceipt|Confirm receipt|تأكيد الاستلام
fin.printVoucher|Print voucher|طباعة السند
fin.payment|Payment|الصرف
fin.paidBy|Processed by|تمت المعالجة بواسطة
fin.ackBy|Confirmed by|أكّد الاستلام
fin.voucherNo|Voucher no.|رقم السند
fin.ps.due|Awaiting payment|بانتظار الصرف
fin.ps.sent|Awaiting confirmation|بانتظار تأكيد الاستلام
fin.ps.done|Paid and closed|تم الصرف وأُغلق
fin.vs.draft|Awaiting receiver|بانتظار المستلم
fin.vs.issued|Issued|صادر
fin.vt.pay|Receipt voucher - payment to employee|سند قبض - صرف للموظف
fin.vt.collect|Receipt voucher - returned custody|سند قبض - عهدة مُعادة
fin.voucher|Receipt voucher|سند قبض مالي
fin.voucherInfo|Voucher details|بيانات السند
fin.from|Paid by|من
fin.to|Received by|إلى
fin.purpose|Purpose|البيان
fin.refDoc|Reference|المرجع
fin.esign|Electronic signatures|التوقيعات الإلكترونية
fin.issuedBy|Issued by|أصدره
fin.receiver|Receiver|المستلم
fin.issuedAt|Issued on|تاريخ الإصدار
fin.ackAt|Confirmed on|تاريخ التأكيد
fin.awaitingAck|Awaiting the receiver's confirmation|بانتظار تأكيد المستلم
fin.esignNote|This voucher was issued and confirmed electronically in the oceanrise system and is valid without a handwritten signature.|صدر هذا السند وتم تأكيده إلكترونياً عبر نظام oceanrise، وهو معتمد دون توقيع يدوي.
fin.draftNote|Draft: the voucher becomes final once the receiver confirms.|مسودة: يصبح السند نهائياً بعد تأكيد المستلم.
fin.party|Parties|الأطراف
fin.balance|Balance|الرصيد
fin.noBalance|No balance|لا يوجد رصيد
fin.search|Search…|بحث…
fin.tab.payments|Payments|المدفوعات
fin.tab.settlements|Settlements|التسويات
fin.tab.vouchers|Receipt vouchers|سندات القبض
fin.tab.entitlement|HungerStation entitlement|مستحق هنقرستيشن
fin.emptyPayT|No approved requests yet|لا توجد طلبات معتمدة بعد
fin.emptyPayD|Approved custody, advance and parts requests will appear here for payment.|ستظهر هنا طلبات العهدة والسلف وقطع الغيار المعتمدة للصرف.
fin.emptySetT|No closed maintenance orders|لا توجد أوامر صيانة مغلقة
fin.emptySetD|Closed orders and their balances will appear here.|ستظهر هنا الأوامر المغلقة وأرصدتها.
fin.emptyVouT|No vouchers yet|لا توجد سندات بعد
fin.emptyVouD|Vouchers are issued when a payment is confirmed by the receiver.|تصدر السندات عندما يؤكد المستلم استلام المبلغ.
fin.emptyEntT|No HungerStation data|لا توجد بيانات هنقرستيشن
fin.emptyEntD|Upload the report from the Operations page.|ارفع التقرير من صفحة العمليات.
fin.k.due|To pay out|بانتظار الصرف
fin.k.dueFoot|{n} approved requests|{n} طلب معتمد
fin.k.ack|Awaiting confirmation|بانتظار التأكيد
fin.k.ackFoot|Sent to claimants|أُرسلت لأصحاب المطالبات
fin.k.paid|Paid|المصروف
fin.k.paidFoot|{n} closed requests|{n} طلب مغلق
fin.k.vouchers|Vouchers issued|السندات الصادرة
fin.k.vouchersFoot|Confirmed by receivers|مؤكدة من المستلمين
fin.k.return|To collect from staff|مستحق على الموظفين
fin.k.returnFoot|Unspent custody and parts funds|متبقي عهد وقطع غيار
fin.k.owed|Owed to staff|مستحق للموظفين
fin.k.owedFoot|Paid by staff beyond custody, not yet paid back|مبالغ دفعوها زيادة عن العهدة ولم تُصرف لهم بعد
fin.m.transfer|Bank transfer|تحويل بنكي
fin.m.cash|Cash|نقداً
fin.m.cheque|Cheque|شيك
cs.st.sent|Awaiting confirmation|بانتظار تأكيد المستلم
fin.method|Payment method|طريقة الدفع
fin.vtype|Voucher type|نوع السند
role.ceo|CEO|المدير التنفيذي
role.hr_manager|HR manager|مدير الموارد البشرية
role.hr_officer|Personnel officer|مسؤول شؤون الموظفين
role.gov_relations|Government relations officer|مسؤول العلاقات الحكومية
role.ops_manager|Operations manager|مدير العمليات
role.ops_supervisor|Operations supervisor|مشرف العمليات
role.fleet_manager|Fleet manager|مدير الأسطول
role.fleet_supervisor|Fleet supervisor|مشرف الأسطول
role.technician|Maintenance technician|فني صيانة
mk.breakdown|Breakdown on the road|تعطّل على الطريق
mk.mechanical|Mechanical fault|عطل ميكانيكي
mk.service|General maintenance|صيانة عامة
mk.accident|Accident|حادث
mstg.new|Waiting for the technician|بانتظار الفني
mstg.enroute|Technician on the way|الفني في الطريق
mstg.arrived|Technician on site|الفني في الموقع
mstg.tow|Needs towing|تحتاج إلى سحب
mstg.part|Waiting for a part|بانتظار قطعة غيار
mstg.work|In the workshop|في الورشة
mstg.done|Repaired|تم الإصلاح
mnt.kind|Kind|النوع
mnt.cat|Type|النوع الفرعي
mnt.stage|Technician step|مرحلة الفني
mnt.fault|Fault found|العطل
mnt.action|Action|الإجراء
mnt.part|Part needed|القطعة المطلوبة
mnt.techNotes|Technician notes|ملاحظات الفني
mnt.loc|Report location|موقع البلاغ
mnt.map|Open in maps|فتح في الخرائط
mnt.km|Odometer (km)|العداد (كم)
ma.fixed|Fixed on site|أُصلحت في الموقع
ma.tow|Needs towing|تحتاج إلى سحب
ma.part|Needs a spare part|تحتاج إلى قطعة غيار
mft.engine|Engine|المحرك
mft.battery|Battery|البطارية
mft.tire|Tyres|الإطارات
mft.electrical|Electrical|الكهرباء
mft.brakes|Brakes|المكابح
mft.cooling|Cooling|التبريد
mft.transmission|Gearbox|ناقل الحركة
mft.other|Other|غيره
mcat.no_start|Does not start|لا تعمل
mcat.battery|Battery|البطارية
mcat.tire|Tyre|الإطار
mcat.overheat|Overheating|ارتفاع الحرارة
mcat.fuel|Out of fuel|نفاد الوقود
mcat.engine|Engine|المحرك
mcat.brakes|Brakes|المكابح
mcat.ac|Air conditioning|التكييف
mcat.electrical|Electrical|الكهرباء
mcat.noise|Strange noise|صوت غير طبيعي
mcat.leak|Oil or water leak|تسريب زيت أو ماء
mcat.other|Other|أخرى
msv.oil|Oil change|تغيير زيت
msv.filter|Filter change|تغيير فلتر
msv.oil_filter|Oil and filter|زيت وفلتر
msv.tires|Tyres|إطارات
msv.light|Light fault|عطل خفيف
msv.medium|Medium fault|عطل متوسط
msv.other|Other|أخرى
acc.tab|Accidents|الحوادث
drv.tab|Drivers' papers|أوراق السائقين
drv.search|Search by name, number or plate…|ابحث بالاسم أو الرقم أو اللوحة…
drv.driver|Driver|السائق
drv.na|Not needed|غير مطلوب
drv.missing|Not recorded|غير مسجّل
drv.noVeh|No vehicle|بلا مركبة
drv.f.all|All|الكل
drv.f.expired|Expired|منتهية
drv.f.soon|Within 30 days|خلال 30 يومًا
drv.f.missing|Missing|ناقصة
drv.f.ok|Valid|سارية
drv.noMatch|No driver matches.|لا يوجد سائق مطابق.
drv.emptyT|No drivers yet|لا يوجد سائقون بعد
drv.emptyD|Couriers and anyone assigned to a vehicle show here with their papers.|يظهر هنا المناديب وكل من سُلّمت له مركبة مع أوراقهم.
acc.tabHr|Accident claims|مطالبات الحوادث
acc.tabFin|Accident compensation|تعويضات الحوادث
acc.one|Accident|الحادث
acc.loading|Loading the accidents…|جارٍ تحميل الحوادث…
acc.notReady|Accident reports are not switched on yet.|بلاغات الحوادث غير مفعّلة بعد.
acc.flow|The courier reports from the app, the technician reviews and refers it, then: fleet (papers and fault share) → HR (company papers and the claim) → finance (compensation). If the company's driver is 100% at fault, the file closes after the fleet step.|يبلّغ المندوب من التطبيق، ويراجع الفني الحادث ويحيله، ثم: الأسطول (الأوراق ونسبة الخطأ) ← الموارد البشرية (أوراق الشركة والمطالبة) ← المالية (التعويض). إذا كان الخطأ 100% على سائق الشركة يُغلق الملف بعد خطوة الأسطول.
acc.emptyT|No accidents|لا توجد حوادث
acc.emptyD|Accidents reported by couriers show here.|تظهر هنا الحوادث التي يبلّغ عنها المناديب.
acc.do.fleet|Complete the fleet papers|إكمال أوراق الأسطول
acc.do.hr|File the claim|رفع المطالبة
acc.do.finance|Record the compensation|تسجيل التعويض
acc.st.new|Waiting for the technician|بانتظار الفني
acc.st.enroute|Technician on the way|الفني في الطريق
acc.st.arrived|Technician on site|الفني في الموقع
acc.st.fleet|With the fleet|لدى الأسطول
acc.st.hr|With HR|لدى الموارد البشرية
acc.st.finance|With finance|لدى المالية
acc.st.closed|Closed|مُغلق
acc.injury|Injury|توجد إصابة
acc.sev|Damage|شدة الضرر
acc.sev.light|Light damage|ضرر خفيف
acc.sev.medium|Medium damage|ضرر متوسط
acc.sev.severe|Severe damage|ضرر شديد
acc.faultChip|Company driver at fault {n}%|خطأ سائق الشركة {n}%
acc.h.report|Courier's report|بلاغ المندوب
acc.h.tech|Technician's review|مراجعة الفني
acc.h.fleet|Fleet|الأسطول
acc.h.hr|Human resources|الموارد البشرية
acc.h.fin|Finance|المالية
acc.stage|Stage|المرحلة
acc.by|Reported by|المبلّغ
acc.date|Date|التاريخ
acc.yes|Yes|نعم
acc.no|No|لا
acc.zones|Damaged parts|أماكن الضرر
acc.z.front|Front|الأمام
acc.z.back|Back|الخلف
acc.z.right|Right|اليمين
acc.z.left|Left|اليسار
acc.z.roof|Roof and glass|السقف والزجاج
acc.drivable|Can be moved|صالحة للتحريك
acc.how|Kind of accident|نوع الحادث
acc.how.rear|Hit from behind|صدمته مركبة من الخلف
acc.how.front|Hit the vehicle in front|صدم المركبة التي أمامه
acc.how.side|Side impact|اصطدام جانبي
acc.how.junction|At a junction or signal|عند تقاطع أو إشارة
acc.how.object|Hit a fixed object|اصطدام بجسم ثابت
acc.how.reversing|While reversing|أثناء الرجوع للخلف
acc.how.parked|Vehicle was parked|كانت المركبة متوقفة
acc.how.other|Other|غير ذلك
acc.otherPlate|Other vehicle's plate|لوحة المركبة الأخرى
acc.desc|Courier's description|وصف المندوب
acc.photos|Photos|الصور
acc.tech|Technician|الفني
acc.corrected|Approved description|الوصف المعتمد
acc.tow|Needs towing|تحتاج إلى سحب
acc.techNotes|Technical notes|الملاحظات الفنية
acc.reportType|Accident report from|تقرير الحادث من
acc.rt.najm|Najm|نجم
acc.rt.traffic|Traffic police|المرور
acc.reportNo|Report number|رقم التقرير
acc.estimate|Repair estimate (SAR)|تقدير الإصلاح (ريال)
acc.fault|Company driver's fault share|نسبة خطأ سائق الشركة
acc.faultOpt|{n}%|{n}%
acc.faultH|100% closes the file with the fleet papers only; less goes to HR for the claim.|100% يُغلق الملف بأوراق الأسطول فقط؛ أقل من ذلك ينتقل إلى الموارد البشرية لرفع المطالبة.
acc.doneBy|Done by|بواسطة
acc.doc.registration|Vehicle registration (istimara)|الاستمارة
acc.doc.license|Driving licence|رخصة القيادة
acc.doc.report|Accident report (Najm or traffic)|تقرير الحادث (نجم أو المرور)
acc.doc.estimate|Vehicle damage estimate|تقدير المركبة
acc.doc.cr|Commercial registration|السجل التجاري
acc.doc.vat|VAT certificate|الشهادة الضريبية
acc.doc.iban|IBAN letter|خطاب الآيبان
acc.doc.address|National address|العنوان الوطني
acc.claimNo|Claim number|رقم المطالبة
acc.insurer|Insurance company|شركة التأمين
acc.comp|Compensation expected|يوجد تعويض
acc.compYes|Yes, send to finance|نعم، أحِلها إلى المالية
acc.compNo|No, close the file|لا، أغلق الملف
acc.amount|Compensation received|مبلغ التعويض المستلم
acc.recvDate|Date received|تاريخ الاستلام
acc.ref|Transfer or cheque number|رقم الحوالة أو الشيك
acc.receipt|Receipt|الإيصال
acc.out.company_fault|Closed: the company's driver was 100% at fault.|أُغلق: الخطأ 100% على سائق الشركة.
acc.out.no_compensation|Closed after the claim, without compensation.|أُغلق بعد رفع المطالبة دون تعويض.
acc.out.compensated|Closed: compensation received.|أُغلق: استُلم التعويض.
acc.fleetD|Attach the four papers and choose the company driver's fault share.|أرفق الأوراق الأربع واختر نسبة خطأ سائق الشركة.
acc.send.fleet|Save and send on|حفظ وإحالة
acc.hrD|Attach the company's papers and confirm the claim was filed.|أرفق أوراق الشركة وأكّد رفع المطالبة.
acc.send.hr|Confirm the claim|تأكيد رفع المطالبة
acc.savedNote|The company's papers from the last claim are kept. Attach a paper only to replace it.|أوراق الشركة من آخر مطالبة محفوظة. أرفق ورقة فقط إذا أردت استبدالها.
acc.savedHave|saved|محفوظة
acc.finD|Record the compensation to close the file.|سجّل مبلغ التعويض لإغلاق الملف.
acc.send.finance|Record and close|تسجيل وإغلاق الملف
acc.err.amount|Enter the amount received.|أدخل المبلغ المستلم.
acc.err.stale|This step was already done. The list was refreshed.|سبق تنفيذ هذه الخطوة. حُدّثت القائمة.
acc.err.save|Could not save. Try again.|تعذّر الحفظ. أعد المحاولة.
acc.saved|Saved.|تم الحفظ.
role.finance_manager|Finance manager|مدير المالية
role.accountant|Accountant|المحاسب
role.cashier|Cashier|أمين الصندوق
role.employee|Employee|الموظف
role.courier|Courier|المندوب
role.hr|HR manager|مدير الموارد البشرية
role.ops|Operations manager|مدير العمليات
role.fleet|Fleet manager|مدير الأسطول
role.finance|Finance manager|مدير المالية
lv.approve|Approve|اعتماد
lv.full|Full access|صلاحية كاملة
wf.hrm|HR manager|مدير الموارد البشرية
wf.hr|Human resources|الموارد البشرية
wf.fim|Finance manager|مدير المالية
wf.flm|Fleet manager|مدير الأسطول
wf.opm|Operations manager|مدير العمليات
rtype.iqama_renew|Iqama renewal|تجديد الإقامة
rtype.license_renew|License or registration renewal|تجديد رخصة أو استمارة
rtype.hire_courier|Courier hiring|طلب توظيف مندوب
rtype.expense|Operating expense|طلب مصروف تشغيلي
rtype.notice|Warning or deduction notice|إشعار إنذار أو خصم
req.subject|Employee|الموظف
req.renewRef|License or vehicle|الرخصة أو المركبة
ren.istimara|Registration|استمارة
notice.kind|Notice type|نوع الإشعار
notice.warning|Warning|إنذار
notice.deduction|Deduction|خصم
notice.deduct|Deduction amount|مبلغ الخصم
hire.count|Couriers needed|عدد المناديب المطلوب
hire.countN|{n} couriers|{n} مندوب
exp.dept|Requesting department|الإدارة الطالبة
del.reason|Reason for deleting|سبب الحذف
err.limit|This amount is above your approval limit ({n}). The CEO must approve it.|المبلغ أعلى من سقف اعتمادك ({n}). يجب أن يعتمده المدير التنفيذي.
lim.title|Approval limits|حدود الاعتماد المالي
lim.sub|The highest amount each manager may approve. Above it, the CEO approves.|أعلى مبلغ يعتمده كل مدير. ما فوقه يعتمده المدير التنفيذي.
lim.none|No limit set: cannot approve amounts|بدون سقف: لا يعتمد مبالغ
lim.ceo|No limit|بدون حد
grant.title|Temporary permissions|الصلاحيات المؤقتة
grant.sub|Give a user extra access for a set period. It ends by itself.|امنح مستخدماً صلاحية إضافية لفترة محددة، وتنتهي تلقائياً.
grant.add|Add temporary permission|إضافة صلاحية مؤقتة
grant.level|Level|المستوى
grant.period|Period|المدة
grant.from|Starts|تبدأ
grant.to|Ends|تنتهي
grant.reason|Reason|السبب
grant.active|Active|سارية
grant.expired|Ended|منتهية
grant.future|Upcoming|لم تبدأ
grant.remove|Remove permission|إلغاء الصلاحية
grant.removeConfirm|Remove this temporary permission now?|إلغاء هذه الصلاحية المؤقتة الآن؟
grant.emptyT|No temporary permissions|لا توجد صلاحيات مؤقتة
grant.emptyD|Add one when someone covers for a colleague.|أضف صلاحية عند تغطية موظف لزميله.
audit.title|Audit log|سجل التدقيق
audit.sub|Every addition, change, approval and deletion, with who did it.|كل إضافة وتعديل واعتماد وحذف، ومن قام به.
audit.open|Open log|عرض السجل
audit.server|The audit log is kept on the server.|سجل التدقيق محفوظ على الخادم.
audit.when|When|الوقت
audit.who|By|بواسطة
audit.what|Action|الإجراء
audit.record|Record|السجل
audit.fields|Changed fields|الحقول المعدلة
audit.emptyT|Nothing recorded yet|لا توجد عمليات مسجلة بعد
audit.insert|Added|إضافة
audit.update|Edited|تعديل
audit.delete|Deleted|حذف
audit.approved|Approved|اعتماد
audit.rejected|Rejected|رفض
audit.step|Approval step|خطوة اعتماد
audit.payment|Payment|صرف
audit.status|Status|حالة
ew.title|Employee work report|تقرير أعمال الموظف
ew.cardSub|Attendance and everything the employee did in the system, for the period you choose.|الحضور والانصراف وكل ما قام به الموظف في النظام، للفترة التي تختارها.
ew.open|Make the report|إعداد التقرير
ew.desc|Choose the employee and the period.|اختر الموظف والفترة.
ew.make|Make the report|إعداد التقرير
ew.who|Employee|الموظف
ew.from|From|من
ew.to|To|إلى
ew.fmt|Format|الصيغة
ew.badRange|The start date is after the end date.|تاريخ البداية بعد تاريخ النهاية.
ew.account|System account|حساب النظام
ew.noAccount|This employee has no system account, so there is no activity to show.|لا يوجد حساب في النظام لهذا الموظف، فلا توجد عمليات لعرضها.
ew.noEmp|This account is not linked to an employee record, so there is no attendance.|هذا الحساب غير مرتبط بسجل موظف، فلا يوجد حضور وانصراف.
ew.noAtt|No attendance recorded in this period.|لا يوجد حضور مسجّل في هذه الفترة.
ew.noActs|No actions in the system in this period.|لا توجد عمليات في النظام خلال هذه الفترة.
ew.noAttRight|You do not have the right to see attendance.|ليست لديك صلاحية عرض الحضور والانصراف.
ew.noAudRight|The system activity log is shown to the chief executive only.|سجل العمليات في النظام يظهر للمدير التنفيذي فقط.
ew.h.emp|Employee|بيانات الموظف
ew.h.att|Attendance|الحضور والانصراف
ew.h.acts|Work in the system|الأعمال في النظام
ew.section|Section|القسم
ew.bySection|By section|حسب القسم
ew.k.present|Days present|أيام الحضور
ew.k.absent|Days absent|أيام الغياب
ew.k.leave|Leave and excused|إجازات وأعذار
ew.k.late|Late arrivals|مرات التأخير
ew.k.early|Early leavings|مرات الانصراف المبكر
ew.k.worked|Hours worked|ساعات العمل
ew.k.expected|Hours due|الساعات المطلوبة
ew.k.ot|Overtime|العمل الإضافي
ew.k.auto|Auto check-outs|انصراف تلقائي
ew.k.missing|Missing check-outs|بلا انصراف
ew.k.acts|Actions|عدد العمليات
ew.k.activeDays|Days active|أيام النشاط
ew.tbl.requests|Requests|الطلبات
ew.tbl.maint|Maintenance|الصيانة
ew.tbl.accidents|Accidents|الحوادث
ew.tbl.employees|Employees|الموظفون
ew.tbl.vehicles|Vehicles|المركبات
ew.tbl.licenses|Licences|التراخيص
ew.tbl.settings|Settings|الإعدادات
ew.tbl.letters|Correspondence|المراسلات
ew.tbl.perm_grants|Permissions|الصلاحيات
ew.tbl.emp_mail|Employee mail|بريد الموظفين
act.close|Close|إغلاق
auth.preview|This is a preview and cannot connect. Download oceanrise.html and open it from your computer in Edge or Chrome.|هذه معاينة ولا يمكنها الاتصال بالخادم. نزّل ملف oceanrise.html وافتحه من جهازك في متصفح Edge أو Chrome.
`);
defineI18n(`
upd.dash|A new update of the dashboard is ready. Tap Update; you stay signed in.|يتوفر تحديث جديد للوحة التحكم. اضغط «تحديث» وتبقى مسجّل الدخول.
upd.saveFirst|Save or close the letter you are writing first, then update.|احفظ الخطاب المفتوح أو أغلقه أولاً، ثم حدّث.
upd.closeFirst|Finish or close the open window first, then update.|أكمل النافذة المفتوحة أو أغلقها أولاً، ثم حدّث.
upd.wait|Updating…|جارٍ التحديث…
`);
defineI18n(`
page.corr|Correspondence|المراسلات
co.desc|Outgoing letters and internal memos between departments, with numbering, approval and archive|الخطابات الصادرة والمذكرات الداخلية بين الإدارات، مع الترقيم والاعتماد والأرشيف
co.newOut|New outgoing letter|خطاب صادر جديد
co.newInt|New internal memo|مذكرة داخلية جديدة
co.tab.inbox|Inbox|الوارد
co.tab.mine|Department|مراسلات الإدارة
co.tab.all|Search & archive|البحث والأرشيف
co.tab.report|Monthly report|التقرير الشهري
co.tab.settings|Settings|الإعدادات
co.k.out|Outgoing|صادر
co.k.int|Internal|داخلي
co.k.circ|Circular|تعميم
co.s.draft|Draft|مسودة
co.s.pending|Awaiting approval|بانتظار الاعتماد
co.s.approved|Approved|معتمد
co.s.sent|Sent|مُرسل
co.s.archived|Archived|مؤرشف
co.p.normal|Normal|عادي
co.p.urgent|Urgent|عاجل
co.no|No.|الرقم
co.kind|Type|النوع
co.subject|Subject|الموضوع
co.fromTo|From → To|من ← إلى
co.date|Date|التاريخ
co.status|Status|الحالة
co.dept|Department|الإدارة
co.to|To|إلى
co.toExt|Recipient (outside body)|الجهة المرسل لها
co.toDepts|Departments|الإدارات المرسل لها
co.circular|Circular to all departments|تعميم لجميع الإدارات
co.allDepts|All departments|جميع الإدارات
co.priority|Priority|الأهمية
co.due|Reply by|مهلة الرد
co.dueNone|No deadline|بدون مهلة
co.replyTo|In reply to letter no.|ردّاً على خطاب رقم
co.replyToPh|e.g. ع/1448/0012|مثال: ع/1448/0012
co.replyToNone|Not found among the letters you can see|غير موجود ضمن الخطابات المتاحة لك
co.writer|Written by|المحرّر
co.approver|Approved by|اعتمده
co.version|Version {n}|النسخة {n}
co.older|Older version|نسخة أقدم
co.overdue|Overdue|متأخر
co.dueOn|Reply by {d}|الرد قبل {d}
co.replied|Replied|تم الرد
co.newIn|New|جديد
co.received|Received|تم الاستلام
co.draftNo|Given on approval|يُعطى عند الاعتماد
co.loading|Loading correspondence…|جارٍ تحميل المراسلات…
co.loadFail|The correspondence could not be loaded.|تعذّر تحميل المراسلات.
co.retry|Try again|إعادة المحاولة
co.none|Nothing here yet|لا توجد مراسلات هنا بعد
co.noneD|New letters and memos appear here.|ستظهر الخطابات والمذكرات هنا.
co.noMatch|No correspondence matches the filters|لا توجد مراسلات مطابقة
co.search|Search by number, subject, recipient or writer|ابحث بالرقم أو الموضوع أو الجهة أو المحرّر
co.fKind|All types|كل الأنواع
co.fDept|All departments|كل الإدارات
co.fStatus|All statuses|كل الحالات
co.fOverdue|Overdue only|المتأخرة فقط
co.from|From|من
co.until|To|إلى
co.refsT|Referred to you|محالة إليك
co.memosT|Memos to your department|مذكرات واردة لإدارتك
co.ins.info|For information|للاطلاع
co.ins.action|For action|لاتخاذ اللازم
co.ins.reply|To reply|للرد
co.refBy|Referred by {n}|أحالها {n}
co.refWait|Waiting for your answer|بانتظار ردك
co.refDone|Answered|تم الرد
co.dele|You act for {d} until {e} (delegation).|أنت مفوّض بمراسلات {d} حتى {e}.
co.overdueNote|{n} letters passed their reply deadline|{n} مراسلات تجاوزت مهلة الرد
co.showOverdue|Show|عرض
co.back|Back|رجوع
co.save|Save draft|حفظ المسودة
co.submit|Send for approval|رفع للاعتماد
co.approve|Approve|اعتماد
co.return|Return to draft|إعادة للمسودة
co.send|Send|إرسال
co.sendOut|Mark as sent|تم الإرسال للجهة
co.archive|Archive|أرشفة
co.newVersion|Edit as a new version|تعديل بنسخة جديدة
co.edit|Edit|تعديل
co.print|Print|طباعة
co.delete|Delete draft|حذف المسودة
co.receive|Confirm receipt|تم الاستلام
co.refer|Refer to an employee|إحالة لموظف
co.reply|Reply with a letter|الرد بخطاب
co.markReplied|Close follow-up|إغلاق المتابعة
co.respond|Your answer|ردك
co.respondSend|Send answer|إرسال الرد
co.attachments|Attachments|المرفقات
co.attach|Add attachment|إضافة مرفق
co.attachHint|PDF, pictures, Word or Excel, up to 10 MB each|PDF أو صور أو Word أو Excel، بحد أقصى 10 ميجا للملف
co.attachTooBig|The file is larger than 10 MB|الملف أكبر من 10 ميجا
co.attachType|This file type is not accepted|نوع الملف غير مقبول
co.attachFail|The file was not uploaded|لم يُرفع الملف
co.receipts|Receipt|الاستلام
co.waitingReceipt|Not received yet|لم تُستلم بعد
co.referrals|Referrals|الإحالات
co.chain|Correspondence chain|سلسلة المراسلة
co.inReplyTo|In reply to|ردّاً على
co.replies|Replies|الردود
co.versions|Versions|النسخ
co.log|Record|السجل
co.details|Details|التفاصيل
co.lang|Letter language|لغة الخطاب
co.saved|Saved|محفوظ
co.unsaved|Unsaved changes|تغييرات غير محفوظة
co.saving|Saving…|جارٍ الحفظ…
co.savedToast|Draft saved|تم حفظ المسودة
co.approvedToast|Approved: {n}|تم الاعتماد برقم {n}
co.sentToast|Sent|تم الإرسال
co.doneToast|Done|تم
co.leaveQ|Leave without saving?|الخروج دون حفظ؟
co.leaveD|Your latest changes have not been saved.|آخر التعديلات لم تُحفظ.
co.leave|Leave without saving|خروج دون حفظ
co.approveQ|Approve this letter?|اعتماد الخطاب؟
co.approveD|It gets its number and can no longer be changed (only by a new version).|سيأخذ رقمه ولن يمكن تعديله بعد ذلك إلا بنسخة جديدة.
co.sendQ|Send this letter?|إرسال الخطاب؟
co.sendIntD|The receiving departments will see it in their inbox.|ستراه الإدارات المرسل لها في الوارد.
co.sendOutD|Record that the letter was delivered to {to}.|تسجيل أن الخطاب سُلّم إلى {to}.
co.deleteQ|Delete this draft?|حذف المسودة؟
co.deleteD|The draft and its attachments are removed.|ستُحذف المسودة ومرفقاتها.
co.archiveQ|Archive this letter?|أرشفة الخطاب؟
co.versionQ|Make a new version?|إنشاء نسخة جديدة؟
co.versionD|The approved letter stays as it is; the new version keeps the same number once approved.|يبقى الخطاب المعتمد كما هو، والنسخة الجديدة تأخذ نفس الرقم عند اعتمادها.
co.repliedQ|Close the follow-up?|إغلاق المتابعة؟
co.repliedD|Use this when the answer came another way (for example by phone).|استخدمها إذا وصل الرد بطريقة أخرى مثل الهاتف.
co.returnNote|Reason (optional)|السبب (اختياري)
co.referT|Refer to an employee|إحالة لموظف
co.referTo|Employee|الموظف
co.referIns|Instruction|التوجيه
co.referNote|Note|ملاحظة
co.err.subject|Write the subject first|اكتب الموضوع أولاً
co.err.recipient|Choose who the letter is for|حدّد الجهة المرسل لها
co.err.tooLong|The letter is longer than allowed|الخطاب أطول من الحد المسموح
co.err.dates|Check the dates|تحقق من التواريخ
co.err.person|Choose a person|اختر شخصاً
co.err.openVersion|A newer version is already being edited|توجد نسخة أحدث قيد التحرير
co.err.reply_to|The letter you reply to was not found|الخطاب المردود عليه غير موجود
co.err.response|Write your answer|اكتب ردك
co.err.fail|It did not work. Check the connection and try again.|لم تتم العملية. تحقّق من الاتصال وحاول مرة أخرى.
co.set.depts|Department correspondence|مسؤولو مراسلات الإدارات
co.set.deptsD|One person per department writes, approves, sends and sees the department's correspondence.|شخص واحد لكل إدارة يكتب ويعتمد ويرسل ويطّلع على مراسلات إدارته.
co.set.person|Person|المسؤول
co.set.nobody|Nobody|لا أحد
co.set.saved|Saved|تم الحفظ
co.set.stamp|Company stamp|ختم الشركة
co.set.stampD|Kept with the CEO. Only the CEO puts it on a letter, letter by letter, from the letter itself.|محفوظ عند المدير التنفيذي، وهو وحده يضعه على الخطاب من داخل الخطاب نفسه.
co.set.sign|My signature|توقيعي
co.set.signD|A picture of your signature (PNG with a clear background is best). It appears on letters you approve.|صورة توقيعك (يُفضّل PNG بخلفية شفافة)، وتظهر على الخطابات التي تعتمدها.
co.set.upload|Upload picture|رفع صورة
co.set.remove|Remove|إزالة
co.set.none|None yet|لا يوجد بعد
co.set.dele|Delegation|التفويض
co.set.deleD|While you are away, someone else can act for your department for a set period.|أثناء غيابك يمكن لشخص آخر القيام بمراسلات إدارتك لفترة محددة.
co.set.deleTo|Delegate to|التفويض إلى
co.set.deleFrom|From|من
co.set.deleUntil|Until|إلى
co.set.deleAdd|Delegate|تفويض
co.set.deleEnd|End|إنهاء
co.set.deleNone|No active delegation|لا يوجد تفويض حالي
co.set.deleRow|{from} → {to} · {d} · {s} – {e}|{from} ← {to} · {d} · {s} – {e}
co.rep.month|Month|الشهر
co.rep.out|Outgoing sent|صادر مُرسل
co.rep.int|Memos sent|مذكرات مرسلة
co.rep.recv|Memos received|مذكرات مستلمة
co.rep.replies|Replies|ردود
co.rep.avg|Average reply time|متوسط وقت الرد
co.rep.owes|Late replies owed|ردود متأخرة عليها
co.rep.waiting|Waiting for a reply past the deadline|بانتظار رد تجاوز المهلة
co.rep.hours|{n} h|{n} ساعة
co.rep.days|{n} days|{n} يوم
co.rep.overdueT|Overdue now|المتأخرة حالياً
co.rep.print|Print report|طباعة التقرير
co.newInToast|New correspondence in your inbox|وصلتك مراسلة جديدة
co.lg.create|created|أنشأ
co.lg.edit|edited|عدّل
co.lg.submit|sent for approval|رفع للاعتماد
co.lg.return|returned to draft|أعاد للمسودة
co.lg.approve|approved|اعتمد
co.lg.send|sent|أرسل
co.lg.email|emailed to|أرسل بالإيميل إلى
ib.tab|Email inbox|البريد الوارد
rtype.doc_renew|Document renewal|تجديد وثيقة
nf.title.violation|Administrative violation notice|إشعار مخالفة إدارية
rtype.supplies|Supplies request|طلب مستلزمات
rtype.ops_request|Operational request|طلب تشغيلي وإداري
lk.marriage|Marriage|زواج
lk.newborn|New baby (father)|مولود
lk.bereavement|Death of spouse, parent or child|وفاة زوج أو أصل أو فرع
lk.bereavement_sibling|Death of a brother or sister|وفاة أخ أو أخت
lk.hajj|Hajj|حج
lk.maternity|Maternity|وضع (أمومة)
lk.exam|Exam|امتحان
lk.iddah|Iddah|عدة
lk.unpaid|Unpaid|بدون أجر
notice.violation|Administrative violation|مخالفة إدارية
rqg.emp|Employee services|خدمات الموظفين
rqg.emp.sub|Requests for yourself.|طلباتك الشخصية.
rqg.hr|Human resources|الموارد البشرية
rqg.hr.sub|Leave balance and renewal of every document.|رصيد الإجازات وتجديد جميع الوثائق.
rqg.disc|Penalties and warnings|العقوبات والإنذارات
rqg.disc.sub|Nothing is applied until it is approved.|لا يُنفّذ أي إجراء قبل اعتماده.
rqg.ops|Operations|العمليات
rqg.ops.sub|Operating expenses, hiring and operational requests.|المصروفات التشغيلية والتوظيف والطلبات التشغيلية.
rqg.fleet|Fleet and maintenance|الأسطول والصيانة
rqg.fleet.sub|Parts, supplies and equipment for the vehicles.|قطع الغيار والمستلزمات والمعدات للمركبات.
rqg.fin|Finance|المالية
rqg.fin.sub|Review, pay and settle. Your approval limit: {n}.|المراجعة والصرف والتسويات. حد اعتمادك: {n}.
rq.fin.review|Waiting for my review|بانتظار مراجعتي
rq.fin.pay|Waiting for payment|بانتظار الصرف
rq.fin.settle|Settlements|التسويات
rq.noLimit|no limit|بدون حد
rq.pickDesc|Choose the service. Each one has its own form and route.|اختر الخدمة. لكل خدمة نموذجها ومسار اعتمادها.
rq.noneT|No services for your role.|لا توجد خدمات متاحة لدورك.
rq.notAllowed|Your role cannot raise this request.|دورك لا يسمح برفع هذا الطلب.
rq.route|Approval route|مسار الاعتماد
rq.upTo|up to {n} days|حتى {n} أيام
rq.leaveDesc|Only annual leave uses your balance.|الإجازة السنوية فقط تُخصم من رصيدك.
rq.leaveNote|Note (optional)|ملاحظة (اختياري)
rq.leaveFiles|Supporting documents (medical report, certificate…)|المستندات المؤيدة (تقرير طبي، شهادة…)
rq.leaveMax|{k} leave is up to {n} days by law.|إجازة {k} حدها {n} أيام حسب النظام.
rq.reason|Reason|السبب
rq.custodyItem|Item|الصنف
rq.custodyValue|Value|القيمة
rq.subject|Subject|الموضوع
rq.generalDesc|For anything that has no service of its own.|لأي طلب ليس له خدمة مستقلة.
rq.employee|Employee|الموظف
rq.docDesc|HR renews every document. A cost goes to finance.|تجدد الموارد البشرية جميع الوثائق، وأي تكلفة تذهب للمالية.
rq.docRoute|HR → finance when there is a cost (above its limit: CEO), otherwise CEO|الموارد البشرية ← المالية عند وجود تكلفة (وفوق حدها: التنفيذي)، وبدون تكلفة: التنفيذي
rq.docName|Document name|اسم الوثيقة
rq.cost|Cost|التكلفة
rq.costHint|Leave empty when there is no cost.|اتركه فارغاً إذا لا توجد تكلفة.
rq.docFiles|The document and receipts|صورة الوثيقة والإيصالات
rq.needVeh|Choose the vehicle|اختر المركبة
rq.noticeDesc|Issued by you, reviewed by HR, approved by the CEO. Nothing is deducted before the final approval.|يصدره المسؤول، تراجعه الموارد البشرية، ويعتمده التنفيذي. لا يُخصم شيء قبل الاعتماد النهائي.
rq.violation|Violation|المخالفة
rq.noticeReason|Reason (Arabic)|السبب
rq.evidence|Evidence and documents|الأدلة والمستندات
rq.issuedBy|Issued by|أصدره
rq.expenseDesc|Raised by operations, reviewed by finance.|يرفعه مدير العمليات وتراجعه المالية.
rq.moneyRoute|{a} (above the approver's limit: CEO)|{a} (وفوق حد المعتمد: التنفيذي)
rq.beneficiary|Beneficiary department|القسم المستفيد
rq.expenseReason|Reason for the expense|سبب المصروف
rq.invoices|Invoices and attachments|الفواتير والمرفقات
rq.hireNote|Requirements|المتطلبات
rq.opsDesc|Operational and administrative needs.|الاحتياجات التشغيلية والإدارية.
rq.partsDesc|The fleet manager reviews it and sets the cost, then finance.|يراجعه مدير الأسطول ويحدد التكلفة، ثم المالية.
rq.vehicleAsset|Vehicle or asset|المركبة أو الأصل
rq.maintOpt|Maintenance ticket (optional)|تذكرة الصيانة (اختياري)
rq.partName|Part|القطعة
rq.qty|Quantity|الكمية
rq.partDesc|Part description|وصف القطعة
rq.need|Why it is needed|سبب الاحتياج
rq.estCost|Estimated cost|التكلفة التقديرية
rq.estHint|Optional. The fleet manager can set it.|اختياري، ويحدده مدير الأسطول.
rq.photos|Photos and attachments|الصور والمرفقات
rq.needQty|Enter the quantity|أدخل الكمية
rq.item|Item|الصنف
rq.vehicleOpt|Vehicle (optional)|المركبة (اختياري)
rq.doc|Document|الوثيقة
rq.docFor|For|لـ
rq.setCost|Cost|التكلفة
rq.setCostHint|The fleet manager sets or corrects the cost before finance.|يحدد مدير الأسطول التكلفة أو يصححها قبل المالية.
rq.toCeo|Above your limit ({n}): sent to the CEO.|المبلغ فوق حدك ({n})، وأُحيل للمدير التنفيذي.
rqsvc.doc.iqama|Renew residency (iqama)|تجديد الإقامة
rqsvc.doc.ajeer|Renew work permit (Ajeer)|تجديد رخصة العمل (أجير)
rqsvc.doc.driver|Renew driver card|تجديد بطاقة السائق
rqsvc.doc.istimara|Renew vehicle registration|تجديد استمارة مركبة
rqsvc.doc.insurance|Renew vehicle insurance|تجديد تأمين مركبة
rqsvc.doc.inspection|Renew periodic inspection|تجديد الفحص الدوري
rqsvc.doc.opcard|Renew operating card|تجديد كرت التشغيل
rqsvc.doc.license|Renew a company licence|تجديد ترخيص للشركة
rqsvc.doc.other|Renew another document|تجديد وثيقة أخرى
rqsvc.notice.warning|Warning|إنذار موظف
rqsvc.notice.deduction|Salary deduction|خصم مالي
rqsvc.notice.violation|Administrative violation|مخالفة إدارية
rqsvc.expense|Operating expense|طلب مصروف تشغيلي
rqsvc.hire|Hire couriers|طلب توظيف مندوب
rqsvc.ops|Operational or administrative request|طلب تشغيلي أو إداري
rqsvc.parts|Buy a spare part|طلب شراء قطعة غيار
rqsvc.sup.supplies|Maintenance supplies|طلب مستلزمات صيانة
rqsvc.sup.equipment|Parts and equipment for vehicles|طلب قطع ومعدات للمركبات
rqsvc.sup.tech_need|Technician needs|احتياجات الفنيين
rqsvc.custodyMaint|Maintenance custody|عهدة صيانة
dp.title|Device notifications|إشعارات الجهاز
dp.off|Turn them on to get notices addressed to you on this device, such as when the system checks you out automatically, even with the dashboard closed.|فعّلها ليوصلك على هذا الجهاز ما يخصك من إشعارات، مثل تسجيل انصرافك التلقائي، حتى لو كانت لوحة التحكم مقفلة.
dp.on|On for this device. Notices addressed to you reach it even with the dashboard closed.|مفعّلة على هذا الجهاز، ويوصلك ما يخصك حتى لو كانت لوحة التحكم مقفلة.
dp.denied|Blocked in this browser's settings. Allow notifications for this site from the browser settings, then come back.|محظورة من إعدادات المتصفح. اسمح بالإشعارات لهذا الموقع من إعدادات المتصفح ثم ارجع هنا.
dp.unsupported|This browser cannot receive notifications. On iPhone, add the dashboard to the Home Screen first.|هذا المتصفح لا يستقبل الإشعارات. في الآيفون أضف لوحة التحكم إلى الشاشة الرئيسية أولاً.
dp.turnOn|Turn on|تفعيل
dp.turnOff|Turn off|إيقاف
dp.offD|Notices will no longer reach this device. You can still see them in the dashboard.|ما راح توصل الإشعارات لهذا الجهاز بعد الآن، وتقدر تشوف حضورك في لوحة التحكم.
dp.done|Device notifications are on|تم تفعيل إشعارات الجهاز
dp.offDone|Device notifications are off on this device|تم إيقاف إشعارات الجهاز
dp.fail|Could not change device notifications. Try again.|تعذّر تغيير إشعارات الجهاز، حاول مرة ثانية.
ib.tab.gen|General mail|البريد العام
ib.tab.dept|Department mail|بريد الإدارة
ib.gen.title|General mail|البريد العام
ib.gen.desc|Mail to the company's general address, pulled every 5 minutes. The Executive office routes each one to the department that should handle it.|الإيميلات اللي توصل لإيميل الشركة العام، تنسحب كل 5 دقائق. الإدارة التنفيذية تحوّل كل إيميل للإدارة المختصة.
ib.dept.title|Department mail|بريد الإدارة
ib.dept.desc|Mail that reaches your department's mailbox, or that was routed to your department from the general mail.|الإيميلات اللي توصل لإيميل إدارتك، أو اللي حُوّلت لإدارتك من البريد العام.
ib.new|New email has arrived|وصل بريد جديد
ib.newGen|New email in the general mail (info@)|وصل بريد جديد في البريد العام (info@)
ib.newDept|New email in your department's mail|وصل بريد جديد في بريد الإدارة
ib.newT|Ocean Rise · New email|أوشن رايز · بريد جديد
ib.title|Incoming email|البريد الوارد
ib.desc|Mail that reaches the department mailboxes, pulled every 5 minutes. Mail to info@ waits for the Executive office to route it.|الإيميلات اللي توصل لإيميلات الإدارات، تنسحب كل 5 دقائق. بريد info@ ينتظر الإدارة التنفيذية تحوّله للإدارة المختصة.
ib.f.todo|To handle|بانتظار المعالجة
ib.f.route|To route|بانتظار التحويل
ib.f.done|Handled|تمت معالجتها
ib.f.all|All|الكل
ib.from|From|من
ib.subject|Subject|الموضوع
ib.to|Mailbox|الإيميل
ib.toBox|Received at|وصل إلى
ib.dept|Department|الإدارة
ib.date|Received|وصل
ib.cc|CC|نسخة إلى
ib.body|Email text|نص الإيميل
ib.v.light|Light|نسخة بيضاء
ib.v.dark|Dark|نسخة سوداء
ib.general|General · waiting to be routed|عام · بانتظار التحويل
ib.st.new|New|جديد
ib.st.route|To route|بانتظار التحويل
ib.st.done|Handled|تمت المعالجة
ib.empty|Nothing here.|لا يوجد شيء هنا.
ib.noSubject|(no subject)|(بدون موضوع)
ib.tooBig|too large, kept in Zoho|كبير، موجود في Zoho فقط
ib.routeTo|Route to|تحويل إلى
ib.reroute|Move to|نقل إلى
ib.route|Route|تحويل
ib.routedToast|Routed to {d}|تم التحويل إلى {d}
ib.routedBy|Routed by|حوّلها
ib.doneBy|Handled by|عالجها
ib.markDone|Mark as handled|تمت المعالجة
ib.doneNote|Note (optional)|ملاحظة (اختياري)
ib.reply|Reply with a letter|رد بخطاب
ml.boxes|Department mailboxes|إيميلات الإدارات
ml.boxesD|Outgoing letters are emailed from their department's own mailbox (Zoho Mail).|الخطابات الصادرة تُرسل بالإيميل من إيميل الإدارة نفسها (Zoho Mail).
ml.general|General mailbox|البريد العام
ml.linked|Linked|مربوط
ml.unlinked|Not linked|غير مربوط
ml.linkedBy|by {n} · {d}|بواسطة {n} · {d}
ml.link|Link|ربط
ml.relink|Link again|إعادة الربط
ml.howLink|"Link" opens Zoho: sign in with the department's email itself and approve. Done once per mailbox.|زر "ربط" يفتح Zoho: سجّل الدخول بإيميل الإدارة نفسه ووافق. يتم مرة وحدة لكل إيميل.
ml.linkOpened|Zoho opened in a new tab: sign in with {e}|انفتح Zoho في صفحة جديدة: سجّل الدخول بـ {e}
ml.linkErr|Could not open the link page. Try again.|تعذّر فتح صفحة الربط. حاول مرة ثانية.
ml.preT|Link {d}|ربط {d}
ml.pre1|Zoho opens in a new tab. Sign in there with this email only:|يفتح Zoho في صفحة جديدة. سجّل الدخول فيه بهذا الإيميل فقط:
ml.pre2|If Zoho opens already signed in with another email (for example info@), sign out of Zoho first, or open the link in a private window.|إذا فتح Zoho وأنت داخل بإيميل ثاني (مثل info@)، اطلع منه أولاً، أو افتح الرابط في نافذة خاصة.
ml.pre3|Approve the access Zoho asks for.|وافق على الصلاحية اللي يطلبها Zoho.
ml.pre4|You come back to the dashboard with the result.|ترجع للداش بورد وتشوف النتيجة.
ml.preGo|Continue to Zoho|متابعة إلى Zoho
ml.r.linked|Email linked|تم ربط الإيميل
ml.r.linkedD|{e} is now linked to {d}. Letters and notices of this department are sent from it.|صار {e} مربوطاً بـ {d}. الخطابات والإشعارات الخاصة بالإدارة تُرسل منه.
ml.r.mismatch|Wrong email|الإيميل غير مطابق
ml.r.mismatchD|You signed in to Zoho with {g}, but {d} needs {e}. Sign out of Zoho (or use a private window), sign in with {e}, then press "Link" again.|سجّلت الدخول في Zoho بـ {g}، والمطلوب لـ {d} هو {e}. اطلع من Zoho (أو استخدم نافذة خاصة)، وسجّل الدخول بـ {e}، ثم اضغط "ربط" مرة ثانية.
ml.r.expired|Link expired|انتهت صلاحية الرابط
ml.r.expiredD|The link page is valid for 20 minutes. Press "Link" again.|صفحة الربط صالحة 20 دقيقة. اضغط "ربط" مرة ثانية.
ml.r.cancelled|Not linked|لم يتم الربط
ml.r.cancelledD|The approval was cancelled in Zoho. You can try again.|تم إلغاء الموافقة في Zoho. تقدر تحاول مرة ثانية.
ml.r.token|Not linked|لم يتم الربط
ml.r.tokenD|Zoho did not give access ({x}). Try again.|Zoho ما أعطى صلاحية الدخول ({x}). حاول مرة ثانية.
ml.r.unknown|Not linked|لم يتم الربط
ml.r.unknownD|Unknown department.|الإدارة غير معروفة.
ml.send|Send by email|إرسال بالإيميل
ml.sendBtn|Send|إرسال
ml.from|From {e}|من {e}
ml.to|To|إلى
ml.toHint|One or more emails, separated by commas|إيميل واحد أو أكثر، تفصل بينها فاصلة
ml.cc|CC|نسخة إلى
ml.subject|Subject|الموضوع
ml.message|Message|نص الرسالة
ml.attachNote|The letter goes as a PDF file, with its {n} attachment(s).|الخطاب يُرفق ملف PDF، ومعه مرفقاته ({n}).
ml.preparing|Preparing the letter PDF…|جاري تجهيز ملف الخطاب PDF…
ml.sending|Sending…|جاري الإرسال…
ml.sentToast|Sent to {to}|تم الإرسال إلى {to}
ml.noPdfQ|PDF not available on this device|تعذّر تجهيز PDF على هذا الجهاز
ml.noPdfD|This browser could not turn the letter into a PDF. Send the letter inside the email body instead? (Or send from a computer to attach a PDF.)|هذا المتصفح ما قدر يحوّل الخطاب إلى PDF. ترسل الخطاب داخل نص الإيميل بدلاً منه؟ (أو أرسله من الكمبيوتر عشان ينرفق PDF.)
ml.sendAnyway|Send in the email body|إرسال داخل نص الإيميل
ml.history|Sent by email|أُرسل بالإيميل
ml.sentTo|to {to}|إلى {to}
ml.asPdf|PDF attached|PDF مرفق
ml.asHtml|in the email body|داخل نص الإيميل
ml.files|{n} attachment(s)|{n} مرفقات
ml.err.to|Enter at least one email|اكتب إيميل واحد على الأقل
ml.err.email|One of the emails is not valid|أحد الإيميلات غير صحيح
ml.err.many|At most 15 emails|الحد 15 إيميل
ml.err.unlinked|The department mailbox {e} is not linked yet. Link it from Correspondence > Settings.|إيميل الإدارة {e} غير مربوط بعد. اربطه من المراسلات ← الإعدادات.
ml.err.status|Only approved or sent letters can be emailed|يُرسل بالإيميل الخطاب المعتمد أو المرسل فقط
ml.err.kind|Only outgoing letters are emailed|يُرسل بالإيميل الخطاب الصادر فقط
ml.err.nobox|This department has no email|هذه الإدارة ليس لها إيميل
ml.err.denied|Not allowed|غير مسموح
ml.err.send|Sending failed. Nothing was sent; try again.|تعذّر الإرسال. ما انرسل شي، حاول مرة ثانية.
co.lg.archive|archived|أرشف
co.lg.new_version|made a new version|أنشأ نسخة جديدة
co.lg.superseded|replaced by a newer version|استُبدل بنسخة أحدث
co.lg.attach|attached|أرفق
co.lg.detach|removed an attachment|حذف مرفقاً
co.lg.receive|confirmed receipt|أكّد الاستلام
co.lg.refer|referred|أحال
co.lg.respond|answered the referral|ردّ على الإحالة
co.lg.replied|closed the follow-up|أُغلقت المتابعة
co.lg.view|opened|فتح
ltr.t.bold|Bold|عريض
ltr.t.italic|Italic|مائل
ltr.t.underline|Underline|تسطير
ltr.t.right|Align right|محاذاة لليمين
ltr.t.center|Center|توسيط
ltr.t.left|Align left|محاذاة لليسار
ltr.t.justify|Justify|ضبط النص
ltr.t.ul|Bulleted list|قائمة نقطية
ltr.t.ol|Numbered list|قائمة مرقّمة
ltr.t.size|Text size|حجم الخط
ltr.t.s2|Small|صغير
ltr.t.s3|Normal|عادي
ltr.t.s4|Large|كبير
ltr.t.s5|Larger|أكبر
ltr.t.table|Insert table|إدراج جدول
ltr.t.rowAdd|Add row below|إضافة صف أسفل
ltr.t.rowDel|Delete row|حذف الصف
ltr.t.clear|Clear formatting|إزالة التنسيق
ltr.t.undo|Undo|تراجع
ltr.t.redo|Redo|إعادة
ltr.tbRows|Rows|عدد الصفوف
ltr.tbCols|Columns|عدد الأعمدة
ltr.tbInsert|Insert|إدراج
`);
defineI18n(`
co.stamp|Stamp the letter|ختم الخطاب
co.unstamp|Remove the stamp|إزالة الختم
co.stampQ|Stamp this letter with the company stamp?|ختم الخطاب بختم الشركة؟
co.stampD|The stamp shows on the letter and on the printout, with your signature, and is written in the letter's record. Once the letter is sent the stamp cannot be removed.|يظهر الختم مع توقيعك على الخطاب وفي الطباعة، ويُسجَّل في سجل الخطاب. بعد الإرسال لا يمكن إزالته.
co.unstampQ|Remove the stamp from this letter?|إزالة الختم من هذا الخطاب؟
co.unstampD|The letter has not been sent yet, so the stamp can still be removed.|الخطاب لم يُرسل بعد، لذلك يمكن إزالة الختم.
co.stampedToast|Letter stamped|تم ختم الخطاب
co.unstampedToast|Stamp removed|تمت إزالة الختم
co.stamped|Stamped|مختوم
co.stampCol|Stamp|الختم
co.stampedBy|{n} · {d}|{n} · {d}
co.err.noStamp|Upload the stamp picture in Correspondence settings first|ارفع صورة الختم من إعدادات المراسلات أولاً
co.err.notApproved|Only an approved letter can be stamped|لا يُختم إلا خطاب معتمد
co.err.alreadySent|The letter was sent; the stamp cannot be removed|أُرسل الخطاب، ولا يمكن إزالة الختم
co.lg.stamp|stamped the letter|ختم الخطاب
co.lg.unstamp|removed the stamp|أزال الختم
co.set.ceoSign|CEO signature|توقيع المدير التنفيذي
co.set.ceoSignD|A picture of your signature (PNG with a clear background is best). It appears with the company stamp on the letters you stamp.|صورة توقيعك (يُفضّل PNG بخلفية شفافة)، وتظهر مع ختم الشركة على الخطابات التي تختمها.
`);
defineI18n(`
page.attendance|Attendance|الحضور والانصراف
at.desc|Check-in and check-out of office staff, schedules, holidays and corrections|حضور وانصراف موظفي الإدارة، الجداول، الإجازات الرسمية والتصحيحات
at.tab.me|My attendance|حضوري
at.tab.today|Daily board|لوحة اليوم
at.tab.records|Records|السجلات
at.tab.sched|Schedules|الجداول
at.tab.setup|Calendar & settings|التقويم والإعدادات
at.loading|Loading…|جارٍ التحميل…
at.loadFail|Could not load the data.|تعذّر تحميل البيانات.
at.retry|Try again|إعادة المحاولة
at.refresh|Refresh|تحديث
at.serverTime|Time is taken from the server, Riyadh time|الوقت يؤخذ من الخادم بتوقيت الرياض
at.in|Check in|تسجيل الحضور
at.out|Check out|تسجيل الانصراف
at.wait|Recording…|جارٍ التسجيل…
at.inDone|Check-in recorded at {t}|تم تسجيل حضورك الساعة {t}
at.outDone|Check-out recorded at {t}|تم تسجيل انصرافك الساعة {t}
at.outQ|Record your check-out now?|تسجيل الانصراف الآن؟
at.outQD|The server time will be recorded. If you check out by mistake, ask HR to correct it.|سيُسجَّل وقت الخادم. إذا سجّلت بالخطأ اطلب من الموارد البشرية التصحيح.
at.todaySched|Today's schedule|دوام اليوم
at.noSched|No schedule assigned yet. Ask HR to assign one.|لم يُحدَّد لك جدول دوام بعد. اطلب من الموارد البشرية تحديده.
at.restDay|Day off|يوم راحة
at.firstIn|In|الحضور
at.lastOut|Out|الانصراف
at.worked|Worked|ساعات العمل
at.expected|Expected|المطلوب
at.late|Late|التأخير
at.early|Left early|الانصراف المبكر
at.ot|Overtime (calculated)|الإضافي (محسوب)
at.otShort|Overtime|إضافي
at.openNow|Checked in since {t}|داخل الدوام منذ {t}
at.myMonth|My month|شهري
at.date|Date|التاريخ
at.day|Day|اليوم
at.status|Status|الحالة
at.sched|Schedule|الجدول
at.notes|Notes|ملاحظات
at.emp|Employee|الموظف
at.noDays|No days to show.|لا توجد أيام لعرضها.
at.locAsk|Your location is requested with each check-in and check-out. If you refuse, the record is still saved and marked "location not available".|يُطلب موقعك عند كل تسجيل. إذا رفضت يُحفظ التسجيل مع ملاحظة «الموقع غير متاح».
at.notLinked|Your account is not linked to an employee record yet. HR links it from the users page.|حسابك غير مربوط بسجل موظف بعد. تربطه الموارد البشرية من صفحة المستخدمين.
at.s.pending|Not yet|لم يسجّل بعد
at.s.present|Present|حاضر
at.s.absent|Absent|غائب
at.s.leave|On leave|إجازة
at.s.holiday|Holiday|عطلة رسمية
at.s.rest|Day off|راحة
at.s.unscheduled|No schedule|بلا جدول
at.s.excused|Excused|غياب بعذر
at.s.mission|Work mission|مهمة عمل
at.f.late|Late {m}|تأخير {m}
at.f.early|Early {m}|انصراف مبكر {m}
at.f.missing|No check-out|بلا انصراف
at.f.open|Inside|داخل الدوام
at.f.auto|Auto check-out|انصراف تلقائي
at.autoNote|Your check-out was recorded automatically at {t} (end of shift). Still working? Record your real check-out.|سُجّل انصرافك تلقائياً الساعة {t} (نهاية الدوام). إذا كنت لسا في الدوام، سجّل انصرافك الفعلي.
at.outReal|Record my real check-out|تسجيل انصرافي الفعلي
at.f.ot|Overtime {m}|إضافي {m}
at.f.adjusted|Corrected|معدّل
at.k.present|Present|حاضرون
at.k.late|Late|متأخرون
at.k.absent|Absent|غائبون
at.k.off|Leave / holiday|إجازة / عطلة
at.k.pending|Not checked in yet|لم يسجّلوا بعد
at.k.of|of {n}|من {n}
at.boardEmpty|No employees in the attendance system yet. Office accounts appear here once each is linked to an employee record.|لا يوجد موظفون في نظام الحضور بعد. يظهر هنا كل حساب إداري بعد ربطه بسجل موظف.
at.pickEmp|Choose an employee|اختر موظفاً
at.sum.days|Working days|أيام العمل
at.sum.present|Present|حضور
at.sum.absent|Absences|غياب
at.sum.late|Total late|مجموع التأخير
at.sum.worked|Total worked|مجموع العمل
at.sum.ot|Overtime (calculated)|الإضافي (محسوب)
at.dayT|{n} — {d}|{n} — {d}
at.punches|Records from the device|التسجيلات الأصلية
at.noPunches|No check-in or check-out on this day.|لا يوجد تسجيل حضور أو انصراف في هذا اليوم.
at.pk.in|In|حضور
at.pk.out|Out|انصراف
at.ip|Network address|عنوان الشبكة
at.device|Device|الجهاز
at.loc|Location|الموقع
at.loc.off|Not requested|غير مطلوب
at.loc.ok|Recorded (±{m} m)|مسجّل (±{m} م)
at.loc.denied|Refused by the employee|رفض الموظف
at.loc.unavailable|Not available|غير متاح
at.loc.timeout|Not available (timed out)|غير متاح (انتهت المهلة)
at.loc.unsupported|Not supported by the device|غير مدعوم في الجهاز
at.skew|The device clock differed by {m}|ساعة الجهاز مختلفة بمقدار {m}
at.adjT|Corrections|التصحيحات
at.noAdj|No corrections.|لا توجد تصحيحات.
at.adj.set_in|Check-in set to {t}|تعديل الحضور إلى {t}
at.adj.set_out|Check-out set to {t}|تعديل الانصراف إلى {t}
at.adj.status|Status set to: {s}|تعديل الحالة إلى: {s}
at.adj.clear|Status set back to automatic|إرجاع الحالة للحساب التلقائي
at.adj.void|Cancelled correction #{n}|إلغاء التصحيح رقم {n}
at.adj.voided|Cancelled|ملغى
at.adj.by|{n} · {t}|{n} · {t}
at.fixIn|Correct check-in|تصحيح الحضور
at.fixOut|Correct check-out|تصحيح الانصراف
at.fixStatus|Change status|تغيير الحالة
at.voidBtn|Cancel|إلغاء
at.voidT|Cancel this correction|إلغاء هذا التصحيح
at.voidD|The correction stays in the record marked as cancelled, and the day is recalculated without it.|يبقى التصحيح في السجل مع علامة «ملغى»، ويُعاد حساب اليوم بدونه.
at.reason|Reason|السبب
at.reasonH|Required. Kept with the record and in the audit log.|مطلوب، ويُحفظ مع السجل وفي سجل التدقيق.
at.time|Time (Riyadh)|الوقت (بتوقيت الرياض)
at.outNext|If the check-out time is earlier than the check-in time, it is counted on the next day.|إذا كان وقت الانصراف أقبل من وقت الحضور يُحسب في اليوم التالي.
at.newStatus|New status|الحالة الجديدة
at.st.clear|Automatic (from records)|تلقائي (حسب التسجيلات)
at.fixDone|Correction saved|تم حفظ التصحيح
at.ownNote|You cannot correct your own record.|لا يمكنك تصحيح سجلك الشخصي.
at.origNote|Original records are never changed or deleted. Corrections are added as separate entries.|التسجيلات الأصلية لا تُعدّل ولا تُحذف، والتصحيح يُضاف كسجل مستقل.
at.newSched|New schedule|جدول جديد
at.editSched|Edit|تعديل
at.schedName|Schedule name|اسم الجدول
at.schedKind|Type|النوع
at.kind.normal|Regular|عادي
at.kind.ramadan|Ramadan|رمضان
at.validFrom|Applies from|يسري من تاريخ
at.validFromH|Days before this date keep the rules they had.|الأيام قبل هذا التاريخ تبقى على قواعدها السابقة.
at.grace|Grace period (minutes)|فترة السماح (دقيقة)
at.earlyGrace|Early leave allowance (minutes)|السماح بالانصراف المبكر (دقيقة)
at.break|Break (minutes)|الاستراحة (دقيقة)
at.breakPaid|Break is paid|الاستراحة مدفوعة
at.breakH|An unpaid break is taken off days of five hours or more.|الاستراحة غير المدفوعة تُخصم من الأيام التي يبلغ فيها العمل خمس ساعات أو أكثر.
at.workDay|Working day|يوم عمل
at.from|From|من
at.to|To|إلى
at.ruleFrom|Rules since {d}|القواعد منذ {d}
at.ruleNext|Changes on {d}|يتغير في {d}
at.graceShort|Grace {n} min|سماح {n} د
at.breakShort|Break {n} min|استراحة {n} د
at.paid|paid|مدفوعة
at.inactive|Inactive|غير مفعّل
at.active|Active|مفعّل
at.schedSaved|Schedule saved|تم حفظ الجدول
at.peopleT|Employees|الموظفون
at.peopleD|Office staff only. Couriers have their shifts in the courier app.|موظفو الإدارة فقط. المناديب لهم ورديات في تطبيق المندوب.
at.linked|Linked to an account|مربوط بحساب
at.unlinked|Not linked to an account|غير مربوط بحساب
at.tracked|In the system|ضمن النظام
at.untracked|Excluded|مستثنى
at.noAssign|No schedule|بلا جدول
at.since|since {d}|منذ {d}
at.assign|Assign schedule|تعيين جدول
at.assignT|Assign a schedule — {n}|تعيين جدول — {n}
at.ramSched|Ramadan schedule|جدول رمضان
at.ramDefault|The general Ramadan schedule|جدول رمضان العام
at.assignDone|Schedule assigned|تم تعيين الجدول
at.ramadanOn|Ramadan hours: yes|دوام رمضان: نعم
at.ramadanOff|Ramadan hours: no|دوام رمضان: لا
at.trackOff|Exclude|استثناء
at.trackOn|Include|إدراج
at.flagsDone|Saved|تم الحفظ
at.calT|Official holidays and Ramadan|الإجازات الرسمية ورمضان
at.calD|A holiday is not counted as absence. In a Ramadan period the Ramadan schedule applies.|العطلة الرسمية لا تُحسب غياباً، وفي فترة رمضان يُطبّق جدول رمضان.
at.calAdd|Add|إضافة
at.calKind|Type|النوع
at.cal.holiday|Official holiday|إجازة رسمية
at.cal.ramadan|Ramadan period|فترة رمضان
at.calName|Name|الاسم
at.calEmpty|Nothing added yet.|لم يُضف شيء بعد.
at.calCancel|Cancel|إلغاء
at.calCancelled|Cancelled|ملغاة
at.calCancelT|Cancel this period|إلغاء هذه الفترة
at.calDone|Saved and the days recalculated|تم الحفظ وأُعيد حساب الأيام
at.setT|Settings|الإعدادات
at.set.location|Location with check-in|الموقع عند التسجيل
at.set.locOff|Not requested (work is online)|غير مطلوب (الدوام أونلاين)
at.set.locAsk|Ask the device for it|يُطلب من الجهاز
at.set.locH|The network address and the device type are always recorded.|عنوان الشبكة ونوع الجهاز يُسجّلان دائماً.
at.set.ot|Minimum overtime counted (minutes)|أقل إضافي يُحتسب (دقيقة)
at.set.absent|Mark absent after the end of the schedule by (minutes)|يُسجَّل الغياب بعد نهاية الدوام بـ (دقيقة)
at.set.ram|General Ramadan schedule|جدول رمضان العام
at.set.none|None|لا يوجد
at.save|Save|حفظ
at.auditT|Audit log|سجل التدقيق
at.auditD|Every correction and settings change, with who and when. Lines are chained, so a change made outside the system shows up.|كل تصحيح وتغيير إعدادات مع من نفّذه ومتى. الأسطر مترابطة، فأي تعديل من خارج النظام يظهر عند الفحص.
at.auditCheck|Check the log|فحص السجل
at.auditOk|The audit log is intact|سجل التدقيق سليم
at.auditBad|The audit log is broken at line {n}|سجل التدقيق مكسور عند السطر {n}
at.auditEmpty|No entries yet.|لا توجد إدخالات بعد.
at.ac.adjust|Correction|تصحيح
at.ac.void|Correction cancelled|إلغاء تصحيح
at.ac.assign|Schedule assigned|تعيين جدول
at.ac.schedule_new|New schedule|جدول جديد
at.ac.schedule_change|Schedule changed|تعديل جدول
at.ac.calendar_add|Calendar period added|إضافة فترة للتقويم
at.ac.calendar_cancel|Calendar period cancelled|إلغاء فترة من التقويم
at.ac.employee_flags|Employee settings|إعدادات موظف
at.ac.setting|Setting changed|تغيير إعداد
at.err.open|You are already checked in.|لديك حضور مسجّل بالفعل.
at.err.notOpen|There is no open check-in to close.|لا يوجد حضور مفتوح لتسجيل الانصراف.
at.err.tooSoon|Please wait a minute before recording again.|انتظر دقيقة قبل التسجيل مرة أخرى.
at.err.stale|Your last check-in was more than 16 hours ago. Check in again, and ask HR to correct the missing check-out.|آخر حضور لك مضى عليه أكثر من 16 ساعة. سجّل حضوراً جديداً واطلب من الموارد البشرية تصحيح الانصراف الناقص.
at.err.noEmp|Your account is not linked to an employee record.|حسابك غير مربوط بسجل موظف.
at.err.notTracked|You are not included in the attendance system.|أنت غير مُدرج في نظام الحضور.
at.err.reason|Write the reason (at least 3 characters).|اكتب السبب (3 أحرف على الأقل).
at.err.time|The time is not valid for this day.|الوقت غير صالح لهذا اليوم.
at.err.date|The date is not valid.|التاريخ غير صالح.
at.err.status|Choose a status.|اختر الحالة.
at.err.past|A rule already in force in the past cannot be rewritten. Choose today or a later date.|لا يمكن تعديل قاعدة سارية في الماضي. اختر تاريخ اليوم أو بعده.
at.err.days|Check the working days and times.|راجع أيام العمل والأوقات.
at.err.dates|Check the dates (60 days at most).|راجع التواريخ (60 يوماً كحد أقصى).
at.err.name|Write a name.|اكتب اسماً.
at.err.schedule|Choose an active schedule.|اختر جدولاً مفعّلاً.
at.err.employee|This employee is not in the attendance system.|هذا الموظف غير مُدرج في نظام الحضور.
at.err.already|This correction is already cancelled.|هذا التصحيح ملغى بالفعل.
at.err.value|The value is not valid.|القيمة غير صالحة.
at.err.own|You cannot correct your own record.|لا يمكنك تصحيح سجلك الشخصي.
at.err.fail|Something went wrong. Try again.|حدث خطأ، حاول مرة أخرى.
at.err.net|No connection. Nothing was recorded; try again.|لا يوجد اتصال، لم يُسجَّل شيء. حاول مرة أخرى.
`);
defineI18n(`
dp.today|Today|اليوم
dp.clear|Clear|مسح
dp.prev|Previous month|الشهر السابق
dp.next|Next month|الشهر التالي
dp.month|Month|الشهر
dp.year|Year|السنة
`);
