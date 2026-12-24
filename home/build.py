"""Writes the seven pages of the public site from one source, so the header, footer and words stay the same everywhere.
Run from the repository root:  python3 home/build.py"""
import json, os, re
V = 17
SITE = 'https://oceanrise3pl.com'; EMAIL = 'info@oceanrise3pl.com'; CR = '7055157536'     # the same two values are in CONTACT, home/site.js
old = open('home/form.html', encoding='utf8').read()
t = lambda tag, en, ar, cls='': f'<{tag}{f" class={chr(34)}{cls}{chr(34)}" if cls else ""} data-en="{en}">{ar}</{tag.split()[0]}>'
sv = lambda d: f'<svg class="ic" viewBox="0 0 48 48" aria-hidden="true">{d}</svg>'
GO = '<svg class="go" viewBox="0 0 34 34" aria-hidden="true"><path d="M30 17H5M14 8L5 17L14 26"/></svg>'
IC = {
 'box': sv('<path d="M24 5L42 14V34L24 43L6 34V14Z"/><path d="M6 14L24 23L42 14M24 23V43M15 9.5L33 18.5V26"/>'),
 'bag': sv('<path d="M10 17H38L41 43H7Z"/><path d="M17 17V13A7 7 0 0 1 31 13V17"/>'),
 'store': sv('<path d="M8 21V42H40V21M5 21L9 7H39L43 21"/><path d="M5 21a6.3 6.3 0 0 0 12.6 0 6.3 6.3 0 0 0 12.7 0A6.3 6.3 0 0 0 43 21ZM19 42V31H29V42"/>'),
 'car': sv('<path d="M4 34V25L10 22L15 12H32L38 22L44 25V34H40M30 34H18M8 34H4"/><circle cx="13" cy="35" r="5"/><circle cx="35" cy="35" r="5"/><path d="M10 22H38"/>'),
}
PAGES = [('', 'Home', 'الرئيسية'), ('about', 'About', 'من نحن'), ('services', 'Services', 'خدماتنا'), ('solutions', 'Technology', 'الحلول التقنية'),
         ('sectors', 'Sectors', 'القطاعات'), ('partnerships', 'Partnerships', 'الشراكات'), ('contact', 'Contact', 'تواصل معنا')]
SERVICES = [
 ('box', 'Parcel delivery', 'توصيل الطرود', 'We collect parcels and deliver them to the customer’s door, with proof of delivery.', 'نستلم الطرود ونوصلها إلى باب العميل، مع إثبات تسليم.',
  [('Collection from your location', 'استلام من موقعك'), ('Organised routes', 'مسارات منظمة'), ('Proof of delivery', 'إثبات تسليم')]),
 ('bag', 'Restaurant delivery', 'توصيل المطاعم', 'We run delivery for restaurants, new ones included, so the team can focus on the kitchen.', 'ندير التوصيل للمطاعم، والناشئة منها، ليتفرغ الفريق للمطبخ.',
  [('Couriers scheduled for your peak hours', 'مناديب بجدول يناسب أوقات الذروة'), ('Arrival time monitored', 'متابعة لوقت الوصول'), ('One contact for operations', 'جهة واحدة للتشغيل')]),
 ('store', 'E-commerce', 'التجارة الإلكترونية', 'We connect the online store to its customer, from preparing the shipment to its delivery.', 'نصل بين المتجر الإلكتروني وعميله، من تجهيز الشحنة حتى تسليمها.',
  [('Pickup from the store or warehouse', 'استلام من المتجر أو المستودع'), ('Trip followed as it happens', 'متابعة الرحلة أولًا بأول'), ('Support for growing stores', 'دعم للمتاجر في مرحلة النمو')]),
 ('car', 'Fleet management', 'إدارة الأساطيل', 'We manage cars and couriers for your business: schedules, vehicles and performance, through our systems.', 'ندير السيارات والمناديب لمنشأتك: الجداول والمركبات والأداء، عبر أنظمتنا.',
  [('Shift schedules', 'جدولة المناوبات'), ('Vehicle check at every handover', 'فحص المركبة عند كل تسليم واستلام'), ('Fault and accident reports', 'بلاغات الأعطال والحوادث')]),
]
SYSTEM = [
 ('Courier app', 'تطبيق المندوب', 'The courier starts the shift, receives alerts and follows his performance and requests from one app.', 'يبدأ المندوب مناوبته، ويستقبل التنبيهات، ويتابع أداءه وطلباته من تطبيق واحد.'),
 ('Operations board', 'لوحة العمليات', 'The operations team sees shifts and couriers on the map while the work is running.', 'يرى فريق العمليات المناوبات والمناديب على الخريطة أثناء التشغيل.'),
 ('Vehicle record', 'سجل المركبة', 'Photos of the four sides at every handover, stamped with time and location.', 'صور للجهات الأربع عند كل تسليم واستلام، مختومة بالوقت والموقع.'),
 ('Demand areas', 'مناطق الطلب', 'The system shows couriers where orders are concentrated, so they are closer to them.', 'يوضح النظام للمناديب أماكن تركّز الطلبات ليكونوا أقرب إليها.'),
 ('Automatic alerts', 'تنبيهات تلقائية', 'The system warns early: a shift about to end, a document about to expire, a lost location.', 'ينبّه النظام مبكرًا: مناوبة تقترب من نهايتها، أو وثيقة توشك على الانتهاء، أو موقع انقطع.'),
 ('Daily champions', 'أبطال اليوم', 'The best couriers are recognised every day, which keeps the competition healthy.', 'يُبرز النظام أفضل المناديب كل يوم، فيبقى التنافس إيجابيًا.'),
]
PERF = [('We measure', 'نقيس', 'Our systems record performance in every shift, from acceptance rate to commitment.', 'ترصد أنظمتنا الأداء في كل مناوبة، من نسبة القبول إلى الالتزام.'),
 ('We analyse', 'نحلّل', 'We read the data to see where time is lost and what needs to change.', 'نقرأ البيانات لنعرف أين يضيع الوقت، وما الذي يحتاج إلى تغيير.'),
 ('We develop', 'نطوّر', 'Each courier gets clear guidance that helps him improve and work professionally.', 'يحصل كل مندوب على توجيه واضح يساعده على تحسين أدائه والعمل باحترافية.')]
