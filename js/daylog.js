// The Day tab of the review: a ring of 24 hours with the sleep and the time blocks, the form for a block, and a timeline of the day.
// In the timeline, the height of a bar follows the length of its time.
import { icon, toast } from '../lib/shared-ui/js/index.js';
import { $, el, icon as sign } from '../core/dom.js';
import { USUAL } from '../core/catalog.js';
import { day, span, step } from '../core/streak.js';
import { once, trouble } from '../core/ui.js';
import { DAY, ring as makeRing } from './ring.js';
import { change, clock, hours, length, minutes, newId, now, of, slept } from './days.js';
import { addNote, hasNotes, linkNote, makeNote, nameOfNote, notes, openNote } from './daynotes.js';
import { KNOBS, sleepOn } from './sleep.js';
import { running, startTimer, tick, timerBox } from './timer.js';
let shown = day();
const LENGTHS = [5, 10, 15, 30, 45, 60], SNAP = 15, STEP = 5, LEAST = 5;
// The part stays, so the text of the person and the motion of the ring stay when the numbers change.
export const dayBox = el('section', 'part');
const inside = s => dayBox.querySelector(s);

// The areas of the day. They are fewer than the folders in Areas, so a choice is quick. The description has the details.
const AREAS = { Work: 'Paid work, meetings, projects', Learning: 'Courses, study, practice', Health: 'Exercise, doctor, sleep, care', People: 'Family, friends, calls', Home: 'Housework, money, shopping, travel', Rest: 'Breaks, meals, free time' };
const usual = a => a in AREAS ? a : 'Work';
// An old block can have a different area, and it keeps it.
function choices(select, value) {
  select.replaceChildren(...[...Object.keys(AREAS), ...value in AREAS ? [] : [value]].map(a => new Option(a, a)));
  select.value = value;
}
// Each area always has the same color.
function hue(area) {
  const c = USUAL.find(c => c.part === 'areas' && c.name === area);
  if (c) return (c.code - 20) * 36 + 20;
  let h = 7;
  for (const x of area) h = (h * 31 + x.codePointAt(0)) >>> 0;
  return h % 360;
}

/* The timeline */
// The blocks of one day, and the start and the end of the sleep. The other habits have their own tabs.
export function events(k) {
  const r = of(k), out = (r.blocks || []).map(b => ({ ...b, open: !b.to, to: b.to || (k === day() ? now() : '24:00'), edit: b.id }));
  if (slept(r)) out.push({ main: true, from: r.sleep.to, to: r.sleep.to, what: 'Got up', total: slept(r) * 60 });
  const next = of(step(k, 1));
  if (slept(next) && next.sleep.from > next.sleep.to) out.push({ main: true, from: next.sleep.from, to: next.sleep.from, what: 'Went to bed', total: slept(next) * 60 });
  out.sort((a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to));
  return out;
}
const seconds = e => e.total ?? length(e) * 60;
// The time of each area, the longest first: one bar with the parts, and the numbers below it.
export function sums(list) {
  const by = new Map(), box = el('div', 'sums'), bar = el('div', 'share'), words = el('p');
  for (const e of list) if (!e.main && seconds(e)) by.set(e.area, (by.get(e.area) || 0) + seconds(e));
  for (const [area, s] of [...by].sort((a, b) => b[1] - a[1])) {
    const i = el('i'), t = el('span', '', `${area} ${span(s)}`);
    for (const x of [i, t]) x.style.setProperty('--h', hue(area));
    i.style.flexGrow = s;
    i.title = t.textContent;
    bar.append(i);
    words.append(t);
  }
  if (by.size) box.append(bar, words);
  return box;
}
function drawGraph() {
  const all = events(shown), free = hours(shown).free.filter(([a, b]) => b - a >= LEAST).map(([a, b]) => ({ free: a, from: clock(a), to: clock(b) }));
  const list = [...all, ...free].sort((a, b) => a.from.localeCompare(b.from)), rows = el('ol');
  for (const e of list) {
    const press = e.edit || e.free != null, li = el('li'), b = el(press ? 'button' : 'div', `event${e.free != null ? ' free' : e.main ? ' main' : ''}${e.open ? ' on' : ''}`), s = seconds(e), text = el('span', 'say', e.free != null ? 'Free time' : e.main ? e.what : e.what || e.area);
    b.style.setProperty('--h', hue(e.area || ''));
    // A short block has space for its words, and a long block does not fill the page.
    b.style.setProperty('--tall', `${e.main ? 40 : Math.round(44 + Math.min(76, s / 60 * .4))}px`);
    text.append(el('small', '', e.free != null ? span(s) : e.main ? `Sleep: ${span(s)}` : `${e.what ? `${e.area}, ` : ''}${e.open ? 'the timer is on' : span(s)}`));
    b.append(el('time', '', e.main ? e.from : `${e.from}\n${e.open ? 'now' : e.to}`), el('i'), text);
    if (e.edit) { b.dataset.block = e.edit; b.title = 'Change this block'; b.onclick = () => edit(e.edit); b.append(icon('pencil')); }
    if (e.free != null) { b.dataset.free = e.free; b.title = 'Select this time'; b.onclick = () => take(e.free, true); b.append(icon('plus')); }
    li.append(b);
    if (e.edit && hasNotes()) {
      const k = shown, n = el('button', `with${e.note ? ' has' : ''}`);
      n.append(icon(e.note ? 'file-text' : 'file-plus'));
      n.title = e.note ? `Open the note “${nameOfNote(e.note)}”` : 'Add a note';
      n.setAttribute('aria-label', `${n.title}, ${e.what || e.area}`);
      n.onclick = once(() => (e.note ? openNote : addNote)(k, { id: e.edit, note: e.note, what: e.what, area: e.area }));
      li.append(n);
    }
    rows.append(li);
  }
  // The list keeps its place when only the numbers change.
  const box = inside('#graph'), top = box.dataset.day === shown ? box.querySelector('ol')?.scrollTop : 0;
  box.dataset.day = shown;
  box.replaceChildren(sums(all), rows);
  if (top) rows.scrollTop = top;
}

