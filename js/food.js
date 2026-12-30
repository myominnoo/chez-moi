// The food part of the review. A meal has photos, words, or both. The AI lists the food with a range of energy, and the person corrects it.
import { icon, menu, toast } from '../lib/shared-ui/js/index.js';
import { label, owner, sees } from '../core/ai.js';
import { fileAt, find, nameOf, write } from '../core/disk.js';
import { el } from '../core/dom.js';
import { goals } from '../core/goals.js';
import { day } from '../core/streak.js';
import { button, trouble } from '../core/ui.js';
import { ai } from './ai.js';
import { all, bestOf, change, eaten, energy, kcal, litersOf, meals, newId, now, of, rangeOf } from './days.js';
import { home } from './home.js';
import { analyse, nutrients, panel, permitFood } from './nutrition.js';
import { openRecipe } from './recipepage.js';
import { addRecipe, recipeOf, recipes, serving } from './recipes.js';
import { suggester } from './suggest.js';
export { answer } from './nutrition.js';
const PHOTOS = '.chez-moi/photos', KEEP = 1280, SEND = 768, MOST = 3, urls = new Map(), jobs = new Map();

/* Photos */
const isPhoto = f => f.type.startsWith('image/') || /\.hei[cf]$/i.test(f.name);
// A smaller JPEG copy. The new file has no data about the place or the camera.
async function smaller(blob, most) {
  let b;
  try { b = await createImageBitmap(blob); } catch { throw new Error('This browser cannot read this photo. Save it as JPEG or PNG, and add it again.'); }
  const by = Math.min(1, most / Math.max(b.width, b.height)), c = new OffscreenCanvas(Math.max(1, Math.round(b.width * by)), Math.max(1, Math.round(b.height * by)));
  c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
  b.close();
  return c.convertToBlob({ type: 'image/jpeg', quality: .82 });
}
const photo = async path => (await fileAt(home.handle, path)).getFile();
const asData = async blob => { const r = new FileReader(); return new Promise((yes, no) => { r.onload = () => yes(r.result); r.onerror = () => no(r.error); r.readAsDataURL(blob); }); };
function thumb(path) {
  const box = el('span', 'snap'), show = url => { const i = el('img'); i.src = url; i.alt = 'Photo of the meal'; box.replaceChildren(i); };
  box.append(icon('camera'));
  if (urls.has(path)) show(urls.get(path));
  else photo(path).then(f => { urls.set(path, URL.createObjectURL(f)); show(urls.get(path)); }).catch(e => console.warn(path, e));
  return box;
}

