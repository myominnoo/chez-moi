// The files and the notes in the Organize window (core/organize.js): the review with the folder standard, duplicates, the archive, and the history.
// All moves go through home.js, so the links in the notes and the history stay correct.
import { count } from '../core/dom.js';
import { button, card, day, lead, nothing, words } from '../core/organize.js';
import { dirOf, find, fold, join, nameOf, readJSON, stemOf, write } from '../core/disk.js';
import { isBook } from '../core/folders.js';
import { allLinks, followMoves, linkIndex } from '../core/links.js';
import { options } from '../core/options.js';
import { mini, size } from '../core/ui.js';
import { visit } from '../core/full.js';
import { kindOf } from '../core/written.js';
import { pickFolder } from '../library/js/picker.js';
import * as disk from './home.js';
import { home } from './home.js';
import { permitFiles, suggest } from './ai.js';
import { clean } from './naming.js';
import { ofApp, tidy, tidyNotes } from './tidy.js';
// The answers of the person: the suggestions that they do not want, and the files that are not duplicates.
const FILE = '.chez-moi/organize.json', MANY = 60, PIECE = 8e6, EDGE = 64e3, STEP = 16;
const COPY = /(?: \(\d+\)|[ -]+copy(?: \d+)?)$/i;
const change = edit => navigator.locks.request('chez-moi-organize', async () => {
  const data = { left: [], apart: [], ...await readJSON(home.handle, FILE) };
  edit(data);
  await write(home.handle, FILE, JSON.stringify(data, null, 1));
});
// Runs fn for each item, some at the same time.
async function each(list, fn, signal, tell = () => {}) {
  for (let i = 0; i < list.length && !signal?.aborted; i += STEP) { await Promise.all(list.slice(i, i + STEP).map(fn)); tell(Math.min(i + STEP, list.length), list.length); }
}
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const bytes = async blob => new Uint8Array(await blob.arrayBuffer());
// The start, the middle, and the end of a file. Most files that are different have a difference there, so the app does not read all the data.
const sample = async f => {
  const mid = Math.max(0, Math.floor(f.size / 2) - EDGE / 2), parts = f.size <= 3 * EDGE ? [f] : [f.slice(0, EDGE), f.slice(mid, mid + EDGE), f.slice(-EDGE)];
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', await new Blob(parts).arrayBuffer()))].join();
};
// Compares all the data in pieces, so a very large file does not fill the memory.
async function equal(a, b, signal) {
  if (a.size <= 3 * EDGE) return true;
  for (let i = 0; i < a.size; i += PIECE) {
    signal.throwIfAborted();
    if (!same(...await Promise.all([a, b].map(f => bytes(f.slice(i, i + PIECE)))))) return false;
  }
  return true;
}

