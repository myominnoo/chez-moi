// The record of each day: sleep, exercise, diet, the journal, and the time blocks. One file in the home folder has one month.
// The app also writes each day to a note in the Journal, so Obsidian shows it.
import { dirAt, find, join, readJSON, write } from '../core/disk.js';
import { goals } from '../core/goals.js';
import { day, met, span, step } from '../core/streak.js';
import { home } from './home.js';
const DIR = '.chez-moi/days', START = '<!-- chez-moi:start', END = '<!-- chez-moi:end -->';
let months = new Map(), reading = {}, timers = new Map(), changed = () => {}, failed = console.error;

export const onDays = (fn, bad) => { changed = fn; failed = bad; };
export const setReading = seconds => { reading = seconds; };
export const readingOf = k => reading[k] || 0;
export const of = k => months.get(k.slice(0, 7))?.[k] || {};
export const all = () => [...months.values()].flatMap(m => Object.keys(m));
// Reads all months. A file that the app cannot read is an error, so the app never writes over it.
export async function load() {
  const next = new Map(), dir = await dirAt(home.handle, DIR).catch(e => { if (e.name === 'NotFoundError') return null; throw e; });
  if (dir) for await (const name of dir.keys()) if (/^\d{4}-\d\d\.json$/.test(name)) next.set(name.slice(0, 7), (await readJSON(dir, name))?.days || {});
  months = next;
  // The reading time of these days can be larger now.
  for (const k of [day(), step(day(), -1)]) if (!empty(of(k))) note(k).catch(failed);
}
export const forget = () => { months = new Map(); reading = {}; };
// Changes one day. It reads the file first, so a different window does not lose its change.
export async function change(k, fn) {
  if (!home.open) throw new Error('Open your home folder first.');
  const month = k.slice(0, 7), path = `${DIR}/${month}.json`;
  await navigator.locks.request('chez-moi-days', async () => {
    const days = (await readJSON(home.handle, path))?.days || {}, rec = days[k] ||= {};
    fn(rec);
    // A new goal does not change the days before it.
    rec.goals = { sleep: goals.sleep, move: goals.move, plants: goals.plants, water: goals.water };
    await write(home.handle, path, JSON.stringify({ version: 1, days }, null, 1));
    months.set(month, days);
  });
  clearTimeout(timers.get(k));
  timers.set(k, setTimeout(() => note(k).catch(failed), 1200));
  changed();
}

/* The trackers */
export const minutes = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export const clock = n => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
export const length = b => Math.max(0, minutes(b.to) - minutes(b.from));
export const slept = r => r.sleep?.from && r.sleep?.to ? (minutes(r.sleep.to) - minutes(r.sleep.from) + 1440) % 1440 : 0;
export const moved = r => (r.exercise || []).reduce((n, e) => n + e.min, 0);
const words = r => Object.values(r.journal || {}).filter(Boolean).length;
const goal = (r, name) => (r.goals || goals)[name] ?? goals[name];
export const TRACKERS = {
  reading: { name: 'Reading', some: (r, k) => readingOf(k) > 0, met: (r, k) => met(goals, k, readingOf(k)) },
  sleep: { name: 'Sleep', some: r => slept(r) > 0, met: r => slept(r) > 0 && slept(r) >= goal(r, 'sleep') * 60 },
  exercise: { name: 'Exercise', some: r => moved(r) > 0, met: r => moved(r) > 0 && moved(r) >= goal(r, 'move') },
  diet: { name: 'Diet', some: r => Object.values(r.diet || {}).some(Boolean), met: r => Object.values(r.diet || {}).some(Boolean) && (r.diet.plants || 0) >= goal(r, 'plants') && (r.diet.water || 0) >= goal(r, 'water') },
  journal: { name: 'Journal', some: r => words(r) > 0, met: r => words(r) > 0 },
};
// The days in a row. Today counts when its goal is met, and it does not end the row before that.
export function row(id) {
  const t = TRACKERS[id], today = day();
  let n = 0;
  for (let k = t.met(of(today), today) ? today : step(today, -1); t.met(of(k), k); k = step(k, -1)) n++;
  return n;
}

/* The note */
const line = text => String(text).replace(/<!--|-->/g, '').replace(/\s+/g, ' ').trim();
const empty = r => !['sleep', 'exercise', 'diet', 'journal'].some(id => TRACKERS[id].some(r)) && !r.blocks?.length;
function text(k) {
  const r = of(k), d = r.diet || {}, j = r.journal || {}, out = ['## Day', ''], blocks = (r.blocks || []).filter(b => b.to).sort((a, b) => a.from.localeCompare(b.from));
  if (slept(r)) out.push(`- Sleep: ${r.sleep.from} to ${r.sleep.to}, ${span(slept(r) * 60)}`);
  if (moved(r)) out.push(`- Exercise: ${span(moved(r) * 60)} (${r.exercise.map(e => `${line(e.type)} ${e.min} min`).join(', ')})`);
  if (TRACKERS.diet.some(r)) out.push(`- Food: ${d.meals || 0} meals, ${d.plants || 0} fruit and vegetables, ${d.water || 0} glasses of water`);
  if (readingOf(k)) out.push(`- Reading: ${span(readingOf(k))}`);
  if (blocks.length) out.push('', '### Time', '', ...blocks.map(b => `- ${b.from} to ${b.to} ${line(b.area)}${b.what ? `: ${line(b.what)}` : ''}`));
  if (words(r)) out.push('', '### Journal', '', ...[['Grateful for', j.grateful], ['Meaningful moment', j.moment], ['Lesson learned', j.lesson]].filter(([, v]) => v).map(([name, v]) => `- ${name}: ${line(v)}`));
  return out.join('\n');
}
const sign = t => { let h = 7; for (const c of t.trim()) h = (h * 31 + c.codePointAt(0)) >>> 0; return h.toString(36); };
// The part of the app is between two marks. All other text in the note is from the person, and it stays.
export function merge(old, part) {
  const block = `${START} ${sign(part)} -->\n${part}\n${END}`, i = old.indexOf(START), j = old.indexOf(END, i);
  if (i < 0 || j < 0) return old.trim() ? `${old.trimEnd()}\n\n${block}\n` : `${block}\n`;
  const close = old.indexOf('-->', i), was = old.slice(close + 3, j).trim(), after = old.slice(j + END.length);
  // If the person wrote in the part of the app, that text goes below it.
  const mine = was && sign(was) !== old.slice(i + START.length, close).trim() ? `\n\n${was}` : '';
  return old.slice(0, i) + block + mine + after;
}
// One note at a time, so two changes do not write the same file.
const note = k => navigator.locks.request('chez-moi-note', async () => {
  if (!home.open || !home.dirs.journal || !months.has(k.slice(0, 7))) return;
  const path = join(home.dirs.journal, `${k}.md`), h = await find(home.handle, path), old = h ? await (await h.getFile()).text() : '';
  if (!h && empty(of(k))) return;
  const next = merge(old, text(k));
  if (next !== old) await write(home.handle, path, next);
});
