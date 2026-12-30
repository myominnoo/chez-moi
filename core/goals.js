// The reading goals, the focus timer settings, and their controls in the Settings window.
import './window.js';
import { setRange, toast } from '../lib/shared-ui/js/index.js';
import { $, $$, el } from './dom.js';
import * as prefs from './prefs.js';
import { date, day, logged, step } from './streak.js';
const NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
// An older version had a goal for glasses of water, and one for fruit and vegetables. One glass is a quarter of a liter.
const current = ({ plants: _, water, ...v }) => ({ ...water != null && { liters: water / 4 }, ...v });
export const goals = { on: true, minutes: 20, days: [0, 1, 2, 3, 4, 5, 6], free: true, sleep: 8, move: 30, liters: 2, focus: 25, rest: 5, lock: false, log: [], ...current(prefs.get('goals', {})) };
let changed = () => {};
export const onGoals = fn => { changed = fn; };
export function setGoals(change) {
  const was = { ...goals };
  Object.assign(goals, change);
  if (['minutes', 'days', 'free'].some(k => k in change)) goals.log = logged(was, goals, day());
  prefs.save('goals', goals);
  draw();
  changed();
}
prefs.on('goals', v => { Object.assign(goals, current(v)); draw(); changed(); });
$$('[data-goal]').forEach(g => {
  const k = g.dataset.goal;
  if (g.localName === 'input') g.oninput = () => setGoals({ [k]: g.type === 'checkbox' ? g.checked : +g.value });
  else g.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (k !== 'days') return setGoals({ [k]: b.value === 'true' });
    const d = +b.value, next = goals.days.includes(d) ? goals.days.filter(x => x !== d) : [...goals.days, d].sort();
    if (next.length) setGoals({ days: next });
    else toast('Keep one reading day or more.');
  };
});
$('#goals-days').append(...NAMES.map((n, i) => {
  const b = el('button', '', n);
  b.value = i;
  b.setAttribute('aria-label', date(step('2026-01-05', i)).toLocaleDateString(undefined, { weekday: 'long' }));
  return b;
}));
function draw() {
  $$('[data-goal]').forEach(g => {
    const v = goals[g.dataset.goal];
    if (g.type === 'checkbox') g.checked = v;
    else if (g.localName === 'input') {
      setRange(g, v);
      const t = !v ? 'No goal' : `${v} ${{ sleep: 'h', liters: 'L' }[g.dataset.goal] || 'minutes'}`;
      g.setAttribute('aria-valuetext', t);
      g.closest('.slide').querySelector('output').textContent = t;
    } else g.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', g.dataset.goal === 'days' ? v.includes(+b.value) : String(v) === b.value));
  });
}
draw();
