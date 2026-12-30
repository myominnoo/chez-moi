// The activities on Home: a row of buttons that start something now. Each button goes to the page or the window for it.
import { $, el, icon } from '../core/dom.js';
import { visit } from '../core/full.js';
import { tint } from '../core/palette.js';
import { day } from '../core/streak.js';
import { openReview } from './review.js';
// The Library reads this request when it opens.
const ask = (wish, url) => { sessionStorage.libraryGo = JSON.stringify(wish); visit(url); };
const review = id => () => openReview(day(), id);
export const newNote = () => ask({ place: 'notes', note: true }, 'library/#notes');
let read = () => visit('library/');
const ALL = [
  ['read', 'book-open', 'Read', 'Choose a book', () => read()],
  ['note', 'notebook-pen', 'Write a note', 'New note', newNote, 'N'],
  ['journal', 'pencil', 'Journal', 'Write an entry', review('journal')],
  ['exercise', 'dumbbell', 'Exercise', 'Add a workout', review('exercise')],
  ['diet', 'apple', 'Food', 'Add a meal', review('diet')],
  ['day', 'clock', 'Day', 'Add a time block', review('day')],
];
export function startDoing() {
  $('#doing>div').append(...ALL.map(([id, sign, name, about, run, keys]) => {
    const b = el('button', 'card'), text = el('span');
    b.dataset.do = id;
    tint(b, id === 'read' ? 'reading' : id);
    if (keys) b.dataset.keys = keys;
    b.innerHTML = icon(sign);
    text.append(el('b', '', name), el('small', '', about));
    b.append(text);
    b.onclick = run;
    return b;
  }));
}
// The first button continues the current book. Without one, it shows the Reading List.
export function drawBook(book, next = []) {
  const b = $('#doing [data-do=read]'), small = b.querySelector('small');
  b.querySelector('b').textContent = book ? 'Continue to read' : 'Read';
  b.title = small.textContent = book ? `${book.percent}% of ${book.title}` : next.length ? `Next: ${next[0]}` : 'Choose a book';
  read = book ? () => visit(`library/#${book.id}`) : next.length ? () => ask({ place: 'all', status: 'later' }, 'library/') : () => visit('library/');
}
