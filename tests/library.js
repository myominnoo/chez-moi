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

// If the time ends, tests/library.py tells the first checks that failed, the last check, and the last step that waited for something.
let step = '';
setInterval(() => send('/at', `${answers.at(-1)?.[0] || ''}. The last step: ${step}.${answers.filter(a => a[1] !== true).slice(0, 3).map(a => ` Failed before: ${a.join(': ')}.`).join('')}`).catch(() => {}), 3000);
const wait = ms => new Promise(done => setTimeout(done, ms));
async function until(test, what = test, ms = 12000) {
  step = String(what);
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
// In this file, “Notes/…” is the folder of the notes, and all other paths are in the Library.
const placeOf = parts => parts[0] === 'Notes' ? ['04 Notes', ...parts.slice(1)] : ['03 Resources', '30 Library', ...parts];
async function put(path, data) {
  const parts = path.split('/'), name = parts.pop();
  let dir = home;
  for (const p of placeOf(parts)) dir = await dir.getDirectoryHandle(p, { create: true });
  const out = await (await dir.getFileHandle(name, { create: true })).createWritable();
  await out.write(data);
  await out.close();
}
async function paths(dir = books, at = '') {
  const out = dir === books ? await paths(await dirAt(home, '04 Notes', true), 'Notes/') : [];
  for await (const [name, h] of dir) out.push(...h.kind === 'file' ? [at + name] : await paths(h, `${at}${name}/`));
  return out.sort();
}
const read = async path => {
  // The data of the Library is in the data folder at the top of the home folder.
  let at = /^(\.chez-moi|00 Inbox|Notes)\//.test(path) ? home : books;
  path = path.replace(/^\.chez-moi\//, '.chez-moi/library/').replace(/^Notes\//, '04 Notes/');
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
  await put('.quire/library.json', json({ version: 1, books: { '550 Earth/River.pdf': { pct: .5, opened: 5, title: 'River' }, 'Archive/610 Medicine/Old.pdf': { pct: .7, title: 'Old' } }, apart: [] }));
  // An archive in the Library folder, as an older version made it. One name is also in the root archive.
  await put('Archive/610 Medicine/Old.pdf', 'old');
  await put('Archive/Plain.epub', 'plain');
  const there = await (await (await dirAt(home, '99 Archive/Library/610 Medicine', true)).getFileHandle('Old.pdf', { create: true })).createWritable();
  await there.write('a different file');
  await there.close();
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
  const inArchive = async path => { try { return await (await (await (await dirAt(home, `99 Archive/Library/${path}`.split('/').slice(0, -1).join('/'))).getFileHandle(path.split('/').pop())).getFile()).text(); } catch { return null; } };
  await check('an old archive in the Library goes to the root archive, and no file is lost', async () => {
    await until(async () => !(await paths()).some(p => p.startsWith('Archive/')), 'the empty Library archive');
    let dir = true;
    try { await books.getDirectoryHandle('Archive'); } catch { dir = false; }
    const now = JSON.parse(await read('.chez-moi/library.json')).books;
    return same([dir, await inArchive('610 Medicine/Old.pdf'), await inArchive('610 Medicine/Old (2).pdf'), await inArchive('Plain.epub'), now['Archive/610 Medicine/Old (2).pdf']?.pct, 'Archive/610 Medicine/Old.pdf' in now], [false, 'a different file', 'old', 'plain', .7, false]);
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
    if ($('#now-strip').offsetHeight) return 'the reading cards show above a choice of books';
    $('.open', tile('River')).click();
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
  await check('the current book and the time of today are above all the books', async () => {
    go('all');
    await until(() => $('#home-now h3')?.textContent === 'River' && $('#read-today .dial'), 'the two cards');
    return $('#now-strip').offsetHeight > 0 && $('#now-strip').offsetHeight < innerHeight * .6 && $$('#shelf li').length === 3;
  });
  await check('the reading history opens in a large window', async () => {
    $('#open-reading').click();
    await until(() => $('#reading .heat'), 'the days');
    const box = $('#reading'), wide = box.offsetWidth, tall = box.offsetHeight, inside = $('.cells').getBoundingClientRect().right <= box.getBoundingClientRect().right;
    $('#reading [data-shut]').click();
    $('#open-organize').click();
    await until(() => $('#organize').open && $('#org-body').childNodes.length, 'Organize');
    const same2 = [$('#organize').offsetWidth, $('#organize').offsetHeight];
    press(']');
    await until(() => $('[data-org=twins]').getAttribute('aria-pressed') === 'true', 'the next tab');
    $('#organize').click();
    return same([inside, same2, $('#organize').open, $('#reading').open], [true, [wide, tall], false, false]);
  });
  await check('Organize opens with the scope of the page, and Notes has its own review', async () => {
    go('notes');
    await until(() => !$('#notes-page').hidden, 'Notes');
    await put('Notes/Untitled 9.md', '# A title from the text\n\nWords.');
    $('#open-organize').click();
    $('[data-org=review]').click();
    const row = () => $$('#org-body .job').find(j => j.dataset.id.endsWith('Untitled 9.md'));
    await until(row, 'the note without a title');
    const scope = () => $('#org-scope [aria-pressed=true]').textContent, first = scope(), title = $('textarea', row()).value;
    $$('#org-body .job input[type=checkbox]').forEach(b => { if (b.checked !== row().contains(b)) b.click(); });
    $('#org-do').click();
    await until(() => read('Notes/A title from the text.md').catch(() => ''), 'the new title');
    await until(() => !row() && !$('#org-bar.busy'), 'the list without the note');
    $('#organize').close();
    go('all');
    $('#open-organize').click();
    await until(() => scope() === 'Library', 'the scope Library');
    await (await dirAt(home, '04 Notes')).removeEntry('A title from the text.md');
    const dewey = await until(() => $('#org-body').textContent.includes('Dewey'), 'the rules of the books');
    $('#organize').close();
    return same([first, title, dewey], ['Notes', 'A title from the text', true]);
  });
  await check('Archive moves a book to the root archive, and Restore puts it back', async () => {
    go('all');
    // An earlier test gave this book a different name. The old file can be there for a short time after the new one.
    const mine = async () => (await paths()).filter(p => p.endsWith('Notes on Care.epub'));
    await until(async () => (await mine()).length === 1, 'only one file of the book');
    const [at] = await mine();
    await until(() => $('[aria-label^="Archive Notes on Care"]'), 'the Archive button');
    $('[aria-label^="Archive Notes on Care"]').click();
    await until(() => $('dialog.ask[open]'), 'the question');
    $$('dialog.ask[open] button').find(b => b.textContent.trim() === 'Archive').click();
    // The job before this one can continue for a short time. The app must not lose the command.
    await until(async () => await inArchive(at) !== null, 'the book in the root archive');
    const gone = !(await paths()).some(p => p.endsWith('Notes on Care.epub'));
    await until(() => !tile('Notes on Care'), 'the shelf without the book');
    $('#open-organize').click();
    await until(() => $('#organize').open && $('[data-org=archived]'), 'Organize');
    $('[data-org=archived]').click();
    const row = () => $$('#org-body .job').find(j => j.dataset.id === `99 Archive/Library/${at}`);
    await until(row, 'the archived book');
    const count = $$('#org-body .job').length;
    $('[data-org=past]').click();
    await until(() => $('#org-body details summary'), 'the history');
    $('#org-body details summary').click();
    await until(() => $('#org-body').textContent.includes(`99 Archive/Library/${at}`), 'the true path');
    $('[data-org=archived]').click();
    await until(row, 'the archived book again');
    $$('button', row()).find(b => b.textContent.includes('Restore')).click();
    await until(async () => (await paths()).includes(at), 'the old place');
    await until(() => !row(), 'the list');
    $('#organize').close();
    await until(() => tile('Notes on Care'), 'the shelf');
    return same([gone, count], [true, 4]);
  });
  await check('Notes is a page of its own, and the address has it', async () => {
    go('notes');
    await until(() => $('#notes-page').offsetHeight > 0, 'the page');
    const at = location.hash, name = document.title;
    location.hash = '';
    await until(() => $('#shelf').offsetHeight > 0, 'the books');
    location.hash = 'notes';
    await until(() => $('#notes-page').offsetHeight > 0, 'the page again');
    return same([at, name, $('#status').offsetWidth], ['#notes', 'Notes · Chez Moi', 0]);
  });
}

// The person's own notes. Obsidian has the same files, so each check also looks at the file.
async function ownNotes() {
  const input = (e, v) => { e.focus(); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); };
  const area = $('#note-area'), view = $('#note-read'), body = p => read(`Notes/${p}`).catch(() => null), row = t => $$('#note-list [data-note]>button:first-child').find(b => $('b', b).textContent === t);
  const title = v => { $('#note-title').value = v; $('#note-title').dispatchEvent(new Event('change')); };
  const mode = v => $(`#note-mode [value=${v}]`).click();
  const seen = async t => { await until(() => row(t), t); row(t).click(); await until(() => $('#note-title').value === t && !$('#note-open').hidden && row(t)?.getAttribute('aria-current') === 'true', `the note ${t}`); };
  await put('Notes/Health/Tea.md', '---\ntags: [drink]\nplugin: keep me\n---\n# Tea\n\nSee [[Plan]] and `[[Plan]]`. #green/leaf\n\n- [ ] Buy tea\n- [x] Boil water\n  - Nested\n\n> [!note] Hot\n> Wait\n\n| A | B |\n|---|--:|\n| 1 | **2** |\n\n<img src=x onerror="window.bad=1"> [bad](javascript:window.bad=1) %%hidden%%\n');
  // The list is read again when the page opens.
  go('all');
  await wait(100);
  go('notes');
  await check('a new note is a file in the folder Notes', async () => {
    const top = $('#note-pick').getBoundingClientRect(), side = $('#note-side').getBoundingClientRect();
    if (top.bottom > side.top || !top.width || $('#note-side').contains($('#note-new'))) return `The buttons are not above the list: ${top.bottom} ${side.top}`;
    $('#note-new').click();
    await until(() => !$('#note-open').hidden && $('#note-title').value === 'New note', 'the new note');
    // The motion of the covers must not touch the page of the notes, which also has the class “open”.
    if (getComputedStyle($('#notes-page')).transitionProperty.includes('transform')) return 'The page of the notes has the motion of a cover';
    title('Plan');
    await until(async () => await body('Plan.md') === '', 'the new name');
    input(area, 'First words. [[tea');
    await until(() => $('#note-links:popover-open'), 'the suggestions');
    area.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    await until(async () => await body('Plan.md') === 'First words. [[Tea]]', 'the saved link');
    return !(await paths()).includes('Notes/New note.md');
  });
  await check('New note always makes a new note, and a row can put a note in the Archive', async () => {
    const files = async () => (await paths()).filter(p => /^Notes\/New note/.test(p)).sort().join(), fresh = async want => { $('#note-new').click(); await until(() => title() === want && document.activeElement === $('#note-title'), want); };
    const title = () => $('#note-title').value, bin = n => $$('#note-list [data-note]').find(l => l.dataset.note.endsWith(n)).querySelector('.plus');
    await fresh('New note');
    input(area, 'Text');
    await fresh('New note (2)');
    // The open note is empty, and it is one of the new notes. The button still makes one more.
    await fresh('New note (3)');
    const three = await files(), kept = await body('New note.md');
    // A note that is not open goes away, and the open one stays.
    bin('New note (2).md').click();
    await until(async () => await body('New note (2).md') === null, 'the Archive');
    const open = title();
    await until(() => $('.toast').textContent.includes('“New note (2)” is in the Archive'), 'the message');
    $('.toast button').click();
    await until(async () => await body('New note (2).md') === '', 'Undo');
    const back = title();
    for (const p of ['New note.md', 'New note (2).md', 'New note (3).md']) { await until(() => bin(p), p); bin(p).click(); await until(async () => await body(p) === null, 'the Archive'); }
    await until(() => $('#note-open').hidden, 'no open note');
    await seen('Plan');
    return same([three, kept, open, back], ['Notes/New note (2).md,Notes/New note (3).md,Notes/New note.md', 'Text', 'New note (3)', 'New note (3)']);
  });
  await check('the tools write lists, a heading, a link, a footnote, and a table', async () => {
    const was = area.value, tool = name => $(`#note-tools [aria-label="${name}"]`), use = (text, name, from = 0, to = text.length) => { input(area, text); area.setSelectionRange(from, to); tool(name).click(); return area.value; };
    mode('edit');
    try {
      const got = [use('a\nb', 'Numbered list'), use('1. a\n2. b', 'Numbered list'), use('1. a', 'Checklist'), use('a', 'Strikethrough'), use('a', 'Highlight'), use('a', 'Link to a web page'), use('https://a.example/', 'Link to a web page'), use('a b', 'Footnote', 1, 1), use('a[^1]\n\n[^1]: x', 'Footnote', 5, 5), use('a', 'Line between two parts'), use('a', 'Table').split('\n').length];
      tool('Undo').click();
      const undone = area.value;
      tool('Heading').click();
      await until(() => $$('[role=menu] button').length === 4, 'the levels');
      $$('[role=menu] button')[2].click();
      input(area, 'One[^b] and [^c].\n\n[^b]: The **text**\n');
      const typed = $$('#note-area sup').length, third = undone;
      mode('read');
      const read = [$$('#note-read sup button').map(b => b.textContent).join(), $('#note-read .footnotes li').textContent, $('#note-read .footnotes strong')?.textContent, $('#note-read').textContent.includes('[^c]')];
      mode('edit');
      return same([got, third, typed, read], [['1. a\n2. b', 'a\nb', '- [ ] a', '~~a~~', '==a==', '[a](https://)', '[](https://a.example/)', 'a[^1] b\n\n[^1]: ', 'a[^1][^2]\n\n[^1]: x\n[^2]: ', 'a\n\n---\n\n', 7], 'a', 3, ['1', 'The text ↩', 'text', true]]);
    } finally { input(area, was); }
  });
  await check('a copy has its format, and copied text from a different app becomes Markdown', async () => {
    const was = area.value, send = (kind, data) => { const e = new ClipboardEvent(kind, { clipboardData: data, bubbles: true, cancelable: true }); area.dispatchEvent(e); return e; };
    mode('edit');
    try {
      input(area, '# Head\n\n- **one**\n- [[Tea|drink]]');
      area.setSelectionRange(0, area.value.length);
      const out = new DataTransfer();
      send('copy', out);
      const html = out.getData('text/html');
      const paste = (html, plain = '') => { input(area, ''); const d = new DataTransfer(); d.setData('text/html', html); d.setData('text/plain', plain); const e = send('paste', d); return e.defaultPrevented ? area.value : 'plain'; };
      return same([out.getData('text/plain'), /<h1>Head<\/h1>/.test(html), /<li><strong>one<\/strong><\/li>/.test(html), html.includes('drink') && !html.includes('[['),
        paste('<h2>A</h2><p>b <b>c</b> <a href="https://a.example/x">d</a></p><ol><li>e<ul><li>f</li></ul></li></ol><script>x</script>'),
        paste('<b style="font-weight:normal"><p><span style="font-weight:700">G</span> h</p></b>'), paste('<table><tr><td>1</td><td>2</td></tr></table>'), paste('<div>no format</div>')],
      ['# Head\n\n- **one**\n- [[Tea|drink]]', true, true, true, '## A\n\nb **c** [d](https://a.example/x)\n\n1. e\n\t- f', '**G** h', '| 1 | 2 |\n| --- | --- |', 'plain']);
    } finally { input(area, was); }
  });
  await check('the other buttons of a note open from the three dots', async () => {
    const acts = $('#note-acts'), dots = $('#note-dots'), hidden = () => getComputedStyle(acts).visibility === 'hidden';
    const first = hidden();
    dots.click();
    await until(() => acts.offsetWidth === 160 && !hidden(), 'the buttons');
    const said = dots.getAttribute('aria-expanded');
    $('#note-print').focus();
    $('#note-print').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await until(hidden, 'the closed buttons');
    return same([first, said, $('#note-say').textContent, $('#note-title').getBoundingClientRect().top > $('#note-tools').getBoundingClientRect().bottom - 1], [true, 'true', '', true]);
  });
  await check('each folder of notes has an icon and a color from its name', async () => {
    const { faceOf } = await import('/library/js/notedirs.js'), of = p => { const f = faceOf(p); return `${f.icon} ${f.hue}`; }, other = faceOf('subtest');
    await until(() => $('#note-list .dir .badge'), 'a folder');
    return same([of('Health'), of('21 Health'), of('Work/Meetings'), of('Health/Tea'), other.icon, faceOf('subtest').hue === other.hue, $('#note-list .dir .sign').style.getPropertyValue('--h')], ['heart-pulse 15', 'heart-pulse 15', 'briefcase 250', 'folder 15', 'folder', true, '15']);
  });
  await check('the subjects and the notes have rows of the same height', async () => {
    const tall = e => getComputedStyle(e).minHeight;
    await until(() => $('#note-list [data-note] button') && $('#folder-scroll button'), 'the rows');
    return same(tall($('#folder-scroll button')), tall($('#note-list [data-note] button')));
  });
  await check('the suggestions also have books', async () => {
    input(area, `${area.value}\n[[quiet`);
    await until(() => $('#note-links:popover-open')?.textContent.includes('The Quiet Lamp'), 'the book');
    $('#note-links button').click();
    await until(async () => (await body('Plan.md'))?.endsWith('\n[[The Quiet Lamp.epub|The Quiet Lamp]]'), 'the link to the book');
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
  await check('a note from Settings, Help opens in the read view, and the saved view stays', async () => {
    mode('edit');
    const was = JSON.stringify({ ...localStorage });
    sessionStorage.libraryGo = JSON.stringify({ open: 'Health/Tea.md', read: true });
    dispatchEvent(new Event('wish'));
    await until(() => $('#notes-page').dataset.mode === 'read' && $('#note-title').value === 'Tea', 'the read view');
    const stays = JSON.stringify({ ...localStorage }) === was;
    // The next tests use this note.
    sessionStorage.libraryGo = JSON.stringify({ open: 'Big plan.md' });
    dispatchEvent(new Event('wish'));
    await until(() => $('#notes-page').dataset.mode === 'edit' && $('#note-title').value === 'Big plan', 'the note Big plan');
    return stays;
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
  await check('a link to a day opens the review of Home', async () => {
    const was = area.value;
    input(area, 'Day: [[2026-05-04]]');
    mode('read');
    const day = $('.to-note', view), got = [day.classList.contains('missing'), day.title];
    mode('edit');
    input(area, was);
    return same(got, [false, 'Open this day']);
  });
  await check('Edit shows a sign only when the cursor touches it', async () => {
    input(area, '# Head\nab **bold** [[Tea|drink]]\n- [ ] task');
    const lines = $$('.line', area), signs = at => { area.setSelectionRange(at, at); return lines.map(l => $$('.m', l).filter(m => m.offsetWidth).length); };
    const got = [signs(0), signs(5), signs(8), signs(13), signs(24), signs(area.value.length)];
    area.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', metaKey: true, bubbles: true, cancelable: true }));
    area.edit(area.selectionStart, area.selectionEnd, 'new');
    area.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', metaKey: true, bubbles: true, cancelable: true }));
    return same([got, area.value], [[[1, 0, 0], [0, 0, 0], [0, 0, 0], [0, 2, 0], [0, 2, 0], [0, 0, 0]], '# Head\nab **bold** [[Tea|drink]]\n- [ ] task']);
  });
  await check('Backspace at the start of an item removes its sign', async () => {
    input(area, 'a\n  - [ ] task');
    area.setSelectionRange(10, 10);
    area.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true, cancelable: true }));
    const now = area.value;
    input(area, '[[Tea|drink]]\n- [ ] task');
    return same(now, 'a\n  task');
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
  await check('a click on a note has no motion, and each row has one line', async () => {
    const was = $('#note-title').value, b = $$('#note-list [data-note]>button:first-child').find(b => $('b', b).textContent !== was), name = $('b', b).textContent;
    b.click();
    await until(() => $('#note-title').value === name, name);
    const moves = $('#notes-page').getAnimations({ subtree: true }).filter(a => !(a instanceof CSSTransition));
    return same([moves.length, b.children.length, b.offsetHeight <= 40, $$('#note-mode button').length], [0, 1, true, 2]);
  });
  await check('Ask AI for a note suggests a clearer text and answers questions, and only a click changes the note', async () => {
    const real = window.fetch, said = [], was = area.value, idle = () => until(() => !$('#refine .talk-send').classList.contains('busy'), 'the answer'), use = name => $$('#refine-log .row button').filter(b => b.textContent === name).at(-1), task = n => $$('#refine .talk-tasks button')[n].click();
    window.fetch = (url, how) => {
      if (/\/models/.test(url)) return Promise.resolve(Response.json({ data: [{ id: 'test-1b' }] }));
      if (!/chat\/completions/.test(url)) return real(url, how);
      const { messages } = JSON.parse(how.body), part = /^"""\n([\s\S]*)\n"""$/.exec(messages.at(-1).content)?.[1] || 'The answer.';
      said.push(messages[0].content);
      // The second part loses its link, so the app must keep the old text.
      const text = part.replace('commence', 'start').replace('[[Lost]]', 'nothing');
      return Promise.resolve(new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\ndata: [DONE]\n\n`));
    };
    try {
      const code = '```\ncommence\n```\n', far = 'A line of words. '.repeat(90).trim();
      input(area, `We commence. [[Tea]]\n\n${code}\n${far} [[Lost]]`);
      const before = area.value;
      $('#note-ai').click();
      await until(() => $('#refine-say').textContent, 'the model');
      if (area.value !== before || said.length || !$('#refine-log').textContent.includes('Only the spelling')) return 'the panel does not tell what a task does, or it starts without a click';
      task(0);
      await until(() => use('Use this text'), 'the suggestion');
      await idle();
      const shown = [$('#refine-log ins').textContent, $('#refine-log del').textContent, area.value === before, said[0].includes('Use the active voice'), $('#refine-log').textContent.includes('kept one part')];
      // A changed note does not take the old suggestion.
      input(area, `${before}!`); use('Use this text').click();
      if (area.value !== `${before}!`) return 'an old suggestion went into a changed note';
      input(area, before);
      use('Use this text').click();
      const now = area.value, right = now === `We start. [[Tea]]\n\n${code}\n${far} [[Lost]]`;
      // A question gets the note and the selected part. The answer goes below that part.
      area.setSelectionRange(0, 9);
      $('#refine-text').focus();
      const quote = $('#refine-quote').textContent;
      $('#refine-text').value = 'What starts?';
      $('#refine-form').requestSubmit();
      await until(() => use('Add to note'), 'the answer');
      const got = said.at(-1).includes(far) && said.at(-1).includes('The person selected this part');
      use('Add to note').click();
      const added = area.value.startsWith('We start.\n\nThe answer.\n\n[[Tea]]');
      // The conversation stays when the panel closes.
      $('#refine-no').click(); $('#note-ai').click();
      return same([shown, right, quote, got, added, $$('#refine-log .me').length], [['start.', 'commence. ', true, true, true], true, 'We start.', true, true, 2]);
    } finally { window.fetch = real; if (!$('#refine').hidden) $('#refine-no').click(); input(area, was); }
  });
  await check('the chat asks before a question goes to an online AI', async () => {
    const real = window.fetch, was = localStorage.chezMoiAI, { options } = await import('../core/options.js'), { setKey } = await import('../core/cloud.js'), sent = [], base = 'https://api.anthropic.com/v1';
    window.fetch = (url, how) => {
      if (`${url}` === `${base}/messages`) { sent.push(JSON.parse(how.body).messages.at(-1).content.split('\n')[0]); return Promise.resolve(new Response('data: {"type":"content_block_delta","delta":{"type":"text_delta","text":"An answer."}}\n\ndata: {"type":"message_stop"}\n\n')); }
      if (`${url}`.startsWith(base)) return Promise.resolve(Response.json({ data: [{ id: 'claude-test', display_name: 'Claude Test' }] }));
      return /\/models|\/api\//.test(url) ? Promise.reject(new TypeError('off')) : real(url, how);
    };
    const say = text => { $('#chat-text').value = text; $('#chat-form').requestSubmit(); }, reply = async words => { await until(() => $('dialog.ask[open]'), 'the question'); $$('dialog.ask[open] button').find(b => b.textContent === words).click(); await until(() => !$('dialog.ask[open]'), 'the end of the question'); };
    try {
      setKey('claude', 'sk-ant-sample');
      localStorage.chezMoiAI = JSON.stringify({ url: '', model: 'claude-test', base });
      $('#agent-find').click();
      await until(() => $('#ai-model').selectedOptions[0]?.textContent === 'Claude Test', 'the model');
      say('First');
      await reply('Cancel');
      const none = [sent.length, $('#chat-text').value];
      say('First');
      await reply('Allow one time');
      await until(() => sent.length === 1 && !$('#chat-send').classList.contains('busy'), 'the first answer');
      say('Second');
      await until(() => sent.length === 2 && !$('#chat-send').classList.contains('busy'), 'the second answer');
      return same([none, sent, options.always.agreedChat || null, $('#chat-log').textContent.includes('An answer.')], [[0, 'First'], ['First', 'Second'], null, true]);
    } finally {
      setKey('claude', '');
      if (was) localStorage.chezMoiAI = was; else delete localStorage.chezMoiAI;
      window.fetch = real;
      $('#agent-find').click();
      $('#chat-log').replaceChildren();
    }
  });
  await check('the keys change the page, the view, and the tabs', async () => {
    const at = () => $('#side-nav [data-place][aria-current=true]')?.dataset.place, tap = k => { document.activeElement?.blur(); press(k); }, now = () => $('#notes-page').dataset.mode;
    tap('v');
    const read = now();
    tap('e');
    const edit = now();
    tap('3');
    const books = at();
    tap(']');
    const status = $('[data-status=later]').getAttribute('aria-pressed');
    tap('[');
    tap('g');
    const org = $('#organize').open;
    $('#organize').close();
    tap('r');
    const past = $('#reading').open;
    $('#reading').close();
    tap('4');
    return same([read, edit, books, status, org, past, at()], ['read', 'edit', 'all', 'true', true, true, 'notes']);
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
    const none = rows();
    $('#note-fold').click();
    return same([all, shut, kept, found, none, rows()], [4, 3, ['Health'], 1, 3, 4]);
  });
  await check('a note of the Journal shows the part of the app, and the app warns before a change there', async () => {
    const k = '2026-05-04', own = '<!-- chez-moi:start abc -->\n## Day\n\n- Reading: 25 min\n\n<!-- chez-moi:data {"weight":70} -->\n<!-- chez-moi:end -->', file = `Journal/${k}.md`, text = `Mine.\n\n${own}\n\nBelow.\n`;
    await put(`Notes/${file}`, text);
    dispatchEvent(new Event('focus'));
    await seen(k);
    mode('edit');
    const say = $('#note-written button')?.textContent, part = $$('#note-area .own').map(e => e.textContent), type = at => { area.focus(); area.setSelectionRange(at, at); area.dispatchEvent(new InputEvent('beforeinput', { inputType: 'insertText', data: 'x', bubbles: true, cancelable: true })); }, told = () => !!$$('.toast:not([hidden])').find(t => t.textContent.includes('keeps the data of the day'));
    // The line of the data is closed, the row has a lock, and a search does not read the data.
    const shut = $('#note-area .data .m').offsetParent === null && !!$(`#note-list [data-note="${file}"] .system`) && !!$('#note-list [data-path="Journal/"]>div .system') && !$('#note-list [data-path="Health/"]>div .system') && !$('#note-list [data-note="Other.md"] .system');
    type(2);
    const early = told();
    type(area.value.indexOf('25 min'));
    const late = told(), reply = words => $$('dialog.ask[open] button').find(b => b.textContent === words), answer = async words => { await until(() => reply(words), words); reply(words).click(); await until(() => !$('dialog.ask[open]'), 'the end of the question'); };
    title('Other name');
    await answer('Cancel');
    await until(() => $('#note-title').value === k, 'the old name');
    $('#note-archive').click();
    await answer('Archive');
    await until(() => !$(`#note-list [data-note="${file}"]`), 'the archive');
    await seen('Other');
    return same([say, part.length, part[0].startsWith('<!-- chez-moi:start'), shut, early, late, $('#note-written').hidden], ['Open the review', 7, true, true, false, true, true]);
  });
  await check('a note keeps the last words when the person closes it, or opens a different one, immediately', async () => {
    await put('Notes/Quick one.md', 'One');
    await put('Notes/Quick two.md', 'Two');
    dispatchEvent(new Event('focus'));
    await seen('Quick one');
    mode('edit');
    input(area, 'One, closed');
    $('#note-close').click();
    await wait(400);
    const closed = await body('Quick one.md');
    await seen('Quick one');
    input(area, 'One, then two');
    // The words come while the app reads the other note.
    row('Quick two').click();
    await null;
    input(area, 'One, then two, and more');
    await until(() => $('#note-title').value === 'Quick two', 'the second note');
    await wait(400);
    const first = await body('Quick one.md');
    // The last click decides which note is open.
    row('Quick one').click();
    row('Other')?.click();
    row('Quick two').click();
    await wait(500);
    return same([closed, first, $('#note-title').value, area.value, await body('Quick two.md')], ['One, closed', 'One, then two, and more', 'Quick two', 'Two', 'Two']);
  });
  await check('the links to a note are short, and “more” shows all of them', async () => {
    for (let i = 1; i < 10; i++) await put(`Notes/Many/Link ${i}.md`, '[[Goal]]');
    await put('Notes/Many/Goal.md', 'Goal');
    dispatchEvent(new Event('focus'));
    await seen('Goal');
    const box = $('#note-back'), n = () => $$('button:not(.more)', box).length, few = [n(), $('.more', box).textContent, box.offsetHeight < 44];
    $('.more', box).click();
    const all = [n(), $('.more', box).textContent];
    $('.more', box).click();
    const back = n();
    await seen('Other');
    $('#note-list [data-path="Many/"] .plus:last-child').click();
    await until(() => !$('#note-list [data-path="Many/"]'), 'the archive');
    return same([few, all, back], [[4, '5 more', true], [9, 'Show less'], 4]);
  });
  await check('a move corrects the links in all notes, and the way back gives the same text', async () => {
    const { correctLinks, linkIndex } = await import('/core/links.js'), D = await import('/core/disk.js');
    const top = await (await navigator.storage.getDirectory()).getDirectoryHandle('Links test', { create: true }), text = async p => (await (await D.fileAt(top, p)).getFile()).text(), old = {
      '01 Projects/House/Budget.xlsx': 'x', '01 Projects/House/Plan.md': 'See [[Budget.xlsx]] and [[../House/Budget.xlsx|this]].', '02 Areas/Money/Rules.pdf': 'x', '02 Areas/Money/Old (2).pdf': 'x', '02 Areas/Old/Rules.pdf': 'x',
      '04 Notes/A.md': '[[Budget.xlsx|Cost]] ![[01 Projects/House/Budget.xlsx#Total]] [m](../02%20Areas/Money/Old%20(2).pdf#page=2) `[[Budget.xlsx]]` [[Plan]] [[No file]] [[02 Areas/Money/Rules.pdf]]',
      '04 Notes/B.canvas': '{"nodes":[{"type":"file","file":"01 Projects/House/Budget.xlsx"}]}', '99 Archive/Notes/Plan.md': 'old',
    };
    for (const [p, t] of Object.entries(old)) await D.write(top, p, t);
    const go = async list => { for (const m of list) await D.move(top, m.from, m.to); return correctLinks(top, list); }, all = async () => [await text('04 Notes/A.md'), await text('04 Notes/B.canvas')];
    const moves = [['01 Projects/House/Budget.xlsx', '02 Areas/Home/Cost #1.xlsx'], ['02 Areas/Money/Old (2).pdf', '02 Areas/Money/New (3).pdf'], ['02 Areas/Money/Rules.pdf', '03 Resources/Rules.pdf'], ['01 Projects/House/Plan.md', '01 Projects/Home/Plan.md']].map(([from, to]) => ({ from, to }));
    const n = await go(moves), now = [...await all(), await text('01 Projects/Home/Plan.md')], sign = '02%20Areas/Home/Cost%20%231.xlsx';
    await go(moves.map(m => ({ from: m.to, to: m.from })));
    const back = await all(), find = linkIndex([Object.keys(old)], { notes: '04 Notes', archive: '99 Archive' });
    const leads = [find.resolve('Plan'), find.resolve('Rules.pdf', '02 Areas/Money'), find.resolve('Wrong/Budget.xlsx'), find.resolve('Wrong/Budget.xlsx', '', true), find.nameFor('02 Areas/Money/Rules.pdf'), find.nameFor('01 Projects/House/Plan.md')];
    await (await navigator.storage.getDirectory()).removeEntry('Links test', { recursive: true });
    return same([n, now, back[1], back[0].includes('[[Plan]]') && back[0].includes('01%20Projects/House/Budget.xlsx') && back[0].includes('02%20Areas/Money/Old%20%282%29.pdf#page=2'), leads], [3, [
      `[Cost](Cost%20%231.xlsx) ![Cost #1.xlsx](${sign}#Total) [m](02%20Areas/Money/New%20%283%29.pdf#page=2) \`[[Budget.xlsx]]\` [[Plan]] [[No file]] [[03 Resources/Rules.pdf]]`, '{"nodes":[{"type":"file","file":"02 Areas/Home/Cost #1.xlsx"}]}', `See [Cost #1.xlsx](Cost%20%231.xlsx) and [this](${sign}).`],
    old['04 Notes/B.canvas'], true, ['01 Projects/House/Plan.md', '02 Areas/Money/Rules.pdf', '01 Projects/House/Budget.xlsx', '', '02 Areas/Money/Rules.pdf', '01 Projects/House/Plan']]);
  });
  await check('a note can link to each file of the home folder, and the list has two groups', async () => {
    const D = await import('/core/disk.js');
    await D.write(home, '01 Projects/House/Budget list.xlsx', 'x');
    dispatchEvent(new Event('focus'));
    await seen('Other');
    mode('edit');
    const was = area.value;
    await until(() => { input(area, `${was}\n[[budget l`); return $('#note-links:popover-open')?.textContent.includes('Budget list.xlsx'); }, 'the file');
    const hint = $('#note-links small').textContent;
    $('#note-links button').click();
    const line = area.value.split('\n').at(-1);
    mode('read');
    const link = $$('#note-read .to-note').at(-1), got = [link.textContent, link.title, link.classList.contains('missing')];
    mode('edit');
    input(area, was);
    const names = $$('#note-list>.group').map(g => g.textContent), at = p => $$('#note-list>li').findIndex(l => l.dataset.path === p), second = $$('#note-list>.group')[1], mine = $$('#note-list>li').indexOf(second);
    return same([hint, line, got, names, at('Health/') < mine, at('Journal/') > mine], ['01 Projects › House', '[[Budget list.xlsx]]', ['Budget list.xlsx', '01 Projects › House › Budget list.xlsx', false], ['Your notes', 'From Chez Moi'], true, true]);
  });
  await check('a person can select the icon of a folder, and change its name with a double click', async () => {
    const at = d => $(`#note-list [data-path="${d}/"]>div`), sign = d => $('.sign use', at(d)).getAttribute('href'), name = async (d, v) => { $('button', at(d)).dispatchEvent(new MouseEvent('click', { detail: 2, bubbles: true })); await until(() => $('form', at(d)), 'the field'); input($('form input', at(d)), v); $('form', at(d)).requestSubmit(); };
    await put('Notes/Trips/Old/Map.md', 'A map');
    await put('Notes/Trip links.md', '[[04 Notes/Trips/Old/Map]] and [[Map]]');
    dispatchEvent(new Event('focus'));
    await until(() => at('Trips'), 'the folder');
    const usual = sign('Trips');
    $('.sign', at('Trips')).click();
    $$('.faces button').find(b => b.title === 'Photos').click();
    await until(() => sign('Trips') === '#i-camera', 'the icon');
    await name('Trips', 'Holidays 2026');
    await until(() => at('Holidays 2026') && !at('Trips'), 'the new name');
    await until(async () => (await body('Trip links.md'))?.includes('Holidays'), 'the links');
    const links = await body('Trip links.md'), icon = sign('Holidays 2026'), moved = await body('Holidays 2026/Old/Map.md');
    await seen('Other');
    return same([usual, icon, moved, links, (await paths()).some(p => p.startsWith('Notes/Trips'))], ['#i-plane', '#i-camera', 'A map', '[[04 Notes/Holidays 2026/Old/Map]] and [[Map]]', false]);
  });
  await check('a note moves to a folder, and Archive can be undone', async () => {
    await seen('Other');
    $('#note-move').click();
    await until(() => $('#note-folder').open, 'the window');
    $('#note-folder input').value = 'Health/Food';
    $('#note-folder .solid').click();
    await until(async () => await body('Health/Food/Other.md') === 'Other text', 'the new folder');
    $('#note-archive').click();
    await until(async () => await body('Health/Food/Other.md') === null && $('.toast').textContent.includes('“Other” is in the Archive'), 'the archive');
    $('.toast button').click();
    await until(async () => await body('Health/Food/Other.md') === 'Other text', 'the note again');
  });
  await check('a note prints with the name of the app, and the page is the same after that', async () => {
    await seen('Other');
    const real = window.print, was = document.title;
    let got = null;
    window.print = () => { got = [document.title, $('#print h1').textContent, $('#print .mark').textContent, $('#print .print-body').textContent.trim(), document.documentElement.classList.contains('prints')]; dispatchEvent(new Event('afterprint')); };
    try { $('#note-print').click(); await until(() => got, 'the print'); } finally { window.print = real; }
    return same([got, document.title, !!$('#print')], [['Other', 'Other', 'Chez Moi', 'Other text', true], was, false]);
  });
  await check('a shortcut opens the list of AI models, also in a text field', async () => {
    const mac = /mac|iphone|ipad/i.test(navigator.userAgentData?.platform || navigator.platform), send = () => $('#find').dispatchEvent(new KeyboardEvent('keydown', { key: ';', code: 'Semicolon', metaKey: mac, ctrlKey: !mac, bubbles: true, cancelable: true }));
    send();
    const open = $('.models').open, field = document.activeElement === $('.models input'), box = $('.models').getBoundingClientRect(), middle = Math.abs(box.left + box.right - innerWidth) < 3;
    send();
    return same([open, field, middle, $('.models').open], [true, true, true, false]);
  });
  await check('a folder goes to the Archive with all its files, and Undo puts it back', async () => {
    const had = ['Notes/Old/Deep/Two.md', 'Notes/Old/One.md', 'Notes/Old/data.csv'];
    for (const p of had) await put(p, `Text of ${p}`);
    go('all'); await wait(100); go('notes');
    const now = async () => (await paths()).filter(p => p.startsWith('Notes/Old/')).sort().join(), dir = () => $('#note-list [data-path="Old/"]');
    const bin = () => $$('.plus', dir()).find(b => b.title.includes('Archive'));
    await until(dir, 'the folder');
    await seen('One');
    input(area, 'My new text');
    bin().click();
    await until(() => !dir() && $('.toast')?.textContent.includes('“Old” is in the Archive, with 2 notes'), 'the Archive');
    const gone = await now(), closed = $('#note-open').hidden;
    $('.toast button').click();
    await until(dir, 'the folder again');
    await until(async () => await now() === had.join(), 'the files again');
    const text = await body('Old/One.md'), other = await read(had[2]);
    // The other checks start without this folder.
    bin().click();
    await until(() => !dir(), 'the Archive again');
    return same([gone, closed, text, other], ['', true, 'My new text', `Text of ${had[2]}`]);
  });
  await check('the list and the note are one panel, with a line that changes the width, and full screen hides nothing', async () => {
    const g = $('#notes-in>.grip'), side = $('#note-side'), box = $('#notes-in'), root = document.documentElement;
    if (!g.offsetWidth) return true;
    const move = by => g.dispatchEvent(new KeyboardEvent('keydown', { key: by, bubbles: true, cancelable: true })), was = side.offsetWidth;
    move('ArrowRight');
    const wide = side.offsetWidth, kept = +localStorage.chezMoiNotesList;
    move('ArrowLeft');
    const joined = Math.abs(side.getBoundingClientRect().right - $('#note-main').getBoundingClientRect().left) < 2, usual = box.offsetWidth * box.offsetHeight;
    const shown = () => ['#side-nav', '#note-list', '#note-mode', '#note-more', '#find', '#note-pick'].filter(s => $(s).checkVisibility({ visibilityProperty: true })).join(), before = shown();
    root.classList.add('is-full');
    const full = box.offsetWidth * box.offsetHeight, after = shown();
    root.classList.remove('is-full');
    return same([wide - was, kept - wide, joined, full > usual, after, before.includes('#note-list')], [20, 0, true, true, before, true]);
  });
  await check('the typewriter shows only the note, keeps the typing line, and has switches', async () => {
    const root = document.documentElement, button = $('#note-type'), set = (k, v) => $(`#settings [data-set=${k}] [value=${v}]`).click(), face = () => getComputedStyle(area).fontFamily;
    await seen('Other');
    mode('edit');
    // The typewriter typeface has more space between its letters.
    const spaced = () => getComputedStyle(area).letterSpacing !== 'normal';
    const was = area.value, faces = [face().includes('Ubuntu')];
    set('noteface', 'sans'); faces.push(face().includes('system-ui')); faces.push(spaced()); set('noteface', 'ubuntu'); faces.push(spaced());
    let made = 0;
    const real = AudioContext.prototype.createBufferSource;
    AudioContext.prototype.createBufferSource = function () { made++; return real.call(this); };
    const key = k => { made = 0; area.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); return made > 0; };
    const middle = () => { const r = area.caret().getBoundingClientRect(); return Math.abs((r.top + r.bottom) / 2 - innerHeight / 2) < 4; };
    try {
      const before = key('a');
      button.click();
      // The side menu can go away with a transition.
      await until(() => getComputedStyle($('#side-nav')).visibility === 'hidden', 'only the note');
      const only = [getComputedStyle($('#side-nav')).visibility, getComputedStyle($('#note-main')).visibility, $('#note-main').offsetWidth === innerWidth, $('#note-main').offsetHeight === innerHeight];
      if (!face().includes('American Typewriter') || !spaced()) return 'the typewriter page does not have its own typeface';
      const inside = key('a');
      for (let i = 0; i < 30; i++) area.edit(area.selectionEnd, area.selectionEnd, `Line ${i}\n`);
      await until(middle, 'the typing line');
      const near = $$('#note-area .line.now').length;
      if (!narrow && !matchMedia('(prefers-reduced-motion:reduce)').matches) await until(() => Math.abs(area.caret().getBoundingClientRect().left - innerWidth / 2) < 3, 'the paper');
      set('sound', 'off');
      const quiet = key('a');
      set('sound', 'all');
      area.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      const left = [root.classList.contains('typewriter'), area.style.translate, $$('#note-area .line.now').length], every = key('a');
      button.click();
      set('write', 'off');
      const off = [root.classList.contains('typewriter'), button.hidden, key('a')];
      return same([faces, before, only, inside, near, quiet, left, every, off], [[true, true, false, false], false, ['hidden', 'visible', true, true], true, 1, false, [false, '', 0], true, [false, true, false]]);
    } finally {
      AudioContext.prototype.createBufferSource = real;
      set('write', 'on'); set('sound', 'mode');
      input(area, was);
      area.blur();
      await until(async () => await body('Health/Food/Other.md') === was, 'the old text');
    }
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
    await (await dirAt(home, '04 Notes')).removeEntry('Lines.md');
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
  await check('the highlights of books are a folder in the list', async () => {
    document.activeElement.blur();
    // The app finds the notes file of a book when the book opens.
    await openBook('The Quiet Lamp');
    await wait(900);
    $('#home').click();
    await until(() => !$('#library').hidden && $('#reader').hidden, 'the library');
    go('notes');
    if (narrow && !$('#note-open').hidden) $('#note-close').click();
    await until(() => $('#note-list [data-marks] button'), 'the book');
    $('#note-list [data-marks] button').click();
    await until(() => $('#marks-in .note'), 'the highlights');
    const got = [$('#marks-title').textContent, $('#marks-in').textContent.includes('An old sentence'), $('#note-open').hidden];
    if (narrow) $('#marks-close').click();
    row('Tea').click();
    await until(() => !$('#note-open').hidden && $('#note-marks').hidden, 'the note');
    document.activeElement.blur();
    return same(got, ['The Quiet Lamp', true, true]);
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
  await check('an EPUB shows two separate pages, each with its chapter and its number', async () => {
    // The panel beside the book takes a part of the width.
    if (!$('#side').hidden) { $('#b-side').click(); await until(() => $('#side').hidden, 'the closed panel'); await wait(500); }
    if (innerWidth < 760) return $('#stage').dataset.cols === '1' && !$('.main .page-head')?.offsetHeight;
    await until(() => $$('.main .page-head span:last-child').every(s => s.textContent), 'the numbers', 9000);
    const [a, b] = $$('.main .page-head'), [l, r] = [a, b].map(h => h.getBoundingClientRect()), numbers = [a, b].map(h => h.lastChild.textContent).join('–');
    return same([$('#stage').dataset.cols, a.firstChild.textContent, $('#pct').textContent.startsWith(`${numbers} /`), l.right < r.left], ['2', 'Chapter 1', true, true]);
  });
  await check('in full screen, the pages use all the space, and the bars open from the corners', async () => {
    const root = document.documentElement, seen = q => getComputedStyle($(q)).visibility === 'visible', stage = $('#stage'), was = stage.offsetHeight;
    root.classList.add('is-full');
    await until(() => !seen('#reader>header') && !seen('#dock'), 'the hidden bars');
    const large = [stage.offsetWidth >= innerWidth - 12, stage.offsetHeight >= innerHeight - 12, seen('#corner-top')];
    // Without a real pointer, a bar closes after half a second. A busy computer can miss that time, so the pointer comes again.
    const on = q => $(q).dispatchEvent(new PointerEvent('pointerenter'));
    await until(() => on('#corner-top') && seen('#reader>header') && !seen('#dock'), 'the title bar');
    await until(() => !seen('#reader>header'), 'the end of the title bar');
    await until(() => on('#corner-low') && seen('#dock'), 'the page bar');
    root.classList.remove('is-full');
    $('#reader').classList.remove('top', 'low');
    await until(() => stage.offsetHeight === was, 'the usual size');
    await wait(400);
    return same([...large, seen('#corner-top') && $('#corner-top').offsetHeight > 0], [true, true, true, false]);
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
  await check('without a home folder, the library is empty and shows the way', async () => {
    await until(() => !$('#empty').hidden && $('#pick-dir').textContent.trim() === 'Set up folders', 'the empty library');
    return same([$('#empty .vacant h2').textContent, $('#empty .vacant .solid').textContent], ['Open your home folder first', 'Go to Home']);
  });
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
        return !!await until(() => read('00 Inbox/A new book.epub').catch(() => ''), 'the book in the Inbox', 8000);
      });
      await check('a new book has the label New, and Organize leaves it to the list To sort', async () => {
        await until(() => $('.tag.fresh', tile('A new book') || tile('The Quiet Lamp')) || $('.tag.fresh'), 'the label');
        if ($('#organize').open) return 'Organize opens by itself';
        if (!$$('#folder-dirs button').some(b => b.textContent === 'New')) return 'the menu has no line for new books';
        $('#open-organize').click();
        await until(() => $('#org-body').childNodes.length, 'Organize');
        $('[data-org=review]').click();
        await until(() => $('#org-new'), 'the line in Organize');
        const text = $('#org-new').textContent, rows = $$('#org-body .jobs li').some(li => li.textContent.includes('A new book'));
        $('#organize').close();
        return same([text.startsWith('1 new book in the Inbox'), rows], [true, false]);
      });
      await check('the menu always has the line To sort, with the number of the items that wait', async () => {
        const box = await dirAt(home, '00 Inbox', true), line = $('#nav-sort'), n = () => $('#badge').hidden ? 0 : +$('#badge').textContent;
        await until(() => n() > 0, 'the number');
        const was = n(), out = await (await box.getFileHandle('letter.txt', { create: true })).createWritable();
        await out.write('A letter');
        await out.close();
        dispatchEvent(new Event('focus'));
        await until(() => n() === was + 1, 'one more item');
        await box.removeEntry('letter.txt');
        dispatchEvent(new Event('focus'));
        await until(() => n() === was, 'the first number');
        return same([line.checkVisibility(), line.getAttribute('href'), +localStorage.chezMoiWaits], [!narrow || line.checkVisibility(), '../#sort', was]);
      });
      await check('a PDF in the Inbox is a book only when a person adds it as a book', async () => {
        const { markBooks } = await import('../core/folders.js'), box = await dirAt(home, '00 Inbox', true);
        for (const n of ['Letter to the bank.pdf', 'River walks.pdf']) { const w = await (await box.getFileHandle(n, { create: true })).createWritable(); await w.write(await (await fetch('/test/river.pdf')).blob()); await w.close(); }
        await markBooks(['00 Inbox/River walks.pdf']);
        go('all');
        $('#rescan').click();
        await until(() => $$('.tag.fresh').length === 2, 'two new books');
        for (const n of ['Letter to the bank.pdf', 'River walks.pdf']) await box.removeEntry(n);
        $('#rescan').click();
        return !!await until(() => $$('.tag.fresh').length === 1, 'one new book');
      });
      // The same folder name in a different home folder. An unsaved reading place must not go there.
      await check('a different home folder gives a different library', async () => {
        const id = JSON.parse(await read('.chez-moi/library.json')).id, frame = document.createElement('iframe');
        localStorage[`libraryWaiting-${id}`] = JSON.stringify({ '550 Earth/River.pdf': { pct: .9 } });
        await dirAt(await homeAt('Other'), '03 Resources/30 Library', true);
        await setHome(await homeAt('Other'));
        frame.src = './';
        frame.style.cssText = 'width:1200px;height:800px';
        document.body.append(frame);
        await until(() => /^0 books/.test(frame.contentDocument?.querySelector('#folder-info')?.textContent), 'the other library', 15000);
        const data = await (await (await (await dirAt(await homeAt('Other'), '.chez-moi/library')).getFileHandle('library.json')).getFile()).text();
        return !data.includes('River') && JSON.parse(data).id !== id && !!localStorage[`libraryWaiting-${id}`];
      });
    }
  }
  answers.push(['nothing went wrong in the console', errors.length ? errors.slice(0, 4).join(' | ') : true]);
  await send('/result', answers);
}
