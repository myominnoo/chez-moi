// The page Recipes (js/desk.js): the servings, the energy of one serving, and a button that adds one serving to today.
import { toast } from '../lib/shared-ui/js/index.js';
import { label, sees } from '../core/ai.js';
import { count, el } from '../core/dom.js';
import { wording } from '../core/streak.js';
import { button, counter, face, once, trouble } from '../core/ui.js';
import { ai } from './ai.js';
import { kcal, rangeOf } from './days.js';
import { desk } from './desk.js';
import { analyse, macros, permitFood } from './nutrition.js';
import { eaten, perServing, recipes, store, wholeFrom, wholeOf } from './recipes.js';
const MOST = 100, short = wording({ month: 'short', day: 'numeric' });
let eat = async () => {}, job = null;

const portions = counter('Servings', 'One serving fewer', 'One serving more'), add = button('Add to today', 'plus', 'solid'), ask = button('', 'sparkles');
const energy = el('section', 'desk-part recipe-energy'), bar = el('div', 'bar'), head = el('h3', '', 'One serving'), told = el('p'), values = el('div'), times = el('p', 'soft');
portions.row.id = 'recipe-servings';
Object.assign(add, { id: 'recipe-eat' });
Object.assign(ask, { id: 'recipe-ask' });
Object.assign(head, { id: 'recipe-one' });
Object.assign(told, { id: 'recipe-energy', role: 'status' });
Object.assign(values, { id: 'recipe-macros' });
Object.assign(times, { id: 'recipe-eaten' });
energy.setAttribute('aria-labelledby', 'recipe-one');
bar.append(head, ask);
energy.append(bar, told, values, times);

const page = desk({
  id: 'recipe', page: 'recipes', one: 'recipe', many: 'recipes', title: 'Recipes', store,
  text: 'Ingredients and steps', hint: 'Write the ingredients and the steps.', start: { body: '## Ingredients\n\n- \n\n## Steps\n\n1. ' },
  empty: { head: 'You have no recipes yet', text: 'Select New recipe, or link a meal in Food to a new recipe.' },
  acts: [add], facts: [portions.row], parts: [energy],
  fill(c, r) { c.r.servings = r.servings; c.whole = wholeOf(r); c.asked = r.body.trim(); },
  now: c => perServing(c.whole, c.r.servings),
  close() { job?.abort(); job = null; },
  draw(c, body) {
    const m = ai.model, one = perServing(c.whole, c.r.servings), known = one.high != null, stale = known && c.asked !== body, range = known && rangeOf([one.low, one.high]), n = c.r.servings, ate = eaten(recipes().find(r => r.path === c.path));
    portions.n.textContent = n;
    portions.down.disabled = n <= 1;
    portions.up.disabled = n >= MOST;
    told.textContent = job ? `${label(m)} estimates the recipe…` : known ? `${kcal([one.low, one.high, one.best ?? undefined])}${range ? `, probably ${range}` : ''}${stale ? '. The text changed after this estimate.' : ''}` : m ? 'No estimate. Write the ingredients with their amounts first.' : 'Select an AI in Settings to estimate the energy.';
    values.replaceChildren(...one.n && !job ? [macros(one.n)] : []);
    times.textContent = ate.n ? `Eaten ${count(ate.n, 'time')}, last on ${short(ate.last)}` : 'Not eaten yet';
    ask.hidden = !m;
    ask.disabled = !job && !body;
    face(ask, job ? 'square' : 'sparkles', job ? 'Stop' : known ? 'Estimate again' : 'Estimate');
  },
});
for (const [b, by] of [[portions.down, -1], [portions.up, 1]]) b.onclick = () => { const { r } = page.now; r.servings = Math.max(1, Math.min(MOST, Math.round(r.servings) + by)); page.facts(); page.touch(); };
async function estimate() {
  const m = ai.model, c = page.now, body = page.text(), by = c.r.servings;
  if (!await permitFood(m, sees(m)) || page.now !== c) return;
  const mine = job = new AbortController();
  page.facts();
  try {
    const { items } = await analyse(m, `This is a full recipe for ${by} servings. List the ingredients with the amounts for the full recipe, and do not divide them.\n\n${c.name}\n${body.slice(0, 6000)}`, mine.signal);
    if (job !== mine) return;
    c.whole = wholeFrom(items);
    c.asked = body;
    page.touch();
  } catch (e) { trouble(e); } finally { if (job === mine) { job = null; page.facts(); } }
}
ask.onclick = () => job ? job.abort() : estimate().catch(trouble);
add.onclick = once(async () => {
  await page.flush();
  const r = recipes().find(x => x.path === page.now.path);
  await eat(r);
  page.facts();
  toast(`One serving of “${r.name}” is in today.`);
});
export { page as recipePage };
export const openRecipe = page.go;
// put(recipe) puts one serving in today.
export function startRecipes(put) { eat = put; }
