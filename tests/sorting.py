"""Measures how a real AI sorts invented files (tests/sorting.json). Run: python3 tests/sorting.py [--new] MODEL [MODEL …]

A MODEL is "claude/haiku", "codex/codex", or the name of a local model. The bridge or the local server must operate.
With --new, it uses a second set (tests/sorting2.json). The rules were not designed with that set.
It uses an empty Chrome profile, and it does not touch your files. It gives:
  right     the files that are in the correct folder
  together  the related files that share one folder
  shallow   the files that stopped too early without a question
  asked     the files with a question for the person
"""
import functools, http.server, json, queue, subprocess, sys, tempfile, threading, time
from browser import CHROME, ROOT

RUN = '''<script type="module">
const send = o => fetch('/done', { method: 'POST', body: JSON.stringify(o) });
try {
  const model = MODEL, set = await (await fetch('/tests/FILES')).json(), S = await import('/js/standard.js'), { suggest } = await import('/js/ai.js'), out = {}, from = performance.now();
  await suggest(model, set.files.map((f, i) => ({ path: String(i), name: f.name, about: f.about, start: f.start, size: 1000, changed: Date.UTC(2025, 5, 1) })), {}, { signal: AbortSignal.timeout(LIMIT), standard: S.readStandard(S.PRESET), found: a => { for (const [p, x] of a) out[p] = x; } });
  send({ out, ms: performance.now() - from });
} catch (e) { send({ error: String(e.stack || e) }); }
</script>'''
done = queue.Queue()


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

    def do_GET(self):
        if '?model=' not in self.path: return super().do_GET()
        page = (ROOT / 'index.html').read_text('utf-8').replace('</body>', RUN.replace('FILES', FILES).replace('MODEL', json.dumps(self.server.model)).replace('LIMIT', str(LIMIT * 1000)) + '</body>').encode()
        self.send_response(200); self.send_header('Content-Type', 'text/html; charset=utf-8'); self.send_header('Content-Length', str(len(page))); self.end_headers(); self.wfile.write(page)

    def do_POST(self):
        done.put(json.loads(self.rfile.read(int(self.headers['Content-Length'])))); self.send_response(204); self.end_headers()


LIMIT = 150
FILES = 'sorting2.json' if '--new' in sys.argv else 'sorting.json'
fold = lambda t: t.lower().strip()
top = lambda sub: '/'.join(fold(sub).split('/')[:3])


def score(files, out):
    right, shallow, asked, groups, lines = 0, 0, 0, {}, []
    for i, f in enumerate(files):
        a = out.get(str(i)) or {}
        sub, ask = a.get('sub') or '', bool(a.get('ask'))
        good = fold(sub) in map(fold, f['want'])
        early = not good and not ask and any(fold(w).startswith(fold(sub)) for w in f['want'])
        right += good; shallow += early; asked += ask
        if f['group']: groups.setdefault(f['group'], []).append(top(sub) if sub.count('/') > 1 or f['group'] in ('tax',) and '/' in sub else f'alone {i}')
        if not good: lines.append(f"  {f['name']}: {sub or 'no folder'}{' [asks]' if ask else ''}   (correct: {f['want'][0]})")
    groups = {k: v for k, v in groups.items() if len(v) > 1}
    share = sum(max(map(v.count, v)) if max(map(v.count, v)) > 1 else 0 for v in groups.values())
    return right, share, sum(map(len, groups.values())), shallow, asked, lines


def measure(name):
    id = name.split('/')[-1] if name.startswith(('claude/', 'codex/')) else name
    agent = name.split('/')[0] if id != name else ''
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(ROOT)))
    server.model = {'id': id, 'base': f'http://localhost:8330/api/ai/{agent}/v1', 'agent': agent} if agent else {'id': id, 'base': 'http://localhost:9931/v1'}
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile:
        chrome = subprocess.Popen([CHROME, '--headless=new', f'--user-data-dir={profile}', '--no-first-run', '--disable-features=LocalNetworkAccessChecks', f'http://127.0.0.1:{server.server_port}/?model=1'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try: got = done.get(timeout=LIMIT + 10)
        except queue.Empty: got = {'error': 'no result'}
        finally: chrome.terminate(); chrome.wait(); server.shutdown()
    if 'error' in got: return print(name, got['error'])
    files = json.loads((ROOT / 'tests' / FILES).read_text('utf-8'))['files']
    right, share, related, shallow, asked, lines = score(files, got['out'])
    print(f"{name}: right {right} of {len(files)}, together {share} of {related}, shallow {shallow}, asked {asked}, {got['ms'] / 1000:.0f} s", *lines, sep='\n')


if __name__ == '__main__':
    for name in sys.argv[1:]:
        if name != '--new': measure(name)
