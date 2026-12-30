// The record of each day: sleep, exercise, diet, the journal, and the time blocks. Each day is one note in the Journal, and
// js/daystore.js reads and writes it. This file has the rules of the trackers and the summary in the note.
import { nameOf, webPath } from '../core/disk.js';
import { goals } from '../core/goals.js';
import { day, met, rule, span, step, streak } from '../core/streak.js';
import { doneOf, fullOf, MOVES, planOf, setsOf } from './exercise.js';
import { all, of } from './daystore.js';
import * as store from './daystore.js';
import { home } from './home.js';
import { MACROS, nutrients, shares } from './nutrition.js';
let reading = {}, changed = () => {}, failed = console.error;
export { all, has, of, photosAt, problems } from './daystore.js';

export const onDays = (fn, bad) => { changed = fn; failed = bad; };
export const setReading = seconds => { reading = seconds; };
export const readingOf = k => reading[k] || 0;
// The last day before k for which test(day) is true.
export const before = (k, test) => all().findLast(d => d < k && test(d));
export const load = ready => store.load(summary, e => failed(e), ready);
// Writes the summary of the last two days again, because their reading time can be larger now.
export const freshen = async () => { for (const k of [day(), step(day(), -1)]) if (!empty(of(k))) await store.save(k, summary); };
export const forget = () => { store.forget(); reading = {}; };
// Changes one day in its note.
export async function change(k, fn) {
  if (!home.open) throw new Error('Open your home folder first.');
  try {
    await store.save(k, summary, rec => {
      fn(rec);
      // A new goal does not change the days before it.
      rec.goals = { sleep: goals.sleep, move: goals.move, liters: goals.liters };
    });
  } finally { changed(); }
}
export const repair = () => store.repair(summary).finally(changed);
export const accept = () => store.accept().finally(changed);

