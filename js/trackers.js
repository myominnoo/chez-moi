// Home for one day: the habit grid and the reading tracker. The review has the day manager. The grid selects the day.
import { arrive, FROM_RIGHT, OPEN, RISE } from '../core/arrive.js';
import { $, $$, el } from '../core/dom.js';
import { goals, onGoals, setGoals } from '../core/goals.js';
import { day } from '../core/streak.js';
import { todayCard } from '../core/today.js';
import { button } from '../core/ui.js';
import { load, onDays, setReading } from './days.js';
import { startDay } from './daylog.js';
import { drawHabits, startHabits } from './habits.js';
import { loadRecipes, onRecipes } from './recipes.js';
import { drawReview, openReview, showPart, startReview } from './review.js';
import { drawTimer } from './timer.js';
let read = {}, openGoals = () => {}, shown = day(), today = day(), share = 0, was = 0, turn = 0;
function reading() {
  if (goals.on) {
    const now = todayCard(read, goals, openGoals, shown), { card, set } = now;
    // The ring moves from its last value to its new value.
    if (now.share !== share) { was = share; share = now.share; turn++; }
    // On Home, this button is beside the name of the grid.
    set.remove();
    const to = el('a', 'to-library');
    to.href = 'library/';
    to.title = 'Open the Library';
    to.append(card);
    return $('#reading-today').replaceChildren(to);
  }
  const off = el('div', 'today'), on = button('Turn on', 'clock');
  on.onclick = () => setGoals({ on: true });
  off.append(el('p', 'soft', 'The app does not count your reading time.'), on);
  $('#reading-today').replaceChildren(off);
}
// Home arrives in parts, as the Library does. Each part starts when the page shows it for the first time.
// again: the person came back to Home from a different place, so all parts start again.
export function arriveHome(again = false) {
  if (again) { arrive.again(); was = turn = 0; }
  const one = (part, e, delay, frames = RISE, duration) => { if (e?.checkVisibility()) arrive.play(part, e, frames, { delay, duration }); };
  one('hello', $('#top'), 0);
  one('setup', $('#setup'), 60);
  one('later', $('#later'), 60);
  one('bar', $('#trackers>.bar'), 60);
  one('habits', $('#habits'), 120);
  one('cells', $('#cells'), 200, OPEN, 1100);
  one('stats', $('#stats'), 200, FROM_RIGHT);
  $$('#strip button').forEach((b, i) => one(`habit ${i}`, b, 260 + i * 45));
  one('reading', $('#habit-row+.bar'), 320);
  one('today', $('#reading-today'), 380);
  one('now', $('#now'), 440, FROM_RIGHT);
  one('line', $('#now .line i'), 600, { transform: ['scaleX(0)', 'none'] }, 900);
  const first = turn < 2;
  if (share) one(`ring ${turn}`, $('#reading-today .dial circle+circle'), first ? 480 : 0, { strokeDashoffset: [100 - was * 100, 100 - share * 100] }, first ? 1100 : 700);
}
function draw() {
  reading();
  drawHabits(shown);
  drawTimer();
  drawReview();
  arriveHome();
}
const go = k => { shown = k > day() ? day() : k; draw(); };
// The reading time by day, from the files of the Library.
export function drawTrackers(seconds) {
  read = seconds;
  setReading(seconds);
  draw();
}
// Reads the days again, after a scan of the home folder.
export async function loadTrackers() {
  await load();
  await loadRecipes();
  draw();
}
export function startTrackers(open, trouble) {
  openGoals = open;
  $('#open-goals').onclick = open;
  startHabits(go);
  startReview(go);
  onDays(draw, trouble);
  onGoals(draw);
  onRecipes(drawReview);
  startDay(() => openReview(day(), 'day'), () => showPart('sleep'));
  draw();
  // After midnight, the page shows the new day.
  setInterval(() => { if (today !== day()) { if (shown === today) shown = day(); today = day(); draw(); } }, 30000);
}
