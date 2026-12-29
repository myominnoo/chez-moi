// The home folder: the permission, the scan, the moves, and the history. The app writes the plan of a move before the first
// file moves. Thus the history is correct also when the window closes during the work.
import { dirAt, extOf, find, fold, free, join, move, nameOf, readJSON, taken, write } from '../core/disk.js';
import { able, ALL, allow as permit, allowed, createAll, homeFolder, INBOX, isBook, isNote, LIBRARY_INBOX, locate, PARTS, setHome } from '../core/folders.js';
import { clean, rename } from './para.js';
const LOG = '.chez-moi/history.json', KEEP = 300, LIMIT = 50000;
// The most files in one folder that the app copies or moves as one item.
export const MOST = 5000;
const SKIP = /^(\.|~\$|Icon\r$|desktop\.ini$|Thumbs\.db$)|\.(crdownload|download|part|partial|tmp|icloud)$/i;
const BUNDLE = /\.(app|photoslibrary|musiclibrary|tvlibrary|rtfd|pages|numbers|key|xcodeproj|bundle|framework|sparsebundle)$/i;
const alone = fn => navigator.locks.request('chez-moi-files', fn);

export const home = { handle: null, name: '', open: false, dirs: {}, others: [], files: [], waiting: [], subs: {}, repos: 0, inboxDirs: 0, full: false, vault: null };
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
  const h = await showDirectoryPicker({ id: 'chez-moi', mode: 'readwrite' });
  for await (const name of h.keys()) if (name === '.git') throw new Error('This folder is a code repository. Select a different folder.');
  // The suggestions are for the paths in one folder only.
  const same = await home.handle?.isSameEntry(h);
  Object.assign(home, { handle: h, name: h.name, open: true });
  await setHome(h);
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
// The two settings of Obsidian that put new notes and attachments in the Inbox. The app only reads them.
async function vaultState(inbox) {
  const conf = await readJSON(home.handle, '.obsidian/app.json').catch(() => null) || {}, same = p => !!inbox && String(p || '').replace(/^\/|\/$/g, '') === inbox;
  return { notes: conf.newFileLocation === 'folder' && same(conf.newFileFolderPath), attachments: same(conf.attachmentFolderPath) };
}
// The names of the files that notes link to. A different name can break these links.
export async function linked() {
  const out = new Set(), notes = home.vault ? [...home.files, ...home.waiting.flatMap(f => f.folder ? f.paths.map(p => ({ path: join(f.path, p), name: nameOf(p) })) : [f])].filter(f => isNote(f.name)) : [];
  const add = text => out.add(nameOf(text.split('#')[0].trim()).normalize('NFC').toLowerCase());
  for (let i = 0; i < notes.length; i += 20) await Promise.all(notes.slice(i, i + 20).map(async n => {
    const h = await find(home.handle, n.path).catch(() => null), text = h ? await (await h.getFile()).text() : '';
    for (const m of text.matchAll(/\[\[([^\]|]+)/g)) add(m[1]);
    for (const m of text.matchAll(/\]\(<?([^)>]+)/g)) { let t = m[1]; try { t = decodeURIComponent(t); } catch {} add(t); }
    // A canvas keeps its files as JSON.
    for (const m of text.matchAll(/"file"\s*:\s*"([^"]+)"/g)) add(m[1]);
  }));
  return out;
}
// A folder in the Inbox is one item, and it stays complete. Gives null for a folder that the app must not move.
async function whole(dir, path) {
  const files = [];
  async function walk(d, at) {
    for (const e of await list(d)) {
      if (e.name === '.git' || files.length > MOST) return false;
      const p = join(at, e.name);
      if (e.kind === 'file') files.push(p);
      else if (BUNDLE.test(e.name) || !await walk(e, p)) return false;
    }
    return true;
  }
  if (BUNDLE.test(dir.name) || !await walk(dir, '')) return null;
  const real = files.filter(f => !SKIP.test(nameOf(f)));
  if (!real.length) return null;
  const { size, changed } = await look(await find(dir, real[0]), path);
  return { path, name: dir.name, folder: true, size, changed, paths: files, total: real.length, inside: real.slice(0, 15), books: real.every(isBook) };
}
// Reads the names in the home folder. It does not go into code repositories, apps, or hidden folders.
export async function scan() {
  const top = await list(home.handle), names = top.filter(e => e.kind === 'directory' && !SKIP.test(e.name)).map(e => e.name);
  const next = { dirs: await locate(home.handle), files: [], waiting: [], subs: {}, repos: 0, inboxDirs: 0, full: false, vault: null };
  if (top.some(e => e.name === '.obsidian' && e.kind === 'directory')) next.vault = await vaultState(next.dirs.inbox);
  const known = Object.values(next.dirs);
  next.others = names.filter(n => !known.includes(n));
  const wait = async (e, path) => {
    try { next.waiting.push(await look(e, path)); } catch (x) { if (x.name !== 'NotFoundError') console.warn(path, x); }
  };
  for (const e of top) if (e.kind === 'file' && !SKIP.test(e.name)) await wait(e, e.name);
  if (next.dirs.inbox) for (const e of await list(await home.handle.getDirectoryHandle(next.dirs.inbox))) {
    if (SKIP.test(e.name)) continue;
    if (e.kind === 'file') await wait(e, join(next.dirs.inbox, e.name));
    else {
      const item = await whole(e, join(next.dirs.inbox, e.name));
      if (item) next.waiting.push(item);
      else next.inboxDirs++;
    }
  }
  async function walk(dir, path, part) {
    const all = await list(dir);
    if (all.some(e => e.name === '.git')) return void next.repos++;
    for (const e of all) {
      if (next.files.length >= LIMIT) return void (next.full = true);
      if (SKIP.test(e.name) || e.name === 'node_modules') continue;
      if (e.kind === 'file') next.files.push({ path: join(path, e.name), name: e.name, part });
      else if (!BUNDLE.test(e.name)) await walk(e, join(path, e.name), join(path, e.name) === next.dirs.library ? 'library' : part);
    }
  }
  for (const p of PARTS) if (next.dirs[p.id] && !p.in) {
    const dir = await home.handle.getDirectoryHandle(next.dirs[p.id]);
    next.subs[p.id] = (await list(dir)).filter(e => e.kind === 'directory' && !SKIP.test(e.name) && !BUNDLE.test(e.name) && join(next.dirs[p.id], e.name) !== next.dirs.library).map(e => e.name);
    await walk(dir, next.dirs[p.id], p.id);
  }
  Object.assign(home, next);
}
// The start of a text file, for the AI. The app reads it only when the user permits it.
const TEXT = /^\.(txt|md|markdown|csv|tsv|json|rtf|html?|log|tex)$/i;
export const startText = async file => TEXT.test(extOf(file.name)) ? (await file.slice(0, 2400).text()).replace(/\s+/g, ' ').slice(0, 600) : '';
export async function startOf(f) {
  if (!TEXT.test(extOf(f.name))) return '';
  const h = await find(home.handle, f.path);
  return h ? startText(await h.getFile()) : '';
}

