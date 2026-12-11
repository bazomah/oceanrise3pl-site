"""Checks for app/dashbord/tracking (fake data, nothing real is touched) + the one dashboard menu button."""
import json, sys, threading, http.server, functools, time, os
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
PORT = 8098
BASE = f'http://localhost:{PORT}/app/dashbord/tracking/'
MOCK = open(os.path.join(HERE, 'mock-tracking.js')).read()
JPG = open(os.path.join(HERE, 'car.jpg'), 'rb').read()
SHOTS = os.environ.get('SHOTS', '/tmp/trk')
os.makedirs(SHOTS, exist_ok=True)
results = []

def serve():
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT))
    threading.Thread(target=srv.serve_forever, daemon=True).start(); return srv

def check(name, cond, extra=''):
    results.append((name, bool(cond))); print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''))

def page_for(b, cfg, lang='ar', theme='dark', size=(1440, 900)):
    ctx = b.new_context(viewport={'width': size[0], 'height': size[1]}, locale='ar-SA')
    pg = ctx.new_page(); errs = []
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.add_init_script(f"try{{localStorage.setItem('or5_lang','{lang}');localStorage.setItem('or5_theme','{theme}')}}catch(e){{}}")
    pg.add_init_script('window.__MOCK = ' + json.dumps(cfg) + ';')
    pg.add_init_script(MOCK)
    pg.route('https://fonts.googleapis.com/**', lambda r: r.abort()); pg.route('https://fonts.gstatic.com/**', lambda r: r.abort())
    pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(status=200, content_type='text/css' if r.request.url.endswith('.css') else 'application/javascript', body=''))
    pg.route('https://cvldaddhjgaaqkacdfpe.supabase.co/storage/**', lambda r: r.fulfill(status=200, content_type='image/jpeg', body=JPG))
    return ctx, pg, errs

def real(errs): return [e for e in errs if 'integrity' not in e and 'fonts.g' not in e and 'net::' not in e and 'ERR_FAILED' not in e]

def wait(pg, expr, timeout=8000):
    end = time.time() + timeout / 1000
    while time.time() < end:
        if pg.evaluate(expr): return True
        pg.wait_for_timeout(100)
    raise TimeoutError(expr)

