// The list of all items that wait for a place: new drops, files and folders in the Inbox, and loose files in the home folder.
// AI suggests a place, and the person approves it. New items are copied, and items that are already in the home folder are moved.
import { ask, icon, toast } from '../lib/shared-ui/js/index.js';
import { $, count, el } from '../core/dom.js';
import { label } from '../core/ai.js';
import { permit as allow } from '../core/consent.js';
import * as store from '../core/folders.js';
import { isBook, markBooks, PARTS } from '../core/folders.js';
import * as prefs from '../core/prefs.js';
import { nameOf } from '../core/disk.js';
import { folderFor } from '../library/js/dewey.js';
import { examine, nameOfBook, subjectOf, subjects } from './bookname.js';
import { described } from '../core/add.js';
import { opening, readable } from '../core/opening.js';
import { enter } from '../core/frame.js';
import { ai, suggest } from './ai.js';
import { names } from '../core/catalog.js';
import * as disk from './home.js';
import { home } from './home.js';
import { clean, deep, rename } from './naming.js';
import { guess } from './para.js';
import { button, once, queued, trouble, vacant } from '../core/ui.js';
import { visit } from '../core/full.js';
import { guideText } from './guides.js';
import { FILE } from './standard.js';
import { bunch, lesson, reply } from './place.js';
const FEW = 5, MANY = 200;

