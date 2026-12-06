"""Warning / deduction notices: an Arabic copy and an English copy (local test mode, fake data)."""
import os, sys, threading, http.server, functools
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
PORT = 8131; results = []
def check(n, c, x=''):
    results.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n + (f'  [{x}]' if x and not c else ''))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1300, 'height': 900}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    for h in ['https://fonts.googleapis.com/**', 'https://fonts.gstatic.com/**', 'https://cdn.jsdelivr.net/**', 'https://cdn.sheetjs.com/**']: pg.route(h, lambda r: r.abort())
    pg.goto(f'http://localhost:{PORT}/app/dashbord/'); pg.wait_for_timeout(1200)
    pg.evaluate("""() => { SRV.on = false; const u = DB.users.find(x => x.role === 'ceo' && x.status === 'active'); CUR = u.id;
      if (!DB.employees.find(x => x.id === 'E-901')) DB.employees.push({ id: 'E-901', name: 'مندوب تجريبي', job: 'مندوب', dept: 'operations', annual: 21 });
      document.getElementById('loginRoot').innerHTML = ''; document.body.classList.add('authed'); LANG = 'ar'; render(); }""")
    # new notice from the form: the English reason is asked for and required
    pg.evaluate("() => A_.newReq({ type: 'notice' })"); pg.wait_for_timeout(400)
    check('the notice form has a required "reason in English" field', pg.locator('#f-detailsEn').is_visible() and 'السبب بالإنجليزي' in pg.inner_text('#modalRoot'))
    pg.select_option('#f-subject', 'E-901'); pg.select_option('#f-nkind', 'deduction'); pg.fill('#f-deduct', '100'); pg.fill('#f-details', 'غياب عن الدوام')
    pg.click('#modalRoot button[type="submit"]'); pg.wait_for_timeout(300)
    check('without the English reason the notice is not saved', pg.locator('#modalRoot .modal').count() > 0 and pg.locator('#f-detailsEn.err, #f-detailsEn[aria-invalid]').count() + (1 if 'اكتب السبب بالإنجليزي' in pg.inner_text('#modalRoot') else 0) > 0)
    pg.fill('#f-detailsEn', 'Absence from work'); pg.click('#modalRoot button[type="submit"]'); pg.wait_for_timeout(400)
    r = pg.evaluate("() => DB.requests.filter(x => x.type === 'notice').pop()")
    check('saved with both reasons', r['details'] == 'غياب عن الدوام' and r['detailsEn'] == 'Absence from work', str(r)[:200])
    out = pg.evaluate("""(id) => { const pr = l => { A_.printNotice({ id, l }); const h = LAST_PRINT; document.getElementById('pvov')?.remove(); return h; };
      return { en: pr('en'), ar: pr('ar') }; }""", r['id'])
    en, ar = out['en'], out['ar']
    check('English copy: English reason, no Arabic reason', 'Absence from work' in en and 'غياب عن الدوام' not in en)
    check('English copy: job and issuer in English (Courier, CEO)', '>Courier<' in en and '>CEO<' in en, en[en.find('Issued by'):en.find('Issued by') + 200])
    check('Arabic copy: Arabic reason, job and issuer', 'غياب عن الدوام' in ar and 'Absence from work' not in ar and '>مندوب<' in ar and 'المدير التنفيذي' in ar)
    # an older notice without the English reason: the English print asks for it first
    old = pg.evaluate("""() => { const r = { id: 'REQ-9901', type: 'notice', status: 'approved', date: today(), workflow: [], files: [], from: 'المدير التنفيذي', empId: 'E-901', subjectName: 'مندوب تجريبي', details: 'غياب متكرر', noticeKind: 'warning', deduct: 0 }; DB.requests.push(r); A_.printNotice({ id: r.id, l: 'en' }); return !!document.getElementById('pvov'); }""")
    check('older notice: the English print asks for the English reason first', not old and 'أضف السبب بالإنجليزي' in pg.inner_text('#modalRoot'))
    pg.fill('#modalRoot textarea', 'Repeated absence'); pg.click('#modalRoot button[type="submit"]'); pg.wait_for_timeout(400)
    h = pg.evaluate("() => { const h = LAST_PRINT; document.getElementById('pvov')?.remove(); return h; }")
    check('then prints the English copy with it, and keeps it', 'Repeated absence' in h and 'غياب متكرر' not in h and pg.evaluate("() => DB.requests.find(x => x.id === 'REQ-9901').detailsEn") == 'Repeated absence')
    # the real shape of a deduction notice (REQ-0010): a "warning" with 600 SAR deducted, approved by the CEO then HR
    pg.evaluate("() => A_.addEmp()"); pg.wait_for_timeout(300)
    check('the employee form has an optional "name in English" field', pg.locator('#f-nameEn').count() == 1 and 'الاسم بالإنجليزي' in pg.inner_text('#modalRoot'))
    pg.evaluate("() => closeModal()")
    txt = pg.evaluate(r'''() => {
      const e = DB.employees.find(x => x.id === 'E-901'); e.nameEn = 'Test Courier';
      if (!DB.employees.find(x => x.id === 'E-903')) DB.employees.push({ id: 'E-903', name: 'علي احمد', nameEn: 'Ali Ahmed', job: 'مدير الموارد البشرية', dept: 'hr', annual: 21 });
      const r = { id: 'REQ-9910', type: 'notice', status: 'approved', date: '2026-12-05', files: [], from: 'المدير التنفيذي', empId: 'E-901', subjectName: 'مندوب تجريبي', details: 'خصم تعثر', detailsEn: 'Deduction for default', noticeKind: 'warning', deduct: 600,
        ded: { at: '2026-12-05', by: 'ceo', month: '2026-12', amount: 600, status: 'done' }, workflow: [{ at: '2026-12-04', by: 'ceo', auto: true, role: 'ceo', status: 'done' }, { at: '2026-12-05', by: 'علي احمد', role: 'hrx', status: 'done' }] };
      DB.requests.push(r);
      const txt = l => { const d = document.createElement('div'); d.innerHTML = withLang(l, () => noticeFormHTML(r)).replace(/<style[\s\S]*?<\/style>/g, ''); return d.textContent.replace(/\s+/g, ' '); };
      return { en: txt('en'), ar: txt('ar') }; }''')
    import re
    arab = re.findall(r'[؀-ۿ]+', txt['en'])
    latin = [w for w in re.findall(r'[A-Za-z]{2,}', txt['ar']) if w not in ('oceanrise', 'PL', 'LOGISTICS', 'Logistics', 'REQ')]
    check('English deduction notice has no Arabic left (name, reason, job, issuer, approvers)', not arab, ' '.join(arab))
    check('English copy: title "Deduction notice", Test Courier, Ali Ahmed, 600 SAR', all(x in txt['en'] for x in ['Deduction notice', 'Test Courier', 'Ali Ahmed', '600', 'Deduction for default', 'including a deduction of 600']))
    check('Arabic deduction notice has no English left', not latin, ' '.join(latin))
    check('Arabic copy: إشعار خصم, the Arabic name and reason', all(x in txt['ar'] for x in ['إشعار خصم', 'مندوب تجريبي', 'خصم تعثر', 'علي احمد', 'المدير التنفيذي']))
    check('no page errors', not errs, errs[:3])
    b.close()
srv.shutdown()
print(f'\n{sum(results)}/{len(results)} passed'); sys.exit(0 if all(results) else 1)
