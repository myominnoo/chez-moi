"""Makes the pictures of the guide in guide/. Run: python3 tools/pictures.py [NAMES OF PICTURES]

It opens the app in a hidden Chrome with the files of tools/sandbox.py, so a picture never has data of a person. The AI and Open Library
are not real: sample() below gives the answers, and nothing goes online. The words of the steps are in core/guide.js. Each step has one
place in its picture. If a place is not there, the script stops and names it.
"""
import base64, functools, hashlib, http.server, json, os, re, shutil, subprocess, sys, tempfile, threading, time, urllib.parse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'guide'
CHROME = next((c for c in ('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', shutil.which('google-chrome'), shutil.which('chromium')) if c and Path(c).exists()), None)
DAY, BEFORE = '2026-05-14', '2026-05-12'
SIZE, SHARP, QUALITY, WORKERS = (1280, 800), 1.25, 82, 4
SIZES = {'board': (1400, 800), 'career': (1400, 860), 'narrow': (430, 820), 'habits': (1500, 960), 'columns': (1600, 860), 'top': (1280, 620), 'tools': (1500, 560), 'ask': (1400, 760), 'reading': (1280, 1200), 'twins': (1280, 900), 'exercise': (1400, 1100)}

# This runs in each page before the code of the app: a constant day, sample answers, and tools for the pictures.
START = r'''(() => {
  const Real = Date, shift = Real.parse('%DAY%T10:20:00Z') - Real.now();
  window.Date = class extends Real { constructor(...a) { a.length ? super(...a) : super(Real.now() + shift); } static now() { return Real.now() + shift; } };
  Object.defineProperty(File.prototype, 'lastModified', { get() { return Real.parse('%DAY%T08:00:00Z'); } });
  const json = d => new Response(JSON.stringify(d), { headers: { 'Content-Type': 'application/json' } }), real = window.fetch;
  const list = (text, mark) => text.split(mark)[1].split('\n').filter(l => l.startsWith('{')).map(l => JSON.parse(l));
  function sample(messages) {
    const [{ content: rules }, ...more] = messages, asked = String(more.at(-1)?.content ?? ''), item = name => +new RegExp(`(\\d+)[^\\n\\d]*[^\\n]*${name}`).exec(asked)?.[1];
    if (rules.includes('organize the files and folders')) return { do: 'move', moves: [{ item: item('prescription scan'), to: '02 Areas/21 Health/Prescriptions/2026', name: '' }, { item: item('water bill'), to: '02 Areas/22 Money/Bills/City Water/2026', name: '2026-03 Water bill.txt' }], look: [], text: '', choices: [] };
    if (rules.includes('folders of one subject')) return { files: list(asked, 'Files:\n').map(f => ({ n: f.n, line: 'Banks / {Bank} / {Year}', names: ['Nordic Bank'], year: '2026' })) };
    if (rules.includes('write a journal')) return { grateful: ['The quiet hour before work', 'Good news from a friend'], moment: ['When the soup was ready'], lesson: ['A short plan is sufficient'] };
    if (rules.includes('personal note')) return 'If the applicant does not have the document, they must contact the office immediately. The service cannot start before the office receives the document.';
    return { files: list(asked, 'Files:\n').map(f => /scan0042/.test(f.name) ? { n: f.n, what: 'A bank statement from Nordic Bank', folder: 'Money', title: 'Nordic Bank statement', sure: true } : { n: f.n, what: '', folder: '', title: '', sure: false }) };
  }
  window.fetch = async (url, how) => {
    const u = new URL(url.url || url, location.href);
    if (u.port === '9931' && u.pathname.endsWith('/models')) return json({ data: [{ id: 'Local model', owned_by: 'llamacpp', status: { value: 'loaded' } }] });
    if (u.port === '9931' && u.pathname.endsWith('/chat/completions')) { const said = sample(JSON.parse(how.body).messages); return new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: typeof said === 'string' ? said : JSON.stringify(said) } }] })}\n\ndata: [DONE]\n\n`); }
    if (u.hostname === 'openlibrary.org') { const q = u.searchParams.get('q'); return json({ docs: [{ title: q, author_name: [/alice/i.test(q) ? 'Lewis Carroll' : /emma/i.test(q) ? 'Jane Austen' : 'Arthur Conan Doyle'], ddc: ['823.8'] }] }); }
    if (u.origin !== location.origin || u.pathname.startsWith('/api/')) throw new TypeError('The pictures use no network.');
    return real(url, how);
  };
  window.pic = {
    wait: ms => new Promise(r => setTimeout(r, ms)),
    see: e => !!e && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.getBoundingClientRect().width > 0,
    all: s => [...document.querySelectorAll(s)].filter(pic.see),
    one: (s, text) => pic.all(s).find(e => text == null || (typeof text === 'string' ? e.textContent.trim().startsWith(text) : text.test(e.textContent))),
    async until(test, name) { for (let i = 0; i < 200; i++) { const v = await test(); if (v) return v; await pic.wait(40); } throw new Error(`There is no ${name}`); },
    async click(s, text) { (await pic.until(() => pic.one(s, text), `${s} ${text ?? ''}`)).click(); await pic.wait(60); },
    type(e, text) { e.focus(); e.value = text; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); },
    key: (key, more = {}) => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more })),
    async drop(files) {
      const d = new DataTransfer();
      for (const f of files) d.items.add(new File([await (await real('/sandbox/' + encodeURI(f))).blob()], f.split('/').at(-1)));
      for (const t of ['dragenter', 'dragover', 'drop']) document.body.dispatchEvent(new DragEvent(t, { dataTransfer: d, bubbles: true, cancelable: true }));
    },
    // Selects words in a page of an EPUB, as a mouse does.
    select(text) {
      const page = document.querySelector('.main iframe').contentDocument, walk = page.createTreeWalker(page.body, NodeFilter.SHOW_TEXT);
      for (let n; (n = walk.nextNode());) {
        const at = n.data.indexOf(text);
        if (at < 0) continue;
        page.getSelection().setBaseAndExtent(n, at, n, at + text.length);
        page.dispatchEvent(new Event('selectionchange'));
        return page.body.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
      }
      throw new Error(`“${text}” is not on the page`);
    },
    // Puts the numbers on the page. Gives the area of the picture, or the number of the first step that has no place.
    mark(places, area) {
      const box = e => { const r = (Array.isArray(e) ? e : [e]).map(x => x.getBoundingClientRect()); return { x: Math.min(...r.map(q => q.left)), y: Math.min(...r.map(q => q.top)), r: Math.max(...r.map(q => q.right)), b: Math.max(...r.map(q => q.bottom)) }; };
      const lost = places.findIndex(e => !(Array.isArray(e) ? e.length && e.every(pic.see) : pic.see(e)));
      if (lost >= 0) return { lost: lost + 1 };
      const a = area ? box(area) : { x: 0, y: 0, r: innerWidth, b: innerHeight }, pad = area ? 22 : 0;
      a.x = Math.max(0, a.x - pad); a.y = Math.max(0, a.y - pad); a.r = Math.min(innerWidth, a.r + pad); a.b = Math.min(innerHeight, a.b + pad);
      document.querySelector('#pic-marks')?.remove();
      const layer = document.body.appendChild(document.createElement('div'));
      layer.id = 'pic-marks'; layer.popover = 'manual';
      layer.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:none;pointer-events:none;overflow:hidden';
      places.forEach((e, i) => {
        const r = box(e), ring = document.createElement('div'), n = document.createElement('b');
        r.x = Math.max(a.x + 2, r.x - 3); r.y = Math.max(a.y + 2, r.y - 3); r.r = Math.min(a.r - 2, r.r + 3); r.b = Math.min(a.b - 2, r.b + 3);
        ring.style.cssText = `position:absolute;left:${r.x}px;top:${r.y}px;width:${r.r - r.x}px;height:${r.b - r.y}px;box-sizing:border-box;border:2px solid #c2255c;border-radius:12px`;
        n.textContent = i + 1;
        n.style.cssText = `position:absolute;left:${Math.max(a.x + 2, r.r - r.x < 60 ? (r.x + r.r) / 2 - 13 : r.x - 20)}px;top:${Math.max(a.y + 2, r.y - 19)}px;width:26px;height:26px;border-radius:50%;background:#c2255c;color:#fff;font:700 15px/26px system-ui,sans-serif;text-align:center;box-shadow:0 0 0 2px #fff`;
        layer.append(ring, n);
      });
      layer.showPopover();
      return { x: a.x, y: a.y, width: a.r - a.x, height: a.b - a.y };
    }
  };
})()'''.replace('%DAY%', DAY)

