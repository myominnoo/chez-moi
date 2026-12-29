// The Day tab of the review: a ring of 24 hours that a person fills with time blocks, a timer, and a graph like a Git tree.
// In the graph, the day is the main line, each area is a branch, and each block is a commit. A free time is a dotted part of the main line.
import { icon, menu, toast } from '../lib/shared-ui/js/index.js';
import { $, el } from '../core/dom.js';
import { CATALOG, options } from '../core/catalog.js';
import { day, span, step } from '../core/streak.js';
import { button, trouble } from '../core/ui.js';
import { change, clock, hours, length, minutes, of, all, slept } from './days.js';
import { home } from './home.js';
const ROW = 56, LANE = 20, LEFT = 14, REST = 'Rest', NS = 'http://www.w3.org/2000/svg';
let shown = day();
const LENGTHS = [5, 10, 15, 30, 45, 60], SNAP = 15, LEAST = 5, DAY = 1440, R = 112;
// The part stays, so the text of the person and the motion of the ring stay when the numbers change.
export const dayBox = el('section', 'part');
const inside = s => dayBox.querySelector(s);
const now = () => new Date().toTimeString().slice(0, 5), id = () => Math.random().toString(36).slice(2, 10);

// The areas and the projects, with the names that the person gave them.
function areas() {
  const list = options(home.subs), of = part => list.filter(o => o.part === part).map(o => o.name);
  return { Projects: of('projects'), Areas: [...of('areas'), REST] };
}
function choices(select, value) {
  const groups = Object.entries(areas()).filter(([, l]) => l.length);
  if (value && !groups.some(([, l]) => l.includes(value))) groups.push(['Other', [value]]);
  select.replaceChildren(...groups.map(([name, l]) => { const g = el('optgroup'); g.label = name; g.append(...l.map(a => new Option(a, a))); return g; }));
  if (value) select.value = value;
}
// Each area always has the same color.
function hue(area) {
  const c = CATALOG.find(c => c.part === 'areas' && c.name === area);
  if (c) return (c.code - 20) * 36 + 20;
  let h = 7;
  for (const x of area) h = (h * 31 + x.codePointAt(0)) >>> 0;
  return h % 360;
}

/* The timer. A block without an end is the timer, so it is the same in all windows. */
export function running() {
  for (const k of all().sort().reverse().slice(0, 14)) { const b = (of(k).blocks || []).find(b => !b.to); if (b) return { k, b }; }
  return null;
}
async function start(what, area) {
  await stop();
  await change(day(), r => { (r.blocks ||= []).push({ id: id(), from: now(), to: '', area, what, at: Date.now() }); });
}
async function stop() {
  const on = running();
  if (!on) return;
  const today = day(), end = now(), b = on.b;
  // A block ends at midnight, and the time after it goes to the next day.
  await change(on.k, r => { const x = r.blocks.find(x => x.id === b.id); if (x) { x.to = on.k !== today ? '24:00' : end > x.from ? end : clock(minutes(x.from) + 1); delete x.at; } });
  if (on.k === step(today, -1) && end > '00:00') await change(today, r => { (r.blocks ||= []).push({ id: id(), from: '00:00', to: end, area: b.area, what: b.what }); });
  if (on.k !== today) toast('The timer started before today. Examine its end.');
}
// The timer in the Day tab, and a small copy of it on Home.
function drawTimer() {
  const on = running(), box = inside('#timer'), chip = $('#timer-chip');
  box.hidden = chip.hidden = !on;
  const state = on ? `${on.b.id} ${on.b.what} ${on.b.area}` : '';
  if (box.dataset.state !== state && on) for (const where of [box, chip]) {
    const face = el('b', 'clock'), text = el('span', 'say', on.b.what || on.b.area), b = button('Stop', 'square', where === box ? 'solid' : '');
    if (where === box && on.b.what) text.append(el('small', '', on.b.area));
    b.type = 'button';
    b.dataset.stop = '';
    b.onclick = e => { e.stopPropagation(); stop().catch(trouble); };
    face.setAttribute('role', 'timer');
    if (where === box) { box.replaceChildren(face, text, b); continue; }
    const open = el('button');
    open.type = 'button';
    open.title = 'Show the day';
    open.append(face, text);
    chip.replaceChildren(open, b);
  }
  box.dataset.state = state;
  tick();
}
function tick() {
  const on = running();
  if (!on) return;
  const s = Math.max(0, Math.floor((Date.now() - (on.b.at || Date.now())) / 1000)), two = n => String(n).padStart(2, '0');
  for (const face of [inside('#timer .clock'), $('#timer-chip .clock')]) if (face) face.textContent = `${s >= 3600 ? `${Math.floor(s / 3600)}:` : ''}${s >= 3600 ? two(Math.floor(s / 60) % 60) : Math.floor(s / 60)}:${two(s % 60)}`;
}