STEPS = [('Order received', 'استقبال الطلب', 'It arrives from the restaurant, store or app.', 'يصل من المطعم أو المتجر أو التطبيق.'), ('Assignment', 'الإسناد', 'It goes to the best courier by location and readiness.', 'يُوجَّه للمندوب الأنسب حسب الموقع والجاهزية.'),
 ('Tracking', 'المتابعة', 'The operations team sees the trip as it happens.', 'فريق العمليات يرى حالة الرحلة أولًا بأول.'), ('Delivery and reporting', 'التسليم والتقرير', 'Each confirmed delivery feeds the performance reports.', 'تأكيد التسليم يغذي تقارير الأداء.')]
GOALS = [('A better delivery environment', 'بيئة توصيل أفضل', 'Raise the standard of delivering parcels, restaurant orders and app orders.', 'رفع مستوى توصيل الطرود وطلبات المطاعم والتطبيقات.'),
 ('A bigger role for logistics companies', 'دور أكبر للشركات اللوجستية', 'From carrying the order to running the whole operation.', 'من نقل الطلب إلى إدارة التشغيل كاملًا.'),
 ('Solutions for new businesses', 'حلول للمشاريع الناشئة', 'Solve the delivery challenges that face new restaurants and online stores.', 'معالجة تحديات التوصيل التي تواجه المطاعم الناشئة والمتاجر الإلكترونية.'),
 ('A better customer experience', 'تجربة أفضل للعميل', 'Make ordering through delivery apps clearer and more reliable.', 'جعل الطلب عبر تطبيقات التوصيل أوضح وأكثر موثوقية.')]
TRAITS = [('Precision', 'الدقة', 'The right order to the right address', 'الطلب الصحيح إلى العنوان الصحيح'), ('Flexibility', 'المرونة', 'We adapt to peak hours and changing demand', 'نتكيّف مع أوقات الذروة وتغيّر الطلب'), ('Speed', 'السرعة', 'Fast response from pickup to delivery', 'استجابة سريعة من الاستلام إلى التسليم')]
SECTORS = [
 ('Restaurants', 'المطاعم', 'Orders pile up at peak hours, and any delay reaches the customer before the food does.', 'تتزاحم الطلبات في أوقات الذروة، وأي تأخير يصل إلى العميل قبل الطعام.', 'Couriers scheduled around your busy hours, with arrival time followed up.', 'مناديب بجدول مبني على أوقات ازدحامك، مع متابعة وقت الوصول.', 1),
 ('Online stores', 'المتاجر الإلكترونية', 'Delivery is the last thing the customer remembers about the store, and the hardest to control.', 'التوصيل آخر ما يتذكره العميل عن المتجر، وأصعب ما يمكن ضبطه.', 'Organised routes from the store to the door, with proof of delivery.', 'مسارات منظمة من المتجر إلى الباب، مع إثبات تسليم.', 2),
 ('Delivery apps', 'تطبيقات التوصيل', 'Growth needs committed couriers whose performance can be measured.', 'النمو يحتاج إلى مناديب ملتزمين يمكن قياس أدائهم.', 'A managed operating crew, with vehicles, shifts and performance under one system.', 'طاقم تشغيل مُدار، بمركباته ومناوباته وأدائه تحت نظام واحد.', 3)]