/* The AI */
// One line for each food, with the answers of the person to the questions of the AI.
const lineOf = i => `${[i.name, i.portion].filter(Boolean).join(', ')}${(i.said || []).map(([q, a]) => ` (${q} ${a})`).join('')}`;
const words = m => m.items.map(lineOf).join('\n');
const ASKS = 2;
// The next food keeps the answers of the person. After some answers, the AI asks no more.
const keep = (next, old) => !old?.said ? next : { ...next, said: old.said, ask: old.said.length < ASKS ? next.ask : '' };
// one: the number of the only food to estimate. The other foods of the meal keep their numbers.
async function estimate(k, id, redraw, one = -1) {
  const m = ai.model, meal = (of(k).meals || []).find(x => x.id === id), only = meal?.items[one];
  if (!m || !meal || jobs.has(id)) return;
  // After the first estimate, the list of the person is better than the photo.
  const photos = !meal.by ? meal.photos || [] : [], list = words(meal);
  if (!list && !sees(m)) return void toast(`${label(m)} cannot see photos. Write the food, or select a different model in Settings.`);
  if (!await permitFood(m, sees(m))) return;
  const stop = new AbortController();
  jobs.set(id, stop);
  redraw();
  try {
    const from = !only && recipeOf(meal.recipe), say = only ? `The person wrote:\n${lineOf(only)}\n\nThis is one food, so give one row.` : `${list ? `The person wrote:\n${list}` : 'The person wrote no words.'}${from ? `\n\nThe recipe “${from.name}”, for ${from.servings} servings:\n${from.body.slice(0, 3000)}` : ''}`, content = [{ type: 'text', text: say }];
    if (sees(m)) for (const p of photos) content.push({ type: 'image_url', image_url: { url: await asData(await smaller(await photo(p), SEND)) } });
    const { items, by } = await analyse(m, content.length > 1 ? content : say, stop.signal);
    await change(k, r => {
      const x = r.meals?.find(x => x.id === id);
      // If the person changed the list during the work, that list stays. The numbers that the person wrote stay also.
      if (!x || words(x) !== list) return;
      if (only) return void x.items.splice(one, 1, { ...keep(items[0], only), name: only.name });
      x.items = items.map((i, n) => {
        const was = x.items.find(o => o.name.toLowerCase() === i.name.toLowerCase()) || (items.length === x.items.length ? x.items[n] : null), next = keep(i, was);
        return was?.own && was.name.toLowerCase() === i.name.toLowerCase() ? { ...next, low: was.low, high: was.high, best: was.best, own: true } : next;
      });
      x.by = by;
      delete x.old;
    });
  } catch (e) { trouble(e); } finally { jobs.delete(id); redraw(); }
}

/* Water */
const POURS = [.25, .5, 1];
function water(k) {
  const box = el('div', 'water'), head = el('div', 'bar'), field = Object.assign(el('input'), { inputMode: 'decimal', maxLength: 5, autocomplete: 'off' }), rest = el('span', 'soft'), bar = el('i'), adds = el('div', 'adds'), value = el('label');
  field.setAttribute('aria-label', 'Water in liters');
  field.id = 'water';
  value.append(field, rest);
  head.append(el('h4', '', 'Water'), value);
  const set = v => change(k, r => { const { water: _, ...diet } = r.diet || {}; r.diet = { ...diet, liters: Math.round(Math.max(0, Math.min(20, v(litersOf(r)))) * 100) / 100 }; }).catch(trouble);
  field.onchange = () => { const v = parseFloat(field.value.replace(',', '.')); if (v >= 0) set(() => v); else draw(true); };
  field.onfocus = () => field.select();
  field.onkeydown = e => { if (e.key === 'Enter') field.blur(); };
  adds.append(...POURS.map(n => { const b = button(`${n} L`, 'plus', 'chip'); b.dataset.pour = n; b.setAttribute('aria-label', `Add ${n} liters of water`); b.onclick = () => set(v => v + n); return b; }));
  box.append(head, bar, adds);
  function draw(force) {
    const v = litersOf(of(k)), goal = goals.liters;
    if (force === true || document.activeElement !== field) field.value = v;
    rest.textContent = goal ? `of ${goal} L` : 'L';
    bar.hidden = !goal;
    bar.style.setProperty('--part', goal ? Math.min(1, v / goal).toFixed(3) : 0);
  }
  return { box, draw };
}

