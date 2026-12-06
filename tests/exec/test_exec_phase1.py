"""Executive phase 1: month/day achievement on the home page and the summary report, period lines, approved/pending amounts.
Runs against tests/ops/mock-ops.js (fixed HungerStation figures: 111 = 60 orders in 3 days, 333 = 70 in 2, 555 = 10 in 1; target 450)."""
import os, sys, threading, http.server, functools, re
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'shots'); os.makedirs(OUT, exist_ok=True)
PORT = 8171; results = []
def check(n, c, x=''):
    results.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n + (f'  [{x}]' if x and not c else ''))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
MOCK = open(os.path.join(ROOT, 'tests', 'ops', 'mock-ops.js'), encoding='utf-8').read()
AS = """([uid, lang]) => { const p = __PEOPLE.find(x => x.id === uid); window.__ME = p;
  sb = __mockSb; SRV.on = true; SRV.me = { userId: uid, must: false }; SRV.stamp = 'x';
  DB.users = DB.users.filter(u => u.id !== uid); DB.users.push({ id: uid, name: p.name, role: p.role, status: 'active', username: uid, empId: '' });
  DB.target = 450;
  DB.requests = DB.requests.filter(r => !String(r.id).startsWith('REQ-X'));
  DB.requests.push({ id: 'REQ-X1', type: 'advance', status: 'approved', amount: 1000, date: today(), from: 'x', workflow: [] },
                   { id: 'REQ-X2', type: 'advance', status: 'rejected', amount: 2000, date: today(), from: 'x', workflow: [] },
                   { id: 'REQ-X3', type: 'advance', status: 'pending', amount: 500, date: today(), from: 'x', workflow: [{ role: 'ceo', status: 'current' }] });
  CUR = uid; document.getElementById('loginRoot').innerHTML = ''; document.body.classList.add('authed'); closeModal();
  EXEC.key = ''; HS.key = ''; LANG = lang || 'ar'; UI.page = 'overview'; render(); return true; }"""
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1400, 'height': 1000}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    for h in ['https://fonts.googleapis.com/**', 'https://fonts.gstatic.com/**', 'https://cdn.jsdelivr.net/**', 'https://cdn.sheetjs.com/**', 'https://*.supabase.co/**']: pg.route(h, lambda r: r.abort())
    pg.add_init_script(MOCK)
    pg.goto(f'http://localhost:{PORT}/app/dashbord/'); pg.wait_for_timeout(1200)
    pg.evaluate(AS, ['u-ceo', 'ar']); pg.wait_for_timeout(800)
    rng = pg.evaluate("() => execRange()"); td = pg.evaluate("() => today()")
    calls = pg.evaluate("() => __OS.calls.filter(c => c[0] === 'hs_summary').map(c => c[1])")
    check('home page asks for the current month to date', {'d1': td[:8] + '01', 'd2': td} in calls, str(calls))
    v = pg.evaluate("() => document.querySelector('#view').textContent")
    gauges = pg.evaluate("() => [...document.querySelectorAll('.gauges .gauge')].map(g => g.textContent.replace(/\\s+/g, ' ').trim())")
    check('four gauges: fleet, compliance, month 10%, day 120%', len(gauges) == 4 and '10%' in gauges[2] and 'تحقيق الشهر' in gauges[2] and '120%' in gauges[3] and 'تحقيق اليوم' in gauges[3], str(gauges))
    per = pg.evaluate("() => periodTxt(execRange().from, execRange().to)")
    check('period line under the gauges with the newest report and couriers who worked', per in v and 'آخر تقرير هنقرستيشن' in v and '3 مندوب اشتغلوا' in v, per)
    tile = pg.evaluate("() => [...document.querySelectorAll('#view .kpi')].find(k => k.textContent.includes('الطلبات المنفذة')).textContent")
    check('orders tile: 140 for the month with its period', '140' in tile and per in tile, tile)
    check('counts marked "as of now"', 'حتى الآن ·' in v)
    pg.screenshot(path=os.path.join(OUT, 'home-after.png'))
    # the operations page range no longer moves the home page
    pg.evaluate("() => { UI.dr.ops = hsPresetRange('yday'); HS.key = ''; go('ops'); }"); pg.wait_for_timeout(600)
    pg.evaluate("() => { __OS.calls.length = 0; go('overview'); }"); pg.wait_for_timeout(600)
    g2 = pg.evaluate("() => [...document.querySelectorAll('.gauges .gauge')].map(g => g.textContent.replace(/\\s+/g, ' ').trim())")
    t2 = pg.evaluate("() => [...document.querySelectorAll('#view .kpi')].find(k => k.textContent.includes('الطلبات المنفذة')).textContent")
    check('after choosing "yesterday" on the operations page the home figures and period stay the month', g2 == gauges and per in t2, str(g2))
    # summary report
    h = pg.evaluate("() => summaryHTML()")
    txt = re.sub(r'<[^>]+>', ' ', re.sub(r'<style[\s\S]*?</style>', '', h)); txt = re.sub(r'\s+', ' ', txt)
    check('report header: period and issue time', ('الأداء: ' + per) in txt and 'صدر في' in txt)
    check('report performance block: 140 orders, 10% month, 120% day, 3 couriers', all(x in txt for x in ['140', '10%', '120%', 'المناديب الذين اشتغلوا']))
    check('report "as of now" block', 'الوضع حتى الآن' in txt)
    row = re.search(r'سلفة[^<]*</td>((?:<td>[^<]*</td>){6})', h)
    cells = re.findall(r'<td>([^<]*)</td>', row.group(1)) if row else []
    check('advances: 3 requests, approved amount 1,000 and pending 500; the rejected 2,000 counted but not added', len(cells) == 6 and cells[0] == '3' and '1,000' in cells[4] and '500' in cells[5] and '2,000' not in row.group(1) and '3,500' not in row.group(1), str(cells))
    check('report columns renamed', 'المبلغ المعتمد' in txt and 'المبلغ المعلّق' in txt)
    open(os.path.join(OUT, 'summary-after.html'), 'w').write(h)
    rp = b.new_page(viewport={'width': 900, 'height': 1200}); rp.set_content(h); rp.wait_for_timeout(500); rp.screenshot(path=os.path.join(OUT, 'summary-after.png'), full_page=True); rp.close()
    # English
    pg.evaluate("() => { LANG = 'en'; render(); }"); pg.wait_for_timeout(400)
    v = pg.evaluate("() => document.querySelector('#view').textContent")
    check('English labels', 'Month achievement' in v and 'Day achievement' in v and 'As of now' in v)
    # phone width
    pg.set_viewport_size({'width': 390, 'height': 900}); pg.evaluate("() => { LANG = 'ar'; render(); }"); pg.wait_for_timeout(400)
    ov = pg.evaluate("() => [...document.querySelectorAll('.gauges .gauge')].every(g => { const r = g.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; })")
    check('phone: the four gauges fit the screen width', ov)
    pg.screenshot(path=os.path.join(OUT, 'home-phone.png'))
    check('no page errors', not errs, errs[:3])
    b.close()
srv.shutdown()
print(f'\n{sum(results)}/{len(results)} passed'); sys.exit(0 if all(results) else 1)
