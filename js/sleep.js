// The Sleep tab of the review: the ring of 24 hours with two handles, for the start and the end. The arc between them moves both.
import { el } from '../core/dom.js';
import { goals } from '../core/goals.js';
import { date, day, span, step } from '../core/streak.js';
import { trouble } from '../core/ui.js';
import { before, change, clock, minutes, of, slept } from './days.js';
import { DAY, ring } from './ring.js';
const HOURS = [5, 6, 7, 8, 9], SNAP = 5;
// Gives a function that draws the part again, and the motion of the ring for when the tab opens.
export function sleep(box, k) {
  const pre = el('div', 'seg'), times = el('div', 'pair'), side = el('div', 'stack'), knobIds = ['from', 'to'];
  const dial = ring({ label: 'Sleep on a dial of 24 hours', knobs: [['from', 'Went to bed'], ['to', 'Got up']] }), wrap = dial.box, svg = dial.svg, knobs = knobIds.map(dial.knob);
  // Without an entry, the dial starts at the times of the last night that has one.
  const week = d => date(d).toLocaleDateString([], { weekday: 'long' });
  const title = el('h3', '', k === day() ? `Last night, ${week(step(k, -1))} to ${week(k)}` : `${week(step(k, -1))} to ${week(k)}`);
  let from, to, job, held = false;
  const read = () => { const s = of(k).sleep, d = before(k, d => slept(of(d))), l = slept(of(k)) ? s : d ? of(d).sleep : { from: '23:00', to: '07:00' }; from = minutes(l.from); to = minutes(l.to); };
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
  pre.append(...HOURS.map(h => { const b = el('button', '', `${h} h`); b.value = h; b.onclick = () => { from = (to - h * 60 + DAY) % DAY; held = true; show(); put(); }; return b; }));
  for (const [key, name] of [['from', 'Went to bed'], ['to', 'Got up']]) {
    const l = el('label', 'field', name), i = Object.assign(el('input'), { type: 'time' });
    i.dataset.sleep = key;
    i.onchange = () => change(k, r => { r.sleep = { ...r.sleep, [key]: i.value }; }).catch(trouble);
    l.append(i);
    times.append(l);
  }
  side.append(title, pre, times);
  box.append(wrap, side);
  return { draw() { if (!held) { read(); show(); } }, enter: dial.enter };
}
