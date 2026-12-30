// The icons and the colors that the person selected for folders. Folders and Notes use the same file, so a folder looks the same in both.
import { icon, place } from '../lib/shared-ui/js/index.js';
import { readJSON, write } from './disk.js';
import { el } from './dom.js';
const FILE = '.chez-moi/folders.json';
const ICONS = [
  { icon: 'folder', name: 'Folder' }, { icon: 'briefcase', name: 'Work' }, { icon: 'house', name: 'House' }, { icon: 'users', name: 'People' }, { icon: 'heart-pulse', name: 'Health' }, { icon: 'dumbbell', name: 'Exercise' },
  { icon: 'utensils', name: 'Food' }, { icon: 'wallet', name: 'Money' }, { icon: 'graduation-cap', name: 'Courses' }, { icon: 'book-open', name: 'Reading' }, { icon: 'lightbulb', name: 'Ideas' }, { icon: 'laptop', name: 'Computer' },
  { icon: 'plane', name: 'Travel' }, { icon: 'target', name: 'Target' }, { icon: 'file-text', name: 'Documents' }, { icon: 'notebook-pen', name: 'Notes' }, { icon: 'camera', name: 'Photos' }, { icon: 'archive', name: 'Archive' },
];
export const COLORS = [['Red', 15], ['Orange', 45], ['Yellow', 85], ['Green', 145], ['Teal', 190], ['Blue', 250], ['Violet', 300], ['Pink', 345], ['Gray', -1]];
// The file: { path: { icon, hue } }. The paths start in the home folder.
export const readFaces = async home => await readJSON(home, FILE).catch(() => null) || {};
// change(all) changes the object. Gives the new object.
export const saveFaces = (home, change) => navigator.locks.request('chez-moi-faces', async () => {
  const all = await readFaces(home);
  change(all);
  await write(home, FILE, JSON.stringify(all));
  return all;
});
// null removes the icon or the color.
export const setFace = (home, path, set) => saveFaces(home, all => {
  const face = Object.fromEntries(Object.entries({ ...all[path], ...set }).filter(([, v]) => v != null));
  if (Object.keys(face).length) all[path] = face; else delete all[path];
});
// A folder keeps its icon and its color in the new place. The old path also keeps them, for Undo. moved: [{ path, at }]
export async function keepFaces(home, moved) {
  const add = all => Object.fromEntries(moved.flatMap(({ path, at }) => Object.entries(all).filter(([p]) => `${p}/`.startsWith(`${path}/`)).map(([p, face]) => [at + p.slice(path.length), face]))), now = await readFaces(home);
  return Object.keys(add(now)).length ? saveFaces(home, all => Object.assign(all, add(all))) : now;
}

/* The small window with the choices */
export const iconList = now => ICONS.map(i => ({ name: i.name, value: i.icon, on: now === i.icon, look: x => x.append(icon(i.icon)) }));
const pop = el('div', 'picker faces');
pop.popover = 'auto';
let from = null;
pop.addEventListener('toggle', e => { if (e.newState === 'closed') { from?.setAttribute('aria-expanded', false); if (pop.contains(document.activeElement) || document.activeElement === document.body) from?.focus({ preventScroll: true }); } });
pop.onkeydown = e => {
  const all = [...pop.querySelectorAll('button')], i = all.indexOf(document.activeElement), by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 6, ArrowUp: -6 }[e.key];
  if (e.key !== 'Escape') e.stopPropagation();
  if (by) { e.preventDefault(); all[Math.max(0, Math.min(all.length - 1, i + by))].focus(); }
};
// list: [{ name, on, look(button), value }]
export function pickFace(anchor, label, list, pick) {
  document.body.append(pop);
  from = anchor;
  pop.setAttribute('role', 'group');
  pop.setAttribute('aria-label', label);
  pop.replaceChildren(...list.map(o => {
    const b = el('button');
    b.type = 'button';
    b.title = o.name;
    b.setAttribute('aria-label', o.name);
    b.setAttribute('aria-pressed', o.on);
    o.look(b);
    b.onclick = () => { pop.hidePopover(); if (!o.on) pick(o.value); };
    return b;
  }));
  pop.showPopover();
  anchor.setAttribute('aria-expanded', true);
  place(pop, anchor, 268, 170);
  (pop.querySelector('[aria-pressed=true]') || pop.firstChild).focus();
}
