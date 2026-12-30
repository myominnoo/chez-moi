// The Organize window. It is the same on all pages: a review of names and folders, duplicates, the archive, and the history.
// Two parts give it the data: library/js/organize.js for the books, with Dewey subjects, and js/organize.js for all other files, with the
// folder standard. The selected folder (the scope) tells which of the two is in use. This file does not change the files itself.
import { ask, flip, glide, toast } from '../lib/shared-ui/js/index.js';
import { best, isLocal, label as nameOfModel, owner } from './ai.js';
import { changeList, searchField } from './changes.js';
import { $, $$, count, el, icon } from './dom.js';
import { nameOf, stemOf } from './disk.js';
import { able, allowed, homeFolder, locate } from './folders.js';
import { mod } from './shortcuts.js';
import { closable, vacant } from './ui.js';
import { visit } from './full.js';
import { pickFolder } from '../library/js/picker.js';
const TABS = [['review', 'list-checks', 'To review'], ['twins', 'files', 'Duplicates'], ['archived', 'archive', 'Archive'], ['past', 'history', 'History']], FEW = 60;
document.body.insertAdjacentHTML('beforeend', `<dialog id="organize" class="dialog window" aria-labelledby="org-title">
  <div class="bar"><h2 id="org-title" tabindex="-1" autofocus>Organize</h2><button type="button" data-shut aria-label="Close" title="Close">${icon('x')}</button></div>
  <div id="org-tabs" class="tabs" role="group" aria-label="Organize">${TABS.map(([id, sign, name]) => `<button type="button" data-org="${id}">${icon(sign)}<span>${name}</span></button>`).join('')}</div>
  <div id="org-scope" role="group" aria-label="Folder to look in"></div>
  <div id="org-body"></div>
</dialog>
<div id="org-bar" class="g firm" role="status" hidden><span id="org-say"></span><button id="org-stop" class="quiet" hidden>${icon('square')}Stop</button><button id="org-do" class="solid">${icon('folder-pen')}Rename and move</button></div>`);

/* Small parts for the window */
// A button with a sign and a text, or with only a sign and a name.
export const button = (cls, sign, text, act, label) => {
  const b = el('button', cls);
  b.innerHTML = sign ? icon(sign) : '';
  if (text) b.append(el('span', '', text));
  if (label) { b.title = label; b.setAttribute('aria-label', label); }
  b.onclick = act;
  return b;
};
export const nothing = (sign, text) => { const p = el('p', 'nothing'); p.innerHTML = icon(sign); p.append(text); return p; };
// A text with a row of buttons below it.
export function lead(text, ...buttons) {
  const box = el('div', 'lead'), acts = el('div', 'acts');
  acts.append(...buttons);
  box.append(el('p', '', text), ...buttons.length ? [acts] : []);
  return box;
}
export function card(head, text, ...buttons) {
  const box = el('section', 'help'), acts = el('div', 'acts');
  acts.append(...buttons);
  box.append(el('h3', '', head), el('p', '', text), ...buttons.length ? [acts] : []);
  return box;
}
export const day = new Intl.DateTimeFormat([], { day: 'numeric', month: 'short', year: 'numeric' });
export const words = path => path.split('/').join(' › ');

