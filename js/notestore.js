// A folder of notes with their own lines at the top, for example the recipes and the applications for a job. Obsidian and the page Notes
// show the same files. The app reads and writes only its own lines at the top. All other text is from the person.
import { dirAt, dirOf, fold, free, join, move, nameOf, stemOf, textAt, write } from '../core/disk.js';
import { correctLinks } from '../core/links.js';
import { noteLock as lock } from '../core/notes.js';
import { home } from './home.js';
import { clean } from './naming.js';
const MOST = 1000, MD = /\.md$/i, HEAD = /^---\r?\n([\s\S]*?)\r?\n?---(?:\r?\n|$)/;
const read = path => textAt(home.handle, path);
const fix = (from, to) => correctLinks(home.handle, [{ from, to }]).catch(e => { console.warn('Links', e); });
export const web = text => { try { const u = new URL(text.trim()); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch { return ''; } };
export const bare = v => String(v ?? '').trim().replace(/^(["'])(.*)\1$/, '$2');
// Obsidian can write a list on one line, or with one line for each item.
function values(head) {
  const out = {};
  let key = '';
  for (const line of head.split(/\r?\n/)) {
    const m = line.match(/^([\w-]+):\s*(.*)$/), item = line.match(/^\s*-\s+(.*)$/);
    if (m) { key = m[1]; out[key] = m[2].trim(); }
    else if (item && key) out[key] = [...Array.isArray(out[key]) ? out[key] : [], item[1]];
  }
  return out;
}

// dir: the folder in Notes. usual: the name of a new note. keys: the lines of the app. fields(values): the data in these lines.
// lines(r): the lines for the data, or [] for a note without them.
export function noteStore({ dir, usual, keys, fields, lines }) {
  const own = [...keys, 'links'], folder = () => join(home.dirs.notes, dir), archive = () => join(home.dirs.archive || '99 Archive', 'Notes', dir);
  const has = () => home.open && !!home.dirs.notes;
  let list = [], changed = () => {};
  function parse(text) {
    const m = text.match(HEAD), v = values(m?.[1] || ''), links = Array.isArray(v.links) ? v.links.map(bare) : (v.links || '').match(/https?:\/\/[^\s"',\]]+/g) || [];
    return { ...fields(v), links: links.map(web).filter(Boolean), head: m?.[1] || '', body: m ? text.slice(m[0].length).replace(/^\r?\n/, '') : text };
  }
  // old: the lines at the top of the file now. Other lines there, such as the tags of the person, stay.
  function compose(old, r) {
    const keep = [];
    let mine = false;
    for (const line of (old || '').split(/\r?\n/)) {
      const key = line.match(/^([\w-]+):/)?.[1];
      if (key) mine = own.includes(key);
      if (!mine && line.trim()) keep.push(line);
    }
    const top = [...keep, ...lines(r), ...r.links?.length ? ['links:', ...r.links.map(l => `  - ${JSON.stringify(l)}`)] : []];
    return `${top.length ? `---\n${top.join('\n')}\n---\n\n` : ''}${r.body.trim()}\n`;
  }
  const entry = (path, text) => ({ ...parse(text), text, name: stemOf(nameOf(path)), path });
  // The folders below the folder of the store go away when they are empty. The browser refuses to remove one that has something in it.
  async function sweep(dir) {
    for (; dir.startsWith(`${folder()}/`); dir = dirOf(dir)) try { await (await dirAt(home.handle, dirOf(dir))).removeEntry(nameOf(dir)); } catch { return; }
  }
  const put = (was, now) => { list = [...list.filter(r => r.path !== was), ...now ? [now] : []].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })); changed(); return now; };
  return {
    dir, folder, parse, compose,
    list: () => list,
    has,
    onChange(fn) { changed = fn; },
    async load() {
      let next, start, gone, tries = 0;
      const missing = e => { if (e.name !== 'NotFoundError') throw e; gone = true; };
      async function walk(at, path) {
        for await (const h of at.values()) {
          if (h.name.startsWith('.') || next.length >= MOST) continue;
          if (h.kind === 'directory') await walk(h, join(path, h.name)).catch(missing);
          else if (MD.test(h.name)) try { next.push(entry(join(path, h.name), await (await h.getFile()).text())); } catch (e) { missing(e); }
        }
      }
      // If a note changed or moved during the reading, the list is possibly not correct. Thus the app reads the notes again.
      do {
        start = list;
        next = [];
        gone = false;
        if (has()) try { await walk(await dirAt(home.handle, folder()), folder()); } catch (e) { if (e.name !== 'NotFoundError') throw e; }
      } while ((start !== list || gone) && ++tries < 5);
      list = next;
      put('');
    },
    // Makes a new note and gives it. r.dir: the folders below the folder of the store.
    add: r => lock(async () => {
      const path = await free(home.handle, join(folder(), r.dir, `${clean(r.name || '') || usual}.md`)), text = compose('', { links: [], ...r, id: crypto.randomUUID().slice(0, 8) });
      await write(home.handle, path, text);
      return put(path, entry(path, text));
    }),
    // base: the text of the file that the person started from. Gives { text }, { other: the text of a different app }, or { gone }.
    save: (path, r, base) => lock(async () => {
      const now = await read(path), text = compose(parse(base).head, r);
      if (now == null) return { gone: true };
      if (now !== text) {
        if (now !== base) return { other: now };
        await write(home.handle, path, text);
      }
      put(path, entry(path, text));
      return { text };
    }),
    rename: (path, name) => lock(async () => {
      const to = join(dirOf(path), `${clean(name)}.md`);
      await move(home.handle, path, to);
      await fix(path, to);
      return put(path, entry(to, await read(to)));
    }),
    // Moves a note to a different folder of the store. If its name is in use there, it gets a number.
    move: (path, to) => lock(async () => {
      const at = fold(path) === fold(to) ? to : await free(home.handle, to);
      if (at === path) return list.find(r => r.path === path);
      await move(home.handle, path, at);
      await sweep(dirOf(path));
      await fix(path, at);
      return put(path, entry(at, await read(at)));
    }),
    // A removed note goes to the root archive, as all other notes. Gives a function that moves it back.
    drop: path => lock(async () => {
      const to = await free(home.handle, join(archive(), path.slice(folder().length + 1)));
      await move(home.handle, path, to);
      await sweep(dirOf(path));
      await fix(path, to);
      put(path);
      return () => lock(async () => { const back = await free(home.handle, path); await move(home.handle, to, back); await fix(to, back); return put(back, entry(back, await read(back))); });
    }),
    // Keeps a text that the person did not select, as a copy in the Archive.
    spare: (name, text) => lock(async () => write(home.handle, await free(home.handle, join(archive(), `${clean(name)}.md`)), text)),
  };
}
