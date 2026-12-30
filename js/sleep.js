// The sleep in the Day tab of the review. It uses the ring of the day: two handles at its edge for the start and the end.
// The part between the handles moves both. Below the ring are buttons for the hours, and two time fields.
import { el, icon } from '../core/dom.js';
import { goals } from '../core/goals.js';
import { day, span, step, wording } from '../core/streak.js';
import { trouble } from '../core/ui.js';
import { before, change, clock, minutes, of, slept } from './days.js';
import { DAY } from './ring.js';
const week = wording({ weekday: 'long' });
export const KNOBS = [['from', 'Went to bed'], ['to', 'Got up']];
const HOURS = [5, 6, 7, 8, 9], SNAP = 5, FAR = 5;
// redraw(): draws the ring again, while a handle moves.
export function sleepOn(ring, redraw) {
  const box = el('section', 'stack'), head = el('div', 'sleep-head'), title = el('span'), name = el('h3', 'part-name'), total = el('b'), note = el('p', 'soft'), pre = el('div', 'seg'), times = el('div', 'pair'), knobs = KNOBS.map(([id]) => ring.knob(id));
  let k = day(), from = 0, to = 0, job, held = false, start = null;
  const has = () => held || !!slept(of(k)), size = () => (to - from + DAY) % DAY, near = t => (Math.round(t / SNAP) * SNAP + DAY) % DAY;
  // Without an entry, the handles start at the times of the last night that has one.
  const read = () => { const d = before(k, d => slept(of(d))), l = slept(of(k)) ? of(k).sleep : d ? of(d).sleep : { from: '23:00', to: '07:00' }; from = minutes(l.from); to = minutes(l.to); };
  function show() {
    const is = has(), n = size();
    KNOBS.forEach(([id], i) => { const t = i ? to : from, c = ring.move(id, t); c.setAttribute('aria-valuenow', t); c.setAttribute('aria-valuetext', clock(t)); });
    total.textContent = is ? span(n * 60) : 'No entry';
    note.textContent = is ? goals.sleep ? `Goal: ${goals.sleep} h` : '' : 'Move the two handles of the ring, or select the hours.';
    pre.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', is && +b.value * 60 === n));
    times.querySelectorAll('input').forEach(i => { if (i !== document.activeElement || held) i.value = is ? clock(i.dataset.sleep === 'to' ? to : from) : of(k).sleep?.[i.dataset.sleep] || ''; });
  }
  const all = () => { show(); redraw(); };
  function put() {
    clearTimeout(job);
    if (!held) return;
    held = false;
    const s = { from: clock(from), to: clock(to) };
    if (from !== to) change(k, r => { r.sleep = s; }).catch(trouble); else { read(); all(); }
  }
  knobs.forEach((c, i) => {
    c.onkeydown = e => {
      const by = { ArrowRight: SNAP, ArrowUp: SNAP, ArrowLeft: -SNAP, ArrowDown: -SNAP, PageUp: 60, PageDown: -60 }[e.key];
      if (!by) return;
      e.preventDefault();
      held = true;
      if (i) to = near(to + by); else from = near(from + by);
      all();
      clearTimeout(job);
      job = setTimeout(put, 500);
    };
  });
  pre.setAttribute('role', 'group');
  pre.setAttribute('aria-label', 'Hours of sleep. The time that you got up stays');
  pre.append(...HOURS.map(h => { const b = el('button', '', `${h} h`); b.value = h; b.onclick = () => { from = (to - h * 60 + DAY) % DAY; held = true; all(); put(); }; return b; }));
  for (const [key, name] of KNOBS) {
    const l = el('label', 'field', name), i = Object.assign(el('input'), { type: 'time' });
    i.dataset.sleep = key;
    // The field can get its old value again while the app waits for the file, so the app reads it first.
    i.onchange = () => { const { value } = i; change(k, r => { r.sleep = { ...r.sleep, [key]: value }; }).catch(trouble); };
    l.append(i);
    times.append(l);
  }
  box.id = 'sleep';
  name.innerHTML = icon('moon');
  name.append(title);
  head.append(name, total);
  box.append(head, note, pre, times);
  return {
    box,
    busy: () => held || !!start,
    draw(d) {
      // A change with the keys that is not saved yet goes to its own day.
      if (d !== k) { put(); start = null; k = d; }
      title.textContent = k === day() ? 'Last night' : `${week(step(k, -1))} to ${week(k)}`;
      if (!held) { read(); show(); }
    },
    // The parts for the ring. The time before midnight was on the day before, so it is less strong.
    arcs() { const none = has() ? '' : ' none', late = from > to; return [{ key: 'eve', from: late ? from : 0, to: late ? DAY : 0, kind: `eve${none}` }, { key: 'sleep', from: late ? 0 : from, to, kind: `night${none}` }]; },
    say: () => held ? [span(size() * 60), `${clock(from)} to ${clock(to)}`] : null,
    // True when this minute is in the sleep of the day.
    at: t => t != null && has() && (from > to ? t < to : t >= from && t < to),
    knob: e => knobs.includes(e.target),
    grab(e) { start = { c: knobs.indexOf(e.target), t: ring.at(e, true), x: e.clientX, y: e.clientY, from, to }; if (start.c >= 0) { e.preventDefault(); e.target.focus(); } },
    // These two give true when the pointer holds the sleep.
    move(e) {
      if (!start) return false;
      if (!held && Math.hypot(e.clientX - start.x, e.clientY - start.y) < FAR) return true;
      const by = ring.at(e, true) - start.t;
      held = true;
      ring.hold(true);
      if (start.c !== 1) from = near(start.from + by);
      if (start.c !== 0) to = near(start.to + by);
      all();
      return true;
    },
    drop(cancel) {
      if (!start) return false;
      start = null;
      ring.hold(false);
      if (cancel && held) { held = false; read(); all(); } else put();
      return true;
    },
  };
}
