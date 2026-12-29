// The page "My notes": the list of the notes, and one open note with its editor and its Read view.
import { $, $$, count, el, icon } from '../../core/dom.js';
import { dirOf, fold, join, nameOf } from '../../core/disk.js';
import { enter } from '../../core/frame.js';
import { noteLink } from '../../core/obsidian.js';
import { mod, named } from '../../core/shortcuts.js';
import { button, trouble as report } from '../../core/ui.js';
import { flip, glide, menu, place } from '../../lib/shared-ui/js/index.js';
import { render, toggle } from './markdown.js';
import { clean, initNotebook, titleOf } from './notebook.js';
import { vault } from './vault.js';
import { watch } from '../../core/watch.js';
const WAIT = 700, LOOK = 6000, MODE = 'chezMoiNotesMode';
const TOOLS = [
  ['bold', 'Bold', 'Mod+B', a => around(a, '**')], ['italic', 'Italic', 'Mod+I', a => around(a, '*')], ['heading', 'Heading', '', a => lines(a, /^#{1,6}\s+/, () => '## ')],
  ['list', 'List', '', a => lines(a, /^[-*+] (?!\[)/, () => '- ')], ['list-checks', 'Checklist', '', a => lines(a, /^[-*+] \[[ xX]\] /, () => '- [ ] ')], ['text-quote', 'Quote', '', a => lines(a, /^> ?/, () => '> ')],
  ['code', 'Code', '', a => a.value.slice(a.selectionStart, a.selectionEnd).includes('\n') ? around(a, '```\n', '\n```') : around(a, '`')], ['link', 'Link to a note or a book', 'Mod+K', a => around(a, '[[', ']]')],
];
// The browser keeps the history of these changes, so Undo operates.
function type(a, from, to, text) { a.focus(); a.setSelectionRange(from, to); if (text ? !document.execCommand('insertText', false, text) : from !== to && !document.execCommand('delete')) { a.setRangeText(text, from, to, 'end'); a.dispatchEvent(new Event('input')); } }
function around(a, left, right = left) {
  const { selectionStart: s, selectionEnd: e, value: v } = a, inner = v.slice(s, e);
  if (v.slice(s - left.length, s) === left && v.slice(e, e + right.length) === right) { type(a, s - left.length, e + right.length, inner); return a.setSelectionRange(s - left.length, e - left.length); }
  type(a, s, e, left + inner + right);
  a.setSelectionRange(s + left.length, e + left.length);
  a.dispatchEvent(new Event('input'));
}
function lines(a, has, sign) {
  const { selectionStart: s, selectionEnd: e, value: v } = a, from = v.lastIndexOf('\n', s - 1) + 1, end = v.indexOf('\n', e), to = end < 0 ? v.length : end, all = v.slice(from, to).split('\n'), off = all.every(l => has.test(l));
  const next = all.map(l => off ? l.replace(has, '') : has.test(l) ? l : sign() + l.replace(/^(#{1,6}\s+|[-*+] (\[[ xX]\] )?|> ?)/, '')).join('\n');
  type(a, from, to, next);
  if (all.length > 1) a.setSelectionRange(from, from + next.length);
}
const when = t => { const d = new Date(t), today = d.toDateString() === new Date().toDateString(); return today ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString([], { month: 'short', day: 'numeric', ...d.getFullYear() !== new Date().getFullYear() && { year: 'numeric' } }); };

// openBook(path) opens a book of the Library. steps() shows how to make the home folder a vault. show() goes to this page.
export function initNotePage({ folder, toast, openBook, steps, show: reveal }) {
  const page = $('#notes-page'), area = $('#note-area'), view = $('#note-read'), title = $('#note-title');
  let cur = null, q = '', dir = '', tag = '', timer, saving = Promise.resolve(), mode = localStorage[MODE] || 'read', urls = [], drawn = '';
  const on = () => !page.hidden;
  // A name that is in use is not an error of the app.
  const trouble = e => e.plain ? toast(e.message) : report(e);
  const book = initNotebook({ folder, changed: () => { if (on()) { draw(); if (cur) below(); } } });

  /* A text that is not in the file yet. It stays in this browser until the file has it. */
  const KEY = () => `libraryNotes-${vault.data.id}`;
  const drafts = change => { let d = {}; try { d = JSON.parse(localStorage[KEY()] || '{}'); } catch {} if (change) { change(d); if (Object.keys(d).length) localStorage[KEY()] = JSON.stringify(d); else delete localStorage[KEY()]; } return d; };
  const stash = () => { if (cur?.dirty) try { drafts(d => { d[cur.path] = { text: area.value, base: cur.base }; }); } catch (e) { console.warn(e); } };
  const say = t => { $('#note-say').textContent = t; };

  /* Saving */
  const file = t => cur.crlf ? t.replace(/\n/g, '\r\n') : t;
  function flush() { clearTimeout(timer); return saving = saving.then(put, put); }
  // Gives true when the file has the text.
  async function put() {
    const c = cur;
    if (!c?.dirty) return true;
    if (c.clash) { stash(); return false; }
    const text = area.value;
    try {
      const got = await book.save(c.path, file(text), file(c.base));
      if (cur !== c) return true;
      if (!got.ok) { c.clash = got; stash(); clash(); return false; }
      c.base = text;
      c.dirty = area.value !== text;
      drafts(d => { delete d[c.path]; });
      if (c.dirty) later(); else say('Saved');
      return true;
    } catch (e) { stash(); say('Not saved'); trouble(e); return false; }
  }
  function later() { say('Not saved yet'); clearTimeout(timer); timer = setTimeout(flush, WAIT); }
  function clash() {
    const box = $('#note-clash'), c = cur, other = c?.clash?.other?.replace(/\r\n/g, '\n');
    box.hidden = !c?.clash;
    if (box.hidden) return;
    say('Not saved');
    const use = async (text, spare, name) => {
      if (spare != null) await book.spare(`${title.value} (${name})`, spare);
      Object.assign(c, { base: other, clash: null, dirty: text !== other });
      area.value = text;
      clash();
      if (c.dirty) await flush(); else { drafts(d => { delete d[c.path]; }); say('Saved'); }
      reading();
    };
    const act = (name, sign, fn) => { const b = button(name, sign); b.onclick = () => fn().catch(trouble); return b; };
    const words = el('p', '', c.clash.gone ? 'This note is not in its folder now. A different app moved it or gave it a new name. Your last text is still here.' : 'A different app changed this note while you wrote. Select the text to use. The app puts a copy of the other text in the Archive.');
    box.replaceChildren(words, ...c.clash.gone ? [
      act('Save as a new note', 'file-plus', async () => { const was = c.path, text = area.value; const path = await book.create(title.value, file(text), c.dir); drafts(d => { delete d[was]; }); cur = null; await open(path); }),
      act('Close it', 'x', async () => { await book.spare(`${title.value} (last text)`, area.value); drafts(d => { delete d[c.path]; }); cur = null; shut(); }),
    ] : [
      act('Use my text', 'check', () => use(area.value, other, 'other text')),
      act('Use the other text', 'refresh-cw', () => use(other, area.value, 'my text')),
      act('Keep both as notes', 'copy', async () => { await book.create(`${title.value} (my text)`, area.value, c.dir); await use(other); }),
    ]);
  }

  /* The open note */
  async function open(path, { edit = false } = {}) {
    if (cur?.path === path) return page.classList.add('open');
    await flush();
    const raw = await book.read(path), draft = drafts()[path];
    if (raw == null) { toast('That note is not in the folder now.'); return book.refresh(); }
    const text = raw.replace(/\r\n/g, '\n');
    cur = { path, crlf: raw.includes('\r\n'), base: draft?.base ?? text, dirty: !!draft, dir: dirOf(path), clash: null };
    area.value = draft?.text ?? text;
    title.value = titleOf(path);
    clash();
    say('');
    page.classList.add('open');
    $('#note-open').hidden = false;
    $('#note-none').hidden = true;
    look(edit ? 'edit' : mode, false);
    area.setSelectionRange(0, 0);
    area.scrollTop = view.scrollTop = 0;
    below();
    draw();
    enter($('#note-in'));
    if (draft) flush();
  }
  function shut() {
    if (cur) { flush(); cur = null; }
    page.classList.remove('open');
    $('#note-open').hidden = true;
    $('#note-none').hidden = false;
    draw();
  }
  function look(now, keep = true) {
    if (keep) localStorage[MODE] = mode = now;
    page.dataset.mode = now;
    $$('#note-mode button').forEach(b => b.setAttribute('aria-pressed', b.value === now));
    $('#note-edit').hidden = now !== 'edit';
    view.hidden = now === 'edit';
    suggest();
    reading();
  }
  const how = {
    link(target, part) {
      const a = el('button', 'to-note'), got = target ? book.resolve(target, cur.path) : { note: { path: cur.path } };
      if (!got) { a.classList.add('missing'); a.title = 'This note is not in the Library'; }
      if (got?.book) a.prepend(sign('book-text'));
      a.onclick = () => {
        if (got?.book) return openBook(got.book.path);
        if (got) return open(got.note.path).then(() => part && jump(part.slice(1))).catch(trouble);
        const name = nameOf(target);
        menu(a, { label: target, options: [{ value: 'new', icon: 'file-plus', name: 'Create this note', hint: `“${clean(name)}”` }, { value: 'open', icon: 'external-link', name: 'Look in Obsidian', hint: 'It can be in a different folder' }], onPick: v => v === 'new' ? add(name).catch(trouble) : obsidian(target) });
      };
      return a;
    },
    picture(src, name) {
      const i = el('img');
      i.alt = name && !/^\d+(x\d+)?$/.test(name) ? name : nameOf(src);
      if (/^\d+/.test(name)) i.width = parseInt(name);
      book.picture(src, cur.path).then(f => {
        if (!f) return i.replaceWith(el('span', 'soft', `Picture not found: ${src}`));
        urls.push(i.src = URL.createObjectURL(f));
      }).catch(console.warn);
      return i;
    },
    tag(name) { const b = el('button', 'tag', `#${name}`); b.onclick = () => { tag = name; dir = ''; page.classList.remove('open'); draw(); }; return b; },
    check(n) { area.value = toggle(area.value, n); changed(); reading(); },
  };
  const sign = name => { const s = el('span'); s.innerHTML = icon(name); return s.firstChild; };
  function reading() {
    if (view.hidden || !cur) return;
    urls.forEach(u => URL.revokeObjectURL(u));
    urls = [];
    view.replaceChildren(...render(area.value, how));
    if (!view.childNodes.length) view.append(el('p', 'soft', 'This note is empty. Select Edit to write.'));
  }
  const jump = head => { const key = fold(head).trim(), h = [...view.querySelectorAll('[data-level]')].find(h => fold(h.textContent).trim() === key); h?.scrollIntoView({ block: 'start' }); };
  // The notes that link to this one.
  function below() {
    const list = book.back(cur.path), box = $('#note-back');
    box.hidden = !list.length;
    box.replaceChildren(el('span', '', count(list.length, 'note links here:', 'notes link here:')), ...list.map(n => { const b = el('button', 'link', n.title); b.onclick = () => open(n.path).catch(trouble); return b; }));
  }
  function changed() { if (!cur) return; cur.dirty = true; later(); }
  async function rename(to) {
    const c = cur;
    if (!await flush()) return void (title.value = titleOf(c.path));
    const got = await book.rename(c.path, to);
    Object.assign(c, { path: got.path, dir: dirOf(got.path) });
    // The note can have a link to itself.
    await outside();
    draw();
    below();
    if (got.links) toast(`The app corrected the links in ${count(got.links, 'note')}.`);
  }
  title.onchange = () => {
    const name = clean(title.value), was = titleOf(cur.path);
    title.value = name || was;
    if (name && name !== was) rename(join(cur.dir, `${name}.md`)).catch(e => { title.value = was; trouble(e); });
  };
  title.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); title.blur(); if (page.dataset.mode === 'edit') area.focus(); } };
  // A change from a different app shows here when the person has no text that is not saved.
  async function outside() {
    const c = cur;
    if (!c || c.dirty) return;
    const raw = await book.read(c.path), text = raw?.replace(/\r\n/g, '\n');
    if (cur !== c || c.dirty) return;
    if (raw == null) { toast('A different app moved this note.'); cur = null; return shut(); }
    if (text === area.value) return;
    const { selectionStart: s, scrollTop: y } = area;
    area.value = c.base = text;
    c.crlf = raw.includes('\r\n');
    area.setSelectionRange(Math.min(s, text.length), Math.min(s, text.length));
    area.scrollTop = y;
    reading();
  }
  const obsidian = path => {
    const url = noteLink(path);
    if (url) location.href = url;
    else toast('Your home folder is not a vault in Obsidian yet.', { label: 'See the steps', run: steps });
  };

  /* The editor */
  area.oninput = () => { changed(); suggest(); };
  area.onblur = () => { setTimeout(() => suggest(), 150); flush(); };
  area.onclick = () => suggest();
  const popup = el('div', 'picker menu-list'), options = () => [...popup.children];
  popup.popover = 'manual';
  popup.id = 'note-links';
  popup.role = 'listbox';
  popup.setAttribute('aria-label', 'Notes and books');
  document.body.append(popup);
  // The place of the cursor on the screen: a copy of the text up to the cursor gives it.
  function caret() {
    const copy = el('div'), end = el('span', '', '\u200b'), css = getComputedStyle(area), r = area.getBoundingClientRect();
    for (const k of ['font', 'letterSpacing', 'lineHeight', 'padding', 'width', 'boxSizing', 'tabSize']) copy.style[k] = css[k];
    Object.assign(copy.style, { position: 'fixed', left: 0, top: 0, visibility: 'hidden', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' });
    copy.append(area.value.slice(0, area.selectionStart), end);
    document.body.append(copy);
    const x = r.left + end.offsetLeft, y = Math.max(r.top, Math.min(r.bottom - 20, r.top + end.offsetTop - area.scrollTop)), h = end.offsetHeight;
    copy.remove();
    return { getBoundingClientRect: () => ({ left: x, top: y, bottom: y + h }) };
  }
  let hits = [];
  function suggest() {
    const m = document.activeElement === area && !area.parentElement.hidden && area.selectionStart === area.selectionEnd && /\[\[([^[\]\n|#]*)$/.exec(area.value.slice(Math.max(0, area.selectionStart - 200), area.selectionStart));
    if (!m) { hits = []; if (popup.matches(':popover-open')) popup.hidePopover(); area.removeAttribute('aria-activedescendant'); return; }
    const key = fold(m[1].trim()), order = t => fold(t).startsWith(key) ? 0 : 1;
    hits = [...book.all().filter(n => n.path !== cur.path).map(n => ({ name: n.title, hint: n.dir || 'Note', sign: 'file-text', text: book.nameFor(n.path) })), ...folder.files().map(f => ({ name: f.title, hint: f.author || 'Book', sign: 'book-text', link: book.bookLink(f.path, f.title) }))]
      .filter(h => fold(h.name).includes(key)).sort((a, b) => order(a.name) - order(b.name)).slice(0, 8);
    if (!hits.length) { if (popup.matches(':popover-open')) popup.hidePopover(); return; }
    popup.replaceChildren(...hits.map((h, i) => {
      const b = el('button'), words = el('span');
      b.role = 'option';
      b.id = `note-link-${i}`;
      b.tabIndex = -1;
      words.append(el('b', '', h.name), el('small', '', h.hint));
      b.append(sign(h.sign), words);
      b.onpointerdown = e => e.preventDefault();
      b.onclick = () => pick(i, m[1].length);
      return b;
    }));
    popup.typed = m[1].length;
    choose(0);
    if (!popup.matches(':popover-open')) popup.showPopover();
    place(popup, caret(), 300, hits.length * 52 + 12);
  }
  function choose(i) { popup.now = (i + hits.length) % hits.length; options().forEach((b, k) => b.setAttribute('aria-selected', k === popup.now)); options()[popup.now].scrollIntoView({ block: 'nearest' }); area.setAttribute('aria-activedescendant', `note-link-${popup.now}`); }
  function pick(i, typed) {
    const h = hits[i], s = area.selectionStart, tail = area.value.slice(s, s + 2) === ']]' ? 2 : 0;
    type(area, s - typed - 2, s + tail, h.link || `[[${h.text}]]`);
    suggest();
  }
  area.onkeydown = e => {
    if (e.isComposing) return;
    if (hits.length) {
      const act = { ArrowDown: () => choose(popup.now + 1), ArrowUp: () => choose(popup.now - 1), Enter: () => pick(popup.now, popup.typed), Tab: () => pick(popup.now, popup.typed), Escape: () => { hits = []; popup.hidePopover(); } }[e.key];
      if (act) { e.preventDefault(); e.stopPropagation(); return act(); }
    }
    const { selectionStart: s, selectionEnd: to, value: v } = area, from = v.lastIndexOf('\n', s - 1) + 1, m = /^(\s*)(?:([-*+]) (\[[ xX]\] )?|(\d+)([.)]) |(> ?))/.exec(v.slice(from, s));
    if (!m || e.metaKey || e.ctrlKey || e.altKey) return;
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
  };
  $('#note-tools').append(...TOOLS.map(([name, words, key, act]) => { const b = el('button'); b.append(sign(name)); b.setAttribute('aria-label', words); b.title = words; if (key) b.dataset.keys = key; b.onpointerdown = e => e.preventDefault(); b.onclick = () => { act(area); suggest(); }; return b; }));
  $('#note-open').addEventListener('keydown', e => {
    if (!mod(e) || e.shiftKey) return;
    const key = named(e), at = { b: 0, i: 1, k: 7 }[key];
    if (key === 'e') look(page.dataset.mode === 'edit' ? 'read' : 'edit');
    else if (key === 's') flush();
    else if (at != null && page.dataset.mode === 'edit') { TOOLS[at][3](area); suggest(); }
    else return;
    e.preventDefault();
    e.stopPropagation();
    if (key === 'e') (page.dataset.mode === 'edit' ? area : view).focus();
  });
  $$('#note-mode button').forEach(b => b.onclick = () => { look(b.value); if (b.value === 'edit') area.focus(); });

  /* The list */
  // A changed note is a new object, so the small letters of a note stay correct.
  const folded = new WeakMap(), textOf = n => folded.get(n) ?? folded.set(n, fold(`${n.path} ${n.text}`)).get(n);
  const has = (n, words) => words.every(w => textOf(n).includes(w)), titled = (n, words) => words.every(w => fold(n.path).includes(w)), wordsOf = t => fold(t).split(/\s+/).filter(Boolean);
  function draw() {
    if (!on()) return;
    const all = book.all(), under = (t, a) => t === a || t.startsWith(a + '/');
    if (dir && !book.dirs().includes(dir)) dir = '';
    const list = all.filter(n => (!dir || under(n.dir, dir)) && (!tag || n.tags.some(t => under(fold(t), fold(tag)))) && has(n, wordsOf(q)));
    const face = JSON.stringify([list.map(n => [n.path, n.time, n.brief]), dir, tag]);
    $('#note-dir span').textContent = dir || 'Folders';
    $('#note-tag span').textContent = tag ? `#${tag}` : 'Tags';
    $('#note-tag').disabled = !tag && !all.some(n => n.tags.length);
    if (face !== drawn) {
      drawn = face;
      flip($('#note-list'), 'path', () => $('#note-list').replaceChildren(...list.map(n => {
        const li = el('li'), b = el('button');
        li.dataset.path = n.path;
        b.append(el('b', '', n.title), el('span', '', n.brief || 'No text'), el('small', '', [when(n.time), n.dir].filter(Boolean).join(' · ')));
        b.onclick = () => open(n.path).catch(trouble);
        li.append(b);
        return li;
      })));
    }
    for (const li of $('#note-list').children) li.firstChild.setAttribute('aria-current', li.dataset.path === cur?.path);
    $('#note-empty').hidden = list.length > 0;
    $('#note-empty').textContent = all.length ? 'No notes match.' : 'There are no notes yet.';
  }
  const pickFrom = (b, label, none, values, now, set, more = []) => menu(b, { label, options: [{ value: '', name: none }, ...values.map(v => ({ value: v, name: v })), ...more], current: now, onPick: set });
  $('#note-dir').onclick = e => pickFrom(e.currentTarget, 'Folder', 'All folders', book.dirs(), dir, v => { if (v === '\n') return ask('New folder', dir ? `${dir}/` : '', async d => { await book.addDir(d); dir = d; draw(); }); dir = v; draw(); }, [{ value: '\n', icon: 'folder-plus', name: 'New folder' }]);
  $('#note-tag').onclick = e => pickFrom(e.currentTarget, 'Tag', 'All tags', [...new Set(book.all().flatMap(n => n.tags))].sort((a, b) => a.localeCompare(b)), tag, v => { tag = v; draw(); });
  async function add(name = 'New note', text = '', start = false) {
    if (!await folder.ready()) return;
    await flush();
    const path = await book.create(name, text, dir);
    tag = '';
    await open(path, { edit: true });
    if (start) { title.focus(); title.select(); } else area.focus();
    return path;
  }
  const fresh = () => add(undefined, '', true).catch(trouble);
  $('#note-new').onclick = $('#note-first').onclick = fresh;
  $('#note-close').onclick = () => { const path = cur?.path; shut(); $(`#note-list [data-path="${CSS.escape(path || '')}"] button`)?.focus(); };
  $('#note-more').onclick = e => menu(e.currentTarget, {
    label: 'This note',
    options: [{ value: 'open', icon: 'external-link', name: 'Open in Obsidian' }, { value: 'move', icon: 'folder', name: 'Move to a folder', hint: cur.dir || 'It is not in a folder' }, { value: 'archive', icon: 'archive', name: 'Archive', hint: 'You can undo this' }],
    onPick: v => ({
      open: async () => { if (await flush()) obsidian(book.full(cur.path)); },
      move: async () => ask('Move to a folder', cur.dir, d => rename(join(d, nameOf(cur.path))), true),
      archive: async () => {
        const { path } = cur;
        if (!await flush()) return;
        const undo = await book.archive(path);
        cur = null;
        shut();
        toast('The note is in the Archive.', { label: 'Undo', run: () => undo().then(open).catch(trouble) });
      },
    })[v]().catch(trouble),
  });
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
    if (!now) { if (on()) { flush(); page.hidden = true; suggest(); } return; }
    const first = page.hidden;
    q = words;
    page.hidden = false;
    const how = await folder.access(), ok = how === 'granted';
    $('#notes-need').hidden = ok;
    $('#notes-in').hidden = !ok;
    if (!ok) {
      $('#notes-need p').textContent = how === 'prompt' ? `Allow access to “${folder.name()}” to show your notes.` : how === 'unsupported' ? 'This browser cannot save files in a folder. Use Chrome or Edge on a computer to write notes.' : 'The app saves your notes in the Library folder. Create your home folder first.';
      $('#notes-need button').hidden = how === 'unsupported';
      $('#notes-need button').textContent = how === 'prompt' ? 'Allow' : 'Set up folders';
      return;
    }
    draw();
    follow().catch(console.warn);
    if (first) { enter($('#note-side'), $('#note-main')); await refresh(); }
  }
  $('#notes-need button').onclick = () => folder.ready();
  const refresh = async () => { try { await book.refresh(); await outside(); } catch (e) { trouble(e); } };
  // The browser reports a change of a different app. A browser without this function looks again after some seconds.
  let live = null, watched = null;
  const again = () => { if (on() && page.offsetParent) refresh(); };
  async function follow() {
    const root = folder.root();
    if (!root || root === watched) return;
    watched = root;
    live = await watch(root, { near: again });
  }
  setInterval(() => { if (!document.hidden && !live?.()) again(); }, LOOK);
  addEventListener('focus', () => { if (on()) refresh(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { stash(); flush(); } });
  addEventListener('pagehide', () => { stash(); flush(); });
  glide($('#note-mode'), '[aria-pressed=true]');
  return {
    show, go, book, put: put_in, add: fresh, refresh: () => refresh(),
    // The notes for the search in all books.
    find: words => words ? book.all().filter(n => has(n, wordsOf(words))) : [],
    async create(name, text) { const path = await book.create(name, text); await go(path, { edit: true }); area.setSelectionRange(area.value.length, area.value.length); },
  };
}
