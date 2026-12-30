// The library: every book on the shelf and in the chosen folder in one grid, plus all saved notes.
import { searchBox } from '../../core/search.js';
import { $, $$, el, icon } from '../../core/dom.js';
import { coverOf as makeCover } from '../../core/cover.js';
import * as store from './store.js';
import { rich } from './text.js';
import { dirOf, nameOf } from '../../core/disk.js';
import { ask, flip, menu } from '../../lib/shared-ui/js/index.js';
import { arrive, RISE } from '../../core/arrive.js';
import { enter, tools } from '../../core/frame.js';
import { button, vacant } from '../../core/ui.js';
import { needFolder } from './need.js';
import * as prefs from '../../core/prefs.js';
import { entry, note } from './vault.js';
import { subject } from './dewey.js';
import { INBOX } from './root.js';
import { pickFolder } from './picker.js';
import * as time from './time.js';
import { about } from '../../core/streak.js';
import * as shelf from './shelf.js';
const natural = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });

// What each kind of book is called, and its icon.
const KINDS = { epub: { name: 'EPUB', icon: 'book-text' }, pdf: { name: 'PDF', icon: 'file-text' } };

// A small cover for lists.
const small = (f, url) => {
  const d = el('span', 'mini');
  if (url) {
    const i = el('img');
    i.alt = '';
    i.src = url;
    d.append(i);
  } else d.innerHTML = `<svg aria-hidden="true"><use href="#i-${/\.pdf$/i.test(f.path) ? 'file-text' : 'book-text'}"/></svg>`;
  return d;
};

// One card for each highlight of a book. The page Notes uses the same cards.
export const cards = (b, open) => b.notes.map(n => {
  const c = el('button', 'note');
  c.dataset.tone = n.color;
  c.append(el('q', '', n.quote));
  if (n.note) c.append(rich(el('span'), n.note));
  c.onclick = () => open(b.id, n.id);
  return c;
});

