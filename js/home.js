// The home folder: the permission, the scan, the moves, and the history. The app writes the plan of a move before the first
// file moves. Thus the history is correct also when the window closes during the work.
import { count } from '../core/dom.js';
import { dirAt, dirOf, find, fold, free, join, move, nameOf, readJSON, stemOf, taken, write } from '../core/disk.js';
import { able, ALL, allow as permit, allowed, createAll, forgetBooks, hidden, homeFolder, INBOX, isBook, isBundle, locate, markBooks, markedBooks, MOST, PARTS, pickHome, plain } from '../core/folders.js';
import { vaultState } from '../core/obsidian.js';
import { opening, readable } from '../core/opening.js';
import { clean, deep, rename, useNames } from './naming.js';
import { names, useCatalog } from '../core/catalog.js';
import { ARCHIVE, archiveAt, INBOX as ARRIVALS, isStored, libraryRoot, placeOf } from '../library/js/root.js';
import { GENERAL, isDewey } from '../library/js/dewey.js';
import * as faces from '../core/faces.js';
import { kindOf, RECIPES } from '../core/written.js';
import { BEFORE, faults, FILE, MEMORY, PRESET, readStandard } from './standard.js';
import { GUIDES, guideText, oldGuide } from './guides.js';
import { writeGuide } from '../core/guidebook.js';
import { bringNotes } from '../core/notes.js';
import { allLinks, followMoves, linksTo } from '../core/links.js';
const LOG = '.chez-moi/history.json', KEEP = 300, LIMIT = 50000;
// True for a hidden item, and for all items in a hidden folder.
export const inHidden = path => path.split('/').some(hidden);
export { hidden, isBundle };
const alone = fn => navigator.locks.request('chez-moi-files', fn);

export const home = { handle: null, name: '', open: false, dirs: {}, others: [], files: [], waiting: [], subs: {}, tree: [], shelves: [], marked: new Set(), standard: {}, faces: {}, guides: [], repos: 0, inboxDirs: 0, full: false, vault: null };
export { able };

export async function restore() {
  home.handle = await homeFolder();
  home.name = home.handle?.name || '';
  home.open = await allowed(home.handle);
}
export async function allow() {
  return home.open = await permit(home.handle);
}
export async function choose() {
  const was = home.handle, h = await pickHome();
  // The suggestions are for the paths in one folder only.
  const same = await was?.isSameEntry(h);
  Object.assign(home, { handle: h, name: h.name, open: true });
  return !same;
}
export const lacking = () => ALL.filter(p => !home.dirs[p.id]);
export const create = () => alone(() => createAll(home.handle));

