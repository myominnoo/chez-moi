// The recipes. Each recipe is one note in the folder Recipes (33) of Resources, so Obsidian and the columns show it also.
// The app reads and writes only its own lines at the top of the note. All other text is from the person.
import { icon, toast } from '../lib/shared-ui/js/index.js';
import { label, sees } from '../core/ai.js';
import { options as catalog } from '../core/catalog.js';
import { dirAt, dirOf, find, free, join, stemOf, write } from '../core/disk.js';
import { $, count, el } from '../core/dom.js';
import { noteLink } from '../core/obsidian.js';
import { date } from '../core/streak.js';
import { button, trouble } from '../core/ui.js';
import { ai } from './ai.js';
import { all, energy, kcal, of } from './days.js';
import { home, relocate } from './home.js';
import { analyse, macros, NAMES, nutrients, permitFood, safe } from './nutrition.js';
import { clean } from './para.js';
const MOST = 1000;
let list = [], changed = () => {};
export const recipes = () => list;
export const onRecipes = fn => { changed = fn; };
export const folder = () => join(home.dirs.resources, catalog(home.subs).find(o => o.code === '33').sub);
// A meal keeps the ID and the name. A recipe that a person wrote in Obsidian has no ID, so its name finds it.
export const recipeOf = r => r && (list.find(x => r.id && x.id === r.id) || list.find(x => x.name.toLowerCase() === r.name.toLowerCase())) || null;

