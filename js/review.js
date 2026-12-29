// The review of one day in five tabs: the day, sleep, exercise, food, and the journal. Each change is saved immediately.
import { glide } from '../lib/shared-ui/js/index.js';
import { $, $$, el } from '../core/dom.js';
import { goals } from '../core/goals.js';
import { date, day, span, step } from '../core/streak.js';
import { button, trouble } from '../core/ui.js';
import { all, change, clock, minutes, moved, of, slept, some, TRACKERS } from './days.js';
import { burn } from './burn.js';
import { dayBox, drawDay, enterDay } from './daylog.js';
import { doneOf, FIRST, fullOf, KINDS, MOST, MOVES, picture, planOf, PLANS, setsOf, TIMES } from './exercise.js';
import { food } from './food.js';
import { journal } from './journal.js';
import { DAY, ring } from './ring.js';
const HOURS = [5, 6, 7, 8, 9], SNAP = 5;
const u = name => `<svg aria-hidden="true"><use href="#i-${name}"/></svg>`;
const TABS = ['day', 'sleep', 'exercise', 'diet', 'journal'].map(id => [id, TRACKERS[id].name, TRACKERS[id].sign]);
document.body.insertAdjacentHTML('beforeend', `<dialog id="review" class="dialog" aria-labelledby="review-title">
  <header><h2 id="review-title" tabindex="-1" autofocus></h2><small id="review-count" role="status"></small>
    <button id="review-back" aria-label="The day before" title="The day before">${u('chevron-left')}</button><button id="review-next" aria-label="The next day" title="The next day">${u('chevron-right')}</button><button id="review-close" aria-label="Close" title="Close">${u('x')}</button></header>
  <div class="tabs" id="review-tabs" role="tablist" aria-label="Parts of the review">${TABS.map(([id, name, sign]) => `<button type="button" role="tab" id="tab-${id}" data-tab="${id}" aria-controls="review-body">${u(sign)}<span>${name}</span><i></i></button>`).join('')}</div>
  <div id="review-body" role="tabpanel"></div></dialog>`);
const win = $('#review');
let shown = day(), update = [], tab = 'day', pick = () => {};
const save = fn => change(shown, fn).catch(trouble);

function part(id) {
  const box = el('section', 'part');
  box.dataset.habit = id;
  return box;
}

