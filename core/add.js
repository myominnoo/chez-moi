// The + dialog, which is the same on all pages: add files or folders, and describe them. A drop on a page opens it too.
// What happens next is the work of the page. The original files always stay in their place.
import { icon, toast } from '../lib/shared-ui/js/index.js';
import { $, count, el } from './dom.js';
import { homeFolder, isBook, MOST } from './folders.js';
import { nameOf } from './disk.js';
import { get, set } from './folders.js';
import { enter } from './frame.js';
import { button, line, trouble } from './ui.js';
export const described = text => (text.match(/\p{L}/gu) || []).length >= 3;
// These files are always books. A PDF can be a book or a document, so the person decides.
const sure = i => i.books && i.files.every(f => !/\.pdf$/i.test(f.path));

/* From the Library to Folders. The files wait in the browser, because a page cannot give files to a different page. */
const WAY = 'added';
export const hand = async parcel => { await set(WAY, parcel); };
// Gives the parcel one time.
export async function handed() {
  const parcel = await get(WAY).catch(() => null);
  if (parcel) await set(WAY, null);
  // The two pages count the items separately.
  parcel?.items.forEach(i => { i.path = `drop-${++serial}`; });
  return parcel;
}

const JUNK = /^(\.DS_Store|Icon\r|Thumbs\.db|desktop\.ini)$/, APP = /\.(app|photoslibrary|musiclibrary|tvlibrary|sparsebundle|framework)$/i;

// One item is one file, or one folder with all the files in it. A folder stays complete.
let serial = 0;
function item(name, files, folder) {
  if (folder && APP.test(name)) throw new Error(`“${name}” is an app or a package. Copy it with Finder.`);
  if (folder && files.some(f => f.path.split('/').includes('.git'))) throw new Error(`“${name}” contains a code repository. Copy it with Finder.`);
  files = files.filter(f => !JUNK.test(nameOf(f.path)));
  if (!files.length) throw new Error(`There are no files in “${name}”.`);
  return { path: `drop-${++serial}`, fresh: true, name, folder, files, size: files.reduce((n, f) => n + f.file.size, 0), changed: Math.max(...files.map(f => f.file.lastModified)),
    books: files.every(f => isBook(f.path)), ...folder && { inside: files.slice(0, 15).map(f => f.path), total: files.length } };
}
async function walk(entry, at, out) {
  if (out.length > MOST) throw new Error(`A folder can have a maximum of ${MOST.toLocaleString('en')} files here. Copy it with Finder.`);
  if (entry.isFile) return void out.push({ path: at, file: await new Promise((yes, no) => entry.file(yes, no)) });
  const reader = entry.createReader();
  for (let list; (list = await new Promise((yes, no) => reader.readEntries(yes, no))).length;) for (const e of list) await walk(e, at ? `${at}/${e.name}` : e.name, out);
}
// Call this directly in the drop event, because the browser clears the list after the event.
export function dropped(transfer) {
  const all = [...transfer.items].filter(i => i.kind === 'file').map(i => ({ entry: i.webkitGetAsEntry?.(), file: i.getAsFile(), handle: i.getAsFileSystemHandle?.().catch(() => null) }));
  return async () => {
    const out = [];
    for (const { entry, file, handle } of all) {
      const h = await handle;
      const root = await homeFolder();
      if (h && root && (await root.resolve(h).catch(() => null) || h.kind === 'directory' && await h.resolve(root).catch(() => null))) throw new Error(`“${h.name}” is already in your home folder. Move it to the Inbox with Finder to sort it.`);
      if (!entry?.isDirectory) { if (file) out.push(item(file.name, [{ path: file.name, file }], false)); continue; }
      const files = [];
      await walk(entry, '', files);
      out.push(item(entry.name, files, true));
    }
    return out;
  };
}
const picked = list => {
  const folders = new Map(), out = [];
  for (const file of list) {
    const [top, ...rest] = (file.webkitRelativePath || '').split('/');
    if (!rest.length) out.push(item(file.name, [{ path: file.name, file }], false));
    else folders.set(top, [...folders.get(top) || [], { path: rest.join('/'), file }]);
  }
  for (const [name, files] of folders) {
    if (files.length > MOST) throw new Error(`A folder can have a maximum of ${MOST.toLocaleString('en')} files here. Copy it with Finder.`);
    out.push(item(name, files, true));
  }
  return out;
};

