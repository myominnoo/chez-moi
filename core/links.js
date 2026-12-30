// The links in the notes. This part finds the file that a link leads to, and it corrects the links when a file gets a new place or a new name.
// All the pages use it. Obsidian uses the same rules: a link has only the name of a file, or its path from the top of the home folder.
import { dirOf, find, fold, join, nameOf, stemOf, webPath, write } from './disk.js';
import { DATA, partAt } from './daynote.js';
import { hidden, isBook, isBundle, locate, NOTES } from './folders.js';
import { links, relink } from '../library/js/markdown.js';
const MD = /\.md$/i, CANVAS = /\.canvas$/i, LIMIT = 50000, STEP = 20;
const within = (path, dir) => !!dir && path.startsWith(`${dir}/`);
const lock = (name, fn) => navigator.locks.request(name, fn);

// The paths of all files in the home folder. It does not go into code repositories, apps, or hidden folders.
export async function walkFiles(home) {
  const out = [];
  async function walk(dir, at) {
    const all = await Array.fromAsync(dir.values());
    if (all.some(h => h.name === '.git')) return;
    const subs = [];
    for (const h of all) {
      if (out.length >= LIMIT) return;
      if (hidden(h.name) || h.name === 'node_modules') continue;
      if (h.kind === 'file') out.push(join(at, h.name)); else if (!isBundle(h.name)) subs.push(h);
    }
    await Promise.all(subs.map(h => walk(h, join(at, h.name))));
  }
  await walk(home, '');
  return out;
}

