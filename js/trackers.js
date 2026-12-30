// Home for one day: the activities, the habit grid, and the stats. The review has the day manager. The grid selects the day.
import { arrive, FROM_RIGHT, OPEN, RISE } from '../core/arrive.js';
import { $, $$ } from '../core/dom.js';
import { onGoals } from '../core/goals.js';
import { day } from '../core/streak.js';
import { followNotes } from './daynotes.js';
import { freshen, load, onDays, setReading } from './days.js';
import { startDay } from './daylog.js';
import { drawHabits, startHabits } from './habits.js';
import { eatRecipe } from './food.js';
import { drawRecipes, readyRecipes, startRecipes } from './recipepage.js';
import { loadRecipes, onRecipes } from './recipes.js';
import { drawReview, openReview, startReview } from './review.js';
import { drawTimer } from './timer.js';
let shown = day(), today = day();
// Home arrives in parts, as the Library does. Each part starts when the page shows it for the first time.
// again: the person came back to Home from a different place, so all parts start again.
export function arriveHome(again = false) {
  if (again) arrive.again();
  const one = (part, e, delay, frames = RISE, duration) => { if (e?.checkVisibility()) arrive.play(part, e, frames, { delay, duration }); };
  one('hello', $('#top'), 0);
  one('setup', $('#setup'), 60);
  $$('#doing button').forEach((b, i) => one(`do ${i}`, b, 60 + i * 40));
  one('bar', $('#trackers>.bar'), 60);
  one('habits', $('#habits'), 120);
  one('cells', $('#cells'), 200, OPEN, 1100);
  one('stats', $('#stats'), 200, FROM_RIGHT);
  $$('#strip button').forEach((b, i) => one(`habit ${i}`, b, 260 + i * 45));
}
function draw() {
  drawHabits(shown);
  drawTimer();
  drawReview();
  drawRecipes();
  arriveHome();
}
const go = k => { shown = k > day() ? day() : k; draw(); };
// The reading time by day, from the files of the Library.
export function drawTrackers(seconds) {
  setReading(seconds);
  draw();
}
// Reads the days again, after a scan of the home folder.
export async function loadTrackers() {
  await load();
  await loadRecipes();
  await readyRecipes();
  // A link in a note of the Library opens its day.
  const k = sessionStorage.homeDay;
  delete sessionStorage.homeDay;
  if (k) { go(k); openReview(shown, 'day'); } else draw();
  followNotes().catch(console.warn).finally(freshen);
}
export function startTrackers(open, trouble) {
  $('#open-goals').onclick = open;
  startHabits(go);
  startReview(go);
  onDays(draw, trouble);
  onGoals(draw);
  startRecipes(eatRecipe);
  onRecipes(() => { drawReview(); drawRecipes(); });
  startDay(() => openReview(day(), 'day'));
  draw();
  // After midnight, the page shows the new day.
  setInterval(() => { if (today !== day()) { if (shown === today) shown = day(); today = day(); draw(); } }, 30000);
}