srv = serve()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME') or None)

    ctx, pg, errs = page_for(b, {'noSession': True}); pg.goto(BASE); pg.wait_for_selector('.gate')
    check('no sign-in: asks to sign in to the dashboard first', 'سجّل دخولك إلى لوحة الإدارة' in pg.inner_text('.gate'))
    pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); pg.wait_for_timeout(300)
    check('no sign-in: returning to the tab loads nothing and throws nothing', not real(errs) and not [c for c in pg.evaluate('window.__calls') if 'table' in c], ' | '.join(errs[:2])); ctx.close()
    ctx, pg, errs = page_for(b, {'noAccess': True}); pg.goto(BASE); pg.wait_for_selector('.gate')
    check('no ops/fleet access: refused, nothing loaded', 'ليست لديك صلاحية' in pg.inner_text('.gate') and not [c for c in pg.evaluate('window.__calls') if 'table' in c]); ctx.close()

    ctx, pg, errs = page_for(b, {})
    pg.goto(BASE); pg.wait_for_selector('#active .slist'); pg.wait_for_timeout(300)
    k = pg.inner_text('#kpis')
    check('KPIs: 3 on shift, 1 live, 1 late, 1 location off', [x.split('\n')[0] for x in pg.locator('.kpi').all_inner_texts()] == ['3', '1', '1', '1'], k)
    al = pg.inner_text('#alerts').replace('\u2068', '').replace('\u2069', '')
    check('alert: location switched off (red)', 'فهد القحطاني: عُطِّلت خدمة الموقع أثناء المناوبة' in al and pg.locator('#alerts li.off').count() >= 1)
    check('alert: no location for 14 min (yellow = app closed / no signal)', 'سالم العتيبي: لم يصل الموقع منذ 14 دقيقة' in al and pg.locator('#alerts li.stale').count() == 2, al)
    check('alert: Android phone not ready for background tracking, with what is missing', 'جوال سالم العتيبي غير جاهز للتتبع بالخلفية (توفير البطارية)' in al, al)
    check("today's switch-off / back-on events listed", 'عطّل' in al and 'أعاد' in al)
    act = pg.inner_text('#active')
    check('list: how each courier sends location (app ready / app missing battery / browser)', 'تطبيق أندرويد · جاهز للتتبع بالخلفية' in act and 'تطبيق أندرويد · ناقص: توفير البطارية' in act and 'من المتصفح' in act, act)
    check('running shifts list: names, vehicles, status, test tag', all(x in act for x in ['مندوب المناديب', 'هيونداي i10 · ص 1', 'محدّث', 'متأخر', 'خدمة الموقع معطّلة في الجوال', 'تجريبي']))
    check('map: one pin per courier with name, coloured by state', pg.locator('#map .pin').count() == 3 and pg.locator('#map .pin.fresh').count() == 1 and pg.locator('#map .pin.off').count() == 1 and 'سالم العتيبي' in pg.inner_text('#map'))
    check('map fitted to the couriers on first load', pg.evaluate('window.__L.fits') >= 1)
    pg.screenshot(path=f'{SHOTS}/1-live-ar-dark.png')
    # details
    pg.click('#active button[data-id="sh-1"]'); pg.wait_for_selector('.panel .cmp'); pg.wait_for_timeout(500)
    pn = pg.inner_text('.panel')
    check('details: facts (start, running, duration, points)', 'جارية' in pn and '3 س 5 د' in pn and 'نقطة' in pn, pn[:200])
    check('details: route drawn as a line', pg.evaluate('window.__L.polylines') == 1)
    tl = pg.inner_text('.tl')
    check('timeline: start, location off, back on, and a 15-min gap', 'بدء المناوبة' in tl and 'تعطيل خدمة الموقع' in tl and 'إعادة تشغيل خدمة الموقع' in tl and 'انقطاع التحديث 15 دقيقة' in tl, tl)
    check('photos: start images shown side by side with end, signed links only for kept photos', pg.locator('.cmp img').count() == 3 and pg.evaluate("window.__calls.filter(c=>c.signed).pop().signed") == 3)
    check('a deleted photo says "deleted after 7 days"; end photos "not taken yet"', 'حُذفت تلقائيًا بعد 7 أيام' in pn and pn.count('لم تُلتقط بعد') == 4)
    wait(pg, "[...document.querySelectorAll('.cmp img')].every(i => i.complete && i.naturalWidth > 0)")
    check('photo captions: time, coordinates, size', '24.71000, 46.67000' in pn and '801 KB' in pn, pn[-300:])
    pg.screenshot(path=f'{SHOTS}/2-details.png')
    # photo viewer: zoom, move, next, compare
    pg.click('.cmp button.ph'); pg.wait_for_selector('.pv .pv-pane img')
    wait(pg, "document.querySelector('.pv-pane img').naturalWidth > 0")
    zt = lambda: pg.inner_text('.pv-z')
    tr = lambda: pg.evaluate("[...document.querySelectorAll('.pv-pane img')].map(i => i.style.transform)")
    check('viewer opens on the photo at 100%', pg.is_visible('.pv') and zt() == '100%' and 'الأمامية · البداية' in pg.inner_text('.pv-title'), zt())
    pg.click('[data-pv="in"]'); check('+ zooms in (150%)', zt() == '150%', zt())
    box = pg.locator('.pv-pane').bounding_box()
    pg.mouse.move(box['x'] + box['width'] * 0.3, box['y'] + box['height'] * 0.4); pg.mouse.wheel(0, -400); pg.wait_for_timeout(100)
    z1 = int(zt().rstrip('%')); check('mouse wheel zooms at the cursor', z1 > 150, zt())
    t0 = tr()[0]; pg.mouse.down(); pg.mouse.move(box['x'] + box['width'] * 0.3 + 120, box['y'] + box['height'] * 0.4 + 60, steps=5); pg.mouse.up()
    check('dragging moves the zoomed photo', tr()[0] != t0)
    for _ in range(12): pg.click('[data-pv="in"]')
    check('zoom stops at 800% (photo detail, no endless blur)', zt() == '800%', zt())
    pg.click('[data-pv="fit"]'); check('"Fit" returns to 100%', zt() == '100%')
    pg.dblclick('.pv-pane', position={'x': 200, 'y': 150}); check('double click zooms to 250%', zt() == '250%', zt())
    pg.screenshot(path=f'{SHOTS}/5-viewer-zoom.png')
    pg.click('[data-pv="next"]'); pg.wait_for_timeout(150)
    check('next photo, back to 100%', 'اليمنى · البداية' in pg.inner_text('.pv-title') and zt() == '100%', pg.inner_text('.pv-title'))
    check('no compare button when the end photos are not taken yet', pg.locator('[data-pv="cmp"]').count() == 0)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
    check('Escape closes the viewer and keeps the shift details open', pg.locator('.pv').count() == 0 and not pg.is_hidden('#drawer'))
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    check('second Escape closes the details', pg.is_hidden('#drawer'))
    # history
    pg.click('[data-tab="history"]'); pg.wait_for_selector('#hlist table'); pg.wait_for_timeout(200)
    check('history: last 7 days lists 4 shifts', pg.locator('#hlist tbody tr').count() == 4)
    pg.select_option('select[name=status]', 'ended'); pg.click('#hform button[type=submit]'); pg.wait_for_timeout(300)
    check('history filter by status = ended', pg.locator('#hlist tbody tr').count() == 1 and 'سالم العتيبي' in pg.inner_text('#hlist'))
    pg.select_option('select[name=status]', ''); pg.select_option('select[name=emp]', 'E-001'); pg.click('#hform button[type=submit]'); pg.wait_for_timeout(300)
    check('history filter by courier', pg.locator('#hlist tbody tr').count() == 1 and 'مندوب المناديب' in pg.inner_text('#hlist'))
    pg.screenshot(path=f'{SHOTS}/3-history.png')
    pg.click('#hlist tbody tr'); pg.wait_for_selector('.panel .cmp')
    check('history row opens the same details', 'مسار المناوبة' in pg.inner_text('.panel'))
    pg.click('.panel [data-act=close]'); pg.wait_for_timeout(200)
    pg.select_option('select[name=emp]', ''); pg.select_option('select[name=status]', 'ended'); pg.click('#hform button[type=submit]'); pg.wait_for_timeout(300)
    pg.click('#hlist tbody tr'); pg.wait_for_selector('.panel .tl'); pg.wait_for_timeout(300)
    pn = pg.inner_text('.panel')
    check('a shift closed by the 11-hour limit: 11 h long and the timeline says it closed automatically', '11 س' in pn and 'أُغلقت تلقائياً بعد 11 ساعة' in pg.inner_text('.tl') and pg.locator('.tl li.auto').count() == 1, pn[:300])
    # hotspots tab
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    pg.click('[data-tab="hot"]'); pg.wait_for_selector('#spots .slist'); pg.wait_for_timeout(200)
    sp = pg.inner_text('#spots'); cv = pg.inner_text('#cov'); hd = pg.inner_text('#hothead')
    circ = pg.evaluate('window.__L.circles')
    check('hotspots: three spots on the map, coloured strong / medium / little data (dashed)', len(circ) == 3 and [c['color'] for c in circ] == ['#22c55e', '#f5b301', '#7c8a9a'] and circ[2]['dash'] and not circ[0]['dash'], json.dumps(circ))
    check('hotspots list: level, stops at this time, couriers, days, orders per hour', 'قوية' in sp and 'متوسطة' in sp and 'بيانات قليلة' in sp and '12 وقفة في هذا الوقت · 3 مندوب · 9 يوم' in sp and '2.4 طلب/ساعة' in sp, sp)
    check('header: stops in 28 days and last update', '27 وقفة خلال 28 يوماً' in hd and 'آخر تحديث للنقاط' in hd, hd)
    check('coverage: weakest courier first with share of locations near strong spots', cv.index('سالم العتيبي') < cv.index('مندوب المناديب') and '10٪ من 300 موقع' in cv, cv)
    check('time "now" asks the server for the current time band, real shifts only', pg.evaluate("window.__calls.filter(c => c.rpc === 'hotspots_staff').pop().args") == {'p_band': None, 'p_test': False})
    pg.select_option('#hotform select[name=band]', 'dinner'); pg.wait_for_timeout(300)
    pg.check('#hotform input[name=test]'); pg.wait_for_timeout(300)
    check('changing time and "include test shifts" reloads with those settings', pg.evaluate("window.__calls.filter(c => c.rpc === 'hotspots_staff').pop().args") == {'p_band': 'dinner', 'p_test': True})
    check('test hotspot tagged "تجربة"', 'تجربة' in pg.inner_text('#spots') and len(pg.evaluate('window.__L.circles')) == 3 + 3 + 4)
    pg.screenshot(path=f'{SHOTS}/7-hotspots.png')
    pg.click('#spots button[data-act=spot]')
    check('read only: the page never writes', all(('table' in c or 'rpc' in c or 'signed' in c) for c in pg.evaluate('window.__calls')))
    check('no console errors', not real(errs), ' | '.join(real(errs)[:3]))
    ctx.close()

    ctx, pg, errs = page_for(b, {'endPhotos': True})
    pg.goto(BASE); pg.wait_for_selector('#active .slist'); pg.click('#active button[data-id="sh-1"]'); pg.wait_for_selector('.panel .cmp')
    pg.click('.cmp button.ph'); pg.wait_for_selector('[data-pv="cmp"]'); pg.click('[data-pv="cmp"]'); pg.wait_for_selector('.pv-stage.two')
    wait(pg, "[...document.querySelectorAll('.pv-pane img')].every(i => i.naturalWidth > 0)")
    check('compare: start and end of the same side side by side', pg.locator('.pv-pane').count() == 2 and 'Front' not in pg.inner_text('.pv-title') and 'الجهة الأمامية: البداية والنهاية' in pg.inner_text('.pv-title'), pg.inner_text('.pv-title'))
    pg.click('[data-pv="in"]'); pg.click('[data-pv="in"]')
    tr2 = pg.evaluate("[...document.querySelectorAll('.pv-pane img')].map(i => i.style.transform)")
    check('compare: both photos zoom and move together', len(tr2) == 2 and tr2[0] == tr2[1] and 'scale(2.25)' in tr2[0], str(tr2))
    pg.screenshot(path=f'{SHOTS}/6-viewer-compare.png')
    check('no console errors (viewer)', not real(errs), ' | '.join(real(errs)[:3]))
    ctx.close()

    ctx, pg, errs = page_for(b, {}, lang='en', theme='light', size=(390, 844))
    pg.goto(BASE); pg.wait_for_selector('#active .slist'); pg.wait_for_timeout(300)
    check('English + light theme + phone width', pg.evaluate('document.documentElement.dir') == 'ltr' and 'Running shifts' in pg.inner_text('#main') and pg.evaluate("document.documentElement.dataset.theme") == 'light')
    pg.screenshot(path=f'{SHOTS}/4-phone-en-light.png', full_page=True)
    ctx.close()

    ctx, pg, errs = page_for(b, {'fail': True}); pg.goto(BASE); pg.wait_for_selector('#stamp'); pg.wait_for_timeout(500)
    check('connection problem is shown, page stays usable', 'تعذّر تحميل البيانات' in pg.inner_text('#stamp')); ctx.close()

    # the dashboard menu button
    ctx = b.new_context(viewport={'width': 1300, 'height': 800}); pg = ctx.new_page(); derr = []
    pg.on('pageerror', lambda e: derr.append(str(e)))
    pg.route('https://fonts.googleapis.com/**', lambda r: r.abort()); pg.route('https://fonts.gstatic.com/**', lambda r: r.abort())
    pg.route('https://cdn.jsdelivr.net/**', lambda r: r.abort()); pg.route('https://cdn.sheetjs.com/**', lambda r: r.abort())
    pg.goto(f'http://localhost:{PORT}/app/dashbord/'); pg.wait_for_timeout(1500)
    res = pg.evaluate("""() => { const out = {};
      out.before = !!document.querySelector('#nav [data-act=openTracking]');
      SRV.on = true; DB.users.forEach(u => { if (u.role === 'ops_supervisor' || u.role === 'courier') {} });
      const pick = r => { const u = DB.users.find(x => x.role === r) || { id: 'T-' + r, role: r, status: 'active', name: r }; if (!DB.users.includes(u)) DB.users.push(u); CUR = u.id; applyShell(); return !!document.querySelector('#nav [data-act=openTracking]'); };
      out.ceo = pick('ceo'); out.ops = pick('ops_manager'); out.fleet = pick('fleet_manager'); out.hr = pick('hr_manager'); out.courier = pick('courier'); out.fin = pick('finance_manager');
      SRV.on = false; return out; }""")
    check('dashboard: tracking button hidden when not signed in to the server', res['before'] is False, str(res))
    check('dashboard: button for CEO / ops / fleet, not for HR / finance / courier', res['ceo'] and res['ops'] and res['fleet'] and not res['hr'] and not res['fin'] and not res['courier'], str(res))
    check('dashboard: no script errors after the change', not derr, ' | '.join(derr[:2]))
    ctx.close()
    b.close()
srv.shutdown()
n = sum(1 for r in results if r[1]); print(f'\n{n}/{len(results)} checks passed'); sys.exit(0 if n == len(results) else 1)