li = lambda items, cls='card t-white': '\n'.join(f'    <li class="{cls}">{t("h3", a, b)}{t("p", c, d, "mut")}</li>' for a, b, c, d in items)
def head(en, ar, len_, lar): return f'<section class="phead t-black"><div class="wrap">{t("h1", en, ar)}{t("p", len_, lar, "lede")}</div></section>'
def cta(sid='quote'): return f'''<section id="{sid}" class="sec end t-black"><div class="wrap end-in" id="contact"><div>{t("h2", "Let’s plan the right delivery for your business", "لنضع خطة التوصيل المناسبة لمنشأتك")}{t("p", "Share your city and your daily volume, so the quote fits what you need.", "شاركنا مدينتك وحجمك اليومي، ليكون العرض على قدر احتياجك.", "lede")}</div><a class="btn inv" href="/contact/" data-en="Get a quote">اطلب عرض سعر</a></div></section>'''
steps = f'''<ol class="steps">
{chr(10).join(f'    <li><b data-en="{i+1}">{i+1}</b>{t("h3", a, b)}{t("p", c, d, "mut")}</li>' for i, (a, b, c, d) in enumerate(STEPS))}
  </ol>'''
def photo(name, en, ar, w=1200, h=1000, lazy=True, cls=''):
    return f'<img{f" class={chr(34)}{cls}{chr(34)}" if cls else ""} src="/home/img/{name}.webp?v=3" srcset="/home/img/{name}-s.webp?v=3 {w // 2}w, /home/img/{name}.webp?v=3 {w}w" sizes="{"(max-width:1120px) 100vw, 1600px" if name.startswith("hero") else "100vw" if name == "desk" else "(max-width:940px) 94vw, 50vw"}" width="{w}" height="{h}"{" loading=lazy" if lazy else " fetchpriority=high"} alt="{ar}" data-en-alt="{en}">'
PHOTOS = {'box': ('parcels', 'Parcels with OceanRise labels', 'طرود عليها ملصق OceanRise'), 'bag': ('bag', 'Restaurant order bags with the OceanRise sticker', 'أكياس طلبات مطعم عليها ملصق OceanRise'), 'store': ('store', 'Online store shipment ready for pickup', 'شحنة متجر إلكتروني جاهزة للاستلام'), 'car': ('fleet', 'OceanRise cars parked side by side', 'سيارات OceanRise مصطفة')}

