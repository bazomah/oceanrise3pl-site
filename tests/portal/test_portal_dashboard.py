"""Request portal (v41) in the dashboard, in local mode (no server): services grouped by department and shown by role,
one form per service, the route of each type, the CEO step above an approver's limit, and old requests left as they were."""
import os, threading, http.server, functools, json
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
HERE = os.path.dirname(os.path.abspath(__file__))
PORT = 8141; results = []
def check(n, c, x=''):
    results.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n + (f'  [{x}]' if x and not c else ''))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
SEED = """() => { SRV.on = false;
  const U = (id, role, empId) => DB.users.push({ id, name: id, role, status: 'active', empId: empId || '' });
  U('U-EMP', 'employee', 'E-010'); U('U-HR', 'hr_manager', 'E-011'); U('U-OPS', 'ops_manager', 'E-012'); U('U-FLM', 'fleet_manager', 'E-013'); U('U-FLS', 'fleet_supervisor', 'E-014'); U('U-FIN', 'finance_manager', 'E-015');
  DB.employees = [{ id: 'E-010', name: 'سالم', dept: 'operations', annual: 21 }, { id: 'E-011', name: 'سارة', dept: 'hr', annual: 21 }, { id: 'E-012', name: 'خالد', dept: 'operations', annual: 21 },
    { id: 'E-013', name: 'فهد', dept: 'fleet', annual: 21 }, { id: 'E-014', name: 'ماجد', dept: 'fleet', annual: 21 }, { id: 'E-015', name: 'ريم', dept: 'admin', annual: 21 }];
  DB.vehicles = [{ id: 'V-001', type: 'هايلكس', plate: 'أ ب ج 123', status: 'ready', drivers: [], log: [] }];
  /* an old request, saved with the old route, still waiting */
  DB.requests = [{ id: 'REQ-0001', type: 'advance', from: 'سالم', empId: 'E-010', details: 'سلفة قديمة', amount: 800, date: '2026-12-01', status: 'pending', createdBy: 'U-EMP',
    workflow: [{ role: 'ceo', status: 'current' }, { role: 'fim', status: 'pending' }] }];
  DB.seq.req = 1;
  document.getElementById('loginRoot').innerHTML = ''; document.body.classList.add('authed'); LANG = 'ar'; }"""
