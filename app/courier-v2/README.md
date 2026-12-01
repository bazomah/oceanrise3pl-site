# تطبيق المندوب — النسخة 2 (`app/courier-v2/`)

تطبيق مستقل للمناديب، منفصل تمامًا عن لوحة الإدارة (`app/dashbord/`):
- ما يحمّل ملف `app.js` الضخم حق الإدارة، ولا فيه أي كود من صفحات الإدارة.
- يستخدم نفس مشروع Supabase ونفس تسجيل الدخول (`login` و `change-password`) ونفس صلاحيات RLS.
- التطبيق الحالي في `app/courier/` ما تغيّر.

## ترتيب الملفات
```
index.html              الصفحة الوحيدة + سياسة الأمان (CSP)
manifest.webmanifest    بيانات التثبيت على الجوال
sw.js                   Service Worker: نسخة للعمل بدون إنترنت + الإشعارات
icons/                  أيقونات التطبيق
css/base.css            الألوان والخطوط والمسافات
css/components.css      الأزرار والبطاقات والقوائم والنوافذ
css/pages.css           تخطيط كل صفحة
js/config.js            إعدادات عامة فقط (مفاتيح عامة، بدون أي سر)
js/app.js               التشغيل، التنقل بين الصفحات، التحديث في الخلفية
js/core/api.js          كل الاتصال بـ Supabase في مكان واحد
js/core/store.js        بيانات المندوب والحسابات المشتقة منها
js/core/i18n.js         النصوص (عربي / English)
js/core/ui.js           الأيقونات، الرسائل، النافذة السفلية
js/core/location.js     الموقع المباشر المربوط بالشفت
js/core/push.js         تسجيل Service Worker والإشعارات
js/core/util.js         أدوات صغيرة مشتركة
js/pages/*.js           صفحة لكل ملف: login, home, shift, requests, inbox, alerts, top3
```

## الشفت والموقع وأبطال اليوم
تحتاج دوال قاعدة البيانات في `supabase/migrations/DRAFT_v14_courier_shifts_location_top3.sql` (غير مطبّقة بعد).
قبل تطبيقها: التصوير يشتغل، ويقول التطبيق بوضوح إن حفظ الشفت ينتظر التفعيل، وأبطال اليوم يظهر "قريبًا".

## الاختبار
`tests/courier-v2/` فيه اختبارات تشتغل على نسخة وهمية من Supabase (ما تلمس أي بيانات حقيقية).
