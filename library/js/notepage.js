// The page Notes: the list of the notes, and one open note with its editor and its Read view. The list also has the highlights of the books.
import { $, $$, count, el, icon } from '../../core/dom.js';
import { faceOf, usualFace } from './notedirs.js';
import { iconList, keepFaces, pickFace, readFaces, setFace } from '../../core/faces.js';
import { homeFolder } from '../../core/folders.js';
import { dirOf, fold, join, nameOf } from '../../core/disk.js';
import { enter } from '../../core/frame.js';
import { grip } from '../../core/grip.js';
import { GUIDE_DIR } from '../../core/guide.js';
import { visit } from '../../core/full.js';
import { linkRow } from '../../core/linkrow.js';
import { noteLink } from '../../core/obsidian.js';
import { mod, named } from '../../core/shortcuts.js';
import { cards } from './library.js';
import { button, trouble as report } from '../../core/ui.js';
import { needFolder } from './need.js';
import { ask as sure, flip, menu, place } from '../../lib/shared-ui/js/index.js';
import { liveEditor } from './live.js';
import { image, render, toggle } from './markdown.js';
import { htmlOf } from './rich.js';
import { printNote } from './print.js';
import { clean, initNotebook, titleOf } from './notebook.js';
import { initTypewriter } from './typewriter.js';
import { vault } from './vault.js';
import { watch } from '../../core/watch.js';
import { bare, DAY, inPart, START } from '../../core/daynote.js';
import { CAREER, JOURNAL, kindOf, label, RECIPES } from '../../core/written.js';
const WAIT = 700, LOOK = 6000, MODE = 'chezMoiNotesMode', SHUT = 'chezMoiNotesShut', WIDTH = 'chezMoiNotesList';
// Each tool: the icon, the name, the keys, and what it does. null is a space between two groups.
const TOOLS = [
  ['undo-2', 'Undo', '', a => a.undo()], ['redo-2', 'Redo', '', a => a.redo()], null,
  ['heading', 'Heading', 'Mod+Shift+1', a => lines(a, /^## +/, () => '## ')], ['bold', 'Bold', 'Mod+B', a => around(a, '**')], ['italic', 'Italic', 'Mod+I', a => around(a, '*')],
  ['strikethrough', 'Strikethrough', 'Mod+Shift+X', a => around(a, '~~')], ['highlighter', 'Highlight', 'Mod+Shift+H', a => around(a, '==')], null,
  ['list', 'List', 'Mod+Shift+8', a => lines(a, /^[-*+] (?!\[)/, () => '- ')], ['list-ordered', 'Numbered list', 'Mod+Shift+7', a => lines(a, /^\d+[.)] /, i => `${i + 1}. `)], ['list-checks', 'Checklist', 'Mod+Shift+9', a => lines(a, /^[-*+] \[[ xX]\] /, () => '- [ ] ')], null,
  ['text-quote', 'Quote', 'Mod+Shift+.', a => lines(a, /^> ?/, () => '> ')], ['code', 'Code', 'Mod+Shift+K', a => a.value.slice(a.selectionStart, a.selectionEnd).includes('\n') ? around(a, '```\n', '\n```') : around(a, '`')],
  ['link', 'Link to a note or a book', 'Mod+K', a => around(a, '[[', ']]')], ['globe', 'Link to a web page', '', web], ['superscript', 'Footnote', '', footnote], ['table', 'Table', '', a => block(a, '| Name | Value |\n| --- | --- |\n|  |  |', 2, 6)], ['separator-horizontal', 'Line between two parts', '', a => block(a, '---')],
];
// The name of a day is its file in the Journal. The review of Home shows it.
const isDay = (target, got) => !!target && DAY.test(nameOf(target)) && (!got || got.note?.dir === JOURNAL);
const LEVELS = [['1', 'Heading 1'], ['2', 'Heading 2'], ['3', 'Heading 3'], ['', 'Usual text']].map(([value, name]) => ({ value, name }));
// With Shift, the character of a key is different on each keyboard, so the app looks at the place of the key.
const wayOf = e => `Mod+${e.shiftKey ? 'Shift+' : ''}${(e.shiftKey ? { Digit1: '1', Digit7: '7', Digit8: '8', Digit9: '9', Period: '.' }[e.code] : '') || named(e).toUpperCase()}`;
function type(a, from, to, text) { a.focus(); a.edit(from, to, text); }
function around(a, left, right = left) {
  const { selectionStart: s, selectionEnd: e, value: v } = a, inner = v.slice(s, e);
  if (v.slice(s - left.length, s) === left && v.slice(e, e + right.length) === right) { type(a, s - left.length, e + right.length, inner); return a.setSelectionRange(s - left.length, e - left.length); }
  type(a, s, e, left + inner + right);
  a.setSelectionRange(s + left.length, e + left.length);
}
const SIGNS = /^(#{1,6}\s+|[-*+] (\[[ xX]\] )?|\d+[.)] |> ?)/;
// The full lines of the selection.
function span({ selectionStart: s, selectionEnd: e, value: v }) {
  const from = v.lastIndexOf('\n', s - 1) + 1, end = v.indexOf('\n', e), to = end < 0 ? v.length : end;
  return { from, to, all: v.slice(from, to).split('\n') };
}
function lines(a, has, sign) {
  const { from, to, all } = span(a), off = all.every(l => has.test(l));
  const next = all.map((l, i) => off ? l.replace(has, '') : has.test(l) ? l : sign(i) + l.replace(SIGNS, '')).join('\n');
  type(a, from, to, next);
  if (all.length > 1) a.setSelectionRange(from, from + next.length);
}
// Changes the lines to a heading of this level. 0 gives the usual text.
function headed(a, n) {
  const { from, to, all } = span(a);
  type(a, from, to, all.map(l => (n ? `${'#'.repeat(n)} ` : '') + l.replace(n ? SIGNS : /^#{1,6}\s+/, '')).join('\n'));
}
// A link to a web page. A selected address becomes the target, and selected words become the name.
function web(a) {
  const { selectionStart: s, selectionEnd: e, value: v } = a, inner = v.slice(s, e).trim(), url = /^(https?:\/\/|mailto:)\S+$/i.test(inner);
  type(a, s, e, url ? `[](${inner})` : `[${inner}](https://)`);
  const at = url || !inner ? s + 1 : s + inner.length + 11;
  a.setSelectionRange(at, at);
}
// Puts the number at the cursor, and the cursor goes to the text of the footnote at the end of the note.
function footnote(a) {
  const { selectionEnd: e, value: v } = a, n = Math.max(0, ...[...v.matchAll(/\[\^(\d+)\]/g)].map(m => +m[1])) + 1, rest = v.slice(e).trimEnd(), all = v.slice(0, e) + rest;
  type(a, e, v.length, `[^${n}]${rest}${/(^|\n)\[\^[^\]\s]+\]:[^\n]*$/.test(all) ? '\n' : '\n\n'}[^${n}]: `);
}
// Puts a block on lines of its own. from and to select a part of it.
function block(a, text, from, to) {
  const { selectionEnd: e, value: v } = a, end = v.indexOf('\n', e), at = end < 0 ? v.length : end, line = v.slice(v.lastIndexOf('\n', e - 1) + 1, at), before = line.trim() ? '\n\n' : at && v[at - 2] !== '\n' && v[at - 1] === '\n' ? '\n' : '';
  type(a, at, at, `${before}${text}\n${v.slice(at).startsWith('\n\n') ? '' : '\n'}`);
  if (to) a.setSelectionRange(at + before.length + from, at + before.length + to);
}
const BOOKS = '//books', natural = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });

// openBook(path) opens a book of the Library. steps() shows how to make the home folder a vault. show() goes to this page. marks() gives the highlights of all books, and openMark(book, id) opens one.
export function initNotePage({ folder, toast, openBook, steps, show: reveal, refine, marks, openMark }) {
  const page = $('#notes-page'), area = $('#note-area'), view = $('#note-read'), title = $('#note-title');
  let cur = null, turns = 0, q = '', timer, saving = Promise.resolve(), mode = localStorage[MODE] === 'read' ? 'read' : 'edit', marked = [], from = null, urls = [], drawn = '';
  const shown = [];
  // The folders that are closed in the list.
  const shut = new Set((() => { try { return JSON.parse(localStorage[SHUT] || '[]'); } catch { return []; } })());
  const on = () => !page.hidden;
  // A name that is in use is not an error of the app.
  const trouble = e => e.plain ? toast(e.message) : report(e);
  const book = initNotebook({ folder, changed: news => { if (on()) { draw(); if (cur) below(); if (news) reading(); } } });

  /* A text that is not in the file yet. It stays in this browser until the file has it. */
  const KEY = () => `libraryNotes-${vault.data.id}`;
  const drafts = change => { let d = {}; try { d = JSON.parse(localStorage[KEY()] || '{}'); } catch {} if (change) { change(d); if (Object.keys(d).length) localStorage[KEY()] = JSON.stringify(d); else delete localStorage[KEY()]; } return d; };
  const stash = () => { if (cur?.dirty) try { drafts(d => { d[cur.path] = { text: area.value, base: cur.base }; }); } catch (e) { console.warn(e); } };
  // The app saves each change itself, so it only tells when it cannot save.
  const unsaved = yes => { $('#note-say').textContent = yes ? 'Not saved' : ''; };

  /* Saving */
  const file = (t, c) => c.crlf ? t.replace(/\n/g, '\r\n') : t;
  function flush() { clearTimeout(timer); const c = cur, go = () => put(c); return saving = saving.then(go, go); }
  // Gives true when the file has the text.
  // c.last: the last text of a note that the person closed. If the save stops, the draft of close() stays.
  async function put(c) {
    // During a move, the note has no correct path.
    await c?.moving;
    if (!c?.dirty) return true;
    if (c.clash) { stash(); return false; }
    const text = cur === c ? area.value : c.last;
    if (text == null) return true;
    try {
      const got = await book.save(c.path, file(text, c), file(c.base, c));
      if (!got.ok) { c.clash = got; stash(); if (cur === c) clash(); return false; }
      c.base = text;
      c.dirty = (cur === c ? area.value : c.last ?? text) !== text;
      drafts(d => { delete d[c.path]; });
      if (cur === c) { if (c.dirty) later(); else unsaved(false); }
      return true;
    } catch (e) { stash(); unsaved(true); trouble(e); return false; }
  }
  function later() { clearTimeout(timer); timer = setTimeout(flush, WAIT); }
  function clash() {
    const box = $('#note-clash'), c = cur, other = c?.clash?.other?.replace(/\r\n/g, '\n');
    box.hidden = !c?.clash;
    if (box.hidden) return;
    unsaved(true);
    const use = async (text, spare, name) => {
      if (spare != null) await book.spare(`${title.value} (${name})`, spare);
      Object.assign(c, { base: other, clash: null, dirty: text !== other });
      area.value = text;
      clash();
      if (c.dirty) await flush(); else { drafts(d => { delete d[c.path]; }); unsaved(false); }
      reading();
    };
    const act = (name, sign, fn) => { const b = button(name, sign); b.onclick = () => fn().catch(trouble); return b; };
    const words = el('p', '', c.clash.gone ? 'This note is not in its folder now. A different app moved it or gave it a new name. Your last text is still here.' : 'A different app changed this note while you wrote. Select the text to use. The app puts a copy of the other text in the Archive.');
    box.replaceChildren(words, ...c.clash.gone ? [
      act('Save as a new note', 'file-plus', async () => { const was = c.path, text = area.value; const path = await book.create(title.value, file(text, c), c.dir); drafts(d => { delete d[was]; }); cur = null; await open(path); }),
      act('Close it', 'x', async () => { await book.spare(`${title.value} (last text)`, area.value); drafts(d => { delete d[c.path]; }); cur = null; close(); }),
    ] : [
      act('Use my text', 'check', () => use(area.value, other, 'other text')),
      act('Use the other text', 'refresh-cw', () => use(other, area.value, 'my text')),
      act('Keep both as notes', 'copy', async () => { await book.create(`${title.value} (my text)`, area.value, c.dir); await use(other); }),
    ]);
  }

  /* The open note */
  // edit, read: the view for this time. Without them, the note has the view that the person selected last.
  async function open(path, { edit = false, read = false } = {}) {
    const turn = ++turns;
    if (cur?.path === path) { if (read) look('read', false); unfold(dirOf(path)); draw(); return page.classList.add('open'); }
    await flush();
    const raw = await book.read(path);
    // The person can write in the old note during the read.
    while (cur?.dirty && await flush());
    // The last click decides which note opens.
    if (turn !== turns) return;
    refine.close();
    from = null;
    $('#note-marks').hidden = true;
    const draft = drafts()[path];
    if (raw == null) { toast('That note is not in the folder now.'); return book.refresh(); }
    const text = raw.replace(/\r\n/g, '\n');
    cur = { path, crlf: raw.includes('\r\n'), base: draft?.base ?? text, dirty: !!draft, dir: dirOf(path), clash: null };
    shown.splice(0).forEach(u => URL.revokeObjectURL(u));
    area.value = draft?.text ?? text;
    title.value = titleOf(path);
    clash();
    unsaved(false);
    tell();
    page.classList.add('open');
    $('#note-open').hidden = false;
    $('#note-none').hidden = true;
    look(read ? 'read' : edit ? 'edit' : mode, false);
    area.setSelectionRange(0, 0);
    area.scrollTop = view.scrollTop = 0;
    below();
    unfold(cur.dir);
    draw();
    if (draft) flush();
  }
  // The highlights of one book, in the place of a note.
  async function openMarks(id) {
    const turn = ++turns;
    while (await flush() && cur?.dirty);
    if (turn !== turns) return;
    refine.close();
    cur = null;
    from = id;
    page.classList.add('open');
    $('#note-open').hidden = $('#note-none').hidden = true;
    $('#note-marks').hidden = false;
    $('#marks-in').scrollTop = 0;
    draw();
  }
  function close() {
    typewriter.leave();
    refine.close();
    if (cur) { if (cur.dirty) { stash(); cur.last = area.value; } flush(); cur = null; }
    from = null;
    $('#note-marks').hidden = true;
    page.classList.remove('open');
    $('#note-open').hidden = true;
    $('#note-none').hidden = false;
    draw();
  }
  function look(now, keep = true) {
    if (now === 'read') typewriter.leave();
    if (keep) localStorage[MODE] = mode = now;
    page.dataset.mode = now;
    $$('#note-mode button').forEach(b => b.setAttribute('aria-pressed', b.value === now));
    $('#note-edit').hidden = now === 'read';
    more(false);
    view.hidden = now === 'edit';
    suggest();
    reading();
  }
  // The review of a day is on Home.
  const review = k => void flush().then(() => { sessionStorage.homeDay = k; visit('../'); });
  const recipe = () => void flush().then(() => { sessionStorage.recipeGo = cur.path; visit('../#recipes'); }), job = () => void flush().then(() => { sessionStorage.jobGo = cur.path; visit('../#career'); });
  // The label of a note that the app writes. kind: what the app does with the open note.
  function tell() {
    const box = $('#note-written'), kind = kindOf(cur.path, area.value), k = titleOf(cur.path);
    if (kind === cur.kind) return;
    cur.kind = kind;
    box.hidden = !kind;
    box.replaceChildren(...kind ? [label(kind, { day: () => review(k), recipe, job, career: job, cv: job }[kind])] : []);
  }
  // The app writes its part of the Journal again, so it tells the person one time what occurs with a change there.
  function warn() {
    if (cur?.kind !== 'day' || cur.told || !inPart(area.value, area.selectionStart)) return;
    cur.told = true;
    const k = titleOf(cur.path);
    toast('Chez Moi keeps the data of the day in this part. To change the data, use the review.', { label: 'Open the review', run: () => review(k) });
  }
  // The app finds a day by the name and the folder of its note, so it asks before a change.
  const keeps = (path, what) => kindOf(path, START) !== 'day' ? true : sure({ title: `${what} the note of ${titleOf(path)}?`, text: 'This note has the data of the day. Chez Moi finds it by its name and its folder. After this change, Home does not have this day.', yes: what });
  // Follows a link of a note: to a note, to a book, or to the choices for a name that is not there.
  function follow(target, part, at) {
    const got = target ? book.resolve(target, cur.path) : { note: { path: cur.path } };
    if (isDay(target, got)) return review(nameOf(target));
    if (got?.book) return openBook(got.book.path);
    // All other files open in Folders, with their preview.
    if (got?.file) return void flush().then(() => { sessionStorage.folderGo = got.file; visit('../#folders'); });
    if (got) return open(got.note.path, { read: page.dataset.mode === 'read' }).then(() => part && jump(part.slice(1))).catch(trouble);
    const name = nameOf(target);
    menu(at, { label: target, options: [{ value: 'new', icon: 'file-plus', name: 'Create this note', hint: `“${clean(name)}”` }, { value: 'open', icon: 'external-link', name: 'Look in Obsidian', hint: 'It can be in a different folder' }], onPick: v => v === 'new' ? add(name).catch(trouble) : obsidian(target) });
  }
  // Each view releases its own pictures.
  const pictures = list => (src, name) => {
    const i = image(src, name);
    book.picture(src, cur.path).then(f => {
      if (!f) return i.replaceWith(el('span', 'soft', `Picture not found: ${src}`));
      list.push(i.src = URL.createObjectURL(f));
    }).catch(console.warn);
    return i;
  };
  const how = {
    link(target, part) {
      const a = el('button', 'to-note'), got = target ? book.resolve(target, cur.path) : { note: cur };
      if (isDay(target, got)) { a.prepend(sign('clock')); a.title = 'Open this day'; }
      else if (!got) { a.classList.add('missing'); a.title = 'This file is not in the home folder'; }
      if (got?.book) a.prepend(sign('book-text'));
      if (got?.file) { a.prepend(sign('file')); a.title = got.file.split('/').join(' › '); }
      a.onclick = () => follow(target, part, a);
      return a;
    },
    picture: (src, name) => pictures(urls)(src, name),
    check(n) { area.change(toggle(area.value, n)); reading(); },
  };
  const sign = name => { const s = el('span'); s.innerHTML = icon(name); return s.firstChild; };
  function reading() {
    if (view.hidden || !cur) return;
    const { scrollTop } = view;
    urls.forEach(u => URL.revokeObjectURL(u));
    urls = [];
    view.replaceChildren(...render(area.value, how));
    if (!view.childNodes.length) view.append(el('p', 'soft', 'This note is empty. Select Edit to write.'));
    view.scrollTop = scrollTop;
  }
  // The pictures come from files, so the page waits for them.
  async function paper() {
    if (!cur) return;
    const c = cur, wait = [], used = [];
    await flush();
    const parts = render(area.value, { ...how, picture: (src, name) => { const box = el('span'); wait.push(book.picture(src, c.path).then(f => { if (!f) return box.append(`Picture not found: ${src}`); const i = el('img'); if (/^\d+/.test(name)) i.width = parseInt(name); used.push(i.src = URL.createObjectURL(f)); box.append(i); }).catch(console.warn)); return box; } });
    await Promise.all(wait);
    addEventListener('afterprint', () => used.forEach(u => URL.revokeObjectURL(u)), { once: true });
    await printNote({ title: titleOf(c.path), place: dirOf(c.path), changed: book.all().find(n => n.path === c.path)?.time, parts });
  }
  $('#note-print').onclick = () => paper().catch(trouble);
  addEventListener('keydown', e => { if (mod(e) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'p' && on() && cur && !document.querySelector('dialog[open]')) { e.preventDefault(); paper().catch(trouble); } });
  const jump = head => { const key = fold(head).trim(), h = [...(view.hidden ? area.querySelectorAll('.h') : view.querySelectorAll('[data-level]'))].find(h => fold(h.textContent).replace(/^\s*#+\s+/, '').trim() === key); h?.scrollIntoView({ block: 'start' }); };
  // The notes that link to this one.
  function below() { const list = book.back(cur.path); linkRow($('#note-back'), cur.path, count(list.length, 'note links here:', 'notes link here:'), list.map(n => ({ name: n.title, open: () => open(n.path).catch(trouble) }))); }
  function changed() { if (!cur) return; cur.dirty = true; later(); }
  // Nothing reads or saves the open note while it moves.
  function during(c, work) { toast.hide(); const job = work(); if (c) { c.moving = job.catch(() => {}); c.moving.then(() => { c.moving = null; }); } return job; }
  async function rename(to) {
    const c = cur;
    if (to === c.path) return;
    if (!await keeps(c.path, dirOf(to) === c.dir ? 'Rename' : 'Move') || !await flush()) return void (title.value = titleOf(c.path));
    const got = await during(c, async () => { const got = await book.rename(c.path, to); Object.assign(c, { path: got.path, dir: dirOf(got.path) }); return got; });
    // The note can have a link to itself.
    await outside();
    draw();
    if (cur) below();
    if (got.links) toast(`The app corrected the links in ${count(got.links, 'note')}.`);
  }
  title.onchange = () => {
    const c = cur, name = clean(title.value), was = titleOf(c.path);
    title.value = name || was;
    if (name && name !== was) rename(join(c.dir, `${name}.md`)).catch(e => { if (cur === c) title.value = was; trouble(e); });
  };
  title.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); title.blur(); if (page.dataset.mode !== 'read') area.focus(); } };
  // A change from a different app shows here when the person has no text that is not saved.
  async function outside() {
    const c = cur;
    if (!c || c.dirty || c.moving) return;
    const raw = await book.read(c.path), text = raw?.replace(/\r\n/g, '\n');
    if (cur !== c || c.dirty || c.moving) return;
    if (raw == null) { toast('A different app moved this note.'); cur = null; return close(); }
    if (text === area.value) return;
    const { selectionStart: s, scrollTop: y } = area;
    area.value = c.base = text;
    c.crlf = raw.includes('\r\n');
    area.setSelectionRange(Math.min(s, text.length), Math.min(s, text.length));
    area.scrollTop = y;
    tell();
    reading();
  }
  const obsidian = path => {
    const url = noteLink(path);
    if (url) location.href = url;
    else toast('Your home folder is not a vault in Obsidian yet.', { label: 'See the steps', run: steps });
  };

  /* The editor */
  // Its listeners come first, because the editor can stop a key.
  const typewriter = initTypewriter({ area, can: () => !!cur, edit: () => look('edit', false) });
  liveEditor(area, {
    picture: (src, name) => pictures(shown)(src, name),
    follow({ target, part, url }, at) {
      if (url == null) return follow(target, part, at);
      if (/^(https?|mailto|obsidian):/i.test(url)) return window.open(url, '_blank', 'noopener');
      if (!/^[a-z][a-z\d+.-]*:/i.test(url)) follow(url.split('#')[0], url.includes('#') ? '#' + url.split('#').slice(1).join('#') : '', at);
    },
    check: n => how.check(n),
  });
  area.addEventListener('input', () => { changed(); suggest(); warn(); });
  area.onblur = () => { setTimeout(() => suggest(), 150); flush(); };
  area.addEventListener('click', () => suggest());
  const popup = el('div', 'picker menu-list'), options = () => [...popup.children];
  popup.popover = 'manual';
  popup.id = 'note-links';
  popup.role = 'listbox';
  popup.setAttribute('aria-label', 'Notes, books, and files');
  document.body.append(popup);
  let hits = [];
  function suggest() {
    const m = document.activeElement === area && !area.parentElement.hidden && area.selectionStart === area.selectionEnd && /\[\[([^[\]\n|#]*)$/.exec(area.value.slice(Math.max(0, area.selectionStart - 200), area.selectionStart));
    if (!m) { hits = []; if (popup.matches(':popover-open')) popup.hidePopover(); area.removeAttribute('aria-activedescendant'); return; }
    // A name that starts with the letters comes first. Notes come before books, and books before other files.
    const key = fold(m[1].trim()), order = h => (fold(h.name).startsWith(key) ? 0 : 3) + (h.sign === 'file-text' ? 0 : h.sign === 'book-text' ? 1 : 2), deep = key.includes('/');
    hits = [...book.all().filter(n => n.path !== cur.path).map(n => ({ name: n.title, hint: n.dir || 'Note', sign: 'file-text', text: book.nameFor(n.path) })), ...folder.files().map(f => ({ name: f.title, hint: f.author || 'Book', sign: 'book-text', link: book.bookLink(f.path, f.title) })), ...key ? book.files().map(p => ({ name: nameOf(p), hint: dirOf(p).split('/').join(' › '), sign: 'file', path: p })) : []]
      .filter(h => fold(deep && h.path || h.name).includes(key)).sort((a, b) => order(a) - order(b)).slice(0, 8);
    if (!hits.length) { if (popup.matches(':popover-open')) popup.hidePopover(); return; }
    popup.replaceChildren(...hits.map((h, i) => {
      const b = el('button'), words = el('span');
      b.role = 'option';
      b.id = `note-link-${i}`;
      b.tabIndex = -1;
      // The letters that the person typed are strong.
      const at = key ? fold(h.name).indexOf(key) : -1, same = fold(h.name).length === h.name.length && at >= 0, title = el('b', '', same ? h.name.slice(0, at) : h.name);
      if (same) title.append(el('mark', '', h.name.slice(at, at + key.length)), h.name.slice(at + key.length));
      b.title = h.name;
      words.append(title, el('small', '', h.hint));
      b.append(sign(h.sign), words);
      b.onpointerdown = e => e.preventDefault();
      b.onclick = () => pick(i, m[1].length);
      return b;
    }));
    popup.typed = m[1].length;
    choose(0);
    if (!popup.matches(':popover-open')) popup.showPopover();
    place(popup, area.caret(), 440, hits.length * 40 + 14);
  }
  function choose(i) { popup.now = (i + hits.length) % hits.length; options().forEach((b, k) => b.setAttribute('aria-selected', k === popup.now)); options()[popup.now].scrollIntoView({ block: 'nearest' }); area.setAttribute('aria-activedescendant', `note-link-${popup.now}`); }
  function pick(i, typed) {
    const h = hits[i], s = area.selectionStart, tail = area.value.slice(s, s + 2) === ']]' ? 2 : 0;
    type(area, s - typed - 2, s + tail, h.link || h.path && book.linkTo(h.path) || `[[${h.text}]]`);
    suggest();
  }
  area.addEventListener('keydown', e => {
    if (e.isComposing) return;
    if (hits.length) {
      const act = { ArrowDown: () => choose(popup.now + 1), ArrowUp: () => choose(popup.now - 1), Enter: () => pick(popup.now, popup.typed), Tab: () => pick(popup.now, popup.typed), Escape: () => { hits = []; popup.hidePopover(); } }[e.key];
      if (act) { e.preventDefault(); e.stopPropagation(); return act(); }
    }
    const { selectionStart: s, selectionEnd: to, value: v } = area, from = v.lastIndexOf('\n', s - 1) + 1, m = /^(\s*)(?:([-*+]) (\[[ xX]\] )?|(\d+)([.)]) |(> ?))/.exec(v.slice(from, s));
    if (!m || e.metaKey || e.ctrlKey || e.altKey) return;
    // At the start of the text of an item, Backspace removes the sign of the item.
    if (e.key === 'Backspace' && s === to && from + m[0].length === s) { e.preventDefault(); return type(area, from + (m[1]?.length || 0), s, ''); }
    // Enter starts the next item of a list. In an empty item, it ends the list. Tab moves an item to the right.
    if (e.key === 'Enter' && !e.shiftKey && s === to) {
      e.preventDefault();
      if (from + m[0].length === s && (v[s] ?? '\n') === '\n') type(area, from, s, '');
      else type(area, s, s, `\n${m[1]}${m[2] ? `${m[2]} ${m[3] ? '[ ] ' : ''}` : m[4] ? `${+m[4] + 1}${m[5]} ` : m[6]}`);
    } else if (e.key === 'Tab' && !m[6]) {
      const back = e.shiftKey ? /^(\t| {1,4})/.exec(v.slice(from))?.[0].length || 0 : 0;
      if (e.shiftKey && !back) return;
      e.preventDefault();
      type(area, from, from + back, e.shiftKey ? '' : '\t');
      area.setSelectionRange(Math.max(from, s + (e.shiftKey ? -back : 1)), Math.max(from, s + (e.shiftKey ? -back : 1)));
    }
  });
  $('#note-tools').append(...TOOLS.map(tool => {
    if (!tool) return el('i');
    const [name, words, key, act] = tool, b = el('button');
    b.append(sign(name));
    b.setAttribute('aria-label', words);
    b.title = words;
    if (key) b.dataset.keys = key;
    b.onpointerdown = e => e.preventDefault();
    b.onclick = name === 'heading' ? () => menu(b, { label: words, options: LEVELS, onPick: v => headed(area, +v) }) : () => { act(area); suggest(); };
    return b;
  }));
  // The other buttons of the note show when the pointer is on the three dots, or after a click on them.
  const rest = $('#note-more'), dots = $('#note-dots');
  function more(open) { rest.classList.toggle('open', open); dots.setAttribute('aria-expanded', open); }
  rest.onpointerenter = e => { if (e.pointerType === 'mouse') more(true); };
  rest.onpointerleave = e => { if (e.pointerType === 'mouse' && !rest.querySelector(':focus-visible')) more(false); };
  rest.addEventListener('focusout', e => { if (!rest.contains(e.relatedTarget) && !rest.matches(':hover')) more(false); });
  rest.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); dots.focus(); more(false); } });
  // The pointer of a mouse opened them before the click.
  dots.onclick = e => more(e.pointerType === 'mouse' || !rest.classList.contains('open'));
  // The Read view gives its format to other apps, without the colors of the app.
  view.addEventListener('copy', e => {
    const g = getSelection();
    if (g.isCollapsed) return;
    e.preventDefault();
    e.clipboardData.setData('text/plain', g.toString());
    e.clipboardData.setData('text/html', htmlOf(g.getRangeAt(0).cloneContents().childNodes));
  });
  const writes = () => page.dataset.mode !== 'read';
  const turn = to => { look(to); (writes() ? area : view).focus(); };
  // Ask AI for the selection, or for the full note.
  // The panel asks for the text again at each request, because the person can write while it is open.
  const improve = () => {
    typewriter.leave();
    const c = cur;
    refine.turn(() => {
      const { selectionStart: s, selectionEnd: e, value } = area, part = writes() && s !== e && !!value.slice(s, e).trim();
      const change = (all, words) => {
        area.change(all);
        reading();
        toast(words, { label: 'Undo', run: () => { if (cur === c && area.value === all) { area.change(value); reading(); } } });
        return true;
      };
      return {
        name: title.value, note: value, text: part ? value.slice(s, e) : value, whole: !part,
        // Gives false when the note is different now. The person then asks again.
        put(next) {
          if (cur !== c || area.value !== value) { toast('The note changed at the same time. Ask for a new suggestion.'); return false; }
          return change(part ? value.slice(0, s) + next + value.slice(e) : next, 'The note has the new text.');
        },
        // Puts a text below the selected part, or at the end of the note.
        add(text) {
          const at = part ? e : value.length, before = value.slice(0, at).trimEnd(), after = value.slice(at).trimStart();
          return change(`${before}${before && '\n\n'}${text}\n${after && `\n${after}`}`, 'The text is in the note.');
        },
      };
    });
  };
  $('#note-ai').onpointerdown = e => e.preventDefault();
  $('#note-ai').onclick = improve;
  $('#note-open').addEventListener('keydown', e => {
    if (!mod(e)) return;
    const way = wayOf(e), tool = writes() && TOOLS.find(t => t?.[2] === way);
    const act = tool ? () => { tool[3](area); suggest(); } : { 'Mod+E': () => turn(writes() ? 'read' : 'edit'), 'Mod+J': improve, 'Mod+Shift+ENTER': typewriter.turn, 'Mod+S': flush }[way];
    if (!act) return;
    e.preventDefault();
    e.stopPropagation();
    act();
  });
  $$('#note-mode button').forEach(b => b.onclick = () => { look(b.value); if (b.value !== 'read') area.focus(); });

  /* The list */
  $('#note-side').after(grip({
    part: $('#note-side'), box: $('#notes-in'), label: 'Width of the list of notes', least: 180, most: 560, width: +localStorage[WIDTH] || 260,
    put(w, keep) { $('#note-side').style.setProperty('--wide', `${w}px`); if (keep) localStorage[WIDTH] = w; },
    names: () => $$('#note-list b'),
  }));
  // A changed note is a new object, so the small letters of a note stay correct.
  const folded = new WeakMap(), textOf = n => folded.get(n) ?? folded.set(n, fold(`${n.path} ${bare(n.text)}`)).get(n);
  const has = (n, words) => words.every(w => textOf(n).includes(w)), titled = (n, words) => words.every(w => fold(n.path).includes(w)), wordsOf = t => fold(t).split(/\s+/).filter(Boolean);
  const keepShut = () => { localStorage[SHUT] = JSON.stringify([...shut]); };
  // Opens the folder and the folders above it.
  function unfold(dir) { let hit = false; for (let d = dir; d; d = dirOf(d)) hit = shut.delete(d) || hit; if (hit) keepShut(); }
  // The mark of a file or a folder that the app makes.
  function lockOn(b, name, what) {
    const s = sign('lock');
    s.classList.add('system');
    $('b', b).after(s);
    b.title = `${b.title || name}. Chez Moi makes this system ${what}.`;
    b.setAttribute('aria-label', `${name}, a system ${what}`);
  }
  function noteRow(n) {
    const li = el('li'), b = el('button');
    li.dataset.path = li.dataset.note = n.path;
    b.append(el('b', '', n.title));
    if (['day', 'guide'].includes(kindOf(n.path, n.text))) lockOn(b, n.title, 'file');
    b.title = n.dir ? `${n.title} (${n.dir})` : n.title;
    b.onclick = () => open(n.path).catch(trouble);
    const bin = el('button', 'plus');
    bin.append(sign('archive'));
    bin.title = `Delete ${n.title}. It goes to the Archive.`;
    bin.setAttribute('aria-label', bin.title);
    bin.onclick = () => { bin.disabled = true; archive(n.path).catch(trouble).finally(() => { bin.disabled = false; }); };
    li.append(b, bin);
    return li;
  }
  // The icon of a folder, in its color.
  function badge(b, face) {
    const s = sign(face.icon);
    s.classList.add('badge');
    b.style.setProperty('--h', face.hue);
    if (face.gray) b.style.setProperty('--c', .02);
    return s;
  }
  // The last folder has the highlights, with one row for each book.
  function bookRows(list) {
    if (!list.length) return [];
    const li = el('li', 'dir'), head = el('div'), b = el('button'), isOpen = !!q || !shut.has(BOOKS);
    li.dataset.path = BOOKS;
    b.append(sign('chevron-right'), badge(b, { icon: 'library', hue: 300 }), el('b', '', 'From books'), el('small', '', list.length));
    b.setAttribute('aria-expanded', isOpen);
    b.onclick = () => toggleDir(BOOKS, BOOKS);
    head.append(b);
    li.append(head);
    if (isOpen) {
      const ul = el('ul');
      ul.append(...list.map(m => { const row = el('li'), go = el('button'); row.dataset.path = row.dataset.marks = m.id; go.append(el('b', '', m.title)); go.title = m.title; go.onclick = () => openMarks(m.id).catch(trouble); row.append(go); return row; }));
      li.append(ul);
    }
    return [li];
  }
  /* The icons and the names of the folders. Folders uses the same icons. */
  let faces = {};
  const loadFaces = async () => { const h = await homeFolder(); if (h && await folder.access() === 'granted') { faces = await readFaces(h); draw(); } };
  const pickIcon = (b, d) => {
    const usual = usualFace(d).icon, at = book.full(d);
    pickFace(b, `Icon of ${nameOf(d)}`, iconList(faceOf(d, faces[at]).icon), icon => homeFolder().then(h => setFace(h, at, { icon: icon === usual ? null : icon })).then(all => { faces = all; draw(); $(`#note-list [data-path="${CSS.escape(`${d}/`)}"] .sign`)?.focus(); }).catch(trouble));
  };
  // The app finds these folders by their names.
  const FIXED = [JOURNAL, RECIPES, CAREER, GUIDE_DIR];
  function nameDir(d) {
    if (FIXED.includes(d)) return toast(`Chez Moi finds “${d}” by its name, so this name stays.`);
    const head = $(`#note-list [data-path="${CSS.escape(`${d}/`)}"]>div`), old = [...head.childNodes], form = el('form'), field = Object.assign(el('input'), { value: nameOf(d), maxLength: 120, autocomplete: 'off', spellcheck: false });
    let open = true;
    const end = focus => { if (!open) return; open = false; form.replaceWith(...old); if (focus) old[0].focus(); };
    field.setAttribute('aria-label', 'New name of the folder');
    form.append(field);
    form.onsubmit = async e => {
      e.preventDefault();
      const name = clean(field.value);
      if (!name) return toast('Write a name for the folder.');
      end(true);
      if (name !== nameOf(d)) moveDir(d, name).catch(trouble);
    };
    field.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); end(true); } };
    field.onblur = () => end(false);
    head.replaceChildren(form);
    field.focus();
    field.select();
  }
  async function moveDir(d, name) {
    if (!await flush()) return;
    // The icon goes first, so the folder always shows it.
    faces = await keepFaces(await homeFolder(), [{ path: book.full(d), at: book.full(join(dirOf(d), name)) }]);
    const c = cur, { to, now } = await during(c, async () => { const to = await book.renameDir(d, name), now = p => p === d || p.startsWith(`${d}/`) ? to + p.slice(d.length) : p; if (c) { const path = now(c.path); Object.assign(c, { path, dir: dirOf(path) }); } return { to, now }; });
    const was = [...shut];
    shut.clear();
    was.forEach(p => shut.add(now(p)));
    keepShut();
    if (cur) { await outside(); below(); }
    draw();
    toast(`The new name is “${name}”.`, { label: 'Undo', run: () => moveDir(to, nameOf(d)).catch(trouble) });
  }
  const toggleDir = (d, path) => { if (!shut.delete(d)) shut.add(d); keepShut(); draw(); $(`#note-list [data-path="${CSS.escape(path)}"] button`)?.focus(); };
  async function dropDir(d) {
    if (d === JOURNAL && !await sure({ title: 'Archive the Journal?', text: 'These notes have the data of all your days. After this change, Home does not have these days until you undo it.', yes: 'Archive' })) return;
    if (cur?.path.startsWith(`${d}/`)) {
      if (!await flush()) return;
      cur = null;
      close();
    }
    toast.hide();
    const { count: notes, undo } = await book.archiveDir(d);
    toast(`“${nameOf(d)}” is in the Archive${notes ? `, with ${count(notes, 'note')}` : ''}.`, { label: 'Undo', run: () => undo().catch(trouble) });
  }
  // The folders come first, then the notes. A closed folder makes no rows.
  function level(base, list, dirs) {
    const under = dirs.filter(d => dirOf(d) === base).map(d => {
      const li = el('li', 'dir'), head = el('div'), b = el('button'), face = el('button', 'sign'), plus = el('button', 'plus'), inside = list.filter(n => n.dir === d || n.dir.startsWith(`${d}/`)), isOpen = !shut.has(d);
      li.dataset.path = `${d}/`;
      b.append(sign('chevron-right'), el('b', '', nameOf(d)), el('small', '', inside.length || ''));
      b.setAttribute('aria-expanded', isOpen);
      b.title = `${nameOf(d)}. Double-click to change the name (F2)`;
      if (FIXED.includes(d) || dirOf(d) === GUIDE_DIR) { b.title = nameOf(d); lockOn(b, nameOf(d), 'folder'); }
      // The first click opens or closes the folder, so a double click puts it back.
      b.onclick = e => { if (e.detail < 3) toggleDir(d, `${d}/`); if (e.detail === 2) nameDir(d); };
      b.onkeydown = e => { if (e.key === 'F2') { e.preventDefault(); nameDir(d); } };
      face.append(badge(face, faceOf(d, faces[book.full(d)])));
      face.title = 'Change the icon';
      face.setAttribute('aria-label', `Change the icon of ${nameOf(d)}`);
      face.onclick = () => pickIcon(face, d);
      plus.append(sign('file-plus'));
      plus.title = `New note in ${nameOf(d)}`;
      plus.setAttribute('aria-label', plus.title);
      plus.onclick = () => add(undefined, '', true, d).catch(trouble);
      const bin = el('button', 'plus');
      bin.append(sign('archive'));
      bin.title = `Delete ${nameOf(d)}. It goes to the Archive.`;
      bin.setAttribute('aria-label', bin.title);
      bin.onclick = () => { bin.disabled = true; dropDir(d).catch(trouble).finally(() => { bin.disabled = false; }); };
      head.append(b, face, plus, bin);
      li.append(head);
      if (isOpen) { const ul = el('ul'); ul.append(...level(d, inside, dirs)); if (ul.firstChild) li.append(ul); }
      return li;
    });
    return [...under, ...list.filter(n => n.dir === base).map(noteRow)];
  }
  // The notes of the person come first. After them come the folders that the app makes: the Journal, the recipes, the career, the guide, and the highlights.
  const ours = path => FIXED.includes(path.split('/')[0]);
  function groups(list, dirs, found) {
    const rows = mine => { const pick = p => ours(p) !== mine, some = list.filter(n => pick(n.path)); return q ? some.map(noteRow) : level('', some, dirs.filter(pick)); };
    const parts = [['Your notes', rows(true)], ['From Chez Moi', [...rows(false), ...bookRows(found)]]].filter(([, r]) => r.length);
    return parts.flatMap(([name, r]) => { const li = el('li', 'group', name); li.dataset.path = `//${name}`; return [li, ...r]; });
  }
  function draw() {
    if (!on()) return;
    const all = book.all(), dirs = book.dirs(), words = wordsOf(q), list = (q ? all.filter(n => has(n, words)) : [...all]).sort((a, b) => natural(a.title, b.title));
    const found = marked.map(m => ({ ...m, notes: m.notes.filter(n => words.every(w => fold(`${m.title} ${n.quote} ${n.note || ''}`).includes(w))) })).filter(m => m.notes.length).sort((a, b) => natural(a.title, b.title));
    const face = JSON.stringify([list.map(n => [n.path, n.title]), found.map(m => [m.id, m.title]), !q && dirs, [...shut], !!q, faces]);
    if (face !== drawn) {
      drawn = face;
      flip($('#note-list'), 'path', () => $('#note-list').replaceChildren(...groups(list, dirs, found)));
    }
    for (const li of $$('#note-list :is([data-note],[data-marks])')) li.firstChild.setAttribute('aria-current', li.dataset.note ? li.dataset.note === cur?.path : li.dataset.marks === from);
    const m = from && (found.find(m => m.id === from) || marked.find(m => m.id === from));
    if (m) { $('#marks-title').textContent = m.title; $('#marks-in').replaceChildren(...cards(m, openMark)); }
    $('#note-fold').disabled = !!q || !dirs.length && !found.length;
    $('#note-empty').hidden = list.length + found.length > 0;
    $('#note-empty').textContent = all.length ? 'No notes match.' : 'There are no notes yet.';
  }
  const loadMarks = () => marks().then(list => { marked = list; draw(); });
  $('#note-list').onkeydown = e => {
    if (mod(e) || e.shiftKey || e.altKey) return;
    const all = $$('#note-list button:not(.plus,.sign)'), at = all.indexOf(e.target.closest('button')), b = all[at], isOpen = b?.getAttribute('aria-expanded');
    const act = { ArrowDown: () => all[at + 1]?.focus(), ArrowUp: () => all[at - 1]?.focus(), ArrowRight: () => isOpen === 'false' ? b.click() : isOpen && all[at + 1]?.focus(), ArrowLeft: () => isOpen === 'true' ? b.click() : b.closest('ul').closest('.dir')?.querySelector('button').focus() }[e.key];
    if (at < 0 || !act) return;
    e.preventDefault();
    act();
  };
  // Closes all the folders, or opens them all when they are closed.
  $('#note-fold').onclick = () => { const dirs = [...book.dirs(), BOOKS], some = dirs.some(d => !shut.has(d)); shut.clear(); if (some) dirs.forEach(d => shut.add(d)); keepShut(); draw(); };
  const newDir = () => ask('New folder', '', async d => { await book.addDir(d); unfold(d); draw(); });
  $('#note-newdir').onclick = async () => { if (await folder.ready()) newDir(); };
  // Each call makes a new note. start: the person starts an empty note, so the title is ready for its name.
  async function add(name = 'New note', text = '', start = false, dir = '') {
    if (!await folder.ready()) return;
    await flush();
    const path = await book.create(name, text, dir);
    await open(path, { edit: true });
    if (mode === 'read') look('edit', false);
    if (start) { title.focus(); title.select(); } else area.focus();
    return path;
  }
  const fresh = () => add(undefined, '', true).catch(trouble);
  $('#note-new').onclick = $('#note-first').onclick = fresh;
  $('#note-close').onclick = $('#marks-close').onclick = () => { const path = cur?.path || from; turns++; close(); $(`#note-list [data-path="${CSS.escape(path || '')}"] button`)?.focus(); };
  const toMove = () => ask('Move to a folder', cur.dir, d => rename(join(d, nameOf(cur.path))), true);
  $('#note-move').onclick = toMove;
  $('#note-obsidian').onclick = async () => { if (await flush().catch(trouble)) obsidian(book.full(cur.path)); };
  async function archive(path = cur.path) {
    const c = cur, mine = c?.path === path;
    if (!await keeps(path, 'Archive') || mine && !await flush()) return;
    if (mine) ({ path } = c);
    // An Undo of the change before must not stay on the page during this one.
    toast.hide();
    const undo = await book.archive(path);
    // The person can open a different note during the move. That note stays open.
    if (mine && cur === c) { cur = null; close(); }
    toast(`“${titleOf(path)}” is in the Archive.`, { label: 'Undo', run: () => undo().then(p => mine ? open(p) : draw()).catch(trouble) });
  }
  // A second click during the move does nothing.
  $('#note-archive').onclick = async e => {
    const b = e.currentTarget;
    b.disabled = true;
    await archive().catch(trouble);
    b.disabled = false;
  };
  /* The window for the name of a folder */
  const win = $('#note-folder');
  function ask(head, value, act, top) {
    $('#note-folder h2').textContent = head;
    $('#note-dirs').replaceChildren(...book.dirs().map(d => Object.assign(el('option'), { value: d })));
    $('#note-folder small').textContent = top ? 'Write a new name, or select a folder. Leave it empty for no folder.' : 'Use “/” to make a folder in a folder.';
    const input = $('#note-folder input');
    input.value = value;
    input.required = !top;
    win.showModal();
    input.focus();
    $('#note-folder form').onsubmit = e => {
      e.preventDefault();
      const d = input.value.split('/').map(clean).filter(Boolean).join('/');
      if (!d && !top) return;
      win.close();
      Promise.resolve(act(d)).catch(trouble);
    };
  }
  $('#note-folder-no').onclick = () => win.close();

  /* Put a sentence of a book in a note */
  const send = $('#send');
  // text: the Markdown. fallback: the title of a new note.
  function put_in(text, fallback) {
    const input = $('#send-find'), box = $('#send-list');
    const row = (name, hint, s, act) => { const li = el('li'), b = el('button'), w = el('span'); w.append(el('b', '', name), el('small', '', hint)); b.append(sign(s), w); b.onclick = () => { send.close(); act().catch(trouble); }; li.append(b); return li; };
    const done = path => toast('It is in the note.', { label: 'Open', run: () => go(path) });
    const list = () => {
      const words = input.value.trim(), name = clean(words) || fallback;
      box.replaceChildren(row(`New note “${name}”`, 'The app makes this note', 'file-plus', async () => done(await book.create(name, `${text}\n`))), ...book.all().filter(n => titled(n, wordsOf(words))).slice(0, 30).map(n => row(n.title, n.dir || n.brief.slice(0, 60) || 'No text', 'file-text', async () => { await book.append(n.path, text); done(n.path); })));
    };
    input.value = '';
    input.oninput = list;
    input.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $(`#send-list li${input.value.trim() && box.children[1] ? ':nth-child(2)' : ''} button`).click(); } };
    list();
    send.showModal();
    input.focus();
    // A different app can have new notes.
    book.refresh().then(list).catch(trouble);
  }
  $('#send-no').onclick = () => send.close();

  async function go(path, more) { reveal(); await open(path, more); }
  // Shows or hides the page. A page that goes away saves its note first.
  async function show(now, words) {
    if (!now) { if (on()) { typewriter.leave(); flush(); page.hidden = true; suggest(); } return; }
    const first = page.hidden;
    q = words;
    page.hidden = false;
    const how = await folder.access(), ok = how === 'granted';
    $('#notes-need').hidden = ok;
    $('#notes-in').hidden = !ok;
    $('#library').classList.toggle('unset', !ok);
    if (!ok) {
      $('#notes-need').replaceChildren(needFolder(folder, how, 'Your notes show here.', 'This browser cannot save files in a folder, so it has no notes.'));
      return;
    }
    draw();
    loadMarks().catch(console.warn);
    listen().catch(console.warn);
    if (first) { enter($('#note-side'), $('#note-main')); await refresh(true); }
  }
  // all: also looks for new files in the full home folder, because a note can link to each of them.
  const refresh = async all => { loadFaces().catch(console.warn); try { await book.refresh(); if (all) book.survey().catch(console.warn); await outside(); } catch (e) { trouble(e); } };
  // The browser reports a change of a different app. A browser without this function looks again after some seconds.
  let live = null, watched = null;
  const again = all => { if (on() && page.offsetParent) refresh(all); };
  async function listen() {
    const root = await folder.access() === 'granted' && await homeFolder();
    if (!root || await watched?.isSameEntry(root)) return;
    watched = root;
    live = await watch(root, { near: () => again(), far: () => again(true) });
  }
  setInterval(() => { if (!document.hidden && !live?.()) again(); }, LOOK);
  addEventListener('focus', () => { if (on()) refresh(true); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { stash(); flush(); } });
  addEventListener('pagehide', () => { stash(); flush(); });
  return {
    show, go, book, flush,
    // The keys of this page, when the person does not write.
    keys: { n: () => fresh(), 'shift+n': () => $('#note-newdir').click(), e: () => { if (cur) turn('edit'); }, v: () => { if (cur) turn('read'); }, m: () => { if (cur) toMove(); }, i: () => { if (cur) improve(); }, t: () => typewriter.turn() },
    put: put_in, add: fresh, refresh: () => refresh(),
    // The notes for the search in all books.
    find: words => words ? book.all().filter(n => has(n, wordsOf(words))) : [],
    async create(name, text) { const path = await book.create(name, text); await go(path, { edit: true }); area.setSelectionRange(area.value.length, area.value.length); },
  };
}