async function list(dir) {
  const out = [];
  for await (const e of dir.values()) out.push(e);
  return out.sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
}
const look = async (h, path) => {
  const f = await h.getFile();
  return { path, name: h.name, size: f.size, changed: f.lastModified };
};
// The paths of all the files that the scan found.
export const allPaths = () => [...home.files.map(f => f.path), ...home.waiting.flatMap(f => f.folder ? f.paths.map(p => join(f.path, p)) : [f.path]), ...OWN];
// The names of the files that notes link to. The AI does not change these names.
export async function linked() {
  return new Set((await allLinks(home.handle, allPaths())).flatMap(([, list]) => list.map(t => fold(nameOf(t.split('#')[0].trim())))));
}
// The notes that link to a file.
export const backTo = path => linksTo(home.handle, allPaths(), home.dirs, path);
// The files with the highlights of a book are beside the book, and they move with it. Thus they are not items to sort.
async function bookNotes(dir, paths) {
  const stems = new Set(paths.filter(isBook).map(p => fold(join(dirOf(p), stemOf(nameOf(p)))))), out = new Set();
  for (const p of paths) if (/\.md$/i.test(p) && stems.has(fold(p.replace(/( \((Library|Quire) notes( \d)?\))?\.md$/i, '')))) {
    const h = await find(dir, p);
    if (h && /^\ufeff?<!-- (library|quire)-notes /.test(await (await h.getFile()).slice(0, 40).text())) out.add(p);
  }
  return out;
}
// A folder in the Inbox is one item, and it stays complete. Gives null for a folder that the app must not move.
// With `empty`, a folder without files is also an item.
async function whole(dir, path, empty = false) {
  const files = [], bare = [];
  async function walk(d, at) {
    const all = await list(d);
    if (!all.length) bare.push(at);
    for (const e of all) {
      if (e.name === '.git' || files.length > MOST) return false;
      const p = join(at, e.name);
      if (e.kind === 'file') files.push(p);
      else if (isBundle(e.name) || !await walk(e, p)) return false;
    }
    return true;
  }
  if (isBundle(dir.name) || !await walk(dir, '')) return null;
  const seen = files.filter(f => !hidden(nameOf(f))), notes = await bookNotes(dir, seen), real = seen.filter(f => !notes.has(f));
  if (!real.length && !empty) return null;
  const { size, changed } = real.length ? await look(await find(dir, real[0]), path) : { size: 0, changed: 0 };
  return { path, name: dir.name, folder: true, size, changed, paths: files, bare, total: real.length, inside: real.slice(0, 15), books: !!real.length && real.every(isBook) };
}
// True if the text is from an earlier version, and the person did not change it. The remembered folders are not a change.
const print = async text => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map(b => b.toString(16).padStart(2, '0')).join('');
const usual = async text => BEFORE.includes(await print(text)) || BEFORE.includes(await print(`${split(text)[0].trimEnd()}\n`));
const split = text => { const at = text.search(new RegExp(`^## ${MEMORY}\\s*$`, 'm')), kept = at < 0 ? [] : text.slice(at).split('\n').filter(l => /^\s*[-*+]\s.*=/.test(l)); return [at < 0 ? text : text.slice(0, at) + text.slice(at).split('\n').filter(l => !kept.includes(l)).join('\n'), kept]; };
const withLines = (text, lines) => lines.length ? `${text.trimEnd()}\n${/^\s*[-*+]\s/.test(text.trimEnd().split('\n').at(-1)) ? '' : '\n'}${lines.join('\n')}\n` : text;
// The folder standard of the person. The app makes the file when it is not there. A file that it cannot read changes nothing.
async function standard() {
  try {
    const h = await find(home.handle, FILE);
    if (h) {
      const text = await (await h.getFile()).text();
      if (!await usual(text)) return { ...readStandard(text), faults: faults(text) };
      const next = withLines(PRESET, split(text)[1]);
      await write(home.handle, FILE, next);
      return readStandard(next);
    }
    if ((await locate(home.handle)).areas) await write(home.handle, FILE, PRESET);
  } catch (e) { console.warn(FILE, e); }
  return readStandard(PRESET);
}
// Writes the folders that the person selected into the folder standard. list: [{ name, path }]. All other text in the file stays.
export const remember = list => alone(async () => {
  const h = await find(home.handle, FILE);
  if (!h) return;
  let text = await (await h.getFile()).text();
  const at = text.search(new RegExp(`^## ${MEMORY}\\s*$`, 'm')), known = readStandard(text).known, lines = [];
  for (const { name, path } of list) {
    if (known.some(k => fold(k.name) === fold(name) && fold(k.path) === fold(path)) || lines.some(l => fold(l) === fold(`- ${name} = ${path.split('/').join(' / ')}`))) continue;
    lines.push(`- ${name} = ${path.split('/').join(' / ')}`);
  }
  if (!lines.length) return;
  if (at < 0) text = `${text.trimEnd()}\n\n## ${MEMORY}\n`;
  // The part can have other parts after it.
  const from = at < 0 ? text.indexOf(`## ${MEMORY}`) : at, end = text.slice(from + 3).search(/^#{1,2} /m), stop = end < 0 ? text.length : from + 3 + end;
  await write(home.handle, FILE, withLines(text.slice(0, stop), lines) + (end < 0 ? '' : `\n${text.slice(stop)}`));
});
// The files that tell Claude Code and Codex to use the standard. The app makes a file only when it is not there.
// Gives the names of the files of the person that do not name the standard.
async function guides(areas) {
  const out = [];
  if (areas) for (const name of GUIDES) try {
    const h = await find(home.handle, name);
    const text = h ? await (await h.getFile()).text() : '';
    if (!h || text === oldGuide()) await write(home.handle, name, guideText());
    else if (!text.includes(FILE)) out.push(name);
  } catch (e) { console.warn(name, e); }
  return out;
}
// Adds the text to the end of a file of the person. The app asks before it does this.
export const addGuide = name => alone(async () => {
  const h = await find(home.handle, name), text = h ? await (await h.getFile()).text() : '';
  if (!text.includes(FILE)) await write(home.handle, name, `${text.trimEnd()}\n\n${guideText()}`);
  home.guides = home.guides.filter(n => n !== name);
});
// The files at the top that the app uses. All the other files there are loose, and they wait in the list To sort.
export const OWN = [FILE, ...GUIDES];
// The folders in one subject, as paths that start in it.
export const inside = (part, sub) => { const at = `${join(home.dirs[part], sub)}/`; return home.tree.filter(p => p.startsWith(at)).map(p => p.slice(at.length)); };
// The Journal was in Areas before version 0.32.0. Its day notes go to the Journal in Notes. All other files stay in their place.
const oldJournal = dirs => navigator.locks.request('library-notes', async () => {
  if (!dirs.areas || !dirs.journal) return;
  const areas = await dirAt(home.handle, dirs.areas);
  for (const dir of await list(areas)) if (dir.kind === 'directory' && ['journal', 'diary', 'daily notes'].includes(plain(dir.name))) {
    const all = await list(dir), days = all.filter(e => e.kind === 'file' && /^\d{4}-\d\d-\d\d\.md$/.test(e.name));
    for (const e of days) await move(home.handle, join(dirs.areas, dir.name, e.name), await free(home.handle, join(dirs.journal, e.name)));
    if (!all.every(e => days.includes(e) || e.name === '.DS_Store')) continue;
    await dir.removeEntry('.DS_Store').catch(() => {});
    await areas.removeEntry(dir.name).catch(() => {});
  }
});
// The recipes were in “33 Recipes” before version 0.39.0. Their notes go to Notes one time. After that, only a note with the ID of a recipe goes there.
const oldRecipes = (dirs, names) => navigator.locks.request('library-notes', async () => {
  const sub = dirs.notes && names.find(n => /^33\b/.test(n)), to = join(dirs.notes || '', RECIPES);
  if (!sub) return;
  const first = !await dirAt(home.handle, to).catch(() => null);
  for (const e of await list(await dirAt(home.handle, join(dirs.resources, sub)))) {
    if (e.kind !== 'file' || !/^[^.].*\.md$/i.test(e.name)) continue;
    if (first || kindOf(e.name, await (await e.getFile()).text()) === 'recipe') await move(home.handle, join(dirs.resources, sub, e.name), await free(home.handle, join(to, e.name)));
  }
});
// Reads the names in the home folder. It does not go into code repositories, apps, or hidden folders.
// Home also writes the guide, and brings the files of older versions to their new places. The Library only reads.
export async function scan(all = true) {
  let top = await list(home.handle);
  const names = top.filter(e => e.kind === 'directory' && !hidden(e.name)).map(e => e.name);
  await bringNotes(home.handle).catch(e => console.warn('Notes', e));
  const next = { dirs: await locate(home.handle), files: [], waiting: [], subs: {}, tree: [], standard: await standard(), shelves: [], marked: new Set(), faces: await faces.readFaces(home.handle), repos: 0, inboxDirs: 0, full: false, vault: null };
  if (all) await oldJournal(next.dirs).catch(e => console.warn('Journal', e));
  if (all && next.dirs.resources) await oldRecipes(next.dirs, (await list(await dirAt(home.handle, next.dirs.resources))).filter(e => e.kind === 'directory').map(e => e.name)).catch(e => console.warn('Recipes', e));
  // The Library had an Inbox of its own before version 0.34.0. The first call of the Library code moves its books to the Inbox.
  if (next.dirs.library && await dirAt(home.handle, join(next.dirs.library, ARRIVALS)).catch(() => null)) await books().catch(e => console.warn('Library', e));
  next.guides = all ? await guides(next.dirs.areas) : [];
  // The pictures of the guide come from the web, so the scan does not wait for them.
  if (all) await writeGuide(home.handle, next.dirs).then(g => { g.pictures.catch(e => console.warn('Guide', e)); }).catch(e => console.warn('Guide', e));
  // The guide of an older version goes from the top level to its new place.
  if (top.some(e => e.name === 'Chez Moi guide.md')) top = await list(home.handle);
  next.vault = await vaultState(home.handle, next.dirs.inbox);
  const known = Object.values(next.dirs);
  next.others = names.filter(n => !known.includes(n));
  const wait = async (e, path) => {
    try { next.waiting.push(await look(e, path)); } catch (x) { if (x.name !== 'NotFoundError') console.warn(path, x); }
  };
  for (const e of top) if (e.kind === 'file' && !OWN.includes(e.name) && !hidden(e.name)) await wait(e, e.name);
  if (next.dirs.inbox) {
    await forgetBooks(async p => !await taken(home.handle, p)).catch(console.warn);
    next.marked = await markedBooks();
    const dir = await home.handle.getDirectoryHandle(next.dirs.inbox), all = await list(dir), notes = await bookNotes(dir, all.filter(e => e.kind === 'file').map(e => e.name));
    for (const e of all) {
      if (hidden(e.name) || notes.has(e.name)) continue;
      const path = join(next.dirs.inbox, e.name);
      if (e.kind === 'file') { await wait(e, path); continue; }
      const item = await whole(e, path);
      if (item) next.waiting.push(item);
      else next.inboxDirs++;
    }
  }
  async function walk(dir, path, part) {
    const all = await list(dir);
    if (all.some(e => e.name === '.git')) return void next.repos++;
    for (const e of all) {
      if (next.files.length >= LIMIT) return void (next.full = true);
      if (hidden(e.name) || e.name === 'node_modules') continue;
      if (e.kind === 'file') next.files.push({ path: join(path, e.name), name: e.name, part });
      else if (!isBundle(e.name)) {
        const at = join(path, e.name), books = at === next.dirs.library || part === 'library';
        // A file goes to a book subject only through the Library, and to a note only through Notes.
        if (part === 'notes') { await walk(e, at, part); continue; }
        if (!books) next.tree.push(at);
        else if (path === next.dirs.library && isDewey(e.name)) next.shelves.push(e.name);
        await walk(e, at, books ? 'library' : part);
      }
    }
  }
  if (next.dirs.notes) await walk(await home.handle.getDirectoryHandle(next.dirs.notes), next.dirs.notes, 'notes');
  for (const p of PARTS) if (next.dirs[p.id] && !p.in) {
    const dir = await home.handle.getDirectoryHandle(next.dirs[p.id]);
    next.subs[p.id] = (await list(dir)).filter(e => e.kind === 'directory' && !hidden(e.name) && !isBundle(e.name) && join(next.dirs[p.id], e.name) !== next.dirs.library).map(e => e.name);
    await walk(dir, next.dirs[p.id], p.id);
  }
  useCatalog(next.standard.catalog);
  useNames(next.standard.names);
  Object.assign(home, next);
}
// The text at the start of a file in the home folder, for the AI. The app reads it only when the person permits it.
export async function startOf(f) {
  const file = readable(f.name) && await fileOf(f.path);
  return file ? opening(file, f.name) : '';
}
export const fileOf = async path => { const h = await find(home.handle, path); return h && h.getFile(); };
// One file or folder of the home folder, as an item that can move. Gives null when the app must not move it.
export async function itemAt(path) {
  const h = await find(home.handle, path);
  if (h) return look(h, path);
  const dir = await dirAt(home.handle, path).catch(() => null);
  return dir && whole(dir, path, true);
}

/* Moves */
export const history = async () => (await readJSON(home.handle, LOG))?.batches || [];
async function log(change) {
  const batches = (await readJSON(home.handle, LOG))?.batches || [];
  await write(home.handle, LOG, JSON.stringify({ version: 1, batches: change(batches).slice(-KEEP) }, null, 1));
}
// Keeps only the moves that were possible in one change of the history.
const cut = (id, moves) => log(b => b.flatMap(x => x.id !== id ? [x] : moves.length ? [{ ...x, moves }] : []));
const inLibrary = path => !!home.dirs.library && `${path}/`.startsWith(`${home.dirs.library}/`);
export const inNotes = path => !!home.dirs.notes && `${path}/`.startsWith(`${home.dirs.notes}/`);
// The place for one item in the home folder, or '' when its folder is not there. item: { name, folder, books }.
export function target(item, r) {
  // The person selected this place.
  if (r.to) return r.to;
  if (r.keep) return join(home.dirs.inbox, item.folder ? clean(item.name) || 'Folder' : rename(item.name, item.name));
  const dir = home.dirs[r.part];
  if (!dir || r.part === INBOX.id) return '';
  // A book without a subject goes to the general subject.
  const at = join(dir, deep(r.sub)), bare = fold(at) === fold(home.dirs.library || '');
  return join(bare ? join(at, GENERAL) : at, item.folder ? clean(r.name) || clean(item.name) || 'Folder' : rename(item.name, r.name));
}
// All folders that a file can go to: the folders that exist, and the folders of the catalog.
export function folders() {
  const out = new Set(Object.values(home.dirs));
  for (const p of PARTS) if (home.dirs[p.id] && !p.in) for (const n of names(p.id, home.subs)) out.add(join(home.dirs[p.id], n));
  for (const d of home.tree) out.add(d);
  for (const f of home.files) for (let d = dirOf(f.path); d; d = dirOf(d)) out.add(d);
  return [...out].filter(d => d && !d.startsWith(`${home.dirs.library}/`) && !inNotes(d)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
}
// Tells if the home folder already has something with this path.
export const used = path => taken(home.handle, path);
const abouts = rows => [...new Set(rows.map(r => r.about).filter(Boolean))].join('; ');
const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
// Copies items from outside into their approved places. Undo moves the copies to the Inbox, so nothing is deleted.
// With keep, the copies go to the Inbox, and there is nothing to undo.
// rows: [{ item, about, part, sub, name }]. Gives { id, added: [{ to, folder }], failed: [{ path, error }], gone: the items that are complete }.
export const add = (rows, { keep = false, progress } = {}) => alone(async () => {
  if (!await allow()) throw new Error('The app does not have permission to change this folder.');
  const jobs = [], added = [], failed = [], gone = new Set(), promised = new Set(), back = new Set();
  for (const { item, ...r } of rows) {
    const wanted = target(item, { ...r, keep });
    if (!wanted) { failed.push({ path: item.name, error: 'It has no folder.' }); continue; }
    const to = await free(home.handle, wanted, promised, item.folder), from = await free(home.handle, join(home.dirs.inbox, nameOf(to)), back, item.folder);
    promised.add(fold(to));
    back.add(fold(from));
    added.push({ to, folder: item.folder, item });
    for (const f of item.files) jobs.push({ item, file: f.file, to: item.folder ? join(to, f.path) : to, from: item.folder ? join(from, f.path) : from });
  }
  if (!jobs.length) return { added, places: new Map(), failed, gone };
  const id = keep ? '' : newId(), places = new Map(added.map(a => [a.item.path, a.to])), moves = list => list.map(({ from, to }) => ({ from, to })), done = [];
  const made = keep ? [] : await fresh(added.map(a => a.to));
  if (!keep) await log(b => [...b, { id, ...made.length && { made }, time: Date.now(), added: true, about: abouts(rows), folders: added.filter(a => a.folder).map(a => a.to), moves: moves(jobs) }]);
  for (const j of jobs) {
    try {
      await write(home.handle, j.to, j.file);
      if ((await (await find(home.handle, j.to)).getFile()).size !== j.file.size) throw new Error('The copy is not complete.');
      done.push(j);
    } catch (e) {
      console.warn(j.to, e);
      failed.push({ path: j.to, error: e.message });
    }
    progress?.(done.length, jobs.length);
  }
  if (!keep && done.length < jobs.length) await cut(id, moves(done));
  const has = a => done.some(j => j.item === a.item), all = a => jobs.every(j => j.item !== a.item || done.includes(j));
  // An item with a failed file stays in the list only if none of its files are there. Thus a second try does not make a second copy.
  for (const a of added) if (has(a) || all(a)) gone.add(a.item.path);
  return { id, added: added.filter(has).map(({ to, folder }) => ({ to, folder })), places, failed, gone };
});
// The folders that a change will make. Undo removes them again when they are empty.
async function fresh(paths) {
  const out = new Set();
  for (const p of paths) for (let d = dirOf(p); d && !out.has(d); d = dirOf(d)) { if (await dirAt(home.handle, d).catch(() => null)) break; out.add(d); }
  return [...out].sort((a, b) => b.length - a.length);
}
// Removes the folders that are empty after a move or an undo. The browser refuses to remove a folder that has something in it.
async function clear(path) {
  const dir = await dirAt(home.handle, path).catch(() => null);
  if (!dir) return;
  for (const e of await list(dir)) if (e.kind === 'directory') await clear(join(path, e.name));
  await (await dirAt(home.handle, dirOf(path))).removeEntry(nameOf(path)).catch(() => {});
}
// Moves items that are already in the home folder. A folder moves file by file, because a web app cannot move a folder.
// rows: [{ item, about, part, sub, name }]. Gives { id, moved: the number of items, failed: [{ path, error }], links: the number of notes with corrected links }.
export const apply = rows => alone(async () => {
  if (!await allow()) throw new Error('The app does not have permission to change this folder.');
  const jobs = [], failed = [], folders = [], bare = [], promised = new Set(), places = new Map();
  for (const { item, ...r } of rows) {
    const wanted = target(item, r);
    if (!wanted) { failed.push({ path: item.path, error: 'It has no folder.' }); continue; }
    // Only the capital letters change, so the file must not get a number.
    const to = fold(wanted) === fold(item.path) ? wanted : await free(home.handle, wanted, promised, item.folder);
    promised.add(fold(to));
    places.set(item.path, to);
    if (item.folder) folders.push(to);
    for (const p of item.folder ? item.paths : ['']) jobs.push({ item, from: join(item.path, p), to: join(to, p) });
    for (const p of item.bare || []) bare.push({ item, from: join(item.path, p), to: join(to, p) });
  }
  if (!jobs.length && !bare.length) return { moved: 0, places, failed };
  const id = newId(), moves = list => list.map(({ from, to }) => ({ from, to })), done = [];
  const made = await fresh([...jobs, ...bare].map(j => j.to).filter(p => !folders.some(f => p.startsWith(`${f}/`))).concat(folders));
  await log(b => [...b, { id, time: Date.now(), about: abouts(rows), folders, ...made.length && { made }, ...bare.length && { bare: moves(bare) }, moves: moves(jobs) }]);
  for (const j of jobs) try {
    await move(home.handle, j.from, j.to);
    done.push(j);
  } catch (e) {
    console.warn(j.from, j.to, e);
    failed.push({ path: j.from, error: e.message });
  }
  if (done.length < jobs.length) await cut(id, moves(done));
  // Folders without files have nothing to move, so the app makes them in the new place.
  for (const b of bare) await dirAt(home.handle, b.to, true);
  const items = new Set([...done, ...bare].map(j => j.item));
  for (const item of items) if (item.folder) await clear(item.path);
  return { id, moved: items.size, places, failed, links: await followMoves(home.handle, moves(done)) };
});
// The path of an item as the Library sees it (library/js/root.js), or null when the item is not from the Library.
export const shelfPath = path => {
  const archive = archiveAt(home.dirs);
  return inLibrary(path) ? path.slice(home.dirs.library.length + 1) : `${path}/`.startsWith(`${archive}/`) ? join(ARCHIVE, path.slice(archive.length + 1)) : null;
};
// The same for a book in the Inbox, which the Library shows as a new book.
const inInbox = path => !!home.dirs.inbox && path.startsWith(`${home.dirs.inbox}/`);
export const bookPath = path => inInbox(path) ? isBook(path) && (!/\.pdf$/i.test(path) || home.marked.has(path)) ? join(ARRIVALS, path.slice(home.dirs.inbox.length + 1)) : null : shelfPath(path);
const seen = p => placeOf(p, home.dirs);
// The place in the Archive for an item. It keeps the name of the subject or the project, so the item is easy to find later.
export const archiveFor = path => {
  const archive = home.dirs.archive || '99 Archive', parts = path.split('/');
  if (inLibrary(path)) return join(archiveAt(home.dirs), shelfPath(path));
  return inNotes(path) ? join(archive, 'Notes', path.slice(home.dirs.notes.length + 1)) : join(archive, parts.length > 2 ? parts[1] : parts.length > 1 ? parts[0] : '', parts.at(-1));
};
// Tells why an item must stay in its place, or gives ''.
// The folders of the second level, such as "21 Health", are also the structure. The Inbox and the Archive have no such level.
const LEVEL2 = ['projects', 'areas', 'resources'];
// A file of the person at the top level.
export const loose = path => !path.includes('/') && home.waiting.some(f => f.path === path && !f.folder);
// The files and the folders at the top that are not a part of the structure.
export const atTop = () => [...home.others, ...home.waiting.filter(f => loose(f.path)).map(f => f.path)];
// Moves items from the top level to the Inbox, where the app sorts them later.
export async function toInbox(paths) {
  const items = (await Promise.all(paths.map(itemAt))).filter(Boolean);
  if (!items.length) throw new Error('The app cannot move this item. It does not move apps, code repositories, and very large folders.');
  return apply(items.map(item => ({ item, keep: true })));
}
// A completed project can go to the Archive, but only when the person asks for it. The caller then gives sure: true.
export const TOP = 'New files and folders cannot go to the top level. Put them in the Inbox until you sort them.';
export const isProject = path => { const [top, ...rest] = path.split('/'); return rest.length === 1 && home.dirs.projects === top && home.tree.includes(path); };
export const projectEnd = path => join(home.dirs.archive || '99 Archive', path);
export const fixed = (path, folder = home.tree.includes(path)) => {
  const [top, ...rest] = path.split('/');
  if (!rest.length && OWN.includes(top)) return `The app uses “${top}”, so this file stays at the top level.`;
  if (loose(path)) return 'The files at the top level are locked. Move this one to the Inbox, and then sort it.';
  if (rest.length === 1 && LEVEL2.some(id => home.dirs[id] === top) && folder) return isProject(path) ? 'A project stays in its place. When it is complete, open it and select “Move this project to the Archive”.' : 'The folders of the first two levels are the structure, so this folder stays in its place.';
  const own = shelfPath(path);
  if (inHidden(path)) return 'The app does not move hidden files, because other apps can need them.';
  return Object.values(home.dirs).includes(path) ? 'This folder is a part of the structure, so it stays in its place.'
    : inNotes(path) ? 'Notes keeps its files. Open Notes to change them.'
    : own === null || !home.dirs.library ? '' : APART.test(own) ? 'The Library keeps its data. Open the Library to change it.'
    : !isBook(path) ? 'The Library keeps its folders. You can move the books in them.' : '';
};
// The data has its own rules in the Library.
const APART = /^\.[^/]*(\/|$)/;
// Moves a book to a different subject, to the archive, or back from it. The Library does the work, so the notes, the reading place,
// and its history stay correct.
async function shelve(path, dir, name) {
  const from = inInbox(path) ? join(ARRIVALS, path.slice(home.dirs.inbox.length + 1)) : shelfPath(path), archive = home.dirs.archive && `${dir}/`.startsWith(`${home.dirs.archive}/`), to = archive ? isStored(from) ? dirOf(from) : join(ARCHIVE, dirOf(from)) : shelfPath(dir);
  if (!to || APART.test(to)) throw new Error('A book stays in the Library. Select a subject in the Library folder, or the Archive.');
  const { root, run } = await books(), { batch, failed } = await run(root, archive ? 'archive' : isStored(from) ? 'restore' : 'file', [{ file: { path: from }, to: join(to, name) }]);
  if (failed.length) throw new Error(failed[0].error);
  return { id: batch.id, book: true, to: seen(batch.moves[0].to) };
}
async function books() {
  if (!await allow()) throw new Error('The app does not have permission to change this folder.');
  const root = await libraryRoot(home.handle), [{ mount }, mover] = await Promise.all([import('../library/js/vault.js'), import('../library/js/mover.js')]);
  await mount(root);
  await mover.gather(root);
  return { root, ...mover };
}
// True when this approval puts a book in the Library.
export const forLibrary = (item, r) => (item.folder ? item.books : isBook(item.name)) && inLibrary(target(item, r));
// Puts approved books directly in their subjects. All of them go through the Inbox, so the Library moves each book with its notes, and
// Undo puts it back in the Inbox. rows: [{ item, part, sub, name, set }], where set has the details of the book.
// Gives { ids, moved, failed, gone: the new items that are in the home folder now }.
export async function fileBooks(rows, progress) {
  const at = new Map(rows.map(r => [r.item.path, r.item.path])), out = { ids: [], moved: 0, failed: [], gone: new Set() };
  const fresh = rows.filter(r => r.item.fresh), loose = rows.filter(r => !r.item.fresh && !inInbox(r.item.path));
  if (fresh.length) {
    const r = await add(fresh.map(({ item, about }) => ({ item, about })), { keep: true, progress });
    for (const { item } of fresh) at.set(item.path, r.gone.has(item.path) ? r.places.get(item.path) : '');
    Object.assign(out, { gone: r.gone, failed: r.failed });
  }
  if (loose.length) {
    const r = await apply(loose.map(({ item, about }) => ({ item, about, keep: true })));
    for (const { item } of loose) at.set(item.path, r.failed.some(f => f.path.startsWith(item.path)) ? '' : r.places.get(item.path));
    if (r.id) out.ids.push(r.id);
    out.failed.push(...r.failed);
  }
  const jobs = [], ours = rows.filter(r => at.get(r.item.path));
  await markBooks(ours.map(r => at.get(r.item.path)));
  for (const r of ours) {
    const { item, set } = r, view = p => join(ARRIVALS, at.get(item.path).slice(home.dirs.inbox.length + 1), p), to = target(item, r).slice(home.dirs.library.length + 1);
    const number = to.slice(0, 3), ddc = !isDewey(to) || to.startsWith(GENERAL) ? '' : set?.ddc?.[0] === number[0] && set.ddc.slice(0, 2) === number.slice(0, 2) ? set.ddc : number;
    for (const p of item.folder ? (item.paths || item.files.map(f => f.path)).filter(isBook) : ['']) jobs.push({ item, file: { path: view(p) }, to: join(to, p), set: item.folder ? { ddc } : { ...set, ddc } });
  }
  if (!jobs.length) return out;
  const { root, run } = await books(), { batch, done, failed } = await run(root, 'file', jobs);
  out.failed.push(...failed.map(m => ({ path: seen(m.from), error: m.error })));
  out.moved = new Set(jobs.filter(j => done.some(m => m.from === j.file.path)).map(j => j.item)).size;
  out.ids.push({ book: batch.id, moved: loose.length });
  // A folder that is empty now goes too. A hidden file of the Mac does not keep it.
  for (const r of ours) if (r.item.folder) {
    for (const p of r.item.paths || []) if (nameOf(p) === '.DS_Store') await dirAt(home.handle, join(at.get(r.item.path), dirOf(p))).then(d => d.removeEntry('.DS_Store')).catch(() => {});
    await clear(at.get(r.item.path));
  }
  return out;
}
// Moves books back to their old places. Gives the number of the books.
export async function unshelve(id) {
  const { root, undo } = await books(), { done, failed } = await undo(root, id);
  // A PDF in the Inbox is a book only when it is in this list.
  await markBooks(done.map(m => seen(m.from)).filter(inInbox).map(p => p.split('/').slice(0, 2).join('/')));
  if (failed.length) throw new Error(failed[0].error);
  return done.length;
}
export const setFace = async (path, set) => { home.faces = await faces.setFace(home.handle, path, set); };
// Moves items to exact places. list: [{ path, to, sure, note }]. sure: the person approved the move of this project to the Archive. note: the person approved the move of this note, and it stays a note. The items outside the Library are one change in the history.
// Gives { ids, books: the changes of the Library, moved: [{ path, at }], failed: [{ path, error }] }.
export async function moveAll(list) {
  const out = { ids: [], books: [], moved: [], failed: [], links: 0 }, rows = [];
  for (const { path, to, sure, note } of list) try {
    const dir = dirOf(to), own = note && (inNotes(path) || inNotes(dir)), ends = own || sure === true && isProject(path) && to === projectEnd(path);
    if (!ends && fixed(path)) throw new Error(fixed(path));
    if (!dir) throw new Error(TOP);
    if (`${dir}/`.startsWith(`${path}/`)) throw new Error('A folder cannot go into itself.');
    if (home.dirs.library && (shelfPath(path) !== null || inInbox(path) && inLibrary(dir) && isBook(path) || bookPath(path) !== null && `${dir}/`.startsWith(`${home.dirs.archive}/`))) {
      const r = await shelve(path, dir, nameOf(to));
      out.books.push(r.id);
      out.moved.push({ path, at: r.to });
      continue;
    }
    if (inNotes(dir) && !own) throw new Error('Only the page Notes puts files in the notes. Make a new note there.');
    const item = await itemAt(path);
    if (!item) throw new Error('The app cannot move this item. It does not move apps, code repositories, and very large folders.');
    if (inLibrary(dir) && (!(item.folder ? item.books : isBook(item.name)) || APART.test(shelfPath(dir)))) throw new Error('The subjects of the Library are only for books.');
    if (!ends && fixed(path, item.folder)) throw new Error(fixed(path, item.folder));
    rows.push({ item, to });
  } catch (e) { out.failed.push({ path, error: e.message }); }
  if (!rows.length) return out;
  const { id, failed, links } = await apply(rows);
  out.links = links || 0;
  out.failed.push(...failed);
  if (!id) return out;
  out.ids.push(id);
  const batch = (await history()).find(b => b.id === id), dirs = rows.filter(r => r.item.folder);
  for (const { item } of rows) {
    const at = item.folder ? batch?.folders[dirs.findIndex(r => r.item === item)] : batch?.moves.find(m => m.from === item.path)?.to;
    if (at) out.moved.push({ path: item.path, at });
  }
  await faces.keepFaces(home.handle, out.moved).then(all => { home.faces = all; }).catch(console.warn);
  return out;
}
// Moves one file or folder to a folder that the person selected. Gives { id, book, to }, or null when there is nothing to do.
export async function relocate(path, dir, name = nameOf(path), sure = false) {
  if (join(dir, name) === path) return null;
  const { ids, books, moved, failed, links } = await moveAll([{ path, to: join(dir, name), sure }]);
  if (!moved.length) throw new Error(failed[0]?.error || 'The item did not move.');
  if (failed.length) throw new Error(`${failed.length} of the files did not move. ${failed[0].error}`);
  return { id: ids[0] || books[0], book: !!books.length, to: moved[0].at, links };
}
// Moves the files of one batch back. A file that is not there now, or whose old place is in use, stays in its place.
export const undo = id => alone(async () => {
  if (!await allow()) throw new Error('The app does not have permission to change this folder.');
  const batch = (await history()).find(b => b.id === id), left = [], done = [];
  if (!batch || batch.undone) return { back: 0, left: 0 };
  let back = 0;
  for (const m of [...batch.moves].reverse()) try {
    if (!await find(home.handle, m.to) || await taken(home.handle, m.from) && fold(m.from) !== fold(m.to)) { left.push(m); continue; }
    await move(home.handle, m.to, m.from);
    done.push({ from: m.to, to: m.from });
    back++;
  } catch (e) {
    console.warn(m, e);
    left.push(m);
  }
  if (back) await log(b => b.map(x => x.id === id ? { ...x, undone: Date.now(), left: left.length } : x));
  let bare = 0;
  for (const m of batch.bare || []) if (await dirAt(home.handle, m.to).catch(() => null)) { await dirAt(home.handle, m.from, true); bare++; }
  if (bare && !batch.moves.length) await log(b => b.map(x => x.id === id ? { ...x, undone: Date.now(), left: 0 } : x));
  for (const path of batch.folders || []) await clear(path);
  // The browser refuses to remove a folder that has something in it.
  for (const path of batch.made || []) await dirAt(home.handle, dirOf(path)).then(d => d.removeEntry(nameOf(path))).catch(() => {});
  await followMoves(home.handle, done);
  return { back, bare, left: left.length, added: !!batch.added };
});
// The message after Undo. added: the number of the files that the app copied from outside.
export const undone = ({ back: n, bare = 0, left = 0, added = 0 }) => left ? `${count(n, 'file')} moved back. ${count(left, 'file')} stayed, because it moved again or its old place is in use.`
  : !n && bare ? 'The folder is in its old place.'
  : added && added === n ? `${count(n, 'file is', 'files are')} in the Inbox now.` : `${count(n, 'file')} moved back.${added ? ' The copies are in the Inbox.' : ''}`;