// The page gives: ready() is false when it cannot take items now. books(items) puts books in the Library.
// place(items, about) finds a place, and keep(items, about, progress) puts them in the Inbox. They give false to keep the dialog open.
// library: true on the pages of the Library, where a PDF is usually a book.
export function adder({ ready, books, place, keep, library = false }) {
  document.body.insertAdjacentHTML('beforeend', `<dialog id="adder" class="dialog window" aria-labelledby="adder-title"><div class="bar"><h2 id="adder-title">Add files</h2></div><div id="adder-body"></div></dialog>
    <input id="add-files" type="file" multiple hidden><input id="add-folder" type="file" webkitdirectory hidden><div id="drop" hidden><p>Drop the files or folders to add them</p></div>`);
  const win = $('#adder'), box = $('#adder-body'), shut = button('', 'x', '');
  let items = [], about = '', busy = '', shown = '';
  shut.setAttribute('aria-label', 'Close');
  shut.onclick = () => win.close();
  $('.bar', win).append(shut);
  // A click outside does not close it when there are items, because the person can lose the description.
  win.onclick = e => { if (e.target === win && !items.length) win.close(); };
  win.oncancel = e => { if (busy) e.preventDefault(); };
  win.onclose = () => { if (!busy) reset(); };
  const reset = () => { items = []; about = ''; draw(); };
  const what = i => i.folder ? `Folder, ${count(i.files.length, 'file')}` : `${Math.max(1, Math.round(i.size / 1024)).toLocaleString('en')} KB`;

  function open() {
    if (win.open || !ready()) return win.open;
    shown = '';
    draw();
    win.showModal();
    return true;
  }
  async function add(get) {
    if (busy) return toast('Wait until the app is ready.');
    if (!open()) return;
    try {
      items.push(...await get());
      draw();
      $('#about')?.focus();
    } catch (e) { trouble(e); }
  }
  // The dialog closes only when the page has the items.
  async function run(say, work) {
    busy = say;
    draw();
    shut.disabled = true;
    try {
      if (await work((n, all) => { const p = $('.say', box); if (p) p.textContent = `${n} of ${all} files copied`; }) !== false) items = [];
    } catch (e) { trouble(e); }
    busy = '';
    shut.disabled = false;
    if (items.length) draw();
    else win.close();
  }
  function draw() {
    const out = [], row = el('div', 'row'), files = button('Select files', 'file-plus'), folder = button('Select folder', 'folder');
    files.onclick = () => $('#add-files').click();
    folder.onclick = () => $('#add-folder').click();
    row.append(files, folder);
    if (busy) {
      const say = el('p', 'say', busy);
      say.setAttribute('role', 'status');
      out.push(say);
    } else if (!items.length) {
      const zone = el('div', 'zone');
      zone.append(icon('inbox'), el('p', '', 'Drop files or folders here'), row);
      out.push(zone, el('p', 'note', 'The app copies them. The originals stay in their place.'));
    } else {
      const list = el('ul', 'list'), acts = el('div', 'row'), allBooks = items.every(i => i.books), onlyBooks = items.every(sure), bookFirst = allBooks && (library || onlyBooks);
      for (const i of items) {
        const li = line(i.folder ? 'folder' : 'file', i.name, what(i)), x = button('', 'x', '');
        x.setAttribute('aria-label', `Remove ${i.name}`);
        x.onclick = () => { items = items.filter(k => k !== i); draw(); };
        li.append(x);
        list.append(li);
      }
      out.push(list, row);
      const shelf = allBooks && button('Add to Library', 'library', bookFirst ? 'solid' : 'quiet');
      if (shelf) {
        shelf.id = 'to-library';
        shelf.onclick = () => run('The app copies the books…', p => books(items, p));
      }
      if (onlyBooks) out.push(el('p', 'note', 'Books need no description. They go to the Inbox, and you can read them before you sort them.'));
      else {
        const field = el('label', 'field', allBooks ? 'What is this? (necessary for a place in your folders)' : 'What is this? (necessary)'), text = Object.assign(el('textarea'), { id: 'about', rows: 2, maxLength: 300, required: !allBooks, value: about, placeholder: 'For example: receipt for the new washing machine' });
        const go = button('Find a place', 'sparkles', bookFirst ? 'quiet' : 'solid'), later = button('Keep in Inbox', 'inbox'), hint = el('p', 'note');
        const check = () => {
          go.disabled = later.disabled = !described(about);
          hint.textContent = !go.disabled ? items.length > 1 ? 'The description is for all these items.' : '' : allBooks ? 'If this is a book, select Add to Library. If not, write a short description.' : 'Write a short description first.';
        };
        text.oninput = () => { about = text.value; check(); };
        text.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!go.disabled) go.click(); } };
        go.id = 'place';
        later.id = 'keep';
        later.title = 'Copy the items to the Inbox, and sort them later';
        go.onclick = () => run('The app prepares the items…', () => place(items, about.trim()));
        later.onclick = () => run('The app copies the files…', p => keep(items, about.trim(), p));
        field.append(text);
        check();
        out.push(field, hint);
        acts.append(go, later);
      }
      if (shelf) bookFirst ? acts.prepend(shelf) : acts.append(shelf);
      out.push(acts);
    }
    win.dataset.step = busy ? 'busy' : items.length ? 'add' : 'empty';
    $('#adder-title').textContent = items.length ? `Add ${count(items.length, 'item')}` : 'Add files';
    const now = `${win.dataset.step} ${items.length}`, fresh = shown && now !== shown;
    shown = now;
    box.replaceChildren(...out);
    if (fresh) enter(...out);
  }
  for (const id of ['#add-files', '#add-folder']) $(id).onchange = e => { const list = [...e.target.files]; e.target.value = ''; if (list.length) add(() => picked(list)); };

  let over = 0;
  const carries = e => e.dataTransfer?.types.includes('Files');
  addEventListener('dragenter', e => { if (carries(e)) { over++; $('#drop').hidden = win.open; } });
  addEventListener('dragleave', e => { if (carries(e) && --over <= 0) { over = 0; $('#drop').hidden = true; } });
  addEventListener('dragover', e => { if (carries(e)) e.preventDefault(); });
  addEventListener('drop', e => {
    if (!carries(e)) return;
    // A part of the page, such as the food in the review, can take the files.
    const taken = e.defaultPrevented;
    e.preventDefault();
    over = 0;
    $('#drop').hidden = true;
    if (!taken) add(dropped(e.dataTransfer));
  });
  $('#add').onclick = open;
  draw();
  return { open, add };
}