BODY = {
'': f'''<section id="start" class="hero t-black"><div class="stage">
  {photo("hero", "OceanRise cars side by side on a night road", "سيارات OceanRise جنبًا إلى جنب على طريق ليلي", 1760, 990, False, "for-ar")}{photo("hero-en", "OceanRise cars side by side on a night road", "سيارات OceanRise جنبًا إلى جنب على طريق ليلي", 1760, 990, True, "for-en")}
  <div class="hero-text">
    <h1>{t("span", "Professional delivery", "توصيل يُدار باحتراف")} {t("span", "measured by data", "ويُقاس بالأرقام")}</h1>
    {t("p", "OceanRise runs delivery for restaurants, online stores and delivery apps, with trained couriers, monitored vehicles and its own technology.", "تتولى OceanRise تشغيل التوصيل للمطاعم والمتاجر الإلكترونية وتطبيقات التوصيل، بمناديب مدرَّبين ومركبات تحت المتابعة وأنظمة تقنية خاصة بها.", "lede")}
    <p class="acts"><a class="btn inv" href="/contact/" data-en="Get a quote">اطلب عرض سعر</a><a class="btn ghost" href="/solutions/" data-en="Our technology">حلولنا التقنية</a></p>
  </div>
  <div class="call c-a">{t("h2 data-small", "Vehicles under supervision", "مركبات تحت المتابعة")}{t("p", "A photo inspection at every handover, with time and location.", "فحص مصوّر عند كل تسليم واستلام، موثّق بالوقت والموقع.")}</div>
  <div class="call c-b">{t("h2 data-small", "Couriers with a measured standard", "مناديب بمعيار أداء واضح")}{t("p", "Acceptance, arrival time and commitment, in one report for each courier.", "القبول ووقت الوصول والالتزام، في تقرير واحد لكل مندوب.")}</div>
</div></section>

<section id="services" class="sec t-white"><div class="wrap">
  {t("h2", "Our delivery services", "خدمات التوصيل التي نديرها")}
  <ul class="cards four">
{chr(10).join(f'    <li{" id=\"fleet\"" if i == 3 else ""}><a class="card t-white" href="/contact/?service={i}">{IC[k]}{t("h3", a, b)}{t("p", c, d, "mut")}{GO}</a></li>' for i, (k, a, b, c, d, _) in enumerate(SERVICES))}
  </ul>
</div></section>

<section id="system" class="sec trip t-soft"><div class="wrap">
  {t("h2", "The order’s journey with us", "رحلة الطلب معنا")}
</div>
  <div class="journey"><div class="wrap">{"".join(f'<img class="go-{d} at-{n}" src="/home/img/car-{d}.webp?v=2" width="640" height="398" alt="" loading="lazy">' for d in ("left", "right") for n in (1, 2))}
  {steps}</div></div>
</section>

<section id="mascot" class="t-black split">
  {photo("desk", "Operations board and courier app, illustrative screens", "لوحة العمليات وتطبيق المندوب، شاشات توضيحية", 1500, 1000)}
  <div class="split-text">{t("h2", "An operations team behind every trip", "فريق عمليات خلف كل رحلة")}{t("p", "Couriers appear on the map during the shift, alerts arrive early, and performance data turns into guidance that helps each courier improve.", "يظهر المندوب على الخريطة خلال مناوبته، وتصل التنبيهات مبكرًا، وتتحول بيانات الأداء إلى توجيه يساعد كل مندوب على التحسن.", "lede")}<p class="more"><a href="/solutions/" data-en="Explore our technology">اطّلع على حلولنا التقنية</a></p></div>
</section>

{cta()}''',

'about': f'''{head("Your logistics operating partner", "شريكك في التشغيل اللوجستي", "OceanRise supports restaurants, online stores and delivery apps with operations, vehicles, couriers and technology under one management.", "تدعم OceanRise المطاعم والمتاجر الإلكترونية وتطبيقات التوصيل بالتشغيل والمركبات والمناديب والتقنية تحت إدارة واحدة.")}
<section class="sec t-white"><div class="wrap two">
  <div class="card t-soft">{t("h2", "Our vision", "رؤيتنا")}{t("p", "To be the operating system that delivery in the Kingdom relies on.", "أن نكون المنظومة التشغيلية التي يعتمد عليها التوصيل في المملكة.", "lede")}</div>
  <div class="card t-soft">{t("h2", "Our mission", "رسالتنا")}{t("p", "To give restaurants, stores and apps delivery they can rely on, through organised operations and systems that measure performance and develop it.", "أن نمنح المطاعم والمتاجر والتطبيقات توصيلًا يُعتمد عليه، بتشغيل منظم وأنظمة تقيس الأداء وتطوّره.", "lede")}</div>
</div></section>
<section class="sec t-soft"><div class="wrap goals">
  {t("h2", "Our goals", "أهدافنا")}
  <ul>
{li(GOALS)}
  </ul>
</div></section>
<section class="sec t-white"><div class="wrap why-in">
  <div class="mark card t-soft"><img src="/home/img/pin.webp" width="888" height="1239" loading="lazy" alt="شعار OceanRise وهويته القط" data-en-alt="OceanRise logo and its cat"></div>
  <div>{t("h2", "Why a cat?", "لماذا القط؟")}{t("p", "Because it knows its way and reaches its target lightly. We take from it three qualities that guide our work.", "لأنه يعرف طريقه ويصل إلى هدفه بخفة. نقتبس منه ثلاث صفات توجّه عملنا.", "lede")}
    <ul class="traits">
{chr(10).join(f'      <li>{t("b", a, b)}{t("span", c, d)}</li>' for a, b, c, d in TRAITS)}
    </ul></div>
</div></section>
{cta()}''',

'services': f'''{head("Delivery services for every business", "خدمات توصيل تناسب كل نشاط", "Request one service, or leave the whole delivery operation to us.", "اطلب خدمة واحدة، أو اترك لنا إدارة التوصيل كاملة.")}
<section class="sec t-white"><div class="wrap"><ul class="srv">
{chr(10).join(f'    <li>{photo(*PHOTOS[k])}<div>{t("h2", a, b)}{t("p", c, d, "lede")}<ul class="ticks">{"".join(t("li", x, y) for x, y in inc)}</ul><p class="more"><a href="/contact/?service={i}" data-en="Request this service">اطلب هذه الخدمة</a></p></div></li>' for i, (k, a, b, c, d, inc) in enumerate(SERVICES))}
</ul></div></section>
{cta()}''',

'solutions': f'''{head("Technology that manages daily operations", "تقنية تدير التشغيل اليومي", "Our systems were built around the courier’s real day, from starting the shift to handing over the vehicle.", "بنينا أنظمتنا حول يوم المندوب الفعلي، من بدء المناوبة حتى تسليم المركبة.")}
<section class="t-black band">{photo("desk", "Operations board and courier app, illustrative screens", "لوحة العمليات وتطبيق المندوب، شاشات توضيحية", 1500, 1000)}</section>
<section class="sec t-white"><div class="wrap">
  {t("h2", "What our system includes", "ما الذي تشمله أنظمتنا")}
  <ul class="cards">
{li(SYSTEM)}
  </ul>
</div></section>
<section class="sec t-soft"><div class="wrap perf-in">
  <div>{t("h2", "Performance we measure, couriers who grow", "أداء يُقاس، ومندوب يتطوّر")}
  <ol class="perf">
{li(PERF, "")}
  </ol></div>
  <div class="report card t-black">
    <div class="r-top"><span class="face"><img src="/home/img/pin-s.webp" width="222" height="310" alt=""></span><p>{t("b", "Courier performance report", "تقرير أداء مندوب")}{t("small", "Sample for illustration", "نموذج توضيحي")}</p></div>
    <ul>
{chr(10).join(f'      <li>{t("span", a, b)}{t("em", d, e)}<i class="bar10" style="--n:{n}"></i></li>' for a, b, n, d, e in (("Acceptance rate", "نسبة القبول", 9, "Excellent", "ممتاز"), ("Arrival time", "وقت الوصول", 8, "Very good", "جيد جدًا"), ("Commitment to the shift", "الالتزام بالمناوبة", 6, "Needs work", "يحتاج تحسينًا")))}
    </ul>
    <p class="note">{t("b", "Guidance for the courier", "توجيه للمندوب")}{t("span", "Start your shift on time to be ready before the peak.", "ابدأ مناوبتك في وقتها لتكون جاهزًا قبل الذروة.")}</p>
  </div>
</div></section>
{cta()}''',

'sectors': f'''{head("Solutions that fit your sector", "حلول تناسب طبيعة قطاعك", "We understand the challenge first, then set the operation that solves it.", "نفهم التحدي أولًا، ثم نضع التشغيل الذي يعالجه.")}
<section class="sec t-white"><div class="wrap"><ul class="rows">
{chr(10).join(f'    <li class="card t-white">{t("h2", a, b)}<div class="pair"><div>{t("h3", "The challenge", "التحدي")}{t("p", c, d, "mut")}</div><div>{t("h3", "How we serve it", "كيف نخدمه")}{t("p", e, f, "mut")}<p class="more"><a href="/contact/?service={n}" data-en="Get a quote">اطلب عرض سعر</a></p></div></div></li>' for a, b, c, d, e, f, n in SECTORS)}
</ul></div></section>
{cta()}''',

'partnerships': f'''{head("Partnerships that grow with us", "شراكات تنمو معنا", "We work with businesses that want delivery to be a strength, and we welcome cooperation and commercial offers.", "نعمل مع المنشآت التي تريد التوصيل نقطة قوة، ونرحب بطلبات التعاون والعروض التجارية.")}
<section class="sec t-white"><div class="wrap two">
  <div class="card t-soft">{t("h2", "Cooperation requests", "طلبات التعاون")}{t("p", "For delivery platforms, technology companies and fleet owners who want to work with us.", "لمنصات التوصيل وشركات التقنية وأصحاب الأساطيل الراغبين في العمل معنا.", "lede")}<p class="more"><a href="/contact/?service=4" data-en="Send a cooperation request">أرسل طلب تعاون</a></p></div>
  <div class="card t-soft">{t("h2", "Commercial offers", "العروض التجارية")}{t("p", "For restaurants, stores and businesses that need an operating offer built on their volume.", "للمطاعم والمتاجر والمنشآت التي تحتاج إلى عرض تشغيلي مبني على حجمها.", "lede")}<p class="more"><a href="/contact/" data-en="Request a commercial offer">اطلب عرضًا تجاريًا</a></p></div>
</div></section>
<section id="partners" class="sec t-soft" hidden><div class="wrap">{t("h2", "Our partners", "شركاؤنا")}<ul class="logos" id="logos"></ul></div></section>''',

'contact': f'''{head("Contact us", "تواصل معنا", "Share your city and your daily volume, so the quote fits what you need.", "شاركنا مدينتك وحجمك اليومي، ليكون العرض على قدر احتياجك.")}
<section id="quote" class="sec t-soft"><div class="wrap quote-in">
  <div class="ask card t-black" id="contact">{t("h2", "Company details", "بيانات الشركة")}<dl class="lines" id="contactList"></dl></div>
  <div class="panel card t-white">
{old}
  </div>
</div></section>''',
}
DESC = {'': 'تشغيل التوصيل للمطاعم والمتاجر الإلكترونية وتطبيقات التوصيل، بمناديب مدرَّبين وأنظمة تقيس الأداء.', 'about': 'رؤية OceanRise ورسالتها وأهدافها وهويتها.', 'services': 'توصيل الطرود والمطاعم والتجارة الإلكترونية وإدارة الأساطيل.', 'solutions': 'تطبيق المندوب ولوحة العمليات والتنبيهات التلقائية وتحليل الأداء.', 'sectors': 'كيف نخدم المطاعم والمتاجر الإلكترونية وتطبيقات التوصيل.', 'partnerships': 'طلبات التعاون والعروض التجارية.', 'contact': 'بيانات OceanRise ونموذج طلب عرض السعر.'}

