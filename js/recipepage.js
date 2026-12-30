// The page Recipes: the list of the names at the left, and one open recipe at the right. The app saves each change itself.
import { icon, toast } from '../lib/shared-ui/js/index.js';
import { label, sees } from '../core/ai.js';
import { fileAt, fold, join, nameOf, stemOf } from '../core/disk.js';
import { $, $$, count, el } from '../core/dom.js';
import { visit } from '../core/full.js';
import { linkIndex } from '../core/links.js';
import { grip } from '../core/grip.js';
import { noteLink } from '../core/obsidian.js';
import { wording } from '../core/streak.js';
import { button, counter, needsHome, once, queued, trouble, vacant } from '../core/ui.js';
import { liveEditor } from '../library/js/live.js';
import { image, toggle } from '../library/js/markdown.js';
import { ai } from './ai.js';
import { kcal, rangeOf } from './days.js';
import { RECIPES } from '../core/written.js';
import { allPaths, home, inNotes } from './home.js';
import { clean } from './naming.js';
import { analyse, macros, permitFood } from './nutrition.js';
import { addRecipe, dropRecipe, eaten, folder, hasRecipes, parse, perServing, recipes, renameRecipe, saveRecipe, spare, web, wholeFrom, wholeOf } from './recipes.js';
const WAIT = 700, LAST = 'chezMoiRecipe', WIDTH = 'chezMoiRecipeList', DRAFT = 'chezMoiRecipeDraft', MOST = 100, START = '## Ingredients\n\n- \n\n## Steps\n\n1. ';
const short = wording({ month: 'short', day: 'numeric' });

const text = $('#recipe-text'), title = $('#recipe-name'), box = $('#recipes-in');
let cur = null, timer, saving = Promise.resolve(), job = null, pics = [], words = '', eat = async () => {}, toFile = () => {}, shown = false;

/* Saving */
// The text that shows, and the numbers, as one recipe.
const now = () => ({ ...cur.r, ...perServing(cur.whole, cur.r.servings), id: cur.r.id || (cur.r.id = crypto.randomUUID().slice(0, 8)), body: text.value });
function stash() { if (cur?.dirty) try { localStorage[DRAFT] = JSON.stringify({ path: cur.path, base: cur.base, body: text.value, r: now() }); } catch (e) { console.warn(e); } }
function later() { clearTimeout(timer); timer = setTimeout(flush, WAIT); }
function flush() { clearTimeout(timer); return saving = saving.then(put, put); }
// Gives true when the file has the text.
async function put() {
  const c = cur;
  if (!c?.dirty) return true;
  if (c.clash) return false;
  c.dirty = false;
  c.busy = true;
  const r = now();
  try {
    const got = await saveRecipe(c.path, r, c.base);
    if (got.text != null) { c.base = got.text; if (cur === c) say(''); delete localStorage[DRAFT]; return true; }
    c.dirty = true;
    c.clash = got;
    stash();
    if (cur === c) clash();
  } catch (e) { c.dirty = true; stash(); if (cur === c) say('Not saved'); trouble(e); } finally { c.busy = false; }
  return false;
}
const touch = () => { if (!cur) return; cur.dirty = true; later(); };
const say = words => { $('#recipe-say').textContent = words; };
// Two different texts: the person selects one, and the other one goes to the Archive.
function clash() {
  const c = cur, part = $('#recipe-clash'), gone = c?.clash?.gone;
  part.hidden = !c?.clash;
  if (part.hidden) return;
  const act = (name, picture, fn) => { const b = button(name, picture); b.onclick = once(fn); return b; }, end = () => { delete localStorage[DRAFT]; };
  part.replaceChildren(el('p', '', gone ? 'This recipe is not in its folder now. A different app moved it or gave it a new name. Your last text is still here.' : 'A different app changed this recipe while you wrote. Select the text to use. The app puts a copy of the other text in the Archive.'), ...gone ? [
    act('Save as a new recipe', 'file-plus', async () => { const r = await addRecipe({ ...now(), name: c.name }); end(); cur = null; await open(r); }),
    act('Close it', 'x', async () => { await spare(`${c.name} (last text)`, text.value); end(); cur = null; close(); }),
  ] : [
    act('Use my text', 'pencil', async () => { await spare(`${c.name} (other text)`, c.clash.other); Object.assign(c, { base: c.clash.other, clash: null, dirty: true }); clash(); await flush(); }),
    act('Use the other text', 'refresh-cw', async () => { await spare(`${c.name} (my text)`, text.value); end(); fill({ ...parse(c.clash.other), text: c.clash.other, name: c.name, path: c.path }); await flush(); }),
  ]);
}
// A text that the last visit did not save.
async function recover() {
  let d = null;
  try { d = JSON.parse(localStorage[DRAFT] || 'null'); } catch {}
  if (!d) return;
  delete localStorage[DRAFT];
  // Before version 0.40.0, the recipes were in a different place.
  d.path = join(folder(), d.path.split(`/${RECIPES}/`).pop());
  const got = await saveRecipe(d.path, d.r, d.base);
  if (got.text != null) return;
  await spare(`${stemOf(nameOf(d.path))} (last text)`, d.body);
  toast('A different app changed a recipe that was not saved. Your text is in 99 Archive › Notes › Recipes.');
}

