// The review of one day in four tabs: the day with the sleep, exercise, food, and the journal. Each change is saved immediately.
import { glide } from '../lib/shared-ui/js/index.js';
import { $, $$, el, icon as u } from '../core/dom.js';
import { date, day, step } from '../core/streak.js';
import { some, TRACKERS } from './days.js';
import { dayBox, drawDay, enterDay } from './daylog.js';
import { food } from './food.js';
import { journal } from './journal.js';
import { workout } from './workout.js';
const TABS = ['day', 'exercise', 'diet', 'journal'].map(id => [id, TRACKERS[id].name, TRACKERS[id].sign]);
document.body.insertAdjacentHTML('beforeend', `<dialog id="review" class="dialog" aria-labelledby="review-title">
  <header><h2 id="review-title" tabindex="-1" autofocus></h2><small id="review-count" role="status"></small>
    <button id="review-back" aria-label="The day before" title="The day before">${u('chevron-left')}</button><button id="review-next" aria-label="The next day" title="The next day">${u('chevron-right')}</button><button id="review-close" aria-label="Close" title="Close">${u('x')}</button></header>
  <div class="tabs" id="review-tabs" role="tablist" aria-label="Parts of the review">${TABS.map(([id, name, sign]) => `<button type="button" role="tab" id="tab-${id}" data-tab="${id}" aria-controls="review-body">${u(sign)}<span>${name}</span><i></i></button>`).join('')}</div>
  <div id="review-body" role="tabpanel"></div></dialog>`);
const win = $('#review');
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
  $$('#review-tabs button').forEach(b => { const is = has.includes(b.dataset.tab); b.classList.toggle('has', is); b.querySelector('i').title = is ? 'This part has an entry' : ''; });
  $('#review-count').textContent = `${has.length} of ${TABS.length} parts have an entry`;
}
// The sleep is in the Day tab, and the weight is in the Exercise tab.
const INSIDE = { sleep: 'day', weight: 'exercise' };
function show(part, focus) {
  const id = tab = INSIDE[part] || part;
  $$('#review-tabs button').forEach(b => { const on = b.dataset.tab === id; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; if (on && focus) b.focus(); });
  $$('#review .part').forEach(p => { p.hidden = p.dataset.habit !== id; });
  if (id === 'day') enterDay();
  $('#review-body').setAttribute('aria-labelledby', `tab-${id}`);
  $('#review-body').scrollTop = 0;
  if (INSIDE[part]) $(`#${part}`).scrollIntoView({ block: 'nearest' });
}
// Shows a different day.
function turn(k) { document.activeElement?.blur(); shown = k; build(); pick(k); }
// Builds the parts for a different day. For the same day, only the numbers change, so the text of the person stays.
function build() {
  $('#review-title').textContent = `Review ${shown === day() ? 'today' : date(shown).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}`;
  $('#review-next').disabled = shown >= day();
  const [sport, meal, diary] = ['exercise', 'diet', 'journal'].map(part);
  update = [workout(sport, shown), food(meal, shown), journal(diary, shown, turn)];
  $('#review-body').replaceChildren(dayBox, sport, meal, diary);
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
  $('#review-close').onclick = () => win.close();
  win.onclick = e => { if (e.target === win) win.close(); };
}
