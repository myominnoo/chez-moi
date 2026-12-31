// The habit grid on Home: one row for each habit, and one column for each day. The strip below it shows one day in words.
import { glide, icon } from '../lib/shared-ui/js/index.js';
import { $, $$, count, el } from '../core/dom.js';
import { goals } from '../core/goals.js';
import { shown as chosen } from '../core/homeset.js';
import { visit } from '../core/full.js';
import { tint } from '../core/palette.js';
import { date, day, monday, step, wording } from '../core/streak.js';
import { level, of, row, TRACKERS } from './days.js';
import { openReview } from './review.js';
import { drawStats, markDay, startStats } from './stats.js';
// The rows that the person selected for Home, in their sequence.
const all = () => chosen('habits').map(id => [id, TRACKERS[id]]), narrow = matchMedia('(max-width: 699px)');
let shown = day(), mark = 'exercise', pick = () => {}, size = localStorage.chezMoiGrid || (narrow.matches ? 'week' : 'month');

const long = wording({ weekday: 'long', month: 'long', day: 'numeric' }), weekdays = { short: wording({ weekday: 'short' }), narrow: wording({ weekday: 'narrow' }) };
function days() {
  if (size === 'week') return Array.from({ length: 7 }, (_, i) => step(monday(shown), i));
  const out = [], month = shown.slice(0, 7);
  for (let k = `${month}-01`; k.startsWith(month); k = step(k, 1)) out.push(k);
  return out;
}
// The Library counts the reading, so there is nothing to write. A night is in the review of the next day.
function open(k, id) {
  if (id === 'reading') { sessionStorage.libraryGo = JSON.stringify({ place: 'all', past: true }); return visit('library/'); }
  const next = step(k, 1);
  openReview(id === 'sleep' && next <= day() ? next : k, id);
}
// One day in words, in small parts. A click opens that part of the review, or the reading history in the Library.
// The parts stay on the page, so the highlight can move from one to the other.
const parts = new Map();
let told = shown;
function strip(k, id) {
  told = k;
  markDay(k);
  // The soft column goes to this day, so it follows the pointer.
  $$('[data-head]', $('#cells')).forEach(s => s.setAttribute('aria-current', s.dataset.head === k));
  $('#strip-day').textContent = k === day() ? `Today, ${long(k)}` : long(k);
  for (const [t, { name, sign, say }] of all()) {
    if (!parts.has(t)) {
      const b = el('button'), text = el('span', 'say'), head = el('span'), small = el('small');
      tint(b, t).dataset.habit = t;
      b.onclick = () => open(told, t);
      text.append(head, small);
      b.append(icon(sign), text);
      $('#strip').append(b);
      parts.set(t, { b, head, small });
    }
    // The night of today is not complete, so today shows the last night.
    const last = t === 'sleep' && k === day(), at = last ? step(k, -1) : k, { b, head, small } = parts.get(t);
    head.textContent = last ? 'Sleep last night' : name;
    small.textContent = say(of(at), at) || 'No entry';
    b.setAttribute('aria-current', t === id);
  }
}
// The cells stay on the page while the days are the same. Thus their colors change with motion.
let drawn = '';
function build(list) {
  const box = $('#cells'), today = day(), head = el('div', 'days'), weekday = weekdays[size === 'week' ? 'short' : 'narrow'];
  box.dataset.size = size;
  head.append(el('span'), ...list.map(k => {
    const s = el('small', k === today ? 'now' : '', weekday(k));
    s.dataset.head = k;
    s.append(el('b', '', String(+k.slice(8))));
    return s;
  }), el('small', 'run', 'Streak'));
  const rows = all().map(([id, t]) => {
    const line = el('div', 'habit'), name = el('span', 'name');
    tint(line, id).dataset.tracker = id;
    name.append(icon(t.sign), t.name);
    line.append(name, ...list.map((k, i) => {
      const b = el('button', 'cell');
      b.dataset.day = k;
      b.style.setProperty('--i', i);
      return b;
    }), el('small', 'run'));
    return line;
  });
  box.querySelectorAll(':scope>:is(.days,.habit)').forEach(e => e.remove());
  box.append(head, ...rows);
}
// focus: the selected cell gets the keyboard focus.
function grid(focus = false) {
  const list = days(), today = day(), box = $('#cells'), key = `${size} ${list[0]} ${today} ${chosen('habits')}`;
  if (key !== drawn) { build(list); drawn = key; }
  for (const line of box.querySelectorAll('.habit')) {
    const id = line.dataset.tracker, t = TRACKERS[id], n = row(id), run = line.querySelector('.run');
    run.textContent = n;
    run.title = `${count(n, 'day')} in a row with ${id === 'weight' ? 'an entry' : 'the goal'}${id === 'reading' && goals.free ? '. One missed day in a week is permitted' : ''}`;
    for (const b of line.querySelectorAll('.cell')) {
      const k = b.dataset.day, on = k === shown && id === mark;
      b.dataset.level = level(id, k);
      b.disabled = k > today;
      // The Tab key goes to one cell only. The arrow keys go to the others.
      b.tabIndex = on ? 0 : -1;
      b.setAttribute('aria-pressed', on);
      b.setAttribute('aria-label', `${t.name}, ${long(k)}: ${t.say(of(k), k) || 'no entry'}`);
    }
  }
  if (focus) box.querySelector('[tabindex="0"]')?.focus({ preventScroll: true });
}
function draw(focus) {
  const ids = chosen('habits');
  // The keyboard needs one selected row that shows.
  if (!ids.includes(mark)) mark = ids.includes('exercise') ? 'exercise' : ids[0];
  if ([...parts.keys()].join() !== ids.join()) { for (const { b } of parts.values()) b.remove(); parts.clear(); }
  const first = date(shown);
  $('#grid-name').textContent = size === 'week' ? `Week of ${date(monday(shown)).toLocaleDateString([], { month: 'long', day: 'numeric' })}` : first.toLocaleDateString([], { month: 'long', year: 'numeric' });
  $('#grid-next').disabled = (size === 'week' ? step(monday(shown), 7) : days().at(-1)) >= day();
  $('#grid-now').hidden = shown === day();
  $$('#grid-size button').forEach(b => b.setAttribute('aria-pressed', b.value === size));
  $('#grid-back').title = `The ${size} before`;
  $('#grid-next').title = `The next ${size}`;
  $('#grid-back').setAttribute('aria-label', $('#grid-back').title);
  $('#grid-next').setAttribute('aria-label', $('#grid-next').title);
  $('#stats-title').textContent = size === 'week' ? 'Stats for the week' : `Stats for ${first.toLocaleDateString([], { month: 'long' })}`;
  grid(focus);
  drawStats(days(), shown);
  strip(shown, mark);
}
export function drawHabits(k) {
  shown = k;
  draw($('#cells').contains(document.activeElement));
}
export function startHabits(go) {
  pick = go;
  // Three highlights that move: the selected day, the selected habit, and Week or Month.
  glide($('#cells'), '[data-head][aria-current=true]');
  glide($('#strip'), '[aria-current=true]');
  glide($('#grid-size'), '[aria-pressed=true]');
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
  $('#review-day').onclick = () => openReview(shown, 'day');
  $$('#grid-size button').forEach(b => { b.onclick = () => { size = localStorage.chezMoiGrid = b.value; draw(); }; });
  startStats((k, id) => { mark = id; pick(k); }, (k, id) => k ? strip(k, id) : strip(shown, mark), (k, id) => open(k || shown, id));
  const box = $('#cells'), at = e => e.target.closest('.cell:not(:disabled)'), id = b => b.closest('.habit').dataset.tracker;
  box.onclick = e => { const b = at(e); if (b) { mark = id(b); pick(b.dataset.day); } };
  box.ondblclick = e => { const b = at(e); if (b) open(b.dataset.day, id(b)); };
  // The pointer shows a different day for a short time. The selected day comes back after it.
  box.onpointerover = e => { const b = at(e); if (b && e.pointerType === 'mouse') strip(b.dataset.day, id(b)); };
  box.onpointerleave = () => strip(shown, mark);
  box.onkeydown = e => {
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], b = at(e);
    if (!by || !b) return;
    e.preventDefault();
    e.stopPropagation();
    const k = step(shown, by[0]), ids = chosen('habits');
    mark = ids[Math.max(0, Math.min(ids.length - 1, ids.indexOf(mark) + by[1]))];
    pick(k);
  };
}
