"""The courier app inside the Android app (android-app/): a fake Capacitor bridge stands in for the phone.
Checks readiness card, shift start blocked until ready, the phone's tracking service started with the shift token
and stopped after, what the home card shows from it, no service worker, phone notification for a new message,
and that the browser app is unchanged. (The real phone side is tested on an Android emulator in CI.)"""
import json, os, sys, time, threading, http.server, functools
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); HERE = os.path.dirname(os.path.abspath(__file__))
PORT = 8141; BASE = f'http://localhost:{PORT}/app/courier-v2/'; results = []
MOCK = open(os.path.join(ROOT, 'tests', 'courier-v2', 'mock-supabase.js'), encoding='utf-8').read()
def check(n, c, x=''):
    results.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n + (f'  [{x}]' if x and not c else ''))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
FAKE = """(() => {
  const st = window.__NATSTATUS;
  const N = window.__NAT = { calls: [], notes: [], st, track: null, stopped: 0, trk: { running: false, location: true, gps: true, fixAt: 0, sentAt: 0, result: '' } };
  window.Capacitor = {
    getPlatform: () => 'android',
    nativePromise(p, m, o) {
      N.calls.push(p + '.' + m);
      if (p === 'OrDevice' && m === 'status') return Promise.resolve({ ...N.st });
      if (p === 'OrDevice' && m === 'battery') { N.st.battery = true; return Promise.resolve(); }
      if (p === 'OrDevice' && m === 'notifications') { N.st.notifications = true; return Promise.resolve({ granted: true }); }
      if (p === 'OrDevice' && m === 'notify') { N.notes.push(o); return Promise.resolve(); }
      if (p === 'OrDevice' && m === 'trackStart') { N.track = o; N.trk.running = true; return Promise.resolve(); }
      if (p === 'OrDevice' && m === 'trackStop') { N.stopped++; N.trk.running = false; return Promise.resolve(); }
      if (p === 'OrDevice' && m === 'trackStatus') return Promise.resolve({ ...N.trk });
      return Promise.resolve({});
    },
    nativeCallback() { return 'x'; }
  };
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => !!window.__hidden });
})();"""
def page(b, cfg, nat, app=True):
    ua = 'Mozilla/5.0 (Linux; Android 14) Chrome/130 Mobile' + (' OceanRiseApp/1' if app else '')
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, locale='ar-SA', user_agent=ua, permissions=['geolocation', 'camera'],
                        geolocation={'latitude': 21.54, 'longitude': 39.17, 'accuracy': 15})
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.add_init_script('window.__MOCK = ' + json.dumps(cfg) + '; window.__NATSTATUS = ' + json.dumps(nat) + ';')
    if app: pg.add_init_script(FAKE)
    pg.add_init_script(MOCK)
    for h in ['https://fonts.googleapis.com/**', 'https://fonts.gstatic.com/**', 'https://cdn.jsdelivr.net/npm/leaflet**']: pg.route(h, lambda r: r.abort())
    return ctx, pg, errs
def wait(pg, expr, ms=8000):
    end = time.time() + ms / 1000
    while time.time() < end:
        if pg.evaluate(expr): return True
        pg.wait_for_timeout(100)
    return False
