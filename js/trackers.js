// The trackers on Home, for one day: reading, the four cards, the calendar, and the day manager. The arrows select a different day.
import { $, el } from '../core/dom.js';
import { goals, onGoals, setGoals } from '../core/goals.js';
import { date, day, step } from '../core/streak.js';
import { todayCard } from '../core/today.js';
import { button } from '../core/ui.js';
import { load, onDays, setReading } from './days.js';
import { drawDay, startDay } from './daylog.js';
import { again, drawHabits, onPick, toggleCalendar } from './habits.js';
let read = {}, openGoals = () => {}, shown = day(), today = day();
function reading() {
  if (goals.on) {
    const { card, set } = todayCard(read, goals, openGoals, shown);
    // On Home, this button is beside the name of the tracker.
    set.remove();
    return $('#reading-today').replaceChildren(card);
  }
  const off = el('div', 'today'), on = button('Turn on', 'clock');
  on.onclick = () => setGoals({ on: true });
  off.append(el('p', 'soft', 'The app does not count your reading time.'), on);
  $('#reading-today').replaceChildren(off);
}
function draw() {
  $('#day-now').textContent = shown === day() ? 'Today' : date(shown).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
  $('#day-next').disabled = shown >= day();
  reading();
  drawHabits(shown);
  drawDay(shown);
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
  again();
}
export function startTrackers(open, trouble) {
  openGoals = open;
  $('#open-goals').onclick = open;
  $('#day-back').onclick = () => go(step(shown, -1));
  $('#day-next').onclick = () => go(step(shown, 1));
  $('#day-now').onclick = () => go(day());
  $('#open-calendar').onclick = () => toggleCalendar();
  onPick(go);
  onDays(draw, trouble);
  onGoals(draw);
  startDay();
  draw();
  // After midnight, the page shows the new day.
  setInterval(() => { if (today !== day()) { if (shown === today) shown = day(); today = day(); draw(); } }, 30000);
}
