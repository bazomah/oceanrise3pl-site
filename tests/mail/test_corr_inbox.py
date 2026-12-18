"""Incoming email in Correspondence (v32): list, open, route (info@), mark handled, reply with a letter. Uses the correspondence mock."""
import os, json, threading, http.server, functools
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'shots'); os.makedirs(OUT, exist_ok=True)
PORT = 8133; results = []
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

    # ---------- HR: only HR mail
    as_('u-hr'); tab()
    v = pg.inner_text('#view')
    check('HR: "بريد الإدارة" tab with the HR email only, no "البريد العام"', 'بريد الإدارة' in pg.inner_text('#view .tabs') and 'البريد العام' not in pg.inner_text('#view .tabs') and 'GOSI' in v and 'Aramco' not in v and 'HungerStation' not in v, v[:300])
    check('tab badge counts unread mail to handle', '1' in pg.inner_text('#view .tabs [data-tab="maild"]'))
    pg.click('tr[data-act=ibOpen][data-id="2"]'); pg.wait_for_timeout(500)
    m = pg.inner_text('#mform')
    check('open: from, mailbox, department, the email text in a safe frame', 'GOSI' in m and 'hr@oceanrise3pl.com' in m and 'الموارد البشرية' in m and pg.locator('iframe.ibbody').count() == 1 and pg.get_attribute('iframe.ibbody', 'sandbox') is not None)
    frame_text = pg.frame_locator('iframe.ibbody').locator('body').inner_text()
    check('email text shows inside the frame', 'يرجى تحديث بيانات المشتركين' in frame_text, frame_text)
    def bg(): return pg.frame_locator('iframe.ibbody').locator('html').evaluate("e => getComputedStyle(e).filter")
    check('dark theme: email opens in the black version', pg.evaluate("() => THEME") == 'dark' and 'invert' in bg() and pg.locator('.ibview .chipbtn.on[data-v=dark]').count() == 1, bg())
    pg.screenshot(path=os.path.join(OUT, '7-inbox-dark.png'))
    pg.click('.ibview [data-v=light]'); pg.wait_for_timeout(400)
    check('switch to the white version', bg() == 'none' and pg.locator('.ibview .chipbtn.on[data-v=light]').count() == 1 and 'يرجى تحديث' in pg.frame_locator('iframe.ibbody').locator('body').inner_text(), bg())
    pg.screenshot(path=os.path.join(OUT, '8-inbox-light.png'))
    pg.click('.ibview [data-v=dark]'); pg.wait_for_timeout(400)
    check('switch back to the black version', 'invert' in bg())
    check('HR cannot route (only the Executive office)', pg.locator('#ibDept').count() == 0)
    pg.click('[data-act=ibDone]'); pg.wait_for_timeout(300); pg.fill('#f-note', 'تم التحديث في منصة التأمينات'); pg.click('#mform [type=submit]'); pg.wait_for_timeout(600)
    check('mark handled with a note', pg.evaluate("() => __CS.inbox[1].status") == 'done' and pg.evaluate("() => __CS.inbox[1].done_note") == 'تم التحديث في منصة التأمينات')
    check('handled mail leaves "بانتظار المعالجة"', 'GOSI' not in pg.inner_text('#view .ibl') if pg.locator('#view .ibl').count() else True)

    # ---------- CEO: routes info@ mail
    as_('u-ceo'); tab('mailg')
    tb = pg.inner_text('#view .tabs')
    check('CEO: both tabs "البريد العام" and "بريد الإدارة"', 'البريد العام' in tb and 'بريد الإدارة' in tb, tb)
    v = pg.inner_text('#view .ibl')
    check('"البريد العام" lists only info@ mail, marked "بانتظار التحويل"', 'Aramco' in v and 'HungerStation' not in v and 'GOSI' not in v and 'بانتظار التحويل' in v, v[:400])
    tab('maild'); v = pg.inner_text('#view .ibl')
    check('"بريد الإدارة" lists the departments\' mail, not info@', 'HungerStation' in v and 'Aramco' not in v, v[:400])
    tab('mailg')
    pg.screenshot(path=os.path.join(OUT, '5-inbox-list.png'))
    pg.evaluate("() => { THEME = 'light'; applyShell(); }")
    pg.click('tr[data-act=ibOpen][data-id="1"]'); pg.wait_for_timeout(600)
    check('light theme: email opens in the white version', pg.locator('.ibview .chipbtn.on[data-v=light]').count() == 1)
    pg.evaluate("() => { THEME = 'dark'; applyShell(); }")
    check('scripts inside an email do not run', pg.evaluate("() => window.__XSS") is None)
    check('attachment listed with download', 'RFQ.pdf' in pg.inner_text('#mform') and pg.locator('[data-act=ibFile]').count() == 1)
    pg.screenshot(path=os.path.join(OUT, '6-inbox-open.png'))
    pg.select_option('#ibDept', 'ops'); pg.click('[data-act=ibRoute]'); pg.wait_for_timeout(700)
    check('route info@ mail to Operations', pg.evaluate("() => __CS.inbox[0].dept") == 'ops' and 'تم التحويل إلى العمليات' in toasts(), toasts())

    # ---------- Operations: gets the routed mail, replies with a letter
    as_('u-ops'); tab()
    v = pg.inner_text('#view')
    check('Operations has no "البريد العام" tab', 'البريد العام' not in pg.inner_text('#view .tabs'))
    check('Operations now sees the routed Aramco mail and its own', 'Aramco' in v and 'HungerStation' in v and 'GOSI' not in v)
    pg.click('tr[data-act=ibOpen][data-id="1"]'); pg.wait_for_timeout(500)
    pg.click('[data-act=ibReply]'); pg.wait_for_timeout(700)
    ed = pg.evaluate("() => CED && CED.row ? { kind: CED.row.kind, dept: CED.row.dept, to: CED.row.to_external, subj: document.querySelector('#ltSubj').value } : null")
    check('"رد بخطاب" opens a new outgoing letter of Operations to the sender, subject "رد: …"', ed and ed['kind'] == 'out' and ed['dept'] == 'ops' and 'Aramco Procurement' in ed['to'] and 'procurement@aramco.com' in ed['to'] and ed['subj'].startswith('رد: طلب عرض سعر'), json.dumps(ed, ensure_ascii=False))
    check('no script errors', not errs, ' | '.join(errs[:3]))
    b.close()
srv.shutdown()
print(f'\n{sum(results)}/{len(results)} passed')
