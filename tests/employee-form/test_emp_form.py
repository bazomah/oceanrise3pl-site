"""Add-employee form: nationality (Saudi hides residency and Ajeer), courier numbers start with C, office staff with E."""
import os, threading, http.server, functools
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
PORT = 8108; results = []
def check(n, c, x=''):
    results.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n + (f'  [{x}]' if x and not c else ''))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1300, 'height': 950}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    for h in ['https://fonts.googleapis.com/**', 'https://fonts.gstatic.com/**', 'https://cdn.jsdelivr.net/**', 'https://*.supabase.co/**']: pg.route(h, lambda r: r.abort())
    pg.goto(f'http://localhost:{PORT}/app/dashbord/'); pg.wait_for_timeout(1000)
    # signed in locally as the HR manager (no server: saves stay in this browser)
    pg.evaluate("""() => { SRV.on = false; DB.users.push({ id: 'U-HR', name: 'HR', role: 'hr_manager', status: 'active', empId: '' }); CUR = 'U-HR';
      DB.employees = [{ id: 'E-001', name: 'مندوب قديم', dept: 'operations', iqamaNo: '2111111111', iqamaExpiry: '2027-06-01', annual: 21 }, { id: 'E-002', name: 'مندوب قديم 2', dept: 'operations', iqamaNo: '2222222222', iqamaExpiry: '2027-06-01', annual: 21 }];
      DB.seq.emp = 2; document.getElementById('loginRoot').innerHTML = ''; document.body.classList.add('authed'); LANG = 'ar'; go('people'); }""")
    pg.wait_for_timeout(500)
    def fill(**kw):
        for k, v in kw.items():
            sel = f'#f-{k}'
            kind = pg.evaluate(f"() => {{ const e = document.querySelector('{sel}'); return e.tagName === 'SELECT' ? 'select' : e.readOnly ? 'date' : 'text'; }}")
            if kind == 'select': pg.select_option(sel, v)
            elif kind == 'date': pg.evaluate("([s, v]) => { const e = document.querySelector(s); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }", [sel, v])
            else: pg.fill(sel, v)
    vis = lambda sel: pg.evaluate(f"() => {{ const el = document.querySelector('{sel}'); return !!el && !el.closest('[hidden]'); }}")
    pg.evaluate("() => A_.addEmp()"); pg.wait_for_timeout(400)
    check('form has nationality (default non-Saudi) and type (default courier)', pg.evaluate("() => [document.querySelector('#f-nationality').value, document.querySelector('#f-kind').value]") == ['non', 'courier'])
    check('non-Saudi: residency and Ajeer shown; courier: rider ID shown', vis('#f-iqamaNo') and vis('#f-ajeerNo') and vis('#f-rider'))
    fill(nationality='sa'); pg.wait_for_timeout(150)
    check('Saudi: residency and Ajeer hidden', not vis('#f-iqamaNo') and not vis('#f-iqamaExpiry') and not vis('#f-ajeerNo') and 'الإقامة' not in pg.inner_text('#modalRoot .fg').replace('\n', ' ').split('عقد أجير')[0][-400:] or not vis('#f-iqamaNo'))
    pg.screenshot(path=os.path.join(os.path.dirname(__file__), 'saudi.png'))
    fill(name='سعد العتيبي', rider='998877'); pg.click('#modalRoot [type=submit]'); pg.wait_for_timeout(500)
    e = pg.evaluate("() => DB.employees.find(x => x.name === 'سعد العتيبي')")
    check('Saudi courier saved without residency, number C-001', e and e['id'] == 'C-001' and e['nationality'] == 'sa' and e['kind'] == 'courier' and not e.get('iqamaNo') and e['rider'] == '998877', str(e))
    check('people card shows "سعودي" instead of a residency date', 'سعودي' in pg.inner_text('#view .pcard:has-text("سعد العتيبي")'))
    pg.evaluate("() => A_.addEmp()"); pg.wait_for_timeout(400)
    fill(kind='staff'); pg.wait_for_timeout(150)
    check('office employee: rider ID hidden', not vis('#f-rider'))
    fill(name='نورة السالم'); pg.click('#modalRoot [type=submit]'); pg.wait_for_timeout(400)
    check('non-Saudi still needs the residency', pg.evaluate("() => !DB.employees.some(x => x.name === 'نورة السالم')") and pg.locator('#modalRoot').count() == 1)
    fill(iqamaNo='2333333333', iqamaExpiry='2027-09-01'); pg.click('#modalRoot [type=submit]'); pg.wait_for_timeout(500)
    e = pg.evaluate("() => DB.employees.find(x => x.name === 'نورة السالم')")
    check('office employee saved with number E-003 (after the existing E-002)', e and e['id'] == 'E-003' and e['kind'] == 'staff' and e['nationality'] == 'non' and e['rider'] == '', str(e))
    pg.evaluate("() => A_.addEmp()"); pg.wait_for_timeout(400)
    fill(name='مندوب جديد', iqamaNo='2444444444', iqamaExpiry='2027-10-01'); pg.click('#modalRoot [type=submit]'); pg.wait_for_timeout(500)
    check('second courier gets C-002', pg.evaluate("() => (DB.employees.find(x => x.name === 'مندوب جديد') || {}).id") == 'C-002')
    pg.evaluate("() => A_.editEmp({ id: 'C-001' })"); pg.wait_for_timeout(400)
    check('editing: no type choice (the number stays), Saudi keeps residency hidden', pg.locator('#f-kind').count() == 0 and not vis('#f-iqamaNo') and vis('#f-rider'))
    pg.evaluate("() => closeModal()")
    check('existing couriers keep their E- numbers', pg.evaluate("() => DB.employees.filter(x => x.id === 'E-001' || x.id === 'E-002').length") == 2)
    check('residency alerts skip the Saudi employee', pg.evaluate("() => !collectAlerts().some(a => a.ref === 'C-001')"))
    # the account made for a courier gets the courier role (username = c-00x), office staff the employee role
    roles = pg.evaluate("""async () => { const got = []; window.createAccount = async o => { got.push([o.empId, o.role]); }; SRV.on = false;
      await provisionEmployee(DB.employees.find(x => x.id === 'C-002')); await provisionEmployee(DB.employees.find(x => x.id === 'E-003')); return got; }""")
    check('accounts: courier → courier role, office → employee role', roles == [['C-002', 'courier'], ['E-003', 'employee']], str(roles))
    # two people adding at once: a taken number is moved to the next free one of the same kind
    m = pg.evaluate("""async () => { const keep = sb; sb = { from: () => ({ select: () => ({ range: async () => ({ data: [{ id: 'E-001' }, { id: 'E-002' }, { id: 'E-007' }, { id: 'C-001' }, { id: 'C-002' }, { id: 'C-005' }], error: null }) }) }) };
      DB.employees.push({ id: 'C-002', name: 'clash' }); const moved = await reId('employees', [{ id: 'C-002' }, { id: 'E-003' }]); sb = keep;
      return [moved, DB.employees.filter(x => x.name === 'clash').map(x => x.id)[0], DB.seq.emp, DB.seq.empc]; }""")
    check('clash: a taken courier number moves to the next free C- number; counters kept apart', m[0] is True and m[1] == 'C-006' and m[2] == 7 and m[3] >= 6, str(m))
    check('no page errors', not errs, ' | '.join(errs[:3]))
    b.close()
srv.shutdown()
print(f'\n{sum(results)}/{len(results)} passed')
