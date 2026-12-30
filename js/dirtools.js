// The tools for one folder in the columns of Folders: a new name, an icon, a color, a different folder, and the archive.
// The folders of the first two levels are the structure, so they have no tools. A project has only the archive.
import { ask, icon, place, toast } from '../lib/shared-ui/js/index.js';
import { count, el } from '../core/dom.js';
import { dirOf, join, nameOf } from '../core/disk.js';
import { trouble } from '../core/ui.js';
import { pickFolder } from '../library/js/picker.js';
import { folders } from './edit.js';
import { fixed, home, inHidden, isProject, projectEnd, setFace } from './home.js';
import { clean } from './naming.js';
const ICONS = [
  { icon: 'folder', name: 'Folder' }, { icon: 'briefcase', name: 'Work' }, { icon: 'house', name: 'House' }, { icon: 'users', name: 'People' }, { icon: 'heart-pulse', name: 'Health' }, { icon: 'dumbbell', name: 'Exercise' },
  { icon: 'utensils', name: 'Food' }, { icon: 'wallet', name: 'Money' }, { icon: 'graduation-cap', name: 'Courses' }, { icon: 'book-open', name: 'Reading' }, { icon: 'lightbulb', name: 'Ideas' }, { icon: 'laptop', name: 'Computer' },
  { icon: 'plane', name: 'Travel' }, { icon: 'target', name: 'Target' }, { icon: 'file-text', name: 'Documents' }, { icon: 'notebook-pen', name: 'Notes' }, { icon: 'camera', name: 'Photos' }, { icon: 'archive', name: 'Archive' },
];
const COLORS = [['Red', 15], ['Orange', 45], ['Yellow', 85], ['Green', 145], ['Teal', 190], ['Blue', 250], ['Violet', 300], ['Pink', 345], ['Gray', -1]];
export const hasTools = path => path.split('/').length > 2 && !inHidden(path);

// Puts the color and the icon of the person on a folder in the columns.
export function dress(b, path) {
  const { hue, icon: own } = home.faces[path] || {};
  if (hue != null) { b.style.setProperty('--h', Math.max(0, hue)); if (hue < 0) b.style.setProperty('--c', .02); else b.style.removeProperty('--c'); }
  if (own) b.querySelector('svg').replaceWith(icon(own));
}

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
function choose(anchor, label, list, pick) {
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

// tools: { move(path, dir, name), changed(path) }. Gives the row above the items of an open folder.
export function dirTools(path, { move, changed }) {
  const bar = el('div', 'dir-tools'), why = fixed(path, true), archive = home.dirs.archive || '99 Archive', stored = `${path}/`.startsWith(`${archive}/`);
  bar.setAttribute('role', 'toolbar');
  bar.setAttribute('aria-label', `Tools for the folder ${nameOf(path)}`);
  const tool = (sign, name, run) => {
    const b = el('button');
    b.type = 'button';
    b.append(icon(sign));
    b.title = name;
    b.setAttribute('aria-label', name);
    b.onclick = () => run(b);
    return b;
  };
  // A project moves only after a yes for this one move.
  if (isProject(path)) {
    bar.append(tool('archive', 'Move this project to the Archive', async () => {
      const to = projectEnd(path), n = home.files.filter(f => f.path.startsWith(`${path}/`)).length;
      if (await ask({ title: `Move “${nameOf(path)}” to the Archive?`, text: `The project and its ${count(n, 'file')} go to ${to.split('/').join(' › ')}. You can undo this in the history.`, yes: 'Move to the Archive', icon: 'archive' }) === true) move(path, dirOf(to), nameOf(path), true);
    }));
    return bar;
  }
  const face = change => setFace(path, change).then(() => changed(path)).catch(trouble);
  function rename() {
    const form = el('form', 'naming'), box = el('input'), old = [...bar.childNodes], save = el('button', 'solid');
    let open = true;
    const end = focus => { if (!open) return; open = false; form.replaceWith(...old); if (focus) old[0].focus(); };
    box.value = nameOf(path);
    box.setAttribute('aria-label', 'New name of the folder');
    box.maxLength = 120;
    box.autocomplete = 'off';
    box.spellcheck = false;
    save.append(icon('check'));
    save.title = 'Save (Enter)';
    save.setAttribute('aria-label', 'Save');
    form.append(box, save);
    form.onsubmit = e => {
      e.preventDefault();
      const name = clean(box.value);
      if (!name) return toast('Write a name for the folder.');
      end(true);
      if (name !== nameOf(path)) move(path, dirOf(path), name);
    };
    box.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); end(true); } };
    form.addEventListener('focusout', e => { if (!form.contains(e.relatedTarget)) end(false); });
    bar.replaceChildren(form);
    box.focus();
    box.select();
  }
  const now = () => home.faces[path] || {};
  if (!why) bar.append(tool('pencil', 'Rename this folder', rename));
  bar.append(
    tool('shapes', 'Change the icon', b => choose(b, 'Icon', ICONS.map(i => ({ name: i.name, value: i.icon, on: (now().icon || 'folder') === i.icon, look: x => x.append(icon(i.icon)) })), v => face({ icon: v === 'folder' ? null : v }))),
    tool('palette', 'Change the color', b => choose(b, 'Color', [...COLORS.map(([name, hue]) => ({ name, value: hue, on: now().hue === hue, look: x => { x.className = 'dot'; x.style.setProperty('--h', Math.max(0, hue)); if (hue < 0) x.style.setProperty('--c', .02); } })), { name: 'The usual color', value: null, on: now().hue == null, look: x => x.append(icon('undo-2')) }], v => face({ hue: v }))),
  );
  if (!why) {
    bar.append(tool('folder-down', 'Move to a folder', b => pickFolder(b, { folders: folders().filter(d => !`${d}/`.startsWith(`${path}/`)), current: dirOf(path), books: false, onPick: d => move(path, d) })));
    // The archive keeps the name of the subject, so the folder is easy to find later.
    if (!stored) bar.append(tool('archive', 'Move to the Archive', () => move(path, join(archive, path.split('/')[1]))));
  }
  return bar;
}
