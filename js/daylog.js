// The day manager: a timer, time blocks, and a graph like a Git tree. The day is the main line, each area is a branch, and each block is a commit.
import { icon, toast } from '../lib/shared-ui/js/index.js';
import { $, el } from '../core/dom.js';
import { CATALOG, options } from '../core/catalog.js';
import { day, span, step } from '../core/streak.js';
import { button, trouble } from '../core/ui.js';
import { FULL, setsOf } from './exercise.js';
import { change, clock, length, minutes, of, all, readingOf, slept } from './days.js';
import { home } from './home.js';
const ROW = 56, LANE = 20, LEFT = 14, REST = 'Rest', NS = 'http://www.w3.org/2000/svg';
let shown = day();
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
function drawTimer() {
  const box = $('#timer'), on = running();
  box.hidden = shown !== day() && !on;
  const state = on ? on.b.id : 'off';
  if (box.dataset.state === state) return tick();
  box.dataset.state = state;
  if (on) {
    const face = el('b', 'clock'), text = el('span', 'say', on.b.what || on.b.area), b = button('Stop', 'square', 'solid');
    if (on.b.what) text.append(el('small', '', on.b.area));
    text.style.setProperty('--h', hue(on.b.area));
    b.type = 'button';
    b.id = 'timer-stop';
    b.onclick = () => stop().catch(trouble);
    face.setAttribute('role', 'timer');
    box.replaceChildren(face, text, b);
  } else {
    const what = Object.assign(el('input'), { id: 'timer-what', placeholder: 'What is your task now?', maxLength: 120, autocomplete: 'off' }), area = Object.assign(el('select'), { id: 'timer-area' }), b = button('Start', 'play', 'solid');
    what.setAttribute('aria-label', 'What is your task now?');
    area.setAttribute('aria-label', 'Area');
    choices(area, localStorage.chezMoiArea || 'Work');
    b.type = 'submit';
    box.replaceChildren(what, area, b);
  }
  tick();
}
function tick() {
  const on = running(), face = $('#timer .clock');
  if (!on || !face) return;
  const s = Math.max(0, Math.floor((Date.now() - (on.b.at || Date.now())) / 1000)), two = n => String(n).padStart(2, '0');
  face.textContent = `${s >= 3600 ? `${Math.floor(s / 3600)}:` : ''}${s >= 3600 ? two(Math.floor(s / 60) % 60) : Math.floor(s / 60)}:${two(s % 60)}`;
}