/* Where a link leads */
// The files of a list by their names. A list that does not change needs this work only one time.
const known = new WeakMap();
function names(list) {
  let by = known.get(list);
  if (!by) {
    by = new Map();
    const add = (key, p) => { const at = by.get(key); if (at) at.push(p); else by.set(key, [p]); };
    for (const p of list) { const name = fold(nameOf(p)); add(name, p); if (MD.test(name)) add(name.replace(MD, ''), p); else if (isBook(name)) add(`book ${stemOf(name)}`, p); }
    known.set(list, by);
  }
  return by;
}
const flat = path => path.split('/').reduce((all, x) => x === '..' ? all.slice(0, -1) : x === '.' || !x ? all : [...all, x], []).join('/');
// lists: lists of paths from the top of the home folder. dirs: the main folders, from locate().
export function linkIndex(lists, dirs) {
  const hits = key => [...new Set(lists.flatMap(l => names(l).get(key) || []))];
  // A file that is in use comes before one in the Archive. After that, a note comes first, and then the shortest path.
  const rank = p => (within(p, dirs.archive) ? 1e6 : 0) + (within(p, dirs.notes) ? 0 : 1e5) + p.length, best = list => list.sort((a, b) => rank(a) - rank(b))[0] || '';
  // dir: the folder of the note with the link. Gives a path, or ''. An incorrect path still leads to a file if no other file has its name.
  // strict: does not permit an incorrect path.
  function resolve(target, dir = '', strict = false) {
    const key = fold(target.trim()), all = hits(key.split('/').pop());
    if (!key.includes('/')) return all.find(p => dirOf(p) === dir) || best(all) || best(hits(`book ${key}`).filter(p => within(p, dirs.library) || /\.epub$/i.test(p)));
    const end = key.replace(/^(\.{0,2}\/)+/, ''), near = flat(`${fold(dir)}/${key}`), is = want => p => { const f = fold(p); return f === want || f.replace(MD, '') === want; }, ends = p => { const f = `/${fold(p)}`; return f.endsWith(`/${end}`) || f.replace(MD, '').endsWith(`/${end}`); };
    return (/^\.{1,2}\//.test(key) ? '' : all.find(is(end))) || all.find(is(near)) || best(all.filter(ends)) || (!strict && all.length === 1 ? all[0] : '');
  }
  // The shortest target that leads to this file: its name, or its path if a different file has the same name.
  const nameFor = path => (hits(fold(nameOf(path))).every(p => p === path || within(p, dirs.archive) && rank(p) > rank(path) && p.length > path.length) ? nameOf(path) : path).replace(MD, '');
  return { resolve, nameFor };
}
// A link to a file as text. Some signs in a name are not possible in the short form.
export const linkText = (target, name = '') => /[[\]#^|]/.test(target) ? `[${(name || nameOf(target)).replace(/[[\]]/g, '')}](${webPath(target)})` : `[[${target}${name ? `|${name.replace(/[[\]|]/g, ' ').replace(/\s+/g, ' ').trim()}` : ''}]]`;

/* The links of each note */
// The targets of a note that did not change stay in the memory.
const memory = new Map();
const files = text => [...text.matchAll(/"file"\s*:\s*("(?:[^"\\]|\\.)*")/g)].map(m => { try { return JSON.parse(m[1]); } catch { return ''; } }).filter(Boolean);
async function targets(home, path) {
  const h = await find(home, path), f = h && await h.getFile(), was = memory.get(path);
  if (!f) return [];
  if (was?.size === f.size && was.time === f.lastModified) return was.links;
  const text = await f.text(), now = CANVAS.test(path) ? files(text) : links(text);
  memory.set(path, { size: f.size, time: f.lastModified, links: now });
  return now;
}
const written = path => MD.test(path) || CANVAS.test(path);
async function each(paths, fn) { for (let i = 0; i < paths.length; i += STEP) await Promise.all(paths.slice(i, i + STEP).map(fn)); }
// Gives [[path, targets]] for all the notes in the list. A note that the app cannot read has no links.
export async function allLinks(home, paths) {
  const out = [];
  await each(paths.filter(written), async p => { out.push([p, await targets(home, p).catch(() => [])]); });
  return out;
}
// The notes that link to a file.
export async function linksTo(home, paths, dirs, path) {
  const index = linkIndex([paths], dirs), name = fold(nameOf(path)), keys = [name, stemOf(name)];
  return (await allLinks(home, paths)).filter(([p, list]) => p !== path && list.some(t => keys.includes(fold(nameOf(t))) && index.resolve(t, dirOf(p)) === path)).map(([p]) => p).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
}

/* Corrections */
// The target of a link after the move, or '' if the link can stay as it is.
function next(t, { at, want, dir, after }) {
  if (after.resolve(t, dir, true) === want && nameOf(want) === nameOf(at)) return '';
  const md = MD.test(want), bare = nameOf(t), short = after.nameFor(want), path = t.includes('/') || short.includes('/');
  const now = path ? want : nameOf(want), cut = md ? !MD.test(bare) : !path && fold(bare) !== fold(nameOf(at));
  const text = !cut ? now : md ? now.replace(MD, '') : stemOf(now);
  return text === t ? '' : text;
}
// Corrects the links in all the notes of the home folder after files moved or got new names. moves: [{ from, to }], and the files are
// already in the new place. Gives the number of the notes that changed. A caller that has the lock of the notes uses this one.
export async function correctLinks(home, moves) {
  const to = new Map(moves.filter(m => m.from !== m.to).map(m => [m.from, m.to]));
  if (!to.size) return 0;
  const from = new Map([...to].map(([a, b]) => [b, a])), dirs = await locate(home), now = await walkFiles(home);
  const after = linkIndex([now], dirs), before = linkIndex([now.map(p => from.get(p) ?? p)], dirs), forms = p => { const name = fold(nameOf(p)); return [name, stemOf(name)]; }, touched = new Set([...to].flat().flatMap(forms));
  let n = 0;
  async function one(path) {
    const old = from.get(path) ?? path, list = await targets(home, path);
    // Only a link with the name of a moved file can change. In a note that moved, all the links can change.
    if (!list.some(t => old !== path || touched.has(fold(nameOf(t))))) return;
    const aim = only => t => {
      const at = before.resolve(t, dirOf(old)), want = to.get(at) ?? at;
      return at && (!only || within(at, dirs.notes || NOTES.dir)) ? next(t, { at, want, dir: dirOf(path), after }) : '';
    };
    const text = await (await (await find(home, path)).getFile()).text();
    let done;
    if (CANVAS.test(path)) done = text.replace(/("file"\s*:\s*)("(?:[^"\\]|\\.)*")/g, (all, key, value) => { const p = to.get(JSON.parse(value)); return p ? key + JSON.stringify(p) : all; });
    else {
      // The app writes its part of a day note from the data of the day. There, only the links to notes change.
      const p = text.includes(DATA) && partAt(text);
      done = p ? relink(text.slice(0, p[0]), aim()) + relink(text.slice(...p), aim(true)) + relink(text.slice(p[1]), aim()) : relink(text, aim());
    }
    if (done === text) return;
    await write(home, path, done);
    n++;
  }
  await each(now.filter(written), async path => {
    try {
      // The Library writes the highlights of a book under a lock of its own.
      const h = await find(home, path), head = MD.test(path) && dirs.library && within(path, dirs.library) ? await (await h.getFile()).slice(0, 2000).text() : '', id = /^\ufeff?<!-- (?:library|quire)-notes \{.*?"book":"([^"]+)"/.exec(head)?.[1];
      await (id ? lock(`library-notes-${id}`, () => one(path)) : one(path));
    } catch (e) { console.warn(path, e); }
  });
  return n;
}
// The same, for a caller that does not have the lock. A problem with a link does not stop the move, because the file is already in its place.
export const followMoves = (home, moves) => lock('library-notes', () => correctLinks(home, moves)).catch(e => { console.warn('Links', e); return 0; });
