// The cards for sleep, exercise, diet, and the journal, and the calendar. Each card saves a change immediately.
import { icon } from '../lib/shared-ui/js/index.js';
import { $, count, el } from '../core/dom.js';
import { goals } from '../core/goals.js';
import { date, day, monday, span, step } from '../core/streak.js';
import { button, trouble } from '../core/ui.js';
import { change, moved, of, row, slept, TRACKERS } from './days.js';
const KINDS = ['Walk', 'Run', 'Strength', 'Bicycle', 'Swim', 'Yoga', 'Other'];
const ASK = [['grateful', 'One thing I am grateful for'], ['moment', 'One meaningful moment'], ['lesson', 'One lesson learned']];
let shown = day(), month = '', update = [], pick = () => {};
const save = fn => change(shown, fn).catch(trouble);

function card(id, sign, className = '') {
  const li = el('li', `habit ${className}`), head = el('div', 'bar'), h = el('h3', '', ''), run = el('small', 'run'), dots = el('p', 'dots'), body = el('div', 'body');
  li.dataset.tracker = id;
  h.append(icon(sign), TRACKERS[id].name);
  head.append(h, run, dots);
  dots.setAttribute('role', 'img');
  li.append(head, body);
  update.push(() => {
    const n = row(id), first = monday(shown), week = Array.from({ length: 7 }, (_, i) => step(first, i)), done = week.filter(k => TRACKERS[id].met(of(k), k)).length;
    run.textContent = n ? `Streak: ${n}` : '';
    run.title = n ? `${count(n, 'day')} in a row with the goal` : '';
    dots.setAttribute('aria-label', `${done} of 7 days in this week`);
    dots.replaceChildren(...week.map(k => el('i', [TRACKERS[id].met(of(k), k) ? 'met' : TRACKERS[id].some(of(k), k) ? 'some' : '', k === shown ? 'now' : ''].join(' '))));
  });
  return [li, body];
}
function level(part, whole) {
  const b = el('span', 'line'), i = el('i');
  i.style.width = `${whole ? Math.min(100, part / whole * 100) : part ? 100 : 0}%`;
  b.append(i);
  return b;
}
function sleep() {
  const [li, body] = card('sleep', 'moon'), out = el('p', 'soft'), times = el('div', 'pair'), bar = el('div');
  for (const [key, name] of [['from', 'Went to bed'], ['to', 'Got up']]) {
    const l = el('label', 'field', name), i = Object.assign(el('input'), { type: 'time', value: of(shown).sleep?.[key] || '' });
    i.dataset.sleep = key;
    i.onchange = () => save(r => { r.sleep = { ...r.sleep, [key]: i.value }; });
    l.append(i);
    times.append(l);
  }
  body.append(times, out, bar);
  update.push(() => {
    const n = slept(of(shown));
    out.textContent = n ? `${span(n * 60)}${goals.sleep ? ` of ${goals.sleep} h` : ''}` : 'The night before this day';
    bar.replaceChildren(level(n, goals.sleep * 60));
  });
  return li;
}
function exercise() {
  const [li, body] = card('exercise', 'dumbbell'), kind = el('select'), adds = el('div', 'adds'), list = el('div', 'chips'), out = el('p', 'soft'), bar = el('div');
  kind.setAttribute('aria-label', 'Type of exercise');
  kind.append(...KINDS.map(k => new Option(k, k)));
  kind.value = localStorage.chezMoiExercise || KINDS[0];
  kind.onchange = () => { localStorage.chezMoiExercise = kind.value; };
  adds.append(kind, ...[10, 20, 30].map(n => {
    const b = button(`+${n}`, '');
    b.setAttribute('aria-label', `Add ${n} minutes`);
    b.dataset.add = n;
    // The time is known only for today. Then the exercise is also on the graph of the day.
    b.onclick = () => save(r => { (r.exercise ||= []).push({ type: kind.value, min: n, ...shown === day() && { at: new Date().toTimeString().slice(0, 5) } }); });
    return b;
  }));
  body.append(adds, list, out, bar);
  update.push(() => {
    const r = of(shown), n = moved(r);
    list.replaceChildren(...(r.exercise || []).map((e, i) => {
      const b = button(`${e.type} ${e.min} min`, 'x', 'chip');
      b.setAttribute('aria-label', `Remove ${e.type}, ${e.min} minutes`);
      b.onclick = () => save(r => { r.exercise.splice(i, 1); });
      return b;
    }));
    out.textContent = `${n} ${goals.move ? `of ${goals.move} ` : ''}min`;
    bar.replaceChildren(level(n, goals.move));
  });
  return li;
}
function diet() {
  const [li, body] = card('diet', 'apple');
  for (const [key, name, target] of [['meals', 'Meals', () => 0], ['plants', 'Fruit and vegetables', () => goals.plants], ['water', 'Glasses of water', () => goals.water]]) {
    const line = el('div', 'counter'), less = button('', 'minus', ''), more = button('', 'plus', ''), n = el('b');
    less.setAttribute('aria-label', `Remove one: ${name}`);
    more.setAttribute('aria-label', `Add one: ${name}`);
    more.dataset.more = key;
    const by = d => () => save(r => { r.diet = { ...r.diet, [key]: Math.max(0, (r.diet?.[key] || 0) + d) }; });
    less.onclick = by(-1);
    more.onclick = by(1);
    line.append(el('span', '', name), less, n, more);
    body.append(line);
    update.push(() => { const v = of(shown).diet?.[key] || 0; n.textContent = target() ? `${v} / ${target()}` : v; less.disabled = !v; });
  }
  return li;
}
function journal() {
  const [li, body] = card('journal', 'notebook-pen', 'wide');
  for (const [key, name] of ASK) {
    const l = el('label', 'field', name), t = Object.assign(el('textarea'), { rows: 2, maxLength: 1000, value: of(shown).journal?.[key] || '' });
    t.dataset.journal = key;
    let timer;
    const k = shown, put = () => { clearTimeout(timer); const v = t.value.trim(); if (v !== (of(k).journal?.[key] || '')) change(k, r => { r.journal = { ...r.journal, [key]: v }; }).catch(trouble); };
    t.oninput = () => { clearTimeout(timer); timer = setTimeout(put, 900); };
    t.onchange = put;
    l.append(t);
    body.append(l);
  }
  return li;
}

