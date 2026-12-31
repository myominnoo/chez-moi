// Home for one day: the shortcuts and the panels. The review has the day manager. The grid selects the day.
import { arrive, FROM_RIGHT, OPEN, RISE } from '../core/arrive.js';
import { toast } from '../lib/shared-ui/js/index.js';
import { $, $$, el } from '../core/dom.js';
import { button, once, trouble } from '../core/ui.js';
import { onGoals } from '../core/goals.js';
import { onHomeSet } from '../core/homeset.js';
import { day } from '../core/streak.js';
import { followNotes } from './daynotes.js';
import { accept, freshen, load, onDays, problems, repair, setReading } from './days.js';
import { startDay } from './daylog.js';
import { drawHabits, startHabits } from './habits.js';
import { drawDoing } from './doing.js';
import { eatRecipe } from './food.js';
import { drawPanels, readRecent } from './panels.js';
import { careerPage, startCareer } from './careerpage.js';
import { store as career } from './career.js';
import { recipePage, startRecipes } from './recipepage.js';
import { store as recipes } from './recipes.js';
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
  one('bar', $('#habit-bar'), 60);
  one('habits', $('#habits'), 120);
  one('cells', $('#cells'), 200, OPEN, 1100);
  one('stats', $('#stats'), 200, FROM_RIGHT);
  $$('.few-panel').forEach((e, i) => one(`panel ${e.dataset.panel}`, e, 200 + i * 45));
  $$('#strip button').forEach((b, i) => one(`habit ${i}`, b, 260 + i * 45));
}
// The days that have a problem in their notes. The person selects what to do, and until then the app changes nothing.
function drawLost() {
  const list = [...problems()].sort(([a], [b]) => a.localeCompare(b)), box = $('#days-lost'), saved = list.filter(([, l]) => l.rec).length, names = list.map(([k]) => k), face = list.map(([k, l]) => k + l.why + !!l.rec).join();
  box.hidden = !list.length;
  if (box.hidden || box.dataset.face === face) return void (box.hidden && delete box.dataset.face);
  box.dataset.face = face;
  const act = (name, sign, fn, done) => { const b = button(name, sign); b.onclick = once(async () => { try { await fn(); toast(done); } catch (e) { trouble(e); } }); return b; };
  box.replaceChildren(el('p', '', `${list.length === 1 ? `The note of ${names[0]} does` : `${list.length} notes in the Journal do`} not have the correct data of the day. A different app possibly changed, moved, or removed ${list.length === 1 ? 'it' : 'them'}.${list.length > 1 ? ` The days are ${list.length > 5 ? `${names.slice(0, 5).join(', ')}, and ${list.length - 5} more` : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`}.` : ''} ${saved === list.length ? 'The app has a good copy of the data.' : saved ? `The app has a good copy for ${saved} of them.` : 'The app has no copy of the data.'}`),
    ...saved ? [act('Put the data back', 'undo-2', repair, 'The data is in the notes again.')] : [],
    act('Continue without the data', 'x', accept, 'A copy of each damaged note is in 99 Archive › Notes › Journal.'));
}
function draw() {
  drawLost();
  drawPanels();
  drawHabits(shown);
  drawTimer();
  drawReview();
  recipePage.draw();
  careerPage.draw();
  arriveHome();
}
const go = k => { shown = k > day() ? day() : k; draw(); };
// The reading time by day, from the files of the Library.
export function drawTrackers(seconds) {
  setReading(seconds);
  draw();
}
// Reads the days again, after a scan of the home folder.
// ready: the end of the work that reads the Library.
export async function loadTrackers(ready) {
  await load(ready);
  await Promise.all([recipes.load(), career.load()]);
  // A link in a note of the Library opens its day.
  const k = sessionStorage.homeDay;
  delete sessionStorage.homeDay;
  if (k) { go(k); openReview(shown, 'day'); } else draw();
  // Home does not wait for the other pages.
  await recipePage.ready();
  await careerPage.ready();
  readRecent().catch(console.warn);
  followNotes().catch(console.warn).then(freshen).catch(console.warn);
}
export function startTrackers(open, trouble, rescan) {
  $('#open-goals').onclick = open;
  startHabits(go);
  startReview(go);
  onDays(draw, trouble);
  onGoals(draw);
  onHomeSet(() => { drawDoing(); draw(); readRecent().catch(trouble); });
  startRecipes(eatRecipe);
  recipes.onChange(() => { drawReview(); recipePage.draw(); });
  career.onChange(() => { careerPage.draw(); drawPanels(); });
  startCareer(rescan);
  startDay(() => openReview(day(), 'day'));
  draw();
  // After midnight, the page shows the new day.
  setInterval(() => { if (today !== day()) { if (shown === today) shown = day(); today = day(); draw(); } }, 30000);
}