/* Moves */
export const history = async () => (await readJSON(home.handle, LOG))?.batches || [];
async function log(change) {
  const batches = (await readJSON(home.handle, LOG))?.batches || [];
  await write(home.handle, LOG, JSON.stringify({ version: 1, batches: change(batches).slice(-KEEP) }, null, 1));
}
// The place for one item in the home folder, or '' when its folder is not there. item: { name, folder, books }.
export function target(item, r) {
  if (r.keep) return join(home.dirs.inbox, item.folder ? clean(item.name) || 'Folder' : rename(item.name, item.name));
  const dir = home.dirs[r.part];
  if (!dir || r.part === INBOX.id) return '';
  const at = join(dir, clean(r.sub, 60)), book = (item.folder ? item.books : isBook(item.name)) && (r.part === 'library' || fold(at) === fold(home.dirs.library || ''));
  // Only the Library sorts books.
  return join(book ? join(home.dirs.library, LIBRARY_INBOX) : at, item.folder ? clean(r.name) || clean(item.name) || 'Folder' : rename(item.name, r.name));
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
  if (!jobs.length) return { added, failed, gone };
  const id = keep ? '' : newId(), moves = list => list.map(({ from, to }) => ({ from, to })), done = [];
  if (!keep) await log(b => [...b, { id, time: Date.now(), added: true, about: abouts(rows), folders: added.filter(a => a.folder).map(a => a.to), moves: moves(jobs) }]);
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
  if (!keep && done.length < jobs.length) await log(b => b.flatMap(x => x.id !== id ? [x] : done.length ? [{ ...x, moves: moves(done) }] : []));
  const has = a => done.some(j => j.item === a.item), all = a => jobs.every(j => j.item !== a.item || done.includes(j));
  // An item with a failed file stays in the list only if none of its files are there. Thus a second try does not make a second copy.
  for (const a of added) if (has(a) || all(a)) gone.add(a.item.path);
  return { id, added: added.filter(has).map(({ to, folder }) => ({ to, folder })), failed, gone };
});
// Removes the folders that are empty after a move or an undo. The browser refuses to remove a folder that has something in it.
async function clear(path) {
  const dir = await dirAt(home.handle, path).catch(() => null);
  if (!dir) return;
  for (const e of await list(dir)) if (e.kind === 'directory') await clear(join(path, e.name));
  await (await dirAt(home.handle, path.split('/').slice(0, -1).join('/'))).removeEntry(nameOf(path)).catch(() => {});
}
// Moves items that are already in the home folder. A folder moves file by file, because a web app cannot move a folder.
// rows: [{ item, about, part, sub, name }]. Gives { id, moved: the number of items, failed: [{ path, error }] }.
export const apply = rows => alone(async () => {
  if (!await allow()) throw new Error('The app does not have permission to change this folder.');
  const jobs = [], failed = [], folders = [], promised = new Set();
  for (const { item, ...r } of rows) {
    const wanted = target(item, r);
    if (!wanted) { failed.push({ path: item.path, error: 'It has no folder.' }); continue; }
    const to = await free(home.handle, wanted, promised, item.folder);
    promised.add(fold(to));
    if (item.folder) folders.push(to);
    for (const p of item.folder ? item.paths : ['']) jobs.push({ item, from: join(item.path, p), to: join(to, p) });
  }
  if (!jobs.length) return { moved: 0, failed };
  const id = newId(), moves = list => list.map(({ from, to }) => ({ from, to })), done = [];
  await log(b => [...b, { id, time: Date.now(), about: abouts(rows), folders, moves: moves(jobs) }]);
  for (const j of jobs) try {
    await move(home.handle, j.from, j.to);
    done.push(j);
  } catch (e) {
    console.warn(j.from, j.to, e);
    failed.push({ path: j.from, error: e.message });
  }
  if (done.length < jobs.length) await log(b => b.flatMap(x => x.id !== id ? [x] : done.length ? [{ ...x, moves: moves(done) }] : []));
  for (const item of new Set(done.map(j => j.item))) if (item.folder) await clear(item.path);
  return { id, moved: new Set(done.map(j => j.item)).size, failed };
});
// Moves the files of one batch back. A file that is not there now, or whose old place is in use, stays in its place.
export const undo = id => alone(async () => {
  if (!await allow()) throw new Error('The app does not have permission to change this folder.');
  const batch = (await history()).find(b => b.id === id), left = [];
  if (!batch || batch.undone) return { back: 0, left: 0 };
  let back = 0;
  for (const m of [...batch.moves].reverse()) try {
    if (!await find(home.handle, m.to) || await taken(home.handle, m.from) && fold(m.from) !== fold(m.to)) { left.push(m); continue; }
    await move(home.handle, m.to, m.from);
    back++;
  } catch (e) {
    console.warn(m, e);
    left.push(m);
  }
  if (back) await log(b => b.map(x => x.id === id ? { ...x, undone: Date.now(), left: left.length } : x));
  for (const path of batch.folders || []) await clear(path);
  return { back, left: left.length, added: !!batch.added };
});
