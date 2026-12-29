// The Folders page: all files by part, the search, and the history of copies and moves.
import { icon } from '../lib/shared-ui/js/index.js';
import { $, count, el } from '../core/dom.js';
import { isNote, partOf } from '../core/folders.js';
import * as disk from './home.js';
import { home } from './home.js';
import { button, line } from './ui.js';
const SHOW = 200;
const noteLink = path => `obsidian://open?vault=${encodeURIComponent(home.name)}&file=${encodeURIComponent(path)}`;

// part: 'files' for all parts, or the ID of one part.
export function files(part, query) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean), hits = home.files.filter(f => (part === 'files' || f.part === part) && words.every(w => f.path.toLowerCase().includes(w)));
  const list = el('ul', 'card list');
  for (const f of hits.slice(0, SHOW)) {
    const li = line(partOf(f.part).icon, f.name, f.path.split('/').slice(part === 'files' ? 0 : 1, -1).join(' › '));
    if (home.vault && isNote(f.name)) {
      const a = Object.assign(el('a', 'quiet'), { href: noteLink(f.path), title: 'Open in Obsidian' });
      a.setAttribute('aria-label', `Open ${f.name} in Obsidian`);
      a.append(icon('external-link'));
      li.append(a);
    }
    list.append(li);
  }
  const notes = [part !== 'files' && partOf(part).about, hits.length > SHOW ? `The page shows ${SHOW} of ${hits.length.toLocaleString('en')} files. Search to see fewer.` : count(hits.length, 'file'),
    home.repos && `The app does not list the files in ${count(home.repos, 'code repository', 'code repositories')}.`, home.full && 'The folder has too many files. The list is not complete.'].filter(Boolean);
  $('#body').replaceChildren(el('p', 'note', `${notes.map(t => t.replace(/\.$/, '')).join('. ')}.`), ...hits.length ? [list] : []);
}
export async function past(undo, still) {
  const all = (await disk.history()).reverse(), list = el('div', 'stack');
  if (!still()) return;
  if (!all.length) list.append(el('p', 'note', 'There are no copies or moves.'));
  for (const b of all) {
    const row = el('div', 'past'), d = el('details', 'card'), ul = el('ul'), u = button(b.undone ? 'Undone' : 'Undo', 'undo-2');
    d.append(el('summary', '', `${b.added ? 'Copied' : 'Moved'}: ${count(b.moves.length, 'file')}, ${new Date(b.time).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}`));
    if (b.about) ul.append(el('li', 'soft', `“${b.about}”`));
    for (const m of b.moves) ul.append(el('li', '', b.added ? m.to : `${m.from} → ${m.to}`));
    d.append(ul);
    u.disabled = !!b.undone;
    u.onclick = () => undo([b.id]);
    row.append(d, u);
    list.append(row);
  }
  $('#body').replaceChildren(list);
}