/* The graph */
// The blocks of one day, and the start and the end of the sleep. The other habits have their own tabs.
export function events(k) {
  const r = of(k), out = (r.blocks || []).map(b => ({ ...b, open: !b.to, to: b.to || (k === day() ? now() : '24:00'), edit: b.id }));
  if (slept(r)) out.push({ main: true, from: r.sleep.to, to: r.sleep.to, what: 'Got up', total: slept(r) * 60 });
  const next = of(step(k, 1));
  if (slept(next) && next.sleep.from > next.sleep.to) out.push({ main: true, from: next.sleep.from, to: next.sleep.from, what: 'Went to bed', total: slept(next) * 60 });
  out.sort((a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to));
  return out;
}
const shape = (name, set) => { const e = document.createElementNS(NS, name); for (const [k, v] of Object.entries(set)) e.setAttribute(k, v); return e; };
function graph(list) {
  const lanes = [...new Set(list.filter(e => !e.main && e.free == null).map(e => e.area))], x = e => e.main ? LEFT : LEFT + LANE * (lanes.indexOf(e.area) + 1), y = i => i * ROW + ROW / 2;
  const width = LEFT * 2 + LANE * lanes.length, svg = shape('svg', { width, height: list.length * ROW, viewBox: `0 0 ${width} ${list.length * ROW}`, 'aria-hidden': 'true' });
  list.forEach((e, i) => svg.append(shape('path', { d: `M${LEFT} ${i * ROW}v${ROW}`, class: e.free != null ? 'main open' : 'main' })));
  const marks = [];
  list.forEach((e, i) => {
    if (e.free != null) return;
    if (e.main) return void marks.push(shape('circle', { cx: LEFT, cy: y(i), r: 6, class: 'main' }));
    // The branch continues while other blocks start before its end.
    let last = i;
    while (list[last + 1] && list[last + 1].from < e.to) last++;
    const cx = x(e), top = y(i) - ROW / 2, end = y(last), g = shape('g', { style: `--h:${hue(e.area)}` });
    g.append(shape('path', { d: `M${LEFT} ${top}C${LEFT} ${top + 18} ${cx} ${top + 8} ${cx} ${y(i)}V${end}${e.open ? '' : `C${cx} ${end + 20} ${LEFT} ${end + 10} ${LEFT} ${end + ROW / 2}`}`, class: 'branch' }));
    marks.push(Object.assign(shape('g', { style: `--h:${hue(e.area)}` })));
    marks.at(-1).append(shape('circle', { cx, cy: y(i), r: 6, class: e.open ? 'open' : '' }));
    if (last > i && !e.open) marks.at(-1).append(shape('circle', { cx, cy: end, r: 3 }));
    svg.append(g);
  });
  svg.append(...marks);
  return svg;
}
const seconds = e => e.total ?? length(e) * 60;
// The time of each area, the longest first.
export function sums(list) {
  const by = new Map(), box = el('p', 'sums');
  for (const e of list) if (!e.main && seconds(e)) by.set(e.area, (by.get(e.area) || 0) + seconds(e));
  box.append(...[...by].sort((a, b) => b[1] - a[1]).map(([area, s]) => { const t = el('span', '', `${area} ${span(s)}`); t.style.setProperty('--h', hue(area)); return t; }));
  return box;
}
function drawGraph() {
  const all = events(shown), free = hours(shown).free.filter(([a, b]) => b - a >= LEAST).map(([a, b]) => ({ free: a, from: clock(a), to: clock(b) }));
  const list = [...all, ...free].sort((a, b) => a.from.localeCompare(b.from)), rows = el('ol');
  for (const e of list) {
    const press = e.edit || e.free != null, li = el('li'), b = el(press ? 'button' : 'div', `event${e.free != null ? ' free' : ''}`), s = seconds(e), text = el('span', 'say', e.free != null ? 'Free time' : e.main ? e.what : e.what || e.area);
    b.style.setProperty('--h', hue(e.area || ''));
    text.append(el('small', '', e.free != null ? span(s) : e.main ? `Sleep: ${span(s)}` : `${e.what ? `${e.area}, ` : ''}${e.open ? 'the timer is on' : span(s)}`));
    b.append(el('time', '', e.main ? e.from : `${e.from}\n${e.open ? 'now' : e.to}`), text);
    if (press) b.type = 'button';
    if (e.edit) { b.dataset.block = e.edit; b.title = 'Change this block'; b.onclick = () => edit(e.edit); b.append(icon('pencil')); }
    if (e.free != null) { b.dataset.free = e.free; b.title = 'Select this time'; b.onclick = () => take(e.free, true); b.append(icon('plus')); }
    li.append(b);
    rows.append(li);
  }
  const tree = el('div', 'tree');
  tree.append(graph(list), rows);
  inside('#graph').replaceChildren(sums(all), tree);
}