/* The trackers */
export const newId = () => Math.random().toString(36).slice(2, 10);
export const now = () => new Date().toTimeString().slice(0, 5);
export const minutes = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export const clock = n => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
export const length = b => Math.max(0, minutes(b.to) - minutes(b.from));
export const slept = r => r.sleep?.from && r.sleep?.to ? (minutes(r.sleep.to) - minutes(r.sleep.from) + 1440) % 1440 : 0;
export const moved = r => (r.exercise || []).reduce((n, e) => n + e.min, 0);
export const kilos = n => `${n.toLocaleString([], { maximumFractionDigits: 1 })} kg`;
const words = r => Object.values(r.journal || {}).filter(Boolean).length;
const goal = (r, name) => (r.goals || goals)[name] ?? goals[name];
// Meals. An old day has only the number of meals.
export const meals = r => (r.meals || []).length + (r.diet?.meals || 0);
// The best estimate of one food. An older food has only its range.
export const bestOf = i => i.best ?? (i.low + i.high) / 2;
// The energy of some items as [low, high, best], or null when no item has a number. One guess is too high and the next one is too low,
// so the range of the sum is smaller than the sum of the ranges: it is the root of the sum of the squares.
export function energy(items) {
  const known = items.filter(i => i.high != null), best = known.reduce((n, i) => n + bestOf(i), 0), off = side => Math.hypot(...known.map(i => i[side] - bestOf(i))), ten = v => Math.round(v / 10) * 10;
  if (!known.length) return null;
  return known.length === 1 ? [known[0].low, known[0].high, Math.round(best)] : [ten(best - off('low')), ten(best + off('high')), ten(best)];
}
const digits = n => n.toLocaleString();
export const rangeOf = e => !e || e[0] === e[1] ? '' : `${digits(e[0])} to ${digits(e[1])}`;
// With a best estimate, only that number. Without it, the range.
export const kcal = e => !e ? '' : e[0] === e[1] ? `${digits(e[1])} kcal` : e[2] != null ? `about ${digits(e[2])} kcal` : `${rangeOf(e)} kcal`;
export const eaten = r => energy((r.meals || []).flatMap(m => m.items));
// The water of a day in liters. An older day has glasses, and one glass is a quarter of a liter.
export const litersOf = r => r.diet?.liters ?? (r.diet?.water || 0) / 4;
// The energy that the exercise used, as [low, high]. Only the AI or the person gives it.
export const burned = r => r.burn?.high != null ? [r.burn.low, r.burn.high] : null;
const FULL_DAY = 3;
/* The hours of one day, in minutes from midnight */
// Overlapping times become one time.
function joined(list) {
  const out = [];
  for (const [a, b] of list.filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0])) { const last = out.at(-1); if (last && a <= last[1]) last[1] = Math.max(last[1], b); else out.push([a, b]); }
  return out;
}
const size = list => list.reduce((n, [a, b]) => n + b - a, 0);
// asleep: the sleep on this day. free: the times without a block, until now. awake and tracked: the totals until now.
// skip: the ID of a block that does not count, while the person moves it.
export function hours(k, skip = '') {
  const r = of(k), next = of(step(k, 1)), now = new Date(), end = k === day() ? now.getHours() * 60 + now.getMinutes() : 1440, sleep = [], cut = list => joined(list.map(([a, b]) => [Math.max(0, a), Math.min(end, b)]));
  if (slept(r)) { const a = minutes(r.sleep.from), b = minutes(r.sleep.to); sleep.push(a < b ? [a, b] : [0, b]); }
  // The night after this day is in the next record. It is on this day only when it starts before midnight.
  if (slept(next) && next.sleep.from > next.sleep.to) sleep.push([minutes(next.sleep.from), 1440]);
  const busy = (r.blocks || []).filter(b => b.id !== skip).map(b => [minutes(b.from), b.to ? minutes(b.to) : end]);
  const asleep = joined(sleep), night = cut(sleep), all = cut([...sleep, ...busy]), free = [];
  let at = 0;
  for (const [a, b] of [...all, [end, end]]) { if (a > at) free.push([at, a]); at = Math.max(at, b); }
  return { end, asleep, free, awake: end - size(night), tracked: size(all) - size(night), whole: 1440 - size(asleep) - (slept(r) ? 0 : (goals.sleep || 8) * 60) };
}
// A person does not write each minute. Thus this part of the awake time gives the full color.
const MOST = .75;
const share = (n, whole) => whole ? n / whole : n ? 1 : 0;
// A night belongs to the day on which it starts. The file keeps it in the next day, on which the person writes it.
const night = k => of(step(k, 1));
const asleep = r => slept(r) ? `${span(slept(r) * 60)}, ${r.sleep.from} to ${r.sleep.to}` : '';
// part: 1 or more is the goal. say: the day in some words.
export const TRACKERS = {
  reading: { name: 'Reading', sign: 'book-open', part: (_, k) => met(goals, k, readingOf(k)) ? 1 : Math.min(.99, share(readingOf(k), rule(goals, k).minutes * 60)), say: (_, k) => readingOf(k) ? span(readingOf(k)) : '' },
  sleep: { name: 'Sleep', sign: 'moon', part: (_, k) => share(slept(night(k)), goal(night(k), 'sleep') * 60), say: (_, k) => asleep(night(k)) },
  exercise: { name: 'Exercise', sign: 'dumbbell', part: r => Math.max(share(moved(r), goal(r, 'move')), setsOf(r) / fullOf(r)), say: r => [setsOf(r) && `Kettlebell, ${setsOf(r)} of ${fullOf(r)} sets`, moved(r) && `${[...new Set(r.exercise.map(e => e.type))].join(', ')}, ${moved(r)} min`].filter(Boolean).join('. ') },
  // Any entry fills the cell. The app gives no goal for the weight.
  weight: { name: 'Weight', sign: 'weight', part: r => r.weight > 0 ? 1 : 0, say: r => r.weight ? kilos(r.weight) : '' },
  diet: { name: 'Food', sign: 'apple', part: r => Math.max(meals(r) / FULL_DAY, meals(r) || r.diet?.plants || litersOf(r) ? .1 : 0), say: r => [meals(r) && `${meals(r)} meal${meals(r) === 1 ? '' : 's'}`, kcal(eaten(r)), !meals(r) && r.diet?.plants && `${r.diet.plants} fruit and vegetables`, litersOf(r) && `${litersOf(r)} L of water`].filter(Boolean).join(', ') },
  journal: { name: 'Journal', sign: 'notebook-pen', part: r => words(r) / 3, say: r => words(r) ? `${words(r)} of 3 answers` : '' },
  day: { name: 'Day', sign: 'clock', part: (r, k) => { if (!r.blocks?.length) return 0; const h = hours(k); return h.tracked / Math.max(1, h.whole) / MOST; }, say: (r, k) => { if (!r.blocks?.length) return ''; const h = hours(k); return `${span(h.tracked * 60)} of ${span(h.awake * 60)} awake`; } },
};
export const partOf = (id, k) => TRACKERS[id].part(of(k), k);
export const some = (id, k) => partOf(id, k) > 0;
// 0: no entry. 3: the goal. One journal answer is sufficient for a streak.
export const reached = (id, k) => { const p = partOf(id, k); return id === 'journal' ? p > 0 : p >= 1; };
export const level = (id, k) => { const p = partOf(id, k); return p >= 1 ? 3 : p >= .5 ? 2 : p > 0 ? 1 : 0; };
// The days in a row. Today counts when its goal is met, and it does not end the row before that.
// The reading uses the rule of the Library, so the two pages show the same number.
export function row(id) {
  const today = day();
  if (id === 'reading') return streak(reading, goals, today).now;
  let n = 0;
  for (let k = reached(id, today) ? today : step(today, -1); reached(id, k); k = step(k, -1)) n++;
  return n;
}