/* The graph */
// All events of one day. Only the blocks can change here. The others come from the trackers.
export function events(k) {
  const r = of(k), out = (r.blocks || []).map(b => ({ ...b, open: !b.to, to: b.to || (k === day() ? now() : '24:00'), edit: b.id }));
  for (const e of r.exercise || []) if (e.at) out.push({ from: clock(Math.max(0, minutes(e.at) - e.min)), to: e.at, area: 'Health', what: e.type });
  if (slept(r)) out.push({ main: true, from: r.sleep.to, to: r.sleep.to, what: 'Got up', total: slept(r) * 60 });
  out.sort((a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to));
  // The app knows only the total for these, so they have no time on the line.
  for (const e of r.exercise || []) if (!e.at) out.push({ area: 'Health', what: e.type, total: e.min * 60 });
  if (setsOf(r)) out.push({ area: 'Health', what: 'Kettlebell', note: `${setsOf(r)} of ${FULL} sets` });
  if (readingOf(k)) out.push({ area: 'Reading', what: 'Books in the Library', total: readingOf(k) });
  return out;
}
const shape = (name, set) => { const e = document.createElementNS(NS, name); for (const [k, v] of Object.entries(set)) e.setAttribute(k, v); return e; };
function graph(list) {
  const lanes = [...new Set(list.filter(e => !e.main).map(e => e.area))], x = e => e.main ? LEFT : LEFT + LANE * (lanes.indexOf(e.area) + 1), y = i => i * ROW + ROW / 2;
  const width = LEFT * 2 + LANE * lanes.length, svg = shape('svg', { width, height: list.length * ROW, viewBox: `0 0 ${width} ${list.length * ROW}`, 'aria-hidden': 'true' });
  svg.append(shape('path', { d: `M${LEFT} 0V${list.length * ROW}`, class: 'main' }));
  const marks = [];
  list.forEach((e, i) => {
    if (e.main) return void marks.push(shape('circle', { cx: LEFT, cy: y(i), r: 6, class: 'main' }));
    // The branch continues while other blocks start before its end.
    let last = i;
    while (e.from && list[last + 1]?.from && list[last + 1].from < e.to) last++;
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
const seconds = e => e.note ? 0 : e.total ?? length(e) * 60;
// The time of each area, the longest first.
export function sums(list) {
  const by = new Map(), box = el('p', 'sums');
  for (const e of list) if (!e.main && seconds(e)) by.set(e.area, (by.get(e.area) || 0) + seconds(e));
  box.append(...[...by].sort((a, b) => b[1] - a[1]).map(([area, s]) => { const t = el('span', '', `${area} ${span(s)}`); t.style.setProperty('--h', hue(area)); return t; }));
  return box;
}
function drawGraph() {
  const list = events(shown), box = $('#graph'), rows = el('ol');
  if (!list.length) return void box.replaceChildren(el('p', 'note', 'This day has no time blocks. Start the timer, or add a block.'));
  for (const e of list) {
    const li = el('li'), b = el(e.edit ? 'button' : 'div', 'event'), s = seconds(e), text = el('span', 'say', e.main ? e.what : e.what || e.area);
    b.style.setProperty('--h', hue(e.area || ''));
    text.append(el('small', '', e.main ? `Sleep: ${span(s)}` : `${e.what ? `${e.area}, ` : ''}${e.note || (e.open ? 'the timer is on' : span(s))}`));
    b.append(el('time', '', !e.from ? 'Total' : e.main ? e.from : `${e.from}\n${e.open ? 'now' : e.to}`), text);
    if (e.edit) { b.type = 'button'; b.dataset.block = e.edit; b.title = 'Change this block'; b.onclick = () => edit(e.edit); b.append(icon('pencil')); }
    li.append(b);
    rows.append(li);
  }
  const tree = el('div', 'tree');
  tree.append(graph(list), rows);
  box.replaceChildren(sums(list), tree);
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
let at = null, on = '';
export function edit(block = '') {
  on = shown;
  at = (of(on).blocks || []).find(b => b.id === block) || null;
  const last = (of(on).blocks || []).filter(b => b.to).map(b => b.to).sort().at(-1), t = on === day() ? now() : '10:00';
  // A new block starts at the end of the last one.
  const from = at ? at.from : last && last < t ? last : clock(Math.max(0, minutes(t) - 60));
  $('#block-title').textContent = at ? 'Change the time block' : 'Add a time block';
  $('#block-what').value = at?.what || '';
  choices($('#block-area'), at?.area || localStorage.chezMoiArea || 'Work');
  $('#block-from').value = from;
  $('#block-to').value = at ? at.to === '24:00' ? '00:00' : at.to : t > from ? t : '';
  $('#block-drop').hidden = !at;
  $('#block-say').hidden = true;
  win.showModal();
  $('#block-what').focus();
}
$('#block-no').onclick = () => win.close();
win.onclick = e => { if (e.target === win) win.close(); };
$('#block-drop').onclick = () => {
  const gone = { ...at }, k = on;
  win.close();
  change(k, r => { r.blocks = r.blocks.filter(b => b.id !== gone.id); })
    .then(() => toast('The time block is removed.', { label: 'Undo', run: () => change(k, r => { (r.blocks ||= []).push(gone); }).catch(trouble) })).catch(trouble);
};
$('#block-form').onsubmit = e => {
  e.preventDefault();
  const from = $('#block-from').value, end = $('#block-to').value, to = end === '00:00' ? '24:00' : end, open = at && !at.to && !to, say = $('#block-say');
  const bad = !from || !to && !open ? 'Write a start and an end.' : to && to <= from ? 'The end must be after the start. For work after midnight, add a second block to the next day.' : '';
  say.textContent = bad;
  say.hidden = !bad;
  if (bad) return;
  const set = { from, to, area: $('#block-area').value, what: $('#block-what').value.trim() }, old = at?.id;
  localStorage.chezMoiArea = set.area;
  win.close();
  change(on, r => {
    const b = old && (r.blocks || []).find(b => b.id === old);
    if (!b) return void (r.blocks ||= []).push({ id: id(), ...set });
    // The clock of the timer follows a new start.
    if (open && b.from !== from) b.at = Date.now() - Math.max(0, minutes(now()) - minutes(from)) * 60000;
    Object.assign(b, set);
    if (to) delete b.at;
  }).catch(trouble);
};

export function drawDay(k) {
  shown = k;
  drawTimer();
  drawGraph();
}
export function startDay() {
  $('#timer').onsubmit = e => {
    e.preventDefault();
    const area = $('#timer-area').value;
    localStorage.chezMoiArea = area;
    start($('#timer-what').value.trim(), area).catch(trouble);
  };
  $('#add-block').onclick = () => edit();
  setInterval(tick, 1000);
  // The open block grows each minute.
  setInterval(() => { if (running() && shown === day() && !document.hidden) drawGraph(); }, 60000);
}