NOTE = "await pic.until(() => location.href.includes('library') && pic.all('#note-list *').length, 'list of notes'); const row = async t => { const e = await pic.until(() => pic.all('#note-list *').filter(e => !e.children.length && e.textContent.trim() === t).at(-1), t); (e.closest('button,a,li') || e).click(); await pic.wait(700); };"
REVIEW = "await pic.until(() => pic.one(`[data-tracker=sleep] .cell:not([data-level='0'])`), 'days'); document.querySelector(`[data-tracker=%s] [data-day='" + BEFORE + "']`).click(); await pic.wait(400); await pic.click('#strip [data-habit=%s]'); await pic.wait(1200);"
review = lambda habit: REVIEW % (habit, habit)
OPEN = "const col = async t => { (await pic.until(() => pic.all('#browse .column button, #browse .column a').filter(e => e.innerText.trim().split('\\n')[0] === t).at(-1), t)).click(); await pic.wait(600); };"
DIALOG = "document.querySelector('dialog[open]')"

# name: (page, what to do, the area of the picture or '', the place of each step). All in JavaScript, except the page.
BOOK = "await pic.until(() => pic.one('#now-strip'), 'books'); await pic.click('#now-strip button, #now-strip a', 'Continue'); await pic.until(() => pic.one('#stage'), 'page'); await pic.wait(2200);"
ORGANIZE = "await pic.until(() => pic.one('#now-strip'), 'books'); await pic.wait(1200); await pic.click('#open-organize'); await pic.wait(900); await pic.click('[data-org=%s]'); await pic.wait(1500);"
SORT = "await pic.until(() => pic.one('.file'), 'files'); await pic.wait(1500); if (pic.one('#sorting button', 'Show all')) await pic.click('#sorting button', 'Show all'); await pic.wait(400); const card = n => pic.until(() => pic.all('.file').find(c => c.dataset.path.endsWith(n)), n);"
FIELD = "pic.all('label', DIALOG).find(l => l.textContent.trim().startsWith('%s'))"
SETTINGS = "await pic.until(() => pic.one('[data-settings]'), 'settings'); await pic.click('#tools [data-settings]'); await pic.wait(300); await pic.click('.settings-nav button', '%s'); await pic.wait(500);"
MODEL = "await pic.until(() => document.querySelector('#ai-model').textContent.includes('Local model'), 'model'); { const m = document.querySelector('#ai-model'); m.value = [...m.options].find(o => o.textContent.includes('Local model')).value; m.dispatchEvent(new Event('change')); }"
WIN = "pic.one('dialog[open]')"
SHOTS = {
    'home': ('', "await pic.until(() => pic.one(`[data-tracker=sleep] .cell:not([data-level='0'])`), 'days'); await pic.wait(700);", '', ["pic.one('#side-nav')", "pic.one('#find-box')", "pic.one('#open-obsidian').parentElement", "pic.one('#add')", "pic.one('#doing')"]),
    'hints': ('', "await pic.until(() => pic.one(`[data-tracker=sleep] .cell:not([data-level='0'])`), 'days'); await pic.wait(500); const { mac } = await import('/core/shortcuts.js'); document.body.dispatchEvent(new KeyboardEvent('keydown', { key: mac ? 'Meta' : 'Control', bubbles: true, metaKey: mac, ctrlKey: !mac })); await pic.until(() => pic.one('#key-hints span'), 'shortcuts');", '', ["pic.one('#side-nav [data-keys]')", "pic.one('#review-day')"]),
    'narrow': ('', "await pic.until(() => pic.one(`[data-tracker=sleep] .cell:not([data-level='0'])`), 'days'); await pic.wait(500);", '', ["pic.one('#b-menu')", "pic.one('#add')"]),
    'top': ('#folders', OPEN + "await col('02 Areas');", "pic.one('#browse')", ["pic.all('.column')[0].querySelectorAll ? [...pic.all('.column')[0].querySelectorAll('.entry')].filter(e => /^\\d\\d /.test(e.textContent)) : null", "pic.all('.column')[1].querySelector('.entry') && [...pic.all('.column')[1].querySelectorAll('.entry')]", "pic.all('.column')[0].querySelector('[data-path=\"Folder standard.md\"]')"]),
    'add': ('', "await pic.wait(800); await pic.drop(['Files to add/1 One file/washing machine receipt.pdf', 'Files to add/4 Books/pride and prejudice.epub']); await pic.until(() => pic.one('dialog[open] textarea'), 'dialog'); pic.type(pic.one('dialog[open] textarea'), 'The receipt for the new washing machine'); await pic.wait(500); document.activeElement.blur();", WIN, ["pic.one('#adder .list')", "pic.one('dialog[open] textarea')", "pic.one('dialog[open] button', 'Find a place')", "pic.one('dialog[open] button', 'Keep in Inbox')", "pic.one('dialog[open] button', 'Add to Library')"]),
    'sort': ('#sort', SORT + "for (const b of pic.all('.file input[type=checkbox]:checked')) b.click(); await pic.click('#sorting button', 'Suggest'); await pic.until(async () => (await card('scan0042.pdf')).textContent.includes('Nordic Bank statement') || (await card('scan0042.pdf')).textContent.includes('Banks'), 'suggestion'); await pic.wait(600); for (const c of pic.all('.file')) if (!/scan0042/.test(c.dataset.path)) c.style.display = 'none'; document.querySelector('.scroll')?.scrollTo(0, 0); await pic.wait(300);", "pic.one('#sorting')", ["pic.one('#sorting button', 'Suggest')", "pic.all('.file').find(c => c.dataset.path.endsWith('scan0042.pdf')).querySelector('.where')", "pic.all('.file').find(c => c.dataset.path.endsWith('scan0042.pdf')).querySelectorAll('.to .field')[1]", "pic.all('.file').find(c => c.dataset.path.endsWith('scan0042.pdf')).querySelectorAll('.to .field')[2]", "pic.one('#sorting button', /Approve/)"]),
    'book': ('#sort', SORT + "await pic.until(async () => (await card('alice.epub')).textContent.includes('English literature'), 'subject'); await pic.wait(600); (await card('alice.epub')).scrollIntoView({ block: 'center' });", "pic.all('.file').find(c => c.dataset.path.endsWith('alice.epub'))", ["pic.all('.file').find(c => c.dataset.path.endsWith('alice.epub')).querySelector('.where')", "pic.all('.file').find(c => c.dataset.path.endsWith('alice.epub')).querySelectorAll('.to .field')[1]", "[...pic.all('.file').find(c => c.dataset.path.endsWith('alice.epub')).querySelectorAll('.to .field')].slice(2, 4)"]),
    'columns': ('#folders', OPEN + "for (const t of ['03 Resources', '31 Articles', 'Previews', 'Markdown.md']) await col(t); await pic.wait(900);", '', ["pic.all('.column')[2].querySelector('.entry')", "pic.one('.crumbs')", "pic.one('.preview')", "pic.one('.preview [data-edit]')", "pic.one('#show-hidden')"]),
    'tools': ('#folders', OPEN + "for (const t of ['02 Areas', '21 Health', 'Dental']) await col(t); await pic.wait(500);", "pic.one('#browse')", ["pic.all('.dir-tools button')[0]", "pic.all('.dir-tools button')[1]", "pic.all('.dir-tools button')[2]", "pic.all('.dir-tools button')[3]", "pic.all('.dir-tools button')[4]"]),
    'ask': ('#folders', OPEN + MODEL + "for (const t of ['02 Areas', '22 Money', 'Misc']) await col(t); await pic.click('#open-ask'); await pic.wait(600); pic.type(pic.one('#ask textarea'), 'Move the prescription scan and the water bill to the correct folders'); pic.one('#ask form').requestSubmit(); await pic.until(() => pic.one('#ask .plan'), 'plan'); await pic.wait(600); pic.type(pic.one('#ask textarea'), ''); document.activeElement.blur();", "pic.one('#folders-in')", ["pic.one('#ask form')", "pic.one('#ask .plan ul')", "pic.one('#ask .plan button', /^Move/)"]),
    'review': ('#folders', OPEN + "await pic.click('#open-organize'); await pic.until(() => pic.one('#org-body .job textarea'), 'suggestion'); await pic.wait(900); pic.one('#org-body .job textarea').scrollIntoView({ block: 'center' }); document.activeElement.blur();", WIN, ["pic.one('#org-scope')", "pic.one('#org-body .job .to')", "pic.one('#org-body .job .end button:last-child')", "pic.one('#org-do')"]),
    'twins': ('#folders', OPEN + "await pic.click('#open-organize'); await pic.click('[data-org=twins]'); await pic.until(() => pic.one('.twins'), 'duplicates'); await pic.wait(500); pic.one('.twins').scrollIntoView({ block: 'center' });", WIN, ["pic.one('.twins')", "pic.one('.twins .copy')", "pic.one('.twins button', /archive/)"]),
    'history': ('#folders', OPEN + "const H = await import('/js/home.js'); await H.moveAll([{ path: '03 Resources/38 Places/Portugal/Lisbon/Cafes.txt', to: '03 Resources/38 Places/Portugal/Cafes in Lisbon.txt' }]); await H.moveAll([{ path: '02 Areas/22 Money/Misc/water bill.txt', to: '02 Areas/22 Money/Bills/City Water/2026/2026-03 Water bill.txt' }]); await pic.click('#open-organize'); await pic.click('[data-org=past]'); await pic.until(() => pic.one('.past'), 'change'); pic.one('.past summary').click(); await pic.wait(500); document.activeElement.blur();", WIN, ["pic.one('dialog[open] input[type=search]')", "pic.one('.past')", "pic.one('.past button', 'Undo')"]),
    'habits': ('', "await pic.until(() => pic.one(`[data-tracker=sleep] .cell:not([data-level='0'])`), 'days'); document.querySelector(`[data-tracker=exercise] [data-day='" + BEFORE + "']`).click(); await pic.wait(700);", "pic.one('#trackers')", ["pic.one('#cells')", "pic.one('#grid-size')", "pic.all('.habit .run')[0]", "pic.one('#strip')", "pic.one('#stats')"]),
    'day': ('', review('day'), WIN, ["pic.one('#ring')", "pic.one('#slot-size')", "[pic.one('#slot-areas'), pic.one('#slot-what')]", "pic.one('#slot-add')", "pic.one('#graph ol')"]),
    'exercise': ('', review('exercise') + "await pic.click('.kinds button', 'Kettlebell'); await pic.wait(500);", WIN, ["pic.one('.kinds')", "pic.one('.plan')", "pic.one('.moves')", "pic.one('#weight, .weight')"]),
    'food': ('', review('diet'), WIN, ["pic.one('.eat')", "pic.one('.meal')", "pic.one('.meal .amount')", "pic.one('.water')", "pic.one('[data-habit=diet] .side').lastElementChild"]),
    'journal': ('', review('journal'), WIN, ["pic.all('[data-journal]')", "pic.one('[data-ideas]')", "pic.one('.earlier')"]),
    'library': ('library/', "await pic.until(() => pic.one('#now-strip') && pic.all('#shelf img, #shelf canvas, #shelf li, #shelf article').length > 4, 'books'); await pic.wait(1500);", '', ["pic.one('#home-now')", "pic.one('#read-today')", "pic.one('#status')", "pic.one('#folder')", "pic.one('#shelf button, #shelf span', /^\\s*New\\s*$/)"]),
    'reader': ('library/', BOOK + "if (pic.one('#side')) document.querySelector('#b-side').click(); await pic.wait(1500);", '', ["[pic.one('#prev'), pic.one('#next')]", "pic.one('#b-toc')", "pic.one('#b-type')", "pic.one('#track')"]),
    'highlight': ('library/', BOOK + "if (!pic.one('#side')) document.querySelector('#b-side').click(); await pic.wait(900); await pic.select('A small boat crossed the river'); await pic.until(() => pic.one('#mark'), 'menu'); await pic.wait(400);", '', ["pic.one('#colors')", "[pic.one('#mark-note'), pic.one('#mark-copy') || pic.one('#mark-ask')]", "pic.one('#side')"]),
    'organize': ('library/', ORGANIZE % 'review' + "await pic.click('#org-body button', 'Examine my books'); await pic.until(() => pic.one('#org-body .job', /Emma/), 'Emma'); await pic.wait(600); pic.one('#org-body .job', /Emma/).scrollIntoView({ block: 'center' });", WIN, ["pic.one('[data-org=review]')", "pic.one('#org-body .job', /Emma/)", "pic.one('#org-do')"]),
    'reading': ('library/', "await pic.until(() => pic.one('#now-strip'), 'books'); await pic.wait(800); pic.key('r'); await pic.until(() => pic.one('dialog[open]'), 'history'); await pic.wait(800);", WIN, ["pic.one('#time-body .heat')", "pic.one('#time-body .books')"]),
    'notes': ('library/#notes', NOTE + "await row('Start here'); await pic.click('#note-mode button[value=read]'); await pic.wait(700);", '', ["pic.one('#note-list')", "[pic.one('#note-newdir'), pic.one('#note-new')]", "pic.one('#note-read button, #note-read a', 'Budget ideas')", "pic.one('#note-mode')", "pic.one('#note-back')"]),
    'edit': ('library/#notes', NOTE + "await row('Start here'); await pic.click('#note-mode button[value=edit]'); await pic.wait(500); const a = document.querySelector('#note-area'); a.focus(); a.value = a.value.replace('\\n\\n- [ ]', '\\n\\nSee also [[Bud\\n\\n- [ ]'); const at = a.value.indexOf('[[Bud\\n') + 5; a.setSelectionRange(at, at); a.dispatchEvent(new Event('input', { bubbles: true })); await pic.until(() => pic.one('#note-links'), 'list'); await pic.wait(400);", "pic.one('#note-main')", ["pic.one('#note-tools')", "pic.one('#note-edit, #note-area')", "pic.one('#note-links')"]),
    'typewriter': ('library/#notes', NOTE + "await row('Report to print'); await pic.click('#note-type'); await pic.wait(1200); { const a = document.querySelector('#note-area'), at = a.value.indexOf('\\n', 300); a.focus(); a.setSelectionRange(at, at); a.dispatchEvent(new Event('input', { bubbles: true })); } await pic.wait(900);", '', ["pic.one('#note-edit, #note-area')", "pic.one('#note-type')"]),
    'refine': ('library/#notes', NOTE + "await row('Text to improve'); await pic.click('#note-ai'); await pic.wait(500); await pic.click('#refine .talk-tasks button'); await pic.until(() => pic.one('#refine-log ins')?.closest('.ai').querySelector('.row'), 'new text'); await pic.wait(600);", "pic.one('#notes-in')", ["pic.one('#refine .talk-tasks')", "pic.one('#refine-log')", "pic.one('#refine-log .row button')", "pic.one('#refine-form')"]),
    'recipes': ('#recipes', "await pic.until(() => pic.one('#recipe-links li'), 'recipes'); await pic.wait(500);", "pic.one('#recipes')", ["pic.one('#recipe-side')", "pic.one('#recipe-servings')", "pic.one('#recipe-web')", "pic.one('.recipe-energy')", "pic.one('#recipe-text')", "pic.one('#recipe-eat')"]),
    'board': ('#career', "await pic.until(() => pic.one('.job-card'), 'cards'); await pic.wait(600); document.querySelectorAll('.toast').forEach(t => t.remove());", '', ["pic.one('#career-tabs')", "pic.one('#job-dates')", "pic.one('[data-column=interview] .job-card')", "pic.one('[data-column=end]')"]),
    'career': ('#career', "await pic.until(() => pic.one('.job-card', /Data analyst/), 'cards'); await pic.click('.job-card', /Data analyst/); await pic.until(() => pic.one('#job-files li'), 'documents'); await pic.wait(600); document.querySelectorAll('.toast').forEach(t => t.remove());", "pic.one('#career')", ["pic.one('#job-side')", "pic.one('#job-where')", "pic.one('#job-status')", "pic.one('#job-files')", "pic.one('#job-history')"]),
    'cv': ('#career', "await pic.until(() => pic.one('.job-card'), 'cards'); await pic.click('[data-view=cv]'); await pic.until(() => pic.one('#cv-open'), 'the CV'); await pic.wait(300); await pic.click('#cv-open'); await pic.until(() => pic.one('#cv-window .cv-sheet'), 'the page'); await pic.wait(600);", "pic.one('#cv-window')", ["pic.one('#cv-window .cv-side .choices')", "pic.one('#cv-window .cv-view')", "pic.one('#cv-print')"]),
    'ai': ('', MODEL + SETTINGS % 'AI' + "document.querySelector('#answers').closest('details').open = true; await (await import('/core/options.js')).saveOptions({ always: { agreedJournal: [{ to: 'Anthropic', more: false }], agreedNotes: [{ to: 'Anthropic', more: false }] } }); (await import('/core/consent.js')).drawAnswers(document.querySelector('#answers')); await pic.wait(500);", WIN, ["pic.one('#ai-model')", "pic.one('#ai-goes')", "pic.one('#answers')"]),
    'consent': ('', "await pic.wait(800); const { permit } = await import('/core/consent.js'); permit({ cloud: 'claude', id: 'Claude', base: 'https://api.anthropic.com' }, 'agreedJournal', 'your journal', 'your journal of this day and of the last 7 days that have an entry.'); await pic.until(() => pic.one('dialog[open]'), 'question'); await pic.wait(500);", WIN, ["[pic.one('dialog[open] h2'), pic.one('dialog[open] p')]", "pic.one('dialog[open] button', 'Allow one time')", "pic.one('dialog[open] button', 'Always allow')"]),
    'customize': ('', "await pic.wait(500);" + SETTINGS % 'Home' + "await pic.click('[data-page=home] summary', 'Panels'); await pic.wait(700);", WIN, ["pic.one('.settings-nav [data-part=home]')", "pic.one('#home-panels .pick-grip')", "pic.one('#home-panels .switch')"]),
    'settings': ('', "await pic.wait(500);" + SETTINGS % 'Appearance' + "await pic.click('#settings [data-set=motion] [value=on]'); await pic.wait(900);", WIN, ["pic.one('.settings-nav')", "pic.one('#settings [data-set=theme]')", "pic.one('#settings [data-set=motion]')"]),
    'help': ('', "await pic.wait(500);" + SETTINGS % 'Help' + "pic.type(document.querySelector('#keys-find'), 'time block'); await pic.wait(400);", WIN, ["pic.one('#keys-find')", "pic.one('#guide')", "pic.one('#guide button')"]),
}

