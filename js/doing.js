// The shortcuts on Home: a row of buttons that start something now. Each button goes to the page or the window for it.
// The person selects them in Settings, Home (core/homeset.js).
import { $, el, icon } from '../core/dom.js';
import { visit } from '../core/full.js';
import { GROUPS, shown } from '../core/homeset.js';
import { tint } from '../core/palette.js';
import { day } from '../core/streak.js';
import { openReview } from './review.js';
// The Library reads this request when it opens.
const ask = (wish, url) => { sessionStorage.libraryGo = JSON.stringify(wish); visit(url); };
const review = id => () => openReview(day(), id);
export const newNote = () => ask({ place: 'notes', note: true }, 'library/#notes');
let read = () => visit('library/');
const RUN = { read: () => read(), note: newNote, journal: review('journal'), exercise: review('exercise'), diet: review('diet'), day: review('day') }, all = {};
// more: the actions that need the page, for example the + window.
export function startDoing(more) {
  Object.assign(RUN, more);
  for (const [id, [sign, name, about]] of Object.entries(GROUPS.shortcuts)) {
    const b = all[id] = el('button', 'card'), text = el('span');
    b.dataset.do = id;
    tint(b, id === 'read' ? 'reading' : id);
    if (id === 'note') b.dataset.keys = 'N';
    b.innerHTML = icon(sign);
    text.append(el('b', '', name), el('small', '', about));
    b.append(text);
    b.onclick = () => RUN[id]();
  }
  drawDoing();
}
export function drawDoing() {
  const list = shown('shortcuts').map(id => all[id]), box = $('#doing>div');
  // More than six buttons go in two rows of the same length.
  box.style.setProperty('--most', list.length > 6 ? Math.ceil(list.length / 2) : Math.max(3, list.length));
  if (list.length !== box.children.length || list.some((b, i) => b !== box.children[i])) box.replaceChildren(...list);
}
// The first button continues the current book. Without one, it shows the Reading List.
export function drawBook(book, next = []) {
  const b = all.read, small = b.querySelector('small');
  b.querySelector('b').textContent = book ? 'Continue to read' : 'Read';
  b.title = small.textContent = book ? `${book.percent}% of ${book.title}` : next.length ? `Next: ${next[0].title}` : 'Choose a book';
  read = book ? () => visit(`library/#${book.id}`) : next.length ? () => ask({ place: 'all', status: 'later' }, 'library/') : () => visit('library/');
}