/* The ring and the form */
dayBox.dataset.habit = 'day';
dayBox.innerHTML = `<div class="day-ring"></div>
  <form id="slot" novalidate>
    <h3 class="part-name">${sign('clock')}Time blocks</h3>
    <div class="slot-head"><p id="slot-when" role="status"></p><button type="button" id="slot-timer" class="tool" aria-label="Start a timer now" title="Start a timer now">${sign('timer')}</button><button type="button" id="add-block" class="tool" aria-label="Write exact times" title="Write exact times">${sign('pencil')}</button></div>
    <div id="slot-size" role="group" aria-label="Length of the block. Select one, or drag one to the ring">${[...LENGTHS, 0].map(n => `<button type="button" value="${n}"${n ? ' title="Select, or drag to the ring"' : ' title="All of this free time" aria-label="All of this free time"'}>${!n ? 'All' : n === 60 ? '1 h' : `${n} min`}</button>`).join('')}</div>
    <div id="slot-areas" role="group" aria-label="Area"></div>
    <label for="slot-what">What did you do?</label>
    <div class="slot-end"><input id="slot-what" maxlength="120" autocomplete="off" aria-required="true" aria-describedby="slot-say"><button id="slot-add" class="solid">Add</button></div>
    <p id="slot-say" role="alert"></p>
    <p class="soft" id="slot-hint">Hold <kbd>Shift</kbd> and select more lengths to add them. Drag a length to the ring, or move a block in the ring.</p>
  </form>
  <div id="graph" class="side"></div>`;
