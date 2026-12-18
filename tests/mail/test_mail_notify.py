"""Incoming email in Correspondence (v32): list, open, route (info@), mark handled, reply with a letter. Uses the correspondence mock."""
import os, json, threading, http.server, functools
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'shots'); os.makedirs(OUT, exist_ok=True)
PORT = 1+8133; results = []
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
SEED = """() => { const S = __CS; S.members.exec = ['u-ceo'];
  S.inbox = [
    { id: 1, box: 'general', box_email: 'info@oceanrise3pl.com', dept: null, from_email: 'procurement@aramco.com', from_name: 'Aramco Procurement', subject: 'طلب عرض سعر خدمات توصيل', summary: 'نرجو تزويدنا بعرض سعر لخدمات التوصيل في جدة', body_html: '<p dir="rtl">السادة أوشن رايز،</p><p dir="rtl">نرجو تزويدنا بعرض سعر لخدمات التوصيل في جدة.</p><script>parent.__XSS = 1</script>', received_at: '2026-12-11T06:30:00Z', atts: [{ name: 'RFQ.pdf', size: 52000, path: '1/1-RFQ.pdf' }], files: 1, status: 'new' },
    { id: 2, box: 'hr', box_email: 'hr@oceanrise3pl.com', dept: 'hr', from_email: 'gosi@gov.sa', from_name: 'GOSI', subject: 'تحديث بيانات المشتركين', summary: 'يرجى تحديث بيانات المشتركين', body_html: '<p>يرجى تحديث بيانات المشتركين.</p>', received_at: '2026-12-11T05:00:00Z', atts: [], files: 0, status: 'new' },
    { id: 3, box: 'ops', box_email: 'operation@oceanrise3pl.com', dept: 'ops', from_email: 'ops@hungerstation.com', from_name: 'HungerStation', subject: 'Weekly ops report', summary: 'Weekly numbers', body_html: '<p>Weekly numbers</p>', received_at: '2026-12-10T05:00:00Z', atts: [], files: 0, status: 'new' }];
}"""
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 1440, 'height': 950}); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    for h in ['https://fonts.googleapis.com/**', 'https://fonts.gstatic.com/**', 'https://cdn.jsdelivr.net/**', 'https://cdn.sheetjs.com/**', 'https://*.supabase.co/**']: pg.route(h, lambda r: r.abort())
    pg.add_init_script(MOCK)
    pg.goto(f'http://localhost:{PORT}/app/dashbord/'); pg.wait_for_timeout(1200)
    pg.evaluate(SEED)
    def as_(u):
        pg.evaluate(AS, u); pg.wait_for_timeout(400); pg.evaluate("() => applyShell()"); pg.wait_for_timeout(150)
    def toasts(): return pg.evaluate("() => [...document.querySelectorAll('#toasts .toast')].map(t => t.innerText).join(' | ')")
    def tab(k='maild'):
        pg.evaluate("k => { go('corr'); UI.tab.corr = k; render(); }", k); pg.wait_for_timeout(700)

    def badge(): return pg.evaluate("() => { const b = document.querySelector('#nav [data-p=corr] .badge'); return b ? b.innerText : ''; }")
    def me_load():
        pg.evaluate("() => { document.querySelectorAll('#toasts .toast').forEach(t => t.remove()); return corrMeLoad(true); }"); pg.wait_for_timeout(500)
    def add(id_, dept, subj):
        pg.evaluate("([i, d, s]) => __CS.inbox.push({ id: i, box: d || 'general', box_email: (d || 'info') + '@oceanrise3pl.com', dept: d, from_email: 'x@y.com', from_name: 'X', subject: s, summary: s, body_html: '<p>x</p>', received_at: new Date().toISOString(), atts: [], files: 0, status: 'new' })", [id_, dept, subj])

    # ---------- CEO: badge counts unopened new email in both mailboxes, before the mail tab is opened
    as_('u-ceo'); me_load(); pg.evaluate("() => applyShell()")
    check('menu badge on المراسلات counts the 3 unopened emails', badge() == '3', badge())
    check('no alert on the first check (nothing new yet)', 'بريد جديد' not in toasts())
    add(4, None, 'استفسار عميل جديد'); me_load()
    check('new info@ email: alert "وصل بريد جديد في البريد العام"', 'وصل بريد جديد في البريد العام' in toasts(), toasts())
    check('badge goes up to 4', badge() == '4', badge())
    pg.evaluate("() => { go('corr'); UI.tab.corr = 'mailg'; render(); }"); pg.wait_for_timeout(700)
    check('the new email is in "البريد العام" with its tab count', 'استفسار عميل جديد' in pg.inner_text('#view .ibl') and '2' in pg.inner_text('#view .tabs [data-tab="mailg"]'))
    pg.click('tr[data-act=ibOpen][data-id="4"]'); pg.wait_for_timeout(600)
    check('opening it lowers the badge to 3', badge() == '3', badge())
    pg.evaluate("() => closeModal()"); pg.wait_for_timeout(200)

    # ---------- HR: only HR email alerts
    as_('u-hr'); me_load()
    add(5, None, 'بريد عام آخر'); me_load()
    check('HR gets no alert for info@ email', 'بريد جديد' not in toasts(), toasts())
    add(6, 'hr', 'طلب شهادة راتب'); me_load()
    check('HR gets "وصل بريد جديد في بريد الإدارة" for HR email', 'وصل بريد جديد في بريد الإدارة' in toasts(), toasts())
    pg.screenshot(path=os.path.join(OUT, '7-new-mail-toast.png'))

    # ---------- before v40 (corr_me without the email counts): tabs work, no alert, no errors
    pg.evaluate("() => { __CS.noMailMe = true; }")
    as_('u-ceo'); me_load(); add(7, None, 'قبل التحديث'); me_load()
    pg.evaluate("() => { go('corr'); UI.tab.corr = 'mailg'; render(); }"); pg.wait_for_timeout(800)
    check('before v40: no alert, general tab still lists email', 'بريد جديد' not in toasts() and 'قبل التحديث' in pg.inner_text('#view .ibl'))
    pg.screenshot(path=os.path.join(OUT, '8-general-tab.png'))
    check('no script errors', not errs, ' | '.join(errs[:3]))
    b.close()
srv.shutdown()
print(f'\n{sum(results)}/{len(results)} passed')
