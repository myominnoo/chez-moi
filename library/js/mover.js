// Renames and moves books, with their notes, and can put everything back. The plan is written down before the first file moves,
// so a crash or a closed window half-way leaves nothing unexplained.
import { vault, update, edit, read } from './vault.js';
import { move, free, taken, find, fold, nameOf, dirOf, stemOf, join, readJSON, write, dirAt } from '../../core/disk.js';
import { ARCHIVE, INBOX } from './root.js';
import { markBooks } from '../../core/folders.js';
import { owner } from './notefile.js';
const LOG = 'history.json', MARKS = 'library-status.json', KEEP = 300;
const DETAILS = ['title', 'author', 'year', 'lang', 'ddc', 'summary'];
const pick = b => Object.fromEntries(DETAILS.filter(k => b?.[k] != null).map(k => [k, b[k]]));
const alone = fn => navigator.locks.request('library-move', fn);

export const history = async () => (await read(LOG))?.batches || [];
const log = change => edit(LOG, d => {
  const batches = d?.batches || [];
  const next = change(batches) || batches;
  return { version: 1, batches: next.slice(-KEEP) };
});

// The notes files that belong to a book: the one it uses, or one named after it that says so.
export async function notesOf(root, f, book) {
  const stem = join(dirOf(f.path), stemOf(nameOf(f.path))), out = [];
  for (const path of new Set([book?.notesFile, `${stem}.md`, `${stem} (Library notes).md`, `${stem} (Quire notes).md`].filter(Boolean))) {
    const h = await find(root, path);
    if (!h) continue;
    const who = owner(await (await h.getFile()).text());
    if (
      who
        && (
          who.book === (book?.id || f.book)
            || !book?.id && who.title === f.title && (who.type === 'pdf') === /\.pdf$/i.test(f.path)
        )
    ) out.push(path);
  }
  return out;
}
// Changes the paths everything else is filed under.
function rename(data, moves, forward) {
  const held = moves.map(m => {
    const [a, b] = forward ? [m.from, m.to] : [m.to, m.from], was = data.books[a];
    delete data.books[a];
    return [b, was, m];
  });
  for (const [to, was, m] of held) {
    const next = { ...was };
    if (m.notes?.length && forward) next.notesFile = m.notes[0].to;
    if (m.notes?.length && !forward) next.notesFile = m.notes[0].from;
    const set = forward ? m.set : m.set && m.was;
    if (set) {
      for (const k of DETAILS) if (!forward || k in set) delete next[k];
      Object.assign(next, set);
      for (const k of DETAILS) if (next[k] == null || next[k] === '') delete next[k];
    }
    if (Object.keys(next).length) data.books[to] = next;
  }
}
// The book and its notes, for the links in the notes of the person.
const paths = (list, forward) => list.flatMap(m => [m, ...m.notes || []]).map(x => forward ? { from: x.from, to: x.to } : { from: x.to, to: x.from });
// Read marks made by the reader's own library page are kept under the same paths.
async function marks(root, moves, forward) {
  try {
    const d = await readJSON(root, MARKS);
    if (!d) return;
    let hit = false;
    for (const m of moves) {
      const [a, b] = forward ? [m.from, m.to] : [m.to, m.from];
      if (a !== b && a in d) {
        d[b] = d[a];
        delete d[a];
        hit = true;
      }
    }
    if (hit) await write(root, MARKS, JSON.stringify(d, null, 2));
  } catch (e) { console.warn(e); }
}

// jobs: [{ file, to, set }] where set holds new details for the book. Returns { done, failed } and tells step() how far it is.
export const run = (root, kind, jobs, step = () => {}) => alone(async () => {
  const promised = new Set(), moves = [];
  for (const { file, to, set } of jobs) {
    const same = fold(to) === fold(file.path), target = same ? to : await free(root, to, promised);
    promised.add(fold(target));
    const book = vault.data.books[file.path],
      m = { from: file.path, to: target, set, was: pick(book), notes: [], state: 'planned' };
    if (target !== file.path) for (const n of await notesOf(root, file, book)) {
      const old = join(dirOf(file.path), stemOf(nameOf(file.path))), stem = join(dirOf(target), stemOf(nameOf(target)));
      const to = await free(root, n.startsWith(old) ? stem + n.slice(old.length) : `${stem}.md`, promised);
      promised.add(fold(to));
      m.notes.push({ from: n, to });
    }
    moves.push(m);
  }
  const batch = { id: crypto.randomUUID(), at: new Date().toISOString(), kind, moves };
  await log(all => [...all, batch]);
  let n = 0;
  for (const m of moves) {
    step(++n, moves.length, m);
    try {
      if (m.to !== m.from) {
        await move(root, m.from, m.to);
        for (const x of m.notes) try { await move(root, x.from, x.to); } catch (e) {
          console.error(e);
          x.to = x.from;
          m.error = `Its notes stayed behind: ${e.message}`;
        }
      }
      m.state = 'done';
    } catch (e) {
      console.error(e);
      m.state = 'failed';
      m.error = e.name === 'NotFoundError' ? 'The file is no longer there.' : e.message;
    }
  }
  const done = moves.filter(m => m.state === 'done');
  await update(d => rename(d, done, true));
  await marks(root, done, true);
  await root.follow?.(paths(done, true));
  await log(all => all.map(b => b.id === batch.id ? batch : b));
  return { batch, done, failed: moves.filter(m => m.state === 'failed') };
});

