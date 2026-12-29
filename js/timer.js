// The timer of the day. A block without an end is the timer, so it is the same in all windows.
import { toast } from '../lib/shared-ui/js/index.js';
import { $, $$, el } from '../core/dom.js';
import { day, step } from '../core/streak.js';
import { button, trouble } from '../core/ui.js';
import { all, change, clock, minutes, newId, now, of } from './days.js';
// The Day tab puts this element below its ring.
export const timerBox = Object.assign(el('div'), { id: 'timer', hidden: true });
export function running() {
  for (const k of all().slice(-14).reverse()) { const b = (of(k).blocks || []).find(b => !b.to); if (b) return { k, b }; }
  return null;
}
export async function startTimer(what, area) {
  await stop();
  await change(day(), r => { (r.blocks ||= []).push({ id: newId(), from: now(), to: '', area, what, at: Date.now() }); });
}
async function stop() {
  const on = running();
  if (!on) return;
  const today = day(), end = now(), b = on.b;
  // A block ends at midnight, and the time after it goes to the next day.
  await change(on.k, r => { const x = r.blocks.find(x => x.id === b.id); if (x) { x.to = on.k !== today ? '24:00' : end > x.from ? end : clock(minutes(x.from) + 1); delete x.at; } });
  if (on.k === step(today, -1) && end > '00:00') await change(today, r => { (r.blocks ||= []).push({ id: newId(), from: '00:00', to: end, area: b.area, what: b.what }); });
  if (on.k !== today) toast('The timer started before today. Examine its end.');
}
// The timer in the Day tab, and a small copy of it on Home.
export function drawTimer() {
  const on = running(), box = timerBox, chip = $('#timer-chip');
  box.hidden = chip.hidden = !on;
  const state = on ? `${on.b.id} ${on.b.what} ${on.b.area}` : '';
  if (box.dataset.state !== state && on) for (const where of [box, chip]) {
    const face = el('b', 'clock'), text = el('span', 'say', on.b.what || on.b.area), b = button('Stop', 'square', where === box ? 'solid' : '');
    if (where === box && on.b.what) text.append(el('small', '', on.b.area));
    b.dataset.stop = '';
    b.onclick = e => { e.stopPropagation(); stop().catch(trouble); };
    face.setAttribute('role', 'timer');
    if (where === box) { box.replaceChildren(face, text, b); continue; }
    const open = el('button');
    open.title = 'Show the day';
    open.append(face, text);
    chip.replaceChildren(open, b);
  }
  box.dataset.state = state;
  tick();
}
export function tick() {
  const on = running();
  if (!on) return;
  const s = Math.max(0, Math.floor((Date.now() - (on.b.at || Date.now())) / 1000)), two = n => String(n).padStart(2, '0');
  for (const face of [timerBox, $('#timer-chip')].flatMap(e => $$('.clock', e))) face.textContent = `${s >= 3600 ? `${Math.floor(s / 3600)}:` : ''}${s >= 3600 ? two(Math.floor(s / 60) % 60) : Math.floor(s / 60)}:${two(s % 60)}`;
}
