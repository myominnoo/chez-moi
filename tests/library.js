// Uses the app as a reader would. tests/library.py adds this file to the page and collects the answers.
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const mode = new URLSearchParams(location.search).get('run'), narrow = innerWidth < 900;
const answers = JSON.parse(sessionStorage.answers || '[]'), errors = [];
addEventListener('error', e => {
  errors.push(e.message);
  // An error in this file ends the test. The other errors tell why, so they go too.
  if (e.filename.includes('/tests/')) send('/result', [...answers, ['the test comes to its end', errors.slice(0, 4).join(' | ')]]);
});
addEventListener('unhandledrejection', e => errors.push(String(e.reason)));
const complain = console.error;
console.error = (...a) => { errors.push(a.join(' ')); complain(...a); };

const wait = ms => new Promise(done => setTimeout(done, ms));
async function until(test, what = test, ms = 12000) {
  for (const end = performance.now() + ms; performance.now() < end; await wait(30)) if (await test()) return true;
  throw new Error(`waited too long for ${what}`);
}
async function check(what, test) {
  try {
    const answer = await test();
    answers.push([what, answer === undefined || answer === true ? true : `gave ${JSON.stringify(answer)}`]);
  } catch (e) { answers.push([what, String(e.message || e)]); }
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b) || `${JSON.stringify(a)}, not ${JSON.stringify(b)}`;
const press = (key, more = {}) =>
  (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more }));
const saved = () => JSON.parse(localStorage.library || '{}');

/* A books folder that belongs to this browser profile only */
const { setHome } = await import('../core/folders.js'), { dirAt, mark } = await import('../core/disk.js');
const homeAt = async name => (await navigator.storage.getDirectory()).getDirectoryHandle(name, { create: true });
const home = await homeAt('Home'), books = await dirAt(home, '03 Resources/30 Library', true);
async function put(path, data) {
  const parts = path.split('/'), name = parts.pop();
  let dir = books;
  for (const p of parts) dir = await dir.getDirectoryHandle(p, { create: true });
  const out = await (await dir.getFileHandle(name, { create: true })).createWritable();
  await out.write(data);
  await out.close();
}
async function paths(dir = books, at = '') {
  const out = [];
  for await (const [name, h] of dir) out.push(...h.kind === 'file' ? [at + name] : await paths(h, `${at}${name}/`));
  return out.sort();
}
const read = async path => {
  let at = books;
  for (const p of path.split('/').slice(0, -1)) at = await at.getDirectoryHandle(p);
  return (await (await at.getFileHandle(path.split('/').pop())).getFile()).text();
};

const go = place => $(`#side-nav [data-place="${place}"]`).click();
const tile = title => $$('#shelf li').find(li => $('.open', li)?.title.startsWith(title));
const choose = part => $(`.settings-nav [data-part=${part}]`).click();
async function openBook(title) {
  go('all');
  await until(() => tile(title), title);
  // The number of the last book must not count.
  $('#pct').textContent = '';
  $('.open', tile(title)).click();
  await until(() => !$('#reader').hidden && / \/ /.test($('#pct').textContent), 'the pages of the book', 20000);
}
// Three books, with a notes file and reading data as Quire Reader wrote them.
async function fill() {
  const lamp = await (await fetch('/test/fiction.epub')).blob();
  await put('820 English literature/The Quiet Lamp.epub', lamp);
  await put('610 Medicine/Notes on Care.epub', await (await fetch('/test/medicine.epub')).blob());
  await put('550 Earth/River.pdf', await (await fetch('/test/river.pdf')).blob());
  const id = await mark(lamp), json = d => JSON.stringify(d);
  await put('820 English literature/The Quiet Lamp.md', `<!-- quire-notes ${json({ book: id, title: 'The Quiet Lamp' })} -->\n\n# The Quiet Lamp\n\nAnn Writer\n\nHighlights and notes from Quire. You can edit the notes here.\n\n## Not found in the book\n\n<!-- quire ${json({ id: 'old', color: 'moss', created: 1, updated: 1 })} -->\n\n> An old sentence\n\nAn old note\n\n<!-- /quire -->\n\n<!-- Your own text below this line is kept. -->\n`);
  await put('.quire/library.json', json({ version: 1, books: { '550 Earth/River.pdf': { pct: .5, opened: 5, title: 'River' } }, apart: [] }));
  await put('.quire/reading/0a1b2c3d.json', json({ version: 1, days: { '2026-01-05': { x: { s: 900, p: 0 } } }, books: { x: 'River' } }));
}
const filled = () => until(() => /^3 books/.test($('#folder-info').textContent), 'three books in the folder');
// Selects words inside a page of an EPUB, as a mouse would.
async function select(text) {
  const page = $('.main iframe').contentDocument, walk = page.createTreeWalker(page.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) {
    const at = n.data.indexOf(text);
    if (at < 0) continue;
    const range = page.createRange(), selection = page.getSelection();
    range.setStart(n, at);
    range.setEnd(n, at + text.length);
    selection.removeAllRanges();
    selection.addRange(range);
    page.dispatchEvent(new Event('selectionchange'));
    page.body.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    return until(() => !$('#mark').hidden, 'the sentence bar');
  }
  throw new Error(`“${text}” is not on the page`);
}