// books(), files(): give the two parts. Each one starts only when the window needs it.
// models(): the models that are ready. chosen(): the model of the person. start(): the first scope: '', 'library', or 'notes'.
// opened(): asks for the permission again. reset(): tells the parts that the files can be different now.
export function organizer({ books, files, models, chosen, start, opened, reset }) {
  const page = closable($('#organize')), body = $('#org-body'), bar = $('#org-bar');
  let tab = 'review', where = '', dirs = {}, job = null, found = null, halted = false, rows = [], turn = 0, slow = 0, list = null, model = null, all = false;
  const shown = () => page.open, searching = () => !!job?.search;
  const inScope = path => !where || `${path}/`.startsWith(`${where}/`);
  const under = part => !!where && !!dirs[part] && `${where}/`.startsWith(`${dirs[part]}/`);
  // The Library is in Resources, so a scope above it has books too.
  const holds = part => !where || under(part) || !!dirs[part]?.startsWith(`${where}/`);

  /* One job at a time, with its progress in the bar */
  // A short job, without a Stop button, ends soon. The next job waits for it, so no command of the person is lost.
  // search: this job is a search for duplicates. It can start again later, so it waits for no job, and a command of the person ends it.
  async function work(text, fn, stop = true, search = false) {
    if (search && job) return;
    if (searching()) job.abort();
    while (searching() || job?.short) await job.done;
    if (job) return toast('Chez Moi is still busy with the last step.');
    const mine = job = new AbortController();
    const { promise, resolve } = Promise.withResolvers();
    Object.assign(mine, { done: promise, short: !stop, search });
    state(text, stop);
    try { return await fn(mine.signal, t => state(t, stop)); } catch (e) {
      if (e.name !== 'AbortError') { console.error(e); toast(e.message); }
    } finally {
      job = null;
      resolve();
      if (shown()) await draw();
      else state();
    }
  }
  // The person does not see the progress of quick work.
  function state(text, stop) {
    // The bar is in the window when it is open. If not, it is on the page.
    const at = shown() ? page : $('.frame');
    if (bar.parentNode !== at) at.append(bar);
    if (text) {
      $('#org-say').textContent = text;
      bar.classList.add('busy');
      $('#org-do').hidden = true;
      $('#org-stop').hidden = !stop;
      if (bar.hidden) slow ||= setTimeout(() => { bar.hidden = false; }, 350);
      return;
    }
    clearTimeout(slow);
    slow = 0;
    bar.classList.remove('busy');
    $('#org-stop').hidden = true;
    const n = tab === 'review' && shown() ? rows.filter(r => r.tick).length : 0;
    bar.hidden = !n;
    if (n) { $('#org-say').textContent = `${count(n, 'item')} selected`; $('#org-do').hidden = false; }
  }
  const still = () => state(job && $('#org-say').textContent, !$('#org-stop').hidden);
  $('#org-stop').onclick = () => job?.abort();
  $('#org-do').onclick = () => {
    const go = rows.filter(r => r.tick), by = Map.groupBy(go, r => r.apply);
    if (go.length) work('Moving…', async () => { for (const [apply, some] of by) await apply(some); }, false);
  };

  /* AI. A model on this computer, unless the person selects a different one */
  let looking = null;
  const find = () => looking ??= (async () => {
    list = await models().catch(() => []);
    if (!list.includes(model)) { const own = list.find(m => m.id === model?.id && m.base === model?.base), now = await chosen(); model = own || (now && isLocal(now) ? now : best(list.filter(isLocal))); }
    if (shown() && tab === 'review' && !job) draw();
  })().finally(() => { looking = null; });
  const theModel = async () => { if (!model) await find(); return model; };
  const noAI = () => list?.length ? 'Select an AI in the Organize window first.' : 'The app found no AI. Start Llama, Ollama, or LM Studio.';
  const by = m => m.name || m.id.split('/').pop();
  // The card that offers AI. can: what the AI can do. go: the text of the button. run(model): starts the work.
  function helper({ head, can, sends, go, run }) {
    if (!list) { find(); return card(head, 'The app looks for an AI on this computer…'); }
    if (!list.length) return card(head, `${can} The app found no AI. Start Llama, Ollama, or LM Studio, and then look again.`, button('quiet', 'refresh-cw', 'Look again', () => { list = null; draw(); }));
    const pick = el('select'), to = model && owner(model);
    pick.setAttribute('aria-label', 'AI to use');
    if (!model) pick.append(new Option('Select an AI', ''));
    for (const [server, some] of Map.groupBy(list, m => m.server)) {
      const g = el('optgroup');
      g.label = server;
      g.append(...some.map(m => new Option(by(m), String(list.indexOf(m)))));
      pick.append(g);
    }
    pick.value = model ? String(list.indexOf(model)) : '';
    pick.onchange = () => { model = list[pick.value]; draw(); };
    const b = button('solid', 'sparkles', go, () => run(model));
    b.disabled = !model;
    return card(head, `${can} ${!model ? 'Select an AI first.' : to ? `${sends} to ${to}.` : 'All data stays on this computer.'}`, pick, b);
  }

  /* To review */
  // One suggestion. r: { id, what, name, dir, dirText, was, why, doubt, tick, picture, apply(rows), put(change), rename(text), folders(button), open, ai, leave }.
  // A row without put() is only a message.
  function row(r) {
    const li = el('li', 'job'), mid = el('div', 'mid'), end = el('div', 'end');
    li.dataset.id = r.id;
    if (r.put) {
      const tick = el('label', 'check'), box = el('input'), name = el('textarea'), to = el('div', 'to'), old = r.name;
      box.type = 'checkbox';
      box.checked = r.tick;
      box.setAttribute('aria-label', `Rename or move ${r.what}`);
      const put = change => { r.put(change); box.checked = r.tick; state(); };
      box.onchange = () => put({ tick: box.checked });
      tick.append(box);
      name.rows = 1;
      name.value = r.folder ? old : stemOf(old);
      name.spellcheck = false;
      name.setAttribute('aria-label', `New name for ${r.what}`);
      name.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); name.blur(); } };
      name.onchange = () => { name.value = r.rename(name.value); put({ name: r.folder ? name.value : name.value + old.slice(stemOf(old).length), tick: true }); };
      const dir = button('choice', 'folder', r.dirText(r.dir), () => r.folders(dir, d => { dir.querySelector('span').textContent = r.dirText(d); put({ dir: d, tick: true }); }));
      dir.setAttribute('aria-label', `Folder for ${r.what}: ${r.dirText(r.dir)}`);
      dir.setAttribute('aria-haspopup', 'listbox');
      dir.insertAdjacentHTML('beforeend', icon('chevron-down'));
      to.append(name, dir);
      mid.append(to);
      li.append(tick);
    } else mid.append(el('b', '', nameOf(r.was)));
    const was = el('p', 'was');
    was.append(el('span', '', 'Now'), words(r.was));
    mid.append(was);
    if (r.doubt || r.why) {
      const p = el('p', 'why');
      if (r.doubt) p.append(el('b', 'needs', 'Needs you'), `${/[.?!]$/.test(r.doubt) ? r.doubt : `${r.doubt}.`} `);
      if (r.why) p.append(r.why);
      mid.append(p);
    }
    if (r.ai) end.append(button('', 'sparkles', '', r.ai, `Suggest a name and a folder for ${r.what} with AI`));
    if (r.open) end.append(button('', 'book-open', '', r.open, `Open ${r.what}`));
    if (r.leave) end.append(button('', 'x', '', () => r.leave().then(() => { draw(); toast('The app does not suggest this again.'); }, e => toast(e.message)), `Keep ${r.what} as it is`));
    li.append(...r.picture ? [r.picture] : [], mid, end);
    return li;
  }
  function jobs(head, some) {
    const top = el('div', 'lines'), ul = el('ul', 'jobs'), can = some.filter(r => r.put), on = can.length > 0 && can.every(r => r.tick), out = [top, ul];
    top.append(el('h3', '', `${head} (${some.length})`), ...can.length ? [button('link', '', on ? 'Select none' : 'Select all', () => { can.forEach(r => r.put({ tick: !on })); draw(); })] : []);
    // Many rows make the window slow, so the others come with a click. A selected row always shows.
    const see = all ? some : some.filter((r, i) => i < FEW || r.tick);
    ul.append(...see.map(row));
    if (see.length < some.length) out.push(button('link', 'chevron-down', `Show all ${some.length}`, () => { all = true; draw(); }));
    return out;
  }
  async function review() {
    rows = [];
    if (under('library')) { const got = await (await books()).review(inScope); rows = got.rows; return [...got.top, ...got.rows.length ? jobs('Books to rename or move', got.rows) : [], ...got.end]; }
    const got = await (await files()).review(inScope, where);
    rows = got.rows;
    // The books have rules of their own, so a click goes to them.
    const shelf = holds('library') ? [card('Books use Dewey subjects', 'The folder standard is for all other files. To examine the names and the subjects of your books, select the Library.', button('quiet', 'library', 'Review the Library', () => aim(dirs.library)))] : [];
    return [...got.top, ...got.groups.flatMap(([head, some]) => jobs(head, some)), ...got.end, ...shelf];
  }

  /* Duplicates */
  const TITLES = {
    same: ['Equal files', 'All the data in these files is the same. Keep one, and archive the others.'],
    copy: ['Possible copies', 'The names show a copy, but the data is different. Open the files before you select one.'],
    alike: ['Probably the same book', 'The titles match, but the files are different. Open them if you are not sure.'],
    formats: ['One book, two formats', 'Both can be useful. The text of an EPUB fits each screen, and a PDF keeps the printed pages.']
  };
  // A file of a group is { path: the full path, name, dir, facts, picture, open, worth, noted }. The group has archive(keep, others) and apart().
  const compare = () => work('The app compares the files…', async (signal, tell) => {
    found = null;
    // A search that stops, or that has an error, must not start again by itself.
    halted = true;
    const out = [];
    if (holds('library')) out.push(...await (await books()).twins(inScope, signal, tell));
    if (!signal.aborted) out.unshift(...await (await files()).twins(inScope, signal, tell));
    if (!signal.aborted) found = out;
  }, true, true);
  const chosenOf = new Map();
  function group(g, k) {
    const li = el('li', 'twins'), set = el('div', 'pair'), acts = el('div', 'acts'), key = li.dataset.id = g.files.map(f => f.path).join('\n'), many = g.files.length > 2, both = g.kind === 'formats';
    if (!g.files.some(f => f.path === chosenOf.get(key))) chosenOf.set(key, g.files.toSorted((a, b) => b.worth - a.worth)[0].path);
    set.setAttribute('role', 'radiogroup');
    set.setAttribute('aria-label', 'File to keep');
    set.append(...g.files.map(f => {
      const l = el('label', 'copy'), r = el('input'), t = el('div');
      r.type = 'radio';
      r.name = `keep-${k}`;
      r.checked = chosenOf.get(key) === f.path;
      r.onchange = () => chosenOf.set(key, f.path);
      t.append(el('b', '', f.name), el('small', '', words(f.dir)), el('small', '', f.facts.filter(Boolean).join(' · ')));
      l.append(r, f.picture, t);
      if (f.open) l.append(button('', 'book-open', '', e => { e.preventDefault(); f.open(); }, `Open ${f.name}`));
      return l;
    }));
    const file = button(both ? 'quiet' : 'solid', 'archive', many ? 'Keep one, archive the others' : 'Keep one, archive the other', async () => {
      const keep = g.files.find(f => f.path === chosenOf.get(key)), others = g.files.filter(f => f !== keep);
      if (g.files.filter(f => f.noted).length > 1 && !await ask({ title: 'More than one copy has notes', text: 'The notes of an archived copy go with it to the Archive. The app does not add them to the copy that you keep.', yes: 'Archive', icon: 'archive' })) return;
      work('Archiving…', async () => {
        const rest = found.filter(x => x !== g && !x.files.some(f => others.some(o => o.path === f.path)));
        // The other groups are still correct, so the app does not compare all the files again.
        if (await g.archive(keep, others) === others.length) found = rest;
      }, false);
    });
    const leave = button(both ? 'solid' : 'quiet', 'check', many ? 'Keep all' : 'Keep both', () => g.apart().then(() => { found = found.filter(x => x !== g); draw(); }, e => toast(e.message)));
    acts.append(...both ? [leave, file] : [file, leave]);
    li.append(el('h3', '', TITLES[g.kind][0]), el('p', '', TITLES[g.kind][1]), set, acts);
    return li;
  }
  function twins() {
    const top = lead(`The app compares the data of all files that have the same size.${where ? ' Each group has a file from the selected folder, and the other copies can be in a different folder.' : ''} The other copies go to the Archive, and the links in your notes go to the file that you keep. The app deletes no file.`, button('quiet', 'refresh-cw', found ? 'Compare again' : 'Compare', compare));
    // After Stop, the search starts again only with a click.
    if (!found) { if (!job && !halted) queueMicrotask(compare); return [top]; }
    if (!found.length) return [top, nothing('circle-check', 'The app found no duplicates.')];
    const ul = el('ul', 'jobs');
    ul.append(...found.map(group));
    return [top, ul];
  }

  /* Archive and History: one list for the books and the files */
  const both = async fn => (await Promise.all([holds('library') || under('archive') ? books().then(fn) : [], under('library') ? [] : files().then(fn)])).flat();
  const seek = el('input');
  Object.assign(seek, { type: 'search', placeholder: 'Search the Archive', autocomplete: 'off' });
  seek.setAttribute('aria-label', 'Search the Archive');
  const store = el('div');
  let stored = [];
  // An item is { id, name, from, size, picture, open, restore(button) }.
  function drawStore() {
    const want = seek.value.toLowerCase().split(/\s+/).filter(Boolean), hits = stored.filter(i => { const text = `${i.name} ${i.from}`.toLowerCase(); return want.every(w => text.includes(w)); }), ul = el('ul', 'jobs'), some = all ? hits : hits.slice(0, FEW);
    seek.hidden = !stored.length;
    if (!hits.length) return store.replaceChildren(nothing('archive', stored.length ? 'No item matches.' : 'There is nothing in the Archive.'));
    ul.append(...some.map(i => {
      const li = el('li', 'job'), mid = el('div', 'mid'), end = el('div', 'end'), back = button('quiet', 'archive-restore', 'Restore', () => i.restore(back));
      li.dataset.id = i.id;
      mid.append(el('b', '', i.name), el('p', 'was', [i.from ? `From ${words(i.from)}` : 'The app does not know the old folder', i.size].filter(Boolean).join(', ')));
      if (i.open) end.append(button('', 'book-open', '', i.open, `Open ${i.name}`));
      end.append(back);
      li.append(i.picture, mid, end);
      return li;
    }));
    store.replaceChildren(ul, ...some.length < hits.length ? [button('link', 'chevron-down', `Show all ${hits.length}`, () => { all = true; drawStore(); })] : []);
  }
  seek.oninput = drawStore;
  async function archived() {
    stored = (await both(p => p.archived())).filter(i => inScope(i.from) || inScope(i.id)).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    drawStore();
    return [lead('The Archive keeps the items that you do not use now. You can restore each one. The notes and the reading place of a book stay with it.'), seek, store];
  }
  const search = searchField(), changes = el('div');
  const log = changeList({ find: search, box: changes, read: async () => (await both(p => p.past())).filter(c => !where || c.files.some(f => inScope(f.from || '') || inScope(f.to))).sort((a, b) => b.time - a.time) });
  async function past() { await log.draw(); return [search, changes]; }

  /* The folder to look in */
  function aim(path) {
    if (path === where) return;
    where = path;
    found = null;
    // The search looks only for the old scope, so it ends, and a new one starts.
    if (searching()) job.abort();
    halted = all = false;
    body.scrollTop = 0;
    draw();
  }
  function scope() {
    const box = $('#org-scope'), row = [['', 'All folders', 'folder'], [dirs.library, 'Library', 'library'], [dirs.notes, 'Notes', 'notebook-pen']].filter(([p]) => p !== undefined), own = where && !row.some(([p]) => p === where);
    const pick = button('choice', 'folder-open', own ? words(where) : 'Select a folder', async () => pickFolder(pick, { folders: await (await files()).folders(), current: where, books: false, onPick: aim }));
    pick.id = 'org-dir';
    pick.classList.toggle('on', !!own);
    pick.title = own ? words(where) : '';
    pick.setAttribute('aria-haspopup', 'listbox');
    pick.insertAdjacentHTML('beforeend', icon('chevron-down'));
    box.replaceChildren(...row.map(([path, name, sign]) => { const b = button('', sign, name, () => aim(path)); b.dataset.scope = path; b.setAttribute('aria-pressed', path === where); return b; }), pick);
  }

  /* The page */
  // Tells what is missing before the window can operate, as a card. Gives null when all is there.
  async function missing() {
    const setUp = button('solid', 'folder-open', 'Set up folders', () => { page.close(); visit(new URL('../', import.meta.url).href); }), home = able() && await homeFolder();
    if (!able()) return vacant('Use Chrome or Edge on a computer', 'This browser cannot move files in a folder.');
    if (!home) return vacant('Open your home folder first', 'The app can then examine names and folders, find duplicates, and keep an archive.', setUp);
    if (!await allowed(home)) return vacant(`Open “${home.name}” again`, 'The browser asks for permission after you close the app.', button('solid', 'folder-open', 'Allow', () => Promise.resolve(opened()).then(() => { found = null; draw(); }, e => toast(e.message))));
    dirs = await locate(home);
    return dirs.library && dirs.archive ? null : vacant('Create the folders first', 'The app needs its folders in your home folder.', setUp);
  }
  async function draw() {
    const mine = ++turn, need = await missing();
    if (mine !== turn) return;
    $$('[data-org]').forEach(b => b.setAttribute('aria-pressed', b.dataset.org === tab));
    $('#org-scope').hidden = !!need;
    if (!need) { if (where === 'library' || where === 'notes') where = dirs[where] || ''; scope(); }
    // The first look at a large folder can need some seconds.
    const wait = setTimeout(() => { if (mine === turn && !body.childNodes.length) body.append(nothing('folder-open', 'The app reads your files…')); }, 300);
    let parts;
    try { parts = need ? [need] : await { review, twins, archived, past }[tab](); } catch (e) { console.error(e); parts = [nothing('message-circle-warning', e.message)]; }
    clearTimeout(wait);
    if (mine !== turn) return;
    const at = document.activeElement?.closest?.('#org-body [data-id]')?.dataset.id, typed = document.activeElement?.closest?.('#org-body>input');
    flip(body, 'id', () => body.replaceChildren(...parts));
    if (typed?.isConnected) typed.focus({ preventScroll: true });
    else if (at) body.querySelector(`[data-id="${CSS.escape(at)}"] button`)?.focus({ preventScroll: true });
    if (!job) state();
  }
  $$('[data-org]').forEach(b => { b.onclick = () => {
    tab = b.dataset.org;
    halted = all = false;
    body.scrollTop = 0;
    draw();
  }; });
  glide($('#org-tabs'), '[aria-pressed=true]');
  page.addEventListener('close', () => { if (searching()) job.abort(); still(); });
  // The keys [ and ] go to the tab before, or to the next tab.
  page.addEventListener('keydown', e => {
    const step = { '[': -1, ']': 1 }[e.key], tabs = $$('[data-org]');
    if (!step || mod(e) || /^(input|select|textarea)$/.test(e.target.localName)) return;
    e.preventDefault();
    tabs[(tabs.findIndex(b => b.dataset.org === tab) + step + tabs.length) % tabs.length].click();
  });
  return {
    work, state, helper, draw,
    model: theModel, noAI,
    // Which AI is in use, in words. It is empty when there is none.
    async helperName() { const m = await theModel(); return m ? `${nameOfModel(m)}, ${owner(m) ? `online through ${owner(m)}` : 'on this computer'}` : ''; },
    close: () => page.close(),
    // The files changed, so the duplicates are not correct now.
    changed() { found = null; },
    // Opens the window, at one of its tabs. to: the scope, if it is not the usual one of the page.
    open(t = tab, to = start()) {
      if (shown()) return draw();
      tab = t;
      if (where !== to) { where = to; found = null; }
      halted = all = false;
      reset();
      search.value = seek.value = '';
      page.showModal();
      still();
      body.replaceChildren();
      return draw();
    },
    // Draws the window again after a change of the files.
    again() {
      if (!shown() || job || body.contains(document.activeElement) && document.activeElement.matches('textarea,input[type=search]')) return;
      draw();
    }
  };
}
