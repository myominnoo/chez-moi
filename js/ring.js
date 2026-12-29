// A ring of 24 hours that looks solid. The Day tab uses it for the blocks and for the sleep.
// Each part is a circle with one dash, so its place and its length change with motion. The ring is turned back a little, so the
// circle is an ellipse, and a filter draws the side below it. The place of the pointer uses the same numbers, so it stays exact.
import { el } from '../core/dom.js';
export const DAY = 1440;
const NS = 'http://www.w3.org/2000/svg', W = 280, H = 262, CX = 140, CY = 121, R = 104, TILT = .88, WIDE = 38;
const TURN = `translate(${CX} ${CY}) scale(1 ${TILT}) rotate(-90)`;
// The side has some thin layers, so its edge is smooth.
const SIDE = [1.5, 3, 4.5, 6, 7.5, 9, 10.5, 12];
let made = 0;
const shape = (name, set) => { const e = document.createElementNS(NS, name); for (const [k, v] of Object.entries(set)) e.setAttribute(k, v); return e; };
// The place of a minute in the picture. r: the distance from the center.
export const spot = (t, r = R) => { const a = t / DAY * 2 * Math.PI; return [CX + r * Math.sin(a), CY - r * TILT * Math.cos(a)]; };
// The place of a minute in the window.
export function pointOf(svg, t) {
  const b = svg.getBoundingClientRect(), [x, y] = spot(t);
  return { clientX: b.left + x / W * b.width, clientY: b.top + y / H * b.height };
}
// label: the name for a screen reader. knobs: handles as [id, name].
export function ring({ label = '', knobs = [] } = {}) {
  const box = el('div', 'ring-24'), n = ++made, parts = new Map(), from = new Map();
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}"${label ? ` role="group" aria-label="${label}"` : ' aria-hidden="true"'}><defs>
    <filter id="ring-side-${n}" filterUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}" color-interpolation-filters="sRGB">
      <feColorMatrix in="SourceGraphic" type="matrix" values=".66 0 0 0 0 0 .66 0 0 0 0 0 .66 0 0 0 0 0 1 0" result="side"/>
      ${SIDE.map(y => `<feOffset in="side" dy="${y}" result="s${y}"/>`).join('')}
      <feMerge>${SIDE.toReversed().map(y => `<feMergeNode in="s${y}"/>`).join('')}<feMergeNode in="SourceGraphic"/></feMerge></filter>
    <linearGradient id="ring-light-${n}" gradientUnits="userSpaceOnUse" x1="${R}" y1="${-R}" x2="${-R}" y2="${R}"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".2"/></linearGradient></defs>
    <g filter="url(#ring-side-${n})"><g class="top" transform="${TURN}"></g></g>
    <g class="light" transform="${TURN}"><circle r="${R}" stroke="url(#ring-light-${n})" stroke-width="${WIDE}"/><circle r="${R + WIDE / 2 - 1}" stroke="#fff" stroke-opacity=".45"/><circle r="${R - WIDE / 2 + 1}" stroke="#000" stroke-opacity=".12"/></g>
    ${Array.from({ length: 24 }, (_, i) => { const [x, y] = spot(i * 60, R - WIDE / 2 - (i % 6 ? 6 : 5)), [a, b] = spot(i * 60, R - WIDE / 2 - (i % 6 ? 9 : 10)); return `<path class="tick" d="M${x.toFixed(1)} ${y.toFixed(1)}L${a.toFixed(1)} ${b.toFixed(1)}"/>`; }).join('')}
    ${[0, 6, 12, 18].map(h => { const [x, y] = spot(h * 60, R - WIDE / 2 - 20); return `<text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}">${String(h).padStart(2, '0')}</text>`; }).join('')}
    ${knobs.map(([id, name]) => `<circle class="knob" data-knob="${id}" r="10" tabindex="0" role="slider" aria-label="${name}" aria-valuemin="0" aria-valuemax="${DAY - 5}"><title>${name}</title></circle>`).join('')}</svg><div class="ring-say"><b></b><small></small></div>`;
  const svg = box.firstChild, top = svg.querySelector('.top'), say = box.lastChild;
  const dash = (c, a, length) => { c.style.strokeDasharray = `${length} ${DAY - length}`; c.style.strokeDashoffset = -a; };
  // A new part starts with no length, so it grows.
  const grow = list => { if (list.length) { for (const [c, a] of list) dash(c, a, 0); top.getBoundingClientRect(); } };
  let last = [];
  const self = {
    box, svg,
    knob: id => svg.querySelector(`[data-knob=${id}]`),
    part: key => parts.get(key),
    // list: { key, from, to, kind, hue }. The last parts are above the others. An end before the start is on the next day.
    set(list) {
      const keys = new Set(list.map(p => p.key)), fresh = [];
      for (const [key, c] of parts) if (!keys.has(key)) { c.remove(); parts.delete(key); from.delete(key); }
      list = list.map((p, i) => {
        let c = parts.get(p.key), a = p.from;
        // The offset goes to the nearest equal value, so a part that crosses midnight does not turn all the way back.
        if (c) a += DAY * Math.round((from.get(p.key) - a) / DAY);
        else {
          c = shape('circle', { r: R, pathLength: DAY, 'stroke-width': WIDE });
          parts.set(p.key, c);
          top.insertBefore(c, top.children[i] || null);
          fresh.push([c, a]);
        }
        from.set(p.key, a);
        c.setAttribute('class', p.kind);
        c.dataset.key = p.key;
        if (p.hue != null) c.style.setProperty('--h', p.hue); else c.style.removeProperty('--h');
        return { c, a, length: Math.min(DAY, p.to - p.from + (p.to < p.from ? DAY : 0)) };
      });
      last = list;
      grow(fresh);
      for (const { c, a, length } of list) dash(c, a, length);
    },
    // All parts grow again when the tab opens.
    enter() { grow(last.map(({ c, a }) => [c, a])); for (const { c, a, length } of last) dash(c, a, length); },
    say(big, small) { say.firstChild.textContent = big; say.lastChild.textContent = small; },
    // During a drag, the ring follows the pointer with no delay.
    hold(on) { box.classList.toggle('held', on); },
    // The minute below the pointer. It is null when the pointer is not on the ring, unless `all` is true.
    at(e, all = false) {
      const b = svg.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * W - CX, y = ((e.clientY - b.top) / b.height * H - CY) / TILT, far = Math.hypot(x, y);
      return !all && (far < R - WIDE / 2 - 4 || far > R + WIDE / 2 + 12) ? null : (Math.atan2(x, -y) / 2 / Math.PI + 1) % 1 * DAY;
    },
    // A handle is at the outer edge, so it does not cover a block.
    move(id, t) { const c = self.knob(id), [x, y] = spot(t, R + WIDE / 2); c.setAttribute('cx', x.toFixed(2)); c.setAttribute('cy', y.toFixed(2)); return c; },
  };
  return self;
}