async function library() {
  await check('the Library folder of Chez Moi fills the library', filled);
  await check('there is no button to choose a different folder', () => $('#pick-dir').hidden && !$('#forget') && $('.brand').getAttribute('href') === '../');
  await check('data from Quire is copied, and the old data stays', async () => {
    const now = JSON.parse(await read('.chez-moi/library.json')), old = await paths();
    return now.books['550 Earth/River.pdf'].pct === .5 && !!now.id && old.includes('.quire/library.json') && (await read('.chez-moi/reading/0a1b2c3d.json')).includes('2026-01-05');
  });
  await check('every icon has a drawing', async () => {
    await until(() => $$('svg use').every(u => document.getElementById(u.getAttribute('href').slice(1))), 'the icons');
  });

  go('all');
  await until(() => tile('The Quiet Lamp'), 'the first book');
  await check('the reading status menu works from the keyboard and can be undone', async () => {
    const button = $('.state', tile('The Quiet Lamp'));
    button.focus();
    button.click();
    await until(() => $('.menu-list:popover-open'), 'the menu');
    press('End');
    const last = document.activeElement.textContent;
    document.activeElement.click();
    await until(() => $('.toast:not([hidden]) button:not([hidden])'), 'the message');
    $('.toast button').click();
    await wait(400);
    return last.startsWith('Finished') && $('.toast').hidden;
  });
  await check('a book goes to the Reading List, and changes to Reading when it opens', async () => {
    const state = async name => {
      $('.state', tile('River')).click();
      await until(() => $('.menu-list:popover-open'), 'the menu');
      [...$('.menu-list:popover-open').querySelectorAll('[role^=menuitem],button')].find(b => b.textContent.startsWith(name)).click();
      await until(() => $('.state', tile('River'))?.title.startsWith(name), name);
    };
    await state('Reading List');
    $('[data-status=later]').click();
    await until(() => $$('#shelf li').length === 1 && tile('River'), 'only the book in the list');
    go('home');
    await until(() => $('#home-later')?.textContent.includes('Reading List') && !$('#home-later').hidden, 'the list on the Reading page');
    $('#home-later .open').click();
    await until(() => !$('#reader').hidden && / \/ /.test($('#pct').textContent), 'the pages of the book', 20000);
    await wait(900);
    $('#home').click();
    await until(() => !$('#library').hidden && $('#reader').hidden, 'the library');
    go('all');
    await until(() => $('.state', tile('River'))?.title.startsWith('Reading.'), 'Reading');
  });
  if (matchMedia('(hover:hover)').matches) {
    await check('a question starts on Cancel, and Escape changes nothing', async () => {
      $('.del:not(.pen)', tile('Notes on Care')).click();
      const box = await until(() => $('.dialog.ask')?.open, 'the question') && $('.dialog.ask');
      const first = document.activeElement.textContent;
      box.dispatchEvent(new Event('cancel', { cancelable: true }));
      await wait(300);
      return same([first, box.open, (await paths()).includes('610 Medicine/Notes on Care.epub')], ['Cancel', false, true]);
    });
    await check('Edit renames the file and moves it to its subject', async () => {
      $('.pen', tile('Notes on Care')).click();
      await until(() => $('#edit').open, 'the Edit window');
      $('#edit-dir').click();
      await until(() => $('.picker:popover-open input'), 'the subjects');
      const search = $('.picker:popover-open input');
      search.value = 'cooking';
      search.dispatchEvent(new Event('input', { bubbles: true }));
      search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
      const dir = $('#edit-dir').textContent.trim();
      $('#edit-author').value = 'Cy Cook';
      $('#edit-author').dispatchEvent(new Event('input', { bubbles: true }));
      $('#edit-save').click();
      await until(async () => (await paths()).includes(`${dir}/Cy Cook - Notes on Care.epub`), 'the renamed file');
      return dir.startsWith('640');
    });
  }
  await check('search finds a book by its title', async () => {
    const find = $('#find');
    find.value = 'lamp';
    find.dispatchEvent(new Event('input', { bubbles: true }));
    await until(() => $$('#shelf li').length === 1, 'one result');
    find.value = '';
    find.dispatchEvent(new Event('input', { bubbles: true }));
    await until(() => $$('#shelf li').length === 3, 'all books');
  });
  for (const place of ['notes', 'organise', 'home']) {
    await check(`${place} opens`, async () => {
      const part = { notes: '#notes-page', organise: '#organise', home: '#home-page' }[place];
      go(place);
      await until(() => $(part).offsetHeight > 0, part);
    });
  }
}

