// The items that wait for a place: loose files at the top of the home folder, and the files and folders in the Inbox.
// Home uses this part for the list To sort, and the Library uses it for the number in the menu.
import { dirOf, find, fold, join, nameOf, stemOf } from '../core/disk.js';
import { hidden, isBook, isBundle, MOST } from '../core/folders.js';
import { GUIDES } from './guides.js';
import { FILE } from './standard.js';
// The files at the top that the app uses. All the other files there are loose, and they wait in the list To sort.
export const OWN = [FILE, ...GUIDES];

export async function list(dir) {
  const out = [];
  for await (const e of dir.values()) out.push(e);
  return out.sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
}
export const look = async (h, path) => {
  const f = await h.getFile();
  return { path, name: h.name, size: f.size, changed: f.lastModified };
};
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
export async function whole(dir, path, empty = false) {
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
// top: the items at the top of the home folder. inbox: the name of the Inbox, if there is one.
// Gives { waiting, inboxDirs }. inboxDirs is the number of the folders that the app cannot move.
export async function newItems(root, top, inbox) {
  const out = { waiting: [], inboxDirs: 0 };
  const wait = async (e, path) => {
    try { out.waiting.push(await look(e, path)); } catch (x) { if (x.name !== 'NotFoundError') console.warn(path, x); }
  };
  for (const e of top) if (e.kind === 'file' && !OWN.includes(e.name) && !hidden(e.name)) await wait(e, e.name);
  if (!inbox) return out;
  const dir = await root.getDirectoryHandle(inbox), all = await list(dir), notes = await bookNotes(dir, all.filter(e => e.kind === 'file').map(e => e.name));
  for (const e of all) {
    if (hidden(e.name) || notes.has(e.name)) continue;
    const path = join(inbox, e.name);
    if (e.kind === 'file') { await wait(e, path); continue; }
    const item = await whole(e, path);
    if (item) out.waiting.push(item); else out.inboxDirs++;
  }
  return out;
}