/* One recipe */
function free() { pics.forEach(u => URL.revokeObjectURL(u)); pics = []; }
function fill(r) {
  job?.abort();
  job = null;
  free();
  cur = { path: r.path, name: r.name, base: r.text, r: { id: r.id, servings: r.servings, links: [...r.links] }, whole: wholeOf(r), asked: null, dirty: false, clash: null };
  title.value = r.name;
  text.value = r.body.trimEnd();
  cur.asked = text.value.trim();
  $('#recipe').hidden = false;
  $('#recipe-blank').hidden = true;
  localStorage[LAST] = r.path;
  say('');
  clash();
  linking(false);
  facts();
}
async function open(r, start = false) {
  if (!r) return;
  if (cur?.path !== r.path) {
    if (!await flush() && cur) return;
    fill(recipes().find(x => x.path === r.path) || r);
    $('#recipe-main').scrollTop = 0;
  }
  box.classList.add('open');
  mark();
  if (start) { title.focus(); title.select(); }
}
function close() {
  box.classList.remove('open');
  if (cur) return;
  $('#recipe').hidden = true;
  $('#recipe-blank').hidden = false;
  free();
  delete localStorage[LAST];
  draw();
}
const chip = $('#recipe-links');
const host = url => new URL(url).hostname.replace(/^www\./, '');
// Each link is one part with its own button to remove it.
function drawLinks() {
  chip.replaceChildren(...cur.r.links.map((url, n) => {
    const li = el('li'), a = el('a', 'web', host(url)), x = button('', 'x', 'small');
    Object.assign(a, { href: url, target: '_blank', rel: 'noopener noreferrer', title: url });
    a.prepend(icon(/(^|\.)(youtube\.com|youtu\.be)$/.test(host(url)) ? 'play' : 'external-link'));
    x.title = 'Remove this link';
    x.setAttribute('aria-label', `Remove the link to ${host(url)}`);
    x.onclick = () => {
      const c = cur;
      c.r.links.splice(n, 1);
      facts();
      touch();
      $('#recipe-plus').focus();
      toast('The link is removed.', { label: 'Undo', run: () => { if (cur !== c) return; c.r.links.splice(n, 0, url); facts(); touch(); } });
    };
    li.append(a, x);
    return li;
  }));
}
function linking(on) {
  const form = $('#recipe-link'), field = $('input', form);
  form.hidden = !on;
  $('#recipe-plus').hidden = on;
  $('#recipe-wrong').textContent = '';
  field.value = '';
  if (on) field.focus();
}
const portions = counter('Servings', 'One serving fewer', 'One serving more');
portions.row.id = 'recipe-servings';
$('#recipe-facts').prepend(portions.row);
for (const [b, by] of [[portions.down, -1], [portions.up, 1]]) b.onclick = () => { cur.r.servings = Math.max(1, Math.min(MOST, Math.round(cur.r.servings) + by)); facts(); touch(); };
function facts() {
  if (!cur) return;
  const m = ai.model, one = perServing(cur.whole, cur.r.servings), body = text.value.trim(), known = one.high != null, stale = known && cur.asked !== body, range = known && rangeOf([one.low, one.high]), b = $('#recipe-ask'), n = cur.r.servings, times = eaten(recipes().find(r => r.path === cur.path));
  portions.n.textContent = n;
  portions.down.disabled = n <= 1;
  portions.up.disabled = n >= MOST;
  drawLinks();
  $('#recipe-obsidian').hidden = !noteLink(cur.path);
  $('#recipe-energy').textContent = job ? `${label(m)} estimates the recipe…` : known ? `${kcal([one.low, one.high, one.best ?? undefined])}${range ? `, probably ${range}` : ''}${stale ? '. The text changed after this estimate.' : ''}` : m ? 'No estimate. Write the ingredients with their amounts first.' : 'Select an AI in Settings for an estimate.';
  $('#recipe-macros').replaceChildren(...one.n && !job ? [macros(one.n)] : []);
  $('#recipe-eaten').textContent = times.n ? `Eaten ${count(times.n, 'time')}, last on ${short(times.last)}` : 'Not eaten yet';
  b.hidden = !m;
  b.disabled = !job && !body;
  b.replaceChildren(icon(job ? 'square' : 'sparkles'), job ? 'Stop' : known ? 'Estimate again' : 'Estimate');
}
async function estimate() {
  const m = ai.model, c = cur, body = text.value.trim(), by = c.r.servings;
  if (!await permitFood(m, sees(m)) || cur !== c) return;
  const mine = job = new AbortController();
  facts();
  try {
    const { items } = await analyse(m, `This is a full recipe for ${by} servings. List the ingredients with the amounts for the full recipe, and do not divide them.\n\n${c.name}\n${body.slice(0, 6000)}`, mine.signal);
    if (job !== mine) return;
    c.whole = wholeFrom(items);
    c.asked = body;
    touch();
  } catch (e) { trouble(e); } finally { if (job === mine) { job = null; facts(); } }
}