/* The ring. Each part is a circle with one dash, so its place and its length change with motion. */
dayBox.dataset.habit = 'day';
dayBox.innerHTML = `<div class="day-left">
  <p class="soft" id="no-sleep">The sleep of this night has no entry. <button type="button" class="link" id="add-sleep">Add the sleep</button></p>
  <div id="ring"><svg viewBox="0 0 280 280" aria-hidden="true"><g transform="rotate(-90 140 140)"></g>${[0, 6, 12, 18].map((h, i) => `<text x="${[140, 226, 140, 54][i]}" y="${[58, 144, 230, 144][i]}">${String(h).padStart(2, '0')}</text>`).join('')}</svg><div id="ring-say"><b></b><small></small></div></div>
  <div id="timer" hidden></div>
  <form id="slot" novalidate>
    <p id="slot-when" role="status"></p>
    <div id="slot-size" role="group" aria-label="Length of the block">${[...LENGTHS, 0].map(n => `<button type="button" value="${n}"${n ? '' : ' title="All of this free time" aria-label="All of this free time"'}>${!n ? 'All' : n === 60 ? '1 h' : `${n} min`}</button>`).join('')}</div>
    <div id="slot-areas" role="group" aria-label="Area"></div>
    <label for="slot-what">What did you do?</label>
    <div class="slot-end"><input id="slot-what" maxlength="120" autocomplete="off" aria-required="true" aria-describedby="slot-say"><button id="slot-add" class="solid">Add</button></div>
    <p id="slot-say" role="alert"></p>
    <div class="slot-more"><button type="button" id="slot-timer" class="quiet">Start a timer now</button><button type="button" id="add-block" class="quiet">Write exact times</button></div>
  </form></div>
  <div id="graph"></div>`;