AS = "u => { CUR = u; closeModal(); go('portal'); }"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome'); pg = b.new_page(viewport={'width': 1300, 'height': 950}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    for h in ['https://fonts.googleapis.com/**', 'https://fonts.gstatic.com/**', 'https://cdn.jsdelivr.net/**', 'https://*.supabase.co/**']: pg.route(h, lambda r: r.abort())
    pg.goto(f'http://localhost:{PORT}/app/dashbord/'); pg.wait_for_timeout(1000)
    pg.evaluate(SEED)
    def as_(u): pg.evaluate(AS, u); pg.wait_for_timeout(350)
    def view(): return pg.inner_text('#view')
    def modal(): return pg.inner_text('#modalRoot') if pg.locator('#modalRoot .modal').count() else ''
    def toast(): return pg.evaluate("() => [...document.querySelectorAll('#toasts .toast')].map(t => t.innerText).join(' | ')")
    def last(): return pg.evaluate("() => DB.requests[DB.requests.length - 1]")
    def route(r): return ' > '.join(f"{w['role']}:{w['status']}" for w in r['workflow'])
    def setdate(sel, v): pg.evaluate("([s, v]) => { const e = document.querySelector(s); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }", [sel, v])

    # ---------- an employee: only the employee services
    as_('U-EMP'); v = view()
    check('employee: "خدمات الموظفين" shown', 'خدمات الموظفين' in v and 'طلب إجازة' in v and 'طلب سلفة' in v and 'طلب عام' in v)
    check('employee: no HR, penalties, operations, fleet or finance groups', not any(x in v for x in ['تجديد الإقامة', 'العقوبات والإنذارات', 'طلب مصروف تشغيلي', 'قطعة غيار', 'بانتظار الصرف']), v[:400])
    pg.screenshot(path=os.path.join(HERE, 'portal-employee.png'), full_page=True)
    pg.click('[data-act=newReq][data-type=leave]'); pg.wait_for_timeout(300); m = modal()
    kinds = pg.eval_on_selector_all('#f-kind option', 'e => e.map(x => x.value)')
    check('leave form: no "request type" list', pg.locator('#f-type').count() == 0)
    check('leave form: leave types only (12 kinds of the labour law)', len(kinds) == 12 and set(['annual', 'marriage', 'hajj', 'maternity', 'unpaid']) <= set(kinds) and not any(k in kinds for k in ['advance', 'custody', 'iqama_renew']), str(kinds))
    check('leave form: no amount, item or vehicle field', pg.locator('#f-amount, #f-item, #f-veh').count() == 0)
    check('leave form: shows its route (operations manager → HR)', 'مدير العمليات' in m and 'مدير الموارد البشرية' in m, m[:300])
    pg.select_option('#f-kind', 'marriage'); setdate('#f-from', '2027-01-10'); setdate('#f-to', '2027-01-15')
    pg.click('#modalRoot [type=submit]'); pg.wait_for_timeout(300)
    check('marriage leave of 6 days refused (law: 5)', 'حدها 5 أيام' in toast() and len(pg.evaluate("() => DB.requests")) == 1, toast())
    setdate('#f-to', '2027-01-14'); pg.click('#modalRoot [type=submit]'); pg.wait_for_timeout(400)
    r = last()
    check('marriage leave of 5 days saved, route operations manager → HR', r['type'] == 'leave' and r['leaveKind'] == 'marriage' and r['days'] == 5 and route(r) == 'opm:current > hrm:pending', json.dumps(r, ensure_ascii=False)[:300])
    pg.click('[data-act=newReq][data-type=advance]'); pg.wait_for_timeout(300)
    check('advance form: amount only, no leave fields', pg.locator('#f-amount').count() == 1 and pg.locator('#f-kind, #f-from, #f-to').count() == 0)
    pg.fill('#f-amount', '999'); pg.fill('#f-details', 'نص السلفة'); pg.evaluate("() => closeModal()")
    pg.click('[data-act=newReq][data-type=leave]'); pg.wait_for_timeout(300)
    check('switching service starts a clean form (nothing carried over)', pg.input_value('#f-details') == '' and pg.locator('#f-amount').count() == 0)
    pg.evaluate("() => closeModal()")
    pg.evaluate("() => A_.newReq({ type: 'doc_renew', doc: 'iqama' })"); pg.wait_for_timeout(300)
    check('employee cannot open an HR service', pg.locator('#modalRoot .modal').count() == 0 and 'لا يسمح' in toast())
    pg.click('[data-act=newReq][data-type=general]'); pg.wait_for_timeout(300)
    check('general request: subject and details only', pg.locator('#f-subj').count() == 1 and pg.locator('#f-amount, #f-kind').count() == 0)
    pg.evaluate("() => closeModal()")

    # ---------- HR
    as_('U-HR'); v = view()
    check('HR: HR group with a renewal per document', all(x in v for x in ['الموارد البشرية', 'تجديد الإقامة', 'تجديد رخصة العمل (أجير)', 'تجديد استمارة مركبة', 'تجديد تأمين مركبة', 'تمديد رصيد الإجازة']), v[:500])
    check('HR: penalties group; no operations or fleet services', 'العقوبات والإنذارات' in v and 'طلب مصروف تشغيلي' not in v and 'طلب شراء قطعة غيار' not in v)
    pg.screenshot(path=os.path.join(HERE, 'portal-hr.png'), full_page=True)
    pg.click('[data-act=newReq][data-type=doc_renew][data-doc=iqama]'); pg.wait_for_timeout(300)
    check('iqama renewal: employee field, no vehicle field', pg.locator('#f-emp').count() == 1 and pg.locator('#f-veh').count() == 0)
    pg.select_option('#f-emp', 'E-010'); pg.click('#modalRoot [type=submit]'); pg.wait_for_timeout(400)
    r = last(); check('iqama renewal without cost: HR (passed) → CEO', r['type'] == 'doc_renew' and r['doc'] == 'iqama' and route(r) == 'hrm:done > ceo:current', route(r))
    pg.click('[data-act=newReq][data-type=doc_renew][data-doc=istimara]'); pg.wait_for_timeout(300)
    check('registration renewal: vehicle field, no employee field', pg.locator('#f-veh').count() == 1 and pg.locator('#f-emp').count() == 0)
    pg.select_option('#f-veh', 'V-001'); pg.fill('#f-amount', '250'); pg.click('#modalRoot [type=submit]'); pg.wait_for_timeout(400)
    r = last(); check('registration renewal with cost: HR (passed) → finance', route(r) == 'hrm:done > fim:current' and r['amount'] == 250, route(r))

    # ---------- operations manager: expense, hiring, a deduction
    as_('U-OPS'); v = view()
    check('operations: its group (expense, hiring, operational request)', all(x in v for x in ['العمليات', 'طلب مصروف تشغيلي', 'طلب توظيف مندوب', 'طلب تشغيلي أو إداري']), v[:500])
    check('operations: no HR document services', 'تجديد الإقامة' not in v)
    pg.click('[data-act=newReq][data-type=expense]'); pg.wait_for_timeout(300)
    ids = pg.eval_on_selector_all('#modalRoot .in', 'e => e.map(x => x.id)')
    check('expense form: type, amount, beneficiary, reason, invoices', all(x in ids for x in ['f-category', 'f-amount', 'f-dept', 'f-details']) and pg.locator('#modalRoot input[type=file]').count() >= 1, str(ids))
    check('expense form: says who approves (finance, CEO above its limit)', 'المالية' in modal() and 'التنفيذي' in modal())
    pg.fill('#f-amount', '30000'); pg.fill('#f-details', 'إيجار سكن المناديب'); pg.click('#modalRoot [type=submit]'); pg.wait_for_timeout(400)
    exp = last(); check('expense reaches finance after operations', exp['type'] == 'expense' and route(exp) == 'fim:current', route(exp))
    pg.click('[data-act=newReq][data-type=hire_courier]'); pg.wait_for_timeout(300); pg.fill('#f-details', '3 مناديب'); pg.click('#modalRoot [type=submit]'); pg.wait_for_timeout(400)
    r = last(); check('hiring goes to HR, then the CEO', r['type'] == 'hire_courier' and route(r) == 'hr:current > ceo:pending', route(r))
    pg.click('[data-act=newReq][data-type=notice][data-nkind=deduction]'); pg.wait_for_timeout(300)
    check('deduction form: amount, reason, English reason, evidence', pg.locator('#f-deduct').count() == 1 and pg.locator('#f-detailsEn').count() == 1 and 'الأدلة' in modal())
    pg.select_option('#f-subject', 'E-010'); pg.fill('#f-deduct', '200'); pg.fill('#f-details', 'تأخير متكرر'); pg.fill('#f-detailsEn', 'Repeated lateness'); pg.click('#modalRoot [type=submit]'); pg.wait_for_timeout(400)
    nt = last(); check('deduction: HR → CEO, nothing deducted yet, issuer recorded', route(nt) == 'hrx:current > ceo:pending' and not nt.get('ded') and nt.get('issuedBy') == 'U-OPS', json.dumps(nt, ensure_ascii=False)[:300])

    # ---------- fleet: parts by the supervisor reach the fleet manager, who sets the cost
    as_('U-FLS'); v = view()
    check('fleet supervisor: fleet group (parts, supplies, equipment, technician needs)', all(x in v for x in ['الأسطول والصيانة', 'طلب شراء قطعة غيار', 'طلب مستلزمات صيانة', 'طلب قطع ومعدات للمركبات', 'احتياجات الفنيين']), v[:500])
    pg.click('[data-act=newReq][data-type=parts]'); pg.wait_for_timeout(300)
    ids = pg.eval_on_selector_all('#modalRoot .in', 'e => e.map(x => x.id)')
    check('parts form: vehicle, part, description, quantity, reason, priority, photos', all(x in ids for x in ['f-veh', 'f-partName', 'f-details', 'f-qty', 'f-reason', 'f-priority']), str(ids))
    pg.select_option('#f-veh', 'V-001'); pg.fill('#f-partName', 'فحمات فرامل'); pg.fill('#f-qty', '2'); pg.fill('#f-details', 'أمامية'); pg.fill('#f-reason', 'تآكل'); pg.select_option('#f-priority', 'high')
    pg.click('#modalRoot [type=submit]'); pg.wait_for_timeout(400)
    pt = last(); check('parts request reaches the fleet manager, then finance', pt['type'] == 'parts' and route(pt) == 'flm:current > fim:pending' and pt['qty'] == 2, route(pt))
    as_('U-FLM'); pg.evaluate("id => A_.reqDetail({ id })", pt['id']); pg.wait_for_timeout(300)
    check('fleet manager can set the cost on his step', pg.locator('#f-cost').count() == 1)
    pg.fill('#f-cost', '450'); pg.click('#modalRoot [type=submit]'); pg.wait_for_timeout(400)
    pt = pg.evaluate("id => DB.requests.find(r => r.id === id)", pt['id'])
    check('cost set, now with finance', pt['amount'] == 450 and route(pt) == 'flm:done > fim:current', route(pt))

    # ---------- finance: shortcuts and its limit; above it the CEO decides
    as_('U-FIN'); v = view()
    check('finance: shortcuts (my review, payment, settlements) and its limit', all(x in v for x in ['بانتظار مراجعتي', 'بانتظار الصرف', 'التسويات', '20,000']), v[:600])
    pg.evaluate("id => A_.quickApprove({ id })", exp['id']); pg.wait_for_timeout(300)
    exp2 = pg.evaluate("id => DB.requests.find(r => r.id === id)", exp['id'])
    check('expense above finance limit: sent to the CEO, not closed', route(exp2) == 'fim:done > ceo:current' and exp2['status'] == 'pending' and 'أُحيل للمدير التنفيذي' in toast(), route(exp2))
    pg.evaluate("id => A_.quickApprove({ id })", pt['id']); pg.wait_for_timeout(300)
    pt = pg.evaluate("id => DB.requests.find(r => r.id === id)", pt['id'])
    check('parts within finance limit: approved, to be paid', pt['status'] == 'approved' and route(pt) == 'flm:done > fim:done')

    # ---------- penalties: applied only after the CEO
    as_('U-HR'); pg.evaluate("id => A_.quickApprove({ id })", nt['id']); pg.wait_for_timeout(300)
    nt2 = pg.evaluate("id => DB.requests.find(r => r.id === id)", nt['id'])
    check('after HR: still waiting, nothing deducted', nt2['status'] == 'pending' and not nt2.get('ded'))
    pg.evaluate("() => { CUR = DB.users.find(u => u.role === 'ceo').id; }")
    pg.evaluate("id => A_.quickApprove({ id })", nt['id']); pg.wait_for_timeout(300)
    nt2 = pg.evaluate("id => DB.requests.find(r => r.id === id)", nt['id'])
    check('after the CEO: approved and the deduction is due', nt2['status'] == 'approved' and (nt2.get('ded') or {}).get('status') == 'due', json.dumps(nt2.get('ded')))

    # ---------- old requests and the approvals page
    old = pg.evaluate("() => DB.requests.find(r => r.id === 'REQ-0001')")
    check('old request keeps its old route', route(old) == 'ceo:current > fim:pending', route(old))
    pg.evaluate("() => go('approvals')"); pg.wait_for_timeout(400); v = view()
    check('approvals page lists old and new requests with readable titles', all(x in v for x in ['سلفة قديمة', 'فحمات فرامل × 2', 'تجديد الإقامة — سالم', 'إيجار سكن المناديب']), v[:800])
    pg.evaluate("() => A_.newReq()"); pg.wait_for_timeout(300)
    check('"new request" without a service: a list of services by group (CEO sees all groups)', all(x in modal() for x in ['خدمات الموظفين', 'الموارد البشرية', 'العمليات', 'الأسطول والصيانة']))
    pg.evaluate("() => closeModal()")
    pg.set_viewport_size({'width': 390, 'height': 844}); pg.evaluate("() => go('portal')"); pg.wait_for_timeout(400)
    pg.screenshot(path=os.path.join(HERE, 'portal-phone.png'), full_page=True)
    over = pg.evaluate("() => document.documentElement.scrollWidth > window.innerWidth + 2")
    check('phone: no sideways scrolling', not over)
    check('no page errors', not errs, str(errs)[:300])
    b.close()
srv.shutdown()
print(f'\n{sum(results)}/{len(results)} passed'); raise SystemExit(0 if all(results) else 1)
