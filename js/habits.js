// The habit grid on Home: one row for each habit, and one column for each day. The strip below it shows one day in words.
import { icon } from '../lib/shared-ui/js/index.js';
import { $, $$, count, el } from '../core/dom.js';
import { date, day, monday, step } from '../core/streak.js';
import { button } from '../core/ui.js';
import { level, of, row, TRACKERS } from './days.js';
import { openReview } from './review.js';
const ALL = Object.entries(TRACKERS), narrow = matchMedia('(max-width: 699px)');
let shown = day(), mark = 'sleep', pick = () => {}, size = localStorage.chezMoiGrid || (narrow.matches ? 'week' : 'month');

const long = k => date(k).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
function days() {
  if (size === 'week') return Array.from({ length: 7 }, (_, i) => step(monday(shown), i));
  const out = [], month = shown.slice(0, 7);
  for (let k = `${month}-01`; k.startsWith(month); k = step(k, 1)) out.push(k);
  return out;
}
// One day in words, in five small parts. A click opens that part of the review.
function strip(k, id) {
  $('#strip-day').textContent = k === day() ? `Today, ${long(k)}` : long(k);
  $('#strip').replaceChildren(...ALL.map(([t, { name, sign, say }]) => {
    const b = el('button', t === id ? 'on' : ''), text = el('span', 'say', name);
    b.type = 'button';
    b.dataset.habit = t;
    b.onclick = () => openReview(k, t);
    text.append(el('small', '', say(of(k), k) || 'No entry'));
    b.append(icon(sign), text);
    return b;
  }));
}
// focus: the cell gets the keyboard focus again after a new drawing.
function grid(focus = false) {
  const list = days(), today = day(), box = $('#cells');
  box.dataset.size = size;
  box.style.setProperty('--n', list.length);
  const head = el('div', 'days');
  head.append(el('span'), ...list.map(k => {
    const s = el('small', k === today ? 'now' : '', size === 'week' ? date(k).toLocaleDateString([], { weekday: 'short' }) : '');
    s.append(el('b', '', String(+k.slice(8))));
    return s;
  }), el('small', 'run', 'Streak'));
  box.replaceChildren(head, ...ALL.map(([id, t]) => {
    const line = el('div', 'habit'), name = el('span', 'name'), n = row(id), run = el('small', 'run', String(n));
    line.dataset.tracker = id;
    name.append(icon(t.sign), t.name);
    run.title = `${count(n, 'day')} in a row with the goal`;
    line.append(name, ...list.map(k => {
      const b = el('button', 'cell');
      b.type = 'button';
      b.dataset.day = k;
      b.dataset.level = level(id, k);
      b.disabled = k > today;
      // The Tab key goes to one cell only. The arrow keys go to the others.
      b.tabIndex = k === shown && id === mark ? 0 : -1;
      b.setAttribute('aria-pressed', k === shown && id === mark);
      b.classList.toggle('col', k === shown);
      b.setAttribute('aria-label', `${t.name}, ${long(k)}: ${t.say(of(k), k) || 'no entry'}`);
      return b;
    }), run);
    return line;
  }));
  if (focus) box.querySelector('[tabindex="0"]')?.focus({ preventScroll: true });
}
function draw(focus) {
  const first = date(shown);
  $('#grid-name').textContent = size === 'week' ? `Week of ${date(monday(shown)).toLocaleDateString([], { month: 'long', day: 'numeric' })}` : first.toLocaleDateString([], { month: 'long', year: 'numeric' });
  $('#grid-next').disabled = (size === 'week' ? step(monday(shown), 7) : days().at(-1)) >= day();
  $('#grid-now').hidden = shown === day();
  $$('#grid-size button').forEach(b => b.setAttribute('aria-pressed', b.value === size));
  $('#grid-back').title = `The ${size} before`;
  $('#grid-next').title = `The next ${size}`;
  $('#grid-back').setAttribute('aria-label', $('#grid-back').title);
  $('#grid-next').setAttribute('aria-label', $('#grid-next').title);
  grid(focus);
  strip(shown, mark);
}
export function drawHabits(k) {
  shown = k;
  draw($('#cells').contains(document.activeElement));
}
export function startHabits(go) {
  pick = go;
  const turn = n => {
    if (size === 'week') return pick(step(shown, n * 7));
    const d = date(`${shown.slice(0, 7)}-01`), at = +shown.slice(8);
    d.setMonth(d.getMonth() + n + 1, 0);
    d.setDate(Math.min(at, d.getDate()));
    pick(day(d));
  };
  $('#grid-back').onclick = () => turn(-1);
  $('#grid-next').onclick = () => turn(1);
  $('#grid-now').onclick = () => pick(day());
  $('#review-day').onclick = () => openReview(shown);
  $$('#grid-size button').forEach(b => { b.onclick = () => { size = localStorage.chezMoiGrid = b.value; draw(); }; });
  const box = $('#cells'), at = e => e.target.closest('.cell:not(:disabled)'), id = b => b.closest('.habit').dataset.tracker;
  box.onclick = e => { const b = at(e); if (b) { mark = id(b); pick(b.dataset.day); } };
  box.ondblclick = e => { const b = at(e); if (b) openReview(b.dataset.day, id(b)); };
  // The pointer shows a different day for a short time. The selected day comes back after it.
  box.onpointerover = e => { const b = at(e); if (b && e.pointerType === 'mouse') strip(b.dataset.day, id(b)); };
  box.onpointerleave = () => strip(shown, mark);
  box.onkeydown = e => {
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], b = at(e);
    if (!by || !b) return;
    e.preventDefault();
    e.stopPropagation();
    const k = step(shown, by[0]), ids = ALL.map(([i]) => i);
    mark = ids[Math.max(0, Math.min(ids.length - 1, ids.indexOf(mark) + by[1]))];
    pick(k);
  };
}
