// Home for one day: the habit grid and the reading tracker. The review has the day manager. The grid selects the day.
import { $, el } from '../core/dom.js';
import { goals, onGoals, setGoals } from '../core/goals.js';
import { day } from '../core/streak.js';
import { todayCard } from '../core/today.js';
import { button } from '../core/ui.js';
import { load, onDays, setReading } from './days.js';
import { drawTimer, startDay } from './daylog.js';
import { drawHabits, startHabits } from './habits.js';
import { drawReview, openReview, showPart, startReview } from './review.js';
let read = {}, openGoals = () => {}, shown = day(), today = day();
function reading() {
  if (goals.on) {
    const { card, set } = todayCard(read, goals, openGoals, shown);
    // On Home, this button is beside the name of the grid.
    set.remove();
    return $('#reading-today').replaceChildren(card);
  }
  const off = el('div', 'today'), on = button('Turn on', 'clock');
  on.onclick = () => setGoals({ on: true });
  off.append(el('p', 'soft', 'The app does not count your reading time.'), on);
  $('#reading-today').replaceChildren(off);
}
function draw() {
  reading();
  drawHabits(shown);
  drawTimer();
  drawReview();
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
  draw();
}
export function startTrackers(open, trouble) {
  openGoals = open;
  $('#open-goals').onclick = open;
  startHabits(go);
  startReview(go);
  onDays(draw, trouble);
  onGoals(draw);
  startDay(() => openReview(day(), 'day'), () => showPart('sleep'));
  draw();
  // After midnight, the page shows the new day.
  setInterval(() => { if (today !== day()) { if (shown === today) shown = day(); today = day(); draw(); } }, 30000);
}
