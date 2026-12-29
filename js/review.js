// The review of one day in four tabs: the day with the sleep, exercise, food, and the journal. Each change is saved immediately.
import { tint } from '../core/palette.js';
import { calm, glide, GLIDE } from '../lib/shared-ui/js/index.js';
import { $, $$, el, icon as u } from '../core/dom.js';
import { day, step, wording } from '../core/streak.js';
import { some, TRACKERS } from './days.js';
import { dayBox, drawDay, enterDay } from './daylog.js';
import { food } from './food.js';
import { journal } from './journal.js';
import { workout } from './workout.js';
const TABS = ['day', 'exercise', 'diet', 'journal'].map(id => [id, TRACKERS[id].name, TRACKERS[id].sign]);
document.body.insertAdjacentHTML('beforeend', `<dialog id="review" class="dialog" aria-labelledby="review-title">
  <header><h2 id="review-title" tabindex="-1" autofocus></h2><small id="review-count" role="status"></small>
    <button id="review-now" class="quiet" data-keys="T" title="Show today (T)">Today</button><button id="review-back" data-keys="[" aria-label="The day before" title="The day before">${u('chevron-left')}</button><button id="review-next" data-keys="]" aria-label="The next day" title="The next day">${u('chevron-right')}</button><button id="review-close" data-keys="Esc" aria-label="Close" title="Close">${u('x')}</button></header>
  <div class="tabs" id="review-tabs" role="tablist" aria-label="Parts of the review">${TABS.map(([id, name, sign]) => `<button type="button" role="tab" id="tab-${id}" data-keys="${TABS.findIndex(t => t[0] === id) + 1}" data-tab="${id}" aria-controls="review-body">${u(sign)}<span>${name}</span><i></i></button>`).join('')}</div>
  <div id="review-body" role="tabpanel"></div></dialog>`);
const win = $('#review');
const long = wording({ weekday: 'long', month: 'long', day: 'numeric' });
let shown = day(), update = [], tab = 'day', pick = () => {};

function part(id) {
  const box = el('section', 'part');
  box.dataset.habit = id;
  return box;
}

function draw() {
  update.forEach(f => f());
  drawDay(shown);
  // The sleep in this review is the night before this day.
  const has = TABS.map(([id]) => id).filter(id => some(id, shown) || id === 'day' && some('sleep', step(shown, -1)) || id === 'exercise' && some('weight', shown));
  $$('#review-tabs button').forEach(b => { tint(b, b.dataset.tab); const is = has.includes(b.dataset.tab); b.classList.toggle('has', is); b.querySelector('i').title = is ? 'This part has an entry' : ''; });
  $('#review-count').textContent = `${has.length} of ${TABS.length} parts have an entry`;
}
// The sleep is in the Day tab, and the weight is in the Exercise tab.
const INSIDE = { sleep: 'day', weight: 'exercise' };
// The parts of a tab come in one after the other, from the side of the new tab. The distance is less than the space at the side,
// so the page does not become wider.
function slide(box, way) {
  if (calm() || !win.open) return;
  const far = innerWidth < 700 ? 14 : 28;
  [...box.children].filter(e => e.offsetParent).forEach((e, i) => e.animate({ opacity: [0, 1], transform: [way ? `translateX(${way * far}px)` : 'translateY(16px)', 'none'] }, { duration: 560, delay: i * 60, easing: GLIDE, fill: 'backwards' }));
}
// way: 1 comes from the right, -1 from the left, and 0 from below.
function show(part, focus, way) {
  const ids = TABS.map(([id]) => id), was = tab, id = tab = INSIDE[part] || part;
  $$('#review-tabs button').forEach(b => { const on = b.dataset.tab === id; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; if (on && focus) b.focus(); });
  $$('#review .part').forEach(p => { p.hidden = p.dataset.habit !== id; });
  slide($(`#review .part[data-habit=${id}]`), way ?? Math.sign(ids.indexOf(id) - ids.indexOf(was)));
  if (id === 'day') enterDay();
  $('#review-body').setAttribute('aria-labelledby', `tab-${id}`);
  $('#review-body').scrollTop = 0;
  if (INSIDE[part]) $(`#${part}`).scrollIntoView({ block: 'nearest' });
}
// Shows a different day. The title gets the focus, so the keys of the review continue to operate.
function turn(k) { document.activeElement?.blur(); $('#review-title').focus({ preventScroll: true }); const way = k > shown ? 1 : -1; shown = k; build(way); pick(k); }
// Builds the parts for a different day. For the same day, only the numbers change, so the text of the person stays.
function build(way = 0) {
  $('#review-title').textContent = `Review ${shown === day() ? 'today' : long(shown)}`;
  $('#review-next').disabled = $('#review-now').disabled = shown >= day();
  const [sport, meal, diary] = ['exercise', 'diet', 'journal'].map(part);
  update = [workout(sport, shown), food(meal, shown), journal(diary, shown, turn)];
  $('#review-body').replaceChildren(dayBox, sport, meal, diary);
  draw();
  show(tab, false, way);
}
export function openReview(k, id = 'day') {
  shown = k;
  tab = id;
  build();
  // The motion of the ring starts when the window is open.
  if (!win.open) { win.showModal(); show(id); }
}
export const drawReview = () => { if (win.open) draw(); };
export function startReview(go) {
  pick = go;
  const tabs = $('#review-tabs');
  glide(tabs, '[aria-selected=true]');
  tabs.onclick = e => { const b = e.target.closest('button'); if (b) show(b.dataset.tab); };
  tabs.onkeydown = e => {
    const ids = TABS.map(([id]) => id), n = ids.length, i = { ArrowRight: ids.indexOf(tab) + 1, ArrowLeft: ids.indexOf(tab) - 1, Home: 0, End: n - 1 }[e.key];
    if (i == null) return;
    e.preventDefault();
    show(ids[(i + n) % n], true);
  };
  $('#review-back').onclick = () => turn(step(shown, -1));
  $('#review-next').onclick = () => turn(step(shown, 1));
  $('#review-now').onclick = () => turn(day());
  $('#review-close').onclick = () => win.close();
  // The keys of the review: 1 to 4 for the tabs, the brackets for the day, and T for today.
  win.onkeydown = e => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || /^(input|textarea|select)$/.test(e.target.localName)) return;
    const id = TABS[+e.key - 1]?.[0], b = { '[': '#review-back', ']': '#review-next', t: '#review-now' }[e.key];
    if (id) show(id, true); else if (b) $(b).click(); else return;
    e.preventDefault();
  };
  win.onclick = e => { if (e.target === win) win.close(); };
}
