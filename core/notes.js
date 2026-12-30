// The place of Notes in the home folder. Before version 0.40.0, Notes was a folder in the Library. This moves it, with its links and its icons.
import { absent, dirAt, dirOf, fold, free, join, move, safeName, write } from './disk.js';
import { partAt } from './daynote.js';
import { keepFaces } from './faces.js';
import { isNote, locate, NOTES } from './folders.js';
import { relink } from '../library/js/markdown.js';
// The pages, the days, and the Library can write to the same notes, so all changes wait for each other.
export const noteLock = fn => navigator.locks.request('library-notes', fn);
// A name that Mac, Windows, and the links of Obsidian accept.
export const noteName = t => safeName(t, 120, '#^[\\]').trim();
const oldNotes = dirs => dirs.library ? join(dirs.library, 'Notes') : '';
// The place of a file that an older version saved with its full path.
export const newPlace = (path, dirs) => { const old = oldNotes(dirs); return old && fold(path).startsWith(`${fold(old)}/`) ? join(dirs.notes || NOTES.dir, path.slice(old.length + 1)) : path; };

// Corrects the links with the full path, in all the notes of the home folder. The part of the app in a day note gets new links from its data.
async function correct(home, dirs) {
  const aim = t => { const next = newPlace(t, dirs); return next === t ? '' : next; }, fix = t => relink(t, aim);
  async function walk(dir, path) {
    const all = await Array.fromAsync(dir.values());
    if (all.some(h => h.name === '.git')) return;
    for (const h of all) {
      if (h.name.startsWith('.') || h.name === 'node_modules') continue;
      const at = join(path, h.name);
      if (h.kind === 'directory') { await walk(h, at); continue; }
      if (!isNote(h.name) || !/\.md$/i.test(h.name)) continue;
      const text = await (await h.getFile()).text(), p = partAt(text), next = p ? fix(text.slice(0, p[0])) + text.slice(...p) + fix(text.slice(p[1])) : fix(text);
      if (next !== text) await write(home, at, next);
    }
  }
  await walk(home, '');
}
// Moves each file, and never replaces one. The old folders go last, so a move that stopped continues at the next start.
export const bringNotes = home => noteLock(async () => {
  const dirs = await locate(home), from = oldNotes(dirs), old = from && await dirAt(home, from).catch(absent);
  if (!old) return false;
  const to = dirs.notes ||= NOTES.dir, subs = [];
  async function walk(dir, at) {
    for (const h of await Array.fromAsync(dir.values())) {
      const path = join(at, h.name);
      if (h.kind === 'directory') { subs.push(path); await dirAt(home, join(to, path), true); await walk(h, path); }
      else if (h.name === '.DS_Store') await dir.removeEntry(h.name).catch(() => {});
      else await move(home, join(from, path), await free(home, join(to, path)));
    }
  }
  await dirAt(home, to, true);
  await walk(old, '');
  await keepFaces(home, [{ path: from, at: to }]);
  await correct(home, dirs);
  // The browser refuses to remove a folder that has something in it.
  for (const s of ['', ...subs].reverse()) { const p = join(from, s); await (await dirAt(home, dirOf(p))).removeEntry(p.split('/').pop()).catch(() => {}); }
  return true;
});
