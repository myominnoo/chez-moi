// The home folder and the preset folders in it. All parts of the app use this one permission.
import { database, values } from './db.js';
import { dirAt, join } from './disk.js';
export const INBOX = { id: 'inbox', name: 'Inbox', dir: '00 Inbox', icon: 'inbox', hue: 250, about: 'New files that wait for a folder', also: [] };
const JOURNAL = { id: 'journal', in: 'areas', name: 'Journal', dir: '20 Journal', icon: 'notebook-pen', about: 'One note for each day', also: ['daily notes', 'diary'] };
// The Library is a folder in Resources. It is a part of its own, because only the Library sorts books.
export const PARTS = [
  { id: 'projects', name: 'Projects', dir: '01 Projects', icon: 'target', hue: 35, about: 'Work with a goal and an end date', also: ['project'] },
  { id: 'areas', name: 'Areas', dir: '02 Areas', icon: 'refresh-cw', hue: 150, about: 'Duties without an end date, such as health, money, or home', also: ['area'] },
  { id: 'resources', name: 'Resources', dir: '03 Resources', icon: 'folder-open', hue: 300, about: 'Subjects and reference material that can be useful later', also: ['resource'] },
  { id: 'library', in: 'resources', name: 'Library', dir: '30 Library', icon: 'library', about: 'All books', also: ['books', 'book library'] },
  { id: 'archive', name: 'Archive', dir: '99 Archive', icon: 'archive', hue: 300, gray: true, about: 'Completed or inactive items', also: ['archives'] },
];
export const ALL = [INBOX, ...PARTS.slice(0, 2), JOURNAL, ...PARTS.slice(2)];
// Each PARA folder has a color, and the folders in it have the same color. The Archive is gray, because its items are not active.
export const partOf = id => ALL.find(p => p.id === id);

// Finds the preset folders that are already there. "Projects", "01 Projects", and "1. projects" are equal.
export const plain = name => name.replace(/^\d+[\s._-]*/, '').trim().toLowerCase();
const match = (p, names) => names.includes(p.dir) ? p.dir : [...names].sort().find(n => [p.name.toLowerCase(), ...p.also].includes(plain(n)));
// Gives the path of each preset folder that is there: { projects: '01 Projects', library: '03 Resources/30 Library' }.
export async function locate(handle) {
  const out = {}, lists = {};
  for (const p of ALL) {
    if (p.in && !out[p.in]) continue;
    const at = p.in ? out[p.in] : '';
    if (!lists[at]) {
      lists[at] = [];
      for await (const e of (await dirAt(handle, at)).values()) if (e.kind === 'directory') lists[at].push(e.name);
    }
    const hit = match(p, lists[at]);
    if (hit) out[p.id] = join(at, hit);
  }
  return out;
}
export async function createAll(handle) {
  const have = await locate(handle);
  for (const p of ALL) if (!have[p.id]) await dirAt(handle, have[p.id] = join(p.in ? have[p.in] : '', p.dir), true);
}

// The Library has an Inbox of its own. It gives each book a name and a subject, so other parts only put books there.
export const LIBRARY_INBOX = 'Inbox';
export const isBook = name => /\.(epub|pdf|mobi|azw3?|fb2|djvu|cbz|cbr)$/i.test(name);
// The most files in one folder that the app copies or moves as one item.
export const MOST = 5000;
// Files that Obsidian finds by name.
export const isNote = name => /\.(md|canvas|base)$/i.test(name);

const kv = values(database('chez-moi', 1, d => d.createObjectStore('kv')), 'kv');
export const get = kv.get;
export const set = kv.set;

const RW = { mode: 'readwrite' }, KEY = 'home', news = globalThis.BroadcastChannel && new BroadcastChannel('chez-moi');
export const able = () => 'showDirectoryPicker' in window;
export const homeFolder = async () => await get(KEY).catch(() => null) || null;
export async function setHome(handle) {
  await set(KEY, handle);
  news?.postMessage('home');
}
// Asks for a home folder. Call it from a click.
export async function pickHome() {
  const h = await showDirectoryPicker({ id: 'chez-moi', mode: 'readwrite' });
  for await (const name of h.keys()) if (name === '.git') throw new Error('This folder is a code repository. Select a different folder.');
  await setHome(h);
  return h;
}
// Runs when a different window of the app selects a different home folder.
export const onHome = fn => news?.addEventListener('message', e => { if (e.data === 'home') fn(); });
// Permission for the home folder is also permission for the folders in it. Call allow() from a click.
export const allowed = async h => !!h && await h.queryPermission(RW) === 'granted';
export const allow = async h => await allowed(h) || !!h && await h.requestPermission(RW) === 'granted';
// The preset folder in the home folder, or null when it is not there.
export async function partFolder(handle, id) {
  const path = (await locate(handle))[id];
  return path ? dirAt(handle, path) : null;
}
