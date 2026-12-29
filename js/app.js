import { ask, flip, glide, icon, loadIcons, settings, theme, toast } from '../lib/shared-ui/js/index.js';
import { $, $$, count, el } from '../core/dom.js';
import * as store from '../core/folders.js';
import { ALL, isBook, isNote, onHome, partFolder, partOf, PARTS } from '../core/folders.js';
import { choose as useModel, label, owner } from '../core/ai.js';
import { enter, tools } from '../core/frame.js';
import { light, setLight } from '../core/light.js';
import { span } from '../core/streak.js';
import * as disk from './home.js';
import { home } from './home.js';
import { ai, connect, suggest } from './ai.js';
import { clean, guess, rename } from './para.js';
import { CATALOG, names } from './catalog.js';
import { dropped, intake } from './drop.js';
import { reading } from './reading.js';
import '../core/version.js';

const SHOW = 200;
const set = { contents: false, vault: '', agreed: '', ...await store.get('settings').catch(() => null) };
const save = change => {
  Object.assign(set, change);
  return store.set('settings', { ...set }).catch(e => toast(`The settings were not saved. ${e.message}`));
};
// The suggestion for each file, by path: { part, sub, name, why, by, sure, pick }.
let plans = new Map((await store.get('plans').catch(() => null) || []).filter(([, p]) => !p.part || PARTS.some(x => x.id === p.part)));
const keepPlans = () => store.set('plans', [...plans]).catch(console.warn);
let tab = 'review', shown = '', query = '', working = null, busy = false, said = '';

const button = (text, sign, className = 'quiet') => {
  const b = el('button', className);
  b.type = 'button';
  b.append(...sign ? [icon(sign)] : [], text);
  return b;
};
const trouble = e => {
  if (e.name === 'AbortError') return;
  console.error(e);
  toast(e.message);
};
// One change to the files at a time. A second click does nothing.
const once = fn => async (...args) => {
  if (busy) return;
  busy = true;
  try { return await fn(...args); } catch (e) { trouble(e); } finally { busy = false; }
};

/* Light and settings */
loadIcons();
const press = (group, value) => $$('button', group).forEach(b => b.setAttribute('aria-pressed', b.value === value));
theme.start({ get: light, save: setLight, apply: () => press($('#lights'), light().theme), say: text => { $('#auto-say').textContent = text; } });
$('#lights').onclick = e => e.target.closest('button') && theme.set({ theme: e.target.closest('button').value });
const panel = settings($('#settings'));
$('#version').textContent = self.CHEZ_MOI;
$('#contents').checked = set.contents;
$('#contents').onchange = e => save({ contents: e.target.checked });

/* The Library and Obsidian */
function links() {
  const own = home.open && home.vault, name = set.vault || own && home.name;
  $('#open-obsidian').href = name ? `obsidian://open?vault=${encodeURIComponent(name)}` : 'obsidian://open';
  $('#obsidian-line').textContent = name ? `Your vault “${name}”` : 'The last vault that you opened';
  const inbox = home.dirs.inbox || '00 Inbox', steps = [
    [own, `In Obsidian, select “Open folder as vault”, and select ${home.name ? `“${home.name}”` : 'your home folder'}.`],
    [own?.notes, `In Obsidian, open Settings, “Files and links”. Set “Default location for new notes” to “In the folder specified below”, and select “${inbox}”.`],
    [own?.attachments, `Set “Default location for new attachments” to the same choice, and select “${inbox}”.`],
  ];
  $('#vault-steps').replaceChildren(...steps.map(([done, text]) => { const li = el('li', done ? 'done' : '', text); if (done) li.append(el('b', '', ' Complete')); return li; }));
  $('#vault-setup').hidden = !home.open || !!(own?.notes && own.attachments);
}
const noteLink = path => `obsidian://open?vault=${encodeURIComponent(home.name)}&file=${encodeURIComponent(path)}`;
function numbers() {
  $('#numbers').replaceChildren(...CATALOG.flatMap(c => [el('dt', '', `${c.code} ${c.name}`), el('dd', '', c.about)]));
}
// The current book and the reading time, from the files of the Library.
async function current() {
  const card = $('#open-library'), line = $('#library-line');
  card.href = 'library/';
  line.textContent = 'Your books, notes, and reading time';
  $('#now').hidden = true;
  if (!home.open || !home.dirs.library) return;
  const { book, today } = await reading(await partFolder(home.handle, 'library'));
  if (today >= 60) line.textContent = `${span(today)} read today`;
  if (!book) return;
  $('#now').hidden = false;
  $('#now').href = `library/#${book.id}`;
  $('#now b').textContent = book.title;
  $('#now b+small').textContent = [book.author, `${book.percent}% read`].filter(Boolean).join(', ');
}
$('#vault').value = set.vault;
$('#vault').onchange = e => { save({ vault: e.target.value.trim() }); links(); };

