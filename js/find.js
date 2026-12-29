// The search and the history of the Folders page.
import { icon } from '../lib/shared-ui/js/index.js';
import { $, count, el } from '../core/dom.js';
import { dirOf, nameOf } from '../core/disk.js';
import { partOf } from '../core/folders.js';
import { button, line } from '../core/ui.js';
import * as disk from './home.js';
import { home } from './home.js';
const SHOW = 200, FIRST = 8;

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
// The history in a small list. One row shows one change, and it opens to show all its files.
let every = false;
export async function past(box, undo) {
  const all = (await disk.history()).reverse(), list = el('div', 'folds small');
  if (!all.length) return box.replaceChildren(el('p', 'note', 'There are no copies or moves.'));
  for (const b of all.slice(0, every ? all.length : FIRST)) {
    const d = el('details'), top = el('summary'), body = el('div'), ul = el('ul'), u = button(b.undone ? 'Undone' : 'Undo', 'undo-2'), one = b.moves.length === 1, to = b.folders?.length === 1 ? b.folders[0] : dirOf(b.moves[0].to), dirs = new Set(b.moves.map(m => dirOf(m.to)));
    d.name = 'past';
    top.append(icon(b.added ? 'copy' : 'arrow-right'), el('span', '', `${one ? nameOf(b.moves[0].to) : count(b.moves.length, 'file')} ${b.added ? 'copied' : 'moved'} to ${b.folders?.length === 1 || dirs.size === 1 ? to.split('/').join(' › ') || home.name : count(dirs.size, 'folder')}`),
      el('small', '', new Date(b.time).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })), icon('chevron-down'));
    if (b.about) ul.append(el('li', 'soft', `“${b.about}”`));
    for (const m of b.moves) ul.append(el('li', '', b.added ? m.to : `${m.from} → ${m.to}`));
    body.append(ul);
    d.append(top, body);
    u.disabled = !!b.undone;
    u.onclick = () => undo([b.id]);
    const row = el('div', 'past');
    row.append(d, u);
    list.append(row);
  }
  const more = button(`Show all ${all.length}`, 'chevron-down');
  more.onclick = () => { every = true; past(box, undo); };
  box.replaceChildren(list, ...all.length > FIRST && !every ? [more] : []);
}