/* Sleep: the ring of 24 hours with two handles, for the start and the end. The arc between them moves both. */
// The motion of the ring when the Sleep tab opens.
let enterSleep = () => {};
function sleep() {
  const box = part('sleep'), k = shown, pre = el('div', 'seg'), times = el('div', 'pair'), side = el('div', 'stack'), knobIds = ['from', 'to'];
  const dial = ring({ label: 'Sleep on a dial of 24 hours', knobs: [['from', 'Went to bed'], ['to', 'Got up']] }), wrap = dial.box, svg = dial.svg, knobs = knobIds.map(dial.knob);
  enterSleep = dial.enter;
  // Without an entry, the dial starts at the times of the last night that has one.
  const week = d => date(d).toLocaleDateString([], { weekday: 'long' });
  const title = el('h3', '', k === day() ? `Last night, ${week(step(k, -1))} to ${week(k)}` : `${week(step(k, -1))} to ${week(k)}`);
  const last = () => all().filter(d => d < k && slept(of(d))).sort().at(-1);
  let from, to, job, held = false;
  const read = () => { const s = of(k).sleep, d = last(), l = slept(of(k)) ? s : d ? of(d).sleep : { from: '23:00', to: '07:00' }; from = minutes(l.from); to = minutes(l.to); };
  function show() {
    const n = (to - from + DAY) % DAY, is = !!slept(of(k)) || held;
    wrap.classList.toggle('none', !is);
    dial.set([{ key: 'base', from: 0, to: DAY, kind: 'open' }, { key: 'sleep', from, to, kind: 'asleep' }]);
    knobs.forEach((c, i) => { const t = i ? to : from; dial.move(knobIds[i], t); c.setAttribute('aria-valuenow', t); c.setAttribute('aria-valuetext', clock(t)); });
    dial.say(is ? span(n * 60) : 'No entry', is ? goals.sleep ? `Goal: ${goals.sleep} h` : '' : 'Drag, or select');
    pre.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', is && +b.value * 60 === n));
    times.querySelectorAll('input').forEach(i => { if (i !== document.activeElement || held) i.value = is ? clock(i.dataset.sleep === 'to' ? to : from) : of(k).sleep?.[i.dataset.sleep] || ''; });
  }
  const put = () => { clearTimeout(job); held = false; const s = { from: clock(from), to: clock(to) }; if (from !== to) change(k, r => { r.sleep = s; }).catch(trouble); else { read(); show(); } };
  const near = t => (Math.round(t / SNAP) * SNAP + DAY) % DAY;
  // The pointer moves a handle, or the arc between the handles.
  let start = null;
  svg.onpointerdown = e => {
    const c = knobs.includes(e.target) ? e.target : e.target.dataset?.key === 'sleep' ? 'arc' : null;
    if (!c || e.button) return;
    e.preventDefault();
    svg.setPointerCapture(e.pointerId);
    start = { c, t: dial.at(e, true), from, to };
    if (c !== 'arc') c.focus();
  };
  svg.onpointermove = e => {
    if (!start) return;
    const by = dial.at(e, true) - start.t;
    held = true;
    dial.hold(true);
    if (start.c !== knobs[1]) from = near(start.from + by);
    if (start.c !== knobs[0]) to = near(start.to + by);
    show();
  };
  svg.onpointerup = svg.onpointercancel = () => { dial.hold(false); if (start && held) put(); start = null; };
  knobs.forEach((c, i) => {
    c.onkeydown = e => {
      const by = { ArrowRight: SNAP, ArrowUp: SNAP, ArrowLeft: -SNAP, ArrowDown: -SNAP, PageUp: 60, PageDown: -60 }[e.key];
      if (!by) return;
      e.preventDefault();
      held = true;
      if (i) to = near(to + by); else from = near(from + by);
      show();
      clearTimeout(job);
      job = setTimeout(put, 500);
    };
  });
  pre.setAttribute('role', 'group');
  pre.setAttribute('aria-label', 'Hours of sleep. The time that you got up stays');
  pre.append(...HOURS.map(h => { const b = el('button', '', `${h} h`); b.type = 'button'; b.value = h; b.onclick = () => { from = (to - h * 60 + DAY) % DAY; held = true; show(); put(); }; return b; }));
  for (const [key, name] of [['from', 'Went to bed'], ['to', 'Got up']]) {
    const l = el('label', 'field', name), i = Object.assign(el('input'), { type: 'time' });
    i.dataset.sleep = key;
    i.onchange = () => change(k, r => { r.sleep = { ...r.sleep, [key]: i.value }; }).catch(trouble);
    l.append(i);
    times.append(l);
  }
  side.append(title, pre, times);
  box.append(wrap, side);
  update.push(() => { if (!held) { read(); show(); } });
  return box;
}

/* Exercise */
// A day without its own plan starts with the last plan before it.
function planned(k) {
  const r = of(k), last = r.plan || setsOf(r) ? null : all().filter(d => d < k && of(d).plan).sort().at(-1);
  return last ? of(last).plan : planOf(r);
}
function exercise() {
  const box = part('exercise'), kinds = el('div', 'kinds'), plan = el('div', 'plan'), moves = el('div', 'moves'), row = el('div', 'adds'), mins = el('div', 'adds'), chips = el('div', 'chips'), out = el('p', 'soft'), full = button('All sets', 'check'), none = button('Clear', '');
  const k = shown, last = of(k).exercise?.at(-1)?.type;
  // A day with only a different exercise opens with that one.
  let kind = !setsOf(of(k)) && KINDS.includes(last) ? last : FIRST;
  kinds.setAttribute('role', 'group');
  kinds.setAttribute('aria-label', 'Type of exercise');
  kinds.append(...KINDS.map(name => { const b = el('button', '', name); b.type = 'button'; b.dataset.kind = name; b.append(el('i')); b.onclick = () => { kind = name; view(); b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }; return b; }));
  // The plan: the repeats and the sets.
  const put = fn => save(r => { r.plan = { ...planned(k), ...r.plan }; fn?.(r); }), faces = {};
  for (const [key, name] of [['reps', 'Repeats'], ['sets', 'Sets']]) {
    const line = el('div', 'counter'), less = button('', 'minus', ''), more = button('', 'plus', ''), n = el('b');
    for (const [b, by, word] of [[less, -1, 'fewer'], [more, 1, 'more']]) {
      b.dataset.plan = `${key}${by}`;
      b.setAttribute('aria-label', `${name}: one ${word}`);
      b.onclick = () => put(r => { r.plan[key] = Math.max(1, Math.min(MOST[key], r.plan[key] + by)); });
    }
    faces[key] = { less, more, n };
    line.append(el('span', '', name), less, n, more);
    plan.append(line);
  }
  const presets = el('div', 'presets');
  presets.setAttribute('role', 'group');
  presets.setAttribute('aria-label', 'Repeats and sets');
  presets.append(...PLANS.map(p => { const b = el('button', '', `${p.reps} × ${p.sets}`); b.type = 'button'; b.dataset.preset = `${p.reps}x${p.sets}`; b.setAttribute('aria-label', `${p.reps} repeats, ${p.sets} sets`); b.onclick = () => put(r => { r.plan = { ...p }; }); return b; }));
  plan.prepend(presets);
  moves.append(...MOVES.map(([id, name]) => {
    const b = el('button'), pips = el('span', 'pips'), text = el('span', 'name', name);
    b.type = 'button';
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
    b.onclick = () => { const type = kind, at = shown === day() ? new Date().toTimeString().slice(0, 5) : ''; save(r => { (r.exercise ||= []).push({ type, min: n, ...at && { at } }); }); };
    return b;
  }));
  function view() {
    moves.hidden = row.hidden = plan.hidden = kind !== FIRST;
    mins.hidden = kind === FIRST;
    kinds.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.kind === kind));
  }
  view();
  glide(kinds, '[aria-pressed=true]');
  const main = el('div', 'stack'), side = el('div', 'stack side'), used = burn(k);
  main.append(moves, row, mins);
  side.append(plan, chips, out, used.box);
  box.append(kinds, main, side);
  update.push(() => {
    const r = { ...of(k), plan: planned(k) }, sets = setsOf(r), n = moved(r), most = fullOf(r);
    for (const [key, { less, more, n }] of Object.entries(faces)) { n.textContent = r.plan[key]; less.disabled = r.plan[key] <= 1; more.disabled = r.plan[key] >= MOST[key]; }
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
  });
  return box;
}