const ring = makeRing({ label: 'The day on a dial of 24 hours', knobs: KNOBS }), night = sleepOn(ring, () => drawRing());
ring.box.id = 'ring';
inside('.day-ring').append(ring.box, timerBox);
inside('#slot').after(night.box);
// at: the selected minute. over: the minute below the pointer. drop: the place for a length that comes from the form. held: a drag in the ring.
let area = usual(localStorage.chezMoiArea), at = null, size = +(localStorage.chezMoiBlock ?? 30), sum = split(size), over = null, drop = null, held = null;
// The lengths that together give this size, the longest first.
function split(n) { const out = []; for (const l of LENGTHS.toReversed()) while (n >= l) { out.push(l); n -= l; } return out; }
// With the Shift key, a length goes on top of the lengths before it.
function setSize(n, more = false) {
  sum = more && n && size ? [...sum, n] : n ? [n] : [];
  size = Math.min(DAY, sum.reduce((a, b) => a + b, 0));
  localStorage.chezMoiBlock = size;
  drawRing();
}
const what = inside('#slot-what'), say = inside('#slot-say');
// The free time that has this minute.
const freeAt = t => t == null ? null : hours(shown).free.find(([a, b]) => t >= a && t < b && b - t >= 1) || null;
const until = t => { const f = freeAt(t); return f ? size ? Math.min(t + size, f[1]) : f[1] : t; };
const startOf = t => size ? t : freeAt(t)[0];
function take(t, write) {
  at = t;
  say.textContent = '';
  drawRing();
  if (write) { inside('#slot').scrollIntoView({ block: 'nearest' }); what.focus({ preventScroll: true }); }
}
// The first free time after the sleep, or the first one of the day.
function next(after = 0) {
  const { free, asleep } = hours(shown), list = free.filter(([a, b]) => b - a >= LEAST), up = asleep[0]?.[0] < 720 ? asleep[0][1] : 0;
  return (list.find(([a]) => a >= Math.max(after, up)) || list.find(([a]) => a >= up) || list[0])?.[0] ?? null;
}
// The place for a block of this length, with its center near the minute t. Without `all`, t must be in a free time.
function place(t, n, { skip = '', all = false } = {}) {
  let best = null;
  for (const [a, b] of hours(shown, skip).free) {
    if (b - a < LEAST || (all ? b - a < n : t < a || t >= b)) continue;
    const l = Math.min(n, b - a), from = Math.max(a, Math.min(b - l, Math.round((t - l / 2) / STEP) * STEP)), far = Math.abs(from + l / 2 - t);
    if (!best || far < best.far) best = { from, to: from + l, far };
  }
  return best;
}
function drawRing() {
  const moving = held?.block && held.to ? held : null, { end, free, awake, tracked } = hours(shown, moving?.block.id), later = of(step(shown, 1));
  if (!moving && !freeAt(at)) at = next(at || 0);
  const list = [{ key: 'base', from: 0, to: DAY, kind: 'base' }, ...free.map(([from, to], i) => ({ key: `free${i}`, from, to, kind: 'open' })), ...night.arcs()];
  // The next night, when it started before midnight. It is less strong, because it is not a part of the night with the handles.
  const bed = slept(later) && later.sleep.from > later.sleep.to ? minutes(later.sleep.from) : DAY;
  if (bed < DAY) list.push({ key: 'tonight', from: bed, to: DAY, kind: 'eve' });
  // A small space between two blocks shows where one ends.
  for (const e of events(shown).filter(e => !e.main)) {
    const mine = moving?.block.id === e.edit, a = mine ? moving.to.from : minutes(e.from), b = mine ? moving.to.to : minutes(e.to);
    list.push({ key: e.edit, from: a, to: Math.max(a + 2, b - 2), kind: mine ? 'block up' : 'block', hue: hue(e.area) });
  }
  const from = at == null ? null : startOf(at), hover = drop || moving || held?.to ? null : over != null && freeAt(over) ? startOf(over) : null, put = drop || (!moving && held?.to) || null;
  if (from != null && !put && !moving) list.push({ key: 'pick', from, to: until(from), kind: 'pick' });
  if (hover != null && hover !== from) list.push({ key: 'hover', from: hover, to: until(hover), kind: 'hover' });
  if (put) list.push({ key: 'pick', from: put.from, to: put.to, kind: 'pick up', hue: hue(area) });
  ring.set(list);
  const block = over == null ? null : events(shown).find(e => !e.main && minutes(e.from) <= over && minutes(e.to) > over), now = put || moving?.to, rest = night.say();
  ring.say(...rest ? rest : now ? [`${clock(now.from)} to ${clock(now.to)}`, moving ? moving.block.what || moving.block.area : span((now.to - now.from) * 60)] : block ? [`${block.from} to ${block.to}`, block.what || block.area] : over >= bed ? ['Next night', `from ${clock(bed)}`] : hover != null ? [`${clock(hover)} to ${clock(until(hover))}`, 'Click to select'] : [span(tracked * 60), `of ${span(awake * 60)} awake`]);
  inside('#slot-when').textContent = from == null ? end < LEAST ? 'The day starts now.' : 'All the time until now has a block.' : `${clock(from)} to ${clock(until(from))}, ${span((until(from) - from) * 60)}`;
  inside('#slot-add').disabled = from == null;
  inside('#slot-size').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', size ? sum.includes(+b.value) : !+b.value));
  inside('#slot-timer').hidden = shown !== day() || !!running();
}
function drawAreas() {
  const box = inside('#slot-areas');
  if (!box.children.length) box.append(...Object.entries(AREAS).map(([a, hint]) => { const b = el('button', '', a); b.title = hint; b.dataset.area = a; b.style.setProperty('--h', hue(a)); b.onclick = () => { area = a; drawAreas(); }; return b; }));
  for (const b of box.children) b.setAttribute('aria-pressed', b.dataset.area === area);
}
// The start goes to the last quarter of an hour, or to the start of the free time.
function near(t) { const f = freeAt(t); return f ? Math.max(f[0], Math.floor(t / SNAP) * SNAP) : Math.floor(t); }
function startRing() {
  const box = ring.box, FAR = 5;
  const blockAt = t => (of(shown).blocks || []).find(b => minutes(b.from) <= t && (b.to ? minutes(b.to) : hours(shown).end) > t);
  // A click selects. A drag moves a block, or the selected time.
  let moved = false;
  box.onpointerdown = e => {
    const t = ring.at(e), b = t == null ? null : blockAt(t), from = at == null ? null : startOf(at);
    moved = false;
    if (e.button) return;
    if (night.knob(e)) { moved = true; night.grab(e); return box.setPointerCapture?.(e.pointerId); }
    if (t == null) return;
    if (b?.to) held = { block: b, t, x: e.clientX, y: e.clientY, mid: (minutes(b.from) + minutes(b.to)) / 2, length: minutes(b.to) - minutes(b.from), to: null };
    else if (from != null && t >= from && t < until(from)) held = { t, x: e.clientX, y: e.clientY, mid: (from + until(from)) / 2, length: until(from) - from, to: null };
    else if (night.at(t)) night.grab(e);
    if (held || night.busy()) box.setPointerCapture?.(e.pointerId);
  };
  box.onpointermove = e => {
    if (night.move(e)) { over = null; return; }
    if (held) {
      if (!held.to && Math.hypot(e.clientX - held.x, e.clientY - held.y) < FAR) return;
      moved = true;
      ring.hold(true);
      const by = (ring.at(e, true) - held.t + DAY * 1.5) % DAY - DAY / 2;
      held.to = place(held.mid + by, held.length, { skip: held.block?.id, all: true }) || held.to;
      return drawRing();
    }
    if (e.pointerType !== 'mouse') return;
    const t = ring.at(e), v = t == null ? null : near(t), b = v != null && blockAt(v);
    box.classList.toggle('hit', v != null && (!!freeAt(v) || !!b));
    box.classList.toggle('grab', !!b?.to || !b && night.at(t));
    if (v !== over) { over = v; drawRing(); }
  };
  const leave = cancel => {
    if (night.drop(cancel)) return;
    const was = held;
    held = null;
    ring.hold(false);
    if (!was?.to) return;
    setTimeout(() => { moved = false; });
    over = null;
    if (cancel) return drawRing();
    if (!was.block) return take(was.to.from);
    const k = shown, id = was.block.id, set = { from: clock(was.to.from), to: clock(was.to.to) };
    if (set.from === was.block.from) return drawRing();
    change(k, r => { const b = r.blocks?.find(b => b.id === id); if (b) Object.assign(b, set); }).catch(x => { drawRing(); trouble(x); });
  };
  box.onpointerup = () => leave(false);
  box.onpointercancel = () => leave(true);
  box.onpointerleave = () => { if (!held) { over = null; drawRing(); } };
  box.onclick = e => {
    const t = ring.at(e);
    if (t == null || moved) return;
    const b = blockAt(t);
    if (b) edit(b.id);
    else if (freeAt(near(t))) take(near(t), e.pointerType === 'mouse');
  };
  // A length goes to the ring with a drag. The copy below the pointer moves without a new layout.
  const sizes = inside('#slot-size');
  let pulled = false;
  sizes.onpointerdown = e => {
    const b = e.target.closest('button'), n = +b?.value, win = dayBox.closest('dialog');
    pulled = false;
    if (!n || e.button) return;
    let copy = null;
    const go = x => {
      if (!copy) {
        if (Math.hypot(x.clientX - e.clientX, x.clientY - e.clientY) < FAR) return;
        pulled = true;
        copy = el('span', 'pulled', b.textContent);
        copy.style.setProperty('--h', hue(area));
        win.append(copy);
        ring.hold(true);
      }
      const at = win.getBoundingClientRect(), t = ring.at(x);
      copy.style.translate = `${x.clientX - at.left}px ${x.clientY - at.top}px`;
      drop = t == null ? null : place(t, n);
      copy.classList.toggle('in', !!drop);
      drawRing();
    };
    const end = cancel => {
      b.onpointermove = b.onpointerup = b.onpointercancel = null;
      ring.hold(false);
      const to = drop;
      drop = null;
      copy?.remove();
      // Only the click that ends this drag does nothing.
      setTimeout(() => { pulled = false; });
      if (!copy) return;
      if (cancel || !to) return drawRing();
      setSize(n);
      take(to.from, true);
      // With a description, the drop adds the block.
      if (what.value.trim()) inside('#slot').requestSubmit();
    };
    b.setPointerCapture?.(e.pointerId);
    b.onpointermove = go;
    b.onpointerup = () => end(false);
    b.onpointercancel = () => end(true);
  };
  inside('#slot-size').onclick = e => { const b = e.target.closest('button'); if (b && !pulled) setSize(+b.value, e.shiftKey); };
  // With the Shift key, each length has a plus sign. Shift in the text field is only a capital letter, unless the pointer is on the lengths.
  const plus = on => sizes.classList.toggle('plus', on);
  addEventListener('keydown', e => { if (e.key === 'Shift' && dayBox.offsetParent) plus(sizes.matches(':hover') || !/^(input|textarea|select)$/.test(e.target.localName || '')); });
  addEventListener('keyup', e => { if (e.key === 'Shift') plus(false); });
  addEventListener('blur', () => plus(false));
  sizes.addEventListener('pointerover', e => plus(e.shiftKey));
  what.oninput = () => { say.textContent = ''; };
  // Each block and each timer must have a description.
  const words = () => { const v = what.value.trim(); if (!v) { say.textContent = 'Write what you did.'; what.focus(); } return v; };
  const used = () => { localStorage.chezMoiArea = area; what.value = ''; return area; };
  inside('#slot').onsubmit = e => {
    e.preventDefault();
    if (at == null || !freeAt(at)) return;
    const text = words(), from = startOf(at), to = until(from);
    if (!text) return;
    const mine = used(), k = shown;
    at = to;
    change(k, r => { (r.blocks ||= []).push({ id: newId(), from: clock(from), to: clock(to), area: mine, what: text }); }).catch(x => { what.value = text; trouble(x); });
    what.focus({ preventScroll: true });
  };
  inside('#slot-timer').onclick = () => { const text = words(); if (text) startTimer(text, used()).catch(trouble); };
  inside('#add-block').onclick = () => edit();
}

