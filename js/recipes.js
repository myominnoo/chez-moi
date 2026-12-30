// The recipes. Each recipe is one note in the folder Recipes (33) of Resources, so Obsidian and the columns show it also.
// The app reads and writes only its own lines at the top of the note. All other text is from the person.
import { icon, toast } from '../lib/shared-ui/js/index.js';
import { label, sees } from '../core/ai.js';
import { options as catalog } from '../core/catalog.js';
import { dirAt, dirOf, find, free, join, stemOf, write } from '../core/disk.js';
import { $, count, el } from '../core/dom.js';
import { noteLink } from '../core/obsidian.js';
import { wording } from '../core/streak.js';
import { button, needsHome, once, trouble, vacant } from '../core/ui.js';
import { ai } from './ai.js';
import { all, energy, kcal, of, rangeOf } from './days.js';
import { home, relocate, undo } from './home.js';
import { analyse, macros, NAMES, nutrients, permitFood, safe } from './nutrition.js';
import { clean } from './naming.js';
const short = wording({ month: 'short', day: 'numeric' });
const MOST = 1000;
let list = [], changed = () => {};
export const recipes = () => list;
export const onRecipes = fn => { changed = fn; };
export const folder = () => join(home.dirs.resources, catalog(home.subs).find(o => o.code === '33')?.sub || '33 Recipes');
// A meal keeps the ID and the name. A recipe that a person wrote in Obsidian has no ID, so its name finds it.
export const recipeOf = r => r && (list.find(x => r.id && x.id === r.id) || list.find(x => x.name.toLowerCase() === r.name.toLowerCase())) || null;

