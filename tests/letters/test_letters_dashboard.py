"""Letters (المطبوعات) in the dashboard: local test mode with fake data. The server rules (who reads, numbering, writer) are tested in SQL."""
import os, sys, json, threading, http.server, functools
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shots'); os.makedirs(OUT, exist_ok=True)
PORT = 8098; results = []
def check(n, c, x=''):
    results.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n + (f'  [{x}]' if x and not c else ''))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME') or None)
    pg = b.new_page(viewport={'width': 1400, 'height': 950}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    for h in ['https://fonts.googleapis.com/**', 'https://fonts.gstatic.com/**', 'https://cdn.jsdelivr.net/**', 'https://cdn.sheetjs.com/**']: pg.route(h, lambda r: r.abort())
    pg.goto(f'http://localhost:{PORT}/app/dashbord/'); pg.wait_for_timeout(1200)
    pg.evaluate("() => { localStorage.removeItem('or-letters-v1'); SRV.on = false; document.body.classList.remove('srv'); document.getElementById('loginRoot').innerHTML = ''; }")
    r = pg.evaluate("""() => {
      const out = {}; const as = role => { let u = DB.users.find(x => x.role === role && x.status === 'active'); if (!u) { u = { id: 'T-' + role, role, status: 'active', name: 'مستخدم ' + role, username: role }; DB.users.push(u); } CUR = u.id; return u; };
      as('courier'); out.courier = canView('letters');
      as('employee'); out.employee = canView('letters');
      for (const r of ['ceo','hr_manager','ops_manager','ops_supervisor','fleet_supervisor','finance_manager','accountant','gov_relations']) { as(r); out['r_' + r] = canView('letters'); }
      out.notInMatrix = !PAGES.includes('letters');
      const hr = as('hr_manager'); hr.name = 'سارة الأحمد'; LANG = 'ar'; UI.page = 'letters'; render(true);
      out.navBtn = !!document.querySelector('#nav [data-p="letters"]');
      out.navLabel = (document.querySelector('#nav [data-p="letters"]') || {}).innerText;
      // the cleaner keeps formatting and removes scripts, links, pictures and event handlers
      const dirty = '<p style="text-align:center;color:red" onclick="x()">مرحبا <b>عريض</b><script>alert(1)<\\/script><img src=x onerror=alert(1)><a href="javascript:alert(1)">رابط</a></p><ul><li>أ</li></ul><table><tr><td style="background:red">1</td></tr></table><iframe src="//x"></iframe><font size="4" color="red">كبير</font><span style="font-size:40px">s</span>';
      const c = ltrClean(dirty);
      out.clean = c;
      out.cleanSafe = !/script|onerror|onclick|<img|<a |javascript|iframe|color|background|font-size/i.test(c);
      out.cleanKeeps = c.includes('<b>عريض</b>') && c.includes('text-align:center') && c.includes('<li>') && c.includes('<td>1</td>') && c.includes('<font size="4">') && c.includes('رابط');
      return out; }""")
    print(json.dumps(r, ensure_ascii=False)[:1200])
    check('courier and office employee cannot open letters', r['courier'] is False and r['employee'] is False)
    check('all office roles can open letters', all(r['r_' + x] for x in ['ceo','hr_manager','ops_manager','ops_supervisor','fleet_supervisor','finance_manager','accountant','gov_relations']))
    check('letters is not added to the permission matrix', r['notInMatrix'])
    check('letters button in the side menu (Arabic label)', r['navBtn'] and 'المطبوعات' in (r['navLabel'] or ''), r['navLabel'])
    check('text cleaner removes scripts, links, pictures, colours', r['cleanSafe'], r['clean'])
    check('text cleaner keeps bold, alignment, lists, tables, size', r['cleanKeeps'], r['clean'])
    pg.wait_for_timeout(300)
    check('empty list shows "no letters yet"', 'لا توجد خطابات بعد' in pg.inner_text('#view'))
    pg.screenshot(path=os.path.join(OUT, '1-empty-list.png'))
    # new letter through the button
    pg.click('#view [data-act="ltrNew"]'); pg.wait_for_timeout(300)
    check('editor opens as a full page', pg.is_visible('#ltrov .ltpage'))
    paper = pg.inner_text('#ltPage')
    check('paper shows the C.R. number 7055157536', '7055157536' in paper and 'السجل التجاري' in paper)
    check('paper shows the logo', pg.evaluate("() => !!document.querySelector('#ltPage .plh img[src^=\"data:image/png\"]')"))
    check('paper shows the writer (حرّرها: name — role)', 'حرّرها' in paper and 'سارة الأحمد' in paper and 'مدير الموارد البشرية' in paper, paper[-300:])
    check('new letter has the Arabic opening and closing', 'السلام عليكم' in paper and 'وتفضلوا بقبول' in paper)
    check('Hijri date is shown', 'هـ' in paper and 'الموافق' in paper, paper[:400])
    pg.fill('#ltTo', 'سعادة مدير عام شركة التأمين التعاوني\nالمحترم')
    pg.fill('#ltSubj', 'طلب إضافة مندوبين إلى وثيقة التأمين الطبي')
    pg.click('#ltBody p:nth-child(2)')
    pg.keyboard.type('نفيدكم برغبتنا في إضافة المناديب التالية أسماؤهم إلى وثيقة التأمين الطبي.')
    # bold by toolbar
    pg.keyboard.press('Shift+Home'); pg.click('#ltrov .ltb[data-c="bold"]')
    check('toolbar bold works', pg.evaluate("() => !!document.querySelector('#ltBody b, #ltBody strong')"))
    pg.keyboard.press('End'); pg.keyboard.press('Enter')
    pg.click('#ltrov [data-lt="tablePop"]'); pg.fill('#ltTbR', '3'); pg.fill('#ltTbC', '2'); pg.click('#ltrov [data-lt="table"]')
    check('table inserted (3 rows × 2 columns)', pg.evaluate("() => { const t = document.querySelector('#ltBody table'); return !!t && t.querySelectorAll('tr').length === 3 && t.querySelectorAll('tr')[0].children.length === 2; }"))
    pg.click('#ltBody table tr:nth-child(2) td'); pg.keyboard.type('محمد علي'); pg.click('#ltrov .ltb[data-c="rowAdd"]')
    check('add row works', pg.evaluate("() => document.querySelectorAll('#ltBody table tr').length === 4"))
    check('status shows unsaved changes', 'غير محفوظة' in pg.inner_text('#ltSt'))
    pg.screenshot(path=os.path.join(OUT, '2-editor-ar.png'))
    pg.keyboard.press('Control+s'); pg.wait_for_timeout(400)
    check('Ctrl+S saves and gives number LTR-0001', 'LTR-0001' in pg.inner_text('#ltTitle') and 'LTR-0001' in pg.inner_text('#ltPage'))
    check('status shows saved', pg.inner_text('#ltSt').strip() == 'محفوظ', pg.inner_text('#ltSt'))
    check('caret kept in the body after the first save', pg.evaluate("() => !!document.activeElement && !!document.activeElement.closest('#ltBody')"))
    stored = pg.evaluate("() => JSON.parse(localStorage.getItem('or-letters-v1'))")
    d = stored['items'][0]['data']
    check('saved: to, subject, body, language, date, writer', d['to'].startswith('سعادة') and 'التأمين الطبي' in d['subject'] and '<table>' in d['body'] and d['lang'] == 'ar' and d['author'] == 'سارة الأحمد' and d['authorRole'] == 'hr_manager' and len(d['date']) == 10)
    # print
    pg.click('#ltrov [data-lt="print"]'); pg.wait_for_timeout(500)
    check('print preview opens above the editor', pg.is_visible('#pvov iframe'))
    html = pg.evaluate("() => LAST_PRINT")
    check('print: Arabic, right to left, A4', 'dir="rtl"' in html and 'size:A4' in html)
    check('print: logo, C.R. number, letter number, writer', 'data:image/png' in html and '7055157536' in html and 'LTR-0001' in html and 'سارة الأحمد' in html and 'حرّرها' in html)
    check('print: letterhead repeats on every page (thead)', '<thead><tr><td><div class="plh">' in html)
    check('print: signature and stamp area', 'التوقيع' in html and 'ختم الشركة' in html)
    fr = pg.frame_locator('#pvov iframe'); pg.wait_for_timeout(500)
    pg.screenshot(path=os.path.join(OUT, '3-print-preview.png'))
    pg.click('#pvov [data-pv="x"]')
    # switch to English: the template is untouched? no -> text stays, labels change
    pg.click('#ltrov [data-lt="lang"][data-l="en"]'); pg.wait_for_timeout(200)
    paper = pg.inner_text('#ltPage')
    check('English letter: labels in English, C.R. No., writer', 'Ref. No.' in paper and 'C.R. No.' in paper and 'Prepared by' in paper and 'hr manager' in paper.lower(), paper[-300:])
    check('switching language keeps what was written', 'نفيدكم برغبتنا' in paper)
    check('English paper is left to right', pg.get_attribute('#ltPage', 'dir') == 'ltr')
    pg.click('#ltrov [data-lt="lang"][data-l="ar"]'); pg.wait_for_timeout(100)
    # back with unsaved change: asks first
    pg.click('#ltrov [data-lt="back"]'); pg.wait_for_timeout(300)
    check('leaving with unsaved changes asks first', pg.is_visible('#modalRoot .modal') and 'دون حفظ' in pg.inner_text('#modalRoot'))
    pg.click('#modalRoot [type=submit]'); pg.wait_for_timeout(300)
    check('editor closed, back to the list', not pg.is_visible('#ltrov') and 'LTR-0001' in pg.inner_text('#view'))
    stored = pg.evaluate("() => JSON.parse(localStorage.getItem('or-letters-v1'))")
    check('unsaved language change was not stored', stored['items'][0]['data']['lang'] == 'ar')
    pg.screenshot(path=os.path.join(OUT, '4-list.png'))
    # new English letter from the screen in English
    pg.evaluate("() => { LANG = 'en'; render(); }")
    pg.click('#view .phead [data-act="ltrNew"]'); pg.wait_for_timeout(200)
    paper = pg.inner_text('#ltPage')
    check('new letter in English when the dashboard is in English', 'Dear Sir/Madam' in paper and pg.get_attribute('#ltPage', 'lang') == 'en')
    pg.click('#ltrov [data-lt="lang"][data-l="ar"]'); pg.wait_for_timeout(100)
    check('untouched template switches language', 'السلام عليكم' in pg.inner_text('#ltPage'))
    pg.click('#ltrov [data-lt="save"]'); pg.wait_for_timeout(300)
    check('empty letter is not saved', 'LTR-0002' not in pg.inner_text('#ltTitle'))
    pg.fill('#ltSubj', 'Experience certificate'); pg.click('#ltrov [data-lt="save"]'); pg.wait_for_timeout(300)
    check('second letter gets LTR-0002', 'LTR-0002' in pg.inner_text('#ltTitle'))
    pg.click('#ltrov [data-lt="back"]'); pg.wait_for_timeout(300)
    check('no question when everything is saved', not pg.is_visible('#modalRoot .modal'))
    # search
    pg.fill('#q-letters', 'التأمين'); pg.wait_for_timeout(200)
    rows = pg.evaluate("() => document.querySelectorAll('#view .ltlist tbody tr').length")
    check('search by subject', rows == 1, rows)
    pg.fill('#q-letters', '2'); pg.wait_for_timeout(200)
    check('search by number', pg.evaluate("() => [...document.querySelectorAll('#view .ltlist tbody tr')].map(r => r.innerText).join('|')").count('LTR-') == 1)
    pg.fill('#q-letters', '')
    # duplicate
    pg.click('#view .ltlist tr:has-text("LTR-0001") [data-act="ltrDup"]'); pg.wait_for_timeout(200)
    check('copy as new: same text, no number yet', 'نفيدكم برغبتنا' in pg.inner_text('#ltPage') and 'LTR' not in pg.inner_text('#ltTitle'))
    pg.click('#ltrov [data-lt="back"]'); pg.wait_for_timeout(200); pg.click('#modalRoot [type=submit]'); pg.wait_for_timeout(200)
    # delete
    pg.click('#view .ltlist tr:has-text("LTR-0002") [data-act="ltrDel"]'); pg.wait_for_timeout(200)
    pg.click('#modalRoot [type=submit]'); pg.wait_for_timeout(300)
    check('delete after confirmation', 'LTR-0002' not in pg.inner_text('#view') and 'LTR-0001' in pg.inner_text('#view'))
    # pasted Word-like HTML is cleaned
    pg.click('#view .ltlist [data-act="ltrOpen"]'); pg.wait_for_timeout(200)
    pg.evaluate("""() => { const b = document.getElementById('ltBody'); b.focus(); const r = document.createRange(); r.selectNodeContents(b); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
      const dt = new DataTransfer(); dt.setData('text/html', '<p style="color:red" onmouseover="alert(1)"><b>ملصق</b><img src=x onerror=alert(2)><script>alert(3)<\\/script></p>'); dt.setData('text/plain', 'ملصق');
      b.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); }""")
    bh = pg.inner_html('#ltBody')
    check('paste keeps bold, drops picture/script/handlers', '<b>ملصق</b>' in bh and 'img' not in bh and 'script' not in bh and 'onmouseover' not in bh, bh[-200:])
    # dashboard refresh underneath does not close the editor
    pg.evaluate("() => render()")
    check('editor survives a dashboard refresh', pg.is_visible('#ltrov') and '<b>ملصق</b>' in pg.inner_html('#ltBody'))
    # mobile width
    pg.set_viewport_size({'width': 390, 'height': 800}); pg.wait_for_timeout(300)
    pg.screenshot(path=os.path.join(OUT, '5-editor-phone.png'))
    check('phone: page fits the screen width', pg.evaluate("() => document.querySelector('#ltPage').getBoundingClientRect().width <= 390"))
    check('no page errors', not errs, errs[:3])
    b.close()
srv.shutdown()
print(f'\n{sum(results)}/{len(results)} passed'); sys.exit(0 if all(results) else 1)
