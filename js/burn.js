// The energy that the exercise of one day used. The AI estimates it from the types, the minutes, the sets, the weights, and the height.
import { complete, label } from '../core/ai.js';
import { el } from '../core/dom.js';
import { options, saveOptions } from '../core/options.js';
import { button, trouble } from '../core/ui.js';
import { ai } from './ai.js';
import { weightAt } from './body.js';
import { agreed, jsonOf, permit, unclear } from '../core/consent.js';
import { burned, change, kcal, of } from './days.js';
import { doneOf, MOVES, planOf, setsOf } from './exercise.js';
const SYSTEM = `You estimate the energy that a person uses during exercise, for an exercise diary. Use usual MET values, the body weight, the minutes, and the work. For kettlebell sets without a time, use about 40 seconds for each set of 10 repeats, and 60 seconds of rest.

Give the energy of all the exercise together, in kcal, as a range. The range must include what you do not know, such as the effort. If a weight is not known, use a wider range.
Answer only with JSON: {"low":0,"high":0}`;
const number = { type: 'integer', minimum: 0, maximum: 5000 }, SCHEMA = { type: 'object', properties: { low: number, high: number }, required: ['low', 'high'] }, WAIT = 3000;
// The exercise in words. The same words mean that the estimate is still correct.
const work = k => { const r = of(k), kg = weightAt(k); return [
  ...(r.exercise || []).map(e => `${e.type}, ${e.min} minutes`),
  ...setsOf(r) ? [`Kettlebell${options.bell ? ` of ${options.bell} kg` : ', weight not known'}: ${MOVES.filter(([id]) => doneOf(r, id)).map(([id, name]) => `${name} ${doneOf(r, id)} sets of ${planOf(r).reps}`).join(', ')}`] : [],
  ...r.exercise?.length || setsOf(r) ? [kg ? `Body weight: ${kg} kg` : 'Body weight: not known', ...options.height ? [`Height: ${options.height} cm`] : []] : [],
].join('\n'); };
// The height changes the energy only a little. Thus an estimate without the height is still correct.
const core = t => t?.replace(/\nHeight: .*/, '');
export function answer(said) {
  const r = jsonOf(said), [low, high] = [r?.low, r?.high].map(Number).sort((a, b) => a - b);
  if (r?.low == null || r?.high == null || !(low >= 0 && high <= 5000)) throw unclear();
  return { low: Math.round(low / 10) * 10, high: Math.round(high / 10) * 10 };
}
// Gives the view, and a function that draws it again.
export function burn(k) {
  const box = el('div', 'burn'), say = el('p', 'big'), note = el('p', 'soft'), go = button('Estimate with AI', 'sparkles'), row = el('div', 'pair');
  let job = null, timer, seen = core(work(k)), tried = '';
  for (const [key, name, most] of [['bell', 'Kettlebell, kg', 100]]) {
    const l = el('label', 'field', name), i = Object.assign(el('input'), { type: 'number', min: 1, max: most, step: .5, value: options[key] || '', placeholder: 'Optional' });
    i.dataset.burn = key;
    i.onchange = () => saveOptions({ [key]: i.validity.valid && +i.value > 0 ? +i.value : '' }).then(draw).catch(trouble);
    l.append(i);
    row.append(l);
  }
  async function estimate() {
    const m = ai.model, text = work(k);
    if (!m || !text || job) return;
    tried = core(text);
    if (!await permit(m, 'agreedBody', 'your exercise', 'your exercise of the day, your weight, your height, and the weight of the kettlebell. It gets no other data about your day.')) return;
    job = new AbortController();
    draw();
    try {
      const got = answer(await complete(m, [{ role: 'system', content: SYSTEM }, { role: 'user', content: text }], { signal: job.signal, schema: SCHEMA }));
      job.signal.throwIfAborted();
      // The words of the exercise show later if the person changed it after this estimate.
      await change(k, r => { r.burn = { ...got, by: label(m), of: text }; });
    } catch (e) { trouble(e); } finally { job = null; draw(); }
  }
  go.dataset.burn = 'go';
  go.onclick = () => job ? job.abort() : estimate().catch(trouble);
  function draw() {
    const r = of(k), text = work(k), e = burned(r), m = ai.model, old = e && core(r.burn.of) !== core(text);
    say.textContent = !text ? 'No exercise yet' : e ? kcal(e) : 'No estimate';
    note.textContent = job ? `${label(m)} estimates the energy…` : !text ? 'The energy shows here after an exercise.' : old ? 'The exercise or your weight changed after this estimate.' : e ? `Energy used, estimated by ${r.burn.by}.` : m ? 'The AI can estimate the energy that you used.' : 'Select an AI in Settings for an estimate.';
    go.hidden = !m || !text || !!e && !old && !job;
    go.lastChild.textContent = job ? 'Stop' : e ? 'Estimate again' : 'Estimate with AI';
    // After the first yes, a change starts a new estimate. The app waits until the person stops.
    if (core(text) !== seen) {
      seen = core(text);
      clearTimeout(timer);
      if (m && text && agreed(m, 'agreedBody')) timer = setTimeout(() => { const now = core(work(k)); if (box.isConnected && now && now !== tried && now !== core(of(k).burn?.of)) estimate().catch(trouble); }, WAIT);
    }
  }
  box.append(el('h4', '', 'Energy used'), say, note, go, row);
  return { box, draw };
}
