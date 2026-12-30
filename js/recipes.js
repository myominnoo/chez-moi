// The recipes. Each recipe is one note in Notes / Recipes (js/notestore.js), with the servings and the energy in its lines at the top.
import { RECIPES } from '../core/written.js';
import { all, energy, of } from './days.js';
import { bare, noteStore } from './notestore.js';
import { NAMES, nutrients, safe } from './nutrition.js';
export const store = noteStore({
  dir: RECIPES,
  usual: 'New recipe',
  keys: ['recipe_id', 'servings', 'kcal', 'kcal_low', 'kcal_high', ...NAMES],
  fields(v) {
    const number = k => v[k] === undefined || bare(v[k]) === '' ? null : +bare(v[k]), low = number('kcal_low'), high = number('kcal_high'), best = number('kcal'), known = low != null && high != null && low >= 0 && high >= low;
    return { id: bare(v.recipe_id), servings: number('servings') > 0 ? number('servings') : 1, low: known ? low : null, high: known ? high : null, ...known && best != null && best >= low && best <= high && { best }, n: safe(Object.fromEntries(NAMES.map(k => [k, number(k)]))) };
  },
  lines: r => [`recipe_id: ${r.id}`, `servings: ${r.servings || 1}`, ...r.high != null ? [...r.best != null ? [`kcal: ${r.best}`] : [], `kcal_low: ${r.low}`, `kcal_high: ${r.high}`] : [], ...NAMES.filter(k => r.n?.[k] != null).map(k => `${k}: ${r.n[k]}`)],
});
export const recipes = store.list;
// A meal keeps the ID and the name. A recipe that a person wrote in Obsidian has no ID, so its name finds it.
export const recipeOf = r => r && (recipes().find(x => r.id && x.id === r.id) || recipes().find(x => x.name.toLowerCase() === r.name.toLowerCase())) || null;

/* One serving */
// How often a person ate a recipe: { n, last }.
export function eaten(r) {
  let n = 0, last = '';
  for (const k of all()) for (const m of of(k).meals || []) if (m.recipe && recipeOf(m.recipe) === r) { n++; last = k; }
  return { n, last };
}
// One serving as a food for a meal.
export const serving = r => ({ name: r.name, portion: '1 serving', low: r.low, high: r.high, ...r.best != null && { best: r.best }, ask: '', ...r.n && { n: r.n } });
// The energy and the nutrients of the full recipe, and of one serving. The full recipe has all digits, so a change of the servings loses nothing.
export const wholeOf = r => r.high == null ? null : { e: [r.low, r.high, r.best ?? (r.low + r.high) / 2].map(v => v * r.servings), best: r.best != null, n: r.n && Object.fromEntries(Object.entries(r.n).map(([k, v]) => [k, v * r.servings])) };
export const wholeFrom = items => { const e = energy(items); return e && { e, best: true, n: nutrients(items) }; };
export function perServing(whole, by) {
  if (!whole) return { low: null, high: null, best: null, n: null };
  const [low, high, best] = whole.e.map(v => Math.round(v / by));
  return { low, high, best: whole.best ? best : null, n: whole.n && safe(Object.fromEntries(Object.entries(whole.n).map(([k, v]) => [k, Math.round(v / by * 10) / 10]))) };
}