export function initLibrary({ notepage, timepage, folder, savedNotes, openId, openNote, toast, organise, edit, add, sample }) {
  const view = { place: 'all', status: 'all', sort: 'recent', q: '' };
  const SORTS = ['recent', 'title', 'author', 'subject'], sorted = v => { if (SORTS.includes(v)) view.sort = v; };
  sorted(prefs.get('sort'));
  prefs.on('sort', v => {
    sorted(v);
    draw();
  });
  let items = [], notes = null, job = 0, clicked = null;
  const urls = new Map(), tiles = new Map();
  // An unchanged cover keeps its address, so it does not blink when the library is read again.
  function picture(key, blob) {
    const had = urls.get(key);
    if (had?.size === blob.size) return had.url;
    if (had) URL.revokeObjectURL(had.url);
    const url = URL.createObjectURL(blob);
    urls.set(key, { url, size: blob.size });
    return url;
  }

  // Reads the shelf and folder again. A folder book that has been opened is the same item as its copy on the shelf.
  async function refresh() {
    const mine = ++job, recs = await store.list();
    if (mine !== job) return;
    const left = new Map(recs.map(r => [r.id, r])), inPlace = !!folder.root();
    const files = folder.files().map(f => {
      if (inPlace) return { file: f, rec: null, info: entry(f.path) || {} };
      const rec = left.get(f.book)
        || [...left.values()].find(
          r => r.name === nameOf(f.path) && r.title === f.title && r.author === f.author
        );
      if (rec) left.delete(rec.id);
      return { rec, file: f };
    });
    items = [...[...left.values()].map(rec => ({ rec })), ...files].map(({ rec, file, info = rec || {} }) => ({
      rec,
      file,
      info,
      id: info.id,
      key: rec?.id || file.path,
      title: info.title || file.title,
      author: info.author || file?.author || '',
      cover: rec?.cover || file?.cover,
      pct: info.pct || 0,
      begun: !!info.opened,
      type: rec?.type || (/\.pdf$/i.test(file?.path) ? 'pdf' : 'epub'),
      when: info.opened || rec?.added || 0,
      path: file?.path,
      ddc: info.ddc || file?.path.match(/^(\d{3}) /)?.[1] || '',
      lang: tongue(info.lang || file?.lang)
    }));
    const keys = new Set(items.map(b => b.key));
    for (const [k, u] of urls) if (!keys.has(k)) {
      URL.revokeObjectURL(u.url);
      urls.delete(k);
    }
    tiles.clear();
    notes = null;
    if (view.place.startsWith('dir:') && !places().includes(view.place)) view.place = 'all';
    draw();
  }
  // The new books in the Inbox are first.
  const tops = () =>
    [...new Set(folder.files().filter(f => f.path.includes('/')).map(f => f.path.split('/')[0]))].sort((a, b) => (b === INBOX) - (a === INBOX) || natural(a, b));
  const places = () => folder.name() ? ['dir:', ...tops().map(t => `dir:${t}/`)] : [];

  // The address has the page, so a new load opens the same page. An open book has the address for itself.
  function address() {
    const want = view.place === 'notes' ? '#notes' : '';
    document.title = `${want ? 'Notes' : 'Library'} · Chez Moi`;
    if (location.hash !== want) history.replaceState(null, '', location.pathname + want);
  }
  function go(change) {
    const fresh = change.place && change.place !== view.place;
    Object.assign(view, change);
    if (!$('#library').hidden) address();
    $('#library').classList.remove('menu');
    $('#b-menu').setAttribute('aria-expanded', false);
    if (fresh) arrive.again();
    tools(draw);
    $('#shelf-scroll').scrollTop = 0;
    // The covers and the cards for the reading have motion of their own.
    if (fresh) enter($('#empty'), $('#none'));
  }
  function sidebar() {
    const now = view.place;
    $$('#side-nav [data-place]').forEach(b => b.setAttribute('aria-current', b.dataset.place === now));
    $('#folder-dirs').replaceChildren(...places().map(p => {
      const li = el('li'), b = el('button');
      const fresh = p === `dir:${INBOX}/`, name = fresh ? 'New' : p.slice(4, -1) || folder.name();
      b.innerHTML = `<svg><use href="#i-${fresh ? 'inbox' : `folder${p === view.place ? '-open' : ''}`}"/></svg>`;
      b.append(el('span', '', name));
      b.title = fresh ? 'New books in the Inbox' : name;
      if (p !== 'dir:' && !fresh) target(b, () => p.slice(4, -1));
      b.setAttribute('aria-current', p === view.place);
      if (p !== 'dir:') b.classList.add('sub');
      b.onclick = () => go({ place: p, status: 'all' });
      li.append(b);
      return li;
    }));
    fade();
    $$('[data-status]').forEach(b => b.setAttribute('aria-pressed', b.dataset.status === view.status));
    $('#library').dataset.place = now;
    $('#status').hidden = $('#library .pick').hidden = $('#open-organise').hidden = now === 'notes';
    $('#note-pick').hidden = now !== 'notes';
    $('#sort').value = view.sort;
  }
  // "my" becomes "Burmese", so that a search finds it.
  let tongues;
  function tongue(code) {
    if (!code) return '';
    try { return (tongues ??= new Intl.DisplayNames('en', { type: 'language' })).of(code) || ''; } catch { return ''; }
  }
  // The folder list fades out where more of it is hidden.
  const strip = $('#folder-scroll'),
    fade = () => {
      strip.classList.toggle('up', strip.scrollTop > 4);
      strip.classList.toggle('down', strip.scrollHeight - strip.scrollTop - strip.clientHeight > 4);
    };
  strip.addEventListener('scroll', fade, { passive: true });
  new ResizeObserver(fade).observe(strip);
  new ResizeObserver(fade).observe($('#folder-dirs'));

  /* A cover can be dragged on to a folder in the sidebar */
  let held = null;
  function target(b, where) {
    b.ondragover = e => {
      if (!held) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      b.classList.add('over');
    };
    b.ondragleave = e => { if (!b.contains(e.relatedTarget)) b.classList.remove('over'); };
    b.ondrop = e => {
      if (!held) return;
      e.preventDefault();
      const f = held;
      b.classList.remove('over');
      const d = where();
      if (d) organise().file(f, d);
      else setTimeout(() => choose($('#folder h2'), f), 60);
    };
  }
  const choose = (anchor, f) => pickFolder(anchor, {
    folders: folder.dirs(),
    current: dirOf(f.path),
    onPick: async d => { if (await folder.ready()) organise().file(f, d); }
  });
  target($('#drop-other'), () => null);
  function lift(li, b) {
    li.draggable = true;
    li.ondragstart = e => {
      held = b.file;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/x-library', b.path);
      const c = li.querySelector('.cover'), r = c.getBoundingClientRect();
      e.dataTransfer.setDragImage(
        c,
        Math.min(e.clientX - r.left, r.width),
        Math.max(0, Math.min(e.clientY - r.top, r.height))
      );
      // The page may change only once the drag has begun.
      setTimeout(() => {
        li.classList.add('held');
        $('#library').classList.add('dragging');
        $('#drop-other').hidden = false;
      });
    };
    li.ondragend = () => {
      held = null;
      li.classList.remove('held');
      $('#library').classList.remove('dragging');
      setTimeout(() => { $('#drop-other').hidden = true; }, 80);
      $$('.over').forEach(x => x.classList.remove('over'));
    };
  }
  const has = (q, ...texts) => texts.join(' ').toLowerCase().includes(q);
  // The card of a Library without books. It changes only with its reason, so a click never loses its button.
  let why = '';
  function nothing() {
    const now = folder.state();
    if (now === why) return;
    why = now;
    const more = button('Add book', 'file-plus', 'solid'), guide = button('Open the short guide', 'book-open');
    more.onclick = add;
    guide.onclick = sample;
    $('#empty').replaceChildren(now === 'granted'
      ? vacant('Your library is empty', 'Drop an EPUB or PDF on this page, or add one.', more, guide)
      : needFolder(folder, now, 'Your books show here.', 'This browser cannot use folders, but it can keep the books that you add.', ...now === 'unsupported' ? [more, guide] : []));
  }
  function draw() {
    sidebar();
    const q = view.q.trim().toLowerCase(),
      inNotes = view.place === 'notes',
      dir = view.place.startsWith('dir:') ? view.place.slice(4) : null;
    const list = inNotes
      ? []
      : items.filter(
        b =>
          (dir == null || b.path?.startsWith(dir))
            && (view.status === 'all' || stateOf(b) === view.status)
            && (!q || has(q, b.title, b.author, b.path, b.info.summary, b.info.year, subject(b.ddc), b.lang))
      );
    const by = {
      recent: (a, b) => b.when - a.when,
      author: (a, b) => natural(a.author || '\uffff', b.author || '\uffff'),
      title: () => 0,
      subject: (a, b) => (a.ddc || '999').localeCompare(b.ddc || '999')
    }[view.sort];
    list.sort((a, b) => by(a, b) || natural(a.title, b.title));
    const bare = !items.length && !folder.busy();
    // The current book and the time of today are above the books, but not above a choice of them.
    const strip = view.place === 'all' && view.status === 'all' && !q && !!items.length;
    if (bare && !inNotes) nothing();
    $('#empty').hidden = !bare || inNotes;
    $('#now-strip').hidden = !strip;
    if (strip) { homeNow(); timepage().draw(); }
    flip($('#shelf'), 'key', () => $('#shelf').replaceChildren(...list.map(b => {
      if (!tiles.has(b.key)) tiles.set(b.key, tile(b));
      return tiles.get(b.key);
    })));
    const say = bare || inNotes || list.length
      ? ''
      : q
      ? 'No books match.'
      : folder.busy()
      ? 'Reading your folder…'
      : view.status === 'done'
      ? 'Books you finish appear here.'
      : view.status === 'later'
      ? 'Books that you want to read appear here. Select the status of a book to add it.'
      : view.status === 'reading'
      ? 'Books you have started appear here.'
      : 'No books found here.';
    $('#none').textContent = say;
    $('#none').hidden = !say;
    const hunt = q && !inNotes;
    notepage().show(inNotes, q).catch(console.error);
    foundNotes(hunt ? notepage().find(q) : []);
    // Without the folder, the page Notes has only the highlights in this browser.
    if (inNotes && !folder.root() || hunt) allNotes(q, inNotes);
    else { $('#all-notes').hidden = true; }
  }
  /* Not started, Reading List, Reading or Finished: worked out from the reading place, unless the reader has said otherwise (mark). */
  const STATES = [
    { value: 'new', icon: 'circle', name: 'Not started', hint: 'Opens at the beginning' },
    { value: 'later', icon: 'bookmark', name: 'Reading List', hint: 'Read it later' },
    { value: 'reading', icon: 'book-open', name: 'Reading', hint: 'Keeps your place' },
    { value: 'done', icon: 'circle-check', name: 'Finished', hint: 'Keeps your place' }
  ];
  const stateOf = b => b.info.mark || (b.pct >= .995 ? 'done' : b.begun ? 'reading' : 'new');
  async function setState(b, value) {
    if (!b.rec && !await folder.ready()) return;
    const was = Object.fromEntries(['mark', 'pos', 'pct', 'opened'].map(k => [k, b.info[k] ?? null])),
      put = async change => {
        // A folder book that was never opened has no fingerprint yet, so it is found by its path.
        if (b.id) await shelf.patch(b.id, change);
        else note(b.path, change);
        await refresh();
        tiles.get(b.key)?.querySelector('.state')?.focus({ preventScroll: true });
      };
    await put(value === 'new' ? { mark: null, pos: null, pct: 0, opened: 0 } : { mark: value });
    toast(value === 'later' ? 'The book is in your Reading List.' : `Marked as ${STATES.find(s => s.value === value).name.toLowerCase()}.`, {
      label: 'Undo',
      run: () => put(was).catch(e => {
        console.error(e);
        toast(e.message);
      })
    });
  }
  const coverOf = b => makeCover(b.title, b.author, b.cover && picture(b.key, b.cover));
  const start = (b, from) => {
    clicked = from;
    return b.rec ? openId(b.rec.id) : folder.open(b.file).catch(e => {
      console.error(e);
      toast(e.name === 'NotFoundError' ? 'That file has moved. Rescan the folder.' : e.message);
    });
  };
  const barOf = b => {
    const bar = el('progress');
    bar.value = b.pct;
    bar.setAttribute('aria-label', 'Read');
    return bar;
  };
  /* The current book, above all the books */
  let drawnNow = '';
  function homeNow() {
    const list = items.filter(
      b => stateOf(b) === 'reading' && !(b.file?.error && !b.rec)
    ).sort((a, b) => b.when - a.when),
      b = list[0],
      card = el('div', 'next'),
      text = el('div'),
      wish = items.filter(b => stateOf(b) === 'later' && !(b.file?.error && !b.rec));
    // Nothing is replaced while it would look the same, so the covers never blink.
    const same = JSON.stringify(
      [b, wish.length].map(b => b?.key ? [b.key, b.title, b.author, b.pct, b.cover && picture(b.key, b.cover), b.id && time.left(b.id, b.pct)] : b)
    ),
      kept = same === drawnNow;
    drawnNow = same;
    const enter = () => arrive.play(`now ${b?.key}`, $('#home-now'), RISE);
    if (kept) return enter();
    if (b) {
      const open = el('button', 'open'),
        on = el('button', 'solid', 'Continue'),
        more = b.id && time.left(b.id, b.pct),
        how = el('div', 'how'),
        c = coverOf(b);
      card.dataset.key = b.key;
      open.append(c);
      open.tabIndex = -1;
      open.setAttribute('aria-hidden', true);
      open.onclick = on.onclick = () => start(b, open.firstChild);
      on.setAttribute('aria-label', `Continue ${b.title}`);
      how.append(barOf(b), el('span', '', `${Math.round(b.pct * 100)}%`));
      text.append(el('p', 'soft', 'Continue reading'), el('h3', '', b.title), el('p', 'soft by', b.author), how);
      if (more) text.append(el('p', 'soft', `About ${about(more)} left`));
      card.append(open, text, on);
    } else {
      text.append(el('h3', '', 'Choose your next book'), el('p', 'soft', wish.length ? 'Start with a book in your Reading List.' : 'The book that you read appears here.'));
      if (wish.length) {
        const more = el('button', 'solid', 'Reading List');
        more.onclick = () => go({ status: 'later' });
        text.append(more);
      }
      card.append(text);
    }
    $('#home-now').replaceChildren(card);
    enter();
  }
  function tile(b) {
    const li = el('li'), open = el('button', 'open'), cover = coverOf(b);
    li.dataset.key = b.key;
    const kind = KINDS[b.type];
    open.title = [
      b.title,
      b.author,
      [kind.name, b.info.year, subject(b.ddc)].filter(Boolean).join(', '),
      b.info.summary
    ].filter(Boolean).join('\n');
    open.setAttribute('aria-label', [b.title, b.author, kind.name].filter(Boolean).join(', '));
    const bar = el('progress');
    bar.value = stateOf(b) === 'done' ? 1 : b.pct;
    bar.setAttribute('aria-label', 'Read');
    const about = el('div', 'about'), type = el('span');
    type.innerHTML = `<svg aria-hidden="true"><use href="#i-${kind.icon}"/></svg>${kind.name}`;
    type.setAttribute('aria-hidden', true);
    about.append(type, bar);
    if (b.rec || folder.root() && !b.file?.shut) {
      const now = STATES.find(s => s.value === stateOf(b)), set = el('button', 'state ' + now.value);
      set.innerHTML = `<svg aria-hidden="true"><use href="#i-${now.icon}"/></svg>`;
      set.title = `${now.name}. Change`;
      set.setAttribute('aria-label', `${b.title}: ${now.name}. Change`);
      set.setAttribute('aria-haspopup', 'menu');
      set.onclick = () => menu(set, {
        label: 'Reading status',
        options: STATES,
        current: now.value,
        onPick: v => setState(b, v).catch(e => {
          console.error(e);
          toast(e.message);
        })
      });
      about.append(set);
    }
    open.append(cover);
    li.append(open, about);
    if (b.file?.error && !b.rec) {
      open.disabled = true;
      li.append(el('p', 'error', b.file.error));
    }
    open.onclick = () => start(b, open.firstChild);
    // Without a mouse there is no hovering, so the same things are in a menu under the cover, clear of its title.
    const more = things => {
      const m = el('button', 'more');
      m.innerHTML = icon('ellipsis-vertical');
      m.title = 'More';
      m.setAttribute('aria-label', `More for ${b.title}`);
      m.setAttribute('aria-haspopup', 'menu');
      m.onclick = () =>
        menu(m, { label: b.title, options: things, onPick: v => things.find(t => t.value === v).run() });
      about.append(m);
    };
    if (b.rec) {
      const del = el('button', 'del g');
      del.innerHTML = '<svg><use href="#i-trash-2"/></svg>';
      del.title = 'Remove from library';
      del.setAttribute('aria-label', `Remove ${b.title} from the library`);
      del.onclick = () => remove(b);
      li.append(del);
      more([{ value: 'remove', icon: 'trash-2', name: 'Remove from library', hint: 'Asks first', run: del.onclick }]);
    } else if (folder.root()) {
      const put = el('button', 'del g');
      put.innerHTML = '<svg><use href="#i-archive"/></svg>';
      const change = el('button', 'del pen g');
      change.innerHTML = '<svg><use href="#i-pencil"/></svg>';
      change.title = 'Edit name and subject';
      change.setAttribute('aria-label', `Edit ${b.title}`);
      change.onclick = () => edit(b.file);
      li.append(change);
      const home = b.path.includes('/') ? b.path.split('/')[0] : '', fresh = home === INBOX, tag = el('button', `tag${fresh ? ' fresh' : ''}`);
      tag.innerHTML = icon(fresh ? 'inbox' : 'tag');
      tag.append(el('span', '', fresh ? 'New' : home || 'No subject'));
      tag.title = fresh ? 'This book is in the Inbox. Select its subject' : 'Change subject';
      tag.setAttribute('aria-label', `Subject of ${b.title}: ${fresh ? 'none, it is new' : home || 'none'}. Change`);
      tag.setAttribute('aria-haspopup', 'listbox');
      tag.onclick = () => choose(tag, b.file);
      li.append(tag);
      lift(li, b);
      put.title = 'Archive';
      put.setAttribute('aria-label', `Archive ${b.title}`);
      put.onclick = async () => {
        if (
          await ask(
            {
              title: `Archive “${b.title}”?`,
              text: 'The file and its notes move to 99 Archive in your home folder. You can restore the book in Organise.',
              yes: 'Archive',
              icon: 'archive'
            }
          )
        ) {
          if (await folder.ready()) organise().archive([b.file]);
        }
      };
      li.append(put);
      more([
        {
          value: 'edit',
          icon: 'pencil',
          name: 'Edit name and subject',
          hint: 'Title, author and folder',
          run: change.onclick
        },
        {
          value: 'archive',
          icon: 'archive',
          name: 'Archive',
          hint: 'Asks first. You can restore it',
          run: put.onclick
        }
      ]);
    }
    return li;
  }
  async function remove(b) {
    const old = await store.notes(b.rec.id);
    const kept = old.some(n => !n.deleted)
      ? 'Its notes have not been moved to a folder yet and will be deleted.'
      : 'Its notes file, if it has one, stays in your folder.';
    if (
      !await ask(
        {
          title: `Remove “${b.title}”?`,
          text: `This removes Chez Moi’s copy and your place in the book. ${b.file ? 'The file in your folder is not touched. ' : ''}${kept}`,
          yes: 'Remove',
          icon: 'trash-2'
        }
      )
    ) return;
    await store.dropNotes(old.map(n => n.id));
    await store.remove(b.rec.id);
    refresh();
  }

  // The person's own notes with the words of the search.
  function foundNotes(list) {
    $('#found-notes').hidden = !list.length;
    $('#found-notes').replaceChildren(...list.length ? [el('h2', '', 'My notes')] : [], ...list.slice(0, 50).map(n => {
      const b = el('button', 'note');
      b.append(el('b', '', n.title), el('span', '', n.brief));
      b.onclick = () => { clear(); notepage().go(n.path); };
      return b;
    }));
  }
  /* The highlights of the books */
  const marks = () => notes ??= savedNotes().catch(e => { console.error(e); return []; });
  async function allNotes(q, alone) {
    const mine = job, box = $('#all-notes'), got = await marks();
    if (mine !== job || q !== view.q.trim().toLowerCase() || alone !== (view.place === 'notes')) return;
    const found = got.map(
      b => ({ ...b, notes: b.notes.filter(n => !q || has(q, n.quote, n.note, b.title)) })
    ).filter(b => b.notes.length);
    box.hidden = !found.length;
    box.replaceChildren(el('h2', '', 'Notes from books'), ...found.flatMap(b => [el('h3', '', b.title), ...cards(b, openNote)]));
  }

  $$('#side-nav [data-place]').forEach(b => b.onclick = () => { clear(); go({ place: b.dataset.place, status: 'all' }); });
  $$('[data-status]').forEach(b => b.onclick = () => go({ status: b.dataset.status }));
  const find = searchBox({ what: () => 'Books and notes', other: ['Search the folders', '../#folders'], hits: () => $$('#shelf .open, #found-notes button.note, #all-notes button.note, #note-list :is([data-note],[data-marks])>button'), set: words => {
    view.q = words;
    draw();
  } });
  // A different place ends the search.
  function clear() {
    view.q = '';
    find.clear();
  }
  $('#sort').onchange = e => {
    prefs.save('sort', e.target.value);
    go({ sort: e.target.value });
  };
  $('#b-menu').onclick = () => $('#b-menu').setAttribute('aria-expanded', $('#library').classList.toggle('menu'));
  $('#shelf-scroll').onclick = () => { if ($('#library').classList.contains('menu')) $('#b-menu').click(); };
  $('#library').onkeydown = e => {
    if (e.key === 'Escape' && $('#library').classList.contains('menu')) {
      $('#b-menu').click();
      $('#b-menu').focus();
    }
  };
  const tileOf = id => {
    const key = items.find(b => b.id === id || b.key === id)?.key;
    return !$('#now-strip').hidden && key && $(`#home-now [data-key="${CSS.escape(key)}"]`) || tiles.get(key);
  };
  // The cover on screen for a book, so it can turn into the page and back.
  function cover(id) {
    const c = clicked?.isConnected ? clicked : tileOf(id)?.querySelector('.cover');
    clicked = null;
    const r = c?.isConnected && c.getBoundingClientRect();
    return r && r.width && r.bottom > 0 && r.top < innerHeight ? c : null;
  }
  // Has that cover ready to draw. Call it before a transition starts, because images do not load during one.
  const ready = id => {
    const img = tileOf(id)?.querySelector('.cover img');
    if (!img) return;
    img.loading = 'eager';
    return Promise.race([img.decode().catch(() => {}), new Promise(ok => setTimeout(ok, 150))]);
  };
  const face = f => small(f, f.cover && picture(f.path, f.cover));
  // The cover of any book, by what the shelf knows about it.
  const faceOf = (r, id) => {
    const f = r?.path ? folder.info(r.path) : r;
    return small({ path: r?.path || `x.${r?.type || 'epub'}` }, f?.cover && picture(r.path || id, f.cover));
  };
  return { search: find.take, refresh, cover, ready, face, faceOf, go, address, marks, place: () => view.place };
}
