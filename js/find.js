// The search of the Folders page.
import { $, count, el } from '../core/dom.js';
import { partOf } from '../core/folders.js';
import { button, line } from '../core/ui.js';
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
