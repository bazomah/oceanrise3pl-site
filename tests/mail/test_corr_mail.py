"""Outgoing letters by email (v30): department mailboxes in Correspondence > Settings, "Send by email" in the letter,
the letter turned into a PDF in the browser. Uses the correspondence mock (tests/correspondence/mock-corr.js)."""
import os, json, base64, threading, http.server, functools, subprocess
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'shots'); os.makedirs(OUT, exist_ok=True)
PORT = 8131; results = []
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
SEED = """() => { const S = __CS;
  S.boxes = [{ dept: 'general', email: 'info@oceanrise3pl.com', connected: true, connected_at: '2026-12-10T19:50:00Z', connected_name: 'المدير التنفيذي' },
             { dept: 'exec', email: 'chairman@oceanrise3pl.com', connected: false }, { dept: 'hr', email: 'hr@oceanrise3pl.com', connected: false },
             { dept: 'ops', email: 'operation@oceanrise3pl.com', connected: false }, { dept: 'fin', email: 'accounts@oceanrise3pl.com', connected: false }];
  const base = { kind: 'out', priority: 'normal', lang: 'ar', to_depts: [], circular: false, letter_date: '2026-12-11', due_date: null, replied_at: null, reply_to: null, version: 1, root_id: null, prev_id: null, superseded_by: null,
    writer: 'u-hr', writer_name: 'سارة الأحمد', writer_role: 'hr_manager', approved_name: 'سارة الأحمد', approved_role: 'hr_manager', approved_by: 'u-hr', approved_at: '2026-12-11T08:00:00Z', sent_at: null, created_at: '2026-12-11T07:00:00Z', updated_at: '2026-12-11T08:00:00Z' };
  S.rows.push({ ...base, id: 'm001-0000-4000-8000-000000000000', dept: 'hr', status: 'approved', number: 'م/1448/0007', subject: 'تعريف بالراتب للموظف سالم',
    body: '<p>السادة / بنك الرياض المحترمين</p><p>نفيدكم بأن الموظف سالم العتيبي يعمل لدينا بوظيفة مندوب توصيل منذ تاريخ 2025-03-01، ويتقاضى راتباً شهرياً قدره 4,000 ريال.</p><p>وقد أعطي له هذا التعريف بناءً على طلبه دون أدنى مسؤولية على الشركة.</p>', to_external: 'بنك الرياض\\nفرع جدة' });
  S.rows.push({ ...base, id: 'm002-0000-4000-8000-000000000000', dept: 'ops', status: 'approved', number: 'ع/1448/0003', subject: 'خطاب للعمليات', body: '<p>نص</p>', to_external: 'جهة' });
  S.rows.push({ ...base, id: 'm003-0000-4000-8000-000000000000', dept: 'hr', status: 'pending', number: null, subject: 'مسودة', body: '<p>نص</p>', to_external: 'جهة', approved_name: null, approved_at: null });
  S.atts.push({ id: 1, corr_id: 'm001-0000-4000-8000-000000000000', path: 'x/raw.pdf', name: 'كشف الراتب.pdf', size: 1000, mime: 'application/pdf' });
}"""