/* The window for one block */
document.body.insertAdjacentHTML('beforeend', `<dialog id="block" class="dialog" aria-labelledby="block-title"><form id="block-form">
  <h2 id="block-title"></h2>
  <label class="field">What <input id="block-what" maxlength="120" autocomplete="off"></label>
  <label class="field">Area <select id="block-area"></select></label>
  <div class="pair"><label class="field">Start <input id="block-from" type="time" required></label><label class="field">End <input id="block-to" type="time"></label></div>
  <div id="block-noted"><label class="field">Note <input id="block-note" list="block-notes" maxlength="200" autocomplete="off" aria-describedby="block-hint"></label><datalist id="block-notes"></datalist><p id="block-hint" class="soft">Select a note, or write a name for a new one. The note and the Journal of this day get links to each other.</p></div>
  <p id="block-say" role="alert" hidden></p>
  <div class="ends"><button type="button" id="block-drop" class="quiet">Remove</button><button type="button" id="block-no" class="quiet">Cancel</button><button id="block-save" class="solid">Save</button></div>
</form></dialog>`);
const win = $('#block');
// known: the names of the notes, and their paths.
let old = null, on = '', known = new Map();
function edit(block = '') {
  on = shown;
  old = (of(on).blocks || []).find(b => b.id === block) || null;
  const last = (of(on).blocks || []).filter(b => b.to).map(b => b.to).sort().at(-1), t = on === day() ? now() : '10:00';
  // A new block starts at the end of the last one.
  const from = old ? old.from : at != null ? clock(startOf(at)) : last && last < t ? last : clock(Math.max(0, minutes(t) - 60));
  $('#block-title').textContent = old ? 'Change the time block' : 'Add a time block';
  $('#block-what').value = old ? old.what || '' : what.value.trim();
  choices($('#block-area'), old?.area || area);
  $('#block-from').value = from;
  $('#block-to').value = old ? old.to === '24:00' ? '00:00' : old.to : at != null ? clock(until(startOf(at)) % DAY) : t > from ? t : '';
  $('#block-noted').hidden = !hasNotes();
  $('#block-note').value = old?.note ? nameOfNote(old.note) : '';
  known = new Map();
  if (hasNotes()) notes().then(list => { known = new Map(list.map(p => [nameOfNote(p), p])); $('#block-notes').replaceChildren(...[...known.keys()].map(n => new Option(n, n))); }).catch(console.warn);
  $('#block-drop').hidden = !old;
  $('#block-say').hidden = true;
  win.showModal();
  $('#block-what').focus();
}
$('#block-no').onclick = () => win.close();
win.onclick = e => { if (e.target === win) win.close(); };
$('#block-drop').onclick = () => {
  const gone = { ...old }, k = on;
  win.close();
  change(k, r => { r.blocks = r.blocks.filter(b => b.id !== gone.id); })
    .then(() => toast('The time block is removed.', { label: 'Undo', run: () => change(k, r => { (r.blocks ||= []).push(gone); }).catch(trouble) })).catch(trouble);
};
$('#block-form').onsubmit = async e => {
  e.preventDefault();
  const from = $('#block-from').value, end = $('#block-to').value, to = end === '00:00' ? '24:00' : end, open = old && !old.to && !to, note = $('#block-say');
  const text = $('#block-what').value.trim(), bad = !text ? 'Write what you did.' : !from || !to && !open ? 'Write a start and an end.' : to && to <= from ? 'The end must be after the start. For work after midnight, add a second block to the next day.' : '';
  note.textContent = bad;
  note.hidden = !bad;
  if (bad) return;
  const set = { from, to, area: $('#block-area').value, what: text }, mine = old?.id, was = old?.note, k = on, name = $('#block-note').value.trim();
  localStorage.chezMoiArea = set.area;
  if (!mine) what.value = '';
  win.close();
  // No text removes only the link. The note stays.
  try {
    if (was && name === nameOfNote(was)) set.note = was;
    else if (name) set.note = known.has(name) ? await linkNote(k, known.get(name)) : await makeNote(k, text, name);
  } catch (x) { set.note = was; trouble(x); }
  change(k, r => {
    const b = mine && (r.blocks || []).find(b => b.id === mine);
    if (!b) return void (r.blocks ||= []).push({ id: newId(), ...set });
    // The clock of the timer follows a new start.
    if (open && b.from !== from) b.at = Date.now() - Math.max(0, minutes(now()) - minutes(from)) * 60000;
    Object.assign(b, set);
    if (to) delete b.at;
    if (!set.note) delete b.note;
  }).catch(trouble);
};

export function drawDay(k) {
  if (k !== shown) { shown = k; at = over = drop = held = null; say.textContent = ''; }
  night.draw(k);
  drawAreas();
  drawRing();
  drawGraph();
}
// The parts of the ring grow when the tab opens.
export const enterDay = () => ring.enter();
// open: shows this part in the review.
export function startDay(open) {
  startRing();
  $('#timer-chip').onclick = open;
  setInterval(tick, 1000);
  // The free time and the open block grow each minute.
  setInterval(() => { if (shown === day() && dayBox.offsetParent && !document.hidden && !held && !drop && !night.busy()) { drawRing(); drawGraph(); } }, 60000);
}