/* The note */
const line = text => String(text).replace(/<!--|-->/g, '').replace(/\s+/g, ' ').trim();
// The full path finds the correct note when two notes have the same title.
const noteLink = path => /[[\]#^|]/.test(path) ? `[note](${webPath(path)})` : `[[${path.replace(/\.md$/i, '')}|note]]`;
const empty = r => !slept(r) && !['exercise', 'weight', 'diet', 'journal'].some(id => TRACKERS[id].part(r) > 0) && !r.blocks?.length;
function summary(k, r) {
  const d = r.diet || {}, j = r.journal || {}, out = ['## Day', ''], blocks = (r.blocks || []).filter(b => b.to).sort((a, b) => a.from.localeCompare(b.from));
  if (slept(r)) out.push(`- Sleep in the night before: ${r.sleep.from} to ${r.sleep.to}, ${span(slept(r) * 60)}`);
  if (moved(r)) out.push(`- Exercise: ${span(moved(r) * 60)} (${r.exercise.map(e => `${line(e.type)} ${e.min} min`).join(', ')})`);
  if (burned(r)) out.push(`- Energy used in exercise: an estimate of ${kcal(burned(r))}`);
  if (setsOf(r)) out.push(`- Kettlebell: ${MOVES.filter(([id]) => r.sets[id]).map(([id, name]) => `${name} ${planOf(r).reps} × ${doneOf(r, id)}`).join(', ')}`);
  if (r.weight) out.push(`- Weight: ${kilos(r.weight)}`);
  if (TRACKERS.diet.part(r)) out.push(`- Food: ${meals(r)} meals${d.plants ? `, ${d.plants} fruit and vegetables` : ''}, ${litersOf(r)} L of water${eaten(r) ? `, an estimate of ${kcal(eaten(r))}${rangeOf(eaten(r)) ? ` (${rangeOf(eaten(r))})` : ''}` : ''}`);
  const n = nutrients((r.meals || []).flatMap(m => m.items));
  if (n) out.push(`- Nutrients, part of the energy: ${MACROS.map(([id, name], i) => `${name} ${shares(n)[i]}% (${Math.round(n[id] || 0)} g)`).join(', ')}`);
  if (readingOf(k)) out.push(`- Reading: ${span(readingOf(k))}`);
  if (blocks.length) out.push('', '### Time', '', ...blocks.map(b => `- ${b.from} to ${b.to} ${line(b.area)}${b.what ? `: ${line(b.what)}` : ''}${b.note ? ` (${noteLink(b.note)})` : ''}`));
  if (r.meals?.length) out.push('', '### Food', '', ...r.meals.map(m => `- ${m.at ? `${m.at} ` : ''}${m.name ? `${line(m.name)}: ` : ''}${m.recipe ? `[[${line(m.recipe.name).replace(/[\[\]|#^]/g, ' ')}]] ` : ''}${m.items.map(i => line(`${i.name}${i.portion ? ` (${i.portion})` : ''}`)).join(', ') || 'Meal'}${energy(m.items) ? `: ${kcal(energy(m.items))}` : ''}${(m.photos || []).map(p => `\n  ![[Photos/${nameOf(p)}|240]]`).join('')}`));
  if (words(r)) out.push('', '### Journal', '', ...[['Grateful for', j.grateful], ['Meaningful moment', j.moment], ['Lesson learned', j.lesson]].filter(([, v]) => v).map(([name, v]) => `- ${name}: ${line(v)}`));
  return out.join('\n');
}