// Puts back a whole batch, or only its move number `one`.
export const undo = (root, id, one, step = () => {}) => alone(async () => {
  const batch = (await history()).find(b => b.id === id),
    todo = batch.moves.filter((m, i) => m.state === 'done' && (one == null || i === one)).reverse(),
    back = [];
  let n = 0;
  for (const m of todo) {
    step(++n, todo.length, m);
    try {
      const wanted = m.from;
      if (m.to !== m.from) {
        if (!await taken(root, m.to)) throw new Error('The file has moved or changed name since.');
        if (fold(m.to) !== fold(m.from)) m.from = await free(root, m.from);
        await move(root, m.to, m.from);
        for (const x of m.notes || []) if (x.to !== x.from) try {
          x.from = fold(x.from) === fold(x.to) ? x.from : await free(root, x.from);
          await move(root, x.to, x.from);
        } catch (e) {
          console.error(e);
          x.from = x.to;
        }
        // A folder that was made for this move and is empty again goes too. One with anything in it stays.
        const dir = dirOf(m.to);
        if (dir && dir !== dirOf(m.from)) try {
          await (await dirAt(root, dirOf(dir))).removeEntry(nameOf(dir));
        } catch {}
      }
      m.state = 'undone';
      delete m.error;
      if (m.from !== wanted) m.error = `Put back as “${nameOf(m.from)}”, because the old name was in use.`;
      back.push(m);
    } catch (e) {
      console.error(e);
      m.error = e.name === 'NotFoundError' ? 'The file is no longer there.' : e.message;
    }
  }
  await update(d => rename(d, back, false));
  await marks(root, back, false);
  await root.follow?.(paths(back, false));
  await log(all => all.map(b => b.id === id ? batch : b));
  return { done: back, failed: todo.filter(m => m.state === 'done') };
});

// An older version kept an archive and an Inbox in the Library folder. This moves each file to the root archive or to the Inbox of the
// home folder, and removes the empty folders. It deletes no file of the person. A file gets a number when its name is in use there, and
// the details and the history follow it. Gives { archive, inbox }: the number of the files.
export const gather = root => alone(async () => {
  const out = { archive: 0, inbox: 0 };
  if (await root.old(ARCHIVE)) out.archive = await gatherOne(root, ARCHIVE);
  if (await root.old(INBOX)) out.inbox = await gatherOne(root, INBOX);
  return out;
});
async function gatherOne(root, place) {
  const changed = new Map(), items = new Set();
  let n = 0;
  async function empty(path) {
    const dir = await dirAt(root.real, path), all = [];
    for await (const h of dir.values()) all.push(h);
    for (const h of all) {
      const from = join(path, h.name);
      if (h.kind === 'directory') {
        await empty(from);
        await dir.removeEntry(h.name).catch(() => {});
        continue;
      }
      if (h.name === '.DS_Store') { await dir.removeEntry(h.name).catch(() => {}); continue; }
      const to = await free(root, from), target = await dirAt(root, dirOf(to), true);
      await h.move(target, nameOf(to));
      if (to !== from) changed.set(from, to);
      items.add(join(root.inbox, to.split('/')[1]));
      n++;
    }
  }
  try { await empty(place); await root.dropOld(place).catch(() => {}); } finally {
    // All the files in the old Inbox were books, also the PDFs.
    if (place === INBOX) await markBooks(items);
    if (changed.size) {
      const now = p => changed.get(p) || p;
      await update(d => {
        d.books = Object.fromEntries(Object.entries(d.books).map(([p, b]) => [now(p), b.notesFile ? { ...b, notesFile: now(b.notesFile) } : b]));
      });
      await log(list => list.map(b => ({ ...b, moves: b.moves.map(m => m.state === 'done' ? { ...m, to: now(m.to), notes: (m.notes || []).map(x => ({ ...x, to: now(x.to) })) } : m) })));
    }
  }
  return n;
}

// After a crash: works out from the folder itself which planned moves happened.
export const recover = root => alone(async () => {
  const all = await history(), open = all.filter(b => b.moves.some(m => m.state === 'planned'));
  if (!open.length) return 0;
  for (const b of open) {
    const now = [];
    for (const m of b.moves.filter(m => m.state === 'planned')) {
      const moved = m.to === m.from || !await taken(root, m.from) && await taken(root, m.to);
      m.state = moved ? 'done' : 'failed';
      if (!moved) {
        m.error = 'Chez Moi was closed before this one.';
        continue;
      }
      for (const x of m.notes) if (await taken(root, x.from)) {
        try { await move(root, x.from, x.to); } catch { x.to = x.from; }
      }
      if (vault.data.books[m.from] || !vault.data.books[m.to]) now.push(m);
    }
    await update(d => rename(d, now, true));
    await marks(root, now, true);
    await root.follow?.(paths(now, true));
  }
  await log(list => list.map(b => open.find(o => o.id === b.id) || b));
  return open.length;
});