# All Arabic text is drawn, like the logo: home/drawn.json holds the outline of each word, by weight. The typeface files are not in the site.
# The real text stays in the page for search engines and screen readers. A word that is not drawn yet shows its sentence as normal text.
DRAWN = json.load(open('home/drawn.json', encoding='utf8')); FACE = os.environ.get('FACE', 'bold'); MISSING = set()
MESSAGES = {'bold': ['طلبك جاهز في بريدك', 'افتح البريد', 'انسخ الطلب', 'تعديل', 'تم النسخ', 'تعذّر النسخ', EMAIL, CR], 'medium': ['فضلًا اكتب الاسم ورقم الجوال.'],
            'regular': ['السجل التجاري', 'الهاتف وواتساب', 'البريد الإلكتروني', 'المقر', 'ترخيص النقل الخفيف', 'اضغط إرسال في برنامج البريد ليصلنا طلبك. إذا لم يفتح البريد، انسخ الطلب وأرسله إلى']}   # shown by site.js
def draw(text, face, used):
    out = []
    for w in text.split():
        d = DRAWN[face].get(w)
        if not d: MISSING.add((face, w)); return None
        i = f'{face[0]}{d["i"]}'; used[i] = d['d']
        out.append(f'<svg viewBox="0 {-d["a"]} {d["w"]} {d["h"]}" style="width:{d["w"] / 1000:.3f}em"><use href="#{i}"/></svg>')
    return ' '.join(out)
