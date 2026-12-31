// The books in the Organize window (core/organize.js): names with “Author - Title”, Dewey subjects, duplicates, the archive, and the history.
// Each move goes through mover.js, so the notes and the reading place move with the book.
import { count, el } from '../../core/dom.js';
import * as catalog from './catalog.js';
import { run, undo, history, notesOf } from './mover.js';
import { entry } from './vault.js';
import * as prefs from '../../core/prefs.js';
import { button, card, day, lead, nothing } from '../../core/organize.js';
import { size } from '../../core/ui.js';
import { complete, owner } from '../../core/ai.js';
import { visit } from '../../core/full.js';
import { permit } from '../../core/consent.js';
import { nameOf, dirOf, stemOf, join, fold } from '../../core/disk.js';
import { GENERAL, isDewey, explain, folderFor } from './dewey.js';
import { pickFolder } from './picker.js';
import { safe, guess, fileName } from './names.js';
import { ARCHIVE, placeOf } from './root.js';
import { homeFolder, locate } from '../../core/folders.js';
import { BOOK } from './book.js';
import { followMoves } from '../../core/links.js';
const top = d => d.split('/')[0], KIND = { file: 'folder-pen', auto: 'wand-sparkles', archive: 'archive', edit: 'pencil', restore: 'archive-restore' };

