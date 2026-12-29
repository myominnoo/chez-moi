// The review of one day in five tabs: the day, sleep, exercise, food, and the journal. Each change is saved immediately.
import { glide, icon } from '../lib/shared-ui/js/index.js';
import { $, $$, el } from '../core/dom.js';
import { goals } from '../core/goals.js';
import { date, day, span, step } from '../core/streak.js';
import { button, trouble } from '../core/ui.js';
import { all, change, clock, minutes, moved, of, slept, some, TRACKERS } from './days.js';
import { dayBox, drawDay } from './daylog.js';
import { doneOf, FIRST, fullOf, KINDS, MOST, MOVES, picture, planOf, PLANS, setsOf, TIMES } from './exercise.js';
import { food } from './food.js';
const ASK = [['grateful', 'One thing I am grateful for'], ['moment', 'One meaningful moment'], ['lesson', 'One lesson learned']], HOURS = [5, 6, 7, 8, 9], R = 78, SNAP = 5, DAY = 1440;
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

function part(id, name, sign) {
  const box = el('section', 'part'), h = el('h3');
  box.dataset.habit = id;
  h.append(icon(sign), name);
  box.append(h);
  return box;
}

/* Sleep: a dial of 24 hours. The two handles are the start and the end, and the arc moves both. */
const spot = t => { const a = t / DAY * 2 * Math.PI; return [100 + R * Math.sin(a), 100 - R * Math.cos(a)].map(n => n.toFixed(2)); };
function sleep() {
  const box = part('sleep', TRACKERS.sleep.name, 'moon'), k = shown, wrap = el('div', 'dial-24'), pre = el('div', 'seg'), times = el('div', 'pair');
  // Without an entry, the dial starts at the times of the last night that has one.
  const week = d => date(d).toLocaleDateString([], { weekday: 'long' });
  box.querySelector('h3').append(el('small', '', k === day() ? `Last night, ${week(step(k, -1))} to ${week(k)}` : `${week(step(k, -1))} to ${week(k)}`));
  const last = () => all().filter(d => d < k && slept(of(d))).sort().at(-1);
  let from, to, job, held = false;
  const read = () => { const s = of(k).sleep, d = last(), l = slept(of(k)) ? s : d ? of(d).sleep : { from: '23:00', to: '07:00' }; from = minutes(l.from); to = minutes(l.to); };
  wrap.innerHTML = `<svg viewBox="0 0 200 200" role="group" aria-label="Sleep on a dial of 24 hours"><circle class="ring" cx="100" cy="100" r="${R}"/>
    ${Array.from({ length: 24 }, (_, i) => `<path class="tick" d="M100 ${i % 6 ? 38 : 36}v4" transform="rotate(${i * 15} 100 100)"/>`).join('')}
    <text x="100" y="54">00</text><text x="150" y="104">06</text><text x="100" y="153">12</text><text x="50" y="104">18</text>
    <path class="arc"/><text class="big" x="100" y="99"></text><text x="100" y="115" class="when"></text>
    ${[['from', 'Went to bed'], ['to', 'Got up']].map(([id, name]) => `<circle class="knob" data-knob="${id}" r="10" tabindex="0" role="slider" aria-label="${name}" aria-valuemin="0" aria-valuemax="${DAY - SNAP}"/>`).join('')}</svg>`;
  const svg = wrap.querySelector('svg'), arc = svg.querySelector('.arc'), knobs = [...svg.querySelectorAll('.knob')];
  function show() {
    const n = (to - from + DAY) % DAY, is = !!slept(of(k)) || held;
    wrap.classList.toggle('none', !is);
    arc.setAttribute('d', `M${spot(from)}A${R} ${R} 0 ${n > DAY / 2 ? 1 : 0} 1 ${spot(to)}`);
    knobs.forEach((c, i) => { const t = i ? to : from, [x, y] = spot(t); c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('aria-valuenow', t); c.setAttribute('aria-valuetext', clock(t)); });
    svg.querySelector('.big').textContent = is ? span(n * 60) : 'No entry';
    svg.querySelector('.when').textContent = is ? goals.sleep ? `Goal: ${goals.sleep} h` : '' : 'Drag, or select';
    pre.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', is && +b.value * 60 === n));
    times.querySelectorAll('input').forEach(i => { if (i !== document.activeElement || held) i.value = is ? clock(i.dataset.sleep === 'to' ? to : from) : of(k).sleep?.[i.dataset.sleep] || ''; });
  }
  const put = () => { clearTimeout(job); held = false; const s = { from: clock(from), to: clock(to) }; if (from !== to) change(k, r => { r.sleep = s; }).catch(trouble); else { read(); show(); } };
  const near = t => (Math.round(t / SNAP) * SNAP + DAY) % DAY;
  // The place of the pointer on the dial, in minutes.
  const at = e => { const b = svg.getBoundingClientRect(); return (Math.atan2(e.clientX - b.left - b.width / 2, b.top + b.height / 2 - e.clientY) / 2 / Math.PI + 1) % 1 * DAY; };
  for (const c of [arc, ...knobs]) {
    let start = null;
    c.onpointerdown = e => { e.preventDefault(); c.setPointerCapture(e.pointerId); start = { t: at(e), from, to }; if (c !== arc) c.focus(); };
    c.onpointermove = e => {
      if (!start) return;
      const by = at(e) - start.t;
      held = true;
      if (c !== knobs[1]) from = near(start.from + by);
      if (c !== knobs[0]) to = near(start.to + by);
      show();
    };
    c.onpointerup = c.onpointercancel = () => { if (start && held) put(); start = null; };
  }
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
  box.append(wrap, pre, times);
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
  const box = part('exercise', TRACKERS.exercise.name, 'dumbbell'), kinds = el('div', 'kinds'), plan = el('div', 'plan'), moves = el('div', 'moves'), row = el('div', 'adds'), mins = el('div', 'adds'), chips = el('div', 'chips'), out = el('p', 'soft'), full = button('All sets', 'check'), none = button('Clear', '');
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
  box.append(kinds, plan, moves, row, mins, chips, out);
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
  });
  return box;
}

/* The journal */
function journal() {
  const box = part('journal', TRACKERS.journal.name, 'notebook-pen'), k = shown;
  for (const [key, name] of ASK) {
    const l = el('label', 'field', name), t = Object.assign(el('textarea'), { rows: 2, maxLength: 1000, value: of(k).journal?.[key] || '' });
    t.dataset.journal = key;
    let timer;
    const put = () => { clearTimeout(timer); const v = t.value.trim(); if (v !== (of(k).journal?.[key] || '')) change(k, r => { r.journal = { ...r.journal, [key]: v }; }).catch(trouble); };
    t.oninput = () => { clearTimeout(timer); timer = setTimeout(put, 900); };
    t.onchange = put;
    l.append(t);
    box.append(l);
  }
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
  $('#review-body').setAttribute('aria-labelledby', `tab-${id}`);
  $('#review-body').scrollTop = 0;
}
// Builds the parts for a different day. For the same day, only the numbers change, so the text of the person stays.
function build() {
  const meal = part('diet', TRACKERS.diet.name, 'apple');
  update = [];
  $('#review-title').textContent = `Review ${shown === day() ? 'today' : date(shown).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}`;
  $('#review-next').disabled = shown >= day();
  const parts = [dayBox, sleep(), exercise(), meal, journal()];
  update.push(food(meal, shown));
  $('#review-body').replaceChildren(...parts);
  show(tab);
  draw();
}
export function openReview(k, id = 'day') {
  shown = k;
  tab = id;
  build();
  if (!win.open) win.showModal();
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
