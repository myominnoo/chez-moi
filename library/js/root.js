// The Library folder as the code of the Library sees it. Two paths are not in the Library folder: "Archive/…" is "99 Archive/Library/…"
// in the home folder, and "Inbox/…" is "00 Inbox/…" there. Thus the app has one archive and one Inbox, and the details, the history, and
// Undo use one kind of path.
import { dirAt, join, move, taken } from '../../core/disk.js';
import { INBOX as FIRST, locate } from '../../core/folders.js';
import { followMoves } from '../../core/links.js';
import { bringNotes } from '../../core/notes.js';
export const ARCHIVE = 'Archive', INBOX = 'Inbox', SHELF = 'Library', ROOT = '99 Archive';
export const isStored = path => path.startsWith(ARCHIVE + '/');
// The archive of the Library in the home folder.
export const archiveAt = dirs => join(dirs.archive || ROOT, SHELF);

// The path in the home folder for a path of the Library.
export const placeOf = (path, dirs) => isStored(path) ? archiveAt(dirs) + path.slice(ARCHIVE.length) : path.startsWith(`${INBOX}/`) ? (dirs.inbox || FIRST.dir) + path.slice(INBOX.length) : join(dirs.library, path);

// The data of the Library is in the data folder of the app, at the top of the home folder. The code of the Library sees it as ".chez-moi".
const DATA = '.chez-moi', OURS = `${DATA}/library`;
// Moves the data that an older version kept in the Library folder. A file that is already in the new place stays, so nothing is lost.
const bring = (home, shelf) => navigator.locks.request('library-data', async () => {
  const from = join(shelf, DATA), absent = e => { if (e.name === 'NotFoundError') return null; throw e; };
  async function walk(dir, at) {
    for (const h of await Array.fromAsync(dir.values())) {
      const path = join(at, h.name);
      if (h.kind === 'directory') { await walk(h, path); await dir.removeEntry(h.name).catch(() => {}); }
      else if (h.name === '.DS_Store') await dir.removeEntry(h.name).catch(() => {});
      else if (!await taken(home, join(OURS, path))) await move(home, join(from, path), join(OURS, path));
    }
  }
  const old = await dirAt(home, from).catch(absent);
  if (!old) return;
  await walk(old, '');
  // The browser refuses to remove a folder that has something in it.
  await (await dirAt(home, shelf)).removeEntry(DATA).catch(() => {});
});

// Gives the view, or null when the home folder has no Library.
export async function libraryRoot(home) {
  await bringNotes(home).catch(e => console.warn('Notes', e));
  const dirs = await locate(home);
  if (!dirs.library) return null;
  await bring(home, dirs.library);
  const real = await dirAt(home, dirs.library), archive = create => dirAt(home, archiveAt(dirs), create), inbox = dirs.inbox || FIRST.dir;
  const quiet = e => { if (e.name === 'NotFoundError') return null; throw e; };
  return {
    kind: 'directory',
    name: real.name,
    // The folder itself, for functions of the browser that need a real one.
    real,
    // Corrects the links to books that moved, in all the notes. moves: [{ from, to }], as the Library sees them.
    follow: moves => followMoves(home, moves.map(m => ({ from: placeOf(m.from, dirs), to: placeOf(m.to, dirs) }))),
    // An archive or an Inbox from an older version, in the Library folder. mover.js empties it.
    old: name => real.getDirectoryHandle(name).catch(quiet),
    dropOld: name => real.removeEntry(name),
    archive: archiveAt(dirs),
    inbox,
    getDirectoryHandle: (name, o) => name === ARCHIVE ? archive(!!o?.create) : name === INBOX ? dirAt(home, inbox, !!o?.create) : name === DATA ? dirAt(home, OURS, !!o?.create) : real.getDirectoryHandle(name, o),
    getFileHandle: (name, o) => real.getFileHandle(name, o),
    removeEntry: (name, o) => real.removeEntry(name, o),
    isSameEntry: other => real.isSameEntry(other.real || other),
    async *keys() { for await (const h of this.values()) yield h.name; },
    async *values() {
      for await (const h of real.values()) if (![ARCHIVE, INBOX, DATA].includes(h.name)) yield h;
      for (const [name, dir] of [[ARCHIVE, await archive(false).catch(quiet)], [INBOX, await dirAt(home, inbox).catch(quiet)]]) if (dir) yield { kind: 'directory', name, values: () => dir.values() };
    }
  };
}
