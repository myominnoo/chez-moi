"""Makes the folder path of a file from facts, with the rules in "Folder standard.md". It is for AI tools that work directly in the home folder.

js/standard.js has the same rules for the app. tests/places.json has examples that the two must agree on.
"""
import re, unicodedata

FILE, LEVELS = 'Folder standard.md', 6
TOPS = {'projects': '01 Projects', 'areas': '02 Areas', 'resources': '03 Resources'}
fold = lambda t: unicodedata.normalize('NFC', str(t)).lower().strip()
plain = lambda t: re.sub(r'^\d+[\s._-]+', '', fold(t)).strip()
same = lambda a, b: fold(a) == fold(b) or bool(plain(a)) and plain(a) == plain(b)
words = lambda t: re.findall(r'[^\W_]+', fold(t))
EMPTY = re.compile(r'^(unknown|none|other|others|misc|miscellaneous|general|n/?a|not known|unclear|null|undefined)$', re.I)


def clean(t, most=60):
    """One part of a path. A name cannot leave its folder or hide a file."""
    t = re.sub(r'[\x00-\x1f\x7f\u200b-\u200f\u202a-\u202e\u2066-\u2069/\\:*?"<>|]', ' ', unicodedata.normalize('NFC', str(t or '')))
    return re.sub(r'\s+', ' ', t).strip().lstrip('.').strip()[:most].rstrip(' .')


def parts(line):
    out = []
    for t in line.split('/'):
        m = re.fullmatch(r'\{(.+)\}', t.strip())
        if not m: p = ('text', clean(t))
        elif m[1].strip().lower() == 'year': p = ('year', 'Year')
        elif ',' in m[1]: p = ('list', [clean(n) for n in m[1].split(',') if clean(n)])
        else: p = ('slot', clean(m[1], 40))
        if p[1]: out.append(p)
    return out[:LEVELS - 2]


def read(text):
    """Gives {part: {subject: [lines]}} and the remembered folders [(name, path)]."""
    out, known, part, name, head = {}, [], None, '', ''
    for line in text.splitlines():
        h, item = re.match(r'(#{1,3})\s+(.+?)\s*$', line), re.match(r'\s*[-*+]\s+(.+?)\s*$', line)
        if h and h[1] != '###':
            head, name = plain(h[2]), ''
            part = head if head in TOPS else None
            if part: out.setdefault(part, {})
        elif h:
            name = clean(h[2]) if part else ''
            # The Journal was a subject before version 0.32.0. Now it is in Notes.
            if part == 'areas' and plain(name) == 'journal': name = ''
            if name: out[part].setdefault(name, [])
        elif item and head == 'remembered folders' and '=' in item[1]:
            k, _, v = item[1].rpartition('='); known.append((k.strip(), '/'.join(filter(None, map(clean, v.split('/'))))))
        elif item and part and (name or part == 'projects') and parts(item[1]): out[part].setdefault(name, []).append(parts(item[1]))
    return out, known


def key(line):
    n = next((i for i, p in enumerate(line) if p[0] != 'text'), len(line))
    return ' / '.join(p[1] for p in line[:n]) if n else ' / '.join(', '.join(p[1]) if p[0] == 'list' else p[1] for p in line)


def path_for(line, names, year, inside):
    """Gives (path, missing). inside: the folders that are in the subject now, as paths that start in it."""
    out, names, named = [], [clean(n) for n in names or []], False
    def there(): return [p.split('/')[len(out)] for p in inside if len(p.split('/')) == len(out) + 1 and fold(p).startswith(fold('/'.join(out) + '/' if out else ''))]
    def put(n): out.append(next((x for x in there() if same(x, n)), n))
    for kind, value in line:
        if kind == 'text': put(value); continue
        if kind == 'year':
            y = re.search(r'(?<!\d)(?:19|20)\d\d', str(year or ''))
            if not y: return '/'.join(out), '' if named else 'Year'
            put(y[0]); continue
        said = names.pop(0) if names else ''
        if EMPTY.match(said) or kind == 'slot' and same(said, value): said = ''
        if kind == 'list': said = next((n for n in value if same(n, said)), '')
        if not said: return '/'.join(out), '' if named else (', '.join(value) if kind == 'list' else value)
        if kind == 'slot':
            mine = set(words(said))
            said = next((n for n in there() if words(n) and (set(words(n)) <= mine or mine <= set(words(n)))), said)
        put(said); named = True
    return '/'.join(out[:LEVELS - 2]), ''


