// Notes of the time blocks. A note is a usual note in Notes, so Obsidian and the Library show it. The two links are plain text:
// the note has “Day: [[2026-05-04]]”, and the Journal file of that day has a link to the note beside the time block.
import { dirAt, find, fold, free, join, nameOf, safeName, write } from '../core/disk.js';
import { visit } from '../core/full.js';
import { links } from '../library/js/markdown.js';
import { all, change, of } from './days.js';
import { home } from './home.js';
const MEET = /\b(meetings?|calls?|appointments?|interviews?)\b/i, MD = /\.md$/i, RECENT = 90;
const top = () => home.dirs.library ? join(home.dirs.library, 'Notes') : '';
const lock = fn => navigator.locks.request('library-notes', fn);
const clean = t => safeName(t, 120, '#^[\\]').trim();
export const hasNotes = () => home.open && !!top();
// The name that a person sees: the folders in Notes and the title.
export const nameOfNote = path => (path.startsWith(`${top()}/`) ? path.slice(top().length + 1) : path).replace(MD, '');
// The paths of all the notes in the home folder.
export async function notes() {
  const out = [];
  async function walk(dir, at) {
    for await (const h of dir.values()) {
      if (h.name.startsWith('.')) continue;
      // The files of the days are not notes of a block.
      if (h.kind === 'directory') { if (join(at, h.name) !== home.dirs.journal) await walk(h, join(at, h.name)); }
      else if (MD.test(h.name)) out.push(join(at, h.name));
    }
  }
  try { await walk(await dirAt(home.handle, top()), top()); } catch (e) { if (e.name !== 'NotFoundError') throw e; }
  return out.sort((a, b) => nameOf(b).localeCompare(nameOf(a), undefined, { numeric: true }));
}
const textOf = async path => { const h = await find(home.handle, path); return h && (await h.getFile()).text(); };
const hasDay = (text, k) => links(text).some(t => nameOf(t).replace(MD, '') === k);

// Makes a note for a block and gives its path. name: “Folder/Title”, or nothing for the usual one.
export const makeNote = (k, what, name = '') => lock(async () => {
  const parts = (name || `${MEET.test(what) ? 'Meetings/' : ''}${k} ${what.replaceAll('/', ' ')}`).replace(MD, '').split('/').map(clean).filter(Boolean);
  const path = await free(home.handle, `${join(top(), ...parts.length ? parts : [k])}.md`);
  await write(home.handle, path, `Day: [[${k}]]\n\n${MEET.test(what) ? '## Notes\n\n\n## Next steps\n\n- [ ] \n' : ''}`);
  return path;
});
// Writes the link to the day at the end of a note that is already there.
export const linkNote = (k, path) => lock(async () => {
  const text = await textOf(path);
  if (text == null) throw new Error('That note is not in its folder now.');
  if (!hasDay(text, k)) await write(home.handle, path, `${text.trimEnd()}${text.trim() ? '\n\n' : ''}Day: [[${k}]]\n`);
  return path;
});

// The path of the note of a block now, or ''. A different app, or the Library, can move a note or give it a new name. The app then
// looks for the same name, and after that for the only note with a link to this day that no block has.
async function seek(k, block, list) {
  if (await find(home.handle, block.note)) return block.note;
  list ??= await notes();
  const same = list.filter(p => fold(nameOf(p)) === fold(nameOf(block.note)));
  if (same.length) return same.length === 1 ? same[0] : '';
  const used = new Set((of(k).blocks || []).map(b => b.note)), hits = [];
  for (const p of list) if (!used.has(p) && hasDay(await textOf(p) || '', k)) hits.push(p);
  return hits.length === 1 ? hits[0] : '';
}
const point = (k, id, path) => change(k, r => { const b = r.blocks?.find(b => b.id === id); if (b) b.note = path; });
// Corrects the links of the last days after a scan.
export async function followNotes() {
  if (!hasNotes()) return;
  let list;
  for (const k of all().slice(-RECENT)) for (const b of of(k).blocks || []) {
    if (!b.note || await find(home.handle, b.note)) continue;
    const path = await seek(k, b, list ??= await notes());
    if (path) await point(k, b.id, path);
  }
}
export async function openNote(k, block) {
  const path = await seek(k, block);
  if (!path) throw new Error('The note of this block is not in Notes now. Open the block to select a different note.');
  if (path !== block.note) await point(k, block.id, path);
  sessionStorage.libraryGo = JSON.stringify({ open: path.slice(top().length + 1) });
  visit('library/#notes');
}
// Makes the usual note for a block, and opens it.
export async function addNote(k, block) {
  const note = await makeNote(k, block.what || block.area);
  await point(k, block.id, note);
  await openNote(k, { ...block, note });
}
