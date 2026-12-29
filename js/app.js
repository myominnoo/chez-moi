import { flip, glide, loadIcons, icon, steppers, theme, toast } from '../lib/shared-ui/js/index.js';
import { $, $$, count, el } from '../core/dom.js';
import { ALL, onHome, partFolder, partOf } from '../core/folders.js';
import { enter, tools } from '../core/frame.js';
import { startLook } from '../core/look.js';
import { checkVault, noteLink, onVault, vaultLink, vaultName, vaultOK } from '../core/obsidian.js';
import { options, saveOptions } from '../core/options.js';
import * as prefs from '../core/prefs.js';
import { initSettings } from '../core/settings.js';
import { mod, named } from '../core/shortcuts.js';
import { span } from '../core/streak.js';
import * as disk from './home.js';
import { home } from './home.js';
import { startAI } from './ai.js';
import { adder, handed } from '../core/add.js';
import { canOpen } from '../core/mac.js';
import { browser } from './browse.js';
import { past, results } from './find.js';
import { reading } from './reading.js';
import { sorter } from './sort.js';
import { button, once, trouble } from '../core/ui.js';

// Home shows the day. Folders sorts and opens files: tab is 'review' (To sort), 'files' (Browse), or 'past' (History).
let tab = '', query = '';
const ready = () => home.open && !disk.lacking().length;
const sort = await sorter({ settings: options, save: saveOptions, rescan: found => rescan(found) }), browse = browser({ noteLink });
const box = adder({
  ready() {
    if (ready()) return true;
    to('home');
    toast('Open your home folder and create the preset folders first.');
    return false;
  },
  books: (items, progress) => sort.toLibrary(items, progress),
  async place(items, about) {
    if (!await sort.add(items, about)) return false;
    to('folders', 'review');
  },
  keep: (items, about, progress) => sort.toInbox(items, about, progress),
});

/* Settings */
loadIcons();
steppers();
startLook();
let could = false;
const page = startAI(() => { draw(); if (home.open && canOpen() !== could) { could = canOpen(); checkVault(home.handle).catch(trouble); } });
const panel = initSettings({
  library: { access: async () => !disk.able() ? 'unsupported' : home.open && home.dirs.library ? 'granted' : home.handle && !home.open ? 'prompt' : 'none', name: () => home.dirs.library || '', count: () => 'All books are in this folder.' },
  change: () => choose(),
  ai: () => page.link(),
});
$('#set-dir').onclick = async () => {
  if (home.handle && !home.open) await reopen();
  else { panel.close(); to('home'); }
  panel.refresh();
};
addEventListener('keydown', e => {
  const key = named(e), typing = e.target.closest?.('input,textarea,select'), find = () => $('#find').focus();
  if ($('dialog[open]:not(#settings)')) return;
  const act = mod(e) ? { '/': () => panel.toggle('help'), ',': () => panel.toggle(), ...!panel.isOpen && { f: find, o: box.open } }[key]
    : typing || e.metaKey || e.ctrlKey || e.altKey ? null : { '?': () => panel.toggle('help'), ...!panel.isOpen && { '/': find } }[key];
  if (!act) return;
  e.preventDefault();
  act();
});

/* The Library and Obsidian */
onVault(() => {
  const ok = vaultOK();
  $('#open-obsidian').href = vaultLink() || '#';
  $('#obsidian-line').textContent = ok ? `Your vault “${vaultName()}”` : 'Your home folder is not a vault yet. See the steps';
});
$('#open-obsidian').onclick = e => {
  if (vaultOK()) return;
  e.preventDefault();
  panel.open('apps');
};
// The current book and the reading time, from the files of the Library.
async function current() {
  $('#now').hidden = $('#later').hidden = true;
  if (!home.open || !home.dirs.library) return;
  const folder = await partFolder(home.handle, 'library');
  // The settings of the reader are in the Library folder.
  prefs.load(folder).catch(console.warn);
  const { book, today, next } = await reading(folder), time = today >= 60 && `${span(today)} today`;
  $('#later').hidden = !next.length;
  $('#later small').textContent = `${count(next.length, 'book')}: ${next.slice(0, 3).join(', ')}${next.length > 3 ? ', and more' : ''}`;
  if (!book && !time) return;
  $('#now').hidden = false;
  $('#now').href = book ? `library/#${book.id}` : 'library/';
  $('#now b').textContent = book ? book.title : 'Library';
  $('#now small').textContent = [book?.author, book && `${book.percent}% read`, time].filter(Boolean).join(', ');
}
$('#later').onclick = () => { sessionStorage.libraryGo = JSON.stringify({ place: 'all', status: 'later' }); };
$('#open-sort').onclick = () => to('folders', 'review');

