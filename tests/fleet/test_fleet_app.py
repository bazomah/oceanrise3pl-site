"""Fleet app phase 1 in the mobile app, against the mocked Supabase (no real data is touched):
the courier's fault report, and the maintenance technician's pages."""
import json, sys, threading, http.server, functools, time, os, io
from playwright.sync_api import sync_playwright
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PORT = 8101
BASE = f'http://localhost:{PORT}/app/courier-v2/'
MOCK = open(os.path.join(ROOT, 'tests', 'courier-v2', 'mock-supabase.js')).read()
results = []

def jpeg(color):
    b = io.BytesIO(); Image.new('RGB', (1600, 1200), color).save(b, 'JPEG', quality=80); return b.getvalue()
IMG = {k: {'name': k + '.jpg', 'mimeType': 'image/jpeg', 'buffer': jpeg(c)} for k, c in [('front', (200, 30, 30)), ('back', (30, 200, 30)), ('right', (30, 30, 200)), ('left', (200, 200, 30)), ('x', (90, 90, 90))]}

def serve():
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    http.server.ThreadingHTTPServer.allow_reuse_address = True
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv

def check(name, cond, extra=''):
    results.append((name, bool(cond), extra))
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''))

def new_page(browser, cfg, locale='ar-SA', geo=True):
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, locale=locale, permissions=['geolocation'] if geo else [],
                              geolocation={'latitude': 24.7136, 'longitude': 46.6753, 'accuracy': 15}, service_workers='block')
    page = ctx.new_page()
    errors = []
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
    page.add_init_script('window.__MOCK = ' + json.dumps(cfg) + ';')
    if not geo:
        page.add_init_script("navigator.geolocation.getCurrentPosition = (s, e) => setTimeout(() => e({ code: 1 }), 50);")
    page.add_init_script(MOCK)
    page.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    page.route('https://fonts.gstatic.com/**', lambda r: r.abort())
    return ctx, page, errors

def wait_js(page, expr, timeout=8000):
    end = time.time() + timeout / 1000
    while time.time() < end:
        if page.evaluate(expr): return True
        page.wait_for_timeout(100)
    raise TimeoutError(expr)

def rpcs(page, name):
    return [x for x in page.evaluate('window.__calls') if x['kind'] == 'rpc' and x.get('name') == name]

def real_errors(errs):
    return [e for e in errs if 'fonts.g' not in e and 'net::' not in e and 'ERR_FAILED' not in e]

def sheet_text(page):
    return page.evaluate("(document.getElementById('sheet') || {}).innerText || ''")

COURIER = {'signedIn': True, 'backendReady': True, 'fleetReady': True}
TECH_PROFILE = {'id': 'u-tech', 'name': 'فني تجريبي', 'role': 'technician', 'status': 'active', 'emp_id': 'M-901', 'username': 'm-901', 'must_change': False}
now = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
QUEUE = [
    {'id': 'M-050', 'kind': 'mechanical', 'cat': 'brakes', 'issue': 'صوت في الفرامل', 'rank': 3, 'status': 'open', 'stage': 'new', 'vehicleId': 'TV-01', 'plate': 'TEST 123',
     'opened': '2026-12-17', 'reportedAt': '2026-12-17T08:00:00Z', 'by': 'سالم', 'byUser': 'u-9', 'courier': {'name': 'سالم', 'phone': '0500000001'}, 'vehicle': {'id': 'TV-01', 'type': 'هايلكس', 'plate': 'TEST 123'}},
    {'id': 'M-051', 'kind': 'breakdown', 'cat': 'battery', 'issue': 'المركبة لا تعمل', 'rank': 2, 'status': 'open', 'stage': 'new', 'vehicleId': 'TV-01', 'plate': 'TEST 123',
     'opened': '2026-12-18', 'reportedAt': now, 'by': 'فهد', 'byUser': 'u-8', 'courier': {'name': 'فهد', 'phone': '0500000002'},
     'loc': {'lat': 24.71, 'lng': 46.67, 'acc': 12, 'at': now}, 'live': {'lat': 24.72, 'lng': 46.68, 'at': now}, 'vehicle': {'id': 'TV-01', 'type': 'هايلكس', 'plate': 'TEST 123'},
     'timeline': [{'at': now, 'ev': 'reported', 'by': 'فهد'}]},
    {'id': 'M-052', 'kind': 'breakdown', 'cat': 'tire', 'issue': 'بنشر', 'rank': 2, 'status': 'open', 'stage': 'enroute', 'vehicleId': 'TV-01', 'opened': '2026-12-18',
     'reportedAt': now, 'by': 'علي', 'byUser': 'u-7', 'tech': {'uid': 'u-other', 'name': 'فني آخر', 'empId': 'M-902'}},
    {'id': 'M-020', 'issue': 'بلاغ قديم من البوابة', 'priority': 'high', 'status': 'requested', 'source': 'portal', 'vehicleId': 'TV-01', 'opened': '2026-12-01', 'by': 'موظف'},
]