def words(text, faces, used):
    art = [(f, draw(text, f, used)) for f in faces]
    if not all(a for _, a in art): return text
    return f'<span class="sr">{text}</span>' + ''.join(f'<span class="w{" w-" + f if len(art) > 1 else ""}" aria-hidden="true">{a}</span>' for f, a in art)
def ink(html):
    used = {}; menu = (html.find('<nav id="menu"'), html.find('</nav>')); big = [m.span() for m in re.finditer(r'<(h[12])(?! data-small)[^>]*>.*?</\1>', html, re.S)]; h3 = [m.span() for m in re.finditer(r'<(h[123])[^>]*>.*?</\1>', html, re.S)]
    def one(m):
        tag, attrs, text = m[1], m[2], m[3]; at = m.start(); before = html[max(0, at - 90):at]; inside = lambda spans: any(a <= at < b for a, b in spans)
        if inside(big): faces = ['serif', 'bold'] if FACE == 'both' else [FACE]
        elif inside(h3) or tag in ('b', 'button') or 'btn' in attrs or before.endswith('<p class="more">'): faces = ['bold']
        elif tag == 'legend' or re.search(r'<label[^>]*>(<input[^>]*>)?$', before) or menu[0] < at < menu[1]: faces = ['medium']
        else: faces = ['regular']
        return f'<{tag}{attrs}>{words(text, faces, used)}</'
    out = re.sub(r'<(\w+)([^>]*\sdata-en="[^"]*"[^>]*)>([^<]+)</', one, html)
    if 'id="form"' in html: out = out.replace('</main>', '\n'.join(f'<template data-ink="{x}">{words(x, [f], used)}</template>' for f, xs in MESSAGES.items() for x in xs) + '\n</main>', 1)
    out = out.replace('</main>', ''.join(f'<template data-ink="{x}">{words(x, ["medium"], used)}</template>' for x in ('English', 'العربية')) + '\n</main>', 1)
    out = re.sub(r'(class="lang[^>]*>)English<', lambda m: m[1] + words('English', ['medium'], used) + '<', out)
    return re.sub(r'(<body[^>]*>)', lambda m: m[1] + '\n<svg class="ink" width="0" height="0" aria-hidden="true"><defs>' + ''.join(f'<path id="{i}" d="{d}"/>' for i, d in used.items()) + '</defs></svg>', out, count=1)

