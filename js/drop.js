// The drop zone on the home page: add files or folders, and describe them. Then they go to the list in sort.js, or to the Inbox.
// The original files always stay in their place.
import { icon, toast } from '../lib/shared-ui/js/index.js';
import { $, count, el } from '../core/dom.js';
import { enter } from '../core/frame.js';
import { isBook } from '../core/folders.js';
import * as disk from './home.js';
import { home } from './home.js';
import { ai } from './ai.js';
import { described } from './sort.js';
import { button, line, trouble } from './ui.js';
const { MOST } = disk, JUNK = /^(\.DS_Store|Icon\r|Thumbs\.db|desktop\.ini)$/, APP = /\.(app|photoslibrary|musiclibrary|tvlibrary|sparsebundle|framework)$/i;

// One item is one file, or one folder with all the files in it. A folder stays complete.
let serial = 0;
function item(name, files, folder) {
  if (folder && APP.test(name)) throw new Error(`“${name}” is an app or a package. Copy it with Finder.`);
  if (folder && files.some(f => f.path.split('/').includes('.git'))) throw new Error(`“${name}” contains a code repository. Copy it with Finder.`);
  files = files.filter(f => !JUNK.test(f.path.split('/').pop()));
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
      if (h && (await home.handle.resolve(h) || h.kind === 'directory' && await h.resolve(home.handle))) throw new Error(`“${h.name}” is already in your home folder. Put it in the Inbox to sort it.`);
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

// sort: the list from sort.js
export function intake(sort) {
  const box = $('#intake');
  let items = [], about = '', busy = '', shown = '';
  const reset = () => { items = []; about = ''; busy = ''; draw(); };
  const what = i => i.folder ? `Folder, ${count(i.files.length, 'file')}` : `${Math.max(1, Math.round(i.size / 1024)).toLocaleString('en')} KB`;

  async function add(get) {
    if (!home.open || disk.lacking().length) return toast('Open your home folder and create the preset folders first.');
    if (busy) return toast('Wait until the app is ready.');
    try {
      items.push(...await get());
      draw();
      $('#about')?.focus();
    } catch (e) { trouble(e); }
  }
  // The items leave the drop zone, so the person can add more.
  async function find() {
    if (await sort.add(items, about.trim()).catch(trouble)) reset();
  }
  async function later() {
    busy = 'The app copies the files…';
    draw();
    try {
      await sort.toInbox(items, about.trim(), (n, all) => { const p = $('#intake .say'); if (p) p.textContent = `${n} of ${all} files copied`; });
      reset();
    } catch (e) {
      busy = '';
      trouble(e);
      draw();
    }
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
    } else if (!items.length) out.push(icon('inbox'), el('h2', '', 'Drop files or folders here'), el('p', 'soft', 'Describe them, and the AI finds a place for them. You approve the place before the app copies them.'), row);
    else {
      const list = el('ul', 'list'), field = el('label', 'field', 'What is this? (necessary)'), text = Object.assign(el('textarea'), { id: 'about', rows: 2, maxLength: 300, required: true, value: about, placeholder: 'For example: receipt for the new washing machine' });
      const acts = el('div', 'row'), go = button(ai.model ? 'Find a place with AI' : 'Find a place', 'sparkles', 'solid'), keep = button('Keep in Inbox', 'inbox'), no = button('Cancel');
      for (const i of items) {
        const li = line(i.folder ? 'folder' : 'file', i.name, what(i)), x = button('', 'x', '');
        x.setAttribute('aria-label', `Remove ${i.name}`);
        x.onclick = () => { items = items.filter(k => k !== i); draw(); };
        li.append(x);
        list.append(li);
      }
      const hint = el('p', 'note'), check = () => {
        go.disabled = keep.disabled = !described(about);
        hint.textContent = go.disabled ? 'Write a short description first.' : items.length > 1 ? 'The description is for all these items.' : ai.model ? '' : 'No AI is selected. The app uses clear words, and you select the folder.';
      };
      text.oninput = () => { about = text.value; check(); };
      text.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!go.disabled) go.click(); } };
      field.append(text);
      go.id = 'place';
      keep.id = 'keep';
      keep.title = 'Copy the items to the Inbox, and sort them later';
      go.onclick = find;
      keep.onclick = later;
      no.onclick = reset;
      acts.append(go, keep, no);
      check();
      out.push(el('h2', '', `${count(items.length, 'item')} to add`), list, row, field, hint, acts);
    }
    box.dataset.step = busy ? 'busy' : items.length ? 'add' : 'empty';
    // Only a new step has motion. A new scan draws the same step again.
    const now = `${box.dataset.step} ${items.length}`, fresh = shown && now !== shown;
    shown = now;
    box.replaceChildren(...out);
    if (fresh) enter(...out);
  }
  for (const id of ['#add-files', '#add-folder']) $(id).onchange = e => { const list = [...e.target.files]; e.target.value = ''; if (list.length) add(() => picked(list)); };
  // A new scan or a new model does not remove what the person writes.
  return { add, draw: () => { if (document.activeElement?.id !== 'about') draw(); }, reset };
}
