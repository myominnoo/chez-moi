// The Exercise tab of the review: the types, the kettlebell exercises with their sets, and the energy used.
import { glide } from '../lib/shared-ui/js/index.js';
import { el, smooth } from '../core/dom.js';
import { goals } from '../core/goals.js';
import { measure, options } from '../core/options.js';
import { day } from '../core/streak.js';
import { button, counter, trouble } from '../core/ui.js';
import { enter } from '../core/frame.js';
import { body } from './body.js';
import { burn } from './burn.js';
import { before, change, moved, now, of } from './days.js';
import { doneOf, FIRST, fullOf, KINDS, MOST, MOVES, picture, planOf, PLANS, setsOf, TIMES } from './exercise.js';
// A day without its own plan starts with the last plan before it.
function planned(k) {
  const r = of(k), last = r.plan || setsOf(r) ? null : before(k, d => of(d).plan);
  return last ? of(last).plan : planOf(r);
}
// The app asks for a number that is empty and that the energy needs. The kettlebell is necessary only for its own exercise.
const ASKS = [
  { key: 'bell', only: FIRST, text: 'How heavy is your kettlebell?', unit: 'kg', min: 1, max: 100 },
  { key: 'height', text: 'How tall are you?', unit: 'cm', min: 80, max: 250 },
];
let again = () => {};
document.addEventListener('measures', () => again());
// Gives a function that draws the part again.
export function workout(box, k) {
  const kinds = el('div', 'kinds'), plan = el('div', 'plan'), moves = el('div', 'moves'), row = el('div', 'adds'), mins = el('div', 'adds'), chips = el('div', 'chips'), out = el('p', 'soft'), full = button('All sets', 'check'), none = button('Clear', '');
  const save = fn => change(k, fn).catch(trouble), last = of(k).exercise?.at(-1)?.type;
  // A day with only a different exercise opens with that one.
  let kind = !setsOf(of(k)) && KINDS.includes(last) ? last : FIRST;
  kinds.setAttribute('role', 'group');
  kinds.setAttribute('aria-label', 'Type of exercise');
  kinds.append(...KINDS.map(name => { const b = el('button', '', name); b.dataset.kind = name; b.append(el('i')); b.onclick = () => { kind = name; view(); fields.find(f => f.only === name && !f.l.hidden)?.i.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: smooth() }); }; return b; }));
  // The plan: the repeats and the sets.
  const put = fn => save(r => { r.plan = { ...planned(k), ...r.plan }; fn?.(r); }), faces = {};
  for (const [key, name] of [['reps', 'Repeats'], ['sets', 'Sets']]) {
    const c = faces[key] = counter(name, `${name}: one fewer`, `${name}: one more`);
    for (const [b, by] of [[c.down, -1], [c.up, 1]]) {
      b.dataset.plan = `${key}${by}`;
      b.onclick = () => put(r => { r.plan[key] = Math.max(1, Math.min(MOST[key], r.plan[key] + by)); });
    }
    plan.append(c.row);
  }
  const presets = el('div', 'presets');
  presets.setAttribute('role', 'group');
  presets.setAttribute('aria-label', 'Repeats and sets');
  presets.append(...PLANS.map(p => { const b = el('button', '', `${p.reps} × ${p.sets}`); b.dataset.preset = `${p.reps}x${p.sets}`; b.setAttribute('aria-label', `${p.reps} repeats, ${p.sets} sets`); b.onclick = () => put(r => { r.plan = { ...p }; }); return b; }));
  plan.prepend(presets);
  moves.append(...MOVES.map(([id, name]) => {
    const b = el('button'), pips = el('span', 'pips'), text = el('span', 'name', name);
    b.dataset.move = id;
    b.append(picture(id), text, pips);
    // One click is one set. A click after the last set starts again.
    b.onclick = () => put(r => { r.sets = { ...r.sets, [id]: (doneOf(r, id) + 1) % (r.plan.sets + 1) }; });
    return b;
  }));
  full.onclick = () => put(r => { r.sets = Object.fromEntries(MOVES.map(([id]) => [id, r.plan.sets])); });
  none.onclick = () => save(r => { delete r.sets; });
  row.append(full, none);
  mins.append(...TIMES.map(n => {
    const b = button(`${n} min`, 'plus');
    b.dataset.add = n;
    b.setAttribute('aria-label', `Add ${n} minutes`);
    // The time is known only for today.
    b.onclick = () => { const type = kind, at = k === day() ? now() : ''; save(r => { (r.exercise ||= []).push({ type, min: n, ...at && { at } }); }); };
    return b;
  }));
  const asks = el('form', 'asks'), fields = ASKS.map(a => {
    const l = el('label', '', a.text), i = Object.assign(el('input'), { type: 'number', inputMode: 'decimal', min: a.min, max: a.max, step: .5, placeholder: a.unit });
    i.dataset.ask = a.key;
    l.append(i);
    asks.append(l);
    return { ...a, l, i };
  });
  const keep = button('Save', 'check', 'solid');
  keep.type = 'submit';
  asks.append(keep);
  asks.noValidate = true;
  asks.onsubmit = e => {
    e.preventDefault();
    const open = fields.filter(f => !f.l.hidden), full = open.filter(f => f.i.value || f.i.validity.badInput);
    if (!full.length) return open[0].i.focus();
    if (full.every(f => f.i.reportValidity())) measure(Object.fromEntries(full.map(f => [f.key, +f.i.value])));
  };
  function ask() {
    for (const f of fields) f.l.hidden = !!options[f.key] || !!f.only && f.only !== kind;
    asks.hidden = fields.every(f => f.l.hidden);
  }
  function view() {
    ask();
    moves.hidden = row.hidden = plan.hidden = kind !== FIRST;
    mins.hidden = kind === FIRST;
    kinds.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.kind === kind));
    enter(...kind === FIRST ? [moves, row] : [mins]);
  }
  view();
  glide(kinds, '[aria-pressed=true]');
  const main = el('div', 'stack'), side = el('div', 'stack side'), used = burn(k), mass = body(k);
  main.append(asks, moves, row, mins, mass.box);
  side.append(plan, chips, out, used.box);
  box.append(kinds, main, side);
  const draw = () => {
    ask();
    const r = { ...of(k), plan: planned(k) }, sets = setsOf(r), n = moved(r), most = fullOf(r);
    for (const [key, { n, down, up }] of Object.entries(faces)) { n.textContent = r.plan[key]; down.disabled = r.plan[key] <= 1; up.disabled = r.plan[key] >= MOST[key]; }
    presets.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.preset === `${r.plan.reps}x${r.plan.sets}`));
    kinds.querySelectorAll('button').forEach(b => b.classList.toggle('has', b.dataset.kind === FIRST ? sets > 0 : !!r.exercise?.some(e => e.type === b.dataset.kind)));
    moves.querySelectorAll('button').forEach(b => {
      const done = doneOf(r, b.dataset.move), pips = b.querySelector('.pips');
      while (pips.children.length < r.plan.sets) pips.append(el('i'));
      while (pips.children.length > r.plan.sets) pips.lastChild.remove();
      b.classList.toggle('on', done === r.plan.sets);
      b.querySelectorAll('i').forEach((i, x) => i.classList.toggle('met', x < done));
      b.setAttribute('aria-label', `${b.querySelector('.name').textContent}: ${done} of ${r.plan.sets} sets of ${r.plan.reps}. Add one set`);
    });
    full.disabled = sets === most;
    none.disabled = !sets;
    chips.replaceChildren(...(r.exercise || []).map((e, i) => {
      const b = button(`${e.type} ${e.min} min`, 'x', 'chip');
      b.setAttribute('aria-label', `Remove ${e.type}, ${e.min} minutes`);
      b.onclick = () => save(r => { r.exercise.splice(i, 1); });
      return b;
    }));
    out.textContent = [sets || !n ? `${sets} of ${most} sets, ${r.plan.reps} repeats each` : '', n ? `${n} ${goals.move ? `of ${goals.move} ` : ''}min` : ''].filter(Boolean).join('. ');
    used.draw();
    mass.draw();
  };
  return again = draw;
}
