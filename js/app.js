import { flip, glide, loadIcons, icon, settings, theme, toast } from '../lib/shared-ui/js/index.js';
import { $, $$, count, el } from '../core/dom.js';
import * as store from '../core/folders.js';
import { ALL, onHome, partFolder, partOf } from '../core/folders.js';
import { choose as useModel, label, owner } from '../core/ai.js';
import { enter, tools } from '../core/frame.js';
import { light, setLight } from '../core/light.js';
import { span } from '../core/streak.js';
import * as disk from './home.js';
import { home } from './home.js';
import { ai, connect } from './ai.js';
import { CATALOG } from './catalog.js';
import { dropped, intake } from './drop.js';
import { files, past } from './find.js';
import { reading } from './reading.js';
import { sorter } from './sort.js';
import { button, once, trouble } from './ui.js';
import '../core/version.js';

const set = { contents: false, vault: '', agreedAll: '', ...await store.get('settings').catch(() => null) };
const save = change => {
  Object.assign(set, change);
  return store.set('settings', { ...set }).catch(e => toast(`The settings were not saved. ${e.message}`));
};
// Home adds and sorts files. Folders finds them: tab is 'files', the ID of a part, or 'past'.
let tab = 'files', query = '';
const sort = await sorter({ settings: set, save, rescan: found => rescan(found) }), box = intake(sort);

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
function numbers() {
  $('#numbers').replaceChildren(...CATALOG.flatMap(c => [el('dt', '', `${c.code} ${c.name}`), el('dd', '', c.about)]));
}
// The current book and the reading time, from the files of the Library.
async function current() {
  $('#now').hidden = true;
  if (!home.open || !home.dirs.library) return;
  const { book, today } = await reading(await partFolder(home.handle, 'library')), time = today >= 60 && `${span(today)} today`;
  if (!book && !time) return;
  $('#now').hidden = false;
  $('#now').href = book ? `library/#${book.id}` : 'library/';
  $('#now b').textContent = book ? book.title : 'Library';
  $('#now small').textContent = [book?.author, book && `${book.percent}% read`, time].filter(Boolean).join(', ');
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
const reconnect = async () => { ai.checked = false; showAI(); await connect(); showAI(); draw(); };
$('#model').onchange = e => { ai.model = models()[e.target.value]; useModel(ai.model); showAI(); draw(); };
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
// found() runs after the scan and before the list forgets old items.
async function rescan(found) {
  try { await disk.scan(); } catch (e) {
    home.open = false;
    draw();
    throw e.name === 'NotFoundError' ? new Error('The folder is not there now. Select it again.') : e;
  }
  found?.();
  sort.sync();
  draw();
  links();
  current().catch(console.warn);
}
const choose = once(async () => {
  if (sort.working()) return toast('Stop the AI first.');
  if (await disk.choose()) { box.reset(); sort.reset(); query = $('#find').value = ''; }
  await rescan();
});
const reopen = once(async () => {
  if (await disk.allow()) await rescan();
  else toast('The app needs permission to open the folder.');
});
const preset = once(async () => { await disk.create(); await rescan(); toast('The folders are ready.'); });
$('#change').onclick = choose;
$('#rescan').onclick = once(() => rescan());
// All ways to add items go to the drop zone on the home page.
$('#add').onclick = () => { to('home'); $('#add-files').click(); };
let over = 0;
const carries = e => e.dataTransfer?.types.includes('Files');
addEventListener('dragenter', e => { if (carries(e)) { over++; $('#drop').hidden = false; } });
addEventListener('dragleave', e => { if (carries(e) && --over <= 0) { over = 0; $('#drop').hidden = true; } });
addEventListener('dragover', e => { if (carries(e)) e.preventDefault(); });
addEventListener('drop', e => {
  if (!carries(e)) return;
  e.preventDefault();
  over = 0;
  $('#drop').hidden = true;
  const get = dropped(e.dataTransfer);
  to('home');
  box.add(get);
});

/* Drawing */
function draw() {
  const ready = home.open && !disk.lacking().length;
  $('#set-folder').textContent = home.name || 'No folder';
  $('#folder-info').textContent = home.open ? count(home.files.length + home.waiting.length, 'file') : home.name;
  $('#folder-info').title = home.name;
  $('#rescan').hidden = !home.open;
  $('#setup').hidden = ready;
  $('#intake').hidden = $('#sort').hidden = !ready;
  if (!ready) {
    $('#badge').hidden = true;
    $('#setup').replaceChildren(begin());
  } else {
    box.draw();
    sort.draw();
  }
  if ($('#folders').hidden) return;
  $('#folder-name').textContent = tab === 'files' ? 'All files' : tab === 'past' ? 'History' : partOf(tab).name;
  if (!ready) {
    const card = el('div', 'card empty'), b = button('Go to Home', 'house', 'solid');
    b.onclick = () => to('home');
    card.append(el('h2', '', 'Open your home folder first'), b);
    $('#body').replaceChildren(card);
  } else if (tab === 'past') past(sort.undo, () => tab === 'past' && !$('#folders').hidden).catch(trouble);
  else files(tab, query);
}
function begin() {
  const card = el('div', 'card empty'), row = el('div', 'row');
  const say = (head, text) => card.append(el('h2', '', head), el('p', 'soft', text));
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
    card.append(list);
    const b = button('Create folders', 'plus', 'solid'), other = button('Select a different folder');
    b.onclick = preset;
    other.onclick = choose;
    row.append(b, other);
  }
  card.append(row);
  return card;
}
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
connect().then(() => { showAI(); draw(); });
// The Library changes its files while this page waits behind it.
addEventListener('pageshow', e => { if (e.persisted) { theme.refresh(); if (home.open) once(rescan)(); } });
onHome(() => location.reload());
document.documentElement.dataset.ready = '1';