class Files(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, sandbox, **k):
        self.sandbox = sandbox
        super().__init__(*a, directory=str(ROOT), **k)

    def translate_path(self, path):
        clean = urllib.parse.unquote(urllib.parse.urlsplit(path).path)
        if clean.startswith('/sandbox/') and '..' not in clean:
            return str(Path(self.sandbox) / clean[9:])
        return super().translate_path(path)

    def log_message(self, *a): pass


class Chrome:
    def __init__(self, base):
        self.base, self.dir, self.n, self.rest, self.session = base, tempfile.mkdtemp(), 0, b'', None
        r1, self.w = os.pipe()
        self.r, w2 = os.pipe()
        self.p = subprocess.Popen(['bash', '-c', f'exec "$0" "$@" 3<&{r1} 4>&{w2}', CHROME, '--headless=new', '--remote-debugging-pipe', f'--user-data-dir={self.dir}', '--no-first-run', '--hide-scrollbars',
                                   '--disable-features=LocalNetworkAccessChecks', '--lang=en-US', 'about:blank'], pass_fds=(r1, w2), stderr=subprocess.DEVNULL)
        os.close(r1); os.close(w2)
        target = self('Target.createTarget', url='about:blank')['targetId']
        self.session = self('Target.attachToTarget', targetId=target, flatten=True)['sessionId']
        self('Page.enable')
        self('Emulation.setTimezoneOverride', timezoneId='UTC')
        self('Emulation.setEmulatedMedia', features=[{'name': 'prefers-color-scheme', 'value': 'light'}])
        self('Page.addScriptToEvaluateOnNewDocument', source=START)
        self.size(*SIZE)

    def __call__(self, method, **params):
        self.n += 1
        mine = self.n
        os.write(self.w, json.dumps({'id': mine, 'method': method, 'params': params, **({'sessionId': self.session} if self.session else {})}).encode() + b'\0')
        while True:
            while b'\0' not in self.rest:
                more = os.read(self.r, 1 << 20)
                if not more: raise RuntimeError('Chrome stopped.')
                self.rest += more
            one, self.rest = self.rest.split(b'\0', 1)
            got = json.loads(one)
            if got.get('id') == mine:
                if 'error' in got: raise RuntimeError(f'{method}: {got["error"]["message"]}')
                return got['result']

    def size(self, w, h): self('Emulation.setDeviceMetricsOverride', width=w, height=h, deviceScaleFactor=SHARP, mobile=False)

    def js(self, code):
        got = self('Runtime.evaluate', expression='(async()=>{' + code + '\n})()', awaitPromise=True, returnByValue=True)
        if 'exceptionDetails' in got: raise RuntimeError(got['exceptionDetails'].get('exception', {}).get('description', 'JavaScript error').split('\n')[0])
        return got['result'].get('value')

    def go(self, path):
        self('Page.navigate', url='about:blank')
        self('Page.navigate', url=self.base + path)
        for _ in range(200):
            time.sleep(.05)
            try:
                if self.js("return document.readyState === 'complete' && !!window.pic && location.href !== 'about:blank'"): break
            except RuntimeError: pass
        time.sleep(1.2)

    def close(self):
        self.p.terminate(); self.p.wait()
        shutil.rmtree(self.dir, ignore_errors=True)


