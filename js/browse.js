// The columns of the Folders page. Each folder opens a new column, and a file shows a preview in the last column.
// A person can drag an item to a different folder. A Mac app opens a file through the bridge (core/mac.js).
import { icon, toast } from '../lib/shared-ui/js/index.js';
import { visit } from '../core/full.js';
import { count, el, smooth } from '../core/dom.js';
import { grip } from '../core/grip.js';
import { dirAt, dirOf, extOf, fileAt, find, join, nameOf } from '../core/disk.js';
import { ALL, hidden, isBundle, isNote } from '../core/folders.js';
import { enter } from '../core/frame.js';
import { linkIndex } from '../core/links.js';
import { linkRow } from '../core/linkrow.js';
import { canOpen, mac } from '../core/mac.js';
import { button, size, trouble } from '../core/ui.js';
import { kindOf as written, label } from '../core/written.js';
import { dirTools, dress, hasTools } from './dirtools.js';
import { allPaths, backTo, bookPath, fixed, history, inHidden, home, inNotes, shelfPath, isProject, loose, OWN, TOP } from './home.js';
import { openJob } from './careerpage.js';
import { store as career } from './career.js';
import { openRecipe } from './recipepage.js';
import { recipes } from './recipes.js';
import { openReview } from './review.js';
import { faults, FILE } from './standard.js';
import { isStored } from '../library/js/root.js';
import { image, isPicture, render } from '../library/js/markdown.js';
import { options } from '../core/options.js';
const MOST = 1000, TEXT = 100000;
const KINDS = [
  ['image', /\.(jpe?g|png|gif|webp|avif|bmp|svg|ico)$/i], ['pdf', /\.pdf$/i], ['audio', /\.(mp3|m4a|wav|aac|flac|ogg|opus)$/i], ['video', /\.(mp4|m4v|mov|webm)$/i],
  // The page shows all of these as plain text, so nothing in them can run.
  ['text', /\.(txt|md|markdown|csv|tsv|json|rtf|html?|xml|ya?ml|toml|ini|log|tex|bib|srt|vtt|css|m?js|ts|py|r|rmd|qmd|do|sql|sh|command|canvas|base|ics|vcf|eml)$/i],
];
const kindOf = name => KINDS.find(([, test]) => test.test(name))?.[0] || '';

// The path of each folder from the top to this one.
const chainOf = path => path.split('/').filter(Boolean).reduce((all, name) => [...all, join(all.at(-1), name)], ['']);
const TYPE = 'text/x-chez-moi', WAIT = 800, WIDE = 250, LEAST = 140, WIDEST = 720;

