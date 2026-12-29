// The weight of each day in the Exercise tab. It is in the record of the day.
// The height is in the settings of this browser. The tab shows it, and Settings changes it.
import { el } from '../core/dom.js';
import { options } from '../core/options.js';
import { date, step } from '../core/streak.js';
import { trouble } from '../core/ui.js';
import { all, before, change, kilos, of } from './days.js';
const DAYS = 90, SPACE = .5, SVG = 'http://www.w3.org/2000/svg';
const has = d => of(d).weight > 0, short = k => date(k).toLocaleDateString([], { month: 'short', day: 'numeric' });
// The weight on this day: its own entry, or the last one before it. The old setting is for the days before the first entry.
export const weightAt = k => of(k).weight || of(before(k, has) || k).weight || +options.weight || 0;
export const bmi = (kg, cm) => kg && cm ? (kg / (cm / 100) ** 2).toFixed(1) : '';

// The line of the last entries. The pointer shows the nearest one.
function chart(list) {
  const box = el('div', 'curve'), field = el('div', 'curve-field'), line = document.createElementNS(SVG, 'svg'), path = document.createElementNS(SVG, 'path'), dot = el('i'), tip = el('small', 'curve-tip');
  const kg = list.map(d => of(d).weight), low = Math.min(...kg) - SPACE, high = Math.max(...kg) + SPACE, first = date(list[0]), whole = date(list.at(-1)) - first;
  const at = list.map((d, i) => [(date(d) - first) / whole * 100, (high - kg[i]) / (high - low) * 100]);
  const show = i => { dot.style.left = tip.style.left = `${at[i][0]}%`; dot.style.top = tip.style.top = `${at[i][1]}%`; tip.textContent = `${kilos(kg[i])}, ${short(list[i])}`; tip.classList.toggle('end', at[i][0] > 50); tip.classList.toggle('under', at[i][1] < 40); };
  const rest = () => { show(list.length - 1); tip.hidden = true; };
  line.setAttribute('viewBox', '0 0 100 100');
  line.setAttribute('preserveAspectRatio', 'none');
  path.setAttribute('d', `M${at.map(p => p.map(n => n.toFixed(2)).join(' ')).join('L')}`);
  line.append(path);
  field.append(line, dot, tip);
  field.onpointermove = field.onpointerdown = e => {
    const b = field.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * 100;
    show(at.reduce((n, p, i) => Math.abs(p[0] - x) < Math.abs(at[n][0] - x) ? i : n, 0));
    tip.hidden = false;
  };
  field.onpointerleave = rest;
  rest();
  const scale = el('div', 'curve-scale'), dates = el('div', 'curve-dates');
  scale.append(el('small', '', high.toFixed(1)), el('small', '', low.toFixed(1)));
  dates.append(el('small', '', short(list[0])), el('small', '', short(list.at(-1))));
  box.setAttribute('role', 'img');
  box.setAttribute('aria-label', `Weight from ${short(list[0])} to ${short(list.at(-1))}: ${list.length} entries, from ${kilos(kg[0])} to ${kilos(kg.at(-1))}. The lowest is ${kilos(Math.min(...kg))}, and the highest is ${kilos(Math.max(...kg))}.`);
  box.append(scale, field, dates);
  return box;
}
// A new height in Settings shows immediately.
let again = () => {};
document.addEventListener('height', () => again());
// Gives the view, and a function that draws it again.
export function body(k) {
  const box = el('section', 'stack body'), head = el('div', 'sleep-head'), big = el('b'), note = el('p', 'soft'), row = el('div', 'pair'), place = el('div'), tall = el('button', 'link tall'), size = el('div', 'field', 'Height'), field = el('label', 'field', 'Weight on this day, kg');
  const face = Object.assign(el('input'), { type: 'number', inputMode: 'decimal', min: 20, max: 400, step: .1 });
  face.dataset.body = 'weight';
  // A number that is not possible stays in the field, and the app does not save it.
  face.onchange = () => { if (face.reportValidity()) change(k, r => { if (face.value) r.weight = +face.value; else delete r.weight; }).then(draw).catch(trouble); };
  field.append(face);
  tall.dataset.body = 'height';
  tall.title = 'Change the height in Settings';
  tall.onclick = () => document.dispatchEvent(new Event('set-height'));
  size.append(tall);
  row.append(field, size);
  let seen = '';
  function draw() {
    const now = of(k).weight, old = before(k, has), last = old && of(old).weight, index = bmi(weightAt(k), options.height), by = now && last ? Math.round((now - last) * 10) / 10 : 0;
    big.textContent = now ? kilos(now) : 'No entry';
    note.textContent = [now ? !last ? 'This is the first entry' : by ? `${kilos(Math.abs(by))} ${by > 0 ? 'more' : 'less'} than on ${short(old)}` : `The same as on ${short(old)}` : last ? `The last entry is ${kilos(last)} on ${short(old)}` : 'Write your weight. You do not have to write it each day', index && `Body mass index (BMI): ${index}`].filter(Boolean).join('. ') + '.';
    if (face !== document.activeElement) face.value = now || '';
    face.placeholder = weightAt(k) || '';
    tall.textContent = options.height ? `${options.height} cm` : 'Add it in Settings';
    const from = step(k, -DAYS), list = all().filter(d => d > from && d <= k && has(d)), key = list.map(d => `${d} ${of(d).weight}`).join();
    if (key !== seen) { seen = key; place.replaceChildren(...list.length > 1 ? [chart(list)] : []); }
    place.hidden = list.length < 2;
  }
  box.id = 'weight';
  head.append(el('h3', '', 'Weight'), big);
  box.append(head, note, row, place);
  again = draw;
  return { box, draw };
}
