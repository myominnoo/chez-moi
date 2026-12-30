// The line between two parts of a page. A drag changes the width of the part at its left, the arrow keys also change it,
// and a double click fits the longest name. frame.css has the look.
import { el } from './dom.js';
const STEP = 20;
// part: the element at the left. box: the element that has all the parts. least, most: the limits of the width.
// put(width, keep): sets the width. keep is false during a drag. names(): the elements that have the names.
export function grip({ part, box, label, least, most, width, put, names }) {
  const g = el('div', 'grip'), set = (w, keep = true) => {
    w = Math.round(Math.max(least, Math.min(most, w)));
    g.setAttribute('aria-valuenow', w);
    put(w, keep);
  };
  for (const [k, v] of Object.entries({ role: 'separator', 'aria-orientation': 'vertical', 'aria-label': label, 'aria-valuemin': least, 'aria-valuemax': most })) g.setAttribute(k, v);
  g.tabIndex = 0;
  g.title = 'Drag to change the width. Double-click to fit the names';
  set(width, false);
  g.onpointerdown = e => {
    if (e.button) return;
    e.preventDefault();
    const x = e.clientX, was = part.offsetWidth;
    g.setPointerCapture(e.pointerId);
    box.classList.add('sizing');
    g.onpointermove = m => set(was + m.clientX - x, false);
    g.onpointerup = g.onpointercancel = () => { g.onpointermove = g.onpointerup = g.onpointercancel = null; box.classList.remove('sizing'); set(part.offsetWidth); };
  };
  g.ondblclick = () => set(part.offsetWidth + fit(names()));
  g.onkeydown = e => { const by = { ArrowLeft: -STEP, ArrowRight: STEP }[e.key]; if (by) { e.preventDefault(); e.stopPropagation(); set(part.offsetWidth + by); } };
  return g;
}
// The change of the width that gives the longest name its exact space.
function fit(names) {
  const r = document.createRange(), room = names.map(s => { r.selectNodeContents(s); return s.clientWidth - r.getBoundingClientRect().width; });
  return room.length ? -Math.floor(Math.min(...room)) + 2 : 0;
}
