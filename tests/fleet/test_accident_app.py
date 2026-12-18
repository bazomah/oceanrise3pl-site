"""Fleet phase 2 in the mobile app (mocked Supabase): the courier's accident report and the technician's review."""
import json, sys, os, time
sys.path.insert(0, os.path.dirname(__file__))
import importlib.util
spec = importlib.util.spec_from_file_location('fa', os.path.join(os.path.dirname(__file__), 'test_fleet_app.py'))
src = open(os.path.join(os.path.dirname(__file__), 'test_fleet_app.py')).read().split('srv = serve()')[0].replace('PORT = 8101', 'PORT = 8102')
g = {'__file__': os.path.join(os.path.dirname(__file__), 'test_fleet_app.py'), '__name__': 'fa'}
exec(src, g)
serve, new_page, wait_js, rpcs, check, real_errors, sheet_text, IMG, BASE, results, now, TECH_PROFILE = (g[k] for k in ['serve', 'new_page', 'wait_js', 'rpcs', 'check', 'real_errors', 'sheet_text', 'IMG', 'BASE', 'results', 'now', 'TECH_PROFILE'])
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(__file__)

COURIER = {'signedIn': True, 'backendReady': True, 'fleetReady': True, 'accReady': True}
srv = serve()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')

    # ---------- courier: accident report ----------
    ctx, page, errs = new_page(b, COURIER)
    page.goto(BASE + '#/home'); wait_js(page, "!!document.querySelector('[data-act=newReq][data-type=maint]')")
    check('courier: tile reads "accident or fault"', 'حادث' in page.inner_text('[data-act=newReq][data-type=maint]'))
    page.click('[data-act=newReq][data-type=maint]'); wait_js(page, "!!document.querySelector('[data-act=newAccident]')")
    check('courier: accident offered first', page.eval_on_selector_all('#sheet [data-act]', 'e => e.map(x => x.dataset.act)')[0] == 'newAccident')
    page.click('[data-act=newAccident]'); wait_js(page, "!!document.getElementById('acw')")
    page.click('[data-act=acNext]'); page.wait_for_timeout(150)
    check('step 1: must answer the injury question', 'إصابة' in page.inner_text('#ac-err'))
    page.check('input[name=inj][value=yes]', force=True); page.wait_for_timeout(150)
    hrefs = page.eval_on_selector_all('#acw a[href^="tel:"]', 'e => e.map(x => x.getAttribute("href"))')
    check('step 1, injury: ambulance 997, unified 911, traffic 993', hrefs == ['tel:997', 'tel:911', 'tel:993'], str(hrefs))
    page.check('input[name=inj][value=no]', force=True); page.wait_for_timeout(150)
    hrefs = page.eval_on_selector_all('#acw a[href^="tel:"]', 'e => e.map(x => x.getAttribute("href"))')
    check('step 1, no injury: Najm 199033 and traffic, Najm WhatsApp link', hrefs == ['tel:199033', 'tel:993'] and page.locator('#acw a[href="https://wa.me/966920000560"]').count() == 1, str(hrefs))
    page.click('[data-act=acNext]'); wait_js(page, "!!document.querySelector('.carmap')")
    page.click('[data-act=acNext]'); page.wait_for_timeout(150)
    check('step 2: needs a damaged part', 'مكان الضرر' in page.inner_text('#ac-err'))
    page.click('.carmap .z[data-z=back]'); page.click('.carmap .z[data-z=right]')
    check('step 2: tapped parts are marked', page.eval_on_selector_all('.carmap .z.on', 'e => e.map(x => x.dataset.z)') == ['back', 'right'])
    page.click('[data-act=acNext]'); page.wait_for_timeout(150)
    check('step 2: needs the severity', 'شدة' in page.inner_text('#ac-err'))
    check('step 2: severity explained', 'خدوش' in page.inner_text('#acw') and 'الوسائد الهوائية' in page.inner_text('#acw'))
    page.check('input[name=sev][value=medium]', force=True)
    page.screenshot(path=os.path.join(HERE, 'acc-damage.png'))
    page.click('[data-act=acNext]'); wait_js(page, "!!document.getElementById('ac-desc')")
    page.check('input[name=how][value=rear]', force=True); page.wait_for_timeout(100)
    check('step 3: description started from the kind of accident', 'صدمتني مركبة من الخلف' in page.input_value('#ac-desc'))
    page.fill('#ac-desc', page.input_value('#ac-desc') + ' عند إشارة طريق الملك فهد.'); page.fill('#ac-op', 'أ ب ج 999')
    page.click('[data-act=acNext]'); wait_js(page, "document.querySelectorAll('#acw .side').length === 4")
    page.click('[data-act=acNext]'); page.wait_for_timeout(150)
    check('step 4: four photos required', 'الأربع' in page.inner_text('#ac-err'))
    for sd in ['front', 'back', 'right', 'left']:
        page.set_input_files(f'#acw input[data-side={sd}]', IMG[sd]); wait_js(page, f"!!document.querySelector('#acw .side.ok input[data-side={sd}]')")
    page.set_input_files('#ac-x', IMG['x']); wait_js(page, "document.querySelectorAll('#acw .thumb').length === 1")
    page.click('[data-act=acNext]'); wait_js(page, "/راجع البلاغ/.test(document.getElementById('acw').innerText)")
    wait_js(page, "/سيُرسل موقعك/.test(document.getElementById('acw').innerText)")
    rv = page.inner_text('#acw')
    check('step 5: summary of everything', all(x in rv for x in ['لا توجد إصابات', 'الخلف', 'اليمين', 'متوسط', 'صدمتني مركبة من الخلف']), rv[:400])
    page.click('[data-act=acBack]'); wait_js(page, "document.querySelectorAll('#acw .side.ok').length === 4")
    check('back keeps the photos', True)
    page.click('[data-act=acNext]'); wait_js(page, "/راجع البلاغ/.test(document.getElementById('acw').innerText)")
    page.click('[data-act=acNext]')
    try: wait_js(page, "/A-001/.test((document.getElementById('sheet')||{}).innerText||'')", 10000)
    except Exception: print('DEBUG', page.evaluate("(document.getElementById('ac-err')||{}).textContent"), errs[-5:], json.dumps([c for c in page.evaluate('window.__calls') if c['kind']=='rpc'][-3:])[:500]); raise
    a = rpcs(page, 'courier_accident_report')[0]['args']['p']
    check('sent: zones, severity, how, description, vehicle', a['zones'] == ['back', 'right'] and a['severity'] == 'medium' and a['how'] == 'rear' and a['injury'] is False and a['vehicleId'] == 'TV-01' and 'الملك فهد' in a['desc'], json.dumps(a)[:300])
    check('sent: four side photos in his folder, one extra, location', sorted(x['side'] for x in a['photos']) == ['back', 'front', 'left', 'right'] and all(x['path'].startswith('TEST-01/mnt/') for x in a['photos'] + a['extra']) and len(a['extra']) == 1 and abs(a['lat'] - 24.7136) < 0.01)
    st = sheet_text(page)
    check('after sending: waits for the technician\'s approved text', 'سيراجع الفني' in st and 'بانتظار الفني' in st, st[:300])
    page.keyboard.press('Escape')
    check('listed in the requests page', 'حادث' in page.inner_text('main'))
    check('courier: no errors', not real_errors(errs), str(real_errors(errs))[:300])
    ctx.close()

    # ---------- courier: approved description shown ----------
    acc = {'id': 'A-005', 'kind': 'accident', 'status': 'open', 'stage': 'fleet', 'opened': '2026-12-18', 'byUser': 'u-1', 'empId': 'TEST-01', 'plate': 'TEST 123', 'injury': False,
           'damage': {'zones': ['back'], 'severity': 'light', 'drivable': True}, 'how': {'type': 'rear'}, 'desc': 'صدموني ورا', 'tech': {'name': 'فني تجريبي'},
           'tri': {'corrected': 'توقفت المركبة عند الإشارة فاصطدمت بها مركبة من الخلف.', 'notes': 'ضرر بسيط في الصدام', 'drivable': True, 'tow': False}, 'timeline': [{'at': now, 'ev': 'reported'}, {'at': now, 'ev': 'referred'}]}
    ctx, page, errs = new_page(b, dict(COURIER, accidents=[{'id': 'A-005', 'data': acc, 'created_at': now}]))
    page.goto(BASE + '#/requests'); wait_js(page, "!!document.querySelector('[data-act=maintDetail][data-id=\"A-005\"]')")
    page.click('[data-act=maintDetail][data-id="A-005"]'); wait_js(page, "!!document.querySelector('#sheet .approved')")
    st = sheet_text(page)
    check('courier: approved description in a box to show, stage "with the fleet manager"', 'توقفت المركبة عند الإشارة' in page.inner_text('#sheet .approved') and 'لدى إدارة الأسطول' in st, st[:300])
    page.screenshot(path=os.path.join(HERE, 'acc-approved.png'))
    ctx.close()

    # ---------- technician: accident first, review and referral ----------
    q = [{'id': 'M-051', 'kind': 'breakdown', 'cat': 'battery', 'issue': 'لا تعمل', 'rank': 2, 'status': 'open', 'stage': 'new', 'opened': '2026-12-18', 'reportedAt': now, 'by': 'فهد', 'byUser': 'u-8'},
         {'id': 'A-002', 'kind': 'accident', 'rank': 1, 'status': 'open', 'stage': 'new', 'opened': '2026-12-18', 'reportedAt': now, 'by': 'سالم', 'byUser': 'u-9', 'injury': True, 'injuryNote': 'رضوض',
          'damage': {'zones': ['front'], 'severity': 'severe', 'drivable': False}, 'how': {'type': 'object'}, 'desc': 'صدمت عمود', 'vehicleId': 'TV-01', 'plate': 'TEST 123',
          'courier': {'name': 'سالم', 'phone': '0500000009'}, 'loc': {'lat': 24.7, 'lng': 46.6, 'at': now}, 'photos': [{'side': 'front', 'path': 'TEST-01/mnt/f.jpg'}]}]
    ctx, page, errs = new_page(b, {'signedIn': True, 'backendReady': True, 'fleetReady': True, 'accReady': True, 'profile': TECH_PROFILE, 'queue': q})
    page.goto(BASE); wait_js(page, "!!document.querySelector('.tcard')")
    heads = page.eval_on_selector_all('h2.prio', 'e => e.map(x => x.innerText)')
    check('tech: accidents are the top group', heads[0].startswith('أولوية قصوى'), str(heads))
    check('tech: injury shown on the card', 'توجد إصابة' in page.inner_text('.tcard[data-id="A-002"]'))
    page.click('.tcard[data-id="A-002"]'); wait_js(page, "!!document.getElementById('sheet')")
    st = sheet_text(page)
    check('tech: accident details (injury, damage, how)', 'رضوض' in st and 'الأمام' in st and 'شديد' in st and 'اصطدام بجسم ثابت' in st, st[:400])
    page.click('#sheet [data-act=tkEnroute]'); wait_js(page, "!!document.querySelector('#sheet [data-act=tkArrived]')")
    page.click('#sheet [data-act=tkArrived]'); wait_js(page, "!!document.querySelector('#sheet [data-act=tkTriage]')")
    check('tech: accident steps use the accident functions', len(rpcs(page, 'acc_enroute')) == 1 and len(rpcs(page, 'acc_arrived')) == 1 and not rpcs(page, 'tech_enroute'))
    page.click('#sheet [data-act=tkTriage]'); wait_js(page, "!!document.getElementById('tri')")
    check('tech: corrected description starts from the courier\'s text', page.input_value('#tri-c') == 'صدمت عمود')
    check('tech: "can it move" follows the courier\'s answer', page.is_checked('#tri input[name=drv][value="0"]'))
    page.click('[type=submit][form=tri]'); page.wait_for_timeout(150)
    check('tech: notes required before referring', 'الملاحظات' in page.inner_text('#tri-err') and not rpcs(page, 'acc_triage'))
    page.fill('#tri-c', 'اصطدمت المركبة بعمود إنارة على طريق الخدمة أثناء تفادي مركبة.'); page.fill('#tri-n', 'تلف الصدام الأمامي والرديتر')
    page.click('#tri label.pill:has(input[name=tow][value="1"])')
    page.click('[type=submit][form=tri]'); wait_js(page, "!document.querySelector('#tri')", 8000)
    a = rpcs(page, 'acc_triage')[0]['args']
    check('tech: referral sent (corrected text, not drivable, tow, notes)', a['p_corrected'].startswith('اصطدمت المركبة بعمود') and a['p_drivable'] is False and a['p_tow'] is True and a['p_notes'] == 'تلف الصدام الأمامي والرديتر', json.dumps(a)[:300])
    page.keyboard.press('Escape'); page.wait_for_timeout(200)
    ok_ = page.locator('.tcard[data-id="A-002"]').count() == 0
    check('tech: referred accident leaves the queue', ok_, str(page.eval_on_selector_all('.tcard', 'e=>e.map(x=>x.dataset.id)')) + str(page.evaluate("!!document.getElementById('sheet')")))
    check('tech: no errors', not real_errors(errs), str(real_errors(errs))[:300])
    ctx.close()
    b.close()
srv.shutdown()
bad = [r for r in results if not r[1]]
print(f'\n{len(results) - len(bad)}/{len(results)} passed')
sys.exit(1 if bad else 0)