def work(base, home, names, steps):
    """Makes some pictures in one Chrome. Gives {name: bytes} and the problems."""
    files = [p.relative_to(home).as_posix() for p in home.rglob('*') if p.is_file()]
    c, done, wrong = Chrome(base), {}, []
    try:
        c.go('')
        c.js(f"""const F = await import('/core/folders.js'), D = await import('/core/disk.js'), h = await (await navigator.storage.getDirectory()).getDirectoryHandle('My files', {{ create: true }});
          for (const f of {json.dumps(files)}) await D.write(h, f, await (await fetch('/sandbox/Test home/' + f.split('/').map(encodeURIComponent).join('/'))).blob());
          await F.createAll(h); await F.setHome(h); localStorage.libraryDevice = '0a1b2c3e';""")
        c.go('')
        c.js("document.querySelector('#settings [data-set=theme] [value=light]').click(); document.querySelector('#settings [data-set=motion] [value=off]').click(); await pic.wait(1500);")
        for name in names:
            page, act, area, places = SHOTS[name]
            try:
                if len(places) != steps[name]: raise RuntimeError(f'core/guide.js has {steps[name]} steps, and the picture has {len(places)} places')
                c.size(*SIZES.get(name, SIZE))
                c.go(page)
                c.js(act)
                clip = c.js(f"for (const t of pic.all('.toast')) t.remove(); await document.fonts.ready; await pic.wait(250); return pic.mark([{','.join(places)}], {area or 'null'})")
                if clip.get('lost'): raise RuntimeError(f'step {clip["lost"]} has no place')
                done[name] = shot(c, clip)
            except Exception as e:
                # With the variable SEE, the folder in it gets a picture of the page with the problem.
                if os.environ.get('SEE'): done[name + '-lost'] = shot(c, None)
                wrong.append(f'{name}: {e}')
    finally: c.close()
    return done, wrong


