// The trackers on the home page. Reading works, and its data comes from the Library. The others are plans, so they have no buttons.
import { icon } from '../lib/shared-ui/js/index.js';
import { $, el } from '../core/dom.js';
import { goals, onGoals, setGoals } from '../core/goals.js';
import { todayCard } from '../core/today.js';
import { button } from '../core/ui.js';
const PLANS = [
  ['moon', 'Sleep', 'Hours of sleep, and the time you go to bed'],
  ['dumbbell', 'Exercise', 'Minutes of movement, and the type'],
  ['apple', 'Diet', 'Meals, fruit and vegetables, and water'],
  ['notebook-pen', 'Journal', 'One thing I am grateful for, one meaningful moment, and one lesson learned'],
];
let read = {}, openGoals = () => {};
export function drawTrackers(seconds = read) {
  read = seconds;
  if (goals.on) {
    const { card, set } = todayCard(read, goals, openGoals);
    // On Home, this button is beside the name of the tracker.
    set.remove();
    return $('#reading-today').replaceChildren(card);
  }
  const off = el('div', 'today'), on = button('Turn on', 'clock');
  on.onclick = () => setGoals({ on: true });
  off.append(el('p', 'soft', 'The app does not count your reading time.'), on);
  $('#reading-today').replaceChildren(off);
}
export function startTrackers(open) {
  openGoals = open;
  $('#open-goals').onclick = open;
  $('#plans').replaceChildren(...PLANS.map(([sign, name, about]) => {
    const li = el('li', 'plan'), text = el('span'), head = el('b', '', name);
    head.append(el('i', 'tag', 'Planned'));
    text.append(head, el('small', '', about));
    li.append(icon(sign), text);
    return li;
  }));
  onGoals(() => drawTrackers());
  drawTrackers();
}