/* AI */
const model = () => ai.model, models = () => ai.groups.flatMap(g => g.list);
function showAI() {
  const all = models(), list = $('#model');
  list.replaceChildren(...ai.model ? [] : [new Option(all.length ? 'Select a model' : 'No model', '')], ...ai.groups.map(g => {
    const group = Object.assign(document.createElement('optgroup'), { label: g.server });
    group.append(...g.list.map(m => new Option(label(m), all.indexOf(m))));
    return group;
  }));
  list.disabled = !all.length;
  list.value = ai.model ? all.indexOf(ai.model) : '';
  $('#ai-say').textContent = !ai.checked ? 'The app looks for AI.' : !all.length
    ? 'No AI is ready. Double-click “Start Chez moi” in the folder of the app, start a local model, or add an API key.'
    : !ai.model ? 'The app does not select an online model for you. Select one to use it.'
    : owner(ai.model) ? `Data about your files goes to ${owner(ai.model)}.` : 'This model is on your computer. Data about your files stays here.';
}
const reconnect = async () => { ai.checked = false; showAI(); await connect(); showAI(); if (tab === 'review' && !working) draw(); box.draw(); };
$('#model').onchange = e => { ai.model = models()[e.target.value]; useModel(ai.model); showAI(); if (!working) draw(); box.draw(); };
$('#ai-check').onclick = reconnect;

/* Places */
let place = '';
const at = () => location.hash === '#folders' ? 'folders' : 'home';
// One change of the side menu and the content. Only a new place has motion.
function go() {
  const now = at() === 'home' ? 'home' : tab, fresh = place && now !== place;
  place = now;
  const change = () => {
    $('#home').hidden = now !== 'home';
    $('#folders').hidden = now === 'home';
    $$('#side-nav [data-tab]').forEach(b => { b.hidden = now === 'home'; b.setAttribute('aria-current', b.dataset.tab === now); });
    $('#side-nav [data-place=home]').setAttribute('aria-current', now === 'home');
    $('#side-nav [data-place=folders]').classList.toggle('on', now !== 'home');
    draw();
  };
  if (!fresh) return change();
  menu(false);
  tools(() => flip($('#side-nav'), 'app', change));
  $('.scroll').scrollTop = 0;
  enter(...now === 'home' ? $('#home').children : [$('#folder-name'), ...$('#body').children]);
}
const to = (where, part = tab) => { tab = part; if (at() === where) go(); else location.hash = where === 'home' ? '' : where; };
$$('#side-nav [data-place]').forEach(b => { b.onclick = () => to(b.dataset.place); });
$$('#side-nav [data-tab]').forEach(b => { b.onclick = () => to('folders', b.dataset.tab); });
$$('.brand').forEach(b => { b.onclick = e => { e.preventDefault(); to('home'); }; });
addEventListener('hashchange', go);
// On a narrow window, the side menu opens above the content.
function menu(open) {
  $('#frame').classList.toggle('menu', open);
  $('#b-menu').setAttribute('aria-expanded', open);
}
$('#b-menu').onclick = () => menu(!$('#frame').classList.contains('menu'));
$('.scroll').onclick = () => menu(false);
$('#frame').onkeydown = e => { if (e.key === 'Escape' && $('#frame').classList.contains('menu')) { menu(false); $('#b-menu').focus(); } };
// A search looks through all files.
$('#find').oninput = e => {
  query = e.target.value;
  if (query && place !== 'files') to('folders', 'files');
  else if (place === 'files') draw();
};