/* The note */
const KEYS = ['recipe_id', 'servings', 'links', 'kcal', 'kcal_low', 'kcal_high', ...NAMES], HEAD = /^---\r?\n([\s\S]*?)\r?\n?---(?:\r?\n|$)/;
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
  const links = Array.isArray(v.links) ? v.links.map(bare) : (v.links || '').match(/https?:\/\/[^\s"',\]]+/g) || [], low = number('kcal_low'), high = number('kcal_high'), best = number('kcal');
  return { id: bare(v.recipe_id), servings: number('servings') > 0 ? number('servings') : 1, links: links.map(web).filter(Boolean), ...low >= 0 && high >= low && low != null && high != null ? { low, high, ...best != null && best >= low && best <= high && { best } } : { low: null, high: null }, n: safe(Object.fromEntries(NAMES.map(k => [k, number(k)]))), head: m?.[1] || '', body: m ? text.slice(m[0].length).replace(/^\r?\n/, '') : text };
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
  const set = [`recipe_id: ${r.id}`, `servings: ${r.servings}`, ...r.links.length ? ['links:', ...r.links.map(l => `  - ${JSON.stringify(l)}`)] : [], ...r.high != null ? [...r.best != null ? [`kcal: ${r.best}`] : [], `kcal_low: ${r.low}`, `kcal_high: ${r.high}`] : [], ...NAMES.filter(k => r.n?.[k] != null).map(k => `${k}: ${r.n[k]}`)];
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
function eaten() {
  const out = new Map();
  for (const k of all()) for (const m of of(k).meals || []) if (m.recipe) { const r = recipeOf(m.recipe), e = out.get(r) || { n: 0 }; out.set(r, { n: e.n + 1, last: k }); }
  return out;
}
// One serving as a food for a meal.
export const serving = r => ({ name: r.name, portion: '1 serving', low: r.low, high: r.high, ...r.best != null && { best: r.best }, ask: '', ...r.n && { n: r.n } });

// A deleted recipe goes to the root archive, as all other items. Undo moves it back.
const remove = once(async r => {
  const got = await relocate(r.path, join(home.dirs.archive || '99 Archive', 'Recipes'));
  await loadRecipes();
  toast(`“${r.name}” is in 99 Archive › Recipes.`, { label: 'Undo', run: once(async () => { await undo(got.id); await loadRecipes(); }) });
});

/* The window for one recipe */
document.body.insertAdjacentHTML('beforeend', `<dialog id="recipe" class="dialog" aria-labelledby="recipe-title"><form id="recipe-form" novalidate>
  <h2 id="recipe-title"></h2>
  <div class="recipe-top"><label class="field">Name <input id="recipe-name" maxlength="100" autocomplete="off"></label><label class="field">Servings <input id="recipe-servings" type="number" min="1" max="100" step="1"></label></div>
  <label class="field">Links to web pages or YouTube, one on each line <textarea id="recipe-links" rows="2" placeholder="https://"></textarea></label><p id="recipe-open"></p>
  <label class="field">Ingredients and steps <textarea id="recipe-body" rows="10"></textarea></label>
  <section class="recipe-energy"><div class="bar"><h3>One serving</h3><button type="button" class="quiet" id="recipe-ask"></button></div><p id="recipe-energy"></p><div id="recipe-macros"></div></section>
  <p id="recipe-say" role="alert"></p>
  <div class="ends"><button type="button" class="quiet" id="recipe-drop">Delete</button><a class="quiet" id="recipe-note" hidden>Open in Obsidian</a><button type="button" class="quiet" id="recipe-no">Cancel</button><button class="solid">Save</button></div>
</form></dialog>`);
const win = $('#recipe');
let old = null, made = null, job = null, done = () => {}, asked = '';
const linksOf = () => $('#recipe-links').value.split(/\s+/).filter(Boolean);
const servings = () => Math.max(1, Math.min(100, Math.round(+$('#recipe-servings').value) || 1));
const name = url => new URL(url).hostname.replace(/^www\./, '');
function linkTo(url) { const a = el('a', 'web', name(url)); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.title = url; a.prepend(icon(/(^|\.)(youtube\.com|youtu\.be)$/.test(name(url)) ? 'play' : 'external-link')); return a; }
function draw() {
  const m = ai.model, body = $('#recipe-body').value.trim(), stale = made?.n && asked && asked !== `${servings()} ${body}`;
  $('#recipe-open').replaceChildren(...linksOf().map(web).filter(Boolean).map(linkTo));
  $('#recipe-energy').textContent = job ? `${label(m)} estimates the recipe…` : made?.high != null ? `${kcal([made.low, made.high, made.best])}${rangeOf([made.low, made.high]) ? `, probably ${rangeOf([made.low, made.high])}` : ''}${stale ? '. The recipe changed after this estimate.' : ''}` : m ? 'No estimate. Write the ingredients with their amounts first.' : 'Select an AI in Settings for an estimate.';
  $('#recipe-macros').replaceChildren(...made?.n && !job ? [macros(made.n)] : []);
  const b = $('#recipe-ask');
  b.hidden = !m;
  b.disabled = !job && !body;
  b.replaceChildren(icon(job ? 'square' : 'sparkles'), job ? 'Stop' : made?.high != null ? 'Estimate again' : 'Estimate');
}
// The energy and the nutrients of a full list, for one serving.
function perServing(items, by) {
  const e = energy(items), n = nutrients(items), part = v => Math.round(v / by * 10) / 10;
  return { low: e ? Math.round(e[0] / by) : null, high: e ? Math.round(e[1] / by) : null, ...e && { best: Math.round(e[2] / by) }, n: n && safe(Object.fromEntries(Object.entries(n).map(([k, v]) => [k, part(v)]))) };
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
  made = { low: r.low ?? null, high: r.high ?? null, ...r.best != null && { best: r.best }, n: r.n || null };
  done = after;
  $('#recipe-title').textContent = old ? 'Recipe' : 'New recipe';
  $('#recipe-name').value = r.name || '';
  $('#recipe-servings').value = r.servings || 1;
  $('#recipe-links').value = (r.links || []).join('\n');
  $('#recipe-body').value = r.body ?? '## Ingredients\n\n- \n\n## Steps\n\n1. ';
  $('#recipe-say').textContent = '';
  asked = `${servings()} ${$('#recipe-body').value.trim()}`;
  $('#recipe-drop').hidden = !old;
  const note = old && noteLink(old.path);
  $('#recipe-note').hidden = !note;
  if (note) $('#recipe-note').href = note;
  draw();
  win.showModal();
  if (!old) $('#recipe-name').focus();
}
$('#recipe-ask').onclick = () => job ? job.abort() : estimate().catch(trouble);
$('#recipe-no').onclick = () => win.close();
$('#recipe-drop').onclick = () => { const r = old; win.close(); remove(r); };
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

/* The page Recipes */
// add(recipe) puts one serving in today.
let page = null, shown = '';
export function startRecipes(add) {
  const box = $('#recipes'), find = $('#recipe-find'), rows = $('#recipe-list'), note = $('#recipe-none');
  $('#recipe-new').onclick = () => openRecipe();
  find.oninput = () => page();
  function card(r, { n, last } = {}) {
    const li = el('li', 'card'), open = el('button', 'say', r.name), acts = el('div', 'row'), put = button('Add to today', 'plus'), pen = button('', 'pencil', 'small'), bin = button('', 'trash-2', 'small'), web = el('p', 'webs');
    li.dataset.recipe = r.name;
    open.title = 'Open the recipe';
    open.onclick = () => openRecipe(r);
    put.onclick = once(async () => { await add(r); toast(`One serving of “${r.name}” is in today.`); });
    put.setAttribute('aria-label', `Add one serving of ${r.name} to today`);
    for (const [b, name] of [[pen, 'Edit'], [bin, 'Delete']]) { b.title = name; b.setAttribute('aria-label', `${name} ${r.name}`); }
    pen.onclick = () => openRecipe(r);
    bin.onclick = () => remove(r);
    web.append(...r.links.slice(0, 3).map(linkTo));
    acts.append(put, pen, bin);
    li.append(open, el('p', 'soft', [r.high != null ? `${kcal([r.low, r.high, r.best])} for one serving` : 'No estimate', count(r.servings, 'serving')].join(', ')), ...r.n ? [macros(r.n)] : [], web, el('p', 'soft', n ? `Eaten ${count(n, 'time')}, last on ${short(last)}` : 'Not eaten yet'), acts);
    return li;
  }
  page = () => {
    if (box.hidden) return;
    const open = home.open && !!home.dirs.resources, times = eaten(), words = find.value.trim().toLowerCase(), hits = list.filter(r => !words || `${r.name} ${r.body}`.toLowerCase().includes(words));
    // The cards stay when nothing changed, so a click never loses its button.
    const next = JSON.stringify([open, hits.map(r => [r.path, r.text, times.get(r)])]);
    $('#recipe-new').hidden = !open;
    find.hidden = !open || list.length < 2;
    if (next === shown && rows.children.length === hits.length) return;
    shown = next;
    rows.replaceChildren(...hits.map(r => card(r, times.get(r))));
    note.replaceChildren(...!open ? [needsHome('Your recipes show here.', () => { location.hash = ''; })]
      : !list.length ? [vacant('You have no recipes yet', 'Select New recipe, or link a meal in Food to a new recipe.')]
      : hits.length ? [] : ['No recipe has these words.']);
  };
}
export const drawRecipes = () => page?.();
