// The numbers of all habits for the week or the month in the habit grid. Each habit has one bar for each day, in the same order as
// the columns of the grid. The height is the part of the goal, so all habits have the same scale.
import { tint } from '../core/palette.js';
import { icon } from '../lib/shared-ui/js/index.js';
import { $, count, el } from '../core/dom.js';
import { shown as chosen } from '../core/homeset.js';
import { day, span, step } from '../core/streak.js';
import { burned, eaten, hours, kilos, meals, moved, of, partOf, reached, readingOf, slept, some, TRACKERS } from './days.js';
import { setsOf } from './exercise.js';
const mean = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0, total = l => l.reduce((a, b) => a + b, 0), mid = e => e ? e[2] ?? (e[0] + e[1]) / 2 : 0, round = n => (Math.round(n / 10) * 10).toLocaleString();
// Each function gets the days that have an entry. It gives the main number, and the words below it.
const SAY = {
  reading: l => [span(mean(l.map(readingOf))), `a day, ${span(total(l.map(readingOf)))} in all`],
  sleep: l => [span(mean(l.map(k => slept(of(step(k, 1))))) * 60), 'a night'],
  exercise: l => {
    const min = total(l.map(k => moved(of(k)))), sets = total(l.map(k => setsOf(of(k)))), energy = total(l.map(k => mid(burned(of(k)))));
    return [sets ? count(sets, 'set') : span(min * 60), [sets && min && span(min * 60), energy && `about ${round(energy)} kcal used`].filter(Boolean).join(', ') || 'in all'];
  },
  weight: l => { const [a, b] = [l[0], l.at(-1)].map(k => of(k).weight), by = Math.round((b - a) * 10) / 10; return [kilos(b), l.length < 2 ? 'the only entry' : by ? `${kilos(Math.abs(by))} ${by > 0 ? 'more' : 'less'} than the first` : 'the same as the first']; },
  diet: l => { const known = l.map(k => mid(eaten(of(k)))).filter(Boolean); return known.length ? [`${round(mean(known))} kcal`, `a day, ${count(total(l.map(k => meals(of(k)))), 'meal')}`] : [count(total(l.map(k => meals(of(k)))), 'meal'), 'in all']; },
  journal: l => [count(total(l.map(k => Object.values(of(k).journal || {}).filter(Boolean).length)), 'answer'), `on ${count(l.length, 'day')}`],
  day: l => [span(mean(l.map(k => hours(k).tracked)) * 60), 'a day in blocks'],
};
const rows = new Map();
let drawn = '';
export function drawStats(list, shown) {
  const box = $('#stats-rows'), today = day(), past = list.filter(k => k <= today), ids = chosen('habits'), key = `${list} ${ids}`;
  if (drawn !== key) { box.replaceChildren(); rows.clear(); drawn = key; }
  for (const id of ids) {
    const t = TRACKERS[id];
    if (!rows.has(id)) {
      const line = el('div', 'stat'), name = el('span', 'name'), big = el('b'), small = el('small'), bars = el('div', 'spark'), goal = el('small', 'goal');
      tint(line, id).dataset.stat = id;
      name.append(icon(t.sign), t.name);
      bars.append(...list.map((k, i) => { const b = el('i'); b.dataset.day = k; b.style.setProperty('--i', i); b.append(el('span')); return b; }));
      bars.setAttribute('aria-hidden', 'true');
      const text = el('button', 'stat-say');
      text.title = id === 'reading' ? 'Show the reading history' : 'Open this in the review';
      text.append(name, big, small);
      const side = el('div', 'stat-side');
      side.append(bars, goal);
      line.append(text, side);
      box.append(line);
      rows.set(id, { big, small, bars, goal });
    }
    const { big, small, bars, goal } = rows.get(id), have = past.filter(k => some(id, k)), [a, b] = have.length ? SAY[id](have) : ['No entry', ''];
    big.textContent = a;
    small.textContent = b;
    goal.textContent = `${id === 'weight' ? 'Entries' : 'Goal'}: ${past.filter(k => reached(id, k)).length} of ${count(past.length, 'day')}`;
    for (const b of bars.children) { b.style.setProperty('--part', Math.min(1, partOf(id, b.dataset.day)).toFixed(3)); b.classList.toggle('on', b.dataset.day === shown); b.classList.toggle('later', b.dataset.day > today); }
  }
}
// The pointer on one day of the grid shows the same day here.
export function markDay(k) { for (const { bars } of rows.values()) for (const b of bars.children) b.classList.toggle('on', b.dataset.day === k); }
// pick(k, id) selects a day. open(k, id) shows it in the review, and without k it is the selected day. look(k, id) shows it for a short time, and look() goes back.
export function startStats(pick, look, open) {
  const box = $('#stats-rows'), at = e => { const b = e.target.closest('.spark i:not(.later)'); return b && [b.dataset.day, b.closest('.stat').dataset.stat]; };
  box.onclick = e => { const a = at(e), row = e.target.closest('.stat'); if (a) pick(...a); if (row) open(a?.[0], row.dataset.stat); };
  box.onpointerover = e => { const a = at(e); if (a && e.pointerType === 'mouse') look(...a); };
  box.onpointerleave = () => look();
}
