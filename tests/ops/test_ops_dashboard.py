"""Operations page (v23 notes) in the dashboard, against mock-ops.js. The real rules are tested on the database by sql_ops_test.sql."""
import os, threading, http.server, functools
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'shots'); os.makedirs(OUT, exist_ok=True)
PORT = 8123; results = []
def check(n, c, x=''):
    results.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n + (f'  [{x}]' if x and not c else ''))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
MOCK = open(os.path.join(HERE, 'mock-ops.js'), encoding='utf-8').read()
AS = """([uid, lang]) => { const p = __PEOPLE.find(x => x.id === uid); window.__ME = p;
  sb = __mockSb; SRV.on = true; SRV.me = { userId: uid, must: false }; SRV.stamp = 'x';
  DB.users = DB.users.filter(u => u.id !== uid); DB.users.push({ id: uid, name: p.name, role: p.role, status: 'active', username: uid, empId: '' });
  DB.target = 450;
  DB.employees = DB.employees.filter(e => !['E-111', 'E-333', 'E-555'].includes(e.id));
  [['E-111', 'خالد المندوب', '111'], ['E-333', 'ماجد المندوب', '333'], ['E-555', 'سعيد المندوب', '555']].forEach(([id, name, rider]) => DB.employees.push({ id, name, rider, dept: 'operations', job: 'مندوب' }));
  CUR = uid; document.getElementById('loginRoot').innerHTML = ''; document.body.classList.add('authed'); closeModal();
  HS.key = ''; HS.view = null; OPT.key = ''; CASH.key = ''; UI.tab.ops = undefined; LANG = lang || 'ar'; UI.page = 'portal'; render(); return true; }"""
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 1500, 'height': 1000}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    for h in ['https://fonts.googleapis.com/**', 'https://fonts.gstatic.com/**', 'https://cdn.jsdelivr.net/**', 'https://cdn.sheetjs.com/**', 'https://*.supabase.co/**']: pg.route(h, lambda r: r.abort())
    pg.add_init_script(MOCK)
    pg.goto(f'http://localhost:{PORT}/app/dashbord/'); pg.wait_for_timeout(1200)
    def as_(u, lang='ar'): pg.evaluate(AS, [u, lang]); pg.wait_for_timeout(400)
    def go(): pg.evaluate("() => { UI.dr.ops = { from: '2026-12-01', to: '2026-12-04' }; HS.key = ''; go('ops'); }"); pg.wait_for_timeout(700)
    def tab(k): pg.click(f'#view .tabs [data-tab="{k}"]'); pg.wait_for_timeout(600)
    view = lambda: pg.evaluate("() => document.querySelector('#view').textContent")

    # ---------- operations supervisor: today screen first
    as_('u-sup'); go()
    v = view()
    check('the page opens on the Today tab, with four tabs', pg.locator('#view .tabs button').count() == 4 and pg.locator('#view .tabs button.on').get_attribute('data-tab') == 'today')
    check('today tiles: 3 couriers, 1 in shift, 1 not started, 1 on leave, 1 location silent', all(s in v for s in ['المناديب النشطون', 'في الشفت الآن', 'لم يبدأ', 'في إجازة', 'الموقع منقطع']) and 'بلا موقع منذ 45 دقيقة' in v, v[:400])
    check('HungerStation day 04 Dec: 2 of 2 need a look, +2.5 app hours and one without an app shift', 'تقرير هنقرستيشن ليوم' in v and '2 من 2 مندوب' in v and '+2.5' in v and 'لا شفت في التطبيق' in v)
    check('cash above 500 card lists خالد with 900', 'نقد أعلى من 500 ريال' in v and '900' in v)
    row = pg.evaluate("() => [...document.querySelectorAll('#view table')][0].textContent")
    check('a test shift is listed in shift with a "test" tag', 'سعيد المندوب' in row and 'تجربة' in row and 'في الشفت منذ' in row, row[:200])
    pg.screenshot(path=os.path.join(OUT, '1-today.png'), full_page=True)

    # ---------- performance
    tab('perf'); v = view()
    rows = pg.evaluate("() => [...document.querySelectorAll('#view table')].pop().querySelectorAll('tbody tr').length")
    order = pg.evaluate("() => [...[...document.querySelectorAll('#view table')].pop().querySelectorAll('tbody tr')].map(r => r.dataset.r)")
    check('ranked by revenue: 111, 333, 555 (333 has more orders but ranks second)', order == ['111', '333', '555'], str(order))
    check('supervisor sees no revenue amounts', 'المستحق' not in v and '730' not in v and '560' not in v)
    check('day achievement tile 120% (average over the 3 who worked, target 18 = 450 ÷ 25)', 'تحقيق اليوم' in v and '120%' in v and '18 (450 ÷ 25)' in v)
    check('month achievement tile 10% from 01 Dec', 'تحقيق الشهر' in v and '10%' in v)
    check('UTR team average 2.67 with 2 below it', 'UTR' in v and '2.67' in v and '2 أقل منه' in v)
    check('deducted 3, stacked 6, no-shows 1 in a tile', 'الطلبات المخصومة' in v and 'المجمّعة 6 · الغياب 1' in v)
    check('wallet total 1,020 from 04 Dec only, one older balance left out, 1 above 500', '1,020' in v and '1 فوق 500' in v and 'أرصدة أقدم غير محسوبة' in v)
    r111 = pg.evaluate("() => [...[...document.querySelectorAll('#view table')].pop().querySelectorAll('tbody tr')].find(r => r.dataset.r === '111').textContent")
    check('111 row: 2.5 UTR marked, 111% day, 13% month, wallet date', '2.5' in r111 and '111%' in r111 and '13%' in r111)
    pg.screenshot(path=os.path.join(OUT, '2-perf.png'), full_page=True)
    pg.click('#view tr[data-r="555"]'); pg.wait_for_timeout(600)
    mv = pg.inner_text('#modalRoot')
    check('courier detail shows UTR, app hours 7.5, difference +2.5, day 56% and month 2%', 'UTR' in mv and '7.5' in mv and '+2.5' in mv and '56%' in mv and '2%' in mv, mv[:300])
    pg.evaluate("() => closeModal()")

    # ---------- quality
    tab('quality'); v = view()
    check('segment table this month against last month', 'الفئات: هذا الشهر مقابل الشهر الماضي' in v)
    check('at-risk list: خالد (quality 95% → 90%), not ماجد', '1 مندوب نزلت' in v and 'خالد المندوب' in v and '95%' in v and 'ماجد المندوب' not in pg.evaluate("() => [...document.querySelectorAll('#view table')].pop().textContent"))
    pg.screenshot(path=os.path.join(OUT, '3-quality.png'), full_page=True)

    # ---------- violations: the supervisor cannot close
    tab('viol'); v = view()
    check('violation listed open; supervisor has no close button', 'مفتوحة' in v and pg.locator('#view [data-act="hsFollowClose"]').count() == 0)

    # ---------- the operations manager closes it
    as_('u-om'); go(); tab('viol')
    check('operations manager sees the close button', pg.locator('#view [data-act="hsFollowClose"]').count() == 1)
    pg.click('#view [data-act="hsFollowClose"]'); pg.wait_for_timeout(300)
    pg.fill('#modalRoot textarea', 'تم تنبيه المندوب'); pg.click('#modalRoot button[type="submit"]'); pg.wait_for_timeout(900)
    v = view()
    check('closed with the name and the note, sent to hs_follow_close', 'مغلقة' in v and 'تم تنبيه المندوب' in v and any(c[0] == 'hs_follow_close' for c in pg.evaluate("() => __OS.calls")))
    pg.screenshot(path=os.path.join(OUT, '4-viol.png'), full_page=True)
    pg.evaluate("() => go('alerts')"); pg.wait_for_timeout(500)
    check('operations manager: cash notice in the alerts', 'نقد أعلى من الحد' in view() and 'خالد المندوب يحمل نقداً أعلى من الحد' in view())

    # ---------- finance: amounts and the cash notice
    as_('u-fin'); pg.evaluate("() => go('alerts')"); pg.wait_for_timeout(500)
    check('finance: cash notice in the alerts', 'خالد المندوب يحمل نقداً أعلى من الحد' in view())

    # ---------- CEO: no cash notice (not in the list the user named)
    as_('u-ceo'); go(); tab('perf'); v = view()
    check('CEO sees the revenue on the podium (730)', '730' in v)
    pg.evaluate("() => go('alerts')"); pg.wait_for_timeout(500)
    check('CEO: no cash notice', 'يحمل نقداً أعلى من الحد' not in view())

    # ---------- English
    as_('u-sup', 'en'); go(); v = view()
    check('English today screen', 'In a shift now' in v and 'Not started' in v)
    check('no page errors', not errs, '; '.join(errs[:3]))
    b.close()
srv.shutdown()
print(f'\n{sum(results)}/{len(results)} passed')
