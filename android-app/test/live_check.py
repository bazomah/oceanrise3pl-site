"""Part 3 of the emulator test: the app on the LIVE courier pages (oceanrise3pl.com), through WebView devtools (raw CDP).
No sign-in needed: checks the bridge on the live pages, the new colors, the readiness reading, and that the phone's
tracking service really talks to the live Supabase (a made-up token is answered "ended", so the service stops itself)."""
import json, sys, time, urllib.request
import websocket   # websocket-client
OUT = sys.argv[1]; res = {}
def page_ws():
    for _ in range(20):
        try:
            tabs = json.load(urllib.request.urlopen('http://127.0.0.1:9222/json', timeout=5))
            for t in tabs:
                if 'oceanrise3pl.com/app/courier-v2' in t.get('url', '') and t.get('webSocketDebuggerUrl'): return t
            res['tabs'] = [t.get('url') for t in tabs]
        except Exception as e: res['tabsErr'] = str(e)
        time.sleep(3)
t = page_ws()
if t:
    res['url'] = t['url']
    ws = websocket.create_connection(t['webSocketDebuggerUrl'], timeout=90, suppress_origin=True)
    n = [0]
    def ev(expr):
        n[0] += 1
        ws.send(json.dumps({'id': n[0], 'method': 'Runtime.evaluate', 'params': {'expression': expr, 'awaitPromise': True, 'returnByValue': True}}))
        while True:
            m = json.loads(ws.recv())
            if m.get('id') == n[0]:
                r = m.get('result', {})
                if r.get('exceptionDetails'): return {'error': json.dumps(r['exceptionDetails'])[:400]}
                return r.get('result', {}).get('value')
    time.sleep(3)
    res['live'] = ev("""(async () => {
      const m = await import('/app/courier-v2/js/core/native.js');
      const cfg = (await import('/app/courier-v2/js/config.js')).CONFIG;
      const st = await m.status();
      const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
      const login = !!document.querySelector('.auth');
      await Capacitor.nativePromise('OrDevice', 'trackStart', { token: '0'.repeat(48), base: cfg.url, anon: cfg.anonKey, title: 'Ocean Rise · المناوبة شغّالة', text: 'live test' });
      return { bridge: typeof Capacitor.nativePromise === 'function', isApp: m.isApp, accent, login, status: st, sw: (await navigator.serviceWorker.getRegistrations()).length };
    })()""")
    time.sleep(75)   # first send after 5 s, then every minute
    res['after'] = ev("Capacitor.nativePromise('OrDevice', 'trackStatus')")
    ws.close()
json.dump(res, open(OUT + '/live.json', 'w'), ensure_ascii=False, indent=1)
print('LIVE', json.dumps(res, ensure_ascii=False)[:1500])