/* The home folder */
async function rescan() {
  try { await disk.scan(); } catch (e) {
    home.open = false;
    draw();
    throw e.name === 'NotFoundError' ? new Error('The folder is not there now. Select it again.') : e;
  }
  const paths = new Set(home.waiting.map(f => f.path));
  for (const p of plans.keys()) if (!paths.has(p)) plans.delete(p);
  for (const f of home.waiting) if (!plans.has(f.path)) {
    const g = guess(f.name, home.subs);
    if (g) plans.set(f.path, { ...g, pick: false });
  }
  keepPlans();
  draw();
  links();
  current().catch(console.warn);
}
const choose = once(async () => {
  if (working) return toast('Stop the AI first.');
  if (await disk.choose()) { box.reset(); plans = new Map(); shown = query = ''; }
  await rescan();
});
const reopen = once(async () => {
  if (await disk.allow()) await rescan();
  else toast('The app needs permission to open the folder.');
});
const preset = once(async () => { await disk.create(); await rescan(); toast('The folders are ready.'); });
$('#change').onclick = choose;
$('#rescan').onclick = once(rescan);
$('#add').onclick = () => (at() === 'home' ? $('#add-files') : $('#pick')).click();
const take = once(async files => {
  if (!files.length) return;
  if (!home.open || !home.dirs.inbox) return toast('Select a home folder and create the preset folders first.');
  const { added, failed } = await disk.take(files);
  await rescan();
  toast(failed.length ? `${count(failed.length, 'file was', 'files were')} not copied: ${failed.slice(0, 3).join(', ')}` : `${count(added, 'file is', 'files are')} in the Inbox. The original files did not move.`);
});
$('#pick').onchange = e => { const files = [...e.target.files]; e.target.value = ''; take(files); };
let over = 0;
const carries = e => e.dataTransfer?.types.includes('Files');
addEventListener('dragenter', e => { if (carries(e)) { over++; $('#drop').hidden = false; $('#drop p').textContent = $('#home').hidden ? 'Drop the files to copy them into the Inbox' : 'Drop the files or folders to find a place for them'; } });
addEventListener('dragleave', e => { if (carries(e) && --over <= 0) { over = 0; $('#drop').hidden = true; } });
addEventListener('dragover', e => { if (carries(e)) e.preventDefault(); });
addEventListener('drop', e => {
  if (!carries(e)) return;
  e.preventDefault();
  over = 0;
  $('#drop').hidden = true;
  if (!$('#home').hidden) return void box.add(dropped(e.dataTransfer));
  const items = [...e.dataTransfer.items].filter(i => i.kind === 'file'), files = items.filter(i => !i.webkitGetAsEntry?.()?.isDirectory).map(i => i.getAsFile()).filter(Boolean);
  if (files.length < items.length) toast('Drop folders on the home page.');
  take(files);
});

/* Drawing */
function draw() {
  const ready = home.open && !disk.lacking().length, n = home.open ? home.waiting.length : 0;
  $('#badge').hidden = !n;
  $('#badge').textContent = n;
  $('#set-folder').textContent = home.name || 'No folder';
  $('#folder-info').textContent = home.open ? count(home.files.length + n, 'file') : home.name;
  $('#folder-info').title = home.name;
  $('#rescan').hidden = !home.open;
  $('#start').hidden = ready;
  $('#work').hidden = !ready;
  $('#summary').replaceChildren(ready ? summary() : begin());
  box.draw();
  if (!ready) return void $('#start').replaceChildren(begin());
  $('#folder-name').textContent = { review: 'To sort', files: 'All files', past: 'History' }[tab];
  if ($('#folders').hidden) return;
  if (tab === 'review') review();
  else if (tab === 'files') catalog();
  else past().catch(trouble);
}
function begin() {
  const box = el('div', 'card empty'), row = el('div', 'row');
  const say = (head, text) => box.append(el('h2', '', head), el('p', 'soft', text));
  if (!disk.able()) say('Use Chrome or Edge on a computer', 'This browser cannot move files in a folder.');
  else if (!home.handle) {
    say('Select your home folder', 'The app puts the PARA folders in it. Chrome does not permit Desktop, Documents, or Downloads, but it permits a folder inside them.');
    const b = button('Select folder', 'folder-open', 'solid');
    b.onclick = choose;
    row.append(b);
  } else if (!home.open) {
    say(`Open “${home.name}” again`, 'The browser asks for permission after you close the app.');
    const b = button('Open folder', 'folder-open', 'solid'), other = button('Select a different folder');
    b.onclick = reopen;
    other.onclick = choose;
    row.append(b, other);
  } else {
    const list = el('ul', 'preset');
    say(`Create the folders in “${home.name}”`, home.others.length ? `The app does not change the ${count(home.others.length, 'other folder')} in it.` : 'The app creates only the folders that are not there.');
    for (const p of ALL) {
      const li = el('li'), text = el('span', '', home.dirs[p.id] || `${p.in ? `${home.dirs[p.in] || partOf(p.in).dir}/` : ''}${p.dir}`);
      text.append(el('small', '', home.dirs[p.id] ? 'It is there. The app uses it.' : p.about));
      li.append(icon(p.icon), text);
      list.append(li);
    }
    box.append(list);
    const b = button('Create folders', 'plus', 'solid'), other = button('Select a different folder');
    b.onclick = preset;
    other.onclick = choose;
    row.append(b, other);
  }
  box.append(row);
  return box;
}
function summary() {
  const t = el('div', 'tile card'), text = el('div'), b = button(home.waiting.length ? 'Sort files' : 'Open folders');
  text.append(el('b', '', home.name), el('p', '', `${count(home.waiting.length, 'file')} to sort, ${count(home.files.length, 'file')} in the preset folders`));
  b.onclick = () => to('folders', home.waiting.length ? 'review' : 'files');
  t.append(icon('folder'), text, b);
  return t;
}
const chosen = () => home.waiting.filter(f => plans.get(f.path)?.pick && plans.get(f.path).part);

