// The notes of the person: plain Markdown files in the folder "04 Notes". Obsidian opens the same files.
// The app never writes over a change from a different app, and it never deletes a note. A removed note goes to the Archive.
import { dirAt, dirOf, fileAt, find, fold, free, join, move, nameOf, safeName, stemOf, taken, webPath, write } from '../../core/disk.js';
import { both } from '../../core/daynote.js';
import { homeFolder, locate, NOTES } from '../../core/folders.js';
import { owner } from './notefile.js';
import { brief, links, relink } from './markdown.js';
// The folder of the notes in the Archive.
const STORE = 'Notes';
const MD = /\.md$/i;
// The photos of the meals. The list does not show this folder.
const PHOTOS = 'Journal/Photos';
export const titleOf = path => nameOf(path).replace(MD, '');
// A name that Mac, Windows, and the links of Obsidian accept.
export const clean = t => safeName(t, 120, '#^[\\]').trim();
const lock = fn => navigator.locks.request('library-notes', fn);

export function initNotebook({ folder, changed }) {
  // home: the home folder. where: the paths of the main folders in it.
  let list = [], dirs = [], ready = false, where = {}, home = null;
  const full = path => join(where.notes || NOTES.dir, path);
  const file = async path => { const h = await find(home, full(path)); return h && h.getFile(); };
  const make = (path, f, text) => ({ path, title: titleOf(path), dir: dirOf(path), size: f.size, time: f.lastModified, text, links: links(text), brief: brief(text), own: !owner(text) });
  const put = n => { list = [...list.filter(x => x.path !== n.path), n]; };
  const tell = () => { list.sort((a, b) => b.time - a.time); changed(); };
  // Reads the folder again. It opens only the files that are new or changed.
  let reading = null;
  const refresh = () => reading ??= (async () => {
    if (await folder.access() !== 'granted') { list = []; dirs = []; ready = false; return changed(); }
    const old = new Map(list.map(n => [n.path, n])), now = [], subs = [];
    home = await homeFolder();
    where = await locate(home);
    async function walk(dir, base) {
      for await (const h of dir.values()) {
        if (h.name.startsWith('.')) continue;
        if (h.kind === 'directory') { if (base + h.name !== PHOTOS) subs.push(base + h.name); await walk(h, `${base}${h.name}/`); }
        else if (MD.test(h.name)) {
          const f = await h.getFile(), was = old.get(base + h.name);
          now.push(was?.size === f.size && was.time === f.lastModified ? was : make(base + h.name, f, await f.text()));
        }
      }
    }
    try { await walk(await dirAt(home, full('')), ''); } catch (e) { if (e.name !== 'NotFoundError') throw e; }
    const same = ready && now.length === list.length && now.every(n => old.get(n.path) === n) && subs.sort().join('\n') === dirs.join('\n');
    list = now;
    dirs = subs.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    ready = true;
    if (!same) tell();
  })().finally(() => { reading = null; });

  const all = () => list.filter(n => n.own);
    // The notes with one title. A search in all the titles for each link is slow. Each change makes a new list, and then a new index.
  let index = {};
  function titled(name) {
    if (index.list !== list) index = { list, by: Map.groupBy(list, n => fold(n.title)) };
    return index.by.get(name) || [];
  }
  function resolve(target, from = '') {
    const key = fold(target).replace(MD, ''), bare = key.split('/').pop(), deep = key.includes('/');
    const hits = titled(bare).filter(n => !deep || `/${fold(full(n.path)).replace(MD, '')}`.endsWith(`/${key.replace(/^(\.{0,2}\/)+/, '')}`));
    const note = hits.find(n => n.dir === dirOf(from)) || hits.sort((a, b) => a.path.length - b.path.length)[0];
    if (note) return { note };
    const book = folder.files().find(f => fold(nameOf(f.path)) === bare || fold(stemOf(nameOf(f.path))) === bare);
    return book ? { book } : null;
  }
  const leads = (target, names) => { const name = fold(nameOf(target)).replace(MD, ''); return names.some(n => fold(n) === name); };
  const only = title => titled(fold(title)).length < 2;
  const nameFor = path => only(titleOf(path)) ? titleOf(path) : full(path).replace(MD, '');
  // Writes the new targets in all notes. aim(target, note) gives the new target, or nothing. Each note is read again first.
  async function correct(jobs, aim) {
    let n = 0;
    for (const { path, note } of jobs) {
      const f = await file(path), text = f && await f.text(), next = f && relink(text, t => aim(t, note));
      if (!f || next === text) continue;
      await write(home, full(path), next);
      put(make(path, await file(path), next));
      n++;
    }
    return n;
  }
  async function create(title, text = '', dir = '') {
    return lock(async () => {
      await dirAt(home, full(dir), true);
      const path = (await free(home, full(join(dir, `${clean(title) || 'New note'}.md`)))).slice(full('').length + 1);
      await write(home, full(path), text);
      put(make(path, await file(path), text));
      tell();
      return path;
    });
  }
  // A folder with all its files. A web app cannot move a folder, so carry() moves it file by file.
  // Then it removes the empty folders. The browser refuses to remove a folder that has something in it.
  async function parcel(path) {
    const files = [], subs = [''], again = async () => { await reading?.catch(() => {}); await refresh(); };
    async function walk(d, base) {
      for await (const h of d.values()) if (h.kind === 'file') files.push(base + h.name); else { subs.push(base + h.name); await walk(h, `${base}${h.name}/`); }
    }
    async function clear(path) {
      for (const s of [...subs].reverse()) { const p = join(path, s); await (await dirAt(home, dirOf(p)).catch(() => null))?.removeEntry(nameOf(p)).catch(() => {}); }
    }
    // If one file cannot move, the files before it go back.
    async function carry(from, to) {
      const done = [];
      try {
        for (const s of subs) await dirAt(home, join(to, s), true);
        for (const p of files) { await move(home, join(from, p), join(to, p)); done.push(p); }
      } catch (e) {
        for (const p of done) await move(home, join(to, p), join(from, p)).catch(console.warn);
        await clear(to);
        throw e;
      } finally { await again(); }
      await clear(from);
      await again();
    }
    await walk(await dirAt(home, path), '');
    return { files, carry };
  }
  return {
    refresh, resolve, create, all, full, nameFor,
    // All the folders, also a folder that has only folders.
    dirs() {
      const out = new Set();
      for (let d of [...dirs, ...list.map(n => n.dir)]) for (; d && !out.has(d); d = dirOf(d)) out.add(d);
      return [...out].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    },
    ready: () => ready,
    get: path => list.find(n => n.path === path),
    // Only a link with the correct name can lead there, so the app looks at the other links no more.
    back: path => all().filter(n => n.path !== path && n.links.some(t => leads(t, [titleOf(path)]) && resolve(t, n.path)?.note?.path === path)),
    about: book => all().filter(n => n.links.some(t => leads(t, [nameOf(book), stemOf(nameOf(book))]) && resolve(t, n.path)?.book?.path === book)),
    async read(path) { return (await file(path))?.text() ?? null; },
    // base: the text that the person started from. Gives { ok }, { other: the text of a different app }, or { gone }.
    save: (path, text, base) => lock(async () => {
      const f = await file(path), now = f && await f.text();
      if (!f) return { gone: true };
      if (now !== text) {
        // The app can write the data of a day at the same time. That is a different part of the note, so both changes stay.
        const next = now === base ? text : both(text, base, now);
        if (next == null) return { other: now };
        await write(home, full(path), next);
        put(make(path, await file(path), next));
        tell();
        return { ok: true };
      }
      put(make(path, await file(path), text));
      tell();
      return { ok: true };
    }),
    append: (path, more) => lock(async () => {
      const f = await file(path);
      if (!f) throw new Error('That note is not in the folder now.');
      const text = await f.text(), next = `${text.trimEnd()}${text.trim() ? '\n\n' : ''}${more}\n`;
      await write(home, full(path), next);
      put(make(path, await file(path), next));
      tell();
    }),
    // A new title or a new folder. The links in the other notes of this folder change too. Gives the new path and the number of notes.
    rename: (path, to) => lock(async () => {
      if (fold(path) !== fold(to) && await taken(home, full(to))) throw Object.assign(new Error(`A note with the name “${titleOf(to)}” is already in that folder.`), { plain: true });
      const jobs = list.map(note => ({ note, path: note.path === path ? to : note.path, hits: new Set(note.links.filter(t => leads(t, [titleOf(path)]) && resolve(t, note.path)?.note?.path === path)) })).filter(j => j.hits.size);
      await move(home, full(path), full(to));
      const was = list.find(n => n.path === path);
      list = list.filter(n => n.path !== path);
      put({ ...was, path: to, title: titleOf(to), dir: dirOf(to) });
      const hits = new Map(jobs.map(j => [j.note, j.hits])), title = nameFor(to);
      const n = await correct(jobs, (t, note) => {
        if (!hits.get(note).has(t)) return;
        const next = t.includes('/') || title.includes('/') ? full(to).replace(MD, '') : title;
        return MD.test(t) ? `${next}.md` : next === t ? '' : next;
      });
      tell();
      return { path: to, links: n };
    }),
    // A new name for a folder. The links that have the path of the folder change too.
    renameDir: (dir, name) => lock(async () => {
      const to = join(dirOf(dir), name), same = fold(to) === fold(dir);
      if (!same && await taken(home, full(to))) throw Object.assign(new Error(`A folder with the name “${name}” is already there.`), { plain: true });
      const deep = t => t.includes('/'), now = path => path.startsWith(`${dir}/`) ? to + path.slice(dir.length) : path, hits = new Map();
      for (const n of list) for (const t of n.links.filter(deep)) { const at = resolve(t, n.path)?.note?.path; if (at?.startsWith(`${dir}/`)) hits.set(`${n.path}\n${t}`, now(at)); }
      const jobs = list.filter(n => n.links.some(t => hits.has(`${n.path}\n${t}`))).map(n => ({ note: n, path: now(n.path) })), { carry } = await parcel(full(dir));
      // If only the capital letters change, the disk finds this same folder. Thus use a temporary name first.
      const spare = same && await free(home, full(`${dir} (moving)`), undefined, true);
      if (spare) await carry(full(dir), spare);
      await carry(spare || full(dir), full(to));
      await correct(jobs, (t, note) => { const at = hits.get(`${note.path}\n${t}`); return at && (MD.test(t) ? full(at) : full(at).replace(MD, '')); });
      tell();
      return to;
    }),
    addDir: dir => lock(async () => { await dirAt(home, full(dir), true); dirs = [...new Set([...dirs, dir])].sort(); tell(); }),
    // Moves the note to the Archive. Gives a function that moves it back.
    archive: path => lock(async () => {
      const from = full(path), to = await free(home, join(where.archive || '99 Archive', STORE, path));
      await move(home, from, to);
      list = list.filter(n => n.path !== path);
      tell();
      return () => lock(async () => { const again = await free(home, from); await move(home, to, again); await refresh(); return again.slice(full('').length + 1); });
    }),
    // Moves a folder with all its files to the Archive. Gives { count: the number of notes, undo }.
    archiveDir: dir => lock(async () => {
      const from = full(dir), { files, carry } = await parcel(from);
      const to = await free(home, join(where.archive || '99 Archive', STORE, dir), undefined, true), count = files.filter(p => MD.test(p)).length;
      await carry(from, to);
      return { count, undo: () => lock(async () => carry(to, await free(home, from, undefined, true))) };
    }),
    // Keeps a text that the person did not select, as a copy in the Archive.
    spare: (title, text) => lock(async () => {
      await write(home, await free(home, join(where.archive || '99 Archive', STORE, `${clean(title)}.md`)), text);
    }),
    // The Library gave books new names: [[from, to]].
    books: moves => lock(async () => {
      const to = new Map(moves.filter(([a, b]) => nameOf(a) !== nameOf(b)).flatMap(([a, b]) => [[fold(nameOf(a)), nameOf(b)], [fold(stemOf(nameOf(a))), stemOf(nameOf(b))]]));
      if (!to.size || await folder.access() !== 'granted') return;
      const notes = new Set(list.map(n => fold(n.title)));
      const next = t => { const name = nameOf(t), now = to.get(fold(name)); return now && !notes.has(fold(name)) ? join(dirOf(t), now) : ''; };
      if (await correct(list.map(note => ({ note, path: note.path })).filter(j => j.note.links.some(next)), next)) tell();
    }),
    // A link to a book. Some signs in a file name are not possible in the short form.
    bookLink: (path, title) => /[[\]#^|]/.test(nameOf(path)) ? `[${title.replace(/[[\]]/g, '')}](${webPath(join(where.library, path))})` : `[[${nameOf(path)}|${title.replace(/[[\]|]/g, ' ').replace(/\s+/g, ' ').trim()}]]`,
    // A picture: beside the note, in the notes, in the home folder, or in the Inbox, where Obsidian puts new pictures.
    async picture(src, from) {
      const name = src.replace(/^(\.\/)+/, '');
      for (const p of [join(full(dirOf(from)), name), full(name), name, join(where.library, name), join(where.inbox, name), full(join('attachments', nameOf(name)))]) {
        if (p.split('/').includes('..')) continue;
        const h = await fileAt(home, p).catch(() => null);
        if (h) return h.getFile();
      }
      return null;
    },
  };
}