/* The note */
const KEYS = ['recipe_id', 'servings', 'links', 'kcal_low', 'kcal_high', ...NAMES], HEAD = /^---\r?\n([\s\S]*?)\r?\n?---(?:\r?\n|$)/;
export const web = text => { try { const u = new URL(text.trim()); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch { return ''; } };
// Obsidian can write a list on one line, or with one line for each item.
function values(head) {
  const out = {};
  let key = '';
  for (const line of head.split(/\r?\n/)) {
    const m = line.match(/^([\w-]+):\s*(.*)$/), item = line.match(/^\s*-\s+(.*)$/);
    if (m) { key = m[1]; out[key] = m[2].trim(); }
    else if (item && key) out[key] = [...Array.isArray(out[key]) ? out[key] : [], item[1]];
  }
  return out;
}
const bare = v => String(v ?? '').trim().replace(/^(["'])(.*)\1$/, '$2');
export function parse(text) {
  const m = text.match(HEAD), v = values(m?.[1] || ''), number = k => v[k] === undefined || bare(v[k]) === '' ? null : +bare(v[k]);
  const links = Array.isArray(v.links) ? v.links.map(bare) : (v.links || '').match(/https?:\/\/[^\s"',\]]+/g) || [], low = number('kcal_low'), high = number('kcal_high');
  return { id: bare(v.recipe_id), servings: number('servings') > 0 ? number('servings') : 1, links: links.map(web).filter(Boolean), ...low >= 0 && high >= low && low != null && high != null ? { low, high } : { low: null, high: null }, n: safe(Object.fromEntries(NAMES.map(k => [k, number(k)]))), head: m?.[1] || '', body: m ? text.slice(m[0].length).replace(/^\r?\n/, '') : text };
}
export function compose(old, r) {
  const keep = [];
  let mine = false;
  // Other lines at the top, such as the tags of the person, stay.
  for (const line of (old || '').split(/\r?\n/)) {
    const key = line.match(/^([\w-]+):/)?.[1];
    if (key) mine = KEYS.includes(key);
    if (!mine && line.trim()) keep.push(line);
  }
  const set = [`recipe_id: ${r.id}`, `servings: ${r.servings}`, ...r.links.length ? ['links:', ...r.links.map(l => `  - ${JSON.stringify(l)}`)] : [], ...r.high != null ? [`kcal_low: ${r.low}`, `kcal_high: ${r.high}`] : [], ...NAMES.filter(k => r.n?.[k] != null).map(k => `${k}: ${r.n[k]}`)];
  return `---\n${[...keep, ...set].join('\n')}\n---\n\n${r.body.trim()}\n`;
}
export async function loadRecipes() {
  const next = [];
  if (home.open && home.dirs.resources) try {
    for await (const h of (await dirAt(home.handle, folder())).values()) {
      if (h.kind !== 'file' || !/^[^.].*\.md$/i.test(h.name) || next.length >= MOST) continue;
      const text = await (await h.getFile()).text();
      next.push({ ...parse(text), text, name: stemOf(h.name), path: join(folder(), h.name) });
    }
  } catch (e) { if (e.name !== 'NotFoundError') throw e; }
  list = next.sort((a, b) => a.name.localeCompare(b.name));
  changed();
}
async function save(old, r) {
  const name = clean(r.name);
  if (!name) throw new Error('Write the name of the recipe.');
  let path = old?.path;
  if (old) {
    const h = await find(home.handle, old.path), now = h && await (await h.getFile()).text();
    if (now !== old.text) { await loadRecipes(); throw new Error('A different app changed this recipe. Open it again, and then change it.'); }
  } else path = await free(home.handle, join(folder(), `${name}.md`));
  await write(home.handle, path, compose(old?.head, r));
  if (old && name !== old.name) path = (await relocate(path, dirOf(path), `${name}.md`))?.to || path;
  await loadRecipes();
  return list.find(x => x.path === path);
}

/* How often a person ate a recipe */
export function eatenOf(r) {
  let n = 0, last = '';
  for (const k of all()) for (const m of of(k).meals || []) if (m.recipe && (m.recipe.id ? m.recipe.id === r.id : m.recipe.name.toLowerCase() === r.name.toLowerCase())) { n++; if (k > last) last = k; }
  return { n, last };
}
// One serving as a food for a meal.
export const serving = r => ({ name: r.name, portion: '1 serving', low: r.low, high: r.high, ask: '', ...r.n && { n: r.n } });

/* The window for one recipe */
document.body.insertAdjacentHTML('beforeend', `<dialog id="recipe" class="dialog" aria-labelledby="recipe-title"><form id="recipe-form" novalidate>
  <h2 id="recipe-title"></h2>
  <div class="recipe-top"><label class="field">Name <input id="recipe-name" maxlength="100" autocomplete="off"></label><label class="field">Servings <input id="recipe-servings" type="number" min="1" max="100" step="1"></label></div>
  <label class="field">Links to web pages or YouTube, one on each line <textarea id="recipe-links" rows="2" placeholder="https://"></textarea></label><p id="recipe-open"></p>
  <label class="field">Ingredients and steps <textarea id="recipe-body" rows="10"></textarea></label>
  <section class="recipe-energy"><div class="bar"><h3>One serving</h3><button type="button" class="quiet" id="recipe-ask"></button></div><p id="recipe-energy"></p><div id="recipe-macros"></div></section>
  <p id="recipe-say" role="alert"></p>
  <div class="ends"><a class="quiet" id="recipe-note" hidden>Open in Obsidian</a><button type="button" class="quiet" id="recipe-no">Cancel</button><button class="solid">Save</button></div>
</form></dialog>`);
const win = $('#recipe');
let old = null, made = null, job = null, done = () => {}, asked = '';
const linksOf = () => $('#recipe-links').value.split(/\s+/).filter(Boolean);
const servings = () => Math.max(1, Math.min(100, Math.round(+$('#recipe-servings').value) || 1));
const name = url => new URL(url).hostname.replace(/^www\./, '');
export function linkTo(url) { const a = el('a', 'web', name(url)); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.title = url; a.prepend(icon(/(^|\.)(youtube\.com|youtu\.be)$/.test(name(url)) ? 'play' : 'external-link')); return a; }
function draw() {
  const m = ai.model, body = $('#recipe-body').value.trim(), stale = made?.n && asked && asked !== `${servings()} ${body}`;
  $('#recipe-open').replaceChildren(...linksOf().map(web).filter(Boolean).map(linkTo));
  $('#recipe-energy').textContent = job ? `${label(m)} estimates the recipe…` : made?.high != null ? `${kcal([made.low, made.high])}${stale ? '. The recipe changed after this estimate.' : ''}` : m ? 'No estimate. Write the ingredients with their amounts first.' : 'Select an AI in Settings for an estimate.';
  $('#recipe-macros').replaceChildren(...made?.n && !job ? [macros(made.n)] : []);
  const b = $('#recipe-ask');
  b.hidden = !m;
  b.disabled = !job && !body;
  b.replaceChildren(icon(job ? 'square' : 'sparkles'), job ? 'Stop' : made?.high != null ? 'Estimate again' : 'Estimate');
}
// The energy and the nutrients of a full list, for one serving.
export function perServing(items, by) {
  const e = energy(items), n = nutrients(items), part = v => Math.round(v / by * 10) / 10;
  return { low: e ? Math.round(e[0] / by) : null, high: e ? Math.round(e[1] / by) : null, n: n && safe(Object.fromEntries(Object.entries(n).map(([k, v]) => [k, part(v)]))) };
}
async function estimate() {
  const m = ai.model, body = $('#recipe-body').value.trim(), by = servings();
  if (!await permitFood(m, sees(m)) || !win.open) return;
  const mine = job = new AbortController();
  draw();
  try {
    const { items } = await analyse(m, `This is a full recipe for ${by} servings. List the ingredients with the amounts for the full recipe, and do not divide them.\n\n${$('#recipe-name').value}\n${body.slice(0, 6000)}`, mine.signal);
    if (job !== mine) return;
    made = perServing(items, by);
    asked = `${by} ${body}`;
  } catch (e) { trouble(e); } finally { if (job === mine) { job = null; draw(); } }
}
// r: a recipe, or the start of a new one. after(recipe) runs when the person saves it.
export function openRecipe(r = {}, after = () => {}) {
  old = r.path ? r : null;
  made = { low: r.low ?? null, high: r.high ?? null, n: r.n || null };
  done = after;
  $('#recipe-title').textContent = old ? 'Recipe' : 'New recipe';
  $('#recipe-name').value = r.name || '';
  $('#recipe-servings').value = r.servings || 1;
  $('#recipe-links').value = (r.links || []).join('\n');
  $('#recipe-body').value = r.body ?? '## Ingredients\n\n- \n\n## Steps\n\n1. ';
  $('#recipe-say').textContent = '';
  asked = `${servings()} ${$('#recipe-body').value.trim()}`;
  const note = old && noteLink(old.path);
  $('#recipe-note').hidden = !note;
  if (note) $('#recipe-note').href = note;
  draw();
  win.showModal();
  if (!old) $('#recipe-name').focus();
}
$('#recipe-ask').onclick = () => job ? job.abort() : estimate().catch(trouble);
$('#recipe-no').onclick = () => win.close();
win.addEventListener('close', () => { job?.abort(); job = null; });
$('#recipe-form').oninput = () => { $('#recipe-say').textContent = ''; draw(); };
$('#recipe-form').onsubmit = async e => {
  e.preventDefault();
  const bad = linksOf().find(l => !web(l)), b = e.submitter;
  if (!clean($('#recipe-name').value) || bad) { $('#recipe-say').textContent = bad ? `“${bad.slice(0, 60)}” is not a web link. Start it with https://` : 'Write the name of the recipe.'; return; }
  if (b) b.disabled = true;
  try {
    const got = await save(old, { id: old?.id || crypto.randomUUID().slice(0, 8), name: $('#recipe-name').value, servings: servings(), links: linksOf().map(web), body: $('#recipe-body').value, ...made });
    win.close();
    toast(`The recipe is in ${dirOf(got.path).split('/').join(' › ')}.`);
    await done(got);
  } catch (x) { $('#recipe-say').textContent = x.message; console.warn(x); } finally { if (b) b.disabled = false; }
};

/* The list in the Food tab */
// add(recipe) puts one serving in the day.
export function recipePanel(add) {
  const box = el('section', 'recipes'), head = el('div', 'bar'), fresh = button('New recipe', 'plus'), find = Object.assign(el('input'), { type: 'search', placeholder: 'Find a recipe', autocomplete: 'off' }), rows = el('ul'), note = el('p', 'soft');
  fresh.id = 'recipe-new';
  fresh.onclick = () => openRecipe();
  find.setAttribute('aria-label', 'Find a recipe');
  head.append(el('h4', '', 'Recipes'), fresh);
  box.append(head, find, rows, note);
  function draw() {
    const words = find.value.trim().toLowerCase(), hits = list.filter(r => !words || `${r.name} ${r.body}`.toLowerCase().includes(words));
    find.hidden = list.length < 6;
    rows.replaceChildren(...hits.map(r => {
      const li = el('li'), open = el('button', 'say', r.name), { n, last } = eatenOf(r), put = button('', 'plus', 'small');
      li.dataset.recipe = r.name;
      open.type = 'button';
      open.onclick = () => openRecipe(r);
      open.append(el('small', '', [r.high != null && kcal([r.low, r.high]), n ? `${count(n, 'time')}, last on ${date(last).toLocaleDateString([], { month: 'short', day: 'numeric' })}` : 'not eaten yet'].filter(Boolean).join(', ')));
      put.title = 'Add one serving to this day';
      put.setAttribute('aria-label', `Add one serving of ${r.name}`);
      put.onclick = () => add(r);
      li.append(open, ...r.links.slice(0, 2).map(linkTo), put);
      return li;
    }));
    note.textContent = !list.length ? 'Save a recipe with its links, and then add it to a day with one click.' : hits.length ? '' : 'No recipe has these words.';
  }
  find.oninput = draw;
  return { box, draw };
}