function review() {
  const body = $('#body'), files = home.waiting;
  if (!files.length) {
    const box = el('div', 'card empty');
    box.append(el('h2', '', 'All files are in a folder'), el('p', 'soft', `Drop files on this page, or put them in “${home.dirs.inbox}”.`), ...extras());
    return body.replaceChildren(box);
  }
  const bar = el('div', 'actions g firm'), say = el('p', 'say'), ask = button(working ? 'Stop' : 'Suggest with AI', working ? 'square' : 'sparkles'), go = button('', 'check', 'solid');
  say.setAttribute('role', 'status');
  bar.id = 'actions';
  ask.id = 'ask-ai';
  go.id = 'move';
  ask.disabled = !working && !model();
  ask.onclick = () => working ? working.abort() : withAI();
  go.onclick = moveChosen;
  bar.append(say, ask, go);
  const list = el('div', 'stack');
  list.append(...files.slice(0, SHOW).map(f => row(f)));
  body.replaceChildren(bar, list, ...files.length > SHOW ? [el('p', 'note', `The page shows the first ${SHOW} files. Move them to see more.`)] : [], ...extras());
  status();
}
function status() {
  const n = chosen().length, go = $('#move');
  if (!go) return;
  go.lastChild.textContent = n ? `Move ${count(n, 'file')}` : 'Move files';
  go.disabled = !n || !!working;
  $('#actions .say').textContent = working ? said : model() ? `${count(home.waiting.length, 'file')} to sort` : ai.checked ? 'No AI is selected. Refer to Settings, AI.' : 'The app looks for AI.';
}
function extras() {
  const out = [];
  if (home.inboxDirs) out.push(`${count(home.inboxDirs, 'folder')} in the Inbox stayed there. The app can move only files.`);
  if (home.others.length) out.push(`The app does not sort these folders: ${home.others.slice(0, 8).join(', ')}${home.others.length > 8 ? ', and more' : ''}.`);
  return out.map(t => el('p', 'note', t));
}
// The file and the plan for it, with fields to change the plan. The drop zone has plans of its own.
const sorting = { get: p => plans.get(p), set: (p, plan) => { plans.set(p, plan); keepPlans(); }, changed: () => status() };
function row(f, shop = sorting) {
  const books = f.folder ? f.books : isBook(f.name), plan = shop.get(f.path) || { part: '', sub: '', name: f.name, pick: false }, box = el('article', 'card file');
  box.dataset.path = f.path;
  const label = el('label', 'check'), pick = Object.assign(el('input'), { type: 'checkbox', checked: plan.pick, disabled: !plan.part });
  pick.setAttribute('aria-label', `Select ${f.name}`);
  label.append(pick);
  const why = el('p', `why${plan.part && !plan.sure && plan.by !== 'You' ? ' doubt' : ''}`, plan.part ? plan.by === 'You' ? 'You selected this folder.' : `${plan.why} ${plan.sure ? '' : 'Examine this one.'} (${plan.by})` : 'There is no suggestion. Select a folder.');
  const to = el('div', 'to'), field = (name, input) => { const l = el('label', 'field', name); l.append(input); return l; };
  const part = el('select'), sub = Object.assign(el('input'), { value: plan.sub, placeholder: 'None' }), name = Object.assign(el('input'), { value: plan.name });
  part.append(Object.assign(el('option', '', 'Select'), { value: '' }), ...PARTS.filter(p => p.id !== 'library' || books).map(p => Object.assign(el('option', '', p.name), { value: p.id })));
  part.value = plan.part;
  // The Library gives books their subject folders.
  const book = plan.part === 'library' && books;
  if (book) Object.assign(sub, { value: '', placeholder: 'The Library selects it', disabled: true });
  sub.setAttribute('list', 'subs');
  sub.onfocus = () => $('#subs').replaceChildren(...(part.value ? names(part.value, home.subs) : []).map(s => Object.assign(el('option'), { value: s })));
  const change = (more, again) => {
    shop.set(f.path, { ...shop.get(f.path) || plan, ...more });
    if (again) box.replaceWith(row(f, shop));
    else place();
    shop.changed();
  };
  // The full path, as it will be in the home folder.
  const where = el('p', 'where'), place = () => {
    const path = disk.target(f, shop.get(f.path) || plan);
    where.hidden = !path;
    where.textContent = path.split('/').join(' › ');
  };
  place();
  pick.onchange = () => change({ pick: pick.checked });
  part.onchange = () => change({ part: part.value, sub: '', by: 'You', sure: true, why: '', pick: !!part.value }, true);
  sub.onchange = () => { sub.value = clean(sub.value, 60); change({ sub: sub.value }); };
  name.onchange = () => { name.value = f.folder ? clean(name.value) || f.name : rename(f.name, name.value); change({ name: name.value }); };
  to.append(field('Folder', part), field('Subfolder', sub), field('Name', name));
  box.append(label, el('p', 'old', f.name), why, where, to);
  return box;
}