/* Places */
let place = '';
const at = () => location.hash === '#folders' ? 'folders' : 'home';
// One change of the side menu and the content. Only a new place has motion.
function go() {
  // Folders opens the items that wait. If there are none, it opens the columns.
  if (at() === 'folders' && !tab) tab = sort.count() ? 'review' : 'files';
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
  enter(...now === 'home' ? $('#home').children : [$('#folder-name'), ...$('#sort').children, ...$('#body').children]);
}
// Without a part, Folders selects its first part again.
const to = (where, part = '') => { tab = part; if (at() === where) go(); else location.hash = where === 'home' ? '' : where; };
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
  checkVault(home.handle).catch(trouble);
  current().catch(console.warn);
  if (place === 'files' && !query) browse.refresh().catch(trouble);
  parcel();
}
let linked;
// Items that the + dialog of the Library sent to this page.
async function parcel() {
  if (!ready()) return;
  const got = await handed();
  if (!got?.items.length) return;
  // Without this, the items come before the app finds the AI, and get no suggestion.
  await linked;
  try {
    if (got.keep) await sort.toInbox(got.items, got.about);
    else if (!await sort.add(got.items, got.about)) return box.add(async () => got.items);
    to('folders', 'review');
  } catch (e) { trouble(e); }
}
const choose = once(async () => {
  if (sort.working()) return toast('Stop the AI first.');
  if (await disk.choose()) { browse.reset(); sort.reset(); prefs.load(null); query = $('#find').value = ''; }
  await rescan();
});
const reopen = once(async () => {
  if (await disk.allow()) await rescan();
  else toast('The app needs permission to open the folder.');
});
const preset = once(async () => { await disk.create(); await rescan(); toast('The folders are ready.'); });
$('#rescan').onclick = once(() => rescan());
/* Drawing */
function draw() {
  const on = ready();
  if (!on) $('#badge').hidden = true;
  $('#folder-info').textContent = home.open ? count(home.files.length + home.waiting.length, 'file') : home.name;
  $('#folder-info').title = home.name;
  $('#rescan').hidden = !home.open;
  $('#setup').hidden = on;
  $('#open-sort').hidden = !on;
  $('#sort').hidden = !on || place !== 'review';
  if (!on) $('#setup').replaceChildren(begin());
  else sort.draw();
  if ($('#folders').hidden) return;
  $('#folder-name').textContent = { review: 'To sort', files: 'Browse', past: 'History' }[tab];
  $('#folders').classList.toggle('wide', tab === 'files' && !query);
  if (!on) {
    const card = el('div', 'card empty'), b = button('Go to Home', 'house', 'solid');
    b.onclick = () => to('home');
    card.append(el('h2', '', 'Open your home folder first'), b);
    $('#body').replaceChildren(card);
  } else if (tab === 'review') $('#body').replaceChildren();
  else if (tab === 'past') past(sort.undo, () => tab === 'past' && !$('#folders').hidden).catch(trouble);
  else if (query) results(query, path => { query = $('#find').value = ''; draw(); browse.show(path).catch(trouble); });
  else if (!browse.box.isConnected) {
    $('#body').replaceChildren(browse.box);
    browse.refresh().catch(trouble);
  }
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
checkVault(home.handle).catch(trouble);
current();
go();
linked = page.link().catch(console.warn);
if (home.open) await rescan().catch(trouble);
// The Library changes its files while this page waits behind it.
addEventListener('pageshow', e => { if (e.persisted && home.open) once(rescan)(); });
onHome(() => location.reload());
document.documentElement.dataset.ready = '1';