/* The calendar */
function calendar() {
  const box = $('#calendar');
  if (box.hidden) return;
  const first = date(`${month}-01`), start = monday(`${month}-01`), today = day(), head = el('div', 'bar'), title = el('h3', '', first.toLocaleDateString([], { month: 'long', year: 'numeric' })), grid = el('div', 'month');
  const turn = n => { const d = new Date(first); d.setMonth(d.getMonth() + n); month = day(d).slice(0, 7); calendar(); };
  const back = button('', 'chevron-left', ''), next = button('', 'chevron-right', '');
  back.setAttribute('aria-label', 'The month before');
  next.setAttribute('aria-label', 'The next month');
  back.onclick = () => turn(-1);
  next.onclick = () => turn(1);
  next.disabled = month >= today.slice(0, 7);
  head.append(title, back, next);
  for (let i = 0; i < 7; i++) grid.append(el('small', '', date(step(start, i)).toLocaleDateString([], { weekday: 'short' })));
  for (let k = start; k.slice(0, 7) <= month; k = step(k, 1)) {
    if (k.slice(0, 7) !== month) { grid.append(el('span')); continue; }
    const b = el('button', '', String(+k.slice(8))), marks = el('span', 'marks'), done = Object.keys(TRACKERS).filter(id => TRACKERS[id].met(of(k), k));
    b.type = 'button';
    b.dataset.day = k;
    b.disabled = k > today;
    b.setAttribute('aria-pressed', k === shown);
    b.setAttribute('aria-label', `${date(k).toLocaleDateString([], { dateStyle: 'full' })}. ${done.length ? done.map(id => TRACKERS[id].name).join(', ') : 'No goal reached'}`);
    b.onclick = () => pick(k);
    marks.append(...Object.keys(TRACKERS).map(id => { const i = el('i', done.includes(id) ? 'met' : TRACKERS[id].some(of(k), k) ? 'some' : ''); i.dataset.tracker = id; return i; }));
    b.append(marks);
    grid.append(b);
  }
  const key = el('p', 'key');
  key.append(...Object.entries(TRACKERS).map(([id, t]) => { const s = el('span', '', t.name), i = el('i', 'met'); i.dataset.tracker = id; s.prepend(i); return s; }));
  box.replaceChildren(head, grid, key);
}
export function toggleCalendar(open = $('#calendar').hidden) {
  month = shown.slice(0, 7);
  $('#calendar').hidden = !open;
  $('#open-calendar').setAttribute('aria-expanded', open);
  calendar();
}
export const onPick = fn => { pick = fn; };
// Draws the cards of one day again. The fields of the person stay when only the numbers change.
export function drawHabits(k) {
  if (k !== shown || !$('#habits').children.length) build(k);
  else refresh();
}
export function build(k) {
  shown = k;
  update = [];
  $('#habits').replaceChildren(sleep(), exercise(), diet(), journal());
  refresh();
}
function refresh() { update.forEach(f => f()); calendar(); }
// After a scan, a different window can have new values. A field that the person uses now stays.
export const again = () => { if (!$('#habits').contains(document.activeElement)) build(shown); else refresh(); };