// An online AI gets data only after a yes. The app asks again when the model or the kind of data changes.
async function permit(m, key, text) {
  const to = owner(m), agreed = `${m.base} ${m.id} ${set.contents}`;
  if (!to || set[key] === agreed) return true;
  if (await ask({ title: `Send data to ${to}?`, text: text + (set.contents ? ' It also gets the first 600 characters of text files.' : ' It does not get the contents.'), yes: 'Send' }) !== true) return false;
  await save({ [key]: agreed });
  return true;
}
async function withAI() {
  const m = model();
  // Files that already have an answer from AI or from the user are not sent again, unless all of them have one.
  const settled = f => plans.get(f.path) && !/^File /.test(plans.get(f.path).by), open = home.waiting.filter(f => !settled(f)), files = open.length ? open : [...home.waiting];
  if (!await permit(m, 'agreed', `${label(m)} gets the name, size, and date of ${count(files.length, 'file')}, and the names of your subfolders.`)) return;
  if (working) return;
  const stop = working = new AbortController();
  said = `${label(m)} examines ${count(files.length, 'file')}…`;
  draw();
  try {
    const list = [];
    for (const f of files) list.push({ ...f, start: set.contents ? await disk.startOf(f).catch(() => '') : '' });
    const linked = await disk.linked();
    let got = 0;
    await suggest(m, list, home.subs, {
      signal: stop.signal,
      linked,
      found(answers, done) {
        for (const [path, a] of answers) if (plans.get(path)?.by !== 'You' || !open.length) plans.set(path, { ...a, pick: a.sure });
        got += answers.size;
        said = `${done} of ${files.length} files examined`;
        keepPlans();
        draw();
      },
    });
    toast(got < files.length ? `The AI gave no answer for ${count(files.length - got, 'file')}.` : 'The suggestions are ready. Examine them before you move the files.');
  } catch (e) { trouble(e); } finally {
    working = null;
    draw();
  }
}
const moveChosen = once(async () => {
  const rows = chosen().map(f => ({ path: f.path, ...plans.get(f.path) }));
  if (!rows.length || working) return;
  const { id, moved, failed } = await disk.apply(rows);
  await rescan();
  if (failed.length) toast(`${count(failed.length, 'file')} did not move. ${failed[0].error}`, moved ? { label: 'Undo', run: () => back(id) } : undefined);
  else toast(`${count(moved, 'file')} moved.`, { label: 'Undo', run: () => back(id) });
});
const back = once(async id => {
  const { back: n, left, added } = await disk.undo(id);
  await rescan();
  if (added && !left) return toast(`${count(n, 'file is', 'files are')} in the Inbox now.`);
  toast(left ? `${count(n, 'file')} moved back. ${count(left, 'file')} stayed, because it moved again or its old place is in use.` : `${count(n, 'file')} moved back.`);
});

