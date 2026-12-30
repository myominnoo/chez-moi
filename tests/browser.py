"""Test the app in Chrome. Run: python3 tests/browser.py

It starts a server and a headless Chrome with an empty profile, and it stops the two at the end. It does not touch your
files, and it does not use a real AI. Set CHROME to use a different program.
"""
import functools, http.server, json, os, queue, subprocess, sys, tempfile, threading
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CHROME = os.environ.get('CHROME', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
RUNS = {'large': '1440,900', 'phone': '500,850'}
# The seconds for one window. A slow computer needs more: LIMIT=240
LIMIT = int(os.environ.get('LIMIT', 80))
results, last = {name: queue.Queue() for name in RUNS}, {}


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

    def do_GET(self):
        if '?run=' not in self.path: return super().do_GET()
        page = (ROOT / 'index.html').read_text('utf-8').replace('<script', '<script src="tests/browser.js"></script>\n<script', 1).encode()
        self.send_response(200); self.send_header('Content-Type', 'text/html; charset=utf-8'); self.send_header('Content-Length', str(len(page))); self.end_headers(); self.wfile.write(page)

    def do_POST(self):
        name, said = self.path.split('run=')[1], json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        if self.path.startswith('/at'): last[name] = said
        else: results[name].put(said)
        self.send_response(204); self.end_headers()


def run(port, name):
    # The computer can have “Reduce Motion” on, as the ones of GitHub have. These tests need the animations.
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile:
        chrome = subprocess.Popen([CHROME, '--headless=new', f'--user-data-dir={profile}', '--force-prefers-no-reduced-motion', '--no-first-run', '--no-default-browser-check', f'--window-size={RUNS[name]}', f'http://127.0.0.1:{port}/?run={name}'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try: out = results[name].get(timeout=LIMIT)
        except queue.Empty: out = [[f'The page gave a result in {LIMIT} seconds', f'no result. The last check: {last.get(name)}']]
        finally: chrome.terminate(); chrome.wait()
    bad = [r for r in out if r[1] is not True]
    return len(bad), '\n'.join([f'{name}: {len(out) - len(bad)} of {len(out)} checks passed', *(f'  FAIL  {t}: {why}' for t, why in bad)])


if __name__ == '__main__':
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with ThreadPoolExecutor() as pool: answers = list(pool.map(functools.partial(run, server.server_port), RUNS))
    print('\n'.join(text for _, text in answers))
    sys.exit(any(bad for bad, _ in answers))
