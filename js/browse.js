// The columns of the Folders page. Each folder opens a new column, and a file shows a preview in the last column.
// The page only reads. A Mac app opens a file through the bridge (core/mac.js).
import { icon, toast } from '../lib/shared-ui/js/index.js';
import { $, count, el } from '../core/dom.js';
import { dirAt, extOf, fileAt, join, nameOf } from '../core/disk.js';
import { isNote, partOf, PARTS } from '../core/folders.js';
import { enter } from '../core/frame.js';
import { canOpen, mac } from '../core/mac.js';
import { button, trouble } from '../core/ui.js';
import { hidden, home, isBundle } from './home.js';
const MOST = 1000, TEXT = 100000;
const KINDS = [
  ['image', /\.(jpe?g|png|gif|webp|avif|bmp|svg|ico)$/i], ['pdf', /\.pdf$/i], ['audio', /\.(mp3|m4a|wav|aac|flac|ogg|opus)$/i], ['video', /\.(mp4|m4v|mov|webm)$/i],
  // The page shows all of these as plain text, so nothing in them can run.
  ['text', /\.(txt|md|markdown|csv|tsv|json|rtf|html?|xml|ya?ml|toml|ini|log|tex|bib|srt|vtt|css|m?js|ts|py|r|rmd|qmd|do|sql|sh|command|canvas|base|ics|vcf|eml)$/i],
];
const kindOf = name => KINDS.find(([, test]) => test.test(name))?.[0] || '';
const size = n => n < 1000 ? `${n} bytes` : n < 1e6 ? `${Math.round(n / 1000)} KB` : n < 1e9 ? `${(n / 1e6).toFixed(1)} MB` : `${(n / 1e9).toFixed(2)} GB`;

