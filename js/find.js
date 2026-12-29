// The search and the history of the Folders page.
import { icon } from '../lib/shared-ui/js/index.js';
import { $, count, el, icon as sign } from '../core/dom.js';
import { dirOf, nameOf } from '../core/disk.js';
import { partOf } from '../core/folders.js';
import { closable, button, line, trouble } from '../core/ui.js';
import * as disk from './home.js';
import { home } from './home.js';
const SHOW = 200, FIRST = 40;

// show(path) opens the place of a file in the columns.
export function results(query, show) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean), hits = home.files.filter(f => words.every(w => f.path.toLowerCase().includes(w))), list = el('ul', 'card list');
  for (const f of hits.slice(0, SHOW)) {
    const li = line(partOf(f.part).icon, '', ''), b = button(f.name, '', 'link');
    b.onclick = () => show(f.path);
    li.lastChild.replaceChildren(b, el('small', '', f.path.split('/').slice(0, -1).join(' › ')));
    list.append(li);
  }
  const notes = [hits.length > SHOW ? `The page shows ${SHOW} of ${hits.length.toLocaleString('en')} files. Write more words to see fewer.` : hits.length ? count(hits.length, 'file') : 'No files match.',
    home.repos && `The search does not include the files in ${count(home.repos, 'code repository', 'code repositories')}.`, home.full && 'The folder has too many files. The list is not complete.'].filter(Boolean);
  $('#body').replaceChildren(el('p', 'note', `${notes.map(t => t.replace(/\.$/, '')).join('. ')}.`), ...hits.length ? [list] : []);
}
// The history in its own window, which is as large as the settings. One row shows one change, and it opens to show all its files.
document.body.insertAdjacentHTML('beforeend', `<dialog id="history" class="dialog window" aria-labelledby="history-title">
  <div class="bar"><h2 id="history-title" tabindex="-1" autofocus>History</h2><button data-shut aria-label="Close" title="Close">${sign('x')}</button></div>
  <input id="past-find" type="search" aria-label="Search the history" placeholder="Search a file, a folder, or a description" autocomplete="off">
  <div id="past" tabindex="0" role="group" aria-labelledby="history-title"></div></dialog>`);
const win = closable($('#history'));
let most = FIRST, undo = () => {};
export async function openPast(back) {
  undo = back;
  most = FIRST;
  $('#past-find').value = '';
  await past();
  win.showModal();
}
$('#past-find').oninput = () => { most = FIRST; past().catch(trouble); };
// After a change, an open history shows it.
export const drawPast = async () => { if (win.open) await past(); };
async function past() {
  const box = $('#past'), open = [...box.querySelectorAll('details[open]')].map(d => d.dataset.id);
  const words = $('#past-find').value.toLowerCase().split(/\s+/).filter(Boolean), every = (await disk.history()).reverse(), list = el('div', 'folds small');
  // A row matches when all the words are in its names, its description, or its date.
  const when = b => new Date(b.time).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
  const all = every.filter(b => { const text = [b.about, when(b), b.added ? 'copied' : 'moved', b.undone && 'undone', ...[...b.moves, ...b.bare || []].flatMap(m => [m.from, m.to])].filter(Boolean).join(' ').toLowerCase(); return words.every(w => text.includes(w)); });
  $('#past-find').hidden = !every.length;
  if (!all.length) return box.replaceChildren(el('p', 'note', every.length ? 'No change matches.' : 'There are no copies or moves.'));
  for (const b of all.slice(0, most)) {
    const d = el('details'), top = el('summary'), body = el('div'), ul = el('ul'), u = button(b.undone ? 'Undone' : 'Undo', 'undo-2'), one = b.moves.length === 1, to = b.folders?.length === 1 ? b.folders[0] : dirOf((b.moves[0] || b.bare[0]).to), dirs = new Set(b.moves.map(m => dirOf(m.to)));
    d.name = 'past';
    d.dataset.id = b.id;
    d.open = open.includes(String(b.id));
    top.append(icon(b.added ? 'copy' : 'arrow-right'), el('span', '', `${one ? nameOf(b.moves[0].to) : b.moves.length ? count(b.moves.length, 'file') : 'Empty folder'} ${b.added ? 'copied' : 'moved'} to ${b.folders?.length === 1 || dirs.size === 1 ? to.split('/').join(' › ') || home.name : count(dirs.size, 'folder')}`),
      el('small', '', when(b)), icon('chevron-down'));
    if (b.about) ul.append(el('li', 'soft', `“${b.about}”`));
    for (const m of b.moves.length ? b.moves : b.bare) ul.append(el('li', '', b.added ? m.to : `${m.from} → ${m.to}`));
    body.append(ul);
    d.append(top, body);
    u.disabled = !!b.undone;
    u.onclick = () => undo([b.id]);
    const row = el('div', 'past');
    row.append(d, u);
    list.append(row);
  }
  const more = button('Show more', 'chevron-down');
  more.onclick = () => { most += FIRST; past(); };
  box.replaceChildren(list, ...all.length > most ? [more] : []);
}
