// Writes the guide as notes with pictures in Notes, so Obsidian and Folders show it also. The app writes only over its own text and its own
// pictures. A note that the person changed stays, and a note that the person removed does not come back by itself.
import { dirAt, find, free, join, mark, move, readJSON, taken, write } from './disk.js';
import { GUIDE, GUIDE_DIR, guideNote } from './guide.js';
import { PICTURES } from './pictures.js';
const SAVED = '.chez-moi/guide.json', OLD = 'Chez Moi guide.md';
const lock = fn => navigator.locks.request('chez-moi-guide', fn);
const noteFile = part => `${part.note}.md`, stampOf = data => mark(new Blob([data]));
export const guideAt = library => join(library, 'Notes', GUIDE_DIR);
let stamps = null;
// The files of the guide: { name, stamp, data() }.
async function files() {
  stamps ??= Promise.all(GUIDE.map(async part => [noteFile(part), await stampOf(guideNote(part))])).then(Object.fromEntries);
  const known = await stamps;
  return {
    notes: GUIDE.map(part => ({ name: noteFile(part), stamp: known[noteFile(part)], data: () => guideNote(part) })),
    pictures: Object.entries(PICTURES).map(([name, stamp]) => ({
      name: `Pictures/${name}.webp`,
      stamp,
      async data() {
        const r = await fetch(new URL(`../guide/${name}.webp`, import.meta.url));
        if (!r.ok) throw new Error(`The picture ${name} gives error ${r.status}.`);
        return r.blob();
      }
    }))
  };
}
// Writes the files that are new since the last time. saved: { file name: the fingerprint that the app wrote }. again: also a file that is not there.
async function put(root, dir, list, saved, again) {
  let n = 0;
  for (const f of list) {
    if (saved[f.name] === f.stamp && !again) continue;
    const path = join(dir, f.name), h = await find(root, path), now = h && await mark(await h.getFile());
    if (!h && saved[f.name] && !again) continue;
    if (h && now !== f.stamp && now !== saved[f.name]) continue;
    if (now !== f.stamp) await write(root, path, await f.data());
    if (saved[f.name] !== f.stamp) { saved[f.name] = f.stamp; n++; }
  }
  return n;
}
// Before version 0.35.0, the guide was one file at the top level. If the person changed it, it goes to the new folder. If not, to the archive.
async function old(root, dir, archive, print) {
  const h = await find(root, OLD);
  if (!h) return;
  const text = new Uint8Array(await crypto.subtle.digest('SHA-256', await (await h.getFile()).arrayBuffer())), same = [...text].map(b => b.toString(16).padStart(2, '0')).join('') === print;
  await move(root, OLD, await free(root, join(same ? archive : dir, OLD)));
}
// The notes come first. The pictures come later, because the web app downloads them. Gives { pictures: the end of the download }.
export const writeGuide = (root, { library, archive }, again = false) => lock(async () => {
  if (!library) return { pictures: Promise.resolve() };
  const dir = guideAt(library), was = await readJSON(root, SAVED), saved = was?.files || {}, { notes, pictures } = await files();
  if (was?.print) await old(root, dir, archive || '99 Archive', was.print);
  const keep = () => write(root, SAVED, JSON.stringify({ files: saved }));
  if (await put(root, dir, notes, saved, again) || was?.print) await keep();
  if (!again && pictures.every(f => saved[f.name] === f.stamp)) return { pictures: Promise.resolve() };
  // Each picture that is complete counts, also when the connection stops before the end.
  return { pictures: lock(async () => { try { await put(root, dir, pictures, saved, again); } finally { await keep(); } }) };
});
// The place of one note of the guide in Notes, for Settings, Help. A note that is not there comes back.
export async function openGuide(root, dirs, name) {
  const part = GUIDE.find(p => p.name === name) || GUIDE[0], path = join(guideAt(dirs.library), noteFile(part));
  if (!await taken(root, path)) await (await writeGuide(root, dirs, true)).pictures.catch(console.warn);
  return join(GUIDE_DIR, noteFile(part));
}