NOT_READY = {'location': True, 'gps': True, 'notifications': False, 'battery': False, 'maker': 'xiaomi', 'android': 34, 'version': '1.0.7'}
READY = {**NOT_READY, 'notifications': True, 'battery': True, 'maker': 'samsung'}
base = {'signedIn': True, 'backendReady': True}
with sync_playwright() as p:
    b = p.chromium.launch()
    # 1. phone not ready, no shift: card on home, start blocked, fix buttons
    ctx, pg, errs = page(b, {**base, 'activeShift': False}, NOT_READY)
    pg.goto(BASE); wait(pg, "!!document.querySelector('.appready')")
    card = pg.inner_text('.appready') if pg.locator('.appready').count() else ''
    check('home: "جهّز جوالك للتتبع" card with the 2 missing steps and the done one', 'جهّز جوالك للتتبع' in card and 'إيقاف توفير البطارية' in card and 'السماح بالإشعارات' in card and pg.locator('.ap-i.ok').count() == 1, card)
    check('Xiaomi: auto start tip', 'التشغيل التلقائي' in card)
    rep = [c for c in pg.evaluate('window.__calls') if c.get('name') == 'courier_app_report']
    check('management told: android, not ready, what is missing', rep and rep[0]['args']['p_app'] == 'android' and rep[0]['args']['p_ready'] is False and rep[0]['args']['p_info']['battery'] is False, json.dumps(rep[:1]))
    check('no service worker in the app', pg.evaluate("navigator.serviceWorker.getRegistrations().then(r => r.length)") == 0)
    pg.screenshot(path=os.path.join(HERE, 'ready-card.png'), full_page=True)
    pg.goto(BASE + '#/shift?m=start'); wait(pg, "!!document.querySelector('#sf-body .appready')")
    check('shift start blocked until the phone is ready', pg.locator('#sf-body .appready').count() == 1 and pg.locator('video').count() == 0)
    pg.click('#sf-body [data-act=apFix][data-w=battery]'); pg.wait_for_timeout(400)
    pg.click('#sf-body [data-act=apFix][data-w=notifications]'); pg.wait_for_timeout(800)
    check('fix buttons open the phone settings (battery, notifications)', 'OrDevice.battery' in pg.evaluate('window.__NAT.calls') and 'OrDevice.notifications' in pg.evaluate('window.__NAT.calls'))
    check('once ready, the start goes on to location and camera', wait(pg, "!document.querySelector('#sf-body .appready')"), pg.inner_text('#sf-body')[:200])
    check('no page errors (1)', not errs, ' | '.join(errs[:3])); ctx.close()

    # 2. ready phone with a running shift: the phone's tracking service gets this shift's token
    ctx, pg, errs = page(b, {**base, 'activeShift': True}, READY)
    pg.goto(BASE); wait(pg, "!!(window.__NAT && window.__NAT.track)")
    o = pg.evaluate('window.__NAT.track') or {}
    check('shift running: tracking service started with the shift token, server address and the fixed notification text',
          o.get('token') == 'f' * 48 and o.get('base') == 'https://cvldaddhjgaaqkacdfpe.supabase.co' and o.get('anon', '').startswith('eyJ') and 'أثناء المناوبة فقط' in o.get('text', ''), json.dumps(o, ensure_ascii=False)[:300])
    check('token asked from the server (courier_track_token)', [c for c in pg.evaluate('window.__calls') if c.get('name') == 'courier_track_token'])
    check('no ready card when the phone is ready', pg.locator('.appready').count() == 0)
    pg.evaluate("Object.assign(window.__NAT.trk, { lat: 21.55, lng: 39.18, acc: 9, fixAt: Date.now() - 5000, sentAt: Date.now() - 3000, result: 'ok' })")
    wait(pg, "document.querySelector('.card.loc') && document.querySelector('.card.loc').classList.contains('on')", 20000)
    note = pg.inner_text('.card.loc')
    check('home: location on, last sent time from the phone, and the note that it keeps going', 'on' in pg.get_attribute('.card.loc', 'class') and 'يكمل إرسال موقعك حتى لو طلعت من التطبيق' in note, note)
    check('the page does not send location itself in the app', not [c for c in pg.evaluate('window.__calls') if c.get('name') == 'courier_location_ping'])
    pg.evaluate("window.__NAT.trk.location = false"); wait(pg, "document.querySelector('.card.loc').classList.contains('denied')", 20000)
    check('location permission taken away: red card + server told "denied"', 'denied' in pg.get_attribute('.card.loc', 'class') and [c for c in pg.evaluate('window.__calls') if c.get('name') == 'courier_location_state' and c['args']['p_state'] == 'denied'])
    pg.evaluate("window.__NAT.trk.location = true")
    # new message while the app is in the background -> phone notification (inbox is polled every minute)
    pg.evaluate("""window.__hidden = true; window.__db.notification_recipients.unshift({ notification_id: 'n9', read_at: null, created_at: new Date().toISOString(),
      notifications: { id: '99999999-9999-9999-9999-999999999999', title: 'رد على طلبك', body: 'تمت الموافقة على السلفة', kind: 'request_update', created_at: new Date().toISOString(), sender_name: 'المالية' } })""")
    got = wait(pg, "window.__NAT.notes.length > 0", 70000)
    n = pg.evaluate('window.__NAT.notes')
    check('new message in the background: phone notification (only the new one)', got and len(n) == 1 and n[0]['title'] == 'رد على طلبك', json.dumps(n, ensure_ascii=False))
    check('no page errors (2)', not errs, ' | '.join(errs[:3])); ctx.close()

    # 3. shift over -> tracking service stopped
    ctx, pg, errs = page(b, {**base, 'activeShift': True}, READY)
    pg.goto(BASE); wait(pg, "!!(window.__NAT && window.__NAT.track)")
    pg.evaluate("import('/app/courier-v2/js/core/location.js').then(m => m.stop())"); pg.wait_for_timeout(400)
    check('shift over: tracking service stopped (notification goes away)', pg.evaluate('window.__NAT.stopped') >= 1 and pg.evaluate('window.__NAT.trk.running') is False)
    ctx.close()

    # 4. browser (no app): nothing of this shows
    ctx, pg, errs = page(b, {**base, 'activeShift': False}, READY, app=False)
    pg.goto(BASE); wait(pg, "!!document.querySelector('.shift')"); pg.wait_for_timeout(600)
    check('browser: no readiness card, no app report', pg.locator('.appready').count() == 0 and not [c for c in pg.evaluate('window.__calls') if c.get('name') == 'courier_app_report'])
    check('no page errors (4)', not errs, ' | '.join(errs[:3])); ctx.close()
    b.close()
print(f'\n{sum(results)}/{len(results)} passed'); sys.exit(0 if all(results) else 1)
