import { flip, glide, loadIcons, icon, steppers, toast } from '../lib/shared-ui/js/index.js';
import { $, $$, count, el } from '../core/dom.js';
import { ALL, onHome, partOf } from '../core/folders.js';
import { libraryRoot } from '../library/js/root.js';
import { enter, tools } from '../core/frame.js';
import { startLook } from '../core/look.js';
import { visit } from '../core/full.js';
import { checkVault, noteLink } from '../core/obsidian.js';
import { options, saveOptions } from '../core/options.js';
import * as prefs from '../core/prefs.js';
import { searchBox } from '../core/search.js';
import { initSettings } from '../core/settings.js';
import { common } from '../core/shortcuts.js';
import * as disk from './home.js';
import { home } from './home.js';
import { startAI } from './ai.js';
import { asker } from './ask.js';
import { adder, handed } from '../core/add.js';
import { canOpen } from '../core/mac.js';
import { browser } from './browse.js';
import { editor } from './edit.js';
import { results } from './find.js';
import { drawBook, newNote, startDoing } from './doing.js';
import { reading } from './reading.js';
import { sorter } from './sort.js';
import { forget } from './days.js';
import { careerPage, jobPage } from './careerpage.js';
import { drawPanels, setNext } from './panels.js';
import { onFile } from './desk.js';
import { recipePage } from './recipepage.js';
import { watch } from '../core/watch.js';
import { arriveHome, drawTrackers, loadTrackers, startTrackers } from './trackers.js';
import { button, needsHome, once, queued, trouble } from '../core/ui.js';

