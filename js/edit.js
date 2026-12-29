// The Edit window for one file: its name and its folder. A person writes them, or the AI suggests them. Nothing moves before Save.
import { icon, toast } from '../lib/shared-ui/js/index.js';
import { $, el } from '../core/dom.js';
import { dirOf, extOf, join, nameOf, stemOf } from '../core/disk.js';
import { PARTS } from '../core/folders.js';
import { names } from '../core/catalog.js';
import { label, owner } from '../core/ai.js';
import { pickFolder } from '../library/js/picker.js';
import { ai } from './ai.js';
import * as disk from './home.js';
import { home } from './home.js';
import { clean, rename } from './para.js';
const u = name => `<svg aria-hidden="true"><use href="#i-${name}"/></svg>`;
document.body.insertAdjacentHTML('beforeend', `<dialog id="edit" class="dialog" aria-labelledby="edit-title"><form id="edit-form">
  <div class="head"><h2 id="edit-title">Edit file</h2><button type="button" id="edit-close" aria-label="Close" title="Close">${u('x')}</button></div>
  <label class="field">Name <input id="edit-name" autocomplete="off" spellcheck="false"></label>
  <div class="field"><span id="edit-dir-name">Folder</span><button type="button" id="edit-dir" class="choice" aria-haspopup="listbox" aria-expanded="false" aria-describedby="edit-dir-name">${u('folder')}<span></span>${u('chevron-down')}</button></div>
  <label class="field">Description for the AI (optional) <input id="edit-about" maxlength="300" autocomplete="off"></label>
  <div class="field ai"><button type="button" id="edit-ai" class="quiet">${u('sparkles')}<span>Suggest with AI</span></button><small id="edit-ai-note"></small></div>
  <p id="edit-say" role="status" hidden></p>
  <p class="goes">The new path is <b id="edit-file"></b></p>
  <div class="ends"><button type="button" id="edit-no" class="quiet">Cancel</button><button id="edit-save" class="solid">Save</button></div>
</form></dialog>`);

// All folders that a file can go to: the folders that exist, and the folders of the catalog.
function folders() {
  const out = new Set(Object.values(home.dirs));
  for (const p of PARTS) if (home.dirs[p.id] && !p.in) for (const n of names(p.id, home.subs)) out.add(join(home.dirs[p.id], n));
  for (const f of home.files) for (let d = dirOf(f.path); d; d = dirOf(d)) out.add(d);
  return [...out].filter(d => d && !d.startsWith(`${home.dirs.library}/`)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
}
// tools: { advise(item, about, signal), move(path, dir, name) }
export function editor({ advise, move }) {
  const box = $('#edit'), name = $('#edit-name');
  let item = null, dir = '', job = null, linked = false;
  const say = (text, bad) => { const p = $('#edit-say'); p.textContent = text; p.hidden = !text; p.classList.toggle('bad', !!bad); };
  const wanted = () => rename(item.name, name.value), path = () => disk.target(item, { to: join(dir, wanted()) });
  function show() {
    $('#edit-dir span').textContent = dir ? dir.split('/').join(' › ') : 'No folder';
    $('#edit-file').textContent = path().split('/').join(' › ');
    $('#edit-save').disabled = !!job || !clean(name.value) || !dir || path() === item.path;
    $('#edit-ai span').textContent = job ? 'Stop' : 'Suggest with AI';
    $('#edit-ai').classList.toggle('wait', !!job);
    const m = ai.model;
    $('#edit-ai').disabled = !m;
    $('#edit-ai-note').textContent = !m ? 'No AI is selected. Refer to Settings, AI.' : `${label(m)}, ${owner(m) ? `online through ${owner(m)}` : 'on this computer'}`;
  }
  const stop = () => { job?.abort(); job = null; };
  const close = () => { stop(); box.close(); };
  async function ask() {
    if (job) { stop(); say('The AI stopped.'); return show(); }
    const mine = job = new AbortController();
    say('The AI examines the file…');
    show();
    try {
      const got = await advise(item, $('#edit-about').value.trim(), mine.signal);
      if (job !== mine) return;
      if (!got) say('');
      else if (!got.part) say(got.why, true);
      else {
        dir = join(home.dirs[got.part], got.sub);
        if (!linked) name.value = stemOf(got.name);
        say(`${got.why} ${got.sure ? 'Examine it before you save.' : 'The AI is not sure. Examine this one.'}`);
      }
    } catch (e) {
      if (job !== mine) return;
      if (e.name !== 'AbortError') { console.error(e); say(e.message, true); }
    }
    job = null;
    show();
  }
  name.oninput = show;
  $('#edit-ai').onclick = ask;
  $('#edit-dir').onclick = e => pickFolder(e.currentTarget, { folders: folders(), current: dir, books: false, onPick: d => { dir = d; show(); } });
  $('#edit-no').onclick = $('#edit-close').onclick = close;
  box.oncancel = stop;
  box.onclick = e => { if (e.target === box) close(); };
  $('#edit-form').onsubmit = e => {
    e.preventDefault();
    if ($('#edit-save').disabled) return;
    const from = item.path, to = [dir, wanted()];
    close();
    move(from, ...to);
  };
  // With `now`, the AI starts immediately.
  return async (from, now = false) => {
    stop();
    item = await disk.itemAt(from);
    if (!item) return toast('The file is not there now. Scan the folder again.');
    dir = dirOf(from);
    linked = false;
    name.value = stemOf(item.name);
    $('#edit-about').value = '';
    say('');
    show();
    box.showModal();
    name.focus();
    name.select();
    const mine = item;
    disk.linked().then(all => {
      if (item !== mine || !all.has(item.name.normalize('NFC').toLowerCase()) && !all.has(stemOf(item.name).normalize('NFC').toLowerCase())) return;
      linked = true;
      if (!job && $('#edit-say').hidden) say('A note links to this file. A new name can break the link, but a new folder does not.');
    }).catch(console.warn);
    if (now && ai.model) ask();
  };
}
