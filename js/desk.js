// The design of a page with notes from one store: the list of the names at the left, and one open note at the right.
// Recipes and Career use it. The app saves each change itself.
import { icon, toast } from '../lib/shared-ui/js/index.js';
import { dirOf, fileAt, fold, join, nameOf, stemOf } from '../core/disk.js';
import { $, $$, el, icon as sign } from '../core/dom.js';
import { visit } from '../core/full.js';
import { grip } from '../core/grip.js';
import { linkIndex } from '../core/links.js';
import { noteLink } from '../core/obsidian.js';
import { button, needsHome, once, queued, trouble, vacant } from '../core/ui.js';
import { liveEditor } from '../library/js/live.js';
import { image, toggle } from '../library/js/markdown.js';
import { allPaths, home, inNotes } from './home.js';
import { clean } from './naming.js';
import { web } from './notestore.js';
const WAIT = 700;
let toFile = () => {};
// show(path) opens a file in Folders.
export const onFile = show => { toFile = show; };
export const openFile = path => toFile(path);
// The notes open on a different page.
// Opens a note on the page Notes.
export const openNotes = path => { sessionStorage.libraryGo = JSON.stringify({ open: path.slice(home.dirs.notes.length + 1) }); visit('library/#notes'); };

// id: the start of each ID, for example “recipe”. page: the hash of the page. one, many: the words for the notes, with small letters.
// title: the name of the page. hint: the text of an empty note. text: the name of the text. start: the new note.
// acts, parts: the buttons and the parts of only this page. facts: the elements before the links.
// empty: { head, text, buttons } for a page without notes.
// fill(c, r): puts the data of a note in c.r. now(c): the data to save. draw(c): shows the data. close(c): ends the work for the note.
// groups(hits): [[name, notes]] for the list. row(r): the content of a row. words(r): the text for the search.
// folders(r): the names of the folders of a note in the list, with the first level first. Then two folders can have notes with equal names.
// titled(r): the name that shows. stem(c, name): the name of the file for a name that the person writes. side: elements at the right of the note.
// part: { shown() tells if the part of the page shows, reveal() shows it }. Then the page has its own title and its own button for a new note.
// make(): makes a new note in its own way, and gives it.
export function desk({ id, page, one, many, title, hint, text: about, start, store, acts = [], parts = [], facts: first = [], empty, fill: take, now: data, draw: show, close: end = () => {}, groups = hits => [['', hits]], row = r => [r.name], words: said = r => `${r.name} ${r.body}`, folders, titled = r => r.name, stem = (_, text) => clean(text), side = [], part, make = () => store.add(start) }) {
  const up = one[0].toUpperCase() + one.slice(1), key = `chezMoi${id[0].toUpperCase()}${id.slice(1)}`, LAST = key, WIDTH = `${key}List`, DRAFT = `${key}Draft`, SHUT = `${key}Shut`, box = $(`#${page}`), p = name => $(`#${id}-${name}`);
  const small = (name, picture, label) => `<button id="${id}-${name}" aria-label="${label}" title="${label}">${sign(picture)}</button>`, quiet = (name, picture, label) => `<button id="${id}-${name}" class="quiet">${sign(picture)}${label}</button>`;
  box.classList.add(part ? 'desk-view' : 'desk');
  box.innerHTML = `${part ? '' : `<div class="top"><h1>${title}</h1><button class="solid" id="${id}-new" data-keys="N" aria-label="New ${one}" title="New ${one} (N)">${sign('plus')}<span>New ${one}</span></button></div>`}
    <div id="${id}-none" class="soft" role="status"></div>
    <div id="${page}-in" class="desk-in" hidden>
      <div id="${id}-side" class="desk-side"><div id="${id}-list" class="desk-list"></div><p id="${id}-miss" class="soft" role="status" hidden>No ${one} has these words.</p></div>
      <div id="${id}-main" class="desk-main">
        <p id="${id}-blank" class="soft">Select a name in the list.</p>
        <article id="${id}" class="desk-note" aria-label="${up}" hidden>
          <div class="desk-head">${small('back', 'chevron-left', 'Back to the list')}<input id="${id}-name" class="desk-name" aria-label="Name" maxlength="100" autocomplete="off" spellcheck="false"><span id="${id}-say" class="desk-say" role="status"></span></div>
          <div id="${id}-acts" class="desk-acts">${quiet('notes', 'notebook-pen', 'Open in Notes')}${quiet('obsidian', 'external-link', 'Open in Obsidian')}${quiet('drop', 'archive', 'Move to the Archive')}</div>
          <div id="${id}-clash" class="desk-clash" role="alert" hidden></div>
          <div id="${id}-facts" class="desk-facts"><div id="${id}-web" class="desk-web"><ul id="${id}-links" aria-label="Links"></ul>${quiet('plus', 'plus', 'Link')}<form id="${id}-link" novalidate hidden><input type="url" aria-label="Address of a web page" placeholder="https://" autocomplete="off"><button class="solid">Add</button><button type="button" id="${id}-cancel" aria-label="Cancel" title="Cancel">${sign('x')}</button><p id="${id}-wrong" role="alert"></p></form></div></div>
          <div id="${id}-text" class="desk-text" role="textbox" aria-multiline="true" tabindex="0" aria-label="${about}" data-placeholder="${hint}" spellcheck="true"></div>
        </article>
      </div>
      <aside id="${id}-aside" class="desk-aside" hidden></aside>
    </div>`;
  p('acts').prepend(...acts);
  p('facts').prepend(...first);
  p('facts').after(...parts);
  p('aside').append(...side);
  const text = p('text'), name = p('name'), inner = $(`#${page}-in`), list = p('list');
  let cur = null, timer, saving = Promise.resolve(), pics = [], query = '', shown = false, drawn = '', begun = false;
  const shut = new Set(JSON.parse(localStorage[SHUT] || '[]')), keepShut = () => { localStorage[SHUT] = JSON.stringify([...shut]); };

  /* Saving */
  // The text that shows, and the data, as one note.
  const now = () => ({ ...cur.r, ...data(cur), id: cur.r.id || (cur.r.id = crypto.randomUUID().slice(0, 8)), body: text.value });
  function stash() { if (cur?.dirty) try { localStorage[DRAFT] = JSON.stringify({ path: cur.path, base: cur.base, body: text.value, r: now() }); } catch (e) { console.warn(e); } }
  function later() { clearTimeout(timer); timer = setTimeout(flush, WAIT); }
  function flush() { clearTimeout(timer); return saving = saving.then(put, put); }
  // Gives true when the file has the text.
  async function put() {
    const c = cur;
    if (!c?.dirty) return true;
    if (c.clash) return false;
    c.dirty = false;
    c.busy = true;
    try {
      const got = await store.save(c.path, now(), c.base);
      if (got.text != null) { c.base = got.text; if (cur === c) say(''); delete localStorage[DRAFT]; return true; }
      c.dirty = true;
      c.clash = got;
      stash();
      if (cur === c) clash();
    } catch (e) { c.dirty = true; stash(); if (cur === c) say('Not saved'); trouble(e); } finally { c.busy = false; }
    return false;
  }
  const touch = () => { if (!cur) return; cur.dirty = true; later(); };
  const say = words => { p('say').textContent = words; };
  // Two different texts: the person selects one, and the other one goes to the Archive.
  function clash() {
    const c = cur, part = p('clash'), gone = c?.clash?.gone;
    part.hidden = !c?.clash;
    if (part.hidden) return;
    const act = (words, picture, fn) => { const b = button(words, picture); b.onclick = once(fn); return b; }, done = () => { delete localStorage[DRAFT]; };
    part.replaceChildren(el('p', '', gone ? `This ${one} is not in its folder now. A different app moved it or gave it a new name. Your last text is still here.` : `A different app changed this ${one} while you wrote. Select the text to use. The app puts a copy of the other text in the Archive.`), ...gone ? [
      act(`Save as a new ${one}`, 'file-plus', async () => { const r = await store.add({ ...now(), name: c.name }); done(); cur = null; await open(r); }),
      act('Close it', 'x', async () => { await store.spare(`${c.name} (last text)`, text.value); done(); cur = null; close(); }),
    ] : [
      act('Use my text', 'pencil', async () => { await store.spare(`${c.name} (other text)`, c.clash.other); Object.assign(c, { base: c.clash.other, clash: null, dirty: true }); clash(); await flush(); }),
      act('Use the other text', 'refresh-cw', async () => { await store.spare(`${c.name} (my text)`, text.value); done(); fill({ ...store.parse(c.clash.other), text: c.clash.other, name: c.name, path: c.path }); await flush(); }),
    ]);
  }
  // A text that the last visit did not save.
  async function recover() {
    let d = null;
    try { d = JSON.parse(localStorage[DRAFT] || 'null'); } catch {}
    if (!d) return;
    delete localStorage[DRAFT];
    // Before version 0.40.0, the notes were in a different place.
    d.path = join(store.folder(), d.path.split(`/${store.dir}/`).pop());
    const got = await store.save(d.path, d.r, d.base);
    if (got.text != null) return;
    await store.spare(`${stemOf(nameOf(d.path))} (last text)`, d.body);
    toast(`A different app changed a ${one} that was not saved. Your text is in 99 Archive › Notes › ${store.dir}.`);
  }

  /* One note */
  function free() { pics.forEach(u => URL.revokeObjectURL(u)); pics = []; }
  function fill(r) {
    if (cur) end(cur);
    free();
    cur = { path: r.path, name: r.name, base: r.text, r: { id: r.id, links: [...r.links] }, dirty: false, clash: null };
    take(cur, r);
    name.value = titled(r);
    text.value = r.body.trimEnd();
    $(`#${id}`).hidden = false;
    p('aside').hidden = !side.length;
    p('blank').hidden = true;
    localStorage[LAST] = r.path;
    say('');
    clash();
    linking(false);
    facts();
  }
  async function open(r, fresh = false) {
    if (!r) return;
    if (cur?.path !== r.path) {
      // The person can write in the old one during the save.
      do { if (!await flush() && cur) return; } while (cur?.dirty);
      fill(store.list().find(x => x.path === r.path) || r);
      p('main').scrollTop = 0;
    }
    inner.classList.add('open');
    if (unfold(r)) draw(); else mark();
    if (fresh) { name.focus(); name.select(); }
  }
  function close() {
    inner.classList.remove('open');
    if (cur) return;
    $(`#${id}`).hidden = p('aside').hidden = true;
    p('blank').hidden = false;
    free();
    delete localStorage[LAST];
    draw();
  }
  function facts() {
    if (!cur) return;
    drawLinks();
    p('obsidian').hidden = !noteLink(cur.path);
    show(cur, text.value.trim());
  }
  const host = url => new URL(url).hostname.replace(/^www\./, '');
  // Each link is one part with its own button to remove it.
  function drawLinks() {
    p('links').replaceChildren(...cur.r.links.map((url, n) => {
      const li = el('li'), a = el('a', 'web', host(url)), x = button('', 'x', 'small');
      Object.assign(a, { href: url, target: '_blank', rel: 'noopener noreferrer', title: url });
      a.prepend(icon(/(^|\.)(youtube\.com|youtu\.be)$/.test(host(url)) ? 'play' : 'external-link'));
      x.title = 'Remove this link';
      x.setAttribute('aria-label', `Remove the link to ${host(url)}`);
      x.onclick = () => {
        const c = cur;
        c.r.links.splice(n, 1);
        facts();
        touch();
        p('plus').focus();
        toast('The link is removed.', { label: 'Undo', run: () => { if (cur !== c) return; c.r.links.splice(n, 0, url); facts(); touch(); } });
      };
      li.append(a, x);
      return li;
    }));
  }
  function linking(on) {
    const form = p('link'), field = $('input', form);
    form.hidden = !on;
    p('plus').hidden = on;
    p('wrong').textContent = '';
    field.value = '';
    if (on) field.focus();
  }

  /* The text: the same editor as in Notes. */
  const noteOf = target => { const k = fold(nameOf(target)).replace(/\.md$/, ''); return store.list().find(r => fold(r.name) === k); };
  liveEditor(text, {
    scroller: p('main'),
    picture(src, words) {
      const i = image(src, words), file = src.replace(/^(\.\/)+/, ''), at = [store.folder(), join(store.folder(), 'attachments'), home.dirs.notes, join(home.dirs.notes, 'attachments'), join(home.dirs.resources, '33 Recipes'), home.dirs.inbox, ''];
      (async () => {
        for (const dir of at) if (dir != null && !file.split('/').includes('..')) {
          const h = await fileAt(home.handle, join(dir, file)).catch(() => null);
          if (h) { pics.push(i.src = URL.createObjectURL(await h.getFile())); return; }
        }
        i.replaceWith(el('span', 'soft', `Picture not found: ${src}`));
      })().catch(console.warn);
      return i;
    },
    follow({ url, target }) {
      if (url) { if (web(url)) window.open(url, '_blank', 'noopener'); return; }
      const r = target && noteOf(target), path = target && !r && linkIndex([allPaths()], home.dirs).resolve(target, store.folder());
      if (r) return void open(r).catch(trouble);
      if (path) return void flush().then(() => (inNotes(path) && /\.md$/i.test(path) ? openNotes : toFile)(path)).catch(trouble);
      if (target) toast(`“${target}” is not in the home folder.`);
    },
    check(n) { text.change(toggle(text.value, n)); },
  });
  text.addEventListener('input', () => { facts(); touch(); });
  name.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); name.blur(); text.focus(); } };
  name.onchange = queued(async () => {
    const c = cur, next = clean(name.value) && stem(c || {}, name.value), old = () => c ? titled(c) : '';
    if (!c || next === c.name) return void (name.value = old());
    if (!next || store.list().some(r => r.path !== c.path && fold(r.name) === fold(next) && (!folders || dirOf(r.path) === dirOf(c.path)))) { name.value = old(); return toast(next ? `The name “${next}” is already in use.` : `Write the name of the ${one}.`); }
    try {
      if (!await flush()) throw new Error(`The ${one} is not saved, so its name did not change.`);
      const r = await store.rename(c.path, next);
      Object.assign(c, { path: r.path, name: r.name });
      if (cur === c) { name.value = titled(r); localStorage[LAST] = r.path; facts(); }
      draw();
    } catch (e) { if (cur === c) name.value = old(); trouble(e); }
  });

  /* The buttons */
  p('plus').onclick = () => linking(true);
  p('link').onsubmit = e => {
    e.preventDefault();
    const url = web($('input', p('link')).value);
    if (!url) return void (p('wrong').textContent = 'This is not a web link. Start it with https://');
    if (!cur.r.links.includes(url)) { cur.r.links.push(url); touch(); }
    linking(false);
    facts();
    p('plus').focus();
  };
  p('link').onkeydown = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); linking(false); p('plus').focus(); } };
  p('cancel').onclick = () => { linking(false); p('plus').focus(); };
  p('back').onclick = () => { inner.classList.remove('open'); $('[aria-current=true]', list)?.focus(); };
  p('drop').onclick = once(async () => {
    const c = cur;
    if (!await flush()) return;
    const undo = await store.drop(c.path);
    if (cur === c) { end(c); cur = null; close(); }
    toast(`“${c.name}” is in 99 Archive › Notes › ${store.dir}.`, { label: 'Undo', run: once(async () => open(await undo())) });
  });
  p('notes').onclick = () => flush().then(() => openNotes(cur.path)).catch(trouble);
  p('obsidian').onclick = async () => { await flush(); location.href = noteLink(cur.path); };
  const create = once(async () => { await flush(); const r = await make(); if (r) await open(r, !folders); });
  if (!part) p('new').onclick = create;

  /* The list */
  p('side').after(grip({
    part: p('side'), box: inner, label: `Width of the list of ${many}`, least: 160, most: 480, width: +localStorage[WIDTH] || 240,
    put(w, keep) { p('side').style.setProperty('--wide', `${w}px`); if (keep) localStorage[WIDTH] = w; },
    names: () => $$('button', list),
  }));
  // Opens the folders above a note in the list.
  const under = r => folders ? folders(r).map((_, n, all) => all.slice(0, n + 1).join('/')) : [];
  function unfold(r) { const hit = under(r).filter(d => shut.delete(d)).length > 0; if (hit) keepShut(); return hit; }
  const mark = () => $$('button', list).forEach(b => b.setAttribute('aria-current', b.dataset[id] === cur?.path));
  list.onkeydown = e => {
    const all = $$('button', list), to = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!to || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    all[all.indexOf(document.activeElement) + to]?.focus();
  };
  list.addEventListener('keydown', e => {
    const b = e.target.closest('[aria-expanded]'), want = { ArrowRight: 'false', ArrowLeft: 'true' }[e.key];
    if (b && want && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); if (b.getAttribute('aria-expanded') === want) b.click(); }
  });
  // The folders in one level, and then the notes without a folder there.
  function branch(notes, depth = 0, at = '') {
    const ul = el('ul'), by = Map.groupBy(notes, r => folders(r)[depth] || '');
    for (const [dir, l] of by) if (dir) {
      const li = el('li', 'dir'), b = el('button'), path = join(at, dir), on = !!query || !shut.has(path);
      b.append(icon('chevron-right'), el('b', '', dir), el('small', '', l.length));
      b.setAttribute('aria-expanded', on);
      b.dataset.dir = path;
      b.onclick = () => { if (!shut.delete(path)) shut.add(path); keepShut(); draw(); $(`[data-dir="${CSS.escape(path)}"]`, list)?.focus(); };
      li.append(b);
      if (on) li.append(branch(l, depth + 1, path));
      ul.append(li);
    }
    ul.append(...(by.get('') || []).map(line));
    return ul;
  }
  // A row without a file has make(), which makes the note.
  function line(r) {
    const li = el('li'), b = el('button');
    b.append(...row(r));
    b.dataset[id] = r.path || '';
    b.title = r.name;
    b.onclick = r.make || (() => open(r).catch(trouble));
    li.append(b);
    return li;
  }
  function draw() {
    const on = part ? part.shown() : !box.hidden;
    if (shown && !on) flush();
    shown = on;
    if (!on) return;
    const have = store.has(), all = store.list(), hits = all.filter(r => query.split(/\s+/).every(w => fold(said(r)).includes(w))), shelves = groups(hits, !query).filter(([, l]) => l.length), face = JSON.stringify([have, shelves.map(([n, l]) => [n, l.map(r => [r.path, ...row(r).map(x => x.textContent ?? x)])]), folders && [...shut], !!query]);
    if (!part) p('new').hidden = !have;
    inner.hidden = !have || !all.length;
    p('none').replaceChildren(...!have ? [needsHome(`Your ${many} show here.`, () => { location.hash = ''; })] : all.length ? [] : [vacant(empty.head, empty.text, ...empty.buttons || [])]);
    if (face !== drawn) {
      drawn = face;
      list.replaceChildren(...shelves.flatMap(([head, l]) => { const ul = folders ? branch(l) : el('ul'); if (!folders) ul.append(...l.map(line)); if (head) ul.setAttribute('aria-label', head); return [...head ? [el('h2', '', head)] : [], ul]; }));
      p('miss').hidden = hits.length > 0;
    }
    // A change from a different app shows when the person has no text that is not saved, and no text that the app saves now.
    if (cur && !cur.dirty && !cur.busy && !cur.clash) {
      const r = all.find(x => x.path === cur.path) || cur.r.id && all.find(x => x.id === cur.r.id);
      if (!r) { end(cur); cur = null; close(); return; }
      if (r.path !== cur.path || r.text !== cur.base) fill(r);
      else facts();
    }
    // A wide window always shows one note.
    if (!cur && all.length) fill(all.find(r => r.path === localStorage[LAST]) || all[0]);
    mark();
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { stash(); flush(); } });
  addEventListener('pagehide', () => { stash(); flush(); });
  return {
    draw, flush, touch, facts, create, open,
    get now() { return cur; },
    text: () => text.value.trim(),
    // The search box at the top of the page.
    find(words) { query = fold(words.trim()); draw(); },
    rows: () => $$(`[data-${id}]`, list),
    // Goes to the page and opens one note.
    go(r) {
      $$('dialog[open]').forEach(d => d.close());
      part?.reveal();
      open(r).catch(trouble);
      if (!part) location.hash = `#${page}`;
    },
    // Runs after each scan of the home folder. A note that a different page asks for opens.
    async ready() {
      if (!store.has()) return;
      if (!begun) { begun = true; await recover().catch(trouble); }
      const wish = sessionStorage[`${id}Go`];
      delete sessionStorage[`${id}Go`];
      const r = wish && store.list().find(r => r.path.endsWith(`/${wish}`));
      if (r) await open(r);
    },
  };
}
