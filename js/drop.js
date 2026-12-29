// The drop zone on the home page: add files or folders, describe them, get a place from AI, and approve it.
// The app writes nothing to the home folder before the approval. The original files always stay in their place.
import { icon } from '../lib/shared-ui/js/index.js';
import { $, count, el } from '../core/dom.js';
import { enter } from '../core/frame.js';
import { isBook } from '../core/folders.js';
import * as disk from './home.js';
import { home } from './home.js';
import { guess } from './para.js';
import { suggest } from './ai.js';
const MOST = 5000, JUNK = /^(\.DS_Store|Icon\r|Thumbs\.db|desktop\.ini)$/, APP = /\.(app|photoslibrary|musiclibrary|tvlibrary|sparsebundle|framework)$/i;
export const described = text => (text.match(/\p{L}/gu) || []).length >= 3;

// One item is one file, or one folder with all the files in it. A folder stays complete.
let serial = 0;
function item(name, files, folder) {
  if (folder && APP.test(name)) throw new Error(`“${name}” is an app or a package. Copy it with Finder.`);
  if (folder && files.some(f => f.path.split('/').includes('.git'))) throw new Error(`“${name}” contains a code repository. Copy it with Finder.`);
  files = files.filter(f => !JUNK.test(f.path.split('/').pop()));
  if (!files.length) throw new Error(`There are no files in “${name}”.`);
  return { path: `drop-${++serial}`, name, folder, files, size: files.reduce((n, f) => n + f.file.size, 0), changed: Math.max(...files.map(f => f.file.lastModified)),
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
      if (h && (await home.handle.resolve(h) || h.kind === 'directory' && await h.resolve(home.handle))) throw new Error(`“${h.name}” is already in your home folder. Use Folders to sort it.`);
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

// tools: { row, button, toast, trouble, model, name, permit, contents, done, undo }
export function intake(tools) {
  const { button, toast, trouble } = tools, box = $('#intake'), plans = new Map();
  let items = [], about = '', step = 'add', stop = null, said = '', last = null, shown = '';
  const reset = () => { items = []; about = ''; step = 'add'; last = null; plans.clear(); draw(); };
  const line = (sign, text, small) => { const li = el('li'), s = el('span', '', text); s.append(el('small', '', small)); li.append(icon(sign), s); return li; };
  const what = i => i.folder ? `Folder, ${count(i.files.length, 'file')}` : `${Math.max(1, Math.round(i.size / 1024)).toLocaleString('en')} KB`;

  async function add(get) {
    if (!home.open || disk.lacking().length) return toast('Open your home folder and create the preset folders first.');
    if (step === 'busy' || step === 'review') return toast('Approve or cancel the items on the home page first.');
    try {
      const more = await get();
      if (step === 'done') reset();
      items.push(...more);
      draw();
      $('#about')?.focus();
    } catch (e) { trouble(e); }
  }
  async function find() {
    const m = tools.model(), list = [];
    if (m && !await tools.permit(m, 'agreedDrop', `${tools.name(m)} gets your description, and the name, size, and date of ${count(items.length, 'item')}. For a folder, it also gets the names of some files. It also gets the names of your subfolders.`)) return;
    step = 'busy';
    stop = new AbortController();
    said = m ? `${tools.name(m)} looks for a place…` : 'The app looks for a place…';
    draw();
    try {
      for (const i of items) list.push({ ...i, about, start: tools.contents() && !i.folder ? await disk.startText(i.files[0].file).catch(() => '') : '' });
      for (const i of list) { const g = guess(i.name, home.subs, i); if (g) plans.set(i.path, { ...g, pick: false }); }
      if (m) await suggest(m, list, home.subs, { signal: stop.signal, found: answers => { for (const [path, a] of answers) plans.set(path, { ...a, pick: a.sure }); } });
      step = 'review';
    } catch (e) {
      step = 'add';
      plans.clear();
      trouble(e);
    }
    stop = null;
    draw();
  }
  async function approve() {
    const yes = items.filter(i => plans.get(i.path)?.pick && plans.get(i.path).part);
    if (!yes.length || step !== 'review') return;
    step = 'busy';
    said = 'The app copies the files…';
    draw();
    try {
      const { id, added, failed, gone } = await disk.add(yes.map(i => ({ item: i, ...plans.get(i.path) })), about, (n, all) => { said = `${n} of ${all} files copied`; const p = $('#intake .say'); if (p) p.textContent = said; });
      items = items.filter(i => !gone.has(i.path));
      last = { id, added, failed };
      step = items.length ? 'review' : 'done';
      if (failed.length) toast(`${count(failed.length, 'file was', 'files were')} not copied. ${failed[0].error}`);
      else if (items.length) toast(`${count(added.length, 'item is', 'items are')} in place.`);
      await tools.done();
    } catch (e) {
      step = 'review';
      trouble(e);
    }
    draw();
  }
  const status = () => {
    const go = $('#approve');
    if (!go) return;
    const n = items.filter(i => plans.get(i.path)?.pick && plans.get(i.path).part).length;
    go.lastChild.textContent = n ? `Approve ${count(n, 'item')}` : 'Approve';
    go.disabled = !n;
  };
  const shop = { get: p => plans.get(p), set: (p, plan) => plans.set(p, plan), changed: status };

  function draw() {
    const ready = home.open && !disk.lacking().length, out = [];
    if (!ready) out.push(icon('inbox'), el('h2', '', 'Add files and folders'), el('p', 'soft', 'Open your home folder below first. Then you can drop items here.'));
    else if (step === 'add') {
      const row = el('div', 'row'), files = button('Select files', 'file-plus'), folder = button('Select folder', 'folder');
      files.onclick = () => $('#add-files').click();
      folder.onclick = () => $('#add-folder').click();
      row.append(files, folder);
      if (!items.length) out.push(icon('inbox'), el('h2', '', 'Drop files or folders here'), el('p', 'soft', 'Describe them, and the AI finds a place for them. You approve the place before the app copies them.'), row);
      else {
        const list = el('ul', 'list'), field = el('label', 'field', 'What is this? (necessary)'), text = Object.assign(el('textarea'), { id: 'about', rows: 2, maxLength: 300, required: true, value: about, placeholder: 'For example: receipt for the new washing machine' });
        const acts = el('div', 'row'), go = button(tools.model() ? 'Find a place with AI' : 'Find a place', 'sparkles', 'solid'), no = button('Cancel');
        for (const i of items) {
          const li = line(i.folder ? 'folder' : 'file', i.name, what(i)), x = button('', 'x');
          x.setAttribute('aria-label', `Remove ${i.name}`);
          x.onclick = () => { items = items.filter(k => k !== i); draw(); };
          li.append(x);
          list.append(li);
        }
        const hint = el('p', 'note'), check = () => {
          go.disabled = !described(about);
          hint.textContent = go.disabled ? 'Write a short description first.' : tools.model() ? items.length > 1 ? 'The description is for all these items.' : '' : 'No AI is selected. The app uses clear words, and you select the folder.';
        };
        text.oninput = () => { about = text.value; check(); };
        text.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!go.disabled) go.click(); } };
        field.append(text);
        go.id = 'place';
        go.onclick = find;
        no.onclick = reset;
        acts.append(go, no);
        check();
        out.push(el('h2', '', count(items.length, 'item') + ' to add'), list, row, field, hint, acts);
      }
    } else if (step === 'busy') {
      const say = el('p', 'say', said);
      say.setAttribute('role', 'status');
      out.push(say);
      if (stop) { const b = button('Stop', 'square'); b.onclick = () => stop?.abort(); out.push(b); }
    } else if (step === 'review') {
      const acts = el('div', 'row'), go = button('Approve', 'check', 'solid'), back = button('Change description'), no = button('Cancel'), list = el('div', 'stack');
      go.id = 'approve';
      go.onclick = approve;
      back.onclick = () => { step = 'add'; plans.clear(); draw(); };
      no.onclick = reset;
      list.append(...items.map(i => tools.row(i, shop)));
      acts.append(go, back, no);
      out.push(el('h2', '', 'Do you approve this place?'), el('p', 'soft', `“${about.trim()}”`), list, acts, el('p', 'note', 'The app copies the selected items. The originals stay in their place.'));
    } else {
      const list = el('ul', 'list'), acts = el('div', 'row'), more = button('Add more', 'plus', 'solid'), undo = button('Undo', 'undo-2');
      for (const a of last.added) list.append(line(a.folder ? 'folder' : 'file', a.to.split('/').pop(), a.to.split('/').slice(0, -1).join(' › ')));
      more.onclick = reset;
      undo.onclick = async () => { const { id } = last; reset(); await tools.undo(id); };
      acts.append(more, undo);
      out.push(el('h2', '', 'The items are in place'), list, acts, el('p', 'note', 'The originals did not move. You can delete them after you examine the copies.'));
    }
    box.dataset.step = ready ? items.length || step !== 'add' ? step : 'empty' : 'closed';
    // Only a new step has motion. A new scan draws the same step again.
    const now = `${box.dataset.step} ${items.length}`, fresh = shown && now !== shown;
    shown = now;
    box.replaceChildren(...out);
    status();
    if (fresh) enter(...out);
  }
  for (const id of ['#add-files', '#add-folder']) $(id).onchange = e => { const list = [...e.target.files]; e.target.value = ''; if (list.length) add(() => picked(list)); };
  // A new scan or a new model does not remove what the person writes.
  return { add, draw: () => { if (document.activeElement?.id !== 'about' && !(step === 'review' && box.contains(document.activeElement))) draw(); }, reset };
}