function draw() {
  update.forEach(f => f());
  drawDay(shown);
  // The sleep in this review is the night before this day.
  const has = TABS.map(([id]) => id).filter(id => some(id, id === 'sleep' ? step(shown, -1) : shown));
  $$('#review-tabs button').forEach(b => { const is = has.includes(b.dataset.tab); b.classList.toggle('has', is); b.querySelector('i').title = is ? 'This part has an entry' : ''; });
  $('#review-count').textContent = `${has.length} of ${TABS.length} parts have an entry`;
}
function show(id, focus) {
  tab = id;
  $$('#review-tabs button').forEach(b => { const on = b.dataset.tab === id; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; if (on && focus) b.focus(); });
  $$('#review .part').forEach(p => { p.hidden = p.dataset.habit !== id; });
  if (id === 'day') enterDay();
  if (id === 'sleep') enterSleep();
  $('#review-body').setAttribute('aria-labelledby', `tab-${id}`);
  $('#review-body').scrollTop = 0;
}
// Builds the parts for a different day. For the same day, only the numbers change, so the text of the person stays.
function build() {
  const meal = part('diet'), diary = part('journal');
  update = [];
  $('#review-title').textContent = `Review ${shown === day() ? 'today' : date(shown).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}`;
  $('#review-next').disabled = shown >= day();
  const parts = [dayBox, sleep(), exercise(), meal, diary];
  update.push(food(meal, shown), journal(diary, shown, k => { document.activeElement?.blur(); shown = k; build(); pick(k); }));
  $('#review-body').replaceChildren(...parts);
  draw();
  show(tab);
}
export function openReview(k, id = 'day') {
  shown = k;
  tab = id;
  build();
  // The motion of the ring starts when the window is open.
  if (!win.open) { win.showModal(); show(id); }
}
export const drawReview = () => { if (win.open) draw(); };
export const showPart = id => show(id, true);
export function startReview(go) {
  pick = go;
  const turn = n => { document.activeElement?.blur(); shown = step(shown, n); build(); pick(shown); };
  const tabs = $('#review-tabs');
  glide(tabs, '[aria-selected=true]');
  tabs.onclick = e => { const b = e.target.closest('button'); if (b) show(b.dataset.tab); };
  tabs.onkeydown = e => {
    const ids = TABS.map(([id]) => id), n = ids.length, i = { ArrowRight: ids.indexOf(tab) + 1, ArrowLeft: ids.indexOf(tab) - 1, Home: 0, End: n - 1 }[e.key];
    if (i == null) return;
    e.preventDefault();
    show(ids[(i + n) % n], true);
  };
  $('#review-back').onclick = () => turn(-1);
  $('#review-next').onclick = () => turn(1);
  $('#review-close').onclick = () => win.close();
  win.onclick = e => { if (e.target === win) win.close(); };
}