let area = localStorage.chezMoiArea || 'Work', at = null, size = +(localStorage.chezMoiBlock ?? 30), over = null, parts = new Map();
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
function arc(key, from, to, kind, h) {
  const g = inside('#ring g');
  let c = parts.get(key);
  if (!c) { c = shape('circle', { cx: 140, cy: 140, r: R, pathLength: DAY }); parts.set(key, c); g.append(c); }
  c.setAttribute('class', kind);
  if (h != null) c.style.setProperty('--h', h);
  const n = Math.max(0, to - from);
  c.style.strokeDasharray = `${n} ${DAY - n}`;
  c.style.strokeDashoffset = -from;
  c.dataset.used = '1';
}
function drawRing() {
  const { end, asleep, free, awake, tracked } = hours(shown);
  if (!freeAt(at)) at = next(at || 0);
  parts.forEach(c => { delete c.dataset.used; });
  arc('base', 0, DAY, 'base');
  free.forEach(([a, b], i) => arc(`free${i}`, a, b, 'open'));
  asleep.forEach(([a, b], i) => arc(`sleep${i}`, a, b, 'night'));
  // A small space between two blocks shows where one ends.
  for (const e of events(shown).filter(e => !e.main)) { const a = minutes(e.from), b = minutes(e.to); arc(e.edit, a, Math.max(a + 2, b - 2), 'block', hue(e.area)); }
  const hover = over != null && freeAt(over) ? startOf(over) : null, from = at == null ? null : startOf(at);
  if (hover != null && hover !== from) arc('hover', hover, until(hover), 'hover');
  if (from != null) arc('pick', from, until(from), 'pick');
  for (const [key, c] of parts) if (!c.dataset.used) { c.remove(); parts.delete(key); }
  for (const key of ['hover', 'pick']) if (parts.has(key) && parts.get(key) !== inside('#ring g').lastChild && !(key === 'hover' && parts.has('pick'))) inside('#ring g').append(parts.get(key));
  const words = inside('#ring-say'), block = over == null ? null : events(shown).find(e => !e.main && minutes(e.from) <= over && minutes(e.to) > over);
  const [big, small] = block ? [`${block.from} to ${block.to}`, block.what || block.area] : hover != null ? [`${clock(hover)} to ${clock(until(hover))}`, 'Click to select'] : [span(tracked * 60), `of ${span(awake * 60)} awake`];
  words.firstChild.textContent = big;
  words.lastChild.textContent = small;
  inside('#slot-when').textContent = from == null ? end < LEAST ? 'The day starts now.' : 'All the time until now has a block.' : `${clock(from)} to ${clock(until(from))}, ${span((until(from) - from) * 60)}`;
  inside('#slot-add').disabled = from == null;
  inside('#slot-size').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', +b.value === size));
  inside('#no-sleep').hidden = !!slept(of(shown));
  inside('#slot-timer').hidden = shown !== day() || !!running();
}
// The areas that the person used most in the last weeks are in a row. The others are in a menu.
const ROW_OF = 4, USUAL = ['Work', 'Learning', 'People', 'Health', 'Rest'], WEEKS = 60;
function drawAreas() {
  const groups = areas(), every = [...groups.Areas, ...groups.Projects], used = new Map(), since = step(day(), -WEEKS);
  for (const k of all()) if (k >= since) for (const b of of(k).blocks || []) used.set(b.area, (used.get(b.area) || 0) + 1);
  // An area without an entry comes after all used areas, and the usual ones come first.
  const rank = a => (used.get(a) || 0) * 10 + (USUAL.includes(a) ? 1 : 0);
  if (!every.includes(area)) area = every.includes('Work') ? 'Work' : every[0];
  // An area from the menu takes the last place, so the row keeps its length.
  const top = [...every].sort((a, b) => rank(b) - rank(a)).slice(0, ROW_OF);
  if (!top.includes(area)) top[ROW_OF - 1] = area;
  const row = every.filter(a => top.includes(a)), rest = every.filter(a => !row.includes(a)), box = inside('#slot-areas'), key = JSON.stringify([row, rest]);
  if (box.dataset.key !== key) {
    box.dataset.key = key;
    box.replaceChildren(...row.map(a => { const b = el('button'); b.append(el('span', '', a)); b.type = 'button'; b.title = a; b.dataset.area = a; b.style.setProperty('--h', hue(a)); b.onclick = () => { area = a; drawAreas(); }; return b; }));
    if (rest.length) {
      const more = button('', 'ellipsis-vertical', '');
      more.type = 'button';
      more.id = 'more-areas';
      more.title = 'More areas';
      more.setAttribute('aria-label', 'More areas');
      more.setAttribute('aria-haspopup', 'menu');
      more.onclick = () => menu(more, { label: 'More areas', options: rest.map(a => ({ value: a, name: a, hint: groups.Projects.includes(a) ? 'Project' : '' })), onPick: a => { area = a; drawAreas(); what.focus(); } });
      box.append(more);
    }
  }
  box.querySelectorAll('[data-area]').forEach(b => b.setAttribute('aria-pressed', b.dataset.area === area));
}
// The minute below the pointer, or null when the pointer is not on the ring.
function minuteOf(e) {
  const b = inside('#ring svg').getBoundingClientRect(), x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2, far = Math.hypot(x, y) / b.width * 280;
  return far < R - 24 || far > R + 24 ? null : (Math.atan2(x, -y) / 2 / Math.PI + 1) % 1 * DAY;
}
// The start goes to the last quarter of an hour, or to the start of the free time.
function near(t) { const f = freeAt(t); return f ? Math.max(f[0], Math.floor(t / SNAP) * SNAP) : Math.floor(t); }
function startRing(toSleep) {
  const ring = inside('#ring');
  ring.onpointermove = e => { if (e.pointerType !== 'mouse') return; const t = minuteOf(e), v = t == null ? null : near(t); ring.classList.toggle('hit', v != null && (!!freeAt(v) || !!blockAt(v))); if (v !== over) { over = v; drawRing(); } };
  ring.onpointerleave = () => { over = null; drawRing(); };
  const blockAt = t => (of(shown).blocks || []).find(b => minutes(b.from) <= t && (b.to ? minutes(b.to) : hours(shown).end) > t);
  ring.onclick = e => {
    const t = minuteOf(e);
    if (t == null) return;
    const b = blockAt(t);
    if (b) edit(b.id);
    else if (freeAt(near(t))) take(near(t), e.pointerType === 'mouse');
  };
  inside('#slot-size').onclick = e => { const b = e.target.closest('button'); if (b) { size = +b.value; localStorage.chezMoiBlock = size; drawRing(); } };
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
    change(k, r => { (r.blocks ||= []).push({ id: id(), from: clock(from), to: clock(to), area: mine, what: text }); }).catch(x => { what.value = text; trouble(x); });
    what.focus({ preventScroll: true });
  };
  inside('#slot-timer').onclick = () => { const text = words(); if (text) start(text, used()).catch(trouble); };
  inside('#add-block').onclick = () => edit();
  inside('#add-sleep').onclick = toSleep;
}

