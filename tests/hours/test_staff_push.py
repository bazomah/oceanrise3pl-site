"""Device notifications for office staff in the dashboard (v40): off by default, turned on and off by the employee himself."""
import os, json, threading, http.server, functools
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
HERE = os.path.join(ROOT, 'tests', 'correspondence'); OUT = os.path.join(HERE, 'shots'); os.makedirs(OUT, exist_ok=True)
PORT = 7+8133; results = []
def check(n, c, x=''):
    results.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n + (f'  [{x}]' if x and not c else ''))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
MOCK = open(os.path.join(ROOT, 'tests', 'correspondence', 'mock-corr.js'), encoding='utf-8').read()
AS = """uid => { const p = __PEOPLE.find(x => x.id === uid); window.__ME = p;
  sb = __mockSb; SRV.on = true; SRV.me = { userId: uid, must: false }; SRV.stamp = 'x';
  if (!DB.users.find(u => u.id === uid)) DB.users.push({ id: uid, name: p.name, role: p.role, status: 'active', username: uid });
  CUR = uid; document.getElementById('loginRoot').innerHTML = ''; document.body.classList.add('authed');
  const ov = document.getElementById('ltrov'); if (ov) ov.remove(); CED = null; closeModal();
  coReset(); LANG = 'ar'; UI.page = 'overview'; render(); return true; }"""

STUB = """
window.__push = { subs: 0, unsubs: 0, perm: window.__PERM || 'granted' };
const fakeSub = { endpoint: 'https://fcm.googleapis.com/fcm/send/fake-dashboard', toJSON() { return { endpoint: this.endpoint, keys: { p256dh: 'A'.repeat(87), auth: 'B'.repeat(22) } }; }, unsubscribe() { window.__push.unsubs++; window.__push.has = false; return Promise.resolve(true); } };
PushManager.prototype.getSubscription = function () { return Promise.resolve(window.__push.has ? fakeSub : null); };
PushManager.prototype.subscribe = function (o) { window.__push.subs++; window.__push.key = o && o.applicationServerKey && o.applicationServerKey.length; window.__push.has = true; return Promise.resolve(fakeSub); };
Object.defineProperty(Notification, 'permission', { get: () => window.__push.permNow || 'default' });
Notification.requestPermission = () => { window.__push.permNow = window.__push.perm; return Promise.resolve(window.__push.perm); };
"""
RPCS = """() => { const r = __mockSb.rpc.bind(__mockSb); window.__rpcs = [];
  __mockSb.rpc = (fn, a) => { window.__rpcs.push([fn, a]); if (fn === 'push_subscribe' || fn === 'push_unsubscribe') return Promise.resolve({ data: true, error: null }); return r(fn, a); }; }"""
def run(perm):
    ctx = b.new_context(viewport={'width': 1440, 'height': 950}); pg = ctx.new_page(); errs = []
    if perm == 'granted': ctx.grant_permissions(['notifications'], origin=f'http://localhost:{PORT}')
    pg.on('pageerror', lambda e: errs.append(str(e)))
    for h in ['https://fonts.googleapis.com/**', 'https://fonts.gstatic.com/**', 'https://cdn.jsdelivr.net/**', 'https://cdn.sheetjs.com/**', 'https://*.supabase.co/**']: pg.route(h, lambda r: r.abort())
    pg.add_init_script(f"window.__PERM = '{perm}';"); pg.add_init_script(MOCK); pg.add_init_script(STUB)
    pg.goto(f'http://localhost:{PORT}/app/dashbord/'); pg.wait_for_timeout(1200)
    pg.evaluate(RPCS); pg.evaluate(AS, 'u-hr'); pg.wait_for_timeout(300)
    pg.evaluate("() => { go('portal'); }"); pg.wait_for_timeout(800)
    return ctx, pg, errs
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx, pg, errs = run('granted')
    v = pg.inner_text('#view')
    check('بوابتي shows "إشعارات الجهاز", off until the employee turns it on', 'إشعارات الجهاز' in v and pg.locator('[data-act=dpOn]').count() == 1 and 'تسجيل انصرافك التلقائي' in v, v[:300])
    check('nothing subscribed before he chooses', pg.evaluate("() => window.__push.subs") == 0 and not any(x[0] == 'push_subscribe' for x in pg.evaluate("() => __rpcs")))
    pg.click('[data-act=dpOn]'); pg.wait_for_timeout(1500)
    reg = pg.evaluate("async () => { const r = await navigator.serviceWorker.getRegistration('/app/dashbord/'); return r ? r.scope : null; }")
    check('turning on registers the dashboard notification worker', reg and reg.endswith('/app/dashbord/'), str(reg))
    calls = [x for x in pg.evaluate("() => __rpcs") if x[0] == 'push_subscribe']
    check('device saved to his account with the public key', len(calls) == 1 and calls[0][1]['p_endpoint'].endswith('fake-dashboard') and pg.evaluate("() => window.__push.key") == 65, str(calls)[:200])
    check('card says it is on, with a turn-off button', 'مفعّلة على هذا الجهاز' in pg.inner_text('#view') and pg.locator('[data-act=dpOff]').count() == 1)
    pg.screenshot(path=os.path.join(ROOT, 'tests', 'hours', 'staff-push-on.png'))
    lang = pg.evaluate("async () => { const c = await caches.open('or-dash-prefs'); const r = await c.match('/__lang'); return r ? r.text() : null; }")
    check('the worker knows the dashboard language', lang == 'ar', str(lang))
    pg.click('[data-act=dpOff]'); pg.wait_for_timeout(300); pg.click('#modalRoot [type=submit], #modalRoot .btn.pri'); pg.wait_for_timeout(800)
    check('turning off removes the device', any(x[0] == 'push_unsubscribe' for x in pg.evaluate("() => __rpcs")) and pg.evaluate("() => window.__push.unsubs") == 1 and pg.locator('[data-act=dpOn]').count() == 1)
    check('no script errors', not errs, ' | '.join(errs[:3]))
    ctx.close()
    ctx, pg, errs = run('denied')
    pg.click('[data-act=dpOn]'); pg.wait_for_timeout(800)
    check('refused in the browser: explains how to allow, nothing saved', 'محظورة' in pg.inner_text('#view') and not any(x[0] == 'push_subscribe' for x in pg.evaluate("() => __rpcs")))
    ctx.close()
    b.close()
srv.shutdown()
print(f'\n{sum(results)}/{len(results)} passed')