// tools: { settings, rescan }
export async function sorter({ settings, rescan, showFile }) {
  // By path. A plan is { part, sub, name, why, by, sure, pick }. For a book it also has { author, title, set, note, looked }.
  let plans = new Map((await store.get('plans').catch(() => null) || []).filter(([, p]) => !p.part || PARTS.some(x => x.id === p.part)));
  // Why the AI gave no place, by path.
  const missed = new Map();
  let abouts = new Map(await store.get('abouts').catch(() => null) || []);
  let drops = [], all = false, working = null, asked = 0, said = '', queue = Promise.resolve(), shown = 0;
  const items = () => [...drops, ...home.waiting];
  // Files of one group are together in the list, and a short list does not divide a group.
  function visible() {
    const list = items(), by = new Map(), groupOf = i => plans.get(i.path)?.group || i.path;
    for (const i of list) { const g = groupOf(i); if (!by.has(g)) by.set(g, []); by.get(g).push(i); }
    const out = [...by.values()].flat();
    let n = all ? MANY : FEW;
    while (n < out.length && groupOf(out[n]) === groupOf(out[n - 1])) n++;
    return out.slice(0, n);
  }
  const chosen = () => visible().filter(i => plans.get(i.path)?.pick && plans.get(i.path).part);
  const settled = i => plans.has(i.path) && !/^File /.test(plans.get(i.path).by);
  const keep = () => {
    const mine = map => [...map].filter(([p]) => !drops.some(d => d.path === p));
    Promise.all([store.set('plans', mine(plans)), store.set('abouts', mine(abouts))]).catch(console.warn);
  };
  function simple(i) {
    const g = guess(i.name, home.subs, { folder: i.folder, about: abouts.get(i.path), fresh: i.fresh });
    const mine = home.marked.has(i.path), book = i.folder ? i.books && (mine || !i.fresh && !i.inside.some(n => /\.pdf$/i.test(n))) : mine;
    if (book) plans.set(i.path, { part: 'library', sub: '', name: i.name, why: mine ? 'You added this as a book.' : 'All the files in this folder are books.', by: 'File type', sure: false, pick: false });
    else if (g) plans.set(i.path, { ...g, pick: false });
    else plans.delete(i.path);
  }
  // After a scan: forget the items that are gone, and give simple suggestions for new ones.
  function sync() {
    const paths = new Set(items().map(i => i.path));
    for (const map of [plans, abouts]) for (const p of map.keys()) if (!paths.has(p)) map.delete(p);
    for (const i of home.waiting) { const p = plans.get(i.path); if (!p || home.marked.has(i.path) && p.part !== 'library' && p.by !== 'You' && !p.edited) simple(i); }
    keep();
    look();
  }

  /* Books */
  const books = i => i.folder ? i.books : isBook(i.name), onShelf = i => plans.get(i.path)?.part === 'library' && books(i);
  // Finds the author, the title, and the subject of each new book, one book at a time. During the work of the AI, it waits.
  let looks = Promise.resolve();
  const look = () => looks = looks.then(async () => {
    for (let i; !working && home.dirs.library && (i = items().find(i => !i.folder && onShelf(i) && !plans.get(i.path).looked));) {
      const was = plans.get(i.path), known = prefs.get('organise', {});
      // Open Library gets the title only when the file is clearly a book, and the person did not stop this in Organise.
      const online = !(known.version && known.online === false) && (was.by === 'You' || home.marked.has(i.path) || !/\.pdf$/i.test(i.name));
      const got = await examine(i.name, await Promise.resolve(i.fresh ? i.files[0].file : disk.fileOf(i.path)).catch(() => null), { online, card: was.card }).catch(e => { console.warn(i.name, e); return null; });
      // The person or the AI changed the plan during the search, so the app examines the book again.
      if (plans.get(i.path) !== was) continue;
      const sub = was.typed ? was.sub : got?.set.ddc ? folderFor(got.set.ddc, home.shelves) || '' : was.sub, sure = !was.typed && !!got?.sure && was.fits !== false;
      plans.set(i.path, { ...was, looked: true, sub, ...got && !was.typed && { author: got.author, title: got.title, set: got.set, name: was.held ? was.name : got.name, sure, pick: was.pick || sure },
        note: !sub ? 'The app did not find the subject. Write one, or the book goes to 000 General.' : got?.from && !was.typed ? `The subject is from ${got.from === 'AI' ? 'the AI' : got.from}.` : '' });
      if (sure && !visible().includes(i)) all = true;
      keep();
      draw();
    }
  }).catch(console.warn);

  /* AI */
  // An online AI gets data only after a yes.
  const permit = (m, n) => allow(m, 'agreedAll', 'data', `the name, size, and date of ${count(n, 'item')}, your descriptions, and the names of your subfolders. For a folder, it also gets the names of some files.${settings.contents ? ' It also gets text from the first pages of PDFs, EPUBs, and text files, up to 1,200 characters each.' : ' It does not get the contents.'}`, { more: settings.contents });
  // A second request waits for the first one.
  // The model stays the same, because the yes of the person is for its company.
  const run = (list, again, m = ai.model) => queue = queue.then(() => work(list, again, m)).catch(trouble);
  async function work(list, again, m) {
    list = list.filter(i => items().includes(i));
    if (!m || !list.length) return;
    const stop = working = new AbortController();
    said = `${label(m)} examines ${count(list.length, 'item')}…`;
    draw();
    try {
      const rows = [];
      for (const i of list) {
        if (settings.contents && !i.folder && readable(i.name)) said = `The app reads the first pages of ${i.name}…`;
        status();
        rows.push({ ...i, about: abouts.get(i.path) || '', start: await startOf(i), book: home.marked.has(i.path) && books(i) });
        stop.signal.throwIfAborted();
      }
      said = `${label(m)} examines ${count(list.length, 'item')}…`;
      draw();
      for (const r of rows) missed.set(r.path, noPlace(r));
      const linked = await disk.linked();
      const got = new Set(), start = Date.now();
      await suggest(m, rows, home.subs, { signal: stop.signal, linked, shelves: home.shelves, standard: home.standard, inside: disk.inside, found(answers, done) {
        for (const path of answers.keys()) missed.delete(path);
        for (const [path, a] of answers) {
          got.add(path);
          const was = plans.get(path);
          // The work of the person during the search stays.
          if (was?.edited >= start || !again && was?.by === 'You') continue;
          plans.set(path, { ...a, pick: a.sure });
        }
        said = `${done} of ${count(list.length, 'item')} examined`;
        // The person must see each item that is selected.
        if (items().some(i => plans.get(i.path)?.pick && !visible().includes(i))) all = true;
        keep();
        draw();
      } });
      if (got.size < list.length) toast(`The AI found no place for ${count(list.length - got.size, 'item')}. Select a folder, or write a longer description.`);
    } catch (e) { trouble(e); } finally {
      working = null;
      draw();
      look();
    }
  }
  const startOf = i => settings.contents && !i.folder ? (i.fresh ? opening(i.files[0].file, i.name) : disk.startOf(i)).catch(e => { console.warn(i.name, e); return ''; }) : Promise.resolve('');
  const noPlace = r => /\.pdf$/i.test(r.name) && settings.contents && !r.start ? 'The app found no text in this PDF. Possibly it is a scan. Write a description, or select a folder.' : 'The AI did not find a folder for this item. Write a longer description, or select a folder.';
  // A suggestion for one file, for the Edit window. Gives { part, sub, name, why, sure }, or null when the person does not permit the AI.
  async function advise(item, about, signal) {
    const m = ai.model;
    if (!m || !await permit(m, 1)) return null;
    const row = { ...item, about, start: await startOf(item) };
    let got;
    signal.throwIfAborted();
    await suggest(m, [row], home.subs, { signal, linked: await disk.linked(), shelves: home.shelves, standard: home.standard, inside: disk.inside, found: a => { got = a.get(item.path); } });
    return got ? { ...got, why: `${got.why}${got.ask ? ` ${got.ask.text}` : ''}` } : { part: '', why: noPlace(row) };
  }
  async function askAI() {
    // Items that have an answer from AI or from the person are not sent again, unless all of them have one.
    const open = items().filter(i => !settled(i)), list = open.length ? open : items();
    const m = ai.model;
    if (await permit(m, list.length)) run(list, !open.length, m);
  }

  /* New items */
  // Gives false when the person does not permit the AI.
  async function add(list, about) {
    if (ai.model && !await permit(ai.model, list.length)) return false;
    drops.push(...list);
    for (const i of list) { abouts.set(i.path, about); simple(i); }
    draw();
    enter($('#sort'));
    run(list);
    look();
    return true;
  }
  async function toInbox(list, about, progress) {
    const { added, failed } = await disk.add(list.map(item => ({ item, about })), { keep: true, progress });
    for (const a of added) abouts.set(a.to, about);
    // The scan finds the new paths, so save the descriptions after it.
    const mine = added.map(a => a.to);
    await rescan(() => { for (const p of mine) abouts.set(p, about); });
    toast(failed.length ? `${count(failed.length, 'file was', 'files were')} not copied. ${failed[0].error}` : `${count(added.length, 'item is', 'items are')} in the Inbox. The originals did not move.`);
    return !!added.length;
  }
  // Books need no description. Each book is an item of its own, also when it comes in a folder, because it has a subject of its own.
  async function toLibrary(list, progress) {
    const each = list.flatMap(i => i.folder ? i.files.filter(f => isBook(f.path)).map((f, n) => ({ ...i, path: `${i.path}/${n}`, name: nameOf(f.path), folder: false, files: [{ path: nameOf(f.path), file: f.file }] })) : [i]);
    const { added, failed } = await disk.add(each.map(item => ({ item })), { keep: true, progress });
    await markBooks(added.map(a => a.to));
    await rescan();
    toast(failed.length ? `${count(failed.length, 'file was', 'files were')} not copied. ${failed[0].error}` : `${count(added.length, 'book is', 'books are')} in the Inbox. You can read a book before you sort it.`, added.length ? { label: 'Open Library', run: () => visit('library/') } : undefined);
    return !!added.length;
  }

  /* Approval */
  const approve = once(async () => {
    const rows = chosen().map(item => ({ item, about: abouts.get(item.path) || '', ...plans.get(item.path) })), shelf = rows.filter(r => disk.forLibrary(r.item, r)), rest = rows.filter(r => !shelf.includes(r)), fresh = rest.filter(r => r.item.fresh), here = rest.filter(r => !r.item.fresh);
    if (!rows.length || working) return;
    // A changed folder is a lesson for the next related file.
    const ids = [], failed = [], learned = rows.filter(r => r.edited && r.part !== 'library').map(lesson).filter(Boolean);
    const progress = (n, of) => { const s = $('#actions .say'); if (s) s.textContent = `${n} of ${of} files copied`; };
    let done = 0;
    try {
      if (shelf.length) {
        const r = await disk.fileBooks(shelf.map(r => ({ ...r, set: Object.fromEntries(Object.entries({ ...r.set, title: r.title, author: r.author }).filter(([, v]) => v)) })), progress);
        drops = drops.filter(i => !r.gone.has(i.path));
        failed.push(...r.failed);
        ids.push(...r.ids);
        done += r.moved;
      }
      if (fresh.length) {
        const r = await disk.add(fresh, { progress });
        drops = drops.filter(i => !r.gone.has(i.path));
        failed.push(...r.failed);
        if (r.id) ids.push(r.id);
        done += r.added.length;
      }
      if (here.length) {
        const r = await disk.apply(here);
        failed.push(...r.failed);
        if (r.id) ids.push(r.id);
        done += r.moved;
      }
      if (done && !failed.length && learned.length) await disk.remember(learned).catch(console.warn);
    } finally { await rescan(); }
    const back = done ? { label: 'Undo', run: () => undo(ids) } : undefined;
    toast(failed.length ? `${count(failed.length, 'file')} did not go to the new place. ${failed[0].error}` : `${count(done, 'item is', 'items are')} in place.`, back);
  });
  const undo = queued(async ids => {
    let n = 0, left = 0, added = 0, bare = 0;
    try {
      for (const id of [...ids].reverse()) {
        // The Library moves its books back to the Inbox. A book from a different place then goes back with the next change.
        if (id.book) { const k = await disk.unshelve(id.book) - id.moved; n += k; added += k; continue; }
        const r = await disk.undo(id); n += r.back; bare += r.bare || 0; left += r.left; if (r.added) added += r.back;
      }
    } finally { await rescan(); }
    toast(left ? `${count(n, 'file')} moved back. ${count(left, 'file')} stayed, because it moved again or its old place is in use.`
      : !n && bare ? 'The folder is in its old place.'
      : added === n ? `${count(n, 'file is', 'files are')} in the Inbox now.` : `${count(n, 'file')} moved back.${added ? ' The copies are in the Inbox.' : ''}`);
  });

  /* Questions and groups */
  const facts = i => ({ ...i, about: abouts.get(i.path) || '' });
  const regroup = () => bunch(home.standard, items().filter(i => plans.get(i.path)?.facts).map(file => ({ file, plan: plans.get(file.path) })), disk.inside);
  // The answer is also for the other files that have the same question about the same thing.
  function settleOne(i, choice) {
    const mine = plans.get(i.path), key = p => p.who || p.thing || '';
    for (const other of items()) {
      const p = plans.get(other.path);
      if (other !== i && !(p?.ask && key(p) && key(p) === key(mine) && p.ask.text === mine.ask.text && p.sub === mine.sub)) continue;
      const next = reply(home.standard, p, choice, { ...facts(other), start: '' }, disk.inside(p.part, p.sub.split('/')[0]));
      plans.set(other.path, { ...p, ...next, edited: Date.now(), sure: !next.ask, pick: !next.ask });
    }
    regroup();
    keep();
    draw();
  }
  function question(i, plan) {
    const box = el('form', 'where-to'), row = el('div', 'row'), id = `asks-${++asked}`, title = el('p', '', plan.ask.text);
    title.id = id;
    box.setAttribute('role', 'group');
    box.setAttribute('aria-labelledby', id);
    row.append(...plan.ask.choices.map(c => { const b = button(c.text, '', 'chip'); b.onclick = () => settleOne(i, c); return b; }));
    if (plan.ask.free) {
      const input = Object.assign(el('input'), { maxLength: 60, autocomplete: 'off', placeholder: plan.ask.choices.length ? 'A different answer' : 'Your answer' }), go = button('', 'arrow-right', 'small');
      input.setAttribute('aria-labelledby', id);
      go.type = 'submit';
      go.setAttribute('aria-label', 'Use this answer');
      row.append(input, go);
      box.onsubmit = e => { e.preventDefault(); const text = clean(input.value, 60); if (text) settleOne(i, { text }); else input.focus(); };
    } else box.onsubmit = e => e.preventDefault();
    box.append(title, row);
    return box;
  }
  // The title of a group, with one mark for all its files.
  function heading(group, list) {
    const box = el('header', 'bunch'), tick = el('label', 'check'), pick = Object.assign(el('input'), { type: 'checkbox' }), name = el('p', '', group.split('/').at(-1)), split = button('Divide', 'ungroup', 'quiet');
    const mine = () => list.map(i => plans.get(i.path)), show = () => { const on = mine().filter(p => p?.pick).length; pick.checked = on === list.length; pick.indeterminate = on > 0 && on < list.length; };
    pick.setAttribute('aria-label', `Select all files of ${group.split('/').at(-1)}`);
    pick.onchange = () => { for (const i of list) plans.set(i.path, { ...plans.get(i.path), pick: pick.checked }); keep(); draw(); };
    name.append(el('small', '', `${count(list.length, 'related file')}, ${group.split('/').slice(1, -1).join(' › ')}`));
    split.title = 'Give each file its own place again';
    split.onclick = () => {
      for (const i of list) { const { alone, joined: _, group: _group, ...p } = plans.get(i.path); plans.set(i.path, { ...p, ...alone, single: true, ...alone && { why: p.why.replace(/ It goes with the other files for .*?\./, ''), sure: false, pick: false } }); }
      keep();
      draw();
    };
    tick.append(pick);
    box.append(tick, name, split);
    box.show = show;
    show();
    return box;
  }

  /* Drawing */
  function row(i) {
    const shelf = onShelf(i), plan = plans.get(i.path) || { part: '', sub: '', name: i.name, pick: false }, box = el('article', 'file');
    box.dataset.path = i.path;
    const tick = el('label', 'check'), pick = Object.assign(el('input'), { type: 'checkbox', checked: plan.pick, disabled: !plan.part });
    pick.setAttribute('aria-label', `Select ${i.name}`);
    tick.append(pick);
    const head = el('div', 'title'), tag = el('span', 'tag', i.fresh ? 'Copy' : 'Move');
    tag.title = i.fresh ? 'The app copies this item. The original stays in its place.' : 'This item is in your home folder. The app moves it.';
    head.append(icon(i.folder ? 'folder' : 'file'), el('p', 'old', i.name), tag);
    if (i.folder) head.append(el('small', '', count(i.total, 'file')));
    if (i.fresh) {
      const x = button('', 'x', '');
      x.setAttribute('aria-label', `Remove ${i.name}`);
      x.onclick = () => { drops = drops.filter(d => d !== i); plans.delete(i.path); draw(); };
      head.append(x);
    }
    const why = el('p', `why${plan.part && !plan.sure && plan.by !== 'You' ? ' doubt' : ''}`, plan.part ? `${plan.by === 'You' ? 'You selected this folder.' : `${plan.why} ${plan.sure ? '' : 'Examine this one.'} (${plan.by})`}${shelf && plan.note ? ` ${plan.note}` : ''}` : missed.get(i.path) || 'There is no suggestion. Select a folder.');
    const to = el('div', 'to'), field = (name, input, className = '') => { const l = el('label', `field ${className}`, name); l.append(input); return l; };
    const part = el('select'), sub = Object.assign(el('input'), { value: plan.sub, placeholder: 'None' }), name = Object.assign(el('input'), { value: plan.name });
    const about = Object.assign(el('input'), { value: abouts.get(i.path) || '', maxLength: 300, placeholder: 'It helps the AI. Write “owner: Name” to include the owner' });
    part.append(Object.assign(el('option', '', 'Select'), { value: '' }), ...PARTS.filter(p => p.id !== 'library' || books(i)).map(p => Object.assign(el('option', '', p.name), { value: p.id })));
    part.value = plan.part;
    const author = Object.assign(el('input'), { value: plan.author || '', placeholder: 'Not known' }), title = Object.assign(el('input'), { value: plan.title || '', placeholder: i.name });
    if (shelf) sub.placeholder = '000 General';
    sub.setAttribute('list', 'subs');
    sub.onfocus = () => $('#subs').replaceChildren(...(shelf ? subjects(home.shelves) : part.value ? [...names(part.value, home.subs), ...disk.inside(part.value, '').filter(p => p.includes('/'))] : []).map(s => Object.assign(el('option'), { value: s })));
    // The full path, as it will be in the home folder.
    const where = el('p', 'where'), place = () => {
      const path = disk.target(i, plans.get(i.path) || plan);
      where.hidden = !path;
      where.textContent = path.split('/').join(' › ');
      // The app replaces nothing, so the person must know about a second name before the approval.
      if (path && path !== i.path) disk.used(path).then(yes => { if (yes && path === disk.target(i, plans.get(i.path) || plan)) where.replaceChildren(path.split('/').join(' › '), el('small', '', 'This name is in use. The app adds a number to the new name.')); }).catch(() => {});
    };
    const asks = plan.ask && plan.part ? [question(i, plan)] : [];
    const change = (more, again) => {
      plans.set(i.path, { ...plans.get(i.path) || plan, ...more });
      keep();
      if (again) box.replaceWith(row(i));
      else place();
      status();
    };
    place();
    pick.onchange = () => change({ pick: pick.checked });
    part.onchange = () => { change({ part: part.value, sub: '', by: 'You', sure: true, why: '', pick: !!part.value, edited: Date.now(), ask: null, group: '', facts: null, looked: false, typed: false, card: null, fits: true, note: '' }, true), look(); };
    sub.onchange = () => { sub.value = shelf ? subjectOf(deep(sub.value), home.shelves) : deep(sub.value); const was = plans.get(i.path)?.ask; change({ sub: sub.value, edited: Date.now(), ask: null, group: '', facts: null, ...shelf && { typed: true, note: '' } }, !!was || shelf); };
    // The name of a book comes from its author and its title.
    author.onchange = title.onchange = () => { const by = clean(author.value, 60), called = clean(title.value, 170); change({ author: by, title: called, name: nameOfBook(by, called, i.name), typed: true, edited: Date.now() }); };
    name.onchange = () => { name.value = i.folder ? clean(name.value) || i.name : rename(i.name, name.value); change({ name: name.value }); };
    about.onchange = () => {
      const text = about.value.trim();
      // A new item always has a description.
      if (i.fresh && !described(text)) { about.value = abouts.get(i.path); return toast('A new item must have a description.'); }
      if (text) abouts.set(i.path, text);
      else abouts.delete(i.path);
      // The old answer was for the old description. A choice of the person stays.
      if (plans.get(i.path)?.by !== 'You' && !plans.get(i.path)?.typed) simple(i);
      keep();
      box.replaceWith(row(i));
      status();
      look();
    };
    to.classList.toggle('book', shelf && !i.folder);
    to.append(field('Folder', part), field(shelf ? 'Subject' : 'Subfolder', sub), ...shelf && !i.folder ? [field('Author', author), field('Title', title)] : [field('Name', name)], field(i.fresh ? 'Description' : 'Description (optional)', about, 'about'));
    box.append(tick, head, why, where, ...asks, to);
    return box;
  }
  function status() {
    const go = $('#approve'), open = $('#ask-ai');
    if (!go) return;
    const n = chosen().length, wait = items().filter(i => !settled(i)).length;
    go.lastChild.textContent = n ? `Approve ${count(n, 'item')}` : 'Approve';
    go.disabled = !n || !!working;
    if (!working) open.lastChild.textContent = wait ? 'Suggest with AI' : 'Suggest again';
    const can = items().slice(0, MANY).filter(i => plans.get(i.path)?.part), tick = $('#select-all');
    tick.disabled = !can.length || !!working;
    tick.checked = !!can.length && can.every(i => plans.get(i.path).pick);
    tick.indeterminate = !tick.checked && can.some(i => plans.get(i.path).pick);
    document.querySelectorAll('#sort .bunch').forEach(b => b.show());
    $('#actions .say').textContent = working ? said : ai.model ? `${count(items().length, 'item')} to sort` : ai.checked ? 'No AI is selected. Refer to Settings, AI.' : 'The app looks for AI.';
  }
  function notes() {
    const out = [];
    if (home.inboxDirs) out.push(`${count(home.inboxDirs, 'folder')} in the Inbox stayed there. The app cannot move apps, code repositories, empty folders, and very large folders.`);
    if (home.others.length) out.push(`The app does not sort these folders: ${home.others.slice(0, 8).join(', ')}${home.others.length > 8 ? ', and more' : ''}.`);
    const wrong = home.standard?.faults?.length, fault = el('p', 'note', `The app cannot use ${count(wrong || 0, 'line')} of ${FILE}. `), look = button('Show the file', '', 'quiet');
    look.onclick = () => showFile(FILE);
    fault.append(look);
    return [...wrong ? [fault] : [], ...out.map(t => el('p', 'note', t)), ...(home.guides || []).map(name => {
      const p = el('p', 'note', `${name} in your home folder does not name the folder standard, so ${name === 'AGENTS.md' ? 'Codex' : 'Claude Code'} does not know your rules. `), b = button('Show the text to add', '', 'quiet');
      b.onclick = once(async () => { if (await ask({ title: `Add this text to ${name}?`, text: guideText(), yes: 'Add' }) === true) { await disk.addGuide(name); draw(); } });
      p.append(b);
      return p;
    })];
  }
  function draw() {
    const box = $('#sort'), list = items();
    // The line in the menu shows only when there is work, or when its page is open.
    $('#nav-sort').hidden = !list.length && location.hash !== '#sort';
    $('#nav-sort').title = `${count(list.length, 'item')} without a place`;
    $('#badge').textContent = list.length;
    $('#badge').hidden = !list.length;
    // A new drawing keeps the field that the person uses, with its text.
    const now = box.contains(document.activeElement) && document.activeElement.closest('.file') && document.activeElement, path = now && now.closest('.file').dataset.path, index = now ? [...now.closest('.file').querySelectorAll('input,select')].indexOf(now) : -1, text = now?.value;
    if (!list.length) return void box.replaceChildren(vacant('All files are in a folder', 'Select + to add files.'), ...notes());
    const bar = el('div', 'actions g firm'), say = el('p', 'say'), open = button(working ? 'Stop' : '', working ? 'square' : 'sparkles'), go = button('', 'check', 'solid'), rows = el('div', 'card rows');
    say.setAttribute('role', 'status');
    bar.id = 'actions';
    open.id = 'ask-ai';
    go.id = 'approve';
    open.disabled = !working && !ai.model;
    open.onclick = () => working ? working.abort() : askAI().catch(trouble);
    go.onclick = approve;
    const every = el('label', 'check'), tick = Object.assign(el('input'), { type: 'checkbox', id: 'select-all' });
    // An item without a folder cannot move, so it stays without a mark. The list shows all items that are selected.
    tick.onchange = () => {
      const on = tick.checked;
      if (on) all = true;
      for (const i of items().slice(0, MANY)) { const p = plans.get(i.path); if (p?.part) plans.set(i.path, { ...p, pick: on }); }
      keep();
      draw();
      $('#select-all').focus();
    };
    every.append(tick, 'Select all');
    every.title = 'Select all items that have a folder';
    bar.append(every, say, open, go);
    let last = '';
    const seen = visible();
    for (const i of seen) {
      const g = plans.get(i.path)?.group || '';
      if (g && g !== last) rows.append(heading(g, seen.filter(x => plans.get(x.path)?.group === g)));
      const r = row(i);
      r.classList.toggle('in', !!g);
      rows.append(r);
      last = g;
    }
    const more = [];
    if (list.length > FEW) {
      const b = button(all ? `Show the first ${FEW}` : `Show all ${list.length.toLocaleString('en')}`, 'chevron-down');
      b.id = 'show-all';
      b.setAttribute('aria-expanded', all);
      b.onclick = () => { all = !all; draw(); if (all) enter(...[...$('#sort .rows').children].slice(FEW, FEW + 12)); };
      more.push(b);
      if (all && list.length > MANY) more.push(el('p', 'note', `The page shows the first ${MANY} items. Approve them to see more.`));
    }
    box.replaceChildren(bar, rows, ...more, ...notes());
    status();
    if (list.length && !shown) enter(bar, rows);
    shown = list.length;
    const again = now && [...rows.children].find(r => r.dataset.path === path)?.querySelectorAll('input,select')[index];
    if (again) { if (again.type !== 'checkbox' && again.tagName === 'INPUT') again.value = text; again.focus(); }
  }
  return { add, advise, toInbox, toLibrary, count: () => items().length, sync, draw, undo, working: () => !!working,
    reset() { working?.abort(); drops = []; plans = new Map(); abouts = new Map(); all = false; } };
}