function catalog() {
  const parts = el('div', 'parts'), out = el('div');
  for (const p of PARTS) {
    const b = el('button');
    b.type = 'button';
    b.setAttribute('aria-pressed', shown === p.id);
    b.append(icon(p.icon), el('b', '', p.name), el('small', '', count(home.files.filter(f => f.part === p.id).length, 'file')));
    b.onclick = () => { shown = shown === p.id ? '' : p.id; $$('button', parts).forEach((x, i) => x.setAttribute('aria-pressed', PARTS[i].id === shown)); fill(); };
    parts.append(b);
  }
  const fill = () => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean), hits = home.files.filter(f => (!shown || f.part === shown) && words.every(w => f.path.toLowerCase().includes(w)));
    const list = el('ul', 'card list');
    for (const f of hits.slice(0, SHOW)) {
      const li = el('li'), text = el('span', '', f.name);
      text.append(el('small', '', f.path.split('/').slice(0, -1).join(' › ')));
      li.append(icon(partOf(f.part).icon), text);
      if (home.vault && isNote(f.name)) {
        const a = Object.assign(el('a', 'quiet'), { href: noteLink(f.path), title: 'Open in Obsidian' });
        a.setAttribute('aria-label', `Open ${f.name} in Obsidian`);
        a.append(icon('external-link'));
        li.append(a);
      }
      list.append(li);
    }
    const notes = [hits.length > SHOW && `The page shows ${SHOW} of ${hits.length.toLocaleString('en')} files. Search to see fewer.`, !hits.length && 'There are no files here.',
      home.repos && `The app does not list the files in ${count(home.repos, 'code repository', 'code repositories')}.`, home.full && 'The folder has too many files. The list is not complete.'].filter(Boolean);
    out.replaceChildren(...hits.length ? [list] : [], ...notes.map(t => el('p', 'note', t)));
  };
  $('#body').replaceChildren(parts, out);
  fill();
}
async function past() {
  const all = (await disk.history()).reverse(), list = el('div', 'stack');
  if (tab !== 'past') return;
  if (!all.length) list.append(el('p', 'note', 'There are no moves.'));
  for (const b of all) {
    const line = el('div', 'past'), d = el('details', 'card'), ul = el('ul'), u = button(b.undone ? 'Undone' : 'Undo', 'undo-2');
    d.append(el('summary', '', `${b.added ? 'Added: ' : ''}${count(b.moves.length, 'file')}, ${new Date(b.time).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}`));
    if (b.about) ul.append(el('li', 'soft', `“${b.about}”`));
    for (const m of b.moves) ul.append(el('li', '', b.added ? m.to : `${m.from} → ${m.to}`));
    d.append(ul);
    u.disabled = !!b.undone;
    u.onclick = () => back(b.id);
    line.append(d, u);
    list.append(line);
  }
  $('#body').replaceChildren(list);
}

/* The drop zone on the home page */
const box = intake({ row, button, toast, trouble, model, name: label, permit, contents: () => set.contents, done: rescan, undo: back });

/* Start */
const hour = new Date().getHours();
$('#hello').textContent = hour < 5 ? 'Good night' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
glide($('#side-nav'), '[aria-current=true]');
let offer;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; $('#install').hidden = false; });
$('#install').onclick = async () => { await offer?.prompt(); offer = null; $('#install').hidden = true; };
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(console.warn);
await disk.restore().catch(console.warn);
showAI();
links();
numbers();
current();
go();
if (home.open) await rescan().catch(trouble);
connect().then(() => { showAI(); if (!working) draw(); box.draw(); });
// The Library changes its files while this page waits behind it.
addEventListener('pageshow', e => { if (e.persisted) { theme.refresh(); if (home.open) once(rescan)(); } });
onHome(() => location.reload());
document.documentElement.dataset.ready = '1';
