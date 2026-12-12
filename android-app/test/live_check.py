"""Part 3 of the emulator test: the app on the LIVE courier pages (oceanrise3pl.com), inspected through WebView devtools.
No sign-in needed: checks the bridge on the live pages, the new colors, the readiness reading, and that the phone's
tracking service really talks to the live Supabase (a made-up token is answered "ended", so the service stops itself)."""
import json, sys, time
from playwright.sync_api import sync_playwright
OUT = sys.argv[1]; res = {}
with sync_playwright() as p:
    b = p.chromium.connect_over_cdp('http://127.0.0.1:9222')
    pages = [pg for c in b.contexts for pg in c.pages]
    pg = next((x for x in pages if 'oceanrise3pl.com/app/courier-v2' in x.url), None)
    res['url'] = pg.url if pg else [x.url for x in pages]
    if pg:
        pg.wait_for_timeout(3000)
        res['live'] = pg.evaluate("""async () => {
          const m = await import('/app/courier-v2/js/core/native.js');
          const cfg = (await import('/app/courier-v2/js/config.js')).CONFIG;
          const st = await m.status();
          const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
          const login = !!document.querySelector('#loginRoot, .auth');
          await Capacitor.nativePromise('OrDevice', 'trackStart', { token: '0'.repeat(48), base: cfg.url, anon: cfg.anonKey, title: 'Ocean Rise · المناوبة شغّالة', text: 'live test' });
          return { bridge: typeof Capacitor.nativePromise === 'function', isApp: m.isApp, accent, login, status: st, sw: (await navigator.serviceWorker.getRegistrations()).length };
        }""")
        time.sleep(75)   # first send after 5 s, then every minute
        res['after'] = pg.evaluate("() => Capacitor.nativePromise('OrDevice', 'trackStatus')")
json.dump(res, open(OUT + '/live.json', 'w'), ensure_ascii=False, indent=1)
print(json.dumps(res, ensure_ascii=False)[:1500])
