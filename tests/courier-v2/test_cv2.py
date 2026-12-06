"""End-to-end checks for app/courier-v2 against a mocked Supabase (no real data is touched)."""
import json, sys, threading, http.server, functools, time, os
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PORT = 8099
BASE = f'http://localhost:{PORT}/app/courier-v2/'
MOCK = open(os.path.join(os.path.dirname(__file__), 'mock-supabase.js')).read()
results = []

def serve():
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    h = functools.partial(Q, directory=ROOT)
    http.server.ThreadingHTTPServer.allow_reuse_address = True
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv

def check(name, cond, extra=''):
    results.append((name, bool(cond), extra))
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''))

def new_page(browser, cfg, geo=True, deny_geo=False, locale='ar-SA'):
    perms = ['geolocation', 'camera'] if geo else ['camera']
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, locale=locale, permissions=perms,
                              geolocation={'latitude': 24.7136, 'longitude': 46.6753, 'accuracy': 20}, service_workers='block')
    page = ctx.new_page()
    errors = []
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
    page.add_init_script('window.__MOCK = ' + json.dumps(cfg) + ';')
    if deny_geo:
        page.add_init_script("""navigator.geolocation.getCurrentPosition = (s, e) => setTimeout(() => e({ code: 1 }), 50);
          navigator.geolocation.watchPosition = (s, e) => { setTimeout(() => e({ code: 1 }), 50); return 1; };""")
    if cfg.get('denyLater'):
        page.add_init_script("""const _w = navigator.geolocation.watchPosition.bind(navigator.geolocation);
          navigator.geolocation.watchPosition = (s, e, o) => { setTimeout(() => e({ code: 1 }), 400); return 7; };""")
    page.add_init_script(MOCK)
    page.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    page.route('https://fonts.gstatic.com/**', lambda r: r.abort())
    def login(route):
        body = json.loads(route.request.post_data or '{}')
        if body.get('password') == 'right-pass':
            route.fulfill(status=200, content_type='application/json', body=json.dumps({'access_token': 'a', 'refresh_token': 'r'}))
        else:
            route.fulfill(status=401, content_type='application/json', body='{"error":"bad"}')
    page.route('https://cvldaddhjgaaqkacdfpe.supabase.co/functions/v1/login', login)
    return ctx, page, errors

def wait_js(page, expr, timeout=8000):
    end = time.time() + timeout / 1000
    while time.time() < end:
        if page.evaluate(expr): return True
        page.wait_for_timeout(100)
    raise TimeoutError(expr)

def calls(page, kind=None, name=None):
    c = page.evaluate('window.__calls')
    return [x for x in c if (kind is None or x['kind'] == kind) and (name is None or x.get('name') == name or x.get('table') == name)]

def real_errors(errs):
    return [e for e in errs if 'fonts.g' not in e and 'ERR_FAILED' not in e and 'net::' not in e and '401 (Unauthorized)' not in e]  # 401 = the deliberate wrong-password test