with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 1440, 'height': 950}); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    if os.environ.get('DBG'): pg.on('console', lambda m: print('CONSOLE', m.type, m.text[:300]))
    for h in ['https://cdn.jsdelivr.net/**', 'https://cdn.sheetjs.com/**', 'https://*.supabase.co/**']: pg.route(h, lambda r: r.abort())
    # the font files are served from the test, so the embedded-font path runs (the real ones come from Google Fonts)
    pg.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(status=200, content_type='text/css', body="/* arabic */\n@font-face{font-family:'Readex Pro';src:url(https://fonts.gstatic.com/x/arabic.woff2) format('woff2');}\n/* latin */\n@font-face{font-family:'Readex Pro';src:url(https://fonts.gstatic.com/x/latin.woff2) format('woff2');}\n/* vietnamese */\n@font-face{font-family:'Readex Pro';src:url(https://fonts.gstatic.com/x/vi.woff2) format('woff2');}\n"))
    pg.route('https://fonts.gstatic.com/**', lambda r: r.fulfill(status=200, content_type='font/woff2', body=b'wOF2-test'))
    pg.add_init_script(MOCK)
    pg.goto(f'http://localhost:{PORT}/app/dashbord/'); pg.wait_for_timeout(1200)
    pg.evaluate(SEED)
    def as_(u):
        pg.evaluate(AS, u); pg.wait_for_timeout(400); pg.evaluate("() => applyShell()"); pg.wait_for_timeout(150)
    def toasts(): return pg.evaluate("() => [...document.querySelectorAll('#toasts .toast')].map(t => t.innerText).join(' | ')")
    def open_letter(i):
        pg.evaluate(f"() => coView('{i}')"); pg.wait_for_timeout(700)

    # ---------- settings: mailboxes
    as_('u-hr'); pg.evaluate("() => { go('corr'); UI.tab.corr = 'settings'; render(); }"); pg.wait_for_timeout(900)
    v = pg.inner_text('#view')
    check('settings: "إيميلات الإدارات" lists the five mailboxes with status', 'إيميلات الإدارات' in v and all(e in v for e in ['info@', 'chairman@', 'hr@', 'operation@', 'accounts@']) and 'مربوط' in v and 'غير مربوط' in v, v[:400])
    check('settings: unlinked department mailboxes say info@ sends for them for now', 'يُرسل من info@oceanrise3pl.com' in v, v[:600])
    btns = pg.evaluate("() => [...document.querySelectorAll('[data-act=coMailLink]')].map(b => b.dataset.dept)")
    check('HR manager can link only the HR mailbox', btns == ['hr'], str(btns))
    pg.click('[data-act=coMailLink][data-dept=hr]'); pg.wait_for_timeout(300)
    mt = pg.inner_text('#modalRoot')
    check('before Zoho: which email to sign in with, and to sign out of another Zoho email first', 'ربط الموارد البشرية' in mt and 'hr@oceanrise3pl.com' in mt and 'اطلع منه أولاً' in mt and 'نافذة خاصة' in mt, mt[:300])
    pg.screenshot(path=os.path.join(OUT, 'link-before.png'))
    with ctx.expect_page() as newp:
        pg.click('#modalRoot [data-act=coMailGo][data-dept=hr]')
    np = newp.value; np.wait_for_timeout(400)
    check('"ربط" opens the Zoho approval page in a new tab', np.url.endswith('#zoho-consent-hr') and 'hr@oceanrise3pl.com' in toasts(), np.url)
    np.close()
    pg.screenshot(path=os.path.join(OUT, '1-settings-mailboxes.png'))
    as_('u-ceo'); pg.evaluate("() => { go('corr'); UI.tab.corr = 'settings'; render(); }"); pg.wait_for_timeout(900)
    btns = pg.evaluate("() => [...document.querySelectorAll('[data-act=coMailLink]')].map(b => b.dataset.dept)")
    check('CEO can link every mailbox, the general one included', btns == ['general', 'exec', 'hr', 'ops', 'fin'], str(btns))

    # ---------- send: mailbox not linked yet
    as_('u-hr'); open_letter('m001-0000-4000-8000-000000000000')
    check('approved outgoing letter of my department: "إرسال بالإيميل" button', pg.locator('#ltrov [data-lt="mail"]').count() == 1)
    pg.click('#ltrov [data-lt="mail"]'); pg.wait_for_timeout(500)
    m0 = pg.inner_text('#mform') if pg.is_visible('#mform') else ''
    check('department mailbox not linked: info@ (general) sends for it, and the form says so', 'info@oceanrise3pl.com' in m0 and 'البريد العام' in m0, m0[:300])
    pg.evaluate("() => closeModal()"); pg.wait_for_timeout(200)
    pg.evaluate("() => { __CS.boxes.find(b => b.dept === 'general').connected = false; }")
    pg.click('#ltrov [data-lt="mail"]'); pg.wait_for_timeout(500)
    check('neither linked: says so and where to link it', 'إيميل الإدارة hr@oceanrise3pl.com غير مربوط' in toasts() and not pg.is_visible('#mform'), toasts())
    pg.evaluate("() => { __CS.boxes.find(b => b.dept === 'general').connected = true; }")

    # ---------- send: linked
    pg.evaluate("() => { __CS.boxes.find(b => b.dept === 'hr').connected = true; }")
    pg.click('#ltrov [data-lt="mail"]'); pg.wait_for_timeout(500)
    m = pg.inner_text('#mform')
    check('send form: from hr@, subject with number, message with the number, attachments note', 'من hr@oceanrise3pl.com' in m and 'م/1448/0007' in pg.input_value('#f-subject') and 'م/1448/0007' in pg.input_value('#f-message') and 'مرفقاته (1)' in m, m[:300])
    pg.fill('#f-to', 'not-an-email'); pg.click('#mform [type=submit]'); pg.wait_for_timeout(300)
    check('a wrong email is refused before sending', 'أحد الإيميلات غير صحيح' in toasts() and pg.is_visible('#mform'))
    pg.fill('#f-to', 'hr@riyadbank.com, branch@riyadbank.com'); pg.fill('#f-cc', 'ceo@oceanrise3pl.com')
    pg.screenshot(path=os.path.join(OUT, '2-send-form.png'))
    pg.click('#mform [type=submit]')
    pg.wait_for_function("() => (__CS.invokes || []).some(x => x.body.action === 'send_letter')", timeout=20000); pg.wait_for_timeout(900)
    inv = pg.evaluate("() => __CS.invokes.find(x => x.body.action === 'send_letter').body")
    check('the server is asked to send: letter id, to, cc, subject', inv['id'] == 'm001-0000-4000-8000-000000000000' and inv['to'] == 'hr@riyadbank.com,branch@riyadbank.com' and inv['cc'] == 'ceo@oceanrise3pl.com' and inv['subject'].startswith('م/1448/0007'), json.dumps({k: (v if k != 'pdf' else len(v)) for k, v in inv.items()}, ensure_ascii=False)[:300])
    pdf = base64.b64decode(inv.get('pdf') or '')
    check('a PDF of the letter goes with it (named by the letter number)', pdf.startswith(b'%PDF-1.4') and pdf.rstrip().endswith(b'%%EOF') and inv.get('pdfName') == 'م-1448-0007.pdf', str(len(pdf)))
    open(os.path.join(OUT, 'letter.pdf'), 'wb').write(pdf)
    info = subprocess.run(['pdfinfo', os.path.join(OUT, 'letter.pdf')], capture_output=True, text=True).stdout
    check('the PDF opens: 1 A4 page', 'Pages:           1' in info and '595.28 x 841.89' in info, info)
    subprocess.run(['pdftoppm', '-r', '60', '-png', '-singlefile', os.path.join(OUT, 'letter.pdf'), os.path.join(OUT, '3-letter-pdf')])
    check('sent toast, letter now "sent", email kept in the letter', 'تم الإرسال إلى hr@riyadbank.com' in toasts() and pg.evaluate("() => __CS.rows[0].status") == 'sent' and 'أُرسل بالإيميل' in pg.inner_text('#ltrov') and 'hr@riyadbank.com, branch@riyadbank.com' in pg.inner_text('#ltrov'), toasts())
    pg.screenshot(path=os.path.join(OUT, '4-after-send.png'))
    pg.click('#ltrov [data-lt="mail"]'); pg.wait_for_timeout(500)
    check('sending again: last recipients filled in', pg.input_value('#f-to') == 'hr@riyadbank.com, branch@riyadbank.com')
    pg.evaluate("() => closeModal()")

    # ---------- the browser cannot draw the letter: asks, then sends it in the email body
    pg.evaluate("() => { HTMLCanvasElement.prototype.toDataURL = () => { throw new DOMException('tainted', 'SecurityError'); }; }")
    pg.click('#ltrov [data-lt="mail"]'); pg.wait_for_timeout(500); pg.click('#mform [type=submit]'); pg.wait_for_timeout(2500)
    check('no PDF on this device: asks before sending in the body', 'تعذّر تجهيز PDF على هذا الجهاز' in pg.inner_text('#modalRoot'))
    pg.click('#modalRoot [type=submit]'); pg.wait_for_timeout(900)
    inv2 = pg.evaluate("() => __CS.invokes.filter(x => x.body.action === 'send_letter').pop().body")
    check('…then the letter goes inside the email (no PDF)', not inv2.get('pdf') and 'تعريف بالراتب' in (inv2.get('html') or '') or 'سالم العتيبي' in (inv2.get('html') or ''), str(inv2.keys()))

    # ---------- who sees the button
    as_('u-ops'); open_letter('m001-0000-4000-8000-000000000000') if False else None
    as_('u-hr'); open_letter('m003-0000-4000-8000-000000000000')
    check('pending (not approved) letter: no email button', pg.locator('#ltrov [data-lt="mail"]').count() == 0)
    as_('u-ops'); open_letter('m002-0000-4000-8000-000000000000')
    pg.evaluate("() => { __CS.boxes.find(b => b.dept === 'ops').connected = true; }")
    check('Operations manager: button on his department letter', pg.locator('#ltrov [data-lt="mail"]').count() == 1)
    check('no script errors', not errs, ' | '.join(errs[:3]))
    # ---------- back from Zoho: the result is shown in the dashboard (no raw page)
    def back(q):
        pg.evaluate("q => { closeModal(); history.replaceState(null, '', location.pathname + '?' + q); zohoResult(); }", q); pg.wait_for_timeout(500)
        return pg.inner_text('#modalRoot'), pg.evaluate("() => location.search")
    as_('u-hr')
    t1, q1 = back('zm=mismatch&zd=hr&zg=info%40oceanrise3pl.com')
    check('back from Zoho, wrong email: clear message with both emails, address cleaned', 'الإيميل غير مطابق' in t1 and 'info@oceanrise3pl.com' in t1 and 'hr@oceanrise3pl.com' in t1 and q1 == '', t1[:300])
    pg.screenshot(path=os.path.join(OUT, 'link-mismatch.png'))
    t2, _ = back('zm=linked&zd=hr')
    check('back from Zoho, linked: success message and Correspondence opens', 'تم ربط الإيميل' in t2 and 'hr@oceanrise3pl.com' in t2 and pg.evaluate("() => UI.page") == 'corr', t2[:200])
    t3, _ = back('zm=expired')
    check('back from Zoho, expired link: says to press "ربط" again', 'انتهت صلاحية الرابط' in t3)
    t4, _ = back('zm=cancelled&zd=hr')
    check('back from Zoho, approval cancelled', 'تم إلغاء الموافقة' in t4)
    t5, _ = back('zm=weird')
    check('unknown result code still shows a readable message', 'لم يتم الربط' in t5)
    check('no page errors (link flow)', not errs, ' | '.join(errs[:3]))

    b.close()
srv.shutdown()
print(f'\n{sum(results)}/{len(results)} passed')