def page(slug, en, ar): return ink(raw(slug, en, ar))
def raw(slug, en, ar):
    title = 'OceanRise · توصيل يُدار باحتراف' if not slug else f'{ar} · OceanRise'; en_t = 'OceanRise · Delivery operations and technology' if not slug else f'{en} · OceanRise'
    url = f'{SITE}/{slug + "/" if slug else ""}'
    nav = '\n'.join(f'    <a href="/{s + "/" if s else ""}"{" aria-current=\"page\"" if s == slug else ""} data-en="{e}">{a}</a>' for s, e, a in PAGES)
    foot = ''.join(f'<a href="/{s + "/" if s else ""}" data-en="{e}">{a}</a>' for s, e, a in PAGES)
    return f'''<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'; upgrade-insecure-requests">
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title data-title-en="{en_t}">{title}</title>
<meta name="description" content="{DESC[slug]}">
<meta name="theme-color" content="#0A0F13">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{DESC[slug]}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}/home/img/og.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/home/img/icon.png">
<link rel="stylesheet" href="/home/brand.css?v={V}">
<link rel="stylesheet" href="/home/style.css?v={V}">
</head>
<body>
<a class="skip" href="#main" data-en="Skip to content">انتقل إلى المحتوى</a>
<header id="top" class="bar t-black"><div class="wrap bar-in">
  <a class="brand" href="/" aria-label="Ocean Rise 3PL Logistics"><img src="/home/img/logo-light.webp" width="501" height="118" alt="Ocean Rise 3PL Logistics"></a>
  <nav id="menu" aria-label="القائمة الرئيسية">
{nav}
    <a class="lang lang-m" href="#en" lang="en">English</a>
  </nav>
  <a class="lang" href="#en" lang="en">English</a>
  <a class="btn inv small" href="/contact/" data-en="Get a quote">اطلب عرض سعر</a>
  <button class="burger" id="burger" type="button" aria-expanded="false" aria-controls="menu" aria-label="القائمة"><i></i><i></i></button>
</div></header>
<main id="main">
{BODY[slug]}
</main>
<footer class="t-white"><div class="wrap foot"><img src="/home/img/logo-dark.webp" width="721" height="160" alt="Ocean Rise 3PL Logistics" loading="lazy"><p class="tiles">{foot}</p><p class="tiles info"><a href="mailto:{EMAIL}" dir="ltr" data-en="{EMAIL}">{EMAIL}</a><span data-en="Commercial registration {CR}">السجل التجاري {CR}</span></p></div></footer>
<script src="/home/site.js?v={V}"></script>
</body>
</html>
'''
if __name__ == '__main__':
    for slug, en, ar in PAGES:
        if slug: os.makedirs(slug, exist_ok=True)
        open(os.path.join(slug, 'index.html'), 'w', encoding='utf8').write(page(slug, en, ar))