/* The suggestions */
const DAYS = 365, ROWS = 6;
// The recipes, the meals, and the single foods of the last year. put(meal) adds one of them to the day.
function known(put) {
  const out = new Map(), clean = i => ({ ...structuredClone(i), ask: '' });
  const add = (kind, name, make) => { const id = `${kind} ${name.toLowerCase()}`, e = out.get(id); if (e) e.n++; else out.set(id, { kind, name, n: 1, ...make() }); };
  for (const r of recipes()) add('recipe', r.name, () => ({ icon: 'chef-hat', hint: ['Recipe', r.high != null && `${kcal([r.low, r.high, r.best])} for one serving`].filter(Boolean).join(', '), run: () => put(helping(r)) }));
  for (const d of all().slice(-DAYS).reverse()) for (const m of of(d).meals || []) {
    const name = m.name || m.items.map(i => i.name).join(', ');
    if (!name || m.old || m.recipe && recipeOf(m.recipe)) continue;
    if (m.items.length > 1 && m.items.every(i => i.high != null)) add('meal', name, () => ({ icon: 'history', hint: `Meal, ${kcal(energy(m.items))}`, run: () => put({ items: m.items.map(clean), by: m.by || 'You', ...m.name && { name: m.name } }) }));
    for (const i of m.items) if (i.high != null) add('food', i.name, () => ({ icon: 'apple', hint: [i.portion, kcal(energy([i]))].filter(Boolean).join(', '), run: () => put({ items: [clean(i)], by: m.by || 'You' }) }));
  }
  return [...out.values()];
}
function matching(list, text) {
  const want = text.toLowerCase().split(/\s+/).filter(Boolean), first = want.join(' ');
  return list.filter(e => { const name = e.name.toLowerCase(); return want.every(w => name.includes(w)); })
    .sort((a, b) => b.name.toLowerCase().startsWith(first) - a.name.toLowerCase().startsWith(first) || (b.kind === 'recipe') - (a.kind === 'recipe') || b.n - a.n).slice(0, ROWS);
}
// One serving of a recipe as a meal.
const helping = r => ({ items: [serving(r)], by: r.high != null ? 'You' : '', recipe: { id: r.id, name: r.name } });
const putIn = (k, meal) => change(k, r => { (r.meals ||= []).push({ id: newId(), at: k === day() ? now() : '', photos: [], ...meal }); });
export const eatRecipe = r => putIn(day(), helping(r));

// Images in the clipboard: a copied image, a screenshot, or files from Finder. A cell of a spreadsheet has text and a picture of
// the text, so a text field gets the text. A file from Finder has only its name as text.
let onPaste = () => {};
document.addEventListener('paste', e => {
  const data = e.clipboardData, files = [...data?.files || []].filter(isPhoto), text = data?.getData('text/plain').trim();
  if (!files.length || text && e.target.closest?.('input,textarea') && !files.some(f => text.includes(f.name))) return;
  onPaste(e, files);
});