// tools: { noteLink(path): a link to Obsidian, or '' }
export function browser({ noteLink }) {
  const box = el('div'), crumbs = el('nav', 'crumbs'), strip = el('div', 'columns');
  box.id = 'browse';
  crumbs.setAttribute('aria-label', 'Path');
  box.append(crumbs, strip);
  // at: the open folder. file: the selected file, or ''.
  let at = '', file = '', job = 0, url = '';
  const signs = () => new Map([[home.dirs.inbox, 'inbox'], ...PARTS.map(p => [home.dirs[p.id], partOf(p.id).icon])]);

  async function entries(path) {
    const out = [];
    for await (const e of (await dirAt(home.handle, path)).values()) if (!hidden(e.name)) out.push({ name: e.name, path: join(path, e.name), folder: e.kind === 'directory' && !isBundle(e.name), bundle: e.kind === 'directory' && isBundle(e.name) });
    return out.sort((a, b) => b.folder - a.folder || a.name.localeCompare(b.name, 'en', { numeric: true }));
  }
  function column(path, list) {
    const col = el('div', 'column'), sign = signs();
    col.dataset.path = path;
    col.setAttribute('role', 'group');
    col.setAttribute('aria-label', path ? nameOf(path) : home.name);
    for (const e of list.slice(0, MOST)) {
      const b = button('', e.folder ? sign.get(e.path) || 'folder' : 'file', 'entry');
      b.append(el('span', '', e.name), ...e.folder ? [icon('chevron-right')] : []);
      b.title = e.name;
      b.dataset.path = e.path;
      b.onclick = () => (e.folder ? open(e.path) : show(e.path, e.bundle)).catch(trouble);
      col.append(b);
    }
    if (!list.length) col.append(el('p', 'note', 'This folder is empty.'));
    if (list.length > MOST) col.append(el('p', 'note', `The page shows the first ${MOST.toLocaleString('en')} items. Use the search to find the others.`));
    return col;
  }
  function mark() {
    const now = file || at;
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
      return i ? [icon('chevron-right'), b] : [b];
    }));
  }
  const last = () => strip.scrollTo({ left: strip.scrollWidth, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  // Keeps the columns that stay, so only a new column has motion.
  async function open(path) {
    const mine = ++job, chain = path.split('/').filter(Boolean).reduce((all, name) => [...all, join(all.at(-1), name)], ['']), cols = [];
    for (const p of chain) {
      const list = await entries(p);
      if (mine !== job) return;
      cols.push(column(p, list));
    }
    const had = [...strip.children].map(c => c.dataset.path);
    at = path;
    file = '';
    free();
    const spots = [...strip.children].map(c => c.scrollTop);
    strip.replaceChildren(...cols);
    cols.forEach((c, i) => { if (had[i] === c.dataset.path) c.scrollTop = spots[i]; });
    mark();
    enter(...cols.filter((c, i) => had[i] !== c.dataset.path));
    last();
  }
  const free = () => { if (url) URL.revokeObjectURL(url); url = ''; };
  async function show(path, bundle = false) {
    const folder = path.split('/').slice(0, -1).join('/');
    if (at !== folder || !strip.children.length) await open(folder);
    const mine = ++job, side = el('div', 'column preview'), name = nameOf(path), f = bundle ? null : await (await fileAt(home.handle, path)).getFile();
    if (mine !== job) return;
    free();
    file = path;
    side.dataset.path = path;
    const kind = f ? kindOf(name) : '', view = el('div', 'view'), acts = el('div', 'row');
    if (kind === 'text') {
      const text = await f.slice(0, TEXT).text();
      if (mine !== job) return;
      view.append(el('pre', '', text + (f.size > TEXT ? '\n…' : '')));
    } else if (kind) {
      url = URL.createObjectURL(kind === 'pdf' ? new Blob([f], { type: 'application/pdf' }) : f);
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
    const inLibrary = home.dirs.library && path.startsWith(`${home.dirs.library}/`), note = isNote(name) && noteLink(path);
    if (inLibrary && /\.(epub|pdf)$/i.test(name)) {
      const b = button('Read in Library', 'library', 'solid');
      b.onclick = () => { sessionStorage.libraryGo = JSON.stringify({ book: path.slice(home.dirs.library.length + 1) }); location.href = 'library/'; };
      acts.append(b);
    }
    if (note) {
      const a = Object.assign(el('a', 'solid', ''), { href: note });
      a.append(icon('notebook-pen'), 'Open in Obsidian');
      acts.append(a);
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
    side.append(view, el('h2', '', name), el('p', 'note', facts.filter(Boolean).join(', ')), acts);
    if (!canOpen()) side.append(el('p', 'note', 'To open files in Mac apps, start the bridge: double-click “Start Chez Moi” in the folder of the app.'));
    strip.querySelector('.preview')?.remove();
    strip.append(side);
    mark();
    enter(side);
    last();
  }
  strip.onkeydown = e => {
    const b = e.target.closest('.entry');
    if (!b || e.metaKey || e.ctrlKey || e.altKey) return;
    const col = b.parentElement, all = [...col.querySelectorAll('.entry')], i = all.indexOf(b);
    const to = { ArrowDown: all[i + 1], ArrowUp: all[i - 1], Home: all[0], End: all.at(-1), ArrowLeft: col.previousElementSibling?.querySelector('.on') }[e.key];
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const into = () => col.nextElementSibling?.querySelector('.entry')?.focus();
      if (b.classList.contains('on')) into();
      else if (b.lastChild.matches?.('svg')) open(b.dataset.path).then(() => [...strip.children].at(-1).querySelector('.entry')?.focus()).catch(trouble);
    } else if (to) {
      e.preventDefault();
      to.focus();
    }
  };
  return {
    box,
    open,
    show,
    // After a scan, the same place opens again. If it is not there now, the first column opens.
    async refresh() {
      const was = file, folder = at;
      try { await (was ? show(was) : open(folder)); } catch (e) {
        if (e.name !== 'NotFoundError' && e.name !== 'TypeMismatchError') throw e;
        await open('');
        if (folder) toast('That place is not there now.');
      }
    },
    reset() { at = file = ''; free(); strip.replaceChildren(); },
  };
}
