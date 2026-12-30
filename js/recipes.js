// The recipes. Each recipe is one note in Notes / Recipes, so Obsidian and the page Notes show it also.
// The app reads and writes only its own lines at the top of the note. All other text is from the person.
import { dirAt, dirOf, find, free, join, move, nameOf, stemOf, write } from '../core/disk.js';
import { correctLinks } from '../core/links.js';
import { RECIPES } from '../core/written.js';
import { all, energy, of } from './days.js';
import { home } from './home.js';
import { NAMES, nutrients, safe } from './nutrition.js';
import { clean } from './naming.js';
const MOST = 1000, MD = /\.md$/i;
let list = [], changed = () => {};
export const recipes = () => list;
export const onRecipes = fn => { changed = fn; };
export const folder = () => join(home.dirs.notes, RECIPES);
export const hasRecipes = () => home.open && !!home.dirs.notes;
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

/* The files. The page Notes can write to the same files, so all changes wait for each other. */
const lock = fn => navigator.locks.request('library-notes', fn);
const read = async path => { const h = await find(home.handle, path); return h ? (await h.getFile()).text() : null; };
const fix = (from, to) => correctLinks(home.handle, [{ from, to }]).catch(e => { console.warn('Links', e); });
const entry = (path, text) => ({ ...parse(text), text, name: stemOf(nameOf(path)), path });
const put = (was, now) => { list = [...list.filter(r => r.path !== was), ...now ? [now] : []].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })); changed(); return now; };
export async function loadRecipes() {
  const next = [];
  async function walk(dir, at) {
    for await (const h of dir.values()) {
      if (h.name.startsWith('.') || next.length >= MOST) continue;
      if (h.kind === 'directory') await walk(h, join(at, h.name));
      else if (MD.test(h.name)) next.push(entry(join(at, h.name), await (await h.getFile()).text()));
    }
  }
  if (hasRecipes()) try { await walk(await dirAt(home.handle, folder()), folder()); } catch (e) { if (e.name !== 'NotFoundError') throw e; }
  list = next;
  put('');
}
// Makes a new note. r: { name, servings, links, body, low, high, best, n }. Gives the recipe.
export const addRecipe = r => lock(async () => {
  const path = await free(home.handle, join(folder(), `${clean(r.name || '') || 'New recipe'}.md`)), text = compose('', { servings: 1, links: [], ...r, id: crypto.randomUUID().slice(0, 8) });
  await write(home.handle, path, text);
  return put(path, entry(path, text));
});
// base: the text of the file that the person started from. Gives { text }, { other: the text of a different app }, or { gone }.
export const saveRecipe = (path, r, base) => lock(async () => {
  const now = await read(path), text = compose(parse(base).head, r);
  if (now == null) return { gone: true };
  if (now !== text) {
    if (now !== base) return { other: now };
    await write(home.handle, path, text);
  }
  put(path, entry(path, text));
  return { text };
});
export const renameRecipe = (path, name) => lock(async () => {
  const to = join(dirOf(path), `${clean(name)}.md`);
  await move(home.handle, path, to);
  await fix(path, to);
  return put(path, entry(to, await read(to)));
});
const archive = () => join(home.dirs.archive || '99 Archive', 'Notes', RECIPES);
// A deleted recipe goes to the root archive, as all other notes. Gives a function that moves it back.
export const dropRecipe = path => lock(async () => {
  const to = await free(home.handle, join(archive(), nameOf(path)));
  await move(home.handle, path, to);
  put(path);
  await fix(path, to);
  return () => lock(async () => { const back = await free(home.handle, path); await move(home.handle, to, back); await fix(to, back); return put(back, entry(back, await read(back))); });
});
// Keeps a text that the person did not select, as a copy in the Archive.
export const spare = (name, text) => lock(async () => write(home.handle, await free(home.handle, join(archive(), `${clean(name)}.md`)), text));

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
