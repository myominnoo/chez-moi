// The search and the history of the Folders page.
import { $, count, el, icon as sign } from '../core/dom.js';
import { dirOf, nameOf } from '../core/disk.js';
import { partOf } from '../core/folders.js';
import { closable, button, line, trouble } from '../core/ui.js';
import { changeList } from '../core/changes.js';
import * as disk from './home.js';
import { home } from './home.js';
const SHOW = 200;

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
let undo = () => {};
const list = changeList({ find: $('#past-find'), box: $('#past'), read: async () => (await disk.history()).reverse().map(b => {
  const moves = b.moves.length ? b.moves : b.bare, dirs = new Set(moves.map(m => dirOf(m.to))), to = b.folders?.length === 1 ? b.folders[0] : dirOf(moves[0].to);
  const what = b.moves.length === 1 ? nameOf(b.moves[0].to) : b.moves.length ? count(b.moves.length, 'file') : 'Empty folder';
  return { id: b.id, sign: b.added ? 'copy' : 'arrow-right', time: b.time, about: b.about, undone: b.undone, undo: () => undo([b.id]), files: moves.map(m => ({ from: b.added ? '' : m.from, to: m.to })),
    text: `${what} ${b.added ? 'copied' : 'moved'} to ${b.folders?.length === 1 || dirs.size === 1 ? to.split('/').join(' › ') || home.name : count(dirs.size, 'folder')}` };
}) });
export async function openPast(back) {
  undo = back;
  list.clear();
  await list.draw();
  win.showModal();
}
// After a change, an open history shows it.
export const drawPast = async () => { if (win.open) await list.draw(); };
