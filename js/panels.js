// The panels of Home: which ones show, their sequence, and the small panels with data from the other pages.
// The habits and the stats have their own files. A small panel with nothing to show takes no space.
import { icon } from '../lib/shared-ui/js/index.js';
import { nameOf } from '../core/disk.js';
import { $, count, el } from '../core/dom.js';
import { visit } from '../core/full.js';
import { GUIDE_DIR } from '../core/guide.js';
import { GROUPS, shown } from '../core/homeset.js';
import { day } from '../core/streak.js';
import { CAREER, RECIPES } from '../core/written.js';
import { coming } from './career.js';
import { signOf, when } from './careerboard.js';
import { openJob } from './careerpage.js';
import { nameOfNote, notes } from './daynotes.js';
import { of } from './days.js';
import { openNotes } from './desk.js';
import { fileOf, home } from './home.js';
import { openReview } from './review.js';
const MOST = 5;
let next = [], recent = [];
const today = () => openReview(day(), 'day');
// Each function gives the rows of its panel: [icon, text, small text, action]. go is the action of the title.
const SMALL = {
  blocks: { go: today, rows: () => (of(day()).blocks || []).toSorted((a, b) => b.from.localeCompare(a.from)).map(b => ['clock', b.what || b.area, `${b.from} to ${b.to || 'now'}${b.what ? `, ${b.area}` : ''}`, today]) },
  dates: { go: () => { location.hash = 'career'; }, rows: () => coming(day()).map(x => [signOf(x), x.name, `${x.what} ${when(x.day)}`, () => openJob(x.r)]) },
  sort: { go: () => { location.hash = 'sort'; }, rows: () => home.waiting.map(f => [f.folder ? 'folder' : 'file', f.name, f.folder ? count(f.total, 'file') : '', () => { location.hash = 'sort'; }]) },
  notes: { go: () => visit('library/#notes'), rows: () => recent.map(n => ['file-text', nameOf(nameOfNote(n.path)), new Date(n.at).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }), () => openNotes(n.path)]) },
  list: { go: () => { sessionStorage.libraryGo = JSON.stringify({ place: 'all', status: 'later' }); visit('library/'); }, rows: () => next.map(b => ['book-open', b.title, '', () => visit(b.id ? `library/#${b.id}` : 'library/')]) },
};
const boxes = {};
function make(id) {
  const box = el('section', 'card few-panel'), [sign, name] = GROUPS.panels[id], h = el('h3'), all = el('button', 'few-all'), n = el('small'), list = el('ul');
  box.dataset.panel = id;
  box.setAttribute('aria-label', name);
  all.append(icon(sign), name, n);
  all.onclick = SMALL[id].go;
  h.append(all);
  box.append(h, list);
  return { box, n, list, face: '' };
}
function fill(id) {
  const p = boxes[id], rows = SMALL[id].rows(), face = JSON.stringify(rows);
  p.box.hidden = !rows.length;
  if (p.face === face) return;
  p.face = face;
  p.n.textContent = rows.length > MOST ? `${MOST} of ${rows.length}` : '';
  p.list.replaceChildren(...rows.slice(0, MOST).map(([sign, text, small, run]) => {
    const li = el('li'), b = el('button'), t = el('span');
    t.append(el('b', '', text), ...small ? [el('small', '', small)] : []);
    b.append(icon(sign), t);
    b.title = text;
    b.onclick = run;
    li.append(b);
    return li;
  }));
}
// Large panels that are together share a row, and small ones share a row. The row of the buttons is above the first large panel.
let placed = '';
function place(names) {
  if (names.join() === placed) return;
  placed = names.join();
  const main = $('#trackers'), bar = $('#habit-bar'), large = { habits: $('#habits'), stats: $('#stats') }, rows = [];
  for (const id of names) {
    const kind = large[id] ? 'habit-row' : 'few-row';
    if (rows.at(-1)?.className !== kind) rows.push(el('div', kind));
    rows.at(-1).append(large[id] || boxes[id].box);
  }
  for (const r of rows) if (r.children.length > 1 && r.className === 'habit-row') r.classList.add(r.firstChild === large.stats ? 'turned' : 'both');
  const at = rows.findIndex(r => r.classList.contains('habit-row'));
  $('#trackers-title').textContent = at < 0 ? 'Today' : 'Habits';
  rows.splice(Math.max(0, at), 0, bar);
  // The code of the grid and the stats finds its parts in the page, so a large panel that is off stays there and does not show.
  for (const [id, box] of Object.entries(large)) { box.hidden = !names.includes(id); if (box.hidden) rows.push(box); }
  main.replaceChildren($('#days-lost'), ...rows);
}
export function drawPanels() {
  // Without a habit, the grid and the stats have nothing to show.
  const names = shown('panels').filter(id => SMALL[id] || shown('habits').length);
  for (const id of names) if (SMALL[id]) { boxes[id] ??= make(id); fill(id); }
  place(names);
}
export function setNext(list) { next = list; drawPanels(); }
// Finds the notes that changed last. Only the notes of the person count, and only when the panel shows.
export async function readRecent() {
  if (!shown('panels').includes('notes') || !home.dirs.notes || !home.open) return;
  const own = [RECIPES, CAREER, GUIDE_DIR], list = (await notes()).filter(p => !own.includes(nameOfNote(p).split('/')[0])), found = [];
  for (let i = 0; i < list.length; i += 16) found.push(...await Promise.all(list.slice(i, i + 16).map(async path => ({ path, at: (await fileOf(path))?.lastModified || 0 }))));
  recent = found.sort((a, b) => b.at - a.at).slice(0, MOST);
  drawPanels();
}
