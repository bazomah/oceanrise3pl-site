"""Pass/fail of the emulator run, from what the app sent and what Android says."""
import json, os, re, sys
OUT = sys.argv[1]; res = []
def check(n, c, x=''):
    res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n + (f'  [{x}]' if x and not c else ''))
rd = lambda f: open(os.path.join(OUT, f), errors='ignore').read() if os.path.exists(os.path.join(OUT, f)) else ''
recs = [json.loads(l) for l in open(os.path.join(OUT, 'log.jsonl')) if l.strip()]
marks = {r['v']: r['rx'] for r in recs if r.get('k') == 'mark'}
get = lambda k: [r for r in recs if r.get('k') == k]
between = (lambda a, b: [r for r in get('ping') if marks.get(a, 1e12) <= r['rx'] < marks.get(b, 1e12)])
boot = (get('boot') or [{}])[0].get('v', {})
check('app bridge is in the page (with the courier CSP)', boot.get('bridge') is True and boot.get('platform') == 'android', json.dumps(boot))
check('the page knows it is the app (user agent OceanRiseApp)', boot.get('isApp') is True and 'OceanRiseApp/1' in boot.get('ua', ''), boot.get('ua'))
st = (get('status') or [{}])[0].get('v') or {}
check('phone readiness read from the phone', all(k in st for k in ['location', 'gps', 'notifications', 'battery']) and st.get('location') is True and st.get('battery') is True, json.dumps(st))
check('tracking service started from the page', bool(get('trackStarted')))
pings = get('ping')
check('each point carries the shift token, coordinates and the anon key', pings and all(p['v'].get('p_token') == 'e' * 48 and 21 < p['v']['p_lat'] < 22 and 39 < p['v']['p_lng'] < 40 for p in pings) and pings[0]['auth'] == 'test-anon', json.dumps(pings[:1])[:300])
fg, bg, off, still = between('foreground', 'background'), between('background', 'screen_off'), between('screen_off', 'still'), between('still', 'end_shift')
check('about one point a minute while the app is open', len(fg) >= 1, f'{len(fg)}')
check('points keep coming after leaving the app (3 min)', len(bg) >= 2, f'{len(bg)}')
check('points keep coming with the screen locked (3 min)', len(off) >= 2, f'{len(off)}')
check('points keep coming while standing still (2 min)', len(still) >= 1, f'{len(still)}')
gaps = [b['rx'] - a['rx'] for a, b in zip(pings, pings[1:]) if a['rx'] < marks.get('end_shift', 1e12)]
check('no long gap between points (under 2.5 min)', gaps and max(gaps) < 150, f'max gap {max(gaps) if gaps else None:.0f}s' if gaps else 'none')
sv = rd('services.txt')
check('tracking runs as a foreground service of type location (Android keeps it alive)', 'TrackService' in sv and re.search(r'isForeground=true', sv) and re.search(r'types=(0x)?0*8\b', sv), sv[:400])
nt = rd('notifications.txt')
check('fixed notification "المناوبة شغّالة" is shown', 'المناوبة شغّالة' in nt)
check('phone notification for a message is shown', 'اختبار رسالة' in nt or 'اختبار رسالة' in rd('notifications-fg.txt'))
after = [p for p in pings if p['rx'] >= marks.get('end_shift', 1e12)]
check('shift over on the server: the service stops by itself (one last answer, then nothing)', len(after) <= 2 and 'TrackService' not in rd('services-after.txt'), f'{len(after)} pings after; service still listed: {"TrackService" in rd("services-after.txt")}')
check('fixed notification gone after the shift', 'المناوبة شغّالة' not in rd('notifications-after.txt'))
ui = rd('release-ui.xml')
check('signed release installs and opens the live courier app (sign-in page)', ('تسجيل الدخول' in ui or 'Sign in' in ui) and 'release installed' in rd('release.txt'), ui[:200])
crash = lambda t: re.search(r'FATAL EXCEPTION[^\n]*\n[^\n]*Process: com\.oceanrise3pl\.courier', t)
check('no app crash (test build and release)', not crash(rd('logcat-test.txt')) and not crash(rd('logcat-release.txt')) and 'crashed service com.oceanrise3pl' not in rd('logcat-test.txt'))
lv = json.loads(rd('live.json') or '{}'); L = lv.get('live') or {}; A = lv.get('after') or {}
check('LIVE pages: the app bridge works on oceanrise3pl.com and the page knows it is the app', L.get('bridge') is True and L.get('isApp') is True, json.dumps(lv, ensure_ascii=False)[:300])
check('LIVE pages: new black-and-white colors are served', L.get('accent', '').upper() == '#0A0F13', L.get('accent'))
check('LIVE pages: sign-in page shown, no service worker in the app', L.get('login') is True and L.get('sw') == 0)
check('LIVE pages: phone readiness read (location, notifications, battery)', (L.get('status') or {}).get('location') is True and (L.get('status') or {}).get('battery') is True, json.dumps(L.get('status')))
check('LIVE Supabase: the tracking service reached the real server (unknown token answered "ended") and stopped itself', A.get('result') == 'ended' and A.get('running') is False, json.dumps(A))
check('crash-free on the live pages', not crash(rd('logcat-live.txt')) and 'crashed service com.oceanrise3pl' not in rd('logcat-live.txt'))
check('short link oceanrise3pl.com/android points to the app download', 'oceanrise-courier.apk' in rd('shortlink.txt'))
check('the download itself works (HTTP 200, a few MB)', ' 200' in rd('apk-head.txt') and re.search(r'content-length: *[1-9][0-9]{6}', rd('apk-head.txt'), re.I), rd('apk-head.txt'))
print(f'\n{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
