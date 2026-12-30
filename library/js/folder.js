// The Library folder: the preset folder for books in the home folder of Chez Moi. It is always this folder, so there is nothing to
// choose here. Books are read and opened in place; what the Library knows about them is kept there too (vault.js).
// Without a home folder, as on a phone, this browser keeps the books.
import { $, $$ } from '../../core/dom.js';
import { openBook, BOOK } from './book.js';
import * as store from './store.js';
import * as vault from './vault.js';
import * as prefs from '../../core/prefs.js';
import * as time from './time.js';
import { gather, recover } from './mover.js';
import { ARCHIVE, INBOX, isStored as stored, libraryRoot } from './root.js';
import { fileAt, free, write, mark, nameOf, dirOf, join, safeName, stemOf, find, dirAt } from '../../core/disk.js';
import { visit } from '../../core/full.js';
import { able, allow, allowed as permitted, get as remembered, homeFolder, markBooks, markedBooks, onHome } from '../../core/folders.js';
import { ask } from '../../lib/shared-ui/js/index.js';
// Kinds Chez Moi can file and rename but not open.
const OTHER = /\.(mobi|azw3?|fb2|djvu|cbz|cbr)$/i;
export { ARCHIVE, INBOX };
const usable = n => BOOK.test(n) || OTHER.test(n),
  waiting = p => p.startsWith(INBOX + '/');