def dirs(root):
    """The folders in the home folder, without hidden folders, repositories, and the Library."""
    out = []
    def walk(d, depth):
        for p in sorted(d.iterdir()):
            if p.is_symlink() or not p.is_dir() or p.name.startswith('.') or p.name == '30 Library' or (p / '.git').exists(): continue
            out.append(p.relative_to(root).as_posix())
            if depth < LEVELS: walk(p, depth + 1)
    walk(root, 1)
    return out


def place(root, files):
    """files: [{name, subject, type, names, year, about}]. Gives one answer for each file. It moves nothing."""
    try: standard, known = read((root / FILE).read_text('utf-8'))
    except OSError: raise ValueError(f'The home folder has no {FILE}. Open Chez Moi one time, and it makes the file.')
    have, out = dirs(root), []
    tops = {p: next((d for d in have if '/' not in d and plain(d) == plain(t)), t) for p, t in TOPS.items()}
    for f in files:
        name, subject, said = str(f.get('name') or ''), str(f.get('subject') or ''), str(f.get('type') or '')
        about = [str(f.get('about') or ''), *map(str, f.get('names') or [])]
        told = next((v for k, v in reversed(known) if any(fold(k) == fold(a) for a in about if a)), None)
        find = lambda want: next(((p, s) for p in ('projects', 'areas', 'resources') for s in standard.get(p, {}) if s and same(s, want)), None) or next((('projects', d.split('/')[1]) for d in have if d.startswith(tops['projects'] + '/') and d.count('/') == 1 and same(d.split('/')[1], want)), None)
        if told and find(told.split('/')[0]):
            part, sub = find(told.split('/')[0]); out.append({'name': name, 'folder': '/'.join([tops[part], sub, *told.split('/')[1:]]), 'why': 'The person selected this folder before.'}); continue
        hit = find(subject)
        if not hit: out.append({'name': name, 'ask': 'Which subject is correct?', 'choices': [s for p in ('projects', 'areas', 'resources') for s in standard.get(p, {}) if s]}); continue
        part, sub = hit
        sub = next((d.split('/')[1] for d in have if d.startswith(tops[part] + '/') and d.count('/') == 1 and same(d.split('/')[1], sub)), sub)
        at = f'{tops[part]}/{sub}/'
        inside, lines = [d[len(at):] for d in have if d.startswith(at)], standard[part].get(hit[1]) or (standard[part].get('', []) if part == 'projects' else [])
        line = next((l for l in lines if fold(key(l)) == fold(said) or l[0][0] == 'text' and same(l[0][1], said)), None)
        related = [d for d in have if d.count('/') > 1 and any(len(words(a)) > 1 and fold(d.split('/')[-1]) == fold(a) for a in about)]
        if not line: out.append({'name': name, 'ask': f'Which type in {sub} is correct?', 'choices': [key(l) for l in lines], **({'related': related} if related else {})}); continue
        path, missing = path_for(line, f.get('names'), f.get('year'), inside)
        folder = (at + path).rstrip('/')
        row = {'name': name, 'folder': folder, 'new': folder not in have}
        if missing: row['ask'] = f'The file must not stay here, because a fact is missing: {missing}. Read the file, or ask the person.'
        if [d for d in related if not f'{folder}/'.startswith(f'{d}/')]: row['related'] = related; row['note'] = 'A folder with this name is there already. Use it if the files are related.'
        out.append(row)
    return out
