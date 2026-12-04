"""Printed forms follow the language of what is written in them (local test mode, fake data)."""
import os, sys, json, threading, http.server, functools
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
PORT = 8101; results = []
def check(n, c, x=''):
    results.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n + (f'  [{x}]' if x and not c else ''))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    for h in ['https://fonts.googleapis.com/**', 'https://fonts.gstatic.com/**', 'https://cdn.jsdelivr.net/**', 'https://cdn.sheetjs.com/**']: pg.route(h, lambda r: r.abort())
    pg.goto(f'http://localhost:{PORT}/app/dashbord/'); pg.wait_for_timeout(1200)
    r = pg.evaluate("""() => {
      SRV.on = false; const out = {};
      const u = DB.users.find(x => x.role === 'ceo' && x.status === 'active'); CUR = u.id;
      let e = DB.employees.find(x => x.id === 'E-901'); if (!e) { e = { id: 'E-901', name: 'مندوب تجريبي', job: 'مندوب', dept: 'operations', annual: 21 }; DB.employees.push(e); }
      let e2 = DB.employees.find(x => x.id === 'E-902'); if (!e2) { e2 = { id: 'E-902', name: 'John Smith', job: 'Courier', dept: 'operations', annual: 21 }; DB.employees.push(e2); }
      const mk = (o) => { const r = { id: 'REQ-99' + (DB.requests.length + 10), status: 'approved', date: today(), workflow: [], files: [], ...o }; DB.requests.push(r); return r; };
      const arN = mk({ type: 'notice', from: 'المدير التنفيذي', empId: 'E-901', subjectName: 'مندوب تجريبي', details: 'غياب متكرر', noticeKind: 'warning', deduct: 0 });
      const arL = mk({ type: 'leave', from: 'مندوب تجريبي', empId: 'E-901', details: 'إجازة لظرف عائلي', leaveKind: 'annual', days: 2, fromDate: today(), to: today() });
      const enL = mk({ type: 'leave', from: 'John Smith', empId: 'E-902', details: 'Family matter', leaveKind: 'annual', days: 2, fromDate: today(), to: today() });
      const pr = id => { A_.printReq({ id }); const h = LAST_PRINT; document.getElementById('pvov')?.remove(); return h; };
      LANG = 'en'; out.arNotice = pr(arN.id); out.arLeave = pr(arL.id); out.langAfter = LANG;
      LANG = 'ar'; out.enLeave = pr(enL.id); out.langAfter2 = LANG;
      return out; }""")
    a, l, en = r['arNotice'], r['arLeave'], r['enLeave']
    check('dashboard in English, Arabic notice prints fully in Arabic', 'dir="rtl"' in a and 'Request form' not in a and 'REQUEST INFORMATION' not in a.upper() and 'Warning' not in a)
    check('dashboard in English, Arabic leave request prints in Arabic', 'dir="rtl"' in l and 'Request form' not in l and 'نموذج' in l, l[l.find('<h1>'):l.find('<h1>') + 80])
    check('dashboard in Arabic, English request prints in English', 'dir="ltr"' in en and 'Request form' in en)
    check('dashboard language is restored after printing', r['langAfter'] == 'en' and r['langAfter2'] == 'ar')
    check('no page errors', not errs, errs[:3])
    b.close()
srv.shutdown()
print(f'\n{sum(results)}/{len(results)} passed'); sys.exit(0 if all(results) else 1)
