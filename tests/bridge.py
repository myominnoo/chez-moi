"""Checks how the bridge opens files. Run: python3 tests/bridge.py

It uses a temporary folder and a fake "open" command, so nothing opens on the computer.
"""
import json, socket, subprocess, sys, tempfile, time, urllib.error, urllib.request
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'tools'))
import bridge, places

ID, ran, bad = 'a' * 32, [], []
def check(name, ok):
    if not ok: bad.append(name)
def refused(rel, show=False):
    before = len(ran)
    try: bridge.open_file(home, rel, show, run)
    except (PermissionError, FileNotFoundError): return len(ran) == before
    return False
def run(cmd, **_):
    ran.append(cmd)
    return SimpleNamespace(stdout='\n'.join(found))

with tempfile.TemporaryDirectory() as tmp:
    tmp = Path(tmp).resolve(); home, other = tmp / 'My "Home"', tmp / 'else' / 'My "Home"'
    for f in ('02 Areas/Tax.pdf', '02 Areas/run.command', '02 Areas/run.sh', '02 Areas/run', '02 Areas/x.webloc', '02 Areas/x.zip', '02 Areas/Tool.app/Contents/x.pdf', '.hidden/x.pdf', '../secret.pdf'):
        p = home / f; p.parent.mkdir(parents=True, exist_ok=True); p.write_text('x')
    other.mkdir(parents=True); (home / 'link.pdf').symlink_to(tmp / 'secret.pdf')
    (home / '.chez-moi').mkdir(); (home / '.chez-moi/home.json').write_text(json.dumps({'id': ID}))
    store = bridge.Store(tmp / 'db.sqlite3')

    found = [str(other)]
    check('A folder with the same name and no ID is not used', bridge.find_home(store, home.name, ID, run) is None)
    check('A quotation mark in the name cannot change the search', r'\"Home\"' in ran[-1][1])
    found = [str(other), str(home)]
    check('Spotlight finds the folder by its ID', bridge.find_home(store, home.name, ID, run) == home)
    found = []
    check('The bridge remembers the folder', bridge.find_home(store, home.name, ID, run) == home)
    check('A wrong ID finds nothing', bridge.find_home(store, home.name, 'b' * 32, run) is None)
    try: bridge.find_home(store, home.name, '../x', run); check('A bad ID is refused', False)
    except ValueError: pass

    bridge.open_file(home, '02 Areas/Tax.pdf', False, run)
    check('A PDF opens in its app', ran[-1] == ['/usr/bin/open', str(home / '02 Areas/Tax.pdf')])
    bridge.open_file(home, '02 Areas/run.sh', True, run)
    check('Finder shows a script', ran[-1][1] == '-R')
    for rel in ('02 Areas/run.command', '02 Areas/run.sh', '02 Areas/run', '02 Areas/x.webloc', '02 Areas/x.zip', '02 Areas/Tool.app', '02 Areas', '.hidden/x.pdf', '../secret.pdf', '02 Areas/../../secret.pdf', str(tmp / 'secret.pdf'), 'link.pdf', 'none.pdf', '', '.'):
        check(f'“{rel}” does not open', refused(rel))
    for rel in ('../secret.pdf', 'link.pdf', '.hidden/x.pdf', ''): check(f'Finder does not show “{rel}”', refused(rel, True))

    config = tmp / 'obsidian.json'
    check('No list of vaults', not bridge.vault_known(home, config))
    config.write_text(json.dumps({'vaults': {'1': {'path': str(home)}}}))
    check('The home folder is a vault', bridge.vault_known(home, config) and not bridge.vault_known(other, config))

    # Photos for Claude Code: one line of JSON, and a picture that is not in the request itself is refused.
    photo = {'type': 'image_url', 'image_url': {'url': 'data:image/jpeg;base64,AAAA'}}
    system, words, photos = bridge.conversation([{'role': 'system', 'content': 'S'}, {'role': 'user', 'content': [{'type': 'text', 'text': 'What is it?'}, photo]}])
    sent = json.loads(bridge.with_photos(words, photos))
    check('A photo goes to Claude Code with the words', (system, words) == ('S', 'What is it?') and [p['type'] for p in sent['message']['content']] == ['image', 'text'] and sent['message']['content'][0]['source'] == {'type': 'base64', 'media_type': 'image/jpeg', 'data': 'AAAA'})
    try: bridge.conversation([{'role': 'user', 'content': [{'type': 'image_url', 'image_url': {'url': 'https://example.com/a.jpg'}}]}]); check('The bridge does not get a picture from the web', False)
    except ValueError: check('The bridge does not get a picture from the web', True)
    bridge.agent = lambda id: {'exe': id, 'off': []}
    check('Only a message with photos uses the JSON input', '--input-format' in bridge.agent_command('claude', 'haiku', '', '/', True) and '--input-format' not in bridge.agent_command('claude', 'haiku', '', '/'))

    # The places for files. The app has the same examples (tests/browser.js).
    text = (Path(__file__).parent.parent / 'js' / 'standard.js').read_text('utf-8'); text = text[text.index('## Projects'):text.index("`.replace(/^###")].replace('${MEMORY}', 'Remembered folders')
    standard, _ = places.read(text)
    for t in json.loads((Path(__file__).parent / 'places.json').read_text('utf-8')):
        line = next(l for l in next(s for p in ('areas', 'resources') for n, s in standard[p].items() if n == t['subject']) if places.key(l) == t['type'])
        got = places.path_for(line, t['names'], t['year'], t['inside'])
        check(f"{t['subject']} gives {t['path']}, and not {got}", got[0] == t['path'] and bool(got[1]) == bool(t.get('missing')))
    (home / places.FILE).write_text(text + '\n- Acme = 25 Work / Business / Shop\n')
    (home / '02 Areas/21 Health/Eyes/Lake Clinic/2024').mkdir(parents=True)
    ask = lambda **f: bridge.call(store, 'place_files', {'files': [{'name': 'a.pdf', **f}]})[0]
    check('The tool uses a folder that is there', ask(subject='Health', type='Eyes', names=['Lake Clinic Ltd'], year='2025') == {'name': 'a.pdf', 'folder': '02 Areas/21 Health/Eyes/Lake Clinic/2025', 'new': True})
    check('The tool tells that a fact is missing', 'Company' in ask(subject='22 Money', type='Bills', names=[]).get('ask', ''))
    check('The tool names the related folder', ask(subject='22 Money', type='Bills', names=['Lake Clinic'], year='2025').get('related') == ['02 Areas/21 Health/Eyes/Lake Clinic'])
    check('The tool remembers the folder of the person', ask(subject='22 Money', type='Bills', names=['Acme'])['folder'] == '02 Areas/25 Work/Business/Shop')
    check('A name cannot leave its folder', ask(subject='22 Money', type='Bills', names=['../../..'], year='2025')['folder'].startswith('02 Areas/22 Money/Bills') and '..' not in ask(subject='22 Money', type='Bills', names=['../../..'], year='2025')['folder'])
    try: bridge.call(store, 'place_files', {'files': [], 'folder': str(other)}); check('The tool refuses a folder that the app does not know', False)
    except ValueError: check('The tool refuses a folder that the app does not know', True)

    # The real server, with its data in the temporary folder. Nothing opens, because each request must fail or only looks for the folder.
    with socket.socket() as s: s.bind(('127.0.0.1', 0)); port = s.getsockname()[1]
    server = subprocess.Popen([sys.executable, str(Path(bridge.__file__)), '--port', str(port), '--data', str(tmp / 'db.sqlite3')], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    def post(what, path='', id=ID, origin='https://myominnoo.github.io'):
        r = urllib.request.Request(f'http://localhost:{port}/api/files/{what}', json.dumps({'name': home.name, 'id': id, 'path': path}).encode(), {'Content-Type': 'application/json', 'Origin': origin})
        try:
            with urllib.request.urlopen(r, timeout=15) as a: return a.status, json.load(a)
        except urllib.error.HTTPError as e: return e.code, json.loads(e.read() or b'{}')
    try:
        for _ in range(100):
            try: urllib.request.urlopen(f'http://localhost:{port}/api/hello', timeout=2).close(); break
            except OSError: time.sleep(.05)
        check('The server finds the folder', post('find') == (200, {'found': True, 'vault': False}))
        check('The server does not know a wrong ID', post('open', '02 Areas/Tax.pdf', 'b' * 32) == (200, {'found': False}))
        check('The server refuses a script', post('open', '02 Areas/run.sh')[0] == 403)
        check('The server refuses a path outside the folder', post('show', '../secret.pdf')[0] == 403)
        check('The server refuses a different website', post('find', origin='https://example.com')[0] == 403)
    finally:
        server.terminate(); server.wait()

print(f'Bridge: {"all checks passed" if not bad else f"{len(bad)} problems"}')
for name in bad: print('  FAIL  ' + name)
sys.exit(bool(bad))