/* The view */
// Gives a function that draws the part again.
export function food(box, k) {
  const form = el('form', 'eat'), input = Object.assign(el('input'), { id: 'eat-what', placeholder: 'What did you eat? Write, or paste a photo', maxLength: 500, autocomplete: 'off' }), pickFile = Object.assign(el('input'), { type: 'file', accept: 'image/*', multiple: true, hidden: true }), shot = button('', 'camera'), go = button('Add', 'plus', 'solid'), tray = el('div', 'tray'), list = el('ul', 'meals'), total = el('p', 'total'), note = el('p', 'soft'), drink = water(k);
  let fresh = [], was = '', pool = null;
  input.setAttribute('aria-label', 'What did you eat?');
  shot.setAttribute('aria-label', 'Add photos');
  shot.title = 'Add photos. You can also paste them, or drop them here';
  shot.id = 'eat-photo';
  go.type = 'submit';
  const drawTray = () => tray.replaceChildren(...fresh.map((p, i) => { const b = el('button', 'snap'), img = el('img'); img.src = p.url; img.alt = ''; b.append(img); b.title = 'Remove this photo'; b.setAttribute('aria-label', 'Remove this photo'); b.onclick = () => { URL.revokeObjectURL(p.url); fresh.splice(i, 1); drawTray(); }; return b; }));
  async function take(files) {
    const some = files.filter(isPhoto);
    if (some.length + fresh.length > MOST) toast(`One meal can have ${MOST} photos.`);
    for (const f of some.slice(0, MOST - fresh.length)) { const blob = await smaller(f, KEEP); if (fresh.length < MOST) fresh.push({ blob, url: URL.createObjectURL(blob) }); }
    drawTray();
  }
  shot.onclick = () => pickFile.click();
  pickFile.onchange = () => { const files = [...pickFile.files]; pickFile.value = ''; take(files).catch(trouble); };
  // Paste operates in all of the Food tab, but not when a different window is above it.
  onPaste = (e, files) => {
    const win = box.closest('dialog'), on = e.target.closest?.('dialog');
    if (!win?.open || box.hidden || on && on !== win || !on && [...document.querySelectorAll('dialog[open]')].some(d => d !== win)) return;
    e.preventDefault();
    take(files).then(() => { if (!e.target.closest?.('input,textarea')) input.focus(); }).catch(trouble);
  };
  box.ondragover = e => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); box.classList.add('drop'); } };
  box.ondragleave = e => { if (!box.contains(e.relatedTarget)) box.classList.remove('drop'); };
  box.ondrop = e => { box.classList.remove('drop'); const files = [...e.dataTransfer?.files || []]; if (files.length) { e.preventDefault(); take(files).catch(trouble); } };
  const put = meal => putIn(k, meal), hints = suggester(input, text => matching(pool ||= known(m => put(m).catch(trouble)), text));
  form.onsubmit = async e => {
    e.preventDefault();
    const said = input.value.trim(), photos = fresh, id = newId();
    if (!said && !photos.length) { input.focus(); return void toast('Write what you ate, or add a photo.'); }
    fresh = [];
    hints.close();
    input.value = '';
    drawTray();
    try {
      const paths = [];
      for (const [i, p] of photos.entries()) { const path = `${PHOTOS}/${k}-${id}-${i + 1}.jpg`; await write(home.handle, path, p.blob); urls.set(path, p.url); paths.push(path); }
      await put({ id, photos: paths, items: said.split(/[,;\n]/).map(t => t.trim()).filter(Boolean).slice(0, 20).map(name => ({ name: name.slice(0, 80), portion: '', low: null, high: null, ask: '' })) });
      if (ai.model) await estimate(k, id, draw);
    } catch (e) { input.value ||= said; trouble(e); }
  };
  const edit = (id, fn) => change(k, r => { const m = r.meals?.find(m => m.id === id); if (m) fn(m); }).catch(trouble);
  async function remove(meal) {
    // The copies of the photos go with the meal. The photos of the person are different files, and they stay.
    const kept = [];
    try {
      for (const p of meal.photos || []) { const h = await find(home.handle, p); if (h) { kept.push([p, new Blob([await (await h.getFile()).arrayBuffer()], { type: 'image/jpeg' })]); } }
      jobs.get(meal.id)?.abort();
      await change(k, r => { r.meals = r.meals.filter(m => m.id !== meal.id); });
      for (const [p] of kept) await (await dirOfPhotos()).removeEntry(nameOf(p));
      toast('The meal is removed.', { label: 'Undo', run: async () => { try { for (const [p, b] of kept) await write(home.handle, p, b); await change(k, r => { (r.meals ||= []).push(meal); }); } catch (e) { trouble(e); } } });
    } catch (e) { trouble(e); }
  }
  const dirOfPhotos = async () => { let d = home.handle; for (const p of PHOTOS.split('/')) d = await d.getDirectoryHandle(p); return d; };
  function row(meal, item, i) {
    const li = el('li', 'item'), field = (key, name, value, set, className = '') => {
      const t = Object.assign(el('input', className), { value, maxLength: 80, autocomplete: 'off', placeholder: name });
      t.dataset.key = `${meal.id}-${i}-${key}`;
      t.setAttribute('aria-label', `${name}: ${item.name}`);
      t.onchange = () => set(t.value.trim());
      return t;
    };
    const x = button('', 'x', 'small');
    x.setAttribute('aria-label', `Remove ${item.name}`);
    x.onclick = () => edit(meal.id, m => { m.items.splice(i, 1); });
    // A different name or portion makes the old numbers wrong, so the app offers a new estimate.
    const changed = key => v => edit(meal.id, m => { if (m.items[i] && (v || key === 'portion')) { m.items[i][key] = v; m.items[i].ask = ''; delete m.items[i].own; delete m.items[i].said; m.old = true; } else draw(true); });
    const energyOf = v => { const n = (v.replace(/(\d)[, ](?=\d{3}\b)/g, '$1').match(/\d+/g) || []).map(Number).slice(0, 2).sort((a, b) => a - b); edit(meal.id, m => { if (m.items[i]) Object.assign(m.items[i], n.length ? { low: Math.min(5000, n[0]), high: Math.min(5000, n.at(-1)), best: undefined, own: true } : { low: null, high: null, best: undefined, own: false }); }); };
    const amount = el('span', 'amount'), number = field('kcal', 'kcal', item.high == null ? '' : String(Math.round(bestOf(item))), energyOf, 'kcal'), range = rangeOf(item.high == null ? null : [item.low, item.high]);
    amount.append(number, ...range ? [el('small', '', range)] : []);
    if (range) amount.title = 'The best estimate in kcal, and its range';
    li.append(field('name', 'Food', item.name, changed('name'), 'what'), field('portion', 'Portion', item.portion, changed('portion')), amount, x);
    if (item.said?.length) li.append(el('small', 'said', item.said.map(([, a]) => a).join(', ')));
    if (item.ask) li.append(question(meal, item, i));
    return li;
  }
  // The answer goes to the AI immediately, and only this food gets a new estimate.
  function question(meal, item, i) {
    const f = el('form', 'question'), t = Object.assign(el('input'), { maxLength: 120, autocomplete: 'off', placeholder: 'Your answer' }), b = button('', 'arrow-right', 'small'), name = el('label', '', item.ask);
    t.dataset.key = `${meal.id}-${i}-answer`;
    t.id = `answer-${t.dataset.key}`;
    name.htmlFor = t.id;
    b.type = 'submit';
    b.setAttribute('aria-label', 'Send the answer');
    b.title = 'Send the answer, and get a new estimate';
    f.append(name, t, b);
    f.onsubmit = async e => {
      e.preventDefault();
      const said = t.value.trim();
      if (!said) return t.focus();
      t.blur();
      await edit(meal.id, m => { const x = m.items[i]; if (x) { (x.said ||= []).push([x.ask, said]); x.ask = ''; delete x.own; } });
      if (ai.model) await estimate(k, meal.id, draw, i);
    };
    return f;
  }
  function called(m) {
    const t = Object.assign(el('input', 'called'), { value: m.name || '', maxLength: 60, autocomplete: 'off', placeholder: 'Name of the meal' });
    t.dataset.key = `${m.id}-name`;
    t.setAttribute('aria-label', 'Name of the meal');
    t.onchange = () => edit(m.id, x => { x.name = t.value.trim(); });
    return t;
  }
  // A meal can have one recipe. A meal can also become a new recipe.
  const make = (r, link) => addRecipe(r).then(got => { link(got); toast(`The recipe “${got.name}” is in Recipes.`, { label: 'Open', run: () => openRecipe(got) }); }).catch(trouble);
  function choose(anchor, m) {
    const at = recipeOf(m.recipe), link = r => edit(m.id, x => { x.recipe = { id: r.id, name: r.name }; });
    menu(anchor, {
      label: 'Recipe',
      options: [...at ? [{ value: 'open', icon: 'book-open', name: `Open ${at.name}` }] : [], ...m.recipe ? [{ value: 'none', icon: 'x', name: 'Remove the link' }] : [], { value: 'new', icon: 'plus', name: 'New recipe from this meal' }, ...recipes().filter(r => r !== at).slice(0, 40).map(r => ({ value: r, name: r.name }))],
      onPick: v => v === 'open' ? openRecipe(at) : v === 'none' ? edit(m.id, x => { delete x.recipe; })
        : v === 'new' ? make({ name: m.name || m.items.map(i => i.name).join(', ').slice(0, 80), body: `## Ingredients\n\n${m.items.map(i => `- ${[i.portion, i.name].filter(Boolean).join(' ')}`).join('\n')}\n\n## Steps\n\n1. `, low: energy(m.items)?.[0], high: energy(m.items)?.[1], best: energy(m.items)?.[2], n: nutrients(m.items) }, link) : link(v),
    });
  }
  function meal(m) {
    const li = el('li', 'meal'), head = el('div', 'bar'), items = el('ul'), busy = jobs.has(m.id), e = energy(m.items), rest = m.items.filter(i => i.high == null).length, bare = m.items.some(i => !i.n), from = m.recipe;
    li.dataset.meal = m.id;
    head.append(...(m.photos || []).map(thumb), el('b', '', m.at || 'Meal'), called(m), el('small', '', busy ? `${label(ai.model || { id: 'The AI' })} examines the meal…` : e ? `${kcal(e)}${rest ? `, and ${rest} without a number` : ''}` : 'No estimate'));
    if (rangeOf(e)) head.lastChild.title = `The range is ${rangeOf(e)} kcal`;
    if (busy) { const b = button('Stop', 'square'); b.onclick = () => jobs.get(m.id)?.abort(); head.append(b); }
    else if (ai.model && (!m.by && !e || m.old || rest || bare)) { const b = button(m.by && m.by !== 'You' ? 'Estimate again' : 'Estimate', 'sparkles'); b.dataset.estimate = m.id; b.onclick = () => estimate(k, m.id, draw).catch(trouble); head.append(b); }
    const x = button('', 'trash-2', 'small');
    x.setAttribute('aria-label', 'Remove this meal');
    x.onclick = () => remove(structuredClone(m));
    const link = button(from ? from.name : '', 'book-open', from ? 'chip' : 'small');
    link.dataset.link = m.id;
    link.title = from ? 'The recipe of this meal' : 'Link a recipe';
    link.setAttribute('aria-label', from ? `The recipe: ${from.name}` : 'Link a recipe');
    link.onclick = () => choose(link, m);
    head.append(link, x);
    items.append(...m.items.map((i, n) => row(m, i, n)));
    li.append(head, items);
    return li;
  }
  form.append(input, shot, go, pickFile, hints.box);
  const left = el('div', 'stack'), right = el('div', 'stack side'), parts = el('div');
  left.append(form, tray, list, total, note);
  right.append(drink.box, parts);
  box.append(left, right);
  function draw(force = false) {
    drink.draw();
    const m = ai.model, next = JSON.stringify([of(k).meals, [...jobs.keys()], m?.id, recipes().map(r => r.text)]);
    if (next === was && force !== true) return;
    was = next;
    pool = null;
    // A new drawing must not take the field that the person writes in.
    const on = list.contains(document.activeElement) && document.activeElement.dataset.key, typed = on && document.activeElement.value;
    list.replaceChildren(...(of(k).meals || []).map(meal));
    const back = on && [...list.querySelectorAll('input')].find(i => i.dataset.key === on);
    if (back) { back.focus({ preventScroll: true }); if (force !== true) back.value = typed; }
    const n = meals(of(k)), e = eaten(of(k));
    parts.replaceChildren(panel((of(k).meals || []).flatMap(m => m.items)));
    total.replaceChildren(n ? `${n} meal${n === 1 ? '' : 's'}${e ? `, ${kcal(e)}` : ''}` : '', ...rangeOf(e) ? [el('small', '', `probably ${rangeOf(e)}`)] : []);
    note.textContent = !m ? 'Select an AI in Settings for an estimate, or write the numbers.' : `${label(m)}, ${owner(m) ? `online through ${owner(m)}` : 'on this computer'}${sees(m) ? '' : ', cannot see photos'}. The numbers are estimates, not medical advice.`;
  }
  return draw;
}