srv = serve()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'])

    # 1) sign-in page, wrong then right password
    ctx, page, errs = new_page(b, {})
    page.goto(BASE); page.wait_for_selector('#lform')
    check('login page renders in Arabic RTL', page.evaluate('document.documentElement.dir') == 'rtl' and 'تسجيل الدخول' in page.inner_text('#lform'))
    page.fill('#lu', 'TEST-01'); page.fill('#lp', 'wrong'); page.click('#lform button[type=submit]')
    wait_js(page, "document.querySelector('#lerr').textContent.length > 0")
    check('wrong password shows an error', 'غير صحيحة' in page.inner_text('#lerr'))
    page.click('[data-act="eye"]')
    check('eye button shows the password', page.get_attribute('#lp', 'type') == 'text')
    page.fill('#lp', 'right-pass'); page.click('#lform button[type=submit]')
    page.wait_for_selector('#tabs a', timeout=8000)
    page.wait_for_timeout(600)
    home = page.inner_text('#view')
    check('home shows the courier name', 'مندوب تجريبي' in home)
    check('home shows shift card (not started)', 'لم تبدأ المناوبة بعد' in home and 'بدء المناوبة' in home)
    check('location is a status line, not a switch', 'تلقائيًا مع بدء المناوبة' in home and page.locator('#view input[type=checkbox]').count() == 0 and page.locator('[role=switch]').count() == 0)
    check('top 3 waits for the backend (soon text)', 'تفعيل الترتيب' in home)
    check('services grid has 5 services', page.locator('.svc').count() == 5)
    check('leave balance = 21 - 3 approved annual days', '18' in page.inner_text('.grid2 .card:nth-child(2)'))
    check('performance card shows completed orders', '412' in home and '97.21%' in home)
    tabs = page.inner_text('#tabs')
    check('4 bottom tabs', page.locator('#tabs a').count() == 4 and 'الطلبات' in tabs)
    check('inbox badge shows 1 unread', page.inner_text('#tabs a[href="#/inbox"] em') == '1')
    check('no data from other tables (settings/profiles list/perm_grants) is requested',
          not [c for c in calls(page, 'from') if c['table'] in ('settings', 'perm_grants', 'licenses')])

    # 2) requests page + detail + confirm receipt
    page.click('#tabs a[href="#/requests"]'); page.wait_for_selector('.item')
    check('requests list shows both requests', page.locator('.list .item').count() == 2)
    page.click('[data-id="REQ-0002"]'); page.wait_for_selector('#sheet')
    check('advance detail offers "confirm receipt"', 'تأكيد الاستلام' in page.inner_text('#sheet'))
    page.click('#sheet [data-act="ackPay"]'); page.wait_for_timeout(400)
    up = [c for c in calls(page, 'from', 'requests') if c['op'] == 'update']
    check('confirm receipt goes through the finance function (no direct edit)', calls(page, 'rpc', 'fin_ack') and calls(page, 'rpc', 'fin_ack')[-1]['args']['p_id'] == 'REQ-0002' and not up)
    page.click('[data-id="REQ-0002"]'); page.wait_for_selector('#sheet')
    check('after confirming: no confirm button, advance shown as a salary deduction', page.locator('#sheet [data-act="ackPay"]').count() == 0 and 'بانتظار الخصم' in page.inner_text('#sheet'))
    page.keyboard.press('Escape'); page.wait_for_timeout(200)

    # 3) new leave request (with a number clash first)
    page.click('#tabs a[href="#/home"]'); page.wait_for_selector('.svc')
    page.click('.svc[data-type="leave"]'); page.wait_for_selector('#nr-from')
    page.fill('#nr-from', '2026-12-10'); page.fill('#nr-to', '2026-12-12')
    page.wait_for_timeout(100)
    check('leave form shows 3 days and remaining balance', '3 يوم' in page.inner_text('#nr-days'))
    page.fill('#nr-to', '2027-01-30'); page.click('.sheet-foot .btn'); page.wait_for_timeout(200)
    check('leave longer than the balance is refused', 'رصيدك' in page.inner_text('#nr-err'))
    page.fill('#nr-to', '2026-12-12'); page.click('.sheet-foot .btn')
    page.wait_for_selector('#sheet', state='detached', timeout=5000)
    ins = [c for c in calls(page, 'from', 'requests') if c['op'] == 'insert']
    row = ins[-1]['row'] if ins else {}
    check('leave request inserted with the dashboard data shape',
          row.get('emp_id') == 'TEST-01' and row['data']['type'] == 'leave' and row['data']['status'] == 'pending' and row['data']['days'] == 3 and row['data']['leaveKind'] == 'annual' and row['id'].startswith('REQ-'),
          json.dumps(row, ensure_ascii=False)[:300])
    check('lands on requests page with the new request on top', page.url.endswith('#/requests') and page.locator('.list .item').first.get_attribute('data-id') == row.get('id'))
    errs1 = real_errors(errs)
    check('no console errors (session 1)', not errs1, ' | '.join(errs1[:3]))
    ctx.close()

    # 4) number clash: first insert collides, second succeeds with another number
    ctx, page, errs = new_page(b, {'signedIn': True, 'firstInsertConflict': True})
    page.goto(BASE + '#/home'); page.wait_for_selector('.svc')
    page.click('.svc[data-type="general"]'); page.wait_for_selector('#nr-details')
    page.fill('#nr-details', 'طلب تجريبي'); page.click('.sheet-foot .btn')
    page.wait_for_selector('#sheet', state='detached', timeout=5000)
    ins = [c for c in calls(page, 'from', 'requests') if c['op'] == 'insert']
    check('request number clash retried with a new number', len(ins) == 2 and ins[0]['row']['id'] != ins[1]['row']['id'], str([i['row']['id'] for i in ins]))

    # 5) inbox + alerts
    page.click('#tabs a[href="#/inbox"]'); page.wait_for_selector('.item.nt')
    check('inbox lists 2 notifications, 1 unread', page.locator('.item.nt').count() == 2 and page.locator('.item.nt.unread').count() == 1)
    page.click('.item.nt.unread'); page.wait_for_selector('#sheet'); page.wait_for_timeout(300)
    check('opening marks it read on the server', any(c['name'] == 'notif_mark_read' for c in calls(page, 'rpc')))
    dirs = page.evaluate("() => [...document.querySelectorAll('#sheet .nbody p:not(.gap)')].map(p => [p.textContent.slice(0, 12), getComputedStyle(p).direction])")
    check('message: Arabic lines right to left, English lines left to right', [d[1] for d in dirs] == ['rtl', 'rtl', 'ltr', 'ltr'], str(dirs))
    check('message: English lines start at the left edge', page.evaluate("() => { const ps = [...document.querySelectorAll('#sheet .nbody p:not(.gap)')]; const box = document.querySelector('#sheet .nbody').getBoundingClientRect(); const r = document.createRange(); r.selectNodeContents(ps[2]); return Math.abs(r.getBoundingClientRect().left - box.left) < 4; }"))
    check('location reminder labelled in the inbox', 'تنبيه الموقع' in page.inner_text('#sheet'))
    page.screenshot(path=os.path.join(os.path.dirname(os.path.abspath(__file__)), 'msg.png'))
    page.keyboard.press('Escape'); page.wait_for_timeout(200)
    check('unread badge cleared', page.locator('#tabs a[href="#/inbox"] em').count() == 0)
    page.click('#tabs a[href="#/alerts"]'); page.wait_for_selector('.stat')
    al = page.inner_text('#view')
    check('alerts show expired licence and iqama/inspection soon', 'رخصة القيادة' in al and 'الإقامة' in al and 'الفحص الدوري' in al)
    check('alerts show money waiting for confirmation', 'تأكيد الاستلام' in al)
    errs1 = real_errors(errs)
    check('no console errors (session 2)', not errs1, ' | '.join(errs1[:3]))
    ctx.close()

    # 6) shift with backend NOT ready: camera works, nothing uploaded
    ctx, page, errs = new_page(b, {'signedIn': True})
    page.goto(BASE + '#/home'); page.wait_for_selector('.card.shift')
    page.click('.card.shift a.btn'); page.wait_for_selector('#sf-video', timeout=8000)
    wait_js(page, "document.querySelector('#sf-video').videoWidth > 0")
    check('shift page opens the live camera with a frame', page.locator('.frame').count() == 1 and page.locator('input[type=file]').count() == 0)
    check('bottom tabs hidden during the shift flow', not page.is_visible('#tabs'))
    for i in range(4):
        page.click('[data-act="sfSnap"]'); page.wait_for_timeout(250)
    page.wait_for_selector('.review')
    check('4 photos then a review of 4', page.locator('.shot img').count() == 4)
    page.click('#sf-confirm'); page.wait_for_timeout(600)
    check('backend not ready: clear message, no upload', 'غير متاح' in (page.inner_text('#toast') if page.locator('#toast').count() else '') and not calls(page, 'upload'))
    errs1 = real_errors(errs)
    check('no console errors (session 3)', not errs1, ' | '.join(errs1[:3]))
    ctx.close()

    # 7) shift with backend ready: uploads, starts, location follows the shift, then ends
    ctx, page, errs = new_page(b, {'signedIn': True, 'backendReady': True})
    page.clock.install()
    page.goto(BASE + '#/home'); page.wait_for_selector('.card.shift')
    page.wait_for_timeout(500)
    check('top 3 shows names only (no numbers)', 'فهد' in page.inner_text('.podium') and not any(ch.isdigit() for ch in page.inner_text('.podium')))
    page.click('.card.shift a.btn'); page.wait_for_selector('#sf-video')
    wait_js(page, "document.querySelector('#sf-video').videoWidth > 0")
    check('no gallery / file picker anywhere in the shift flow', page.locator('input[type=file]').count() == 0 and page.locator('[accept]').count() == 0)
    for i in range(4):
        page.click('[data-act="sfSnap"]'); page.wait_for_timeout(250)
    page.wait_for_selector('.review')
    page.click('#sf-confirm'); page.wait_for_url('**#/home', timeout=8000); page.wait_for_timeout(800)
    ups = calls(page, 'upload')
    check('4 photos uploaded to the private shift bucket under the courier folder', len(ups) == 4 and all(u['bucket'] == 'shift-photos' and u['path'].startswith('TEST-01/') and '/start-' in u['path'] and u['type'] == 'image/jpeg' for u in ups), str(ups[:1]))
    check('photos kept sharp and under the storage limit (<= 1.5 MB each)', ups and all(0 < u['size'] <= 1536 * 1024 for u in ups), str([u['size'] for u in ups]))
    check('stamp is a strip under the photo (photo height + strip), not drawn over the car', ups and all(u.get('h') and u['h'] > u['w'] * 9 / 16 for u in ups), str([(u.get('w'), u.get('h')) for u in ups]))
    check('each upload carries metadata (emp, vehicle, kind, side, time, lat/lng)', ups and all(u['metadata'] and u['metadata']['emp'] == 'TEST-01' and u['metadata']['vehicle'] == 'TV-01' and u['metadata']['kind'] == 'start' and u['metadata']['lat'] for u in ups), json.dumps(ups[:1], ensure_ascii=False)[:300])
    st = calls(page, 'rpc', 'courier_shift_start')
    ph = st[-1]['args']['p_photos'] if st else []
    check('shift start sent 4 sides + location; vehicle is not sent by the phone', st and len(ph) == 4 and st[-1]['args']['p_lat'] is not None and 'p_vehicle' not in st[-1]['args'])
    check('every photo record has side, path, time and lat/lng', ph and all(x['side'] and x['path'] and x['at'] and x['lat'] and x['lng'] for x in ph) and {x['side'] for x in ph} == {'front', 'right', 'back', 'left'})
    home = page.inner_text('#view')
    check('home shows shift running and location ON (no switch)', 'المناوبة جارية' in home and 'مشاركة الموقع مفعّلة' in home)
    check('home tells the courier to keep the app open (no background GPS promise)', 'أبقِ التطبيق مفتوحًا' in home)
    pings0 = len(calls(page, 'rpc', 'courier_location_ping'))
    check('first location point sent right away', pings0 >= 1)
    check('location card shows the last send time', 'آخر إرسال' in home, home[:200])
    page.clock.run_for(61000); page.wait_for_timeout(400)
    pings1 = len(calls(page, 'rpc', 'courier_location_ping'))
    page.clock.run_for(60000); page.wait_for_timeout(400)
    pings2 = len(calls(page, 'rpc', 'courier_location_ping'))
    check('a location point about every minute while the shift runs', pings1 == pings0 + 1 and pings2 == pings1 + 1, f'{pings0},{pings1},{pings2}')
    page.click('.card.shift a.btn'); page.wait_for_selector('#sf-video')
    wait_js(page, "document.querySelector('#sf-video').videoWidth > 0")
    for i in range(4):
        page.click('[data-act="sfSnap"]'); page.wait_for_timeout(250)
    page.wait_for_selector('.review')
    page.click('#sf-confirm'); page.wait_for_url('**#/home', timeout=8000); page.wait_for_timeout(600)
    ups = calls(page, 'upload')
    check('4 end photos uploaded in their own folder', len(ups) == 8 and all('/end-' in u['path'] and u['metadata']['kind'] == 'end' for u in ups[4:]))
    check('shift end sent and home back to "not started"', calls(page, 'rpc', 'courier_shift_end') and 'لم تبدأ المناوبة بعد' in page.inner_text('#view'))
    n_end = len(calls(page, 'rpc', 'courier_location_ping'))
    page.clock.run_for(180000); page.wait_for_timeout(400)
    check('location sending stops when the shift ends', len(calls(page, 'rpc', 'courier_location_ping')) == n_end)
    errs1 = real_errors(errs)
    check('no console errors (session 4)', not errs1, ' | '.join(errs1[:3]))
    ctx.close()

    # 7b) no vehicle assigned: the shift cannot start
    ctx, page, errs = new_page(b, {'signedIn': True, 'backendReady': True, 'noVehicle': True})
    page.goto(BASE + '#/shift?m=start'); page.wait_for_selector('.flow-msg b.t18', timeout=8000)
    check('no vehicle: start is blocked before the camera opens', 'لا توجد مركبة مسجّلة باسمك' in page.inner_text('#view') and page.locator('#sf-video').count() == 0)
    ctx.close()

    # 7b2) the car is out with another courier: refused before any photo
    ctx, page, errs = new_page(b, {'signedIn': True, 'backendReady': True, 'vehicleBusy': True})
    page.goto(BASE + '#/shift?m=start'); page.wait_for_selector('[data-act="sfRecheck"]', timeout=8000)
    check('vehicle already out: start refused before the camera opens', 'المركبة مع مندوب آخر' in page.inner_text('#view') and page.locator('#sf-video').count() == 0)
    ctx.close()

    # 7c) connection drops during upload: retry, and the second press does not upload twice
    ctx, page, errs = new_page(b, {'signedIn': True, 'backendReady': True, 'uploadFails': 3})
    page.goto(BASE + '#/shift?m=start'); page.wait_for_selector('#sf-video', timeout=8000)
    wait_js(page, "document.querySelector('#sf-video').videoWidth > 0")
    for i in range(4):
        page.click('[data-act="sfSnap"]'); page.wait_for_timeout(250)
    page.click('#sf-confirm'); page.wait_for_timeout(900)
    check('upload failure shows a clear error and keeps the photos', page.locator('.review').count() == 1 and 'تعذّر حفظ المناوبة' in page.inner_text('#toast'))
    page.click('#sf-confirm'); page.wait_for_url('**#/home', timeout=8000); page.wait_for_timeout(400)
    ups = [u for u in calls(page, 'upload') if not u['failed']]
    check('second press finishes: 4 photos stored once each, same folder', len(ups) == 4 and len({u['path'] for u in ups}) == 4 and len({u['path'].rsplit('/', 1)[0] for u in calls(page, 'upload')}) == 1, str([u['path'] for u in calls(page, 'upload')]))
    ctx.close()

    # 7d) the server refuses (e.g. vehicle removed meanwhile): the message says why
    ctx, page, errs = new_page(b, {'signedIn': True, 'backendReady': True, 'startError': 'no vehicle'})
    page.goto(BASE + '#/shift?m=start'); page.wait_for_selector('#sf-video', timeout=8000)
    wait_js(page, "document.querySelector('#sf-video').videoWidth > 0")
    for i in range(4):
        page.click('[data-act="sfSnap"]'); page.wait_for_timeout(250)
    page.click('#sf-confirm'); page.wait_for_timeout(900)
    check('server refusal is explained (no vehicle)', 'مشرف الأسطول' in page.inner_text('#toast'))
    ctx.close()

    # 7d2) app language: the courier's own choice wins; until they choose, the phone's language decides
    for loc_, saved, want in [('en-US', None, 'en'), ('ar-SA', None, 'ar'), ('en-GB', 'ar', 'ar'), ('ar-SA', 'en', 'en')]:
        ctx, page, errs = new_page(b, {}, locale=loc_)
        if saved: page.add_init_script(f"try{{localStorage.setItem('or_cv2_lang','{saved}')}}catch(e){{}}")
        page.goto(BASE); page.wait_for_selector("#lform")
        got = page.evaluate("document.documentElement.lang")
        check(f'phone {loc_}, saved choice {saved or "none"} -> app in {want}', got == want, got)
        ctx.close()
    # 7e) warning / deduction notice: details, and the printout in the app language
    for lang, title, amount, ack in [('ar', 'إشعار خصم', 'مبلغ الخصم', 'أقر بأنني'), ('en', 'Deduction notice', 'Deduction amount', 'I acknowledge')]:
        ctx, page, errs = new_page(b, {'signedIn': True, 'backendReady': True, 'notice': True})
        page.add_init_script(f"try{{localStorage.setItem('or_cv2_lang','{lang}')}}catch(e){{}}")
        page.goto(BASE + '#/requests'); page.wait_for_selector('[data-act="reqDetail"][data-id="REQ-0007"]', timeout=8000)
        page.click('[data-act="reqDetail"][data-id="REQ-0007"]'); page.wait_for_selector('[data-act="noticePrint"]')
        sheet = page.inner_text('.sheet')
        check(f'[{lang}] notice details show the deduction and its state', ('300' in sheet) and (('بانتظار الخصم' in sheet) if lang == 'ar' else ('Awaiting salary deduction' in sheet)), sheet[:200])
        page.click('[data-act="noticePrint"]'); page.wait_for_selector('#nd-view .nd')
        doc = page.inner_text('#nd-view .nd')
        other = 'Deduction notice' if lang == 'ar' else 'إشعار خصم'
        check(f'[{lang}] the employee name is in the app language', ('مندوب تجريبي' in doc and 'Test Courier' not in doc) if lang == 'ar' else ('Test Courier' in doc and 'مندوب تجريبي' not in doc))
        check(f'[{lang}] a warning that deducts from the salary prints as a deduction notice', title in doc)
        check(f'[{lang}] the reason is in the app language', ('غياب متكرر' in doc and 'Repeated absence' not in doc) if lang == 'ar' else ('Repeated absence' in doc and 'غياب متكرر' not in doc))
        check(f'[{lang}] details sheet shows the reason in the app language', ('غياب متكرر' in sheet) if lang == 'ar' else ('Repeated absence' in sheet and 'غياب متكرر' not in sheet))
        check(f'[{lang}] printed notice is fully in the app language', title in doc and amount in doc and ack in doc and other not in doc and page.evaluate("document.querySelector('#nd-view .nd').dir") == ('rtl' if lang == 'ar' else 'ltr'))
        if lang == 'en':
            check('[en] job title and issuer shown in English', 'Delivery courier' in doc and 'HR manager' in doc and 'مندوب توصيل' not in doc and 'مدير الموارد البشرية' not in doc, doc[:500])
        else:
            check('[ar] job title and issuer shown in Arabic', 'مندوب توصيل' in doc and 'مدير الموارد البشرية' in doc)
        page.emulate_media(media='print')
        vis = page.evaluate("[getComputedStyle(document.querySelector('#app') || document.body.firstElementChild).display, getComputedStyle(document.querySelector('.nd-bar')).display, getComputedStyle(document.querySelector('#nd-view .nd')).display]")
        check(f'[{lang}] printing shows only the notice (app and buttons hidden)', vis[0] == 'none' and vis[1] == 'none' and vis[2] != 'none', str(vis))
        page.emulate_media(media='screen'); page.screenshot(path=f'/tmp/trk/v2-notice-{lang}.png', full_page=True)
        page.click('[data-nd="close"]'); page.wait_for_timeout(200)
        check(f'[{lang}] closing the notice returns to the app', page.locator('#nd-view').count() == 0 and page.is_visible('#view'))
        check(f'[{lang}] no console errors', not real_errors(errs), ' | '.join(real_errors(errs)[:2]))
        ctx.close()
    ctx, page, errs = new_page(b, {'signedIn': True, 'backendReady': True})
    page.goto(BASE + '#/requests'); page.wait_for_selector('[data-act="reqDetail"]', timeout=8000); page.click('[data-act="reqDetail"][data-id="REQ-0001"]'); page.wait_for_selector('.sheet')
    check('other requests have no notice print button', page.locator('[data-act="noticePrint"]').count() == 0)
    ctx.close()

    # 7f) answers from the management reach the inbox in the app language, and the phone notification language is shared with the service worker
    for lang, title, other, label in [('ar', 'صدر بحقك إشعار خصم', 'A deduction notice', 'إنذار أو خصم'), ('en', 'A deduction notice was issued to you', 'صدر بحقك', 'Warning or deduction')]:
        ctx, page, errs = new_page(b, {'signedIn': True, 'backendReady': True, 'notify': True})
        page.add_init_script(f"try{{localStorage.setItem('or_cv2_lang','{lang}')}}catch(e){{}}")
        page.goto(BASE + '#/inbox'); page.wait_for_selector('.item.nt', timeout=8000)
        lst = page.inner_text('#view')
        check(f'[{lang}] deduction notice in the inbox in the app language', title in lst and other not in lst, lst[:200])
        page.click('.item.nt[data-id="33333333-3333-3333-3333-333333333333"]'); page.wait_for_selector('#sheet .nbody')
        sh = page.inner_text('#sheet')
        check(f'[{lang}] opened notice: text and label in the app language', label in sh and (('300 ريال' in sh) if lang == 'ar' else ('300 SAR' in sh and 'Absent 3 days' in sh)), sh[:200])
        shared = page.evaluate("caches.open('or-cv2-prefs').then(c => c.match('/__lang')).then(r => r ? r.text() : null)")
        check(f'[{lang}] app language shared for phone notifications', shared == lang, str(shared))
        check(f'[{lang}] no console errors', not real_errors(errs), ' | '.join(real_errors(errs)[:2]))
        ctx.close()

    # 7b) general custody: the holder submits a clearance from the app
    ctx, page, errs = new_page(b, {'signedIn': True, 'backendReady': True, 'custody': True})
    page.goto(BASE + '#/alerts'); page.wait_for_selector('#view .item', timeout=8000)
    check('alerts ask to clear the paid custody', 'تقديم تصفية العهدة' in page.inner_text('#view'))
    page.goto(BASE + '#/requests'); page.wait_for_selector('[data-act="reqDetail"]', timeout=8000); page.click('[data-act="reqDetail"][data-id="REQ-0009"]'); page.wait_for_selector('#sheet')
    page.click('#sheet [data-act="clearOpen"]'); page.wait_for_selector('#cl-spent')
    page.fill('#cl-spent', '250'); page.wait_for_timeout(100)
    check('clearance shows what is left to return', '150' in page.inner_text('#cl-diff'))
    page.click('.sheet-foot .btn'); page.wait_for_timeout(300)
    check('money spent needs invoices', 'أرفق فواتير' in page.inner_text('#cl-err') and not calls(page, 'rpc', 'fin_clear_submit'))
    page.fill('#cl-spent', '0'); page.click('.sheet-foot .btn'); page.wait_for_timeout(600)
    cs = calls(page, 'rpc', 'fin_clear_submit')
    check('nothing spent: clearance sent to the finance function without invoices', cs and cs[-1]['args']['p_id'] == 'REQ-0009' and cs[-1]['args']['p_spent'] == 0)
    page.click('[data-act="reqDetail"][data-id="REQ-0009"]'); page.wait_for_selector('#sheet')
    check('custody now shows "under Finance review"', 'قيد مراجعة المالية' in page.inner_text('#sheet') and page.locator('#sheet [data-act="clearOpen"]').count() == 0)
    check('no console errors (custody clearance)', not real_errors(errs), ' | '.join(real_errors(errs)[:2]))
    ctx.close()

    # 8) location blocked: shift cannot start
    ctx, page, errs = new_page(b, {'signedIn': True, 'backendReady': True}, deny_geo=True)
    page.goto(BASE + '#/shift?m=start'); page.wait_for_selector('[data-act="sfRetryLoc"]', timeout=8000)
    check('location off blocks the shift start with instructions', 'فعِّل خدمة الموقع لبدء المناوبة' in page.inner_text('#view') and page.locator('#sf-video').count() == 0)
    ctx.close()

    # 9) location switched off in the middle of a shift: card turns red and the server is told
    ctx, page, errs = new_page(b, {'signedIn': True, 'backendReady': True, 'denyLater': True})
    page.goto(BASE + '#/home'); page.wait_for_selector('.card.shift')
    page.evaluate("window.__calls.length = 0")
    page.click('.card.shift a.btn'); page.wait_for_selector('#sf-video')
    wait_js(page, "document.querySelector('#sf-video').videoWidth > 0")
    for i in range(4):
        page.click('[data-act="sfSnap"]'); page.wait_for_timeout(250)
    page.click('#sf-confirm'); page.wait_for_url('**#/home', timeout=8000); page.wait_for_timeout(1200)
    stt = calls(page, 'rpc', 'courier_location_state')
    check('mid-shift location off: red card + server told "denied"', 'خدمة الموقع معطّلة في جوالك' in page.inner_text('#view') and any(c['args']['p_state'] == 'denied' for c in stt))
    ctx.close()

    # 10) staff account and first-login password
    ctx, page, errs = new_page(b, {'signedIn': True, 'profile': {'id': 'u-9', 'name': 'مدير', 'role': 'ops_manager', 'status': 'active', 'emp_id': '', 'must_change': False}})
    page.goto(BASE); page.wait_for_selector('[data-act="toDash"]')
    check('staff account is sent to the dashboard', 'لوحة الإدارة' in page.inner_text('#app'))
    ctx.close()
    ctx, page, errs = new_page(b, {'signedIn': True, 'profile': {'id': 'u-1', 'name': 'م', 'role': 'courier', 'status': 'active', 'emp_id': 'TEST-01', 'must_change': True}})
    page.goto(BASE); page.wait_for_selector('#pwform')
    check('first login asks for a new password', page.locator('#pw-new').count() == 1)
    ctx.close()

    # 11) English switch
    ctx, page, errs = new_page(b, {'signedIn': True})
    page.goto(BASE + '#/home'); page.wait_for_selector('.avatar')
    page.click('.avatar'); page.click('[data-act="switchLang"]'); page.wait_for_timeout(300)
    check('switching to English flips direction and text', page.evaluate('document.documentElement.dir') == 'ltr' and 'Start shift' in page.inner_text('#view'))
    ctx.close()
    b.close()
srv.shutdown()
passed = sum(1 for r in results if r[1])
print(f'\n{passed}/{len(results)} checks passed')
sys.exit(0 if passed == len(results) else 1)
