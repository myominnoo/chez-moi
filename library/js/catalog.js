// Suggests a name and a folder for each book: first from the file and Open Library, then, for the gaps, from an AI whose answers are checked.
import { BOOK } from './book.js';
import { opening } from '../../core/opening.js';
import { vault, entry, read, edit, update } from './vault.js';
import { guess, fileName, firstAuthor, alike, words, cleanText } from './names.js';
import { check, lookUp, match, question, SCHEMA } from './card.js';
import { folderFor, GENERAL, BURMESE, isDewey } from './dewey.js';
import { nameOf, dirOf, join } from '../../core/disk.js';
const FILE = 'review.json'; // { lookups, found, declined }
let memo = { lookups: {}, found: {}, declined: {} }, ready = null;
export const loaded = () => vault.on && ready === vault.home;
export const load = async () => {
  memo = {
    lookups: {},
    found: {},
    declined: {},
    ...await read(FILE).catch(e => {
      console.warn(e);
      return null;
    })
  };
  ready = vault.home;
};
const keep = change => edit(FILE, d => {
  d = { lookups: {}, found: {}, declined: {}, ...d };
  change(d);
  memo = d;
  return d;
});
const ext = p => p.match(/\.[^.]+$/)[0].toLowerCase(), top = p => p.includes('/') ? p.split('/')[0] : '';
// A book needs a folder when it is not in a subject, or when it is in 000 General. New books get their subject in the list To sort.
const homeless = (p, every) => every || !isDewey(top(p)) || top(p) === GENERAL;

const keyOf = t => cleanText(t).toLowerCase();
// Everything known about one file, as a row for the reader to check.
export function suggest(f, dirs, every) {
  const b = entry(f.path) || {},
    ai = memo.found[f.path],
    g = guess(f.path, f),
    hit = match(memo.lookups[keyOf(g.title)], g);
  const from = [],
    title = ai?.title && !g.clear ? ai.title : g.title,
    author = g.author || firstAuthor(hit?.author) || ai?.author || firstAuthor(b.author) || '';
  if (g.inside || !g.tidy && g.author) from.push('the file');
  if (hit && (!g.author || hit.ddc)) from.push('Open Library');
  if (ai) from.push(ai.by);
  const clear = g.clear || !!ai?.title,
    need = homeless(f.path, every),
    burmese = /[\u1000-\u109f]/.test(title),
    number = burmese ? BURMESE : hit?.ddc || b.ddc || ai?.ddc || '';
  const name = clear && !g.tidy ? fileName(author, title, ext(f.path)) : nameOf(f.path);
  const home = need && number ? folderFor(number, dirs) : '',
    dir = home && home !== top(f.path) ? home : need && !isDewey(top(f.path)) ? GENERAL : dirOf(f.path);
  const doubt = !clear
    ? 'The title is not clear'
    : !author
    ? 'The author is not known'
    : need && !number
    ? 'The subject is not known'
    : ai && !ai.sure && (!g.author || !hit?.ddc && !burmese)
    ? 'The AI was not sure'
    : '';
  const set = { title, author, ...number && { ddc: number } };
  return {
    f,
    path: f.path,
    name,
    dir,
    from,
    doubt,
    set,
    gap: !!doubt && !ai && BOOK.test(f.path),
    look: clear && (!author || need && !number) && !memo.lookups[keyOf(g.title)],
    title: g.title,
    change: join(dir, name) !== f.path,
    declined: memo.declined[f.path] === join(dir, name),
    sure: !doubt && !!(hit || burmese || ai?.sure)
  };
}
// Looks up the books that miss something. tell(n, of) reports progress.
export async function lookup(rows, signal, tell) {
  const todo = [...new Map(rows.filter(r => r.look).map(r => [keyOf(r.title), r])).values()], got = {};
  let n = 0, bad = 0;
  for (const r of todo) {
    if (signal.aborted) break;
    tell(++n, todo.length);
    try {
      if (!memo.lookups[keyOf(r.title)]) got[keyOf(r.title)] = { docs: await lookUp(r.title, signal) };
      bad = 0;
    } catch (e) {
      if (signal.aborted) break;
      console.warn(e);
      if (++bad >= 3) {
        await save();
        throw new Error('Open Library is not answering. The other suggestions are ready.');
      }
    }
    await new Promise(ok => setTimeout(ok, 350));
  }
  async function save() { if (Object.keys(got).length) await keep(d => Object.assign(d.lookups, got)); }
  await save();
  return todo.length;
}
export const found = path => memo.found[path];
export const decline = rows => keep(d => { for (const r of rows) d.declined[r.path] = join(r.dir, r.name); });
// What was found out about a book follows it to its new place.
export const carry = moves =>
  moves.some(m => memo.found[m.from])
    ? keep(d => { for (const m of moves) if (d.found[m.from]) d.found[m.to] = d.found[m.from]; })
    : null;