/* The text: the same editor as in Notes. */
const noteOf = target => { const key = fold(nameOf(target)).replace(/\.md$/, ''); return recipes().find(r => fold(r.name) === key); };
liveEditor(text, {
  scroller: $('#recipe-main'),
  picture(src, name) {
    const i = image(src, name), file = src.replace(/^(\.\/)+/, ''), at = [folder(), join(folder(), 'attachments'), home.dirs.notes, join(home.dirs.notes, 'attachments'), join(home.dirs.resources, '33 Recipes'), home.dirs.inbox, ''];
    (async () => {
      for (const dir of at) if (dir != null && !file.split('/').includes('..')) {
        const h = await fileAt(home.handle, join(dir, file)).catch(() => null);
        if (h) { pics.push(i.src = URL.createObjectURL(await h.getFile())); return; }
      }
      i.replaceWith(el('span', 'soft', `Picture not found: ${src}`));
    })().catch(console.warn);
    return i;
  },
  follow({ url, target }) {
    if (url) { if (web(url)) window.open(url, '_blank', 'noopener'); return; }
    const r = target && noteOf(target), path = target && !r && linkIndex([allPaths()], home.dirs).resolve(target, folder());
    if (r) return void open(r).catch(trouble);
    if (path) return void (inNotes(path) && /\.md$/i.test(path) ? toNotes(path) : flush().then(() => toFile(path))).catch(trouble);
    if (target) toast(`“${target}” is not in the home folder.`);
  },
  check(n) { text.change(toggle(text.value, n)); },
});
text.addEventListener('input', () => { facts(); touch(); });
title.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); title.blur(); text.focus(); } };
title.onchange = queued(async () => {
  const c = cur, name = clean(title.value);
  if (!c || name === c.name) return void (title.value = c?.name || '');
  if (!name || recipes().some(r => r.path !== c.path && fold(r.name) === fold(name))) { title.value = c.name; return toast(name ? `A recipe with the name “${name}” is already there.` : 'Write the name of the recipe.'); }
  try {
    if (!await flush()) throw new Error('The recipe is not saved, so its name did not change.');
    const r = await renameRecipe(c.path, name);
    Object.assign(c, { path: r.path, name: r.name });
    if (cur === c) { title.value = r.name; localStorage[LAST] = r.path; }
    draw();
  } catch (e) { title.value = c.name; trouble(e); }
});

/* The buttons */
$('#recipe-plus').onclick = () => linking(true);
$('#recipe-link').onsubmit = e => {
  e.preventDefault();
  const url = web($('#recipe-link input').value);
  if (!url) return void ($('#recipe-wrong').textContent = 'This is not a web link. Start it with https://');
  if (!cur.r.links.includes(url)) { cur.r.links.push(url); touch(); }
  linking(false);
  facts();
  $('#recipe-plus').focus();
};
$('#recipe-link').onkeydown = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); linking(false); $('#recipe-plus').focus(); } };
$('#recipe-cancel').onclick = () => { linking(false); $('#recipe-plus').focus(); };
$('#recipe-ask').onclick = () => job ? job.abort() : estimate().catch(trouble);
$('#recipe-back').onclick = () => { box.classList.remove('open'); $('#recipe-list [aria-current=true]')?.focus(); };
$('#recipe-eat').onclick = once(async () => {
  await flush();
  const r = recipes().find(x => x.path === cur.path);
  await eat(r);
  facts();
  toast(`One serving of “${r.name}” is in today.`);
});
const drop = once(async () => {
  const c = cur;
  if (!await flush()) return;
  const undo = await dropRecipe(c.path);
  if (cur === c) { cur = null; close(); }
  toast(`“${c.name}” is in 99 Archive › Notes › Recipes.`, { label: 'Undo', run: once(async () => open(await undo())) });
});
// The notes and the files open on other pages, so the recipe is saved first.
const toNotes = async path => { await flush(); sessionStorage.libraryGo = JSON.stringify({ open: path.slice(home.dirs.notes.length + 1) }); visit('library/#notes'); };
$('#recipe-drop').onclick = drop;
$('#recipe-notes').onclick = () => toNotes(cur.path).catch(trouble);
$('#recipe-obsidian').onclick = async () => { await flush(); location.href = noteLink(cur.path); };