// bare: only the books, for a page without the parts of the Library page. It has no timers, and fresh() reads the folder.
export function initFolder({ toast, changed = () => {}, listed = () => {}, openId, arrived, bare = false }) {
  let state = 'none';
  const setUp = () => visit('../');
  // root is the folder with its archive (root.js). folder.handle is the folder itself, which the browser can remember.
  let root = null;
  let folder = null, index = new Map(), scan = 0, working = false, mounting = null;
  if (!bare && !able()) $$('[data-dir]').forEach(b => b.hidden = true);
  vault.onTrouble(toast);

  // The Inbox also has other files. An ebook there is always a book. A PDF or a folder is a book when the person added it as a book,
  // when the list To sort has it for the Library, or when the person opened it here before.
  async function* arrivals(dir) {
    const known = await markedBooks();
    for (const [path, plan] of await remembered('plans').catch(() => null) || []) if (plan.part === 'library') known.add(path);
    for await (const h of dir.values()) {
      if (h.name.startsWith('.')) continue;
      const path = `${INBOX}/${h.name}`, ours = known.has(join(root.inbox, h.name));
      if (h.kind === 'directory') { if (ours) yield* walk(h, `${path}/`); }
      else if (usable(h.name) && (ours || !/\.pdf$/i.test(h.name) || vault.entry(path)?.id)) yield [path, h];
    }
  }
  async function* walk(dir, base = '') {
    if (base === `${INBOX}/`) return yield* arrivals(dir);
    for await (const h of dir.values()) {
      if (h.name.startsWith('.')) continue;
      if (h.kind === 'directory') yield* walk(h, base + h.name + '/');
      else if (usable(h.name)) yield [base + h.name, h];
    }
  }
  // Finds the Library folder through the home folder. 'none', 'prompt' (the browser wants a click first), or 'granted'.
  async function locate() {
    const home = able() ? await homeFolder() : null;
    if (!home) return state = 'none';
    if (!await permitted(home)) return state = 'prompt';
    root = await libraryRoot(home);
    if (!root) return state = 'none';
    const h = root.real;
    if (folder?.handle && await folder.handle.isSameEntry(h)) Object.assign(folder, { name: h.name, handle: h });
    else {
      // A different home folder has a different library. What this browser remembers belongs to the old one.
      if (!bare) await time.away();
      await vault.unmount();
      folder = { name: h.name, handle: h, files: [] };
      index = new Map();
    }
    return state = 'granted';
  }
  // Reads what Chez Moi keeps in the folder, and finishes anything a closed window left half done.
  // again: also reads the data that a different page changed.
  function mount(again = false) {
    if (vault.vault.on && !again) return Promise.resolve();
    return mounting ??= (async () => {
      await vault.mount(root);
      const old = await gather(root).catch(e => { console.error(e); toast(`The old archive could not move: ${e.message}`); });
      if (old?.archive) toast(`The archive of the Library is now in ${root.archive}.`);
      if (old?.inbox) toast(`The new books are now in ${root.inbox}.`);
      const mended = await recover(root);
      if (mended) toast('Chez Moi was closed while moving books. It has checked them; see History in Organize.');
      await prefs.load(root);
      if (!bare) await time.load().catch(console.error);
    })().finally(() => { mounting = null; });
  }
  // Asks for permission to read and change the folder. Call it from a click.
  async function allowed() {
    if (state !== 'granted' || !await permitted(folder.handle)) {
      const home = await homeFolder();
      if (!await allow(home) || await locate() !== 'granted') return false;
    }
    const first = !vault.vault.on;
    await mount();
    if (first) {
      changed();
      await scanAgain(folder.files.length > 0);
      offer().catch(console.error);
    }
    return true;
  }
  // A small copy of the cover, so a folder of large books stays quick to show.
  async function thumb(blob) {
    if (!blob) return null;
    try {
      const m = await createImageBitmap(blob, { resizeWidth: 360, resizeQuality: 'high' }),
        c = Object.assign(document.createElement('canvas'), { width: m.width, height: m.height });
      c.getContext('2d').drawImage(m, 0, 0);
      m.close();
      return await new Promise(ok => c.toBlob(ok, 'image/webp', .82));
    } catch { return null; }
  }
  // Title, author and cover, from an earlier scan when the file is unchanged.
  async function look(path, f, was) {
    const rec = { path, title: stemOf(nameOf(path)), author: '', size: f.size, time: f.lastModified };
    if (
      was && was.size === rec.size && was.time === rec.time && !was.error && 'cover' in was
    ) return { ...was, path, title: was.title === stemOf(nameOf(was.path)) ? rec.title : was.title };
    if (OTHER.test(path)) return { ...rec, cover: null, shut: true };
    if (stored(path)) return rec;
    try {
      const b = await openBook(f, { name: nameOf(path), metaOnly: true });
      try {
        rec.title = b.title;
        rec.author = b.author;
        rec.lang = b.lang;
        rec.cover = await thumb(await b.cover());
      } finally { b.close(); }
      if (was?.book && was.size === rec.size) rec.book = was.book;
    } catch (e) { rec.error = e.message || 'This file could not be read.'; }
    return rec;
  }
  const byTitle = (a, b) => a.title.localeCompare(b.title, undefined, { numeric: true });
  const keep = () => {
    index = new Map((folder?.files || []).map(f => [f.path, f]));
    return store.setKv('folder', folder || undefined);
  };
  async function run(name, handle, source, quiet) {
    const job = ++scan,
      was = folder?.files || [],
      old = new Map(was.map(f => [f.path, f])),
      same = new Map(was.map(f => [`${f.size}|${f.time}`, f])),
      files = [];
    working = !quiet;
    if (!quiet) {
      listed();
      status(`Scanning ${name}…`);
    }
    try {
      const todo = [];
      for await (const [path, get] of source) {
        todo.push([path, get]);
        if (!quiet && todo.length % 25 === 0) status(`Found ${todo.length} books…`);
      }
      let done = 0;
      await Promise.all(Array.from({ length: 4 }, async () => {
        for (let next; (next = todo.pop()) && job === scan;) {
          const [path, get] = next;
          try {
            const f = get.getFile ? await get.getFile() : get;
            files.push(await look(path, f, old.get(path) || same.get(`${f.size}|${f.lastModified}`)));
          } catch (e) {
            files.push(
              { path, title: stemOf(nameOf(path)), author: '', error: e.message || 'This file could not be read.' }
            );
          }
          if (!quiet && ++done % 10 === 0) status(`Read ${done} books…`);
        }
      }));
      if (job !== scan) return;
      const fresh = files.filter(f => waiting(f.path) && !old.has(f.path));
      folder = { name, handle, files: files.sort(byTitle) };
      await keep();
      if (handle) {
        await adopt();
        if (quiet && fresh.length) arrived?.(fresh);
      }
    } catch (e) {
      console.error(e);
      if (!quiet) toast(`The folder could not be scanned: ${e.message}`);
    }
    if (job === scan) {
      working = false;
      draw();
      if (handle) await changed();
    }
  }
  // Books an older version copied into the browser are the folder's own again, once the two are known to be identical.
  async function adopt() {
    for (const r of await store.list()) {
      const blob = await store.file(r.id);
      if (!blob) continue;
      for (const f of folder.files.filter(f => f.size === blob.size && BOOK.test(f.path))) {
        const now = vault.entry(f.path), file = await fileOf(f.path);
        if (now?.id !== r.id && await mark(file) !== r.id) continue;
        const mine = {
          id: r.id,
          size: file.size,
          time: file.lastModified,
          notesFile: r.notesFile,
          ...(now?.opened || 0) < (r.opened || 1) && { pos: r.pos, pct: r.pct, count: r.count, opened: r.opened }
        };
        await vault.update(d => { d.books[f.path] = { ...d.books[f.path], ...JSON.parse(JSON.stringify(mine)) }; });
        await store.remove(r.id);
        break;
      }
    }
  }
  const status = t => {
    if (bare) return;
    $('#folder').classList.toggle('scanning', working);
    $('#folder-info').hidden = !t;
    $('#folder-info').textContent = t;
  };
  // The path that a person sees.
  const shown = p => root && stored(p) ? root.archive + p.slice(ARCHIVE.length) : root && waiting(p) ? root.inbox + p.slice(INBOX.length) : p;
  const books = () => (folder?.files || []).filter(f => !stored(f.path));
  function draw() {
    if (bare) return;
    const n = books().length;
    status(
      !able()
        ? 'This browser keeps your books. To use the Library folder, open Chez Moi in Chrome or Edge on a computer.'
        : !folder
        ? state === 'prompt' ? 'The browser asks for permission to open your Library folder.' : 'Your books are in the Library folder of Chez Moi. Create the folders first.'
        : `${n} book${n === 1 ? '' : 's'}`
    );
    $('#rescan').hidden = !folder;
    $('#folder').classList.toggle('bare', !folder);
    $('#pick-dir').hidden = !!folder || !able();
    $('#pick-dir span').textContent = state === 'prompt' ? 'Allow' : 'Set up folders';
    listed();
  }
  const fileOf = async path => (await fileAt(root, path)).getFile();
  // The fingerprint of a book in the folder. Read once, then remembered until the file changes.
  async function identify(f) {
    const file = await fileOf(f.path), e = vault.entry(f.path);
    if (e?.id && e.size === file.size && e.time === file.lastModified) return e.id;
    const id = await mark(file);
    vault.note(f.path, { id, size: file.size, time: file.lastModified });
    return id;
  }
  async function open(f) {
    if (folder.handle) {
      if (!await allowed()) return toast('Chez Moi needs permission to open books in that folder.');
      return openId(await identify(f));
    }
  }
  async function scanAgain(quiet = true) {
    if (folder?.handle && vault.vault.on && !working) await run(folder.name, folder.handle, walk(root), quiet);
  }

  /* Books coming in */
  // Copies files into the Inbox. A file already in the folder is not copied again. Gives [{ path, had }].
  async function take(files) {
    if (!await allowed()) {
      toast(`Chez Moi needs permission to add books to “${folder?.name || 'Library'}”.`);
      return [];
    }
    const out = [];
    for (const f of files) try {
      if (!usable(f.name)) throw new Error('Chez Moi keeps EPUB, PDF and other ebook files.');
      if (BOOK.test(f.name)) (await openBook(f, { metaOnly: true })).close();
      let had = null, id = null;
      for (const x of folder.files.filter(x => x.size === f.size)) {
        id ??= await mark(f);
        if (await mark(await fileOf(x.path)) === id) {
          had = x.path;
          break;
        }
      }
      if (!had) {
        const path = await free(root, `${INBOX}/${f.name}`);
        await write(root, path, f);
        await markBooks([shown(path)]);
        const copy = await fileOf(path);
        if (copy.size !== f.size) throw new Error('It was not copied completely.');
        folder.files.push(await look(path, copy));
        out.push({ path });
      } else out.push({ path: had, had: true });
    } catch (e) {
      console.error(e);
      toast(`${f.name}: ${e.message}`);
    }
    folder.files.sort(byTitle);
    await keep();
    draw();
    return out;
  }
  // Moves books this browser still keeps into the folder. Each copy is checked before the browser's one goes.
  async function bringIn() {
    if (!await allowed()) return 0;
    let n = 0;
    for (const r of await store.list()) try {
      const blob = await store.file(r.id),
        ext = r.type === 'pdf' ? '.pdf' : '.epub',
        path = await free(root, `${INBOX}/${bookName(r.name || r.title)}${ext}`);
      await write(root, path, blob);
      await markBooks([shown(path)]);
      const file = await fileOf(path);
      if (await mark(file) !== r.id) throw new Error('The copy did not match.');
      const { pos, pct, count, opened, notesFile } = r;
      await vault.update(d => {
        d.books[path] = JSON.parse(
          JSON.stringify({ id: r.id, size: file.size, time: file.lastModified, pos, pct, count, opened, notesFile })
        );
      });
      folder.files.push(await look(path, file));
      await store.remove(r.id);
      n++;
    } catch (e) {
      console.error(e);
      toast(`${r.title}: ${e.message}`);
    }
    folder.files.sort(byTitle);
    await keep();
    draw();
    return n;
  }
  async function offer() {
    const n = (await store.list()).length;
    if (!n) return;
    await ask(
      {
        title: `Move ${n === 1 ? 'one book' : `${n} books`} into “${folder?.name || 'Library'}”?`,
        text: `Chez Moi keeps ${n === 1 ? 'it' : 'them'} in this browser now. ${n === 1 ? 'It goes' : 'They go'} into the Inbox with your reading place, and each copy is checked before the browser’s one is removed.`,
        yes: 'Move',
        no: 'Not now',
        icon: 'inbox',
        act: async () => { await bringIn(); }
      }
    );
  }
  // New, renamed or removed files, noticed while Chez Moi is open.
  let looking = false;
  async function watch(all) {
    if (looking || working || document.hidden || !folder?.handle || !vault.vault.on) return;
    looking = true;
    try {
      let base = root, head = '';
      if (!all) {
        try {
          base = await dirAt(root, INBOX);
          head = INBOX + '/';
        } catch { return; }
      }
      const now = new Set(), had = folder.files.filter(f => f.path.startsWith(head));
      for await (const [p] of walk(base, head)) now.add(p);
      let news = had.length !== now.size || had.some(f => !now.has(f.path));
      for (const f of had) if (!news && f.error && waiting(f.path)) {
        const x = await fileOf(f.path);
        news = x.size !== f.size || x.lastModified !== f.time;
      }
      if (news) {
        looking = false;
        await scanAgain();
      }
    } catch (e) { console.warn(e); } finally { looking = false; }
  }
  // Files Chez Moi moved itself: [[from, to]].
  async function moved(list) {
    for (const [from, to] of list) {
      const f = folder.files.find(f => f.path === from);
      if (!f) continue;
      if (f.title === stemOf(nameOf(from))) f.title = stemOf(nameOf(to));
      f.path = to;
    }
    await keep();
    draw();
    await changed();
    // Restored books may never have been read.
    if (folder.files.some(f => !stored(f.path) && !('cover' in f) && !f.error)) scanAgain();
  }

  async function fresh() {
    await loaded;
    if (await locate() !== 'granted') throw new Error('The app needs permission to open your Library folder.');
    await mount(true);
    await scanAgain();
  }
  if (!bare) {
    setInterval(() => watch(false), 8000);
    addEventListener('focus', () => watch(true));
    $$('[data-dir]').forEach(b => b.onclick = () => state === 'prompt' ? ready() : setUp());
    onHome(() => location.reload());
    $('#rescan').onclick = async () => {
      try { if (await allowed()) await scanAgain(false); } catch (e) { toast(e.message); }
    };
  }
  const loaded = (async () => {
    folder = await store.kv('folder') || null;
    await vault.preview();
    index = new Map((folder?.files || []).map(f => [f.path, f]));
    if (bare) return;
    if (await locate() === 'granted') try {
      await mount();
      setTimeout(async () => {
        await scanAgain(folder.files.length > 0);
        if (!ask.isOpen()) offer().catch(console.error);
      }, 600);
    } catch (e) { toast(e.message); }
    else if (state === 'none' && folder?.handle) {
      folder = null;
      index = new Map();
    }
    draw();
  })().catch(e => {
    console.error(e);
    draw();
  });

  /* Where notes are saved */
  // 'granted', 'prompt' (chosen, but the browser wants a fresh yes), 'none', or 'unsupported'
  async function access() {
    await loaded;
    if (!able()) return 'unsupported';
    return state === 'granted' && !vault.vault.on ? 'prompt' : state;
  }
  // Call from a click. Asks for whatever is missing.
  async function ready() {
    const now = await access();
    if (now === 'granted') return true;
    if (now === 'prompt') {
      try {
        if (await allowed()) return true;
        toast(`Chez Moi needs permission to use “${folder?.name || 'Library'}”.`);
      } catch (e) { toast(e.message); }
      return false;
    }
    const title = 'Where should your notes go?';
    if (now === 'unsupported') {
      await ask(
        {
          title,
          text: 'This browser can’t save files into a folder, so this note was not saved. Open Chez Moi in Chrome or Edge on a computer to keep notes.',
          no: 'OK'
        }
      );
      return false;
    }
    if (await ask({
      title,
      text: 'The app saves highlights and notes as Markdown files in the Library folder. Create your home folder first.',
      yes: 'Set up folders',
      no: 'Not now',
      icon: 'folder-open'
    })) setUp();
    return false;
  }
  const bookName = t => safeName(t.replace(BOOK, ''), 120) || 'Book';
  // The book's own path in the folder, or its file name at the top level when it is kept in the browser.
  const path = async (rec, book) =>
    rec?.path || bookName(rec?.name || book.title) + (book.fixed ? '.pdf' : '.epub');
  // Before a page opens by its address alone, the browser may want a click.
  async function wake() {
    if (await access() !== 'prompt') return true;
    return ask(
      {
        title: `Open “${folder?.name || 'Library'}”?`,
        text: 'Your books are in this folder. The browser asks you to allow it again each time Chez Moi starts, unless you choose “Allow on every visit”.',
        yes: 'Allow',
        no: 'Not now',
        icon: 'folder-open',
        act: () => allowed().catch(e => {
          toast(e.message);
          return false;
        })
      }
    );
  }
  return {
    access,
    // The state that is known now: 'granted', 'prompt', 'none', or 'unsupported'.
    state: () => able() ? state : 'unsupported',
    setUp,
    ready,
    wake,
    path,
    open,
    take,
    bringIn,
    moved,
    identify,
    stored,
    waiting,
    loaded,
    file: fileOf,
    find: p => find(root, p),
    info: p => index.get(p),
    all: () => folder?.files || [],
    files: () => books().filter(f => !f.shut),
    busy: () => working,
    ...bare && { fresh },
    scanAgain,
    root: () => folder?.handle && root,
    shown,
    name: () => folder?.name,
    kept: () => store.list(),
    dirs: () => [
      ...new Set(books().map(f => f.path).filter(p => p.includes('/')).map(dirOf))
    ].filter(d => d !== INBOX && !d.startsWith(INBOX + '/')).sort()
  };
}