// tools: { noteLink(path): a link to Obsidian, or '', move(path, dir), edit(path, now), undo(ids), inbox(paths) }
export function browser({ noteLink, move, edit, undo, inbox, placed = () => {} }) {
  const box = el('div'), crumbs = el('nav', 'crumbs'), strip = el('div', 'columns');
  box.id = 'browse';
  crumbs.setAttribute('aria-label', 'Path');
  box.append(strip);
  // at: the open folder. file: the selected file, or ''.
  let at = '', file = '', job = 0, urls = [];
  // The width of each column, by its place from the left.
  let widths = [];
  try { widths = JSON.parse(localStorage.chezMoiColumns || '[]'); } catch {}
  const columns = () => [...strip.querySelectorAll('.column')], signs = () => new Map([[home.dirs.inbox, 'inbox'], ...ALL.map(p => [home.dirs[p.id], p.icon])]);

  async function entries(path) {
    const out = [];
    for await (const e of (await dirAt(home.handle, path)).values()) if (!hidden(e.name) || options.hidden && !/\.crswap$/i.test(e.name)) out.push({ name: e.name, path: join(path, e.name), folder: e.kind === 'directory' && !isBundle(e.name), bundle: e.kind === 'directory' && isBundle(e.name) });
    return out.sort((a, b) => b.folder - a.folder || a.name.localeCompare(b.name, 'en', { numeric: true }));
  }
  const namesOf = list => list.map(e => `${e.folder ? '/' : ''}${e.name}`).join('\n');
  // The line after a column.
  const line = (col, i) => grip({
    part: col, box: strip, label: `Width of the column ${col.getAttribute('aria-label')}`, least: LEAST, most: WIDEST, width: widths[i] || WIDE,
    put(w, keep) { col.style.setProperty('--wide', `${w}px`); widths[i] = w; if (keep) localStorage.chezMoiColumns = JSON.stringify(widths); },
    names: () => [...col.querySelectorAll('.entry span')],
  });
  // The color of a path is the color of its PARA folder.
  const tint = (b, path) => {
    const p = ALL.find(p => p.hue != null && home.dirs[p.id] === path.split('/')[0]);
    if (!p) return;
    b.style.setProperty('--h', p.hue);
    if (p.gray) b.style.setProperty('--c', .02);
  };
  const row = cols => cols.flatMap((c, i) => [c, line(c, i)]);
  function column(path, list) {
    const col = el('div', 'column'), sign = signs();
    col.names = namesOf(list);
    col.dataset.path = path;
    col.setAttribute('role', 'group');
    col.setAttribute('aria-label', path ? nameOf(path) : home.name);
    for (const e of list.slice(0, MOST)) {
      const b = button('', e.folder ? sign.get(e.path) || 'folder' : 'file', 'entry');
      b.append(el('span', '', e.name), ...e.folder ? [icon('chevron-right')] : []);
      b.title = e.name;
      if (inHidden(e.path)) b.classList.add('dim');
      if (e.folder) { tint(b, e.path); if (hasTools(e.path)) dress(b, e.path); }
      b.dataset.path = e.path;
      if (e.folder) b.dataset.folder = '1';
      b.draggable = true;
      // The list can change during a drag.
      b.classList.toggle('held', e.path === held);
      b.onclick = () => (e.folder ? open(e.path) : show(e.path, e.bundle)).catch(trouble);
      col.append(b);
    }
    if (hasTools(path) || isProject(path)) col.prepend(dirTools(path, { move, changed: repaint }));
    if (!list.length) col.append(el('p', 'note', 'This folder is empty.'));
    if (list.length > MOST) col.append(el('p', 'note', `The page shows the first ${MOST.toLocaleString('en')} items. Use the search to find the others.`));
    return col;
  }
  // A new icon or color changes only the line of the folder.
  function repaint(path) {
    const b = [...strip.querySelectorAll('.entry')].find(b => b.dataset.path === path);
    if (!b) return;
    b.style.removeProperty('--h');
    b.style.removeProperty('--c');
    b.querySelector('svg').replaceWith(icon('folder'));
    tint(b, path);
    dress(b, path);
  }
  function mark() {
    const now = file || at;
    // Only the open folder shows its tools.
    strip.querySelectorAll('.dir-tools').forEach(t => { t.hidden = t.parentElement.dataset.path !== at; });
    strip.querySelectorAll('.entry').forEach(b => {
      const on = now === b.dataset.path || now.startsWith(`${b.dataset.path}/`);
      b.classList.toggle('on', on);
      b.setAttribute('aria-current', b.dataset.path === now);
      // The Tab key goes to one item in each column. The arrow keys go to the others.
      b.tabIndex = on ? 0 : -1;
    });
    strip.querySelectorAll('.column').forEach(c => { if (!c.querySelector('.on')) c.querySelector('.entry')?.setAttribute('tabindex', 0); });
    const parts = at.split('/').filter(Boolean);
    crumbs.replaceChildren(...['', ...parts].flatMap((name, i) => {
      const b = button(name || home.name, i ? '' : 'house', 'crumb'), path = parts.slice(0, i).join('/');
      b.onclick = () => open(path).catch(trouble);
      if (i === 1) tint(b, path);
      return i ? [icon('chevron-right'), b] : [b];
    }));
    placed();
    // A long path shows its end.
    crumbs.scrollLeft = crumbs.scrollWidth;
  }
  const last = () => strip.scrollTo({ left: strip.scrollWidth, behavior: smooth() });
  // Keeps the columns that stay, so only a new column has motion.
  async function open(path) {
    const mine = ++job, chain = chainOf(path), cols = [];
    for (const p of chain) {
      const list = await entries(p);
      if (mine !== job) return;
      cols.push(column(p, list));
    }
    const old = columns(), had = old.map(c => c.dataset.path);
    at = path;
    file = '';
    free();
    const spots = old.map(c => c.scrollTop);
    strip.replaceChildren(...row(cols));
    cols.forEach((c, i) => { if (had[i] === c.dataset.path) c.scrollTop = spots[i]; });
    mark();
    enter(...cols.filter((c, i) => had[i] !== c.dataset.path));
    last();
  }
  const free = () => { for (const u of urls) URL.revokeObjectURL(u); urls = []; };
  const keep = f => { const u = URL.createObjectURL(f); urls.push(u); return u; };
  // The note with its format. It is only for reading, so a task does not change.
  function note(text, dir) {
    const page = el('div'), index = linkIndex([allPaths()], home.dirs), linked = target => index.resolve(target, dir);
    page.id = 'file-read';
    page.tabIndex = 0;
    page.append(...render(text, {
      link(target) {
        const to = target && linked(target), b = el('button', `to-note${to || !target ? '' : ' missing'}`);
        b.title = to || (target ? 'This file is not in the home folder' : 'A part of this note');
        b.onclick = () => to ? show(to).catch(trouble) : target && toast('This file is not in the home folder.');
        return b;
      },
      picture(src, name) {
        const to = linked(src), lost = () => el('span', 'soft', `Picture not found: ${src}`);
        if (!to || !isPicture(to)) return lost();
        const i = image(src, name);
        fileAt(home.handle, to).then(h => h.getFile()).then(f => { if (page.isConnected) i.src = keep(f); }).catch(() => i.replaceWith(lost()));
        return i;
      },
      check() {},
    }));
    for (const c of page.querySelectorAll('input')) c.disabled = true;
    if (!page.childNodes.length) page.append(el('p', 'soft', 'This note is empty.'));
    return page;
  }
  const toNotes = path => { sessionStorage.libraryGo = JSON.stringify({ open: path.slice(home.dirs.notes.length + 1) }); visit('library/#notes'); };
  // The notes that link to this file. To find them, the app reads the notes, so the preview does not wait.
  async function back(path, row) {
    const list = await backTo(path);
    if (row.isConnected && list.length) linkRow(row, path, count(list.length, 'note links here:', 'notes link here:'), list.map(p => ({ name: nameOf(p).replace(/\.(md|canvas)$/i, ''), title: p.split('/').join(' › '), open: () => inNotes(p) && /\.md$/i.test(p) ? toNotes(p) : show(p).catch(trouble) })));
  }
  // The label of a note that the app writes or reads, with the safe way to change it.
  async function about(path, text) {
    const kind = path === FILE ? 'standard' : written(path, text);
    if (!kind) return null;
    const stem = path.replace(/( \((Library|Quire) notes( \d)?\))?\.md$/i, ''), recipe = kind === 'recipe' && recipes().find(r => r.path === path), job = ['job', 'career'].includes(kind) && career.list().find(r => r.path === path), there = kind === 'marks' ? await Promise.all(['epub', 'pdf'].map(async x => await find(home.handle, `${stem}.${x}`) && `${stem}.${x}`)) : [], book = there.find(Boolean);
    const box = label(kind, { day: () => openReview(nameOf(path).replace(/\.md$/i, '')), recipe: recipe && (() => openRecipe(recipe)), job: job && (() => openJob(job)), career: job && (() => openJob(job)), marks: book && (() => { sessionStorage.libraryGo = JSON.stringify({ book: bookPath(book) }); visit('library/'); }) }[kind]);
    const wrong = kind === 'standard' ? faults(text) : [];
    if (wrong.length) {
      const list = el('ul');
      list.append(...wrong.map(f => { const li = el('li'); li.append(el('b', '', f.n ? `Line ${f.n}: ${f.text}` : f.text), el('br'), f.why); return li; }));
      box.append(list);
    }
    return box;
  }
  async function show(path, bundle = false) {
    const folder = dirOf(path);
    if (at !== folder || !strip.children.length) await open(folder);
    const mine = ++job, side = el('div', 'column preview'), name = nameOf(path), f = bundle ? null : await (await fileAt(home.handle, path)).getFile();
    if (mine !== job) return;
    free();
    file = path;
    side.dataset.path = path;
    side.changed = f && `${f.size} ${f.lastModified}`;
    const kind = f ? kindOf(name) : '', view = el('div', 'view'), acts = el('div', 'row'), links = el('div');
    if (kind === 'text') {
      const text = await f.slice(0, TEXT).text();
      if (mine !== job) return;
      const all = text + (f.size > TEXT ? '\n…' : '');
      const md = /\.(md|markdown)$/i.test(name), top = md && await about(path, text);
      if (mine !== job) return;
      if (top) side.append(top);
      view.append(md ? note(all, folder) : el('pre', '', all));
    } else if (kind) {
      const url = keep(kind === 'pdf' ? new Blob([f], { type: 'application/pdf' }) : f);
      const e = el({ image: 'img', pdf: 'iframe', audio: 'audio', video: 'video' }[kind]);
      if (kind === 'image') e.alt = '';
      else e.title = name;
      if (kind === 'audio' || kind === 'video') e.controls = true;
      e.onerror = () => view.replaceChildren(el('p', 'note', 'The browser cannot show this file.'));
      e.src = url;
      view.append(e);
    } else {
      view.append(icon('file'), el('p', 'note', 'There is no preview for this kind of file.'));
      view.classList.add('none');
    }
    view.dataset.kind = kind;
    const own = home.dirs.library ? shelfPath(path) : null, inLibrary = own !== null, archived = inLibrary && isStored(own), vaultLink = isNote(name) && !inHidden(path) && noteLink(path);
    if (archived) view.append(el('p', 'note', 'This item is in the archive of the Library. To use a book again, move it to a subject, or restore it in Organize.'));
    // A new book in the Inbox opens in the Library before it has a subject.
    else if (/\.(epub|pdf)$/i.test(name) && home.dirs.library && bookPath(path)) {
      const b = button('Read in Library', 'library', 'solid');
      b.onclick = () => { sessionStorage.libraryGo = JSON.stringify({ book: bookPath(path) }); visit('library/'); };
      acts.append(b);
    }
    if (vaultLink) {
      const a = Object.assign(el('a', 'solid', ''), { href: vaultLink });
      a.append(icon('notebook-pen'), 'Open in Obsidian');
      acts.append(a);
    }
    if (inLibrary) {
      if (!archived && /\.(epub|pdf)$/i.test(name)) {
        const b = button('Edit in Library', 'pencil');
        b.onclick = () => { sessionStorage.libraryGo = JSON.stringify({ edit: own }); visit('library/'); };
        acts.append(b);
      }
    } else if (inNotes(path)) {
      if (/\.md$/i.test(name)) {
        const b = button('Open in Notes', 'square-pen', 'solid');
        b.onclick = () => toNotes(path);
        acts.prepend(b);
        acts.querySelector('a.solid')?.classList.replace('solid', 'quiet');
      }
    } else if (OWN.includes(path)) view.append(el('p', 'note', fixed(path)));
    else if (loose(path)) {
      const b = button('Move to the Inbox', 'inbox');
      b.onclick = () => inbox([path]);
      acts.append(b);
    } else if (f && !inHidden(path)) {
      const change = button('Edit', 'pencil'), ask = button('Suggest with AI', 'sparkles');
      change.dataset.edit = '';
      ask.dataset.edit = 'ai';
      change.onclick = () => edit(path);
      ask.onclick = () => edit(path, true);
      acts.append(change, ask);
    }
    const app = button('Open', 'external-link', acts.children.length ? 'quiet' : 'solid'), finder = button('Show in Finder', 'folder');
    app.dataset.mac = 'open';
    finder.dataset.mac = 'show';
    app.title = 'Open the file in its usual app';
    for (const b of [app, finder]) b.onclick = async () => {
      b.disabled = true;
      try { await mac(home.handle, b.dataset.mac, path); } catch (e) { trouble(e); }
      b.disabled = false;
    };
    acts.append(app, finder);
    const facts = f ? [extOf(name).slice(1).toUpperCase(), size(f.size), new Date(f.lastModified).toLocaleDateString([], { dateStyle: 'medium' })] : ['Package'];
    side.append(view, el('h2', '', name), el('p', 'note', facts.filter(Boolean).join(', ')), acts, links);
    links.hidden = true;
    // The last change of this file.
    const batch = (await history().catch(() => [])).findLast(b => !b.undone && b.moves.some(m => m.to === path));
    if (mine !== job) return;
    if (batch) {
      const m = batch.moves.find(m => m.to === path), p = el('p', 'note came'), back = button('Undo', 'undo-2', 'link');
      p.append(`${batch.added ? 'The app copied it here' : `It came from ${m.from.split('/').join(' › ')}`}, ${new Date(batch.time).toLocaleDateString([], { dateStyle: 'medium' })}. `, back);
      back.title = batch.moves.length > 1 ? `Undo this change for ${count(batch.moves.length, 'file')}` : 'Undo this change';
      back.onclick = () => undo([batch.id]);
      side.append(p);
    }
    if (!canOpen()) side.append(el('p', 'note', 'To open files in Mac apps, start the bridge: double-click “Start Chez Moi” in the folder of the app.'));
    strip.querySelector('.preview')?.remove();
    strip.append(side);
    if (!inHidden(path)) back(path, links).catch(console.warn);
    mark();
    enter(side);
    last();
  }
  // Draws only the columns that changed, so the scroll, the focus, and the preview stay. Gives true when the place is different,
  // and then the columns must open again.
  async function same() {
    const cols = columns(), side = cols.at(-1)?.matches('.preview') ? cols.pop() : null, chain = chainOf(at);
    if (!cols.length || cols.map(c => c.dataset.path).join('\n') !== chain.join('\n') || (side?.dataset.path || '') !== file) return true;
    const mine = job, lists = [];
    for (const p of chain) lists.push(await entries(p));
    const now = file && side.changed ? await (await fileAt(home.handle, file)).getFile() : null;
    if (mine !== job) return false;
    if (file && !lists.at(-1).some(e => e.path === file)) return true;
    const fresh = [];
    cols.forEach((c, i) => {
      if (c.names === namesOf(lists[i])) return;
      const next = column(c.dataset.path, lists[i]), top = c.scrollTop, on = c.contains(document.activeElement) && document.activeElement.dataset.path, had = new Set(c.names.split('\n'));
      next.style.setProperty('--wide', c.style.getPropertyValue('--wide'));
      c.nextElementSibling.replaceWith(line(next, i));
      c.replaceWith(next);
      next.scrollTop = top;
      if (on) [...next.querySelectorAll('.entry')].find(b => b.dataset.path === on)?.focus({ preventScroll: true });
      fresh.push(...[...next.querySelectorAll('.entry')].filter(b => !had.has(`${b.dataset.folder ? '/' : ''}${b.title}`)));
    });
    if (lists.some((_, i) => cols[i] && !cols[i].isConnected)) mark();
    enter(...fresh.slice(0, 12));
    if (now && side.changed !== `${now.size} ${now.lastModified}`) await show(file);
    return false;
  }
  /* Drag and drop. The Edit window does the same work without a mouse. */
  let held = '', over = null, timer = 0;
  // The folder below the pointer: a folder in a column, or the folder of the column.
  const spot = e => { const row = e.target.closest?.('.entry[data-folder]'), col = e.target.closest?.('.column:not(.preview)'); return row || col; };
  const fits = to => { const dir = to?.dataset.path; return !!dir && !inHidden(dir) && dir !== held && dir !== dirOf(held) && !`${dir}/`.startsWith(`${held}/`); };
  function aim(to) {
    if (over === to) return;
    clearTimeout(timer);
    over?.classList.remove('drop');
    over = to;
    over?.classList.add('drop');
    // A folder opens when the pointer waits on it.
    if (over?.dataset.folder) timer = setTimeout(() => open(over.dataset.path).catch(trouble), WAIT);
  }
  const end = () => { aim(null); held = ''; strip.querySelectorAll('.held').forEach(b => b.classList.remove('held')); strip.classList.remove('moving'); };
  strip.ondragstart = e => {
    const b = e.target.closest?.('.entry');
    if (!b) return;
    // An item that must stay tells the reason.
    const why = fixed(b.dataset.path, !!b.dataset.folder);
    if (why) { e.preventDefault(); const path = b.dataset.path; return toast(why, loose(path) ? { label: 'Move to the Inbox', run: () => inbox([path]) } : undefined); }
    held = b.dataset.path;
    e.dataTransfer.setData(TYPE, held);
    e.dataTransfer.effectAllowed = 'move';
    strip.classList.add('moving');
    // The picture below the pointer must not be pale, so the item changes after the start.
    setTimeout(() => { if (held) b.classList.add('held'); });
    // The list can change during the drag, and then the page does not get the event of the strip.
    b.addEventListener('dragend', end, { once: true });
  };
  // Chrome can send only one of these two events for the last folder. If no event accepts the item, there is no drop.
  strip.ondragenter = strip.ondragover = e => {
    if (!held || !e.dataTransfer.types.includes(TYPE)) return;
    const to = spot(e);
    // The top level takes the drop only to tell the reason.
    if (to && !to.dataset.path && dirOf(held)) { aim(null); return e.preventDefault(); }
    // A folder that cannot take the item is not a place for it, but it can open.
    aim(fits(to) || to?.dataset.folder ? to : null);
    if (!fits(to)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };
  strip.ondragleave = e => { if (!strip.contains(e.relatedTarget)) aim(null); };
  strip.ondrop = e => {
    const to = spot(e), path = held;
    if (path && to && !to.dataset.path && dirOf(path)) { e.preventDefault(); end(); return toast(TOP); }
    if (!path || !fits(to)) return;
    e.preventDefault();
    const dir = to.dataset.path;
    end();
    move(path, dir);
  };
  strip.onkeydown = e => {
    const b = e.target.closest('.entry');
    if (!b || e.metaKey || e.ctrlKey || e.altKey) return;
    const line = columns(), col = b.parentElement, all = [...col.querySelectorAll('.entry')], i = all.indexOf(b);
    const to = { ArrowDown: all[i + 1], ArrowUp: all[i - 1], Home: all[0], End: all.at(-1), ArrowLeft: line[line.indexOf(col) - 1]?.querySelector('.on') }[e.key];
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const into = () => line[line.indexOf(col) + 1]?.querySelector('.entry')?.focus();
      if (b.classList.contains('on')) into();
      else if (b.lastChild.matches?.('svg')) open(b.dataset.path).then(() => columns().at(-1).querySelector('.entry')?.focus()).catch(trouble);
    } else if (to) {
      e.preventDefault();
      to.focus();
    }
  };
  return {
    crumbs,
    box,
    // The open folder, the selected file, and the items of the open folder.
    // A hidden item is not in it, because this goes to the AI.
    now: () => ({ at: inHidden(at) ? '' : at, file: inHidden(file) ? '' : file, list: [...columns().findLast(c => c.dataset.path === at)?.querySelectorAll('.entry') || []].map(b => b.dataset.path).filter(p => !inHidden(p)) }),
    open,
    show,
    // True while the person drags an item or a line, so the columns must stay.
    busy: () => !!held || strip.classList.contains('sizing') || !!strip.querySelector('.naming'),
    // After a change, the same place stays open. If it is not there now, the nearest folder above it opens.
    async refresh() {
      const gone = e => { if (e.name !== 'NotFoundError' && e.name !== 'TypeMismatchError') throw e; return true; };
      // Hidden files are off again: the page goes back to a place that shows.
      if (!options.hidden) { if (inHidden(file)) file = ''; while (inHidden(at)) at = dirOf(at); }
      if (!await same().catch(gone)) return;
      let folder = at;
      if (file && !await show(file).catch(gone)) return;
      while (await open(folder).catch(gone) && folder) folder = dirOf(folder);
    },
    // An item has a new place. If it is open, the columns follow it.
    moved(from, to) {
      const next = p => p === from ? to : p.startsWith(`${from}/`) ? to + p.slice(from.length) : p;
      if (file && next(file) !== file) { file = next(file); at = dirOf(file); } else at = next(at);
    },
    reset() { at = file = ''; free(); strip.replaceChildren(); },
  };
}