/* The list */
box.querySelector('#recipe-side').after(grip({
  part: $('#recipe-side'), box, label: 'Width of the list of recipes', least: 160, most: 480, width: +localStorage[WIDTH] || 240,
  put(w, keep) { $('#recipe-side').style.setProperty('--wide', `${w}px`); if (keep) localStorage[WIDTH] = w; },
  names: () => $$('#recipe-list button'),
}));
const mark = () => $$('#recipe-list button').forEach(b => b.setAttribute('aria-current', b.dataset.recipe === cur?.path));
// The search box at the top of the page.
export const findRecipes = text => { words = fold(text.trim()); draw(); };
$('#recipe-list').onkeydown = e => {
  const all = $$('#recipe-list button'), to = { ArrowDown: 1, ArrowUp: -1 }[e.key];
  if (!to || e.metaKey || e.ctrlKey || e.altKey) return;
  e.preventDefault();
  all[all.indexOf(document.activeElement) + to]?.focus();
};
export const newRecipe = once(async () => { await flush(); await open(await addRecipe({ body: START }), true); });
$('#recipe-new').onclick = newRecipe;
let drawn = '';
function draw() {
  const on = !$('#recipes').hidden;
  if (shown && !on) flush();
  shown = on;
  if (!on) return;
  const have = hasRecipes(), list = recipes(), hits = list.filter(r => words.split(/\s+/).every(w => fold(`${r.name} ${r.body}`).includes(w))), face = JSON.stringify([have, hits.map(r => r.path)]);
  $('#recipe-new').hidden = !have;
  box.hidden = !have || !list.length;
  $('#recipe-none').replaceChildren(...!have ? [needsHome('Your recipes show here.', () => { location.hash = ''; })] : list.length ? [] : [vacant('You have no recipes yet', 'Select New recipe, or link a meal in Food to a new recipe.')]);
  if (face !== drawn) {
    drawn = face;
    $('#recipe-list').replaceChildren(...hits.map(r => { const li = el('li'), b = el('button', '', r.name); b.dataset.recipe = r.path; b.title = r.name; b.onclick = () => open(r).catch(trouble); li.append(b); return li; }));
    $('#recipe-miss').hidden = hits.length > 0;
  }
  // A change from a different app shows when the person has no text that is not saved, and no text that the app saves now.
  if (cur && !cur.dirty && !cur.busy && !cur.clash) {
    const r = list.find(x => x.path === cur.path) || cur.r.id && list.find(x => x.id === cur.r.id);
    if (!r) { cur = null; close(); return; }
    if (r.path !== cur.path || r.text !== cur.base) fill(r);
    else facts();
  }
  // A wide window always shows one recipe.
  if (!cur && list.length) fill(list.find(r => r.path === localStorage[LAST]) || list[0]);
  mark();
}
export const drawRecipes = draw;
// Goes to the page Recipes and opens one recipe.
export function openRecipe(r) {
  $$('dialog[open]').forEach(d => d.close());
  open(r).catch(trouble);
  location.hash = '#recipes';
}
// add(recipe) puts one serving in today.
export function startRecipes(add) { eat = add; }
// show(path) opens a file in Folders.
export function onFile(show) { toFile = show; }
// Runs after the first scan of the home folder.
let first = true;
export async function readyRecipes() {
  if (first && hasRecipes()) { first = false; await recover().catch(trouble); }
  const go = sessionStorage.recipeGo;
  if (!go || !hasRecipes()) return;
  delete sessionStorage.recipeGo;
  const r = recipes().find(r => r.path.endsWith(`/${go}`));
  if (r) await open(r);
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { stash(); flush(); } });
addEventListener('pagehide', () => { stash(); flush(); });
