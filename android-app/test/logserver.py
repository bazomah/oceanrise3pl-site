"""Runner side of the emulator test: serves the repo (harness + app files) and records what the app reports."""
import http.server, json, os, sys, time, functools
ROOT = sys.argv[2]; LOG = sys.argv[3]
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_POST(self):
        n = int(self.headers.get('Content-Length') or 0); body = self.rfile.read(n).decode('utf-8', 'replace')
        try: rec = json.loads(body)
        except Exception: rec = {'raw': body}
        rec['rx'] = time.time()
        with open(LOG, 'a') as f: f.write(json.dumps(rec, ensure_ascii=False) + '\n')
        self.send_response(200); self.send_header('Content-Type', 'application/json'); self.end_headers(); self.wfile.write(b'true')
    def do_GET(self):
        if self.path.startswith('/mark'):
            with open(LOG, 'a') as f: f.write(json.dumps({'k': 'mark', 'v': self.path.split('=', 1)[-1], 'rx': time.time()}) + '\n')
            self.send_response(200); self.end_headers(); self.wfile.write(b'ok'); return
        return super().do_GET()
http.server.ThreadingHTTPServer(('0.0.0.0', int(sys.argv[1])), functools.partial(H, directory=ROOT)).serve_forever()