// Home shows the day, and it opens the list of items to sort. Folders shows the columns.
let query = '', asking = null;
const ready = () => home.open && !disk.lacking().length;
const sort = await sorter({ settings: options, rescan: found => rescan(found), showFile: path => showFile(path) }), edit = editor({ advise: sort.advise, move: (...a) => shiftTo(...a) }), browse = browser({ noteLink, placed: () => asking?.place(), move: (...a) => shiftTo(...a), inbox: (...a) => toInbox(...a), edit: (path, now) => edit(path, now).catch(trouble), undo: ids => sort.undo(ids) });
const box = adder({
  ready() {
    if (ready()) return true;
    to('home');
    toast('Open your home folder and create the preset folders first.');
    return false;
  },
  async books(items, progress) {
    if (!await sort.toLibrary(items, progress)) return false;
    to('sort');
  },
  async place(items, about) {
    if (!await sort.add(items, about)) return false;
    to('sort');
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
asking = asker({
  now: browse.now,
  settings: () => panel.open('ai'),
  onOpen(open) { $('#folders').classList.toggle('asking', open); $('#open-ask').setAttribute('aria-expanded', open); if (!open) $('#open-ask').focus(); },
  async move(list) {
    const r = await disk.moveAll(list);
    for (const x of r.moved) browse.moved(x.path, x.at);
    await rescan();
    // The columns open the new place.
    const one = r.moved[0]?.at;
    if (one && place === 'folders' && !query) await (list.length === 1 && !list[0].folder ? browse.show(one) : browse.open(list.length === 1 ? one : one.split('/').slice(0, -1).join('/'))).catch(trouble);
    return { ...r, undo: async () => { for (const id of r.books) await bookBack(id); if (r.ids.length) await sort.undo(r.ids); } };
  },
});
$('#folders-in').append(asking.box);
$('#open-ask').onclick = () => asking.turn();
// The hidden files show only in the columns. The search, the AI, and To sort do not use them.
function drawHidden() {
  const b = $('#show-hidden'), words = `${options.hidden ? 'Hide' : 'Show'} hidden files`;
  b.setAttribute('aria-pressed', options.hidden);
  b.setAttribute('aria-label', words);
  b.title = `${words} (.)`;
  b.replaceChildren(icon(options.hidden ? 'eye' : 'eye-off'));
}
$('#show-hidden').onclick = once(async () => {
  await saveOptions({ hidden: !options.hidden });
  drawHidden();
  await browse.refresh();
});
drawHidden();
// The path is in the row of the title.
$('#folders h1').after(browse.crumbs);
// The page must show before its window opens.
const startAt = (where, fn) => () => { addEventListener('hashchange', () => fn(), { once: true }); to(where); };
startDoing({ recipe: startAt('recipes', () => recipePage.create()), job: startAt('career', () => jobPage.create()), add: () => box.open(), organize: () => organize() });
$('#open-home').onclick = () => panel.open('home');
startTrackers(() => panel.open('goals'), trouble, () => rescan());
addEventListener('keydown', e => common(e, { panel, add: box.open, organize, go: [() => to('home'), () => to('folders'), () => visit('library/'), () => visit('library/#notes'), () => to('recipes'), () => to('career')], more: place === 'home' && !$('#trackers').hidden && { r: () => $('#review-day').click(), n: newNote } || desks[place] && ready() && { n: desks[place].create } || place === 'folders' && ready() && { a: () => asking.turn(), '.': () => $('#show-hidden').click() } }));

/* The Library */
// The current book and the reading time, from the files of the Library.
async function current() {
  if (!home.open || !home.dirs.library) { setNext([]); return drawBook(null); }
  const folder = await libraryRoot(home.handle);
  // The settings of the reader are with the data of the Library.
  prefs.load(folder).catch(console.warn);
  const { book, seconds, next } = await reading(folder);
  drawTrackers(seconds);
  drawBook(book, next);
  setNext(next);
}
$('#sort-back').onclick = () => to('home');

/* Places */
let place = '';
// The pages with a list of notes. The search box finds a note in the list.
const desks = { recipes: recipePage, career: careerPage }, WORDS = { recipes: 'recipes', career: 'applications' }, PAGES = { home: '#home', sort: '#sorting', folders: '#folders', recipes: '#recipes', career: '#career' };
const at = () => { const name = location.hash.slice(1); return name && PAGES[name] ? name : 'home'; };
// One change of the side menu and the content. Only a new place has motion.
function go() {
  const now = at(), was = place, fresh = place && now !== place;
  place = now;
  // A different place ends the search.
  if (now !== 'folders' && query || fresh && (desks[now] || desks[was])) clear();
  $('#find').ariaLabel = desks[now] ? `Search the ${WORDS[now]}` : 'Search files and folders';
  $('#find').placeholder = desks[now] ? `Search ${WORDS[now]}` : 'Search';
  const change = () => {
    $('#frame').dataset.page = now;
    for (const [name, box] of Object.entries(PAGES)) $(box).hidden = name !== now;
    $$('#side-nav [data-place]').forEach(b => b.setAttribute('aria-current', b.dataset.place === now));
    draw();
    for (const d of Object.values(desks)) d.draw();
  };
  if (!fresh) return change();
  menu(false);
  tools(() => flip($('#side-nav'), 'app', change));
  $('.scroll').scrollTop = 0;
  if (now === 'home') return arriveHome(true);
  enter(...now === 'sort' ? [$('#sorting>.top'), ...$('#sort').children] : $(PAGES[now]).children);
}
const to = where => { if (at() === where) go(); else location.hash = where === 'home' ? '' : where; };
$$('#side-nav [data-place]').forEach(b => { b.onclick = () => { if (query) clear(); to(b.dataset.place); }; });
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
// A search looks through all files. It shows its results on Folders, and it goes back to the first place after that.
let from = 'folders';
const find = searchBox({
  what: () => desks[at()] ? '' : 'Files and folders',
  other: ['Search the Library', 'library/'],
  hits: () => desks[at()]?.rows() || $$('#body .list .link'),
  set(words) {
    if (desks[at()]) return desks[at()].find(words);
    const had = query, back = from;
    query = words.trim();
    if (query && place !== 'folders') { from = place; to('folders'); }
    else if (!query && had && back !== 'folders') { from = 'folders'; to(back); }
    else if (place === 'folders') draw();
  },
});
function clear() { query = ''; from = 'folders'; find.clear(); for (const d of Object.values(desks)) d.find(''); }

const showFile = path => { if (query) clear(); to('folders'); browse.show(path).catch(trouble); };
onFile(showFile);

/* The home folder */
// found() runs after the scan and before the list forgets old items.
async function rescan(found) {
  try { await disk.scan(); } catch (e) {
    home.open = false;
    draw();
    throw e.name === 'NotFoundError' ? new Error('The folder is not there now. Select it again.') : e;
  }
  found?.();
  newAtTop();
  sort.sync();
  draw();
  checkVault(home.handle).catch(trouble);
  loadTrackers(current().catch(console.warn)).catch(trouble);
  const goal = sessionStorage.folderGo;
  delete sessionStorage.folderGo;
  // A link in a note leads to this file.
  if (goal) showFile(goal);
  else if (place === 'folders' && !query) browse.refresh().catch(trouble);
  parcel();
  follow();
}
// Something new at the top level, for example from Finder. The app cannot stop Finder, so it tells the person where new items go.
let top = null;
function newAtTop() {
  const list = disk.atTop(), fresh = top?.handle === home.handle ? list.filter(p => !top.list.includes(p)) : [];
  top = { handle: home.handle, list };
  if (fresh.length) toast(`${fresh.length === 1 ? `“${fresh[0]}” is` : `${fresh.length} new items are`} at the top level. New files and folders go to the Inbox until you sort them.`, { label: 'Move to the Inbox', run: () => toInbox(fresh) });
}
const toInbox = once(async paths => {
  const { id, moved, failed } = await disk.toInbox(paths);
  await rescan();
  if (!moved) throw new Error(failed[0]?.error || 'The item did not move.');
  toast(`${count(moved, 'item')} moved to the Inbox.`, { label: 'Undo', run: () => sort.undo([id]) });
});
let linked = null;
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
    to('sort');
  } catch (e) { trouble(e); }
}
const choose = once(async () => {
  if (sort.working()) return toast('Stop the AI first.');
  if (await disk.choose()) { forget(); browse.reset(); sort.reset(); prefs.load(null); clear(); }
  await rescan();
});
const reopen = once(async () => {
  if (await disk.allow()) await rescan();
  else toast('The app needs permission to open the folder.');
});
const preset = once(async () => { await disk.create(); await rescan(); toast('The folders are ready.'); });
$('#rescan').onclick = () => rescan().catch(trouble);
// The window is for files, notes, and books, so its code comes only when a person opens it.
let organizer = null;
const organize = () => (organizer ??= import('./organizer.js').then(m => m.start({ ai: page, reopen, rescan, showFile }))).then(w => w.open()).catch(e => { organizer = null; trouble(e); });
$('#open-organize').onclick = organize;
// Moves or renames one item for the columns and the Edit window.
const shiftTo = queued(async (path, dir, name, sure) => {
  const r = await disk.relocate(path, dir, name, sure);
  if (!r) return;
  browse.moved(path, r.to);
  await rescan();
  toast(`The new place is ${r.to.split('/').join(' › ')}.${r.links ? ` The app corrected the links in ${count(r.links, 'note')}.` : ''}`, { label: 'Undo', run: () => r.book ? bookBack(r.id) : sort.undo([r.id]) });
});
const bookBack = queued(async id => {
  try { await disk.unshelve(id); } finally { await rescan(); }
  toast('The book is in its old place.');
});
// The columns follow each change in the folder at once. A new, moved, or removed file also starts a scan.
let watched = null;
function follow() {
  if (watched === home.handle) return;
  watched = home.handle;
  watch(home.handle, {
    near: () => { if (home.open && place === 'folders' && !query) browse.refresh().catch(trouble); },
    far: () => { if (home.open) rescan().catch(trouble); },
    all: () => options.hidden,
    busy: () => browse.busy() || !!sort.working(),
  });
}
/* Drawing */
function draw() {
  const on = ready();
  $('#folder-info').textContent = home.open ? count(home.files.length + home.waiting.length, 'file') : home.name;
  $('#folder-info').title = home.name;
  $('#rescan').hidden = !home.open;
  $('#setup').hidden = on;
  $('#trackers').hidden = $('#doing').hidden = !on;
  if (!on) $('#setup').replaceChildren(begin());
  if (on) drawPanels();
  arriveHome();
  if (on) sort.draw();
  else $('#sort').replaceChildren(needsHome('The files that wait for a place show here.', () => to('home')));
  organizer?.then(w => w.again(), () => {});
  if ($('#folders').hidden) return;
  $('#open-organize').hidden = $('#open-ask').hidden = $('#show-hidden').hidden = !on;
  $('#folders-in').classList.toggle('ready', on);
  $('#folders').classList.toggle('wide', !query);
  browse.crumbs.hidden = !on || !!query;
  if (!on) {
    $('#body').replaceChildren(needsHome('Your folders and files show here.', () => to('home')));
  } else if (query) results(query, path => { clear(); draw(); browse.show(path).catch(trouble); });
  else if (!browse.box.isConnected) {
    $('#body').replaceChildren(browse.box);
    browse.refresh().catch(trouble);
  }
}
function begin() {
  const card = el('div', 'vacant'), row = el('div', 'row');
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
function greet() {
  const now = new Date(), hour = now.getHours(), put = (e, t) => { if (e.textContent !== t) e.textContent = t; };
  put($('#hello'), hour < 5 ? 'Good night' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening');
  put($('#hello-now'), `${now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}, ${now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`);
}
greet();
// The text changes with the minute, so the other seconds do no work.
let minute = new Date().getMinutes();
setInterval(() => { const m = new Date().getMinutes(); if (m !== minute) { minute = m; greet(); } }, 1000);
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
addEventListener('pageshow', e => { if (e.persisted && home.open) rescan().catch(trouble); });
find.take();
onHome(() => location.reload());
document.documentElement.dataset.ready = '1';