export const declined = () => Object.keys(memo.declined).length;
export const again = () => keep(d => { d.declined = {}; });

/* AI cataloguing */
// complete(messages, { signal, schema }) asks the chosen AI. Saves each answer as it comes.
export async function catalogue(rows, folder, complete, by, signal, tell) {
  let n = 0, bad = 0, good = 0;
  for (const r of rows) {
    if (signal.aborted) break;
    tell(++n, rows.length, r);
    try {
      const name = nameOf(r.path),
        text = await opening(await folder.file(r.path), name, 3500),
        source = [name, r.f.title, r.f.author, text].join('\n');
      const got = { ...check(await complete(question(name, r.f, text), { signal, schema: SCHEMA }), source), by },
        { year, lang, ddc, summary } = got;
      await keep(d => { d.found[r.path] = got; });
      await update(
        d => { d.books[r.path] = { ...d.books[r.path], ...JSON.parse(JSON.stringify({ year, lang, ddc, summary })) }; }
      );
      good++;
      bad = 0;
    } catch (e) {
      if (signal.aborted) break;
      console.warn(r.path, e);
      if (e.stop || ++bad >= 3) throw e;
      await keep(d => { d.found[r.path] = { by, failed: true }; });
    }
  }
  return good;
}

/* Duplicates */
const numbers = t => [...t.matchAll(/\d+/g)].map(m => +m[0]).sort().join();
const pair = (a, b) => [a, b].sort().join('\n');
// Groups of { kind: 'same' | 'alike' | 'formats', files }.
export async function duplicates(files, folder, signal, tell) {
  const apart = new Set(vault.data.apart.map(x => x.join('\n'))),
    sizes = Map.groupBy(files, f => f.size),
    out = [],
    used = new Set(),
    near = [...sizes.values()].filter(g => g.length > 1).flat();
  let n = 0;
  const marks = new Map();
  for (const f of near) {
    if (signal.aborted) return out;
    tell(++n, near.length);
    const id = await folder.identify(f).catch(() => null);
    if (id) marks.set(f, id);
  }
  for (const g of Map.groupBy(marks.keys(), f => marks.get(f)).values()) if (g.length > 1) {
    // The person can keep equal files.
    if (g.some((a, i) => g.slice(i + 1).some(b => !apart.has(pair(a.path, b.path))))) out.push({ kind: 'same', files: g });
    g.slice(1).forEach(f => used.add(f));
  }
  const rest = files.filter(f => !used.has(f)).map(f => {
    const g = guess(f.path, f), b = entry(f.path);
    return { f, title: g.clear ? g.title : b?.title || g.title, author: g.author || b?.author || '' };
  });
  const done = new Set();
  for (const a of rest) {
    if (done.has(a)) continue;
    const mates = rest.filter(
      b =>
        b !== a
          && !done.has(b)
          && !apart.has(pair(a.f.path, b.f.path))
          && numbers(a.title) === numbers(b.title)
          && words(a.title).size > 1
          && alike(a.title, b.title) >= .75
          && (
            !a.author
              || !b.author
              || [...words(a.author)].some(w => words(b.author).has(w))
              || alike(a.title, b.title) > .95
          )
    );
    if (!mates.length) continue;
    const all = [a, ...mates];
    all.forEach(x => done.add(x));
    const kinds = Map.groupBy(all, x => ext(x.f.path));
    for (const g of kinds.values()) if (g.length > 1) out.push({ kind: 'alike', files: g.map(x => x.f) });
    if (
      kinds.size > 1 && [...kinds.values()].every(g => g.length === 1)
    ) out.push({ kind: 'formats', files: all.map(x => x.f) });
  }
  return out;
}
export const separate = files =>
  update(
    d => { d.apart = [...d.apart, ...files.flatMap((a, i) => files.slice(i + 1).map(b => [a.path, b.path].sort()))]; }
  );