srv = serve()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME') or '/usr/bin/google-chrome')

    # ---------- 1) courier: road breakdown with location and a photo ----------
    ctx, page, errs = new_page(b, COURIER)
    page.goto(BASE + '#/home'); wait_js(page, "!!document.querySelector('[data-act=newReq][data-type=maint]')")
    check('courier: services tile now reads "report an accident or fault"', 'عطل' in page.inner_text('[data-act=newReq][data-type=maint]'))
    page.click('[data-act=newReq][data-type=maint]')
    wait_js(page, "!!document.querySelector('[data-act=faultKind]')")
    check('courier: two kinds offered (breakdown, mechanical)', page.locator('[data-act=faultKind]').count() == 2)
    page.click('[data-act=faultKind][data-k=breakdown]')
    wait_js(page, "!!document.getElementById('ft')")
    check('courier: breakdown categories shown', page.locator('#ft input[name=cat]').count() == 6)
    wait_js(page, "/الفني/.test((document.getElementById('ft-loc')||{}).innerText||'')")
    check('courier: location found and announced', 'سيُرسل موقعك' in page.inner_text('#ft-loc'))
    page.click('[type=submit][form=ft]'); page.wait_for_timeout(200)
    check('courier: empty description is refused', page.inner_text('#ft-err').strip() != '' and not rpcs(page, 'courier_fault_report'))
    page.check('#ft input[name=cat][value=battery]', force=True)
    page.fill('#ft-issue', 'المركبة توقفت ولا تعمل')
    page.set_input_files('#ft-file', IMG['x'])
    wait_js(page, "document.querySelectorAll('#ft-ph .thumb').length === 1")
    page.screenshot(path=os.path.join(os.path.dirname(__file__), 'courier-form.png'))
    page.click('[type=submit][form=ft]')
    wait_js(page, "!document.getElementById('sheet')", 10000)
    r = rpcs(page, 'courier_fault_report')
    a = r[0]['args'] if r else {}
    check('courier: report sent to the database function', len(r) == 1 and a.get('p_kind') == 'breakdown' and a.get('p_cat') == 'battery' and a.get('p_vehicle') == 'TV-01', json.dumps(a)[:200])
    check('courier: location sent with the report', abs((a.get('p_lat') or 0) - 24.7136) < 0.001 and abs((a.get('p_lng') or 0) - 46.6753) < 0.001)
    up = [x for x in page.evaluate('window.__calls') if x['kind'] == 'upload']
    check('courier: photo shrunk and stored in his own folder', len(up) == 1 and up[0]['path'].startswith('TEST-01/mnt/') and up[0]['type'] == 'image/jpeg' and max(up[0].get('w', 0), up[0].get('h', 0)) <= 2048, json.dumps(up)[:200])
    check('courier: the photo record goes with the report', len(a.get('p_files') or []) == 1 and a['p_files'][0]['path'] == up[0]['path'])
    wait_js(page, "location.hash === '#/requests'")
    check('courier: report listed with "waiting for the technician"', 'بانتظار الفني' in page.inner_text('main'))
    page.click('[data-act=maintDetail]'); wait_js(page, "!!document.getElementById('sheet')")
    st = sheet_text(page)
    check('courier: detail shows kind, category and progress', 'تعطّل على الطريق' in st and 'البطارية' in st and 'استُلم البلاغ' in st, st[:300])
    check('courier: no direct insert into maint (goes through the function)', not [x for x in page.evaluate('window.__calls') if x['kind'] == 'from' and x['table'] == 'maint' and x['op'] == 'insert'])
    check('courier: no errors', not real_errors(errs), str(real_errors(errs))[:300])
    ctx.close()

    # ---------- 2) courier: mechanical fault, no location box; location refused for a breakdown ----------
    ctx, page, errs = new_page(b, COURIER, geo=False)
    page.goto(BASE + '#/home'); wait_js(page, "!!document.querySelector('[data-act=newReq][data-type=maint]')")
    page.click('[data-act=newReq][data-type=maint]'); page.click('[data-act=faultKind][data-k=mechanical]')
    wait_js(page, "!!document.getElementById('ft')")
    check('mechanical: its own categories, no location box', page.locator('#ft input[name=cat]').count() == 7 and page.locator('#ft-loc').count() == 0)
    page.click('[data-act=faultBack]'); page.click('[data-act=faultKind][data-k=breakdown]')
    wait_js(page, "/تعذّر/.test((document.getElementById('ft-loc')||{}).innerText||'')")
    check('breakdown without location: told plainly, retry offered', page.locator('[data-act=faultLoc]').count() == 1)
    page.fill('#ft-issue', 'توقفت'); page.click('[type=submit][form=ft]')
    wait_js(page, "!document.getElementById('sheet')", 8000)
    a = rpcs(page, 'courier_fault_report')[0]['args']
    check('breakdown without location: still sent, without a point', a.get('p_lat') is None)
    check('mechanical/no-location: no errors', not real_errors(errs), str(real_errors(errs))[:300])
    ctx.close()

    # ---------- 3) courier: database functions not there yet -> old way (fleet manager) ----------
    ctx, page, errs = new_page(b, {'signedIn': True, 'backendReady': True})
    page.goto(BASE + '#/home'); wait_js(page, "!!document.querySelector('[data-act=newReq][data-type=maint]')")
    page.click('[data-act=newReq][data-type=maint]'); page.click('[data-act=faultKind][data-k=mechanical]')
    wait_js(page, "!!document.getElementById('ft')"); page.fill('#ft-issue', 'صوت'); page.click('[type=submit][form=ft]')
    wait_js(page, "!document.getElementById('sheet')", 8000)
    ins = [x for x in page.evaluate('window.__calls') if x['kind'] == 'from' and x['table'] == 'maint' and x['op'] == 'insert']
    check('fallback: report saved the old way (status requested)', len(ins) == 1 and ins[0]['row']['data']['status'] == 'requested')
    ctx.close()

    # ---------- 4) technician ----------
    cfg = {'signedIn': True, 'backendReady': True, 'fleetReady': True, 'profile': TECH_PROFILE, 'queue': QUEUE,
           'maint': [{'id': 'M-010', 'data': {'id': 'M-010', 'kind': 'service', 'cat': 'oil', 'issue': 'تغيير زيت', 'status': 'closed', 'vehicleId': 'TV-01', 'opened': '2026-12-10', 'tech': {'uid': 'u-tech', 'name': 'فني تجريبي'}}, 'created_at': '2026-12-10'}]}
    ctx, page, errs = new_page(b, cfg)
    page.goto(BASE); wait_js(page, "!!document.querySelector('.tcard')")
    tabs = page.inner_text('#tabs')
    check('tech: own tabs (reports, maintenance, vehicles, notifications)', all(x in tabs for x in ['البلاغات', 'الصيانة', 'المركبات', 'الإشعارات']) and 'التنبيهات' not in tabs, tabs)
    heads = page.eval_on_selector_all('h2.prio', 'e => e.map(x => x.innerText)')
    check('tech: groups by priority, road breakdowns first', len(heads) >= 2 and heads[0].startswith('تعطّل على الطريق') and heads[1].startswith('أعطال ميكانيكية'), str(heads))
    ids = page.eval_on_selector_all('.tcard', 'e => e.map(x => x.dataset.id)')
    check('tech: order inside the queue', ids[:2] == ['M-051', 'M-052'] and 'M-050' in ids and 'M-020' in ids, str(ids))
    check('tech: another technician\'s report is marked', 'فني آخر' in page.inner_text('.tcard[data-id="M-052"]'))
    check('tech: no courier shift or location calls', not rpcs(page, 'courier_shift_current') and not rpcs(page, 'courier_location_ping') and not rpcs(page, 'courier_hotspots'))
    page.click('.tcard[data-id="M-051"]'); wait_js(page, "!!document.getElementById('sheet')")
    st = sheet_text(page)
    check('tech: report shows courier, vehicle, description', 'فهد' in st and 'TEST 123' in st and 'المركبة لا تعمل' in st, st[:300])
    hrefs = page.eval_on_selector_all('#sheet a[href^="https://www.google.com/maps"]', 'e => e.map(x => x.href)')
    check('tech: report location and live location open in maps', len(hrefs) == 2 and '24.71%2C46.67' in hrefs[0], str(hrefs))
    check('tech: call button with the courier\'s number', page.locator('#sheet a[href="tel:0500000002"]').count() == 1)
    check('tech: breakdown starts with "I am on my way"', page.locator('#sheet [data-act=tkEnroute]').count() == 1 and page.locator('#sheet [data-act=tkInspect]').count() == 0)
    page.click('#sheet [data-act=tkEnroute]'); wait_js(page, "!!document.querySelector('#sheet [data-act=tkArrived]')")
    check('tech: on the way recorded', len(rpcs(page, 'tech_enroute')) == 1 and 'الفني في الطريق' in sheet_text(page))
    page.click('#sheet [data-act=tkArrived]'); wait_js(page, "!!document.querySelector('#sheet [data-act=tkInspect]')")
    check('tech: arrival recorded', len(rpcs(page, 'tech_arrived')) == 1)
    page.click('#sheet [data-act=tkInspect]'); wait_js(page, "!!document.getElementById('in')")
    check('tech: inspection has four photo places', page.locator('#in .side').count() == 4)
    check('tech: fault guessed from the courier\'s category (battery)', page.is_checked('#in input[name=fault][value=battery]'))
    page.click('[type=submit][form=in]'); page.wait_for_timeout(200)
    check('tech: cannot save without the four photos', 'الجهات الأربع' in page.inner_text('#in-err') and not rpcs(page, 'tech_inspect'))
    for sd in ['front', 'back', 'right', 'left']:
        page.set_input_files(f'#in input[data-side={sd}]', IMG[sd])
    wait_js(page, "document.querySelectorAll('#in .side.ok').length === 4")
    page.screenshot(path=os.path.join(os.path.dirname(__file__), 'tech-inspect.png'))
    page.check('#in input[name=action][value=part]', force=True)
    check('tech: part name appears for "needs a spare part"', page.is_visible('#in-part'))
    page.click('[type=submit][form=in]'); page.wait_for_timeout(200)
    check('tech: part name required', 'القطعة' in page.inner_text('#in-err') and not rpcs(page, 'tech_inspect'))
    page.fill('#in-part', 'بطارية 70 أمبير'); page.fill('#in-notes', 'البطارية تالفة')
    page.click('[type=submit][form=in]')
    wait_js(page, "!!document.querySelector('#sheet [data-act=tkFinish]')", 10000)
    a = rpcs(page, 'tech_inspect')[0]['args']
    check('tech: inspection sent with 4 photos, one per side, in his folder', sorted(x['side'] for x in a['p_photos']) == ['back', 'front', 'left', 'right'] and all(x['path'].startswith('M-901/mnt/') for x in a['p_photos']), json.dumps(a)[:300])
    check('tech: fault, action and part sent', a['p_fault'] == 'battery' and a['p_action'] == 'part' and a['p_part'] == 'بطارية 70 أمبير')
    st = sheet_text(page)
    check('tech: report now waits for the part, inspection shown', 'بانتظار قطعة غيار' in st and 'بطارية 70 أمبير' in st, st[:400])
    page.click('#sheet [data-act=tkFinish]'); wait_js(page, "!!document.getElementById('fn')")
    page.fill('#fn-n', 'رُكّبت البطارية'); page.click('[type=submit][form=fn]')
    wait_js(page, "!document.getElementById('sheet')", 8000)
    check('tech: finished and gone from the queue', len(rpcs(page, 'tech_finish')) == 1 and page.locator('.tcard[data-id="M-051"]').count() == 0)
    page.click('.tcard[data-id="M-052"]'); wait_js(page, "!!document.getElementById('sheet')")
    check('tech: another technician\'s report has no action buttons', page.locator('#sheet .sheet-foot').count() == 0 and 'فني آخر' in sheet_text(page))
    page.keyboard.press('Escape')
    page.click('.tcard[data-id="M-050"]'); wait_js(page, "!!document.getElementById('sheet')")
    check('tech: mechanical fault can be inspected straight away', page.locator('#sheet [data-act=tkInspect]').count() == 1)
    page.keyboard.press('Escape')
    # maintenance tab
    page.click('#tabs a[href="#/service"]'); wait_js(page, "!!document.querySelector('[data-act=svNew]')")
    check('tech: maintenance tab lists his past work', 'تغيير زيت' in page.inner_text('main'))
    page.click('[data-act=svNew]'); wait_js(page, "!!document.getElementById('sv')")
    page.click('[type=submit][form=sv]'); page.wait_for_timeout(200)
    check('tech: maintenance needs a vehicle', page.inner_text('#sv-err').strip() != '' and not rpcs(page, 'tech_service'))
    page.select_option('#sv-veh', 'TV-01'); page.check('#sv input[name=type][value=medium]', force=True)
    page.click('[type=submit][form=sv]'); page.wait_for_timeout(200)
    check('tech: medium fault needs details', 'التفاصيل' in page.inner_text('#sv-err') and not rpcs(page, 'tech_service'))
    page.check('#sv input[name=type][value=oil_filter]', force=True); page.fill('#sv-km', '120500')
    page.click('[type=submit][form=sv]'); wait_js(page, "!document.getElementById('sheet')", 8000)
    a = rpcs(page, 'tech_service')[0]['args']
    check('tech: maintenance saved (vehicle, type, km, done)', a['p_vehicle'] == 'TV-01' and a['p_type'] == 'oil_filter' and a['p_km'] == 120500 and a['p_done'] is True, json.dumps(a))
    # vehicles tab
    page.click('#tabs a[href="#/vehicles"]'); wait_js(page, "!!document.querySelector('[data-act=vhOpen]')")
    page.click('[data-act=vhOpen]'); wait_js(page, "!!document.getElementById('sheet')")
    check('tech: vehicle log opens with its maintenance', 'سجل المركبة' in sheet_text(page) and 'تغيير زيت' in sheet_text(page))
    page.screenshot(path=os.path.join(os.path.dirname(__file__), 'tech-vehicle.png'))
    page.keyboard.press('Escape')
    check('tech: no errors', not real_errors(errs), str(real_errors(errs))[:300])
    ctx.close()

    # ---------- 5) technician in English ----------
    ctx, page, errs = new_page(b, cfg, locale='en-US')
    page.add_init_script("localStorage.setItem('or_cv2_lang','en')")
    page.goto(BASE); wait_js(page, "!!document.querySelector('.tcard')")
    tabs = page.inner_text('#tabs')
    check('tech (English): tabs and groups in English', 'Reports' in tabs and 'Vehicles' in tabs and 'Breakdowns on the road' in page.inner_text('main'), tabs)
    page.screenshot(path=os.path.join(os.path.dirname(__file__), 'tech-queue-en.png'))
    ctx.close()

    # ---------- 6) a maintenance notification opens its report ----------
    note = {'notification_id': 'n9', 'read_at': None, 'created_at': now, 'notifications': {'id': '99999999-9999-9999-9999-999999999999', 'title': 'الفنيّ في طريقه إليك', 'body': 'توجّه الفنيّ إلى موقعك',
            'kind': 'maint_update', 'created_at': now, 'sender_name': 'النظام · System', 'meta': {'ref': 'M-060', 'ref_kind': 'maint', 'title_en': 'The technician is on the way', 'body_en': 'x'}}}
    cfg6 = dict(COURIER, notes=[note], maint=[{'id': 'M-060', 'data': {'id': 'M-060', 'kind': 'breakdown', 'cat': 'tire', 'issue': 'بنشر', 'status': 'open', 'stage': 'enroute', 'opened': '2026-12-18', 'byUser': 'u-1', 'empId': 'TEST-01', 'tech': {'uid': 'u-tech', 'name': 'فني تجريبي'}, 'timeline': [{'at': now, 'ev': 'reported'}, {'at': now, 'ev': 'enroute', 'by': 'فني تجريبي'}]}, 'created_at': now}])
    ctx, page, errs = new_page(b, cfg6)
    page.goto(BASE + '#/inbox'); wait_js(page, "!!document.querySelector('[data-act=ntOpen]')")
    page.click('[data-act=ntOpen]'); wait_js(page, "!!document.querySelector('#sheet [data-act=maintDetail]')")
    page.click('#sheet [data-act=maintDetail]'); wait_js(page, "/M-060/.test((document.getElementById('sheet')||{}).innerText||'')")
    st = sheet_text(page)
    check('notification: opens the report with "technician on the way"', 'الفني في الطريق' in st and 'فني تجريبي' in st, st[:300])
    page.screenshot(path=os.path.join(os.path.dirname(__file__), 'courier-report.png'))
    check('notification: no errors', not real_errors(errs), str(real_errors(errs))[:300])
    ctx.close()
    b.close()

srv.shutdown()
bad = [r for r in results if not r[1]]
print(f'\n{len(results) - len(bad)}/{len(results)} passed')
sys.exit(1 if bad else 0)