/* The window for one block */
document.body.insertAdjacentHTML('beforeend', `<dialog id="block" class="dialog" aria-labelledby="block-title"><form id="block-form">
  <h2 id="block-title"></h2>
  <label class="field">What <input id="block-what" maxlength="120" autocomplete="off"></label>
  <label class="field">Area <select id="block-area"></select></label>
  <div class="pair"><label class="field">Start <input id="block-from" type="time" required></label><label class="field">End <input id="block-to" type="time"></label></div>
  <p id="block-say" role="alert" hidden></p>
  <div class="ends"><button type="button" id="block-drop" class="quiet">Remove</button><button type="button" id="block-no" class="quiet">Cancel</button><button id="block-save" class="solid">Save</button></div>
</form></dialog>`);
const win = $('#block');
let old = null, on = '';
function edit(block = '') {
  on = shown;
  old = (of(on).blocks || []).find(b => b.id === block) || null;
  const last = (of(on).blocks || []).filter(b => b.to).map(b => b.to).sort().at(-1), t = on === day() ? now() : '10:00';
  // A new block starts at the end of the last one.
  const from = old ? old.from : at != null ? clock(startOf(at)) : last && last < t ? last : clock(Math.max(0, minutes(t) - 60));
  $('#block-title').textContent = old ? 'Change the time block' : 'Add a time block';
  $('#block-what').value = old ? old.what || '' : what.value.trim();
  choices($('#block-area'), old?.area || localStorage.chezMoiArea || 'Work');
  $('#block-from').value = from;
  $('#block-to').value = old ? old.to === '24:00' ? '00:00' : old.to : at != null ? clock(until(startOf(at)) % DAY) : t > from ? t : '';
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
$('#block-form').onsubmit = e => {
  e.preventDefault();
  const from = $('#block-from').value, end = $('#block-to').value, to = end === '00:00' ? '24:00' : end, open = old && !old.to && !to, note = $('#block-say');
  const text = $('#block-what').value.trim(), bad = !text ? 'Write what you did.' : !from || !to && !open ? 'Write a start and an end.' : to && to <= from ? 'The end must be after the start. For work after midnight, add a second block to the next day.' : '';
  note.textContent = bad;
  note.hidden = !bad;
  if (bad) return;
  const set = { from, to, area: $('#block-area').value, what: text }, mine = old?.id;
  localStorage.chezMoiArea = set.area;
  if (!mine) what.value = '';
  win.close();
  change(on, r => {
    const b = mine && (r.blocks || []).find(b => b.id === mine);
    if (!b) return void (r.blocks ||= []).push({ id: id(), ...set });
    // The clock of the timer follows a new start.
    if (open && b.from !== from) b.at = Date.now() - Math.max(0, minutes(now()) - minutes(from)) * 60000;
    Object.assign(b, set);
    if (to) delete b.at;
  }).catch(trouble);
};

export function drawDay(k) {
  if (k !== shown) { shown = k; at = over = null; say.textContent = ''; }
  drawAreas();
  drawRing();
  drawGraph();
}
export { drawTimer };
// open: shows this part in the review. toSleep: shows the sleep of the same day.
export function startDay(open, toSleep) {
  startRing(toSleep);
  $('#timer-chip').onclick = open;
  setInterval(tick, 1000);
  // The free time and the open block grow each minute.
  setInterval(() => { if (shown === day() && dayBox.offsetParent && !document.hidden) { drawRing(); drawGraph(); } }, 60000);
}
