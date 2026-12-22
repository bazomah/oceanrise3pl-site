/* courier strings only: Arabic first, English second */
const D = {
  ar: {
    'app.name': 'تطبيق المندوب',
    'nav.home': 'الرئيسية', 'nav.requests': 'الطلبات', 'nav.inbox': 'الإشعارات', 'nav.alerts': 'التنبيهات',
    'page.shift': 'المناوبة', 'page.top3': 'أبطال اليوم',
    'greet.morning': 'صباح الخير', 'greet.evening': 'مساء الخير',
    'act.close': 'إغلاق', 'act.cancel': 'إلغاء', 'act.back': 'رجوع', 'act.send': 'إرسال الطلب', 'act.retry': 'إعادة المحاولة', 'act.save': 'حفظ', 'act.details': 'التفاصيل', 'act.all': 'الكل',

    'auth.title': 'تسجيل الدخول', 'auth.sub': 'استخدم رقمك الوظيفي وكلمة السر.', 'auth.user': 'الرقم الوظيفي', 'auth.pass': 'كلمة السر', 'auth.signin': 'دخول',
    'auth.show': 'إظهار كلمة السر', 'auth.hide': 'إخفاء كلمة السر',
    'auth.bad': 'الرقم الوظيفي أو كلمة السر غير صحيحة.', 'auth.locked': 'محاولات كثيرة. انتظر {s} دقيقة ثم أعد المحاولة.', 'auth.offline': 'تعذّر الاتصال بالخادم. تحقق من اتصالك بالإنترنت.',
    'auth.expired': 'انتهت الجلسة. سجّل دخولك مرة أخرى.', 'auth.inactive': 'هذا الحساب غير مفعّل.', 'auth.logout': 'تسجيل الخروج',
    'auth.staffT': 'هذا حساب إداري', 'auth.staffD': 'حساب {n} يستخدم لوحة الإدارة، وهذا التطبيق للمناديب فقط.', 'auth.toDash': 'فتح لوحة الإدارة',
    'pw.title': 'تغيير كلمة السر', 'pw.must': 'يجب اختيار كلمة سر جديدة عند الدخول لأول مرة.', 'pw.old': 'كلمة السر الحالية', 'pw.new': 'كلمة السر الجديدة', 'pw.new2': 'أعد كتابة كلمة السر الجديدة',
    'pw.hint': '8 أحرف على الأقل، وفيها حروف وأرقام.', 'pw.mismatch': 'كلمتا السر غير متطابقتين.', 'pw.weak': 'كلمة السر ضعيفة: 8 أحرف على الأقل وفيها حروف وأرقام.',
    'pw.wrongOld': 'كلمة السر الحالية غير صحيحة.', 'pw.same': 'اختر كلمة سر مختلفة عن الحالية.', 'pw.leaked': 'كلمة السر هذه مسرّبة على الإنترنت، فاختر غيرها.', 'pw.done': 'تم تغيير كلمة السر.',

    'shift.none': 'لم تبدأ المناوبة بعد', 'shift.noneSub': 'صوِّر المركبة من جهاتها الأربع لبدء المناوبة', 'shift.active': 'المناوبة جارية', 'shift.since': 'بدأت {t}',
    'shift.dueT': 'صوّر المركبة لإكمال مناوبتك السابقة', 'shift.dueSub': 'أُغلقت تلقائيًا {d} الساعة {t}', 'shift.dueD': 'لا يمكنك بدء مناوبة جديدة قبل تصوير المركبة من جهاتها الأربع.', 'shift.dueBtn': 'تصوير المركبة',
    'shift.lateT': 'تصوير المركبة بعد الإغلاق', 'shift.lateTag': 'متأخرة', 'shift.confirmLate': 'إرسال الصور', 'shift.lateDone': 'وصلت الصور. يمكنك الآن بدء مناوبة جديدة.', 'shift.errLate': 'صوّر المركبة لمناوبتك السابقة أولًا.', 'shift.errNotDue': 'لم تعد الصور مطلوبة لهذه المناوبة.',
    'shift.start': 'بدء المناوبة', 'shift.end': 'إنهاء المناوبة وتسليم المركبة', 'shift.vehicle': 'المركبة', 'shift.duration': 'مدة المناوبة', 'shift.noVehicle': 'غير محددة',
    'shift.cameraOnly': 'التصوير بالكاميرا فقط', 'shift.needPhotos': 'يلزم تصوير المركبة من جهاتها الأربع قبل التسليم',
    'shift.startT': 'بدء المناوبة', 'shift.endT': 'إنهاء المناوبة', 'shift.photoN': 'صورة {n} من 4', 'shift.doneN': 'اكتمل التصوير',
    'side.front': 'الأمامية', 'side.right': 'اليمنى', 'side.back': 'الخلفية', 'side.left': 'اليسرى',
    'shift.shoot': 'صوِّر الجهة {s} من المركبة', 'shift.frame': 'اجعل المركبة كاملة داخل الإطار', 'shift.snap': 'التقاط الصورة', 'shift.retake': 'إعادة التصوير',
    'shift.noUpload': 'التصوير بالكاميرا فقط · لا يمكن الرفع من معرض الصور',
    'shift.reviewT': 'اكتمل تصوير المركبة من جهاتها الأربع', 'shift.reviewD': 'كل صورة مختومة بالوقت والموقع.', 'shift.confirmStart': 'تأكيد بدء المناوبة', 'shift.confirmEnd': 'تأكيد إنهاء المناوبة وتسليم المركبة',
    'hrs.title': 'ساعات العمل في مناوبتك', 'hrs.desc': 'اقرأ التنبيه ثم أكّد أنك اطّلعت عليه.',
    'hrs.actual': 'ساعات عمل فعلية', 'hrs.optional': 'ساعات إضافية اختيارية',
    'hrs.r1': 'ساعات العمل الفعلية ثماني ساعات فقط.',
    'hrs.r2': 'بعدها ثلاث ساعات عمل إضافية اختيارية، تُحتسب بالإنتاجية.',
    'hrs.r4': 'تُغلق المناوبة تلقائياً عند 11 ساعة، وتُنبَّه قبلها بنصف ساعة.',
    'hrs.ack': 'اطّلعت وأوافق', 'hrs.thanks': 'تم تسجيل اطّلاعك.', 'hrs.fail': 'لم يُحفظ الإقرار، حاول مرة ثانية.',
    'shift.saving': 'جارٍ حفظ الصور…', 'shift.started': 'بدأت المناوبة، وفقك الله.', 'shift.ended': 'انتهت المناوبة وسُلِّمت المركبة.',
    'shift.saveFail': 'تعذّر حفظ المناوبة. تحقق من اتصالك بالإنترنت ثم أعد المحاولة.',
    'shift.notReady': 'حفظ المناوبات غير متاح حاليًا في النظام. يُرجى التواصل مع الإدارة.',
    'shift.camFail': 'تعذّر فتح الكاميرا. اسمح للتطبيق باستخدام الكاميرا من إعدادات المتصفح.', 'shift.camNone': 'هذا الجهاز لا يدعم استخدام الكاميرا داخل التطبيق.',
    'loc.needT': 'فعِّل خدمة الموقع لبدء المناوبة', 'loc.needD': 'مشاركة الموقع مطلوبة أثناء المناوبة. اسمح للتطبيق باستخدام الموقع ثم أعد المحاولة.',
    'loc.how1': 'افتح إعدادات المتصفح أو الجوال', 'loc.how2': 'اختر إعداد «الموقع» لهذا الموقع الإلكتروني', 'loc.how3': 'اختر «السماح» ثم عُد إلى التطبيق',
    'loc.checking': 'جارٍ التحقق من الموقع…',
    'loc.title': 'مشاركة الموقع', 'loc.on': 'مشاركة الموقع مفعّلة أثناء المناوبة', 'loc.onSub': 'يظهر موقعك للإدارة أثناء المناوبة فقط',
    'loc.off': 'تبدأ مشاركة الموقع تلقائيًا مع بدء المناوبة', 'loc.offSub': 'وتتوقف تلقائيًا عند إنهائها',
    'loc.denied': 'خدمة الموقع معطّلة في جوالك', 'loc.deniedSub': 'فعِّلها فورًا؛ فالإدارة ترى أن الموقع معطّل.',
    'loc.searching': 'جارٍ تحديد موقعك…', 'loc.searchingSub': 'انتقل إلى مكان مكشوف إذا طال التحديد',
    'loc.weak': 'إشارة الموقع ضعيفة', 'loc.weakSub': 'تعذّر على الجوال تحديد موقعك الآن، وستُعاد المحاولة تلقائيًا',
    'loc.lastSent': 'آخر إرسال للإدارة {t}', 'loc.notSent': 'لم يُرسَل الموقع بعد', 'loc.sendFail': 'تعذّر الإرسال، وستُعاد المحاولة تلقائيًا',
    'loc.appNote': 'يكمل إرسال موقعك حتى لو طلعت من التطبيق أو قفلت الشاشة. لا تقفل التطبيق من قائمة التطبيقات المفتوحة.',
    'app.trackT': 'Ocean Rise · المناوبة شغّالة', 'app.trackD': 'يُرسَل موقعك أثناء المناوبة فقط، ويتوقف عند إنهائها.',
    'ap.title': 'جهّز جوالك للتتبع', 'ap.desc': 'ثلاث خطوات مرة وحدة، عشان يكمل إرسال موقعك حتى لو طلعت من التطبيق أو قفلت الشاشة. ما تقدر تبدأ المناوبة قبلها.',
    'ap.loc': 'الموقع مسموح والـ GPS شغّال', 'ap.locFix': 'السماح بالموقع', 'ap.gpsFix': 'تشغيل الـ GPS',
    'ap.notif': 'إشعار «المناوبة شغّالة» مسموح', 'ap.notifFix': 'السماح بالإشعارات',
    'ap.bat': 'التطبيق يشتغل بالخلفية (بدون توفير البطارية)', 'ap.batFix': 'إيقاف توفير البطارية',
    'ap.auto': 'في جوالات شاومي وأوبو وريلمي وفيفو وهواوي: فعّل «التشغيل التلقائي» للتطبيق كمان.', 'ap.autoFix': 'افتح الإعداد',
    'ap.check': 'تحقق مرة ثانية', 'ap.done': 'تم',
    'loc.keepOpen': 'أبقِ التطبيق مفتوحًا أثناء المناوبة؛ فإغلاقه أو قفل الشاشة يوقف إرسال الموقع حتى تعود إليه.',
    'loc.weakT': 'تعذّر تحديد موقعك', 'loc.weakD': 'تأكد من تشغيل خدمة الموقع (GPS) في الجوال، وانتقل إلى مكان مكشوف ثم أعد المحاولة.',
    'shift.noVehT': 'لا توجد مركبة مسجّلة باسمك', 'shift.noVehD': 'لا يمكنك بدء المناوبة قبل أن تربطك الإدارة بمركبة. تواصل مع مشرف الأسطول.',
    'shift.busyT': 'المركبة مع مندوب آخر حاليًا', 'shift.busyD': 'توجد مناوبة جارية على هذه المركبة. يمكنك البدء بعد أن ينهي المندوب الآخر مناوبته ويسلّم المركبة.',
    'shift.snapFail': 'تعذّر التقاط الصورة، أعد المحاولة.', 'shift.uploading': 'جارٍ رفع الصورة {n} من 4…',
    'shift.errLoc': 'تعذّر تحديد موقعك. فعِّل خدمة الموقع ثم أعد المحاولة.', 'shift.errVeh': 'لا توجد مركبة مسجّلة باسمك. تواصل مع مشرف الأسطول.',
    'shift.errActive': 'لديك مناوبة جارية بالفعل.', 'shift.errNoShift': 'لا توجد مناوبة جارية لإنهائها.', 'shift.errPhotos': 'لم تصل الصور كاملة. أعد التصوير ثم حاول مرة أخرى.',

    'top3.title': 'أبطال اليوم', 'top3.sub': 'يُحدَّث يوميًا', 'top3.reward': 'مكافأة مالية في نهاية الشهر لأفضل 3 مناديب. واصل تميّزك!',
    'hot.title': 'وين أروح؟', 'hot.strong': 'منطقة قوية', 'hot.medium': 'منطقة متوسطة', 'hot.away': 'تبعد {d}', 'hot.m': '{n} م', 'hot.km': '{n} كم',
    'hot.noneShort': 'لا توجد مناطق مقترحة لهذا الوقت بعد.', 'hot.noneT': 'لا توجد مناطق مقترحة بعد', 'hot.noneD': 'تظهر المناطق القوية بعد ما تتجمع وقفات المناديب عند المطاعم خلال الأيام الجاية.',
    'hot.errT': 'تعذّر تحميل المناطق', 'hot.errD': 'تحقق من الاتصال وارجع للصفحة.', 'hot.mapErr': 'تعذّر تحميل الخريطة.', 'hot.show': 'على الخريطة', 'hot.go': 'اتجاهات',
    'hot.noPos': 'شغّل الموقع لنعرف المسافة', 'hot.me': 'موقعك', 'hot.test': 'تجربة', 'hot.updated': 'حُدّث {t}',
    'hot.how': 'المناطق محسوبة من أماكن توقف المناديب عند المطاعم خلال آخر 4 أسابيع في نفس الوقت من اليوم. الأخضر = طلبات أكثر.',
    'hot.band.now': 'الوقت الحالي', 'hot.band.morning': 'وقت الصباح', 'hot.band.lunch': 'وقت الغداء', 'hot.band.afternoon': 'وقت العصر', 'hot.band.dinner': 'وقت العشاء', 'hot.band.late': 'آخر الليل',
    'top3.r1': 'الأول', 'top3.r2': 'الثاني', 'top3.r3': 'الثالث', 'top3.rules': 'الترتيب حسب عدد الطلبات، وعند التعادل الفئة الأعلى، ثم المسافة الأكثر.',
    'top3.soonT': 'الترتيب يظهر قريبًا', 'top3.soonD': 'يظهر أبطال اليوم هنا فور تفعيل الترتيب في النظام.', 'top3.emptyT': 'لا يوجد ترتيب لهذا اليوم بعد', 'top3.emptyD': 'يُحدَّث الترتيب بعد رفع تقرير الطلبات اليومي.',
    'top3.open': 'عرض أبطال اليوم',

    'push.askT': 'فعِّل الإشعارات', 'push.askD': 'تصلك رسائل الإدارة على جوالك حتى عندما يكون التطبيق مغلقًا.', 'push.enable': 'تفعيل', 'push.later': 'لاحقًا',
    'push.done': 'تم تفعيل الإشعارات على هذا الجهاز.', 'push.fail': 'تعذر تفعيل الإشعارات على هذا الجهاز.', 'push.denied': 'الإشعارات معطّلة من إعدادات المتصفح.',

    'perf.title': 'أدائي', 'perf.sub': 'من تقرير هنقرستيشن · هذا الشهر', 'perf.completed': 'الطلبات المنفذة', 'perf.notified': 'الطلبات المسندة', 'perf.declined': 'الطلبات المرفوضة',
    'perf.accept': 'نسبة القبول', 'perf.workH': 'ساعات العمل', 'perf.lostH': 'الساعات الضائعة', 'perf.none': 'لا توجد بيانات أداء لهذا الشهر بعد.',

    'me.title': 'ملفي', 'me.balance': 'رصيد الإجازات', 'me.ofDays': 'من {n} يوم', 'me.noFile': 'ملفك الوظيفي غير مربوط بحسابك. يُرجى مراجعة الإدارة.',

    'req.title': 'طلباتي', 'req.sub': 'جميع طلباتك المقدَّمة', 'req.new': 'طلب جديد', 'req.empty': 'لا توجد لديك طلبات حتى الآن.', 'req.maintTitle': 'طلبات الصيانة',
    'svc.title': 'الخدمات', 'svc.leave': 'طلب إجازة', 'svc.advance': 'طلب سلفة', 'svc.custody': 'طلب عهدة', 'svc.general': 'طلب عام', 'svc.maint': 'صيانة مركبة',
    'rtype.leave': 'إجازة', 'rtype.advance': 'سلفة', 'rtype.custody': 'عهدة', 'rtype.general': 'طلب عام', 'rtype.balance': 'رصيد إجازات', 'rtype.notice': 'إنذار', 'rtype.task': 'مهمة',
    'rtype.parts': 'قطع غيار', 'rtype.custody_maint': 'عهدة صيانة', 'rtype.expense': 'مصروف', 'rtype.iqama_renew': 'تجديد إقامة', 'rtype.license_renew': 'تجديد رخصة', 'rtype.hire_courier': 'توظيف مندوب',
    'st.pending': 'بانتظار الموافقة', 'st.approved': 'تمت الموافقة', 'st.rejected': 'مرفوض', 'st.done': 'منجز', 'st.in_progress': 'قيد التنفيذ',
    'mst.requested': 'بانتظار القبول', 'mst.open': 'قيد الصيانة', 'mst.purchased': 'تم شراء القطع', 'mst.closed': 'مكتملة', 'mst.declined': 'مرفوضة',
    'lk.label': 'نوع الإجازة', 'lk.annual': 'سنوية', 'lk.sick': 'مرضية', 'lk.emergency': 'اضطرارية',
    'f.from': 'من', 'f.to': 'إلى', 'f.days': 'مدة الإجازة', 'f.daysN': '{n} يوم', 'f.left': 'يبقى {n} يوم', 'f.amount': 'المبلغ (ريال)', 'f.details': 'التفاصيل', 'f.detailsPh': 'اكتب تفاصيل الطلب للإدارة',
    'f.files': 'مرفقات (اختياري)', 'f.addFile': 'إرفاق ملف', 'f.vehicle': 'المركبة', 'f.plate': 'رقم اللوحة', 'f.plateHint': 'اكتبه إذا لم تكن المركبة في القائمة', 'f.issue': 'ما المشكلة؟', 'f.issuePh': 'صِف العطل بالتفصيل',
    'f.priority': 'الأهمية', 'pr.low': 'عادية', 'pr.medium': 'متوسطة', 'pr.high': 'عاجلة', 'f.otherVehicle': 'مركبة أخرى',
    'err.required': 'أكمل الحقول المطلوبة.', 'err.dates': 'يجب أن يكون تاريخ النهاية بعد تاريخ البداية.', 'err.balance': 'رصيدك {n} يوم فقط.', 'err.amount': 'اكتب مبلغًا صحيحًا.', 'err.vehOrPlate': 'اختر المركبة أو اكتب رقم اللوحة.',
    'err.fileSize': 'حجم الملف أكبر من 10 ميجابايت.', 'err.save': 'تعذّر الحفظ. تحقق من اتصالك بالإنترنت ثم أعد المحاولة.', 'err.denied': 'ليست لديك صلاحية لهذا الإجراء.', 'err.offline': 'لا يوجد اتصال بالإنترنت.',
    'ok.sent': 'تم إرسال الطلب.', 'ok.maint': 'تم إرسال طلب الصيانة.', 'req.uploading': 'جارٍ رفع المرفقات…',
    'rd.type': 'النوع', 'rd.date': 'تاريخ الطلب', 'rd.status': 'الحالة', 'rd.period': 'الفترة', 'rd.amount': 'المبلغ', 'rd.details': 'التفاصيل', 'rd.flow': 'مسار الموافقة', 'rd.files': 'المرفقات', 'rd.note': 'ملاحظة',
    'wf.hrm': 'مدير الموارد البشرية', 'wf.hr': 'الموارد البشرية', 'wf.ceo': 'المدير التنفيذي', 'wf.fim': 'المدير المالي', 'wf.flm': 'مدير الأسطول', 'wf.opm': 'مدير العمليات', 'wf.ops': 'العمليات', 'wf.fleet': 'الأسطول', 'wf.direct': 'المدير المباشر',
    'wf.hrx': 'مدير الموارد البشرية',
    'notice.warning': 'إنذار', 'notice.deduction': 'خصم', 'rd.kind': 'نوع الإشعار', 'rd.deduct': 'مبلغ الخصم', 'rd.dedState': 'حالة الخصم',
    'ded.due': 'بانتظار الخصم من الراتب', 'ded.done': 'تم الخصم', 'ded.waiting': 'بانتظار الاعتماد',
    'nf.print': 'عرض وطباعة الإشعار', 'nf.printNow': 'طباعة / حفظ PDF', 'nf.hint': 'لحفظ نسخة PDF اختر «حفظ بصيغة PDF» من نافذة الطباعة.',
    'nf.title.warning': 'إشعار إنذار', 'nf.title.deduction': 'إشعار خصم', 'nf.info': 'بيانات الإشعار', 'nf.ref': 'رقم الإشعار', 'nf.date': 'التاريخ', 'nf.status': 'الحالة',
    'nf.employee': 'بيانات الموظف', 'nf.name': 'الاسم', 'nf.empNo': 'الرقم الوظيفي', 'nf.job': 'المسمى الوظيفي', 'nf.deduction': 'الخصم', 'nf.reason': 'السبب',
    'nf.issuedBy': 'أصدره', 'nf.flow': 'مسار الاعتماد', 'nf.step': 'الخطوة', 'nf.by': 'بواسطة', 'nf.ackT': 'إقرار الموظف',
    'nf.ack': 'أقر بأنني استلمت هذا الإنذار واطلعت على ما فيه.', 'nf.ackDed': 'أقر بأنني استلمت هذا الإشعار واطلعت على ما فيه، ومنه خصم {a} من راتبي.',
    'nf.sign': 'الاسم والتوقيع', 'nf.signDate': 'التاريخ', 'nf.empSign': 'الموظف', 'nf.printed': 'طُبع في {d}',
    'wfs.done': 'تمت', 'wfs.current': 'بانتظار', 'wfs.pending': 'لاحقًا', 'wfs.rejected': 'رفض',
    'clr.title': 'تصفية العهدة', 'clr.submit': 'تقديم تصفية العهدة', 'clr.issued': 'مبلغ العهدة', 'clr.spent': 'المبلغ اللي صرفته', 'clr.invoices': 'الفواتير والإيصالات',
    'clr.needInv': 'أرفق فواتير المبلغ اللي صرفته.', 'clr.willReturn': 'بيتبقى عليك {n} ترجّعها للشركة.', 'clr.willGet': 'لك على الشركة {n}.', 'clr.even': 'ما فيه فرق.',
    'clr.sent': 'أُرسلت التصفية للمالية.', 'clr.st.none': 'لم تُصفَّ بعد', 'clr.st.review': 'قيد مراجعة المالية', 'clr.st.approved': 'مُصفّاة', 'clr.st.rejected': 'مرفوضة، قدّمها من جديد',
    'clr.toReturn': 'المتبقي عليك', 'clr.toYou': 'المستحق لك', 'clr.s.due': 'بانتظار المالية', 'clr.s.sent': 'بانتظار تأكيدك', 'clr.s.settled': 'تمت التسوية',
    'err.closed': 'الشهر المالي مقفل. راجع المالية.',
    'pay.sent': 'تم تحويل المبلغ، يُرجى تأكيد الاستلام', 'pay.confirm': 'تأكيد الاستلام', 'pay.confirmD': 'أكِّد أنك استلمت مبلغ {a} ريال.', 'pay.done': 'تم تأكيد الاستلام.',

    'nt.title': 'الإشعارات', 'nt.sub': 'رسائل الإدارة إليك. اضغط على الإشعار لقراءته.', 'nt.unread': '{n} غير مقروء', 'nt.allRead': 'جميعها مقروءة', 'nt.readAll': 'تحديد الكل كمقروء',
    'nt.empty': 'لم تصلك إشعارات حتى الآن.', 'nt.loading': 'جارٍ التحميل…', 'nt.from': 'من', 'nt.now': 'الآن', 'nt.min': 'قبل {n} دقيقة', 'nt.hour': 'قبل {n} ساعة', 'nt.day': 'قبل {n} يوم',
    'nk.circular': 'تعميم', 'nk.admin': 'إداري', 'nk.general': 'عام', 'nk.task_new': 'مهمة جديدة', 'nk.task_update': 'تحديث مهمة', 'nk.schedule': 'جدول', 'nk.loc_stale': 'تنبيه الموقع', 'nk.cash_limit': 'تنبيه النقد', 'nk.request_update': 'رد على طلب', 'nk.notice': 'إنذار أو خصم', 'nk.maint_update': 'بلاغ صيانة', 'nk.shift_closed': 'المناوبة',

    'al.title': 'التنبيهات', 'al.sub': 'مواعيد الوثائق والمركبة والأمور التي تحتاج إلى انتباهك.', 'al.expired': 'منتهي أو عاجل', 'al.soon': 'ينتهي قريبًا', 'al.empty': 'لا توجد تنبيهات حاليًا. كل شيء سليم.',
    'al.expiredOn': 'انتهت في {d}', 'al.expiresOn': 'تنتهي في {d}', 'al.inDays': 'بعد {n} يوم', 'al.today': 'اليوم', 'al.ago': 'منتهية',
    'doc.iqama': 'الإقامة', 'doc.ajeer': 'أجير', 'doc.driver': 'رخصة القيادة', 'doc.registration': 'استمارة المركبة', 'doc.inspection': 'الفحص الدوري', 'doc.opcard': 'بطاقة التشغيل',
    'al.updates': 'تحديثات طلباتك', 'al.actions': 'مطلوب منك',

    'net.off': 'لا يوجد اتصال بالإنترنت. التعديلات متوقفة حتى يعود الاتصال.', 'net.back': 'عاد الاتصال.',
    'upd.ready': 'يتوفر تحديث جديد للتطبيق.', 'upd.now': 'تحديث',
    'lang.other': 'English', 'common.loading': 'جارٍ التحميل…', 'common.dash': '—', 'common.sar': '{a} ريال'
  },
  en: {
    'app.name': 'Courier app',
    'nav.home': 'Home', 'nav.requests': 'Requests', 'nav.inbox': 'Notifications', 'nav.alerts': 'Alerts',
    'page.shift': 'Shift', 'page.top3': "Today's top 3",
    'greet.morning': 'Good morning', 'greet.evening': 'Good evening',
    'act.close': 'Close', 'act.cancel': 'Cancel', 'act.back': 'Back', 'act.send': 'Send request', 'act.retry': 'Try again', 'act.save': 'Save', 'act.details': 'Details', 'act.all': 'All',

    'auth.title': 'Sign in', 'auth.sub': 'Use your employee number and password.', 'auth.user': 'Employee number', 'auth.pass': 'Password', 'auth.signin': 'Sign in',
    'auth.show': 'Show password', 'auth.hide': 'Hide password',
    'auth.bad': 'Wrong employee number or password.', 'auth.locked': 'Too many attempts. Wait {s} minutes and try again.', 'auth.offline': 'Cannot reach the server. Check your connection.',
    'auth.expired': 'Your session ended. Sign in again.', 'auth.inactive': 'This account is not active.', 'auth.logout': 'Sign out',
    'auth.staffT': 'This is a staff account', 'auth.staffD': '{n} uses the management dashboard. This app is for couriers only.', 'auth.toDash': 'Open the dashboard',
    'pw.title': 'Change your password', 'pw.must': 'Choose a new password for your first sign-in.', 'pw.old': 'Current password', 'pw.new': 'New password', 'pw.new2': 'Repeat the new password',
    'pw.hint': 'At least 8 characters, with letters and numbers.', 'pw.mismatch': 'The passwords do not match.', 'pw.weak': 'Weak password: at least 8 characters with letters and numbers.',
    'pw.wrongOld': 'The current password is wrong.', 'pw.same': 'Choose a password different from the current one.', 'pw.leaked': 'This password appeared in a leak. Choose another one.', 'pw.done': 'Password changed.',

    'shift.none': 'Shift not started', 'shift.noneSub': 'Photograph the car from 4 sides to start', 'shift.active': 'Shift running', 'shift.since': 'Started {t}',
    'shift.dueT': 'Photograph the car to complete your last shift', 'shift.dueSub': 'Closed automatically {d} at {t}', 'shift.dueD': 'You cannot start a new shift before photographing the car from its 4 sides.', 'shift.dueBtn': 'Photograph the car',
    'shift.lateT': 'Photos after automatic closing', 'shift.lateTag': 'late', 'shift.confirmLate': 'Send the photos', 'shift.lateDone': 'Photos received. You can start a new shift now.', 'shift.errLate': 'Photograph the car for your last shift first.', 'shift.errNotDue': 'The photos are no longer needed for this shift.',
    'shift.start': 'Start shift', 'shift.end': 'End shift and hand over the car', 'shift.vehicle': 'Vehicle', 'shift.duration': 'Shift time', 'shift.noVehicle': 'Not set',
    'shift.cameraOnly': 'Camera only', 'shift.needPhotos': '4 photos of the car are needed before handover',
    'shift.startT': 'Start shift', 'shift.endT': 'End shift', 'shift.photoN': 'Photo {n} of 4', 'shift.doneN': 'All photos taken',
    'side.front': 'front', 'side.right': 'right side', 'side.back': 'back', 'side.left': 'left side',
    'shift.shoot': 'Photograph the {s}', 'shift.frame': 'Keep the whole car inside the frame', 'shift.snap': 'Take photo', 'shift.retake': 'Retake',
    'shift.noUpload': 'Camera only · uploading from the gallery is not allowed',
    'shift.reviewT': 'The car was photographed from 4 sides', 'shift.reviewD': 'Each photo is stamped with time and location.', 'shift.confirmStart': 'Confirm shift start', 'shift.confirmEnd': 'Confirm shift end and handover',
    'hrs.title': 'Working hours on your shift', 'hrs.desc': 'Read the notice, then confirm you have seen it.',
    'hrs.actual': 'actual working hours', 'hrs.optional': 'optional extra hours',
    'hrs.r1': 'Actual working hours are 8 hours only.',
    'hrs.r2': 'After that, up to 3 optional extra hours, paid by productivity.',
    'hrs.r4': 'The shift closes automatically at 11 hours, with a reminder half an hour before.',
    'hrs.ack': 'I have read and agree', 'hrs.thanks': 'Your acknowledgement was recorded.', 'hrs.fail': 'The acknowledgement was not saved. Try again.',
    'shift.saving': 'Saving photos…', 'shift.started': 'Shift started. Good luck!', 'shift.ended': 'Shift ended and the car was handed over.',
    'shift.saveFail': 'Could not save the shift. Check your connection and try again.',
    'shift.notReady': 'Saving shifts is not available in the system right now. Contact management.',
    'shift.camFail': 'Could not open the camera. Allow camera access in the browser settings.', 'shift.camNone': 'This device does not support the in-app camera.',
    'loc.needT': 'Turn on location to start the shift', 'loc.needD': 'Location sharing is required during the shift. Allow location for the app and try again.',
    'loc.how1': 'Open the browser or phone settings', 'loc.how2': 'Choose Location for this site', 'loc.how3': 'Choose "Allow", then come back',
    'loc.checking': 'Checking your location…',
    'loc.title': 'Location sharing', 'loc.on': 'Location sharing is on during the shift', 'loc.onSub': 'Management sees your location during the shift only',
    'loc.off': 'Location sharing starts automatically with the shift', 'loc.offSub': 'and stops automatically when the shift ends',
    'loc.denied': 'Location is turned off on your phone', 'loc.deniedSub': 'Turn it on now: management can see it is off',
    'loc.searching': 'Finding your location…', 'loc.searchingSub': 'Move to an open place if this takes long',
    'loc.weak': 'Weak location signal', 'loc.weakSub': 'The phone cannot find your location right now; it keeps trying',
    'loc.lastSent': 'Last sent to management {t}', 'loc.notSent': 'Nothing sent yet', 'loc.sendFail': 'Could not send; retrying automatically',
    'loc.appNote': 'Your location keeps going even if you leave the app or lock the screen. Do not close the app from the recent apps list.',
    'app.trackT': 'Ocean Rise · shift on', 'app.trackD': 'Your location is sent during the shift only and stops when it ends.',
    'ap.title': 'Get your phone ready for tracking', 'ap.desc': 'Three steps, once, so your location keeps going when you leave the app or lock the screen. A shift cannot start before.',
    'ap.loc': 'Location allowed and GPS on', 'ap.locFix': 'Allow location', 'ap.gpsFix': 'Turn on GPS',
    'ap.notif': '"Shift on" notification allowed', 'ap.notifFix': 'Allow notifications',
    'ap.bat': 'The app runs in the background (no battery saving)', 'ap.batFix': 'Turn off battery saving',
    'ap.auto': 'On Xiaomi, Oppo, Realme, Vivo and Huawei phones, also turn on "Auto start" for the app.', 'ap.autoFix': 'Open the setting',
    'ap.check': 'Check again', 'ap.done': 'Done',
    'loc.keepOpen': 'Keep the app open during the shift: if you close it or lock the screen, location stops until you come back.',
    'loc.weakT': 'We could not find your location', 'loc.weakD': 'Make sure GPS is on, move to an open place, then try again.',
    'shift.noVehT': 'No vehicle is assigned to you', 'shift.noVehD': 'You cannot start a shift until management assigns you a vehicle. Contact the fleet supervisor.',
    'shift.busyT': 'The vehicle is out with another courier', 'shift.busyD': 'Another shift is running on this vehicle. You can start once that courier ends the shift and hands the car back.',
    'shift.snapFail': 'Could not take the photo. Try again.', 'shift.uploading': 'Uploading photo {n} of 4…',
    'shift.errLoc': 'We could not find your location. Turn on location and try again.', 'shift.errVeh': 'No vehicle is assigned to you. Contact the fleet supervisor.',
    'shift.errActive': 'You already have a shift running.', 'shift.errNoShift': 'There is no running shift to end.', 'shift.errPhotos': 'The photos did not all arrive. Take them again and retry.',

    'top3.title': "Today's top 3", 'top3.sub': 'Updated daily', 'top3.reward': 'A cash reward at the end of the month for the top 3 couriers. Keep going!',
    'hot.title': 'Where to go?', 'hot.strong': 'Busy area', 'hot.medium': 'Medium area', 'hot.away': '{d} away', 'hot.m': '{n} m', 'hot.km': '{n} km',
    'hot.noneShort': 'No suggested areas for this time yet.', 'hot.noneT': 'No suggested areas yet', 'hot.noneD': 'Busy areas appear once couriers\' stops at restaurants build up over the coming days.',
    'hot.errT': 'Could not load the areas', 'hot.errD': 'Check the connection and open the page again.', 'hot.mapErr': 'Could not load the map.', 'hot.show': 'On map', 'hot.go': 'Directions',
    'hot.noPos': 'Turn on location to see the distance', 'hot.me': 'You', 'hot.test': 'Test', 'hot.updated': 'Updated {t}',
    'hot.how': 'Areas come from where couriers stopped at restaurants over the last 4 weeks at this time of day. Green = more orders.',
    'hot.band.now': 'Right now', 'hot.band.morning': 'Morning', 'hot.band.lunch': 'Lunch time', 'hot.band.afternoon': 'Afternoon', 'hot.band.dinner': 'Dinner time', 'hot.band.late': 'Late night',
    'top3.r1': '1st', 'top3.r2': '2nd', 'top3.r3': '3rd', 'top3.rules': 'Ranked by orders; ties go to the higher category, then the longer distance.',
    'top3.soonT': 'The ranking shows soon', 'top3.soonD': "Today's top 3 appear here once the ranking is switched on.", 'top3.emptyT': 'No ranking for today yet', 'top3.emptyD': 'It updates after the daily orders report is uploaded.',
    'top3.open': "See today's top 3",

    'push.askT': 'Turn on notifications.', 'push.askD': 'Get management messages on your phone even when the app is closed.', 'push.enable': 'Turn on', 'push.later': 'Later',
    'push.done': 'Notifications are on for this device.', 'push.fail': 'Could not turn on notifications on this device.', 'push.denied': 'Notifications are blocked in the browser settings.',

    'perf.title': 'My performance', 'perf.sub': 'From the HungerStation report · this month', 'perf.completed': 'Completed orders', 'perf.notified': 'Assigned orders', 'perf.declined': 'Declined orders',
    'perf.accept': 'Acceptance rate', 'perf.workH': 'Working hours', 'perf.lostH': 'Lost hours', 'perf.none': 'No performance data for this month yet.',

    'me.title': 'My file', 'me.balance': 'Leave balance', 'me.ofDays': 'of {n} days', 'me.noFile': 'Your employee file is not linked to your account. Contact management.',

    'req.title': 'My requests', 'req.sub': 'Everything you submitted', 'req.new': 'New request', 'req.empty': 'You have no requests yet.', 'req.maintTitle': 'Maintenance requests',
    'svc.title': 'Services', 'svc.leave': 'Request leave', 'svc.advance': 'Request an advance', 'svc.custody': 'Request custody', 'svc.general': 'General request', 'svc.maint': 'Vehicle maintenance',
    'rtype.leave': 'Leave', 'rtype.advance': 'Advance', 'rtype.custody': 'Custody', 'rtype.general': 'General request', 'rtype.balance': 'Leave balance', 'rtype.notice': 'Notice', 'rtype.task': 'Task',
    'rtype.parts': 'Parts', 'rtype.custody_maint': 'Maintenance custody', 'rtype.expense': 'Expense', 'rtype.iqama_renew': 'Iqama renewal', 'rtype.license_renew': 'Licence renewal', 'rtype.hire_courier': 'Courier hiring',
    'st.pending': 'Waiting for approval', 'st.approved': 'Approved', 'st.rejected': 'Rejected', 'st.done': 'Done', 'st.in_progress': 'In progress',
    'mst.requested': 'Waiting to be accepted', 'mst.open': 'In maintenance', 'mst.purchased': 'Parts bought', 'mst.closed': 'Done', 'mst.declined': 'Declined',
    'lk.label': 'Leave type', 'lk.annual': 'Annual', 'lk.sick': 'Sick', 'lk.emergency': 'Emergency',
    'f.from': 'From', 'f.to': 'To', 'f.days': 'Length', 'f.daysN': '{n} days', 'f.left': '{n} days left', 'f.amount': 'Amount (SAR)', 'f.details': 'Details', 'f.detailsPh': 'Describe your request for management',
    'f.files': 'Attachments (optional)', 'f.addFile': 'Attach a file', 'f.vehicle': 'Vehicle', 'f.plate': 'Plate number', 'f.plateHint': 'Write it if the vehicle is not in the list', 'f.issue': 'What is the problem?', 'f.issuePh': 'Describe the fault in detail',
    'f.priority': 'Priority', 'pr.low': 'Normal', 'pr.medium': 'Medium', 'pr.high': 'Urgent', 'f.otherVehicle': 'Another vehicle',
    'err.required': 'Fill in the required fields.', 'err.dates': 'The end date must be after the start date.', 'err.balance': 'Your balance is only {n} days.', 'err.amount': 'Enter a valid amount.', 'err.vehOrPlate': 'Choose the vehicle or write the plate number.',
    'err.fileSize': 'The file is larger than 10 MB.', 'err.save': 'Could not save. Check your connection and try again.', 'err.denied': 'You are not allowed to do this.', 'err.offline': 'No internet connection.',
    'ok.sent': 'Request sent.', 'ok.maint': 'Maintenance request sent.', 'req.uploading': 'Uploading attachments…',
    'rd.type': 'Type', 'rd.date': 'Request date', 'rd.status': 'Status', 'rd.period': 'Period', 'rd.amount': 'Amount', 'rd.details': 'Details', 'rd.flow': 'Approval route', 'rd.files': 'Attachments', 'rd.note': 'Note',
    'wf.hrm': 'HR manager', 'wf.hr': 'HR', 'wf.ceo': 'General manager', 'wf.fim': 'Finance manager', 'wf.flm': 'Fleet manager', 'wf.opm': 'Operations manager', 'wf.ops': 'Operations', 'wf.fleet': 'Fleet', 'wf.direct': 'Direct manager',
    'wf.hrx': 'HR manager',
    'notice.warning': 'Warning', 'notice.deduction': 'Deduction', 'rd.kind': 'Notice type', 'rd.deduct': 'Deduction amount', 'rd.dedState': 'Deduction status',
    'ded.due': 'Awaiting salary deduction', 'ded.done': 'Deducted', 'ded.waiting': 'Awaiting approval',
    'nf.print': 'View and print the notice', 'nf.printNow': 'Print / Save as PDF', 'nf.hint': 'Choose "Save as PDF" in the print window if you want a PDF copy.',
    'nf.title.warning': 'Warning notice', 'nf.title.deduction': 'Deduction notice', 'nf.info': 'Notice information', 'nf.ref': 'Notice no.', 'nf.date': 'Date', 'nf.status': 'Status',
    'nf.employee': 'Employee', 'nf.name': 'Name', 'nf.empNo': 'Employee number', 'nf.job': 'Job title', 'nf.deduction': 'Deduction', 'nf.reason': 'Reason',
    'nf.issuedBy': 'Issued by', 'nf.flow': 'Approval route', 'nf.step': 'Step', 'nf.by': 'By', 'nf.ackT': 'Employee acknowledgement',
    'nf.ack': 'I acknowledge that I have received and read this warning notice.', 'nf.ackDed': 'I acknowledge that I have received and read this notice, including a deduction of {a} from my salary.',
    'nf.sign': 'Name and signature', 'nf.signDate': 'Date', 'nf.empSign': 'Employee', 'nf.printed': 'Printed {d}',
    'wfs.done': 'Done', 'wfs.current': 'Waiting', 'wfs.pending': 'Later', 'wfs.rejected': 'Rejected',
    'clr.title': 'Custody clearance', 'clr.submit': 'Clear this custody', 'clr.issued': 'Custody amount', 'clr.spent': 'Amount you spent', 'clr.invoices': 'Invoices and receipts',
    'clr.needInv': 'Attach the invoices for what you spent.', 'clr.willReturn': 'You will return {n} to the company.', 'clr.willGet': 'The company owes you {n}.', 'clr.even': 'Nothing left over.',
    'clr.sent': 'Clearance sent to Finance.', 'clr.st.none': 'Not cleared yet', 'clr.st.review': 'Under Finance review', 'clr.st.approved': 'Cleared', 'clr.st.rejected': 'Returned, submit again',
    'clr.toReturn': 'Left with you', 'clr.toYou': 'Owed to you', 'clr.s.due': 'Waiting for Finance', 'clr.s.sent': 'Waiting for your confirmation', 'clr.s.settled': 'Settled',
    'err.closed': 'The finance month is closed. Contact Finance.',
    'pay.sent': 'The money was sent. Confirm you received it', 'pay.confirm': 'Confirm receipt', 'pay.confirmD': 'Confirm that you received SAR {a}.', 'pay.done': 'Receipt confirmed.',

    'nt.title': 'Notifications', 'nt.sub': 'Messages from management. Tap one to read it.', 'nt.unread': '{n} unread', 'nt.allRead': 'All read', 'nt.readAll': 'Mark all as read',
    'nt.empty': 'No notifications yet.', 'nt.loading': 'Loading…', 'nt.from': 'From', 'nt.now': 'now', 'nt.min': '{n} min ago', 'nt.hour': '{n} h ago', 'nt.day': '{n} days ago',
    'nk.circular': 'Circular', 'nk.admin': 'Admin', 'nk.general': 'General', 'nk.task_new': 'New task', 'nk.task_update': 'Task update', 'nk.schedule': 'Schedule', 'nk.loc_stale': 'Location reminder', 'nk.cash_limit': 'Cash reminder', 'nk.request_update': 'Request answer', 'nk.notice': 'Warning or deduction', 'nk.maint_update': 'Maintenance report', 'nk.shift_closed': 'Shift',

    'al.title': 'Alerts', 'al.sub': 'Document and vehicle dates, and things that need you.', 'al.expired': 'Expired or urgent', 'al.soon': 'Expiring soon', 'al.empty': 'No alerts right now. All good.',
    'al.expiredOn': 'Expired on {d}', 'al.expiresOn': 'Expires on {d}', 'al.inDays': 'in {n} days', 'al.today': 'today', 'al.ago': 'expired',
    'doc.iqama': 'Iqama', 'doc.ajeer': 'Ajeer', 'doc.driver': 'Driving licence', 'doc.registration': 'Vehicle registration', 'doc.inspection': 'Periodic inspection', 'doc.opcard': 'Operating card',
    'al.updates': 'Updates on your requests', 'al.actions': 'Needs you',

    'net.off': 'No internet connection. Changes are paused until it returns.', 'net.back': 'Back online.',
    'upd.ready': 'A new version of the app is ready.', 'upd.now': 'Update',
    'lang.other': 'العربية', 'common.loading': 'Loading…', 'common.dash': '—', 'common.sar': 'SAR {a}'
  }
};