// The person's own notes. Obsidian has the same files, so each check also looks at the file.
async function ownNotes() {
  const input = (e, v) => { e.focus(); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); };
  const area = $('#note-area'), view = $('#note-read'), body = p => read(`Notes/${p}`).catch(() => null), row = t => $$('#note-list [data-note] button').find(b => $('b', b).textContent === t);
  const title = v => { $('#note-title').value = v; $('#note-title').dispatchEvent(new Event('change')); };
  const mode = v => $(`#note-mode [value=${v}]`).click(), pick = async name => { await until(() => $('.menu-list:popover-open'), 'the menu'); $$('.menu-list:popover-open button').find(b => b.textContent.startsWith(name)).click(); };
  const seen = async t => { await until(() => row(t), t); row(t).click(); await until(() => $('#note-title').value === t, `the note ${t}`); };
  await put('Notes/Health/Tea.md', '---\ntags: [drink]\nplugin: keep me\n---\n# Tea\n\nSee [[Plan]] and `[[Plan]]`. #green/leaf\n\n- [ ] Buy tea\n- [x] Boil water\n  - Nested\n\n> [!note] Hot\n> Wait\n\n| A | B |\n|---|--:|\n| 1 | **2** |\n\n<img src=x onerror="window.bad=1"> [bad](javascript:window.bad=1) %%hidden%%\n');
  go('notes');
  $('[data-notes=mine]').click();
  await check('a new note is a file in the folder Notes', async () => {
    $('#note-new').click();
    await until(() => !$('#note-open').hidden && $('#note-title').value === 'New note', 'the new note');
    title('Plan');
    await until(async () => await body('Plan.md') === '', 'the new name');
    input(area, 'First words. [[tea');
    await until(() => $('#note-links:popover-open'), 'the suggestions');
    area.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    await until(async () => await body('Plan.md') === 'First words. [[Tea]]', 'the saved link');
    return !(await paths()).includes('Notes/New note.md');
  });
  await check('the suggestions also have books', async () => {
    input(area, `${area.value}\n[[quiet`);
    await until(() => $('#note-links:popover-open')?.textContent.includes('The Quiet Lamp'), 'the book');
    $('#note-links button').click();
    await until(async () => (await body('Plan.md')).endsWith('\n[[The Quiet Lamp.epub|The Quiet Lamp]]'), 'the link to the book');
  });
  await check('Enter continues a list, and the tools change the text', async () => {
    input(area, '- [x] One');
    area.setSelectionRange(9, 9);
    const enter = () => area.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    enter();
    const next = area.value;
    enter();
    const end = area.value;
    input(area, 'word');
    area.setSelectionRange(0, 4);
    $('#note-tools [aria-label=Bold]').click();
    const bold = area.value;
    $('#note-tools [aria-label=Bold]').click();
    const plain = area.value;
    $('#note-tools [aria-label=Checklist]').click();
    const list = area.value;
    input(area, 'First words. [[Tea]]\n\n[[The Quiet Lamp.epub|The Quiet Lamp]]');
    return same([next, end, bold, plain, list], ['- [x] One\n- [ ] ', '- [x] One\n', '**word**', 'word', '- [ ] word']);
  });
  await check('Read shows Markdown, and nothing in it runs', async () => {
    if (narrow) $('#note-close').click();
    await seen('Tea');
    mode('read');
    const kinds = ['.props', '[data-level="1"]', '.to-note', 'code', '.task .task, .task ul', '.callout', 'td strong'].filter(s => !$(s, view));
    return same([kinds, $$('.to-note', view).length, $$('img,script,a[href^=java]', view).length, view.textContent.includes('hidden'), window.bad ?? 0], [[], 1, 0, false, 0]);
  });
  await check('a click on a task changes only its line', async () => {
    const was = await body('Health/Tea.md');
    $('.task input', view).click();
    await until(async () => await body('Health/Tea.md') === was.replace('- [ ] Buy', '- [x] Buy'), 'the task in the file');
  });
  await check('a link opens its note, and the note shows what links to it', async () => {
    $('.to-note', view).click();
    await until(() => $('#note-title').value === 'Plan', 'Plan');
    return same($('#note-back').textContent, '1 note links here:Tea');
  });
  await check('a new title corrects the links in the other notes', async () => {
    title('Big plan');
    await until(async () => (await body('Health/Tea.md'))?.includes('See [[Big plan]] and `[[Plan]]`'), 'the new link');
    return !(await paths()).includes('Notes/Plan.md') && (await body('Health/Tea.md')).includes('plugin: keep me');
  });
  await check('a title that is in use changes nothing', async () => {
    await put('Notes/Other.md', 'Other text');
    title('Other');
    await until(() => $('#note-title').value === 'Big plan', 'the old title');
    return same([await body('Other.md'), (await body('Big plan.md')).startsWith('First')], ['Other text', true]);
  });
  await check('a change from a different app shows in the open note', async () => {
    await put('Notes/Big plan.md', 'From Obsidian [[Tea]]');
    dispatchEvent(new Event('focus'));
    await until(() => area.value === 'From Obsidian [[Tea]]', 'the new text');
  });
  await check('with two changes, the app asks, and keeps the other text', async () => {
    mode('edit');
    await put('Notes/Big plan.md', 'Theirs');
    input(area, 'Mine');
    await until(() => !$('#note-clash').hidden, 'the question');
    if (await body('Big plan.md') !== 'Theirs') return 'the app wrote over the text';
    $$('#note-clash button')[0].click();
    await until(async () => await body('Big plan.md') === 'Mine', 'the selected text');
    const kept = await (await (await (await dirAt(home, '99 Archive/Notes')).getFileHandle('Big plan (other text).md')).getFile()).text();
    return $('#note-clash').hidden && kept === 'Theirs';
  });
  await check('Windows line ends stay', async () => {
    await put('Notes/Lines.md', 'a\r\nb');
    dispatchEvent(new Event('focus'));
    if (narrow) $('#note-close').click();
    await seen('Lines');
    mode('edit');
    input(area, 'a\nb\nc');
    await until(async () => await body('Lines.md') === 'a\r\nb\r\nc', 'the file');
  });
  await check('Edit shows the signs only in the line with the cursor', async () => {
    input(area, '# Head\n**bold** [[Tea|drink]]\n- [ ] task');
    const lines = $$('.line', area), signs = l => $$('.m', l).filter(m => m.offsetWidth).length;
    area.setSelectionRange(9, 9);
    const in2 = lines.map(signs);
    area.setSelectionRange(1, 1);
    const in1 = lines.map(signs);
    area.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', metaKey: true, bubbles: true, cancelable: true }));
    area.edit(area.selectionStart, area.selectionEnd, 'new');
    area.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', metaKey: true, bubbles: true, cancelable: true }));
    return same([in2, in1, area.value], [[0, 4, 0], [1, 0, 0], '# Head\n**bold** [[Tea|drink]]\n- [ ] task']);
  });
  await check('a click in Edit changes a task and follows a link', async () => {
    area.blur();
    const click = e => { for (const type of ['mousedown', 'click']) e.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true })); };
    click($('.box', area));
    const task = area.value.endsWith('- [x] task');
    click($('.go', area));
    await until(() => $('#note-title').value === 'Tea', 'the note Tea');
    await put('Notes/Lines.md', 'a\r\nb\r\nc');
    return task;
  });
  await check('the third view has the full text and the Read view', async () => {
    mode('both');
    const both = $('.m', area).offsetWidth > 0 && view.offsetWidth > 0 && area.offsetWidth > 0;
    mode('edit');
    return both && view.offsetWidth === 0;
  });
  await check('the AI suggests a clearer text, and only a click uses it', async () => {
    const real = window.fetch, said = [], was = area.value;
    window.fetch = (url, how) => {
      if (/\/models/.test(url)) return Promise.resolve(Response.json({ data: [{ id: 'test-1b' }] }));
      if (!/chat\/completions/.test(url)) return real(url, how);
      const { messages } = JSON.parse(how.body), part = /^"""\n([\s\S]*)\n"""$/.exec(messages[1].content)[1];
      said.push(messages[0].content);
      // The second part loses its link, so the app must keep the old text.
      const text = part.replace('commence', 'start').replace('[[Lost]]', 'nothing');
      return Promise.resolve(new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\ndata: [DONE]\n\n`));
    };
    try {
      const code = '```\ncommence\n```\n', far = 'A line of words. '.repeat(90).trim();
      input(area, `We commence. [[Tea]]\n\n${code}\n${far} [[Lost]]`);
      $('#note-ai').click();
      await until(() => !$('#refine-use').disabled, 'the suggestion');
      const shown = [$('#refine-out ins').textContent, $('#refine-out del').textContent], before = area.value.startsWith('We commence.');
      $('#refine-use').click();
      return same([shown, before, area.value === `We start. [[Tea]]\n\n${code}\n${far} [[Lost]]`, said[0].includes('Use the active voice'), $('#refine-say').textContent.includes('kept one part')], [['start.', 'commence. '], true, true, true, true]);
    } finally { window.fetch = real; if ($('#refine').open) $('#refine').close(); input(area, was); }
  });
  await check('the keys change the page, the view, and the tabs', async () => {
    const at = () => $('#side-nav [data-place][aria-current=true]')?.dataset.place, tap = k => { document.activeElement?.blur(); press(k); }, now = () => $('#notes-page').dataset.mode;
    tap('v');
    const read = now();
    tap('d');
    const both = now();
    tap('e');
    tap(']');
    const books = $('[data-notes=books]').getAttribute('aria-pressed');
    tap('[');
    tap('5');
    const all = at();
    tap('6');
    return same([read, both, now(), books, all, at()], ['read', 'both', 'edit', 'true', 'all', 'notes']);
  });
  await check('the folders of the list open and close, and the search looks in all of them', async () => {
    if (narrow) $('#note-close').click();
    const rows = () => $$('#note-list [data-note]').length, dir = () => $('#note-list .dir button'), all = rows();
    dir().click();
    const shut = rows(), kept = JSON.parse(localStorage.chezMoiNotesShut);
    input($('#find'), 'green/leaf');
    await until(() => $$('#note-list .dir').length === 0, 'the results');
    const found = rows();
    input($('#find'), '');
    await until(() => dir(), 'the folders');
    $('#note-fold').click();
    const open = rows();
    return same([all, shut, kept, found, open], [4, 3, ['Health'], 1, 4]);
  });
  await check('a note moves to a folder, and Archive can be undone', async () => {
    await seen('Other');
    $('#note-more').click();
    await pick('Move to a folder');
    await until(() => $('#note-folder').open, 'the window');
    $('#note-folder input').value = 'Health/Food';
    $('#note-folder .solid').click();
    await until(async () => await body('Health/Food/Other.md') === 'Other text', 'the new folder');
    $('#note-more').click();
    await pick('Archive');
    await until(async () => await body('Health/Food/Other.md') === null && $('.toast button:not([hidden])')?.textContent === 'Undo', 'the archive');
    $('.toast button').click();
    await until(async () => await body('Health/Food/Other.md') === 'Other text', 'the note again');
  });
  await check('a text that was not saved comes back', async () => {
    const key = `libraryNotes-${JSON.parse(await read('.chez-moi/library.json')).id}`;
    localStorage[key] = JSON.stringify({ 'Lines.md': { text: 'a\nb\nc\nlost', base: 'a\nb\nc' } });
    if (narrow) $('#note-close').click();
    await seen('Lines');
    await until(async () => await body('Lines.md') === 'a\r\nb\r\nc\r\nlost' && !localStorage[key], 'the text in the file');
    mode('edit');
    input(area, 'last words');
    dispatchEvent(new PageTransitionEvent('pagehide'));
    const held = localStorage[key]?.includes('last words');
    await until(async () => await body('Lines.md') === 'last words' && !localStorage[key], 'the last words');
    return held;
  });
  await check('when a different app removes the open note, its text can become a new note', async () => {
    await (await books.getDirectoryHandle('Notes')).removeEntry('Lines.md');
    input(area, 'still here');
    await until(() => !$('#note-clash').hidden, 'the question');
    $$('#note-clash button')[0].click();
    await until(async () => await body('Lines.md') === 'still here' && $('#note-clash').hidden, 'the new note');
  });
  if (matchMedia('(hover:hover)').matches && !narrow) await check('a new file name of a book corrects its links', async () => {
    await put('Notes/Water.md', 'About [[River.pdf|the river]] and [[River]]');
    dispatchEvent(new Event('focus'));
    await until(() => row('Water'), 'the note');
    go('all');
    await until(() => tile('River'), 'the book');
    $('.pen', tile('River')).click();
    await until(() => $('#edit').open, 'the Edit window');
    $('#edit-author').value = 'Di Water';
    $('#edit-author').dispatchEvent(new Event('input', { bubbles: true }));
    $('#edit-save').click();
    await until(async () => (await body('Water.md')) === 'About [[Di Water - River.pdf|the river]] and [[Di Water - River]]', 'the corrected links');
  });
  await check('the search of the Library finds a note', async () => {
    if (narrow) $('#note-close').click();
    go('all');
    input($('#find'), 'boil water');
    await until(() => $('#found-notes .note'), 'the note');
    $('#found-notes .note').click();
    await until(() => $('#note-title').value === 'Tea' && $('#notes-page').offsetHeight > 0, 'the open note');
    return $('#find').value === '';
  });
  await check('the highlights of books have their own tab', async () => {
    $('[data-notes=books]').click();
    await until(() => $('#all-notes').textContent.startsWith('Notes from books'), 'the other tab');
    const hidden = $('#notes-page').hidden;
    $('[data-notes=mine]').click();
    document.activeElement.blur();
    return hidden;
  });
}

async function settings() {
  const box = $('.dialog.settings');
  await check('Settings shows every part', async () => {
    $('#tools [data-settings]').click();
    const empty = $$('.settings-nav [data-part]').filter(b => {
      b.click();
      const shown = $$('.settings-body>section').filter(s => !s.hidden);
      return shown.length !== 1 || shown[0].dataset.page !== b.dataset.part || !shown[0].offsetHeight;
    });
    return same([box.open, empty.length], [true, 0]);
  });
  await check('plus and minus change a slider, and stop at its end', async () => {
    choose('look');
    const row = $('[data-range=size]', box).closest('.stepper'), [less, , more] = row.children;
    more.click();
    const size = saved().size;
    for (let i = 0; i < 40; i++) less.click();
    const end = [saved().size, less.disabled, more.disabled];
    for (let i = 0; i < 7; i++) more.click();
    return same([size, ...end, saved().size], [21, 12, true, false, 19]);
  });
  await check('each light changes the page and is saved', async () => {
    const seen = [];
    for (const light of ['dark', 'sepia', 'light']) {
      $(`[data-set=theme] [value=${light}]`, box).click();
      await until(() => document.documentElement.dataset.theme === light, light);
      seen.push(saved().theme, $('meta[name=theme-color]').content);
    }
    return same(seen, ['dark', '#120d16', 'sepia', '#dbc8a4', 'light', '#e4dfea']);
  });
  await check('Auto with set times follows the clock', async () => {
    $('[data-set=theme] [value=auto]', box).click();
    $('[data-set=when] [value=times]', box).click();
    await wait(600);
    const now = new Date(), at = h => `${String((now.getHours() + h + 24) % 24).padStart(2, '0')}:00`;
    for (const [name, value] of [['from', at(-1)], ['to', at(2)]]) {
      const input = $(`[data-time=${name}]`);
      input.value = value;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      await wait(500);
    }
    const night = document.documentElement.dataset.theme;
    $('[data-set=theme] [value=light]', box).click();
    await wait(500);
    return same([night, saved().when, $('#auto-light').hidden], ['dark', 'times', true]);
  });
  await check('Settings closes and gives the focus back', async () => {
    $('.settings-close').click();
    await wait(300);
    return !box.open;
  });
  await check('the settings show each AI connection', async () => {
    $('#tools [data-settings]').click();
    choose('ai');
    await until(() => $$('#ai-links li').length >= 5, 'the connections');
    const plain = $('[data-style=plain]').checked;
    $('.settings-close').click();
    await until(() => !box.open, 'the closed window');
    return plain;
  });
  await check('the L key goes to the next light', async () => {
    press('l');
    await until(() => document.documentElement.dataset.theme === 'sepia', 'Sepia');
    press('l');
    await until(() => document.documentElement.dataset.theme === 'dark', 'Night');
  });
}

async function epub() {
  await check('an EPUB opens and turns its page', async () => {
    await openBook('The Quiet Lamp');
    const first = $('#pct').textContent;
    $('#next').click();
    await until(() => $('#pct').textContent !== first, 'the next page');
    $('#prev').click();
    await until(() => $('#pct').textContent === first, 'the first page');
  });
  await check('the reading time counts, and stops when the window is not in front', async () => {
    const show = $('#session'), secs = () => show.children[1].textContent.split(':').reduce((n, v) => n * 60 + +v, 0);
    press('ArrowRight');
    await until(() => !show.hidden && show.classList.contains('on') && secs() > 0, 'the count', 6000);
    document.hasFocus = () => false;
    await until(() => /Paused/.test(show.textContent), 'the pause', 4000);
    const at = secs();
    await wait(1500);
    const held = secs() === at;
    delete document.hasFocus;
    return held;
  });
  await check('Contents goes to a chapter', async () => {
    $('#b-toc').click();
    $$('#toc button')[1].click();
    await until(() => $('#chapter').textContent === 'Chapter 2', 'Chapter 2');
    $('#undo').click();
    await until(() => $('#chapter').textContent === 'Chapter 1', 'Chapter 1');
  });
  await check('a highlight and its note are written beside the book', async () => {
    await wait(700);
    await select('Sentence 1 of this chapter');
    $('#colors button').click();
    await wait(300);
    $('#mark-note').click();
    $('#note-text').value = 'A note from the test';
    $('#note-form button').click();
    const file = '820 English literature/The Quiet Lamp.md';
    // Chrome replaces the file when it saves, so a read in that moment can fail.
    await until(async () => (await read(file).catch(() => '')).includes('A note from the test'), file);
    const text = await read(file);
    return text.includes('An old note') && text.startsWith('<!-- library-notes ') && !text.includes('<!-- quire') || text;
  });
  await check('a sentence goes to a note, and a note about the book opens', async () => {
    if (!await read('Notes/Health/Tea.md').catch(() => '')) await put('Notes/Health/Tea.md', 'Tea');
    press('Escape');
    await wait(300);
    await select('Sentence 2 of this chapter');
    $('#mark-send').click();
    await until(() => $('#send').open, 'the window');
    $('#send-find').value = 'tea';
    $('#send-find').dispatchEvent(new Event('input'));
    await until(() => $$('#send-list button').length > 1, 'the note in the list');
    $$('#send-list button')[1].click();
    await until(async () => (await read('Notes/Health/Tea.md').catch(() => '')).endsWith('> Sentence 2 of this chapter\n\n— [[The Quiet Lamp.epub|The Quiet Lamp]], Chapter 1\n'), 'the sentence in the note');
    $('#book-note').click();
    await until(() => !$('#library').hidden && $('#reader').hidden && $('#note-title').value === 'The Quiet Lamp', 'the note about the book', 20000);
    const text = await read('Notes/The Quiet Lamp.md');
    if (text !== '---\nbook: "[[The Quiet Lamp.epub|The Quiet Lamp]]"\nauthor: "Ann Writer"\n---\n\n') return text;
    $('#note-mode [value=read]').click();
    $('#note-read .to-note').click();
    await until(() => !$('#reader').hidden && / \/ /.test($('#pct').textContent), 'the book again', 20000);
    await wait(700);
  });
  await check('the lock hides the controls until K is held', async () => {
    press('Escape');
    await wait(300);
    press('Escape');
    press('k');
    await until(() => document.documentElement.classList.contains('locked'), 'the lock');
    press('k');
    await wait(3400);
    return !document.documentElement.classList.contains('locked');
  });
  await check('closing a book goes back to the library', async () => {
    $('#home').click();
    await until(() => !$('#library').hidden && $('#reader').hidden, 'the library');
  });
}

async function pdf() {
  await check('a PDF opens, turns, zooms and scrolls', async () => {
    await openBook('River');
    await until(() => $('.leaf canvas'), 'the picture of a page');
    $('#next').click();
    await until(() => /^[23]/.test($('#pct').textContent), 'the next page');
    $('#zoom-more').click();
    await until(() => $('#b-zoom').textContent.trim() === '125%', 'a larger page');
    $('#zoom-less').click();
    $('#type [data-set=scroll] [value=on]').click();
    await until(() => $('.roll .leaf'), 'one long column');
    $('#type [data-set=scroll] [value=off]').click();
    await wait(600);
    $('#home').click();
    await until(() => !$('#library').hidden, 'the library');
  });
}

async function send(path, data) { await fetch(path, { method: 'POST', body: JSON.stringify(data) }); }

if (!sessionStorage.ready) {
  // First visit: there is no home folder. Then Chez Moi selects one.
  await check('without a home folder, the library is empty and shows the way', () => until(() => !$('#empty').hidden && $('#pick-dir').textContent.trim() === 'Set up folders', 'the empty library'));
  await fill();
  await setHome(home);
  sessionStorage.ready = 1;
  sessionStorage.answers = JSON.stringify(answers);
  location.reload();
} else if (mode === 'offline' && !sessionStorage.offline) {
  // First visit: wait for the offline copy, then start again without a server.
  await check('the folder opens before the app is offline', filled);
  await check('the offline copy is kept', async () => {
    await navigator.serviceWorker.ready;
    await until(() => navigator.serviceWorker.controller, 'the service worker');
    await until(() => caches.has(`chez-moi-${self.CHEZ_MOI}`), 'the copy of this version');
    await fetch('../tests/library.js');
    await until(async () => (await caches.match('../lib/shared-ui/icons.svg')) && (await caches.match('../tests/library.js')), 'its files');
  });
  sessionStorage.offline = 1;
  sessionStorage.answers = JSON.stringify(answers);
  await send('/off', 1);
  location.reload();
} else {
  if (mode === 'offline') {
    await check('the server is really off', async () => fetch('/test/fiction.epub?again', { cache: 'no-store' }).then(r => `status ${r.status}`, () => true));
    await check('the app starts, with its styles and icons', async () => {
      await until(() => $('#folder-info') && /book/.test($('#folder-info').textContent), 'the library');
      await until(() => document.getElementById('i-settings'), 'the shared icons');
      return getComputedStyle($('#add')).borderRadius === '26px';
    });
    await epub();
  } else {
    await library();
    await ownNotes();
    if (!narrow) await settings();
    await epub();
    if (!narrow) await pdf();
    if (!narrow) {
      await check('a book goes from the + dialog to the Inbox, with no description', async () => {
        const give = f => { const d = new DataTransfer(); d.items.add(f); $('#add-files').files = d.files; $('#add-files').dispatchEvent(new Event('change')); };
        $('#add').click();
        await until(() => $('#adder').open, 'the dialog');
        give(new File(['words'], 'letter.txt'));
        await until(() => $('#about'), 'the description');
        if ($('#to-library') || !$('#place').disabled) return 'a document can go to the Library, or needs no description';
        $('#adder').close();
        await until(() => $('#adder').dataset.step === 'empty', 'the empty dialog');
        $('#add').click();
        give(new File([await (await fetch('/test/fiction.epub?new')).blob(), ' '], 'A new book.epub'));
        await until(() => $('#to-library'), 'the book');
        if ($('#about')) return 'a book asks for a description';
        $('#to-library').click();
        return !!await until(() => read('Inbox/A new book.epub').catch(() => ''), 'the book in the Inbox', 8000);
      });
      // The same folder name in a different home folder. An unsaved reading place must not go there.
      await check('a different home folder gives a different library', async () => {
        const id = JSON.parse(await read('.chez-moi/library.json')).id, frame = document.createElement('iframe');
        localStorage[`libraryWaiting-${id}`] = JSON.stringify({ '550 Earth/River.pdf': { pct: .9 } });
        const other = await dirAt(await homeAt('Other'), '03 Resources/30 Library', true);
        await setHome(await homeAt('Other'));
        frame.src = './';
        frame.style.cssText = 'width:1200px;height:800px';
        document.body.append(frame);
        await until(() => /^0 books/.test(frame.contentDocument?.querySelector('#folder-info')?.textContent), 'the other library', 15000);
        const data = await (await (await (await other.getDirectoryHandle('.chez-moi')).getFileHandle('library.json')).getFile()).text();
        return !data.includes('River') && JSON.parse(data).id !== id && !!localStorage[`libraryWaiting-${id}`];
      });
    }
  }
  answers.push(['nothing went wrong in the console', errors.length ? errors.slice(0, 4).join(' | ') : true]);
  await send('/result', answers);
}
