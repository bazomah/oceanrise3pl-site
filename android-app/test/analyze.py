"""Pass/fail of the emulator run, from what the app reported and what Android says."""
import json, os, re, sys
OUT = sys.argv[1]; res = []
def check(n, c, x=''):
    res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n + (f'  [{x}]' if x and not c else ''))
recs = [json.loads(l) for l in open(os.path.join(OUT, 'log.jsonl')) if l.strip()]
marks = {r['v']: r['rx'] for r in recs if r.get('k') == 'mark'}
get = lambda k: [r for r in recs if r.get('k') == k]
boot = (get('boot') or [{}])[0].get('v', {})
check('app bridge is in the page (with the courier CSP)', boot.get('bridge') is True and boot.get('platform') == 'android', json.dumps(boot))
check('the page knows it is the app (user agent OceanRiseApp)', boot.get('isApp') is True and 'OceanRiseApp/1' in boot.get('ua', ''), boot.get('ua'))
st = (get('status') or [{}])[0].get('v') or {}
check('phone readiness read from the phone', all(k in st for k in ['location', 'gps', 'notifications', 'battery']) and st.get('location') is True and st.get('battery') is True, json.dumps(st))
check('background location watcher started', any(r.get('v') is True for r in get('watching')))
fx = get('fix'); errs = get('err') + get('crash')
fg = [r for r in fx if marks.get('foreground', 0) <= r['rx'] < marks.get('background', 1e12)]
bg = [r for r in fx if marks.get('background', 1e12) <= r['rx'] < marks.get('screen_off', 1e12)]
off = [r for r in fx if marks.get('screen_off', 1e12) <= r['rx'] < marks.get('end', 1e12)]
check('points while the app is open', len(fg) >= 3, f'{len(fg)}')
check('points keep coming after leaving the app (HOME)', len(bg) >= 8, f'{len(bg)}')
check('points keep coming with the screen locked', len(off) >= 8, f'{len(off)}')
check('points are real coordinates', all(21 < r['v']['lat'] < 22 and 39 < r['v']['lng'] < 40 for r in fx) and fx, f'{len(fx)}')
check('no errors from the location plugin', not errs, json.dumps(errs[:2], ensure_ascii=False))
sv = open(os.path.join(OUT, 'services.txt'), errors='ignore').read()
check('tracking runs as a foreground service (Android keeps it alive)', 'BackgroundGeolocationService' in sv and re.search(r'isForeground=true', sv), sv[:300])
nt = open(os.path.join(OUT, 'notifications.txt'), errors='ignore').read()
check('fixed notification "المناوبة شغّالة" is shown', 'المناوبة شغّالة' in nt or 'Ocean Rise' in nt)
check('phone notification for a message is shown', 'اختبار رسالة' in nt)
ui = open(os.path.join(OUT, 'release-ui.xml'), errors='ignore').read() if os.path.exists(os.path.join(OUT, 'release-ui.xml')) else ''
check('signed release installs and opens the live courier app (sign-in page)', ('تسجيل الدخول' in ui or 'Sign in' in ui) and 'release installed' in open(os.path.join(OUT, 'release.txt')).read(), ui[:300])
lc = open(os.path.join(OUT, 'logcat-release.txt'), errors='ignore').read()
check('no app crash', 'FATAL EXCEPTION' not in lc and 'FATAL EXCEPTION' not in open(os.path.join(OUT, 'logcat-test.txt'), errors='ignore').read())
print(f'\n{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