let LANG = 'ar';
/* the courier's own choice in the app wins; until they choose, the phone's language decides (Arabic phone -> Arabic, anything else -> English) */
const phoneLang = () => { try { return String((navigator.languages && navigator.languages[0]) || navigator.language || 'ar').toLowerCase().startsWith('ar') ? 'ar' : 'en'; } catch (e) { return 'ar'; } };
try { const saved = localStorage.getItem('or_cv2_lang'); LANG = saved === 'en' || saved === 'ar' ? saved : phoneLang(); } catch (e) { LANG = phoneLang(); }

/* more strings from another file (the fleet pages) */
export function extend(ar, en) { Object.assign(D.ar, ar); Object.assign(D.en, en); }

export const lang = () => LANG;
export function setLang(l) {
  LANG = l === 'en' ? 'en' : 'ar';
  try { localStorage.setItem('or_cv2_lang', LANG); } catch (e) {}
  applyDir();
  shareLang();
}
/* the service worker shows phone notifications in the app's language; it cannot read localStorage, so the app keeps a copy in Cache Storage */
export function shareLang() {
  try { if (self.caches) caches.open('or-cv2-prefs').then(c => c.put('/__lang', new Response(LANG))).catch(() => {}); } catch (e) {}
}
export function applyDir() {
  const h = document.documentElement;
  h.lang = LANG; h.dir = LANG === 'ar' ? 'rtl' : 'ltr';
}
export function t(k, vars) {
  let s = (D[LANG] && D[LANG][k]) ?? D.ar[k] ?? k;
  if (vars) for (const v in vars) s = s.split('{' + v + '}').join(vars[v]);
  return s;
}
export const locale = () => (LANG === 'ar' ? 'ar-SA-u-nu-latn-ca-gregory' : 'en-GB');
export const fmtDate = s => (s ? new Intl.DateTimeFormat(locale(), { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(String(s).slice(0, 10) + 'T00:00:00')) : '—');
export const fmtTime = d => new Intl.DateTimeFormat(locale(), { hour: '2-digit', minute: '2-digit' }).format(d instanceof Date ? d : new Date(d));
export function ago(isoStr) {
  const s = Math.max(0, (Date.now() - new Date(isoStr).getTime()) / 1000);
  if (s < 60) return t('nt.now');
  if (s < 3600) return t('nt.min', { n: Math.floor(s / 60) });
  if (s < 86400) return t('nt.hour', { n: Math.floor(s / 3600) });
  if (s < 86400 * 7) return t('nt.day', { n: Math.floor(s / 86400) });
  return fmtDate(String(isoStr).slice(0, 10));
}
export const sar = a => t('common.sar', { a: Number(a || 0).toLocaleString('en-US') });
