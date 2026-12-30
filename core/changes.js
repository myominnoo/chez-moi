// The one list for all histories: the files and the books, in the Organize window. One row is one change. It opens to show its files.
import { icon } from '../lib/shared-ui/js/index.js';
import { el } from './dom.js';
import { button } from './ui.js';
const MOST = 40, date = new Intl.DateTimeFormat([], { dateStyle: 'medium', timeStyle: 'short' });
export const searchField = () => { const i = el('input'); Object.assign(i, { type: 'search', placeholder: 'Search a file, a folder, or a date', autocomplete: 'off' }); i.setAttribute('aria-label', 'Search the history'); return i; };

// find: the search field. read() gives the changes, with the newest one first. A change is
// { id, sign, text, time, note, about, files: [{ from, to, note, undo }], undo, undone }.
export function changeList({ find, box, read }) {
  const open = new Set();
  let most = MOST, all = [];
  const file = f => {
    const li = el('li'), text = el('span', '', !f.from || f.from === f.to ? f.to : `${f.from} → ${f.to}`);
    if (f.note) text.append(el('small', '', f.note));
    li.append(text);
    if (f.undo) { const b = button('', 'undo-2', 'link'); b.title = 'Undo this file'; b.setAttribute('aria-label', `Undo for ${f.to}`); b.onclick = f.undo; li.append(b); }
    return li;
  };
  const row = c => {
    const li = el('li', 'past'), d = el('details'), top = el('summary'), files = el('ul');
    li.dataset.id = d.dataset.id = c.id;
    top.append(icon(c.sign), el('span', '', c.text), el('small', '', [date.format(new Date(c.time)), c.note].filter(Boolean).join(', ')), icon('chevron-down'));
    // The files of a change can be many, so the row makes them when it opens.
    const fill = () => { if (!files.childElementCount) files.append(...c.about ? [el('li', 'soft', `“${c.about}”`)] : [], ...c.files.map(file)); };
    d.open = open.has(c.id);
    if (d.open) fill();
    top.onclick = fill;
    d.ontoggle = () => { if (d.open) { fill(); open.add(c.id); } else open.delete(c.id); };
    d.append(top, files);
    li.append(d);
    if (c.undo || c.undone) { const b = button(c.undone ? 'Undone' : 'Undo', 'undo-2'); b.disabled = !!c.undone; b.onclick = c.undo; li.append(b); }
    return li;
  };
  function show() {
    // A row matches when all the words are in its files, its description, or its date.
    const words = find.value.toLowerCase().split(/\s+/).filter(Boolean);
    const hits = words.length ? all.filter(c => { const text = [c.text, c.about, c.note, c.undone && 'undone', date.format(new Date(c.time)), ...c.files.flatMap(f => [f.from, f.to])].filter(Boolean).join(' ').toLowerCase(); return words.every(w => text.includes(w)); }) : all;
    find.hidden = !all.length;
    if (!hits.length) return box.replaceChildren(el('p', 'note', all.length ? 'No change matches.' : 'There are no changes.'));
    const list = el('ul', 'changes'), more = button('Show more', 'chevron-down');
    list.append(...hits.slice(0, most).map(row));
    more.onclick = () => { most += MOST; show(); };
    box.replaceChildren(list, ...hits.length > most ? [more] : []);
  }
  find.addEventListener('input', () => { most = MOST; show(); });
  return { async draw() { all = await read(); show(); }, clear() { find.value = ''; most = MOST; } };
}
