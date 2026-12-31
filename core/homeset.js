// What Home shows: the shortcuts, the panels, and the habit rows, with their sequence. The person selects them in Settings, Home.
// The selection is in the settings of the home folder (prefs.js), so each browser that opens the folder shows the same Home.
import './window.js';
import { flip, icon } from '../lib/shared-ui/js/index.js';
import { $, el } from './dom.js';
import { tint } from './palette.js';
import * as prefs from './prefs.js';
// Each item: its icon, its name, a text, and 1 if it shows at the start.
export const GROUPS = {
  shortcuts: {
    read: ['book-open', 'Read', 'Choose a book', 1],
    note: ['notebook-pen', 'Write a note', 'New note', 1],
    journal: ['pencil', 'Journal', 'Write an entry', 1],
    exercise: ['dumbbell', 'Exercise', 'Add a workout', 1],
    diet: ['apple', 'Food', 'Add a meal', 1],
    day: ['clock', 'Day', 'Add a time block', 1],
    recipe: ['chef-hat', 'New recipe', 'Write a recipe'],
    job: ['briefcase', 'New application', 'Add it to Career'],
    add: ['plus', 'Add files', 'Files and books'],
    organize: ['wand-sparkles', 'Organize', 'Review files and duplicates'],
  },
  panels: {
    habits: ['target', 'Habits', 'The grid for the week or the month', 1],
    stats: ['history', 'Stats', 'The numbers of the week or the month', 1],
    blocks: ['clock', 'Time blocks of today', 'What you did today'],
    dates: ['briefcase', 'Next career dates', 'Deadlines and interviews in the next 14 days'],
    sort: ['inbox', 'Files to sort', 'The files that wait for a place'],
    notes: ['notebook-pen', 'Recent notes', 'The last notes that you changed'],
    list: ['library', 'Reading List', 'The books to read next'],
  },
  habits: {
    reading: ['book-open', 'Reading', '', 1],
    sleep: ['moon', 'Sleep', '', 1],
    exercise: ['dumbbell', 'Exercise', '', 1],
    weight: ['weight', 'Weight', '', 1],
    diet: ['apple', 'Food', '', 1],
    journal: ['notebook-pen', 'Journal', '', 1],
    day: ['clock', 'Day', '', 1],
  },
};
// order: the sequence of a group, if the person changed it. on: the switches that the person changed, for example { 'panels.sort': true }.
const clean = v => ({ order: { ...v?.order }, on: { ...v?.on } });
let set = clean(prefs.get('home', {}));
const hooks = [];
export const onHomeSet = fn => { hooks.push(fn); };
// An item of a new version comes at the end. An item that the app does not have now is not in the list.
export function sequence(group) {
  const all = Object.keys(GROUPS[group]), mine = [].concat(set.order[group] || []).filter((id, i, l) => all.includes(id) && l.indexOf(id) === i);
  return [...mine, ...all.filter(id => !mine.includes(id))];
}
const isOn = (group, id) => set.on[`${group}.${id}`] ?? !!GROUPS[group][id][3];
export const shown = group => sequence(group).filter(id => isOn(group, id));
function change(next) {
  set = clean(next);
  prefs.save('home', set);
  draw();
  hooks.forEach(fn => fn());
}
prefs.on('home', v => { set = clean(v); draw(); hooks.forEach(fn => fn()); });

/* The part in Settings */
const lists = {};
function build(group) {
  const ul = el('ul', 'pick-list'), rows = {}, now = () => [...ul.children].map(li => li.dataset.item);
  const save = () => { if (now().join() !== sequence(group).join()) change({ ...set, order: { ...set.order, [group]: now() } }); };
  // Puts the row at a place between the others, and they move with motion.
  const put = (li, at) => {
    const rest = [...ul.children].filter(x => x !== li), to = Math.max(0, Math.min(rest.length, at));
    if ([...ul.children].indexOf(li) !== to) flip(ul, 'item', () => ul.insertBefore(li, rest[to] || null));
  };
  for (const [id, [sign, name, about]] of Object.entries(GROUPS[group])) {
    const li = el('li'), grip = el('button', 'pick-grip'), text = el('span', 'pick-name', name), box = Object.assign(el('input', 'switch'), { type: 'checkbox' });
    li.dataset.item = id;
    grip.append(icon('grip-vertical'));
    grip.setAttribute('aria-label', `Move ${name}. Use the up and down arrow keys.`);
    grip.title = 'Drag, or use the arrow keys';
    grip.onkeydown = e => {
      const by = { ArrowUp: -1, ArrowDown: 1 }[e.key];
      if (!by) return;
      e.preventDefault();
      e.stopPropagation();
      put(li, now().indexOf(id) + by);
      grip.focus();
      save();
    };
    if (about) text.append(el('small', '', about));
    box.setAttribute('role', 'switch');
    box.setAttribute('aria-label', name);
    box.onchange = () => change({ ...set, on: { ...set.on, [`${group}.${id}`]: box.checked } });
    if (group === 'habits') tint(li, id);
    li.append(grip, icon(sign), text, box);
    rows[id] = { li, box };
  }
  ul.onpointerdown = e => {
    const li = e.target.closest('li');
    if (!li || e.button || e.target.closest('input')) return;
    const start = e.clientY;
    let held = false;
    ul.onpointermove = m => {
      if (!held && Math.abs(m.clientY - start) < 5) return;
      if (!held) { held = true; ul.setPointerCapture(m.pointerId); li.classList.add('held'); }
      const y = m.clientY - ul.getBoundingClientRect().top;
      put(li, [...ul.children].filter(x => x !== li && x.offsetTop + x.offsetHeight / 2 < y).length);
    };
    ul.onpointerup = ul.onpointercancel = () => {
      ul.onpointermove = ul.onpointerup = ul.onpointercancel = null;
      li.classList.remove('held');
      if (held) save();
    };
  };
  lists[group] = { ul, rows };
  $(`#home-${group}`).append(ul);
}
function draw() {
  for (const [group, { ul, rows }] of Object.entries(lists)) {
    const order = sequence(group);
    if (order.join() !== [...ul.children].map(li => li.dataset.item).join()) ul.append(...order.map(id => rows[id].li));
    for (const id of order) rows[id].box.checked = isOn(group, id);
  }
}
Object.keys(GROUPS).forEach(build);
draw();
$('#home-reset').onclick = () => change({});
