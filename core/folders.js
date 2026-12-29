// The home folder and the preset folders in it. All parts of the app use this one permission.
import { database, values } from './db.js';
export const INBOX = { id: 'inbox', name: 'Inbox', dir: '00 Inbox', icon: 'inbox', about: 'New files that wait for a folder', also: [] };
export const PARTS = [
  { id: 'projects', name: 'Projects', dir: '01 Projects', icon: 'target', about: 'Work with a goal and an end date', also: ['project'] },
  { id: 'areas', name: 'Areas', dir: '02 Areas', icon: 'refresh-cw', about: 'Duties without an end date, such as health, money, or home', also: ['area'] },
  { id: 'resources', name: 'Resources', dir: '03 Resources', icon: 'folder-open', about: 'Subjects and reference material that can be useful later', also: ['resource'] },
  { id: 'obsidian', name: 'Obsidian', dir: '04 Obsidian', icon: 'notebook-pen', about: 'Markdown notes for Obsidian', also: ['obsidian notes', 'obsidian vault'] },
  { id: 'library', name: 'Library', dir: '05 Library', icon: 'library', about: 'Books to read', also: ['books', 'book library'] },
  { id: 'archive', name: 'Archive', dir: '99 Archive', icon: 'archive', about: 'Completed or inactive items', also: ['archives'] },
];
export const ALL = [INBOX, ...PARTS];
export const partOf = id => ALL.find(p => p.id === id);

// Finds the preset folders that are already there. "Projects", "01 Projects", and "1. projects" are equal.
const plain = name => name.replace(/^\d+[\s._-]*/, '').trim().toLowerCase();
export function place(names) {
  const out = {};
  for (const p of ALL) {
    const hit = names.includes(p.dir) ? p.dir : [...names].sort().find(n => [p.name.toLowerCase(), ...p.also].includes(plain(n)));
    if (hit) out[p.id] = hit;
  }
  return out;
}


// The Library has an Inbox of its own. It gives each book a name and a subject, so other parts only put books there.
export const LIBRARY_INBOX = 'Inbox';
export const isBook = name => /\.(epub|pdf|mobi|azw3?|fb2|djvu|cbz|cbr)$/i.test(name);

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
// Runs when a different window of the app selects a different home folder.
export const onHome = fn => news?.addEventListener('message', e => { if (e.data === 'home') fn(); });
// Permission for the home folder is also permission for the folders in it. Call allow() from a click.
export const allowed = async h => !!h && await h.queryPermission(RW) === 'granted';
export const allow = async h => await allowed(h) || !!h && await h.requestPermission(RW) === 'granted';
// The preset folder in the home folder, or null when it is not there.
export async function partFolder(handle, id) {
  const names = [];
  for await (const e of handle.values()) if (e.kind === 'directory') names.push(e.name);
  const name = place(names)[id];
  return name ? handle.getDirectoryHandle(name) : null;
}