// win: the Organize window. folder: the books (folder.js). picture(f): the cover. openPath(f): opens a book. moved(): runs after books moved.
export function bookPart({ win, folder, toast, picture, openPath, moved = () => {} }) {
  // The name of these preferences is from the first version, because the files of the person have it.
  const usual = { online: true, every: true, version: 2 }, known = prefs.get('organise', {}),
    // Before version 2, two of the options were off, and each change saved all of them.
    opt = { ...usual, ...known.version && known }, edits = new Map(), root = () => folder.root(), subjects = () => folder.dirs().map(top);
  let looked = false, old = true, reading = null, dirs = {};
  prefs.on('organise', v => Object.assign(opt, v));
  // The path in the home folder. The window compares it with the selected folder.
  const full = path => placeOf(path, dirs);
  async function ready() {
    dirs = await locate(await homeFolder());
    // The Library page follows its folder. A different page reads it when the window opens.
    // A second drawing waits for the same reading, as in js/organize.js.
    if (old) { old = false; reading = (async () => { try { await folder.fresh?.(); } catch (e) { old = true; throw e; } })(); }
    await reading;
    if (!catalog.loaded()) await catalog.load();
  }

  async function move(kind, jobs, words = 'Moving', told) {
    const { batch, done, failed } = await run(root(), kind, jobs, (n, of) => win.state(`${words} ${n} of ${of}…`));
    await catalog.carry(done);
    win.changed();
    await folder.moved(done.map(m => [m.from, m.to]));
    await moved();
    const left = done.filter(m => m.error).length;
    if (told && done.length && !left) toast(told, { label: 'Undo', run: () => back(batch) });
    else toast(
      failed.length ? `${count(failed.length, 'book')} did not move. ${failed[0].error} Refer to the history.`
        : left ? `${count(left, 'book')} moved without the notes. Refer to the history.`
        : kind === 'archive' ? `${count(done.length, 'book is', 'books are')} in the Archive.`
        : kind === 'restore' ? `${count(done.length, 'book is', 'books are')} in the old place.`
        : `${count(done.length, 'book')} renamed or moved.`,
      done.length && !left ? { label: 'Undo', run: () => back(batch) } : undefined
    );
    return done;
  }
  const back = (batch, one) => win.work('The app moves the books back…', async () => {
    const { done, failed } = await undo(root(), batch.id, one, (n, of) => win.state(`${n} of ${of} moved back…`));
    win.changed();
    await catalog.carry(done.map(m => ({ from: m.to, to: m.from })));
    await folder.moved(done.map(m => [m.to, m.from]));
    await moved();
    toast(failed.length ? `${count(failed.length, 'book')} did not move back. ${failed[0].error}` : `${count(done.length, 'book')} moved back.`);
  }, false);
  // A name that the person changed says more than the details from the search.
  function details(r) {
    if (r.name === r.first) return r.set;
    const g = guess(r.name);
    return { ...r.set, title: g.title, author: g.author };
  }

  /* One book, changed from the Library */
  const clash = (to, path) => folder.all().some(x => x.path !== path && fold(x.path) === fold(to));
  const change = (f, to, set, told) => win.work('Saving…', () => move('edit', [{ file: f, to, set }], 'Moving', told), false);
  // The subject number follows the folder, unless a finer number that belongs there is known.
  const number = (dir, ...all) => isDewey(top(dir)) ? all.find(n => n && folderFor(n, subjects()) === top(dir)) || dir.slice(0, 3) : '';
  async function file(f, dir) {
    if (dirOf(f.path) === dir) return toast(`The book is already in ${dir}.`);
    const to = join(dir, nameOf(f.path));
    if (clash(to, f.path)) return toast(`${dir} already has a book with this name. Look in Duplicates.`);
    await change(f, to, { ddc: number(dir, entry(f.path)?.ddc) }, `Moved to ${dir}.`);
  }
  // Asks an AI about one book. Gives { title, author, ddc, dir, summary }, each only if the app could examine it, or null when the person says no.
  async function fill(f, signal) {
    const m = await win.model();
    if (!m) throw new Error(win.noAI());
    if (!catalog.loaded()) await catalog.load();
    if (!await consent(m, 1)) return null;
    let bad;
    await catalog.catalogue([{ path: f.path, f }], folder, async (q, o) => {
      try { return await complete(m, q, o); } catch (e) { bad = e; throw e; }
    }, m.name || m.id.split('/').pop(), signal, () => {});
    signal.throwIfAborted();
    const got = catalog.found(f.path);
    if (!got || got.failed) throw new Error(bad?.message || 'The app cannot use the answer of the AI. Try again, or select a different model.');
    return { ...got, dir: got.ddc ? folderFor(got.ddc, subjects()) : '' };
  }
  const consent = (m, n) => permit(m, 'agreedBooks', count(n, 'book'), 'the file name and up to 3,500 characters from the first pages of each book. This can count toward your plan or cost money.');

  /* To review */
  function suggest() {
    const all = folder.all().filter(f => !folder.stored(f.path)), shelves = subjects(),
      // New books are in the list To sort, so a book has one approval only.
      out = all.filter(f => !folder.waiting(f.path)).map(f => catalog.suggest(f, shelves, opt.every));
    // Two books cannot have one name, so the person decides: it is often a duplicate.
    const names = Map.groupBy([...all.map(f => ({ to: fold(f.path), path: f.path })), ...out.filter(r => r.change).map(r => ({ to: fold(join(r.dir, r.name)), path: r.path }))], x => x.to);
    for (const r of out) if (r.change && !r.doubt && names.get(fold(join(r.dir, r.name))).some(x => x.path !== r.path)) {
      r.doubt = 'Another book has this name, so look in Duplicates first';
      r.sure = r.gap = false;
    }
    return out;
  }
  const check = () => win.work('The app examines your books…', async (signal, tell) => {
    looked = true;
    if (opt.online) await catalog.lookup(suggest(), signal, (n, of) => tell(`${n} of ${of} titles on Open Library…`));
  });
  const apply = some => move('file', some.map(r => ({ file: r.f, to: join(r.dir, r.name), set: details(r) })));
  function asRow(r) {
    const was = edits.get(r.path), what = r.f.title || nameOf(r.path), base = join(r.dir, r.name);
    r.first = r.name;
    r.tick = r.change;
    if (was?.base === base) Object.assign(r, was.now);
    const put = now => { Object.assign(r, now); edits.set(r.path, { base, now: { ...edits.get(r.path)?.now, ...now } }); };
    return Object.assign(r, {
      id: r.path, what, was: full(r.path), apply, why: r.from.length ? `From ${r.from.join(', ')}.` : '', picture: picture(r.f), put,
      dirText: d => d || 'Top of the folder', rename: t => safe(t) || stemOf(r.first),
      folders: (b, onPick) => pickFolder(b, { folders: folder.dirs(), current: r.dir, onPick }),
      open: !r.f.shut && (() => openPath(r.f)),
      leave: async () => { await catalog.decline([r]); edits.delete(r.path); },
      ai: !r.f.shut && BOOK.test(r.path) && (() => win.work(`The AI reads ${what}…`, async signal => {
        const got = await fill(r.f, signal);
        if (!got) return;
        const title = got.title || r.set.title, author = got.author || r.set.author;
        Object.assign(r.set, { title, author, ...got.ddc && { ddc: got.ddc } });
        put({ ...(got.title || got.author) && { name: fileName(author, title, r.path.slice(stemOf(r.path).length).toLowerCase()) }, ...got.dir && { dir: got.dir }, tick: true });
      })),
    });
  }
  const option = (key, text) => {
    const l = el('label', 'check'), b = el('input');
    b.type = 'checkbox';
    b.checked = opt[key];
    b.onchange = () => { opt[key] = b.checked; prefs.save('organise', opt); if (key === 'every') win.draw(); };
    l.append(b, text);
    return l;
  };
  // Gives the rows, and the parts above and below them. inScope(path) tells if a path is in the selected folder.
  async function review(inScope) {
    await ready();
    const every = suggest().filter(r => inScope(full(r.path))), gaps = every.filter(r => r.gap && !r.declined && (!r.look || looked || !opt.online)), opts = el('div', 'opts');
    const rows = every.filter(r => (r.change || r.doubt === 'The title is not clear') && !r.declined).map(asRow).sort((a, b) => !!a.doubt - !!b.doubt || a.path.localeCompare(b.path, undefined, { numeric: true }));
    opts.append(option('online', 'Look for the titles on Open Library (it gets only the title)'), option('every', 'Also examine books that already have a Dewey folder'));
    const head = [lead('The app suggests the name “Author - Title” and a Dewey subject for each book. Nothing moves before you select the books, and then select Rename and move.', button('solid', 'search', looked ? 'Examine again' : 'Examine my books', check), button('quiet', 'circle-question-mark', 'About Dewey numbers', () => explain(folder.dirs())))];
    head[0].append(opts);
    const kept = await folder.kept(), fresh = folder.all().filter(f => folder.waiting(f.path)).length;
    if (kept.length) head.push(card(`${count(kept.length, 'book is', 'books are')} only in this browser`, 'Move them to the Inbox, with your reading place. The app examines each copy before it removes the one in the browser.', button('quiet', 'inbox', 'Move to the folder', () => win.work('The app moves the books…', () => folder.bringIn(), false))));
    if (fresh) { const c = card(`${count(fresh, 'new book')} in the Inbox`, 'To sort shows the author, the title, and the subject of each new book. Approve them there.', button('quiet', 'inbox', 'Open To sort', () => { win.close(); visit(new URL('../../#sort', import.meta.url).href); })); c.id = 'org-new'; head.push(c); }
    if (gaps.length) head.push(win.helper({
      head: `${count(gaps.length, 'book')} without all details`, can: 'An AI can read the first pages and suggest the title, the author, and the subject. The app compares each answer with the book.', sends: 'The first pages of each book go', go: `Suggest for ${count(gaps.length, 'book')}`,
      async run(m) {
        if (owner(m) && !await consent(m, gaps.length)) return;
        await win.work('The AI reads the first pages…', async (signal, tell) => {
          const n = await catalog.catalogue(gaps, folder, (q, o) => complete(m, q, o), m.name || m.id.split('/').pop(), signal, (n, of, r) => tell(`${n} of ${of}: ${r.title || nameOf(r.path)}`));
          toast(n ? `The AI found details for ${count(n, 'book')}.` : 'The app cannot use the answers of the AI.');
        });
      },
    }));
    const end = [];
    if (!rows.length) end.push(nothing('circle-check', looked ? 'All names and folders are correct.' : every.length ? 'The file names show no problem. Select Examine my books to look for more.' : 'There are no books in this folder.'));
    if (catalog.declined()) end.push(button('link', 'undo-2', `Show ${count(catalog.declined(), 'suggestion')} again that you did not want`, async () => { await catalog.again(); win.draw(); }));
    return { top: head, rows, end };
  }

  /* Duplicates */
  const worth = f => {
    const b = entry(f.path) || {};
    return (f.noted ? 100 : 0) + (b.opened ? 10 : 0) + (b.pct || 0) * 10 + (isDewey(f.path) && !f.path.startsWith(GENERAL) ? 4 : 0) + (guess(f.path, f).tidy ? 3 : 0) + (folder.waiting(f.path) ? -5 : 0) + (f.cover ? 1 : 0);
  };
  async function twins(inScope, signal, tell) {
    await ready();
    const got = (await catalog.duplicates(folder.all().filter(f => !folder.stored(f.path)), folder, signal, (n, of) => tell(`${n} of ${of} books…`))).filter(g => g.files.some(f => inScope(full(f.path))));
    if (signal.aborted) return [];
    for (const g of got) for (const f of g.files) f.noted = (await notesOf(root(), f, entry(f.path)).catch(() => [])).length > 0;
    return got.map(g => {
      const files = g.files.map(f => {
        const b = entry(f.path) || {};
        return { f, path: full(f.path), name: nameOf(f.path), dir: dirOf(full(f.path)), noted: f.noted, worth: worth(f), picture: picture(f), open: !f.shut && (() => openPath(f)), facts: [size(f.size), b.pct ? `${Math.round(b.pct * 100)}% read` : 'Not started', f.noted ? 'Has notes' : 'No notes', `Changed ${day.format(f.time)}`] };
      });
      return {
        kind: g.kind, files, apart: () => catalog.separate(g.files),
        async archive(keep, others) {
          const done = await archive(others.map(o => o.f));
          await redirect(done.map(m => ({ from: full(m.to), to: keep.path })));
          return done.length;
        },
      };
    });
  }
  // The links in the notes go from the archived copy to the copy that stays.
  const redirect = async pairs => { if (pairs.length) await followMoves(await homeFolder(), pairs); };

  /* Archive and History */
  const archive = files => move('archive', files.map(f => ({ file: f, to: `${ARCHIVE}/${f.path}` })), 'Archiving');
  async function archived() {
    await ready();
    const past = (await history()).flatMap(b => b.moves).filter(m => m.state === 'done'), from = f => past.findLast(m => m.to === f.path)?.from || f.path.slice(ARCHIVE.length + 1);
    return folder.all().filter(f => folder.stored(f.path)).map(f => {
      const to = from(f);
      return { id: full(f.path), name: nameOf(f.path), from: dirOf(full(to)), size: size(f.size), picture: picture(f), open: BOOK.test(f.path) && !f.shut && (() => openPath(f)), restore: () => win.work('Restoring…', () => move('restore', [{ file: f, to }], 'Restoring'), false) };
    });
  }
  // Tells what one change did: "Tide.pdf moved to 150 Psychology", or "2 books renamed".
  function summary({ kind, moves }) {
    const to = new Set(moves.map(m => dirOf(m.to))), stay = moves.every(m => dirOf(m.from) === dirOf(m.to));
    const did = kind === 'archive' ? 'archived' : kind === 'edit' && stay ? 'edited' : stay ? 'renamed' : `${kind === 'restore' ? 'restored' : 'moved'} to ${to.size === 1 ? folder.shown([...to][0]) || 'the top of the Library' : count(to.size, 'folder')}`;
    return `${moves.length === 1 ? nameOf(moves[0].to) : count(moves.length, 'book')} ${did}`;
  }
  async function past() {
    await ready();
    return (await history()).filter(b => b.moves.length).map(b => {
      const left = b.moves.filter(m => m.state === 'done').length, bad = b.moves.filter(m => m.state === 'failed').length, gone = b.moves.length - bad - left;
      return {
        id: b.id, sign: KIND[b.kind] || KIND.file, time: +new Date(b.at), text: summary(b), undone: !left && gone > 0, undo: left && (() => back(b)),
        note: [left && gone && `${gone} undone`, bad && `${bad} did not move`].filter(Boolean).join(', '),
        files: b.moves.map((m, k) => ({ from: full(m.from), to: full(m.to), note: m.error || (m.state === 'undone' ? 'Undone' : m.to === m.from ? 'Details changed' : ''), undo: m.state === 'done' && b.moves.length > 1 && (() => back(b, k)) })),
      };
    });
  }
  return {
    review, twins, archived, past, file, fill, clash, helper: win.helperName, stale: () => { old = true; },
    archive: files => win.work('Archiving…', () => archive(files), false),
    change(f, to, set, ddc) {
      const other = dirOf(to) !== dirOf(f.path);
      return change(f, to, { ...set, ...other && { ddc: number(dirOf(to), ddc, entry(f.path)?.ddc) } }, other ? `Saved in ${dirOf(to)}.` : 'Saved.');
    },
  };
}