def shot(c, clip):
    how = {'clip': {**clip, 'scale': 1}} if clip else {}
    return base64.b64decode(c('Page.captureScreenshot', format='webp', quality=QUALITY, **how)['data'])


def main():
    guide = (ROOT / 'core/guide.js').read_text('utf-8')
    steps = {name: len(re.findall(r'^        \'', body, re.M)) for name, body in re.findall(r"^      \['([\w-]+)', '[^\n]*, \[\n(.*?)^      \]\],", guide, re.M | re.S)}
    if set(steps) != set(SHOTS): sys.exit(f'core/guide.js and this script have different pictures: {", ".join(sorted(set(steps) ^ set(SHOTS)))}')
    names = sys.argv[1:] or list(SHOTS)
    temp = Path(tempfile.mkdtemp())
    subprocess.run([sys.executable, str(ROOT / 'tools/sandbox.py'), str(temp)], check=True, env={**os.environ, 'SANDBOX_DAY': DAY}, stdout=subprocess.DEVNULL)
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Files, sandbox=temp))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        n = min(WORKERS, len(names))
        with ThreadPoolExecutor(n) as pool:
            parts = list(pool.map(lambda i: work(f'http://127.0.0.1:{server.server_port}/', temp / 'Test home', names[i::n], steps), range(n)))
    finally:
        server.shutdown()
        shutil.rmtree(temp, ignore_errors=True)
    OUT.mkdir(exist_ok=True)
    wrong = [w for _, bad in parts for w in bad]
    for done, _ in parts:
        for name, data in done.items(): ((Path(os.environ['SEE']) if name.endswith('-lost') else OUT) / f'{name}.webp').write_bytes(data)
    if not wrong:
        for old in OUT.glob('*.webp'):
            if old.stem not in SHOTS: old.unlink()
        marks = '\n'.join(f"  '{p.stem}': '{hashlib.sha256(p.read_bytes()).hexdigest()[:24]}'," for p in sorted(OUT.glob('*.webp')))
        (ROOT / 'core/pictures.js').write_text('// tools/pictures.py writes this file. The fingerprint of each picture tells the app when a picture is new.\nexport const PICTURES = {\n' + marks + '\n};\n', 'utf-8')
    print(f'{sum(len(d) for d, _ in parts)} pictures, {sum(p.stat().st_size for p in OUT.glob("*.webp")) // 1000} KB in guide/')
    if wrong: sys.exit('Problems:\n' + '\n'.join('  ' + w for w in wrong))


if __name__ == '__main__': main()