// win: the Organize window. openFile(path): shows a file. fresh(): reads the home folder again. before(): runs before files move.
// after(): runs after files moved.
export function filePart({ win, toast, openFile, fresh = () => {}, before = () => {}, after }) {
  const edits = new Map();
  let stale = true, reading = null, seen = null, checked = null, answers = { left: [], apart: [] };
  async function ready() {
    // A second drawing, for example after a click on a tab, waits for the same reading. Without this, it shows the old list.
    if (stale) { stale = false; checked = null; reading = (async () => { try { await fresh(); } catch (e) { stale = true; throw e; } })(); }
    await reading;
    if (seen !== home.files) { seen = home.files; checked = null; }
    answers = { left: [], apart: [], ...await readJSON(home.handle, FILE).catch(e => { console.warn(FILE, e); return null; }) };
  }
  const inArchive = path => !!home.dirs.archive && path.startsWith(`${home.dirs.archive}/`), book = path => isBook(path) && disk.bookPath(path) !== null;

  /* Changes */
  // list: [{ path, to, note }]. told(n) gives the message.
  async function move(list, told) {
    if (!list.length) return [];
    await before();
    const r = await disk.moveAll(list), { moved, failed } = r;
    // An answer “Keep as it is” stays with its file.
    const to = key => { const m = moved.find(m => key === m.path || key.startsWith(`${m.path}/`) || key.startsWith(`${m.path}#`)); return m ? m.at + key.slice(m.path.length) : key; };
    if (answers.left.some(k => to(k) !== k)) await change(d => { d.left = d.left.map(to); });
    win.changed();
    await after();
    const bad = failed.length ? ` ${count(failed.length, 'item')} did not move. ${failed[0].error}` : '';
    toast(moved.length ? `${told(moved.length)}${r.links ? ` The app corrected the links in ${count(r.links, 'note')}.` : ''}${bad}` : bad.trim(), moved.length ? { label: 'Undo', run: () => back(r.ids, r.books) } : undefined);
    return moved;
  }
  const back = (ids, books = []) => win.work('The app moves the files back…', async () => {
    const sum = { back: 0, bare: 0, left: 0, added: 0 };
    await before();
    for (const id of books) sum.back += await disk.unshelve(id);
    for (const id of ids) { const r = await disk.undo(id); sum.back += r.back; sum.bare += r.bare || 0; sum.left += r.left; if (r.added) sum.added += r.back; }
    win.changed();
    await after();
    toast(disk.undone(sum));
  }, false);

  /* To review */
  async function notes() {
    const mine = home.files.filter(f => f.part === 'notes' && /\.md$/i.test(f.name) && !ofApp(f.path, home.dirs)), out = [], index = linkIndex([disk.allPaths()], home.dirs), links = new Map(await allLinks(home.handle, mine.map(f => f.path)));
    await each(mine, async ({ path }) => {
      const h = await find(home.handle, path), text = h && await (await h.getFile()).text();
      if (text == null || kindOf(path, text)) return;
      // A link to a day that has no note yet is usual.
      out.push({ path, text, lost: (links.get(path) || []).filter(t => !/^\d{4}-\d\d-\d\d$/.test(nameOf(t)) && !index.resolve(t, dirOf(path))) });
    });
    return tidyNotes(out, { archiveFor: disk.archiveFor }).sort((a, b) => a.path.localeCompare(b.path, 'en', { numeric: true }));
  }
  async function examine() {
    if (checked) return checked;
    const now = home.files, paths = now.filter(f => f.part !== 'library' && f.part !== 'notes' && f.part !== 'archive').map(f => f.path);
    const files = tidy(paths, { dirs: home.dirs, standard: home.standard, linked: await disk.linked() }), all = [...files, ...await notes()];
    if (now === home.files) checked = all;
    return all;
  }
  const keyOf = r => r.lost ? `${r.path}#links` : r.path;
  const apply = some => {
    const go = some.filter(r => join(r.dir, r.name) !== r.path);
    if (!go.length) return toast('The selected items already have this name and this folder.');
    return move(go.map(r => ({ path: r.path, to: join(r.dir, r.name), note: r.note })), n => `${count(n, 'item')} renamed or moved.`);
  };
  function asRow(r) {
    const id = keyOf(r), was = edits.get(id), base = join(r.dir, r.name), what = nameOf(r.path), first = r.name;
    const row = { ...r, id, what, was: r.path, why: r.why.join(' '), tick: !r.doubt && base !== r.path, apply, picture: mini(r.path, '', r.folder), leave: async () => { await change(d => { d.left = [...new Set([...d.left, id])]; }); edits.delete(id); } };
    if (!r.folder) row.open = () => openFile(r.path);
    if (r.fixed) return row;
    if (was?.base === base) Object.assign(row, was.now);
    row.put = now => { Object.assign(row, now); edits.set(id, { base, now: { ...edits.get(id)?.now, ...now } }); };
    row.dirText = words;
    row.rename = t => clean(t) || (r.folder ? first : stemOf(first));
    row.folders = (b, onPick) => pickFolder(b, { folders: r.note ? noteDirs() : disk.folders().filter(d => !r.folder || !`${d}/`.startsWith(`${r.path}/`)), current: row.dir, books: false, onPick });
    if (r.gap) row.ai = async () => { const m = await win.model(); if (m) ask(m, [r]); else toast(win.noAI()); };
    return row;
  }
  const noteDirs = () => [home.dirs.notes, ...new Set(home.files.filter(f => f.part === 'notes' && !ofApp(f.path, home.dirs)).map(f => dirOf(f.path)))].filter((d, i, all) => all.indexOf(d) === i);
  // The AI gives a name and a folder. The person must select each of its suggestions.
  async function ask(m, rows) {
    if (!await permitFiles(m, rows.length)) return;
    await win.work('The app reads the first pages…', async (signal, tell) => {
      const list = [], got = new Set();
      for (const r of rows) {
        const f = await disk.itemAt(r.path);
        signal.throwIfAborted();
        if (f) list.push({ ...f, about: '', start: options.contents ? await disk.startOf(f).catch(() => '') : '' });
      }
      tell(`The AI examines ${count(list.length, 'file')}…`);
      await suggest(m, list, home.subs, { signal, linked: await disk.linked(), shelves: home.shelves, standard: home.standard, inside: disk.inside, found(all, done) {
        for (const [path, a] of all) {
          const to = a.part && disk.target({ name: nameOf(path) }, a), r = rows.find(r => r.path === path);
          if (!to || !r) continue;
          got.add(path);
          edits.set(path, { base: join(r.dir, r.name), now: { name: nameOf(to), dir: dirOf(to), doubt: a.ask ? a.ask.text : '', why: a.why, tick: false } });
        }
        tell(`${done} of ${count(list.length, 'file')} examined`);
      } });
      toast(got.size ? `The AI has a suggestion for ${count(got.size, 'file')}. Examine each one before you select it.` : 'The AI found no place for these files.');
    });
  }
  async function review(inScope, where) {
    await ready();
    const all = (await examine()).filter(r => inScope(r.path)), left = new Set(answers.left), rows = all.filter(r => !left.has(keyOf(r))).map(asRow), hidden = all.length - rows.length;
    const gaps = rows.filter(r => r.gap && !edits.has(r.id)), wait = where ? 0 : home.waiting.length, onlyNotes = where && disk.inNotes(where), top = [lead(`${onlyNotes ? 'The app looks for titles that are not clear, empty notes, and links that lead to no file.' : 'The app compares each file with your folder standard and your rules for names. It also examines your notes.'} Nothing moves before you select the items, and then select Rename and move.`)], end = [];
    if (wait) end.push(card(`${count(wait, 'item')} in the Inbox`, 'To sort shows a folder and a name for each new item. Approve them there.', button('quiet', 'inbox', 'Open To sort', () => { win.close(); visit(new URL('../#sort', import.meta.url).href); })));
    if (gaps.length) top.push(win.helper({ head: `${count(gaps.length, 'file')} without a clear name or folder`, can: `An AI can read the names and the first pages, and suggest a name and a folder.${gaps.length > MANY ? ` It examines ${MANY} files at a time.` : ''}`, sends: 'The names and the first pages go', go: `Suggest for ${count(Math.min(gaps.length, MANY), 'file')}`, run: m => ask(m, gaps.slice(0, MANY)) }));
    if (!rows.length) end.unshift(nothing('circle-check', onlyNotes ? 'The app found no problem in these notes.' : 'All names and folders agree with the standard.'));
    if (hidden) end.push(button('link', 'undo-2', `Show ${count(hidden, 'suggestion')} again that you did not want`, async () => { const gone = new Set(all.map(keyOf)); await change(d => { d.left = d.left.filter(k => !gone.has(k)); }); win.draw(); }));
    const sure = r => !r.doubt, order = list => [...list.filter(sure), ...list.filter(r => !sure(r))];
    return { top, end, rows, groups: [['Files to rename or move', order(rows.filter(r => !r.folder && !r.note))], ['Folders that are not in the standard', rows.filter(r => r.folder)], ['Notes', order(rows.filter(r => r.note))]].filter(([, some]) => some.length) };
  }

  /* Duplicates */
  async function twins(inScope, signal, tell) {
    await ready();
    const paths = [...home.files.filter(f => !inArchive(f.path) && !ofApp(f.path, home.dirs) && (f.part !== 'library' || isBook(f.name))).map(f => f.path), ...home.waiting.filter(f => !f.folder).map(f => f.path)], files = new Map();
    await each(paths, async p => { const f = await disk.fileOf(p).catch(() => null); if (f?.size) files.set(p, f); }, signal, (n, of) => tell(`${n} of ${of} files…`));
    const equals = [], likely = [...Map.groupBy(files.keys(), p => files.get(p).size).values()].filter(g => g.length > 1 && !g.every(book));
    const marks = new Map();
    await each(likely.flat(), async p => { marks.set(p, await sample(files.get(p)).catch(() => p)); }, signal, (n, of) => tell(`${n} of ${of} files with an equal size…`));
    for (const g of likely) {
      if (signal.aborted) return [];
      for (const some of Map.groupBy(g, p => marks.get(p)).values()) {
        const sets = [];
        for (const p of some) {
          let hit = null;
          for (const s of sets) if (await equal(files.get(s[0]), files.get(p), signal)) { hit = s; break; }
          if (hit) hit.push(p); else sets.push([p]);
        }
        equals.push(...sets.filter(s => s.length > 1 && !s.every(book)));
      }
    }
    // “Plan (2).docx” near “Plan.docx”, with different data.
    const together = new Map(equals.flatMap(s => s.map(p => [p, s]))), at = new Map([...files.keys()].map(p => [fold(p), p])), near = new Map();
    for (const p of files.keys()) {
      const name = nameOf(p), stem = stemOf(name), main = COPY.test(stem) && at.get(fold(join(dirOf(p), stem.replace(COPY, '') + name.slice(stem.length))));
      if (main && !book(p) && (!together.has(p) || together.get(p) !== together.get(main))) near.set(main, [...near.get(main) || [main], p]);
    }
    // The files that the notes link to, and not only their names.
    const lists = disk.allPaths(), index = linkIndex([lists], home.dirs), linked = new Set((await allLinks(home.handle, lists)).flatMap(([p, list]) => list.map(t => index.resolve(t, dirOf(p))))), apart = new Set(answers.apart);
    const worth = p => (linked.has(p) ? 6 : 0) + (book(p) ? 5 : 0) + (p.startsWith(`${home.dirs.inbox}/`) || !p.includes('/') ? 0 : 4) + (COPY.test(stemOf(nameOf(p))) ? 0 : 3) + Math.min(p.split('/').length, 4) / 4;
    return [...equals.map(files => ['same', files]), ...[...near.values()].map(files => ['copy', files])].map(([kind, list]) => ({ kind, list, key: list.map(p => `${p}|${files.get(p).size}`).sort().join('\n') })).filter(g => g.list.some(inScope) && !apart.has(g.key)).map(({ kind, list, key }) => ({
      kind,
      files: list.map(path => ({ path, name: nameOf(path), dir: dirOf(path) || home.name, worth: worth(path), picture: mini(path), open: () => openFile(path), facts: [size(files.get(path).size), linked.has(path) && 'A note links to it', `Changed ${day.format(files.get(path).lastModified)}`] })),
      apart: () => change(d => { d.apart = [...d.apart, key]; }),
      async archive(keep, others) {
        const moved = await move(others.map(o => ({ path: o.path, to: disk.archiveFor(o.path), note: disk.inNotes(o.path) })), n => `${count(n, 'copy is', 'copies are')} in the Archive.`);
        // The links go to the file that the person keeps.
        await followMoves(home.handle, moved.map(m => ({ from: m.at, to: keep.path })));
        return moved.length;
      },
    }));
  }

  /* Archive */
  // The old place of an item, from the history or from its folder in the Archive. It is '' when the app does not know the place.
  function origin(path, folder, past) {
    for (const b of past) {
      const m = b.moves.findLast(m => folder ? m.to.startsWith(`${path}/`) : m.to === path);
      if (!m) continue;
      if (!folder) return m.from;
      const end = m.to.slice(path.length);
      if (m.from.endsWith(end)) return m.from.slice(0, -end.length);
    }
    const { dirs, subs } = home, [top, ...rest] = path.slice(dirs.archive.length + 1).split('/');
    if (!rest.length) return '';
    if (top === 'Notes' && dirs.notes) return join(dirs.notes, ...rest);
    if (dirs.projects && top === nameOf(dirs.projects)) return join(dirs.projects, ...rest);
    const part = ['areas', 'resources', 'projects'].find(p => dirs[p] && subs[p]?.includes(top));
    return part ? join(dirs[part], top, ...rest) : '';
  }
  async function archived() {
    await ready();
    const past = (await disk.history()).filter(b => !b.undone).reverse(), top = home.dirs.archive, items = new Map();
    for (const f of home.files) if (inArchive(f.path) && disk.shelfPath(f.path) === null) {
      const parts = f.path.split('/'), note = parts[1] === 'Notes', path = note ? f.path : parts.slice(0, 3).join('/');
      if (!items.has(path)) items.set(path, { path, note, folder: path !== f.path, n: 0 });
      items.get(path).n++;
    }
    return [...items.values()].map(({ path, note, folder, n }) => {
      const from = origin(path, folder, past), go = to => win.work('Restoring…', () => move([{ path, to, note }], () => `${nameOf(path)} is in ${words(dirOf(to))}.`), false);
      return {
        id: path, name: nameOf(path), from: dirOf(from), size: folder ? count(n, 'file') : '', picture: mini(path, '', folder), open: !folder && (() => openFile(path)),
        // Without a known place, the person selects the folder.
        restore: b => from ? go(from) : pickFolder(b, { folders: disk.folders().filter(d => !`${d}/`.startsWith(`${top}/`)), current: '', books: false, onPick: d => go(join(d, nameOf(path))) }),
      };
    });
  }

  /* History */
  async function past() {
    return (await disk.history()).map(b => {
      const moves = b.moves.length ? b.moves : b.bare || [], dirs = new Set(moves.map(m => dirOf(m.to))), one = b.folders?.length === 1 ? b.folders[0] : dirOf(moves[0]?.to || '');
      const what = b.moves.length === 1 ? nameOf(b.moves[0].to) : b.moves.length ? count(b.moves.length, 'file') : 'Empty folder', stored = moves.length && moves.every(m => inArchive(m.to));
      const did = b.added ? 'copied' : stored ? 'archived' : b.moves.length && moves.every(m => dirOf(m.from) === dirOf(m.to)) ? 'renamed' : 'moved';
      return { id: b.id, sign: b.added ? 'copy' : stored ? 'archive' : did === 'renamed' ? 'folder-pen' : 'arrow-right', time: b.time, about: b.about, undone: b.undone, undo: () => back([b.id]), files: moves.map(m => ({ from: b.added ? '' : m.from, to: m.to })),
        text: did === 'renamed' ? `${what} renamed` : did === 'archived' ? `${what} archived` : `${what} ${did} to ${b.folders?.length === 1 || dirs.size === 1 ? words(one) || home.name : count(dirs.size, 'folder')}` };
    });
  }
  // All the folders that the person can select in the window.
  async function folders() {
    await ready();
    const all = new Set(Object.values(home.dirs));
    for (const d of home.tree) all.add(d);
    for (const f of home.files) for (let d = dirOf(f.path); d && !all.has(d); d = dirOf(d)) all.add(d);
    return [...all].filter(d => d !== home.dirs.inbox && !disk.inHidden(d)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  }
  return { review, twins, archived, past, folders, stale: () => { stale = true; checked = null; } };
}
