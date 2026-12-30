import { $, $$, count, el } from '../../core/dom.js';
import { openBook as open, MIME } from './book.js';
import { viewer } from './view.js';
import { ZOOM } from './pages.js';
import * as store from './store.js';
import * as shelf from './shelf.js';
import * as prefs from '../../core/prefs.js';
import { flush } from './vault.js';
import { mark as fingerprint } from '../../core/disk.js';
import { initFolder } from './folder.js';
import { initLibrary } from './library.js';
import { initNotes } from './annotate.js';
import { initRefine } from './refine.js';
import { initNotePage } from './notepage.js';
import { initChat } from './chat.js';
import { bookPart } from './organize.js';
import { organizer } from '../../core/organize.js';
import { initEdit } from './edit.js';
import { glide, loadIcons, setRange, shift, steppers, swap, toast } from '../../lib/shared-ui/js/index.js';
import { canFull, fullscreen, isFull, onFull, visit } from '../../core/full.js';
import { checkVault } from '../../core/obsidian.js';
import { common, mac, mod, named } from '../../core/shortcuts.js';
import { drawLook, full, look as settings, setLook as set, startLook } from '../../core/look.js';
import { initSettings } from '../../core/settings.js';
import { initLock } from './lock.js';
import { initTime } from './timepage.js';
import { initFocus } from './focus.js';
import * as time from './time.js';
import { day, span } from '../../core/streak.js';
import { adder, hand } from '../../core/add.js';
import { allowed, homeFolder, locate, pickHome } from '../../core/folders.js';
import { waits } from '../../core/side.js';
import { initCorners } from './corners.js';
import { initBridge, sharePage, sync } from './bridge.js';

const root = document.documentElement;
loadIcons();
steppers();
const reader = viewer($('#stage'));
let book, bookId, marked, back, wanted, opening = 0, started = false;

/* Settings */
function show() {
  showSettings();
  if (book) reader.apply(full());
}
function showSettings() {
  drawLook();
  const zoom = $('#zoom'), percent = Math.round(settings.zoom * 100) + '%';
  setRange(zoom, Math.log(settings.zoom) / Math.log(ZOOM));
  zoom.setAttribute('aria-valuetext', percent);
  $('#zoom-out').textContent = $('#b-zoom span').textContent = percent;
  $('#b-zoom').setAttribute('aria-label', `Zoom, ${percent}`);
  $('#reader').classList.toggle('double', settings.view === 'double');
  $('#reader').classList.toggle('scrolls', settings.scroll === 'on');
}
// Larger or smaller: the text of an EPUB, or the page of a PDF. No direction means back to the usual size.
const STEPS = [1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, ZOOM];
const zoomBy = d => d > 0 ? STEPS.find(z => z > settings.zoom) || ZOOM : STEPS.findLast(z => z < settings.zoom) || 1;
const resize = d =>
  set(
    book?.fixed
      ? d ? { zoom: zoomBy(d) } : { zoom: 1, fit: 'page' }
      : { size: d ? Math.max(12, Math.min(36, settings.size + d)) : 20 }
  );
$('#zoom-less').onclick = () => resize(-1);
$('#zoom-more').onclick = () => resize(1);
$('#zoom').oninput = e => set({ zoom: Math.round(ZOOM ** e.target.value * 100) / 100 });
reader.addEventListener('zoom', e => set({ zoom: e.detail }));

/* Panels */
const panels = { '#contents': '#b-toc', '#type': '#b-type', '#zooms': '#b-zoom', '#focus': '#b-focus' };
function panel(id) {
  let closed;
  for (const [p, b] of Object.entries(panels)) {
    const on = p === id && !$(p).classList.contains('on');
    if (!on && $(p).contains(document.activeElement)) closed = $(b);
    $(p).classList.toggle('on', on);
    $(p).inert = !on;
    $(b).setAttribute('aria-expanded', on);
  }
  closed?.focus();
  if (id === '#contents') $('#toc [aria-current]')?.scrollIntoView({ block: 'center' });
}
$('#b-toc').onclick = () => panel('#contents');
$('#b-type').onclick = () => panel('#type');
$('#b-zoom').onclick = () => panel('#zooms');
$('#b-focus').onclick = $('#type-focus').onclick = () => {
  goalpage.line();
  panel('#focus');
};
$$('[data-close]').forEach(b => b.onclick = () => panel());
$('#stage').addEventListener('click', () => panel());
// The space around the page turns pages too.
$('#reader').onclick = e => {
  if (e.target !== $('#reader')) return;
  if ($('#contents.on,#type.on,#zooms.on,#focus.on')) return panel();
  const r = $('#stage').getBoundingClientRect();
  reader.tap(e.clientX < r.left + r.width / 2 ? 0 : r.width);
};

/* Side panel: Notes and Ask AI. Beside the page when there is room, over it when there is not. */
const roomy = () => innerWidth >= 1060;
function side(tab, keep = true) {
  const box = $('#side'), had = box.contains(document.activeElement);
  const change = () => {
    box.hidden = !tab;
    $('#reader').classList.toggle('sided', !!tab);
    $('#b-side').setAttribute('aria-expanded', !!tab);
    notes.place();
  };
  // A closing panel keeps its contents until it has gone.
  if (tab) {
    $('#notes-pane').hidden = tab !== 'notes';
    $('#ask-pane').hidden = tab !== 'ask';
    $$('[data-tab]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === tab));
  }
  if (box.hidden === !tab) change();
  else shift([$('#stage'), $('#dock'), $('#need'), $('#mark')], change).then(() => { if (book) notes.place(); });
  if (keep && roomy()) {
    settings.side = tab || '';
    prefs.save('reading', settings);
  }
  if (tab === 'notes') notes.list();
  if (!tab && had) $('#b-side').focus();
}
const sideTab = () => $('#side').hidden ? '' : $('#ask-pane').hidden ? 'notes' : 'ask';
const openSide = tab => {
  panel();
  tab === 'ask' ? chat.open() : side(tab);
};
$('#b-side').onclick = () => $('#side').hidden ? openSide(settings.side || 'notes') : side();
$$('[data-tab]').forEach(b => b.onclick = () => openSide(b.dataset.tab));
$('#side-close').onclick = () => side();
$('#side').onkeydown = e => {
  if (e.key === 'Escape' && !e.isComposing) {
    e.stopPropagation();
    side();
  }
};

/* Reading */
async function openBook(id) {
  const job = ++opening;
  const enter = () => {
    $('#library').hidden = true;
    $('#reader').hidden = false;
    $('#wait').hidden = true;
    $('#stage').classList.add('busy');
    $('#title').textContent = $('#chapter').textContent = '';
    $('#toc').replaceChildren();
    $('#undo').hidden = true;
    back = null;
    side(roomy() ? settings.side || '' : '', false);
  };
  try {
    await folder.loaded;
    if (job !== opening) return;
    if (shelf.pathOf(id) && !await folder.wake()) {
      if (job === opening) leave();
      return;
    }
    if (job !== opening) return;
    if ($('#library').hidden || !started) enter();
    else await swap('open', enter, { from: () => library.cover(id), to: () => $('#stage') });
    if (job !== opening) return;
    const slow = setTimeout(() => { if (job === opening) $('#wait').hidden = false; }, 500);
    reader.addEventListener('moved', () => clearTimeout(slow), { once: true });
    const [rec, blob] = await Promise.all([shelf.get(id), shelf.file(id)]);
    if (!rec || !blob) throw new Error('That book is no longer in your library.');
    const b = await open(blob, { name: rec.name });
    if (job !== opening) return b.close();
    book?.close();
    book = b;
    bookId = id;
    // A book from the Reading List changes to Reading when it opens. The person can close it before all its pages are ready.
    marked = rec.mark === 'later' ? null : rec.mark;
    shelf.patch(id, { opened: Date.now(), ...rec.mark === 'later' && { mark: null } });
    document.title = `${rec.title || b.title} · Chez Moi`;
    $('#title').textContent = rec.title || b.title;
    $('#reader').classList.toggle('pdf', !!b.fixed);
    $('#toc-none').hidden = b.toc.length > 0;
    $('#toc').replaceChildren(...b.toc.map(t => {
      const li = el('li'), btn = el('button', '', t.label);
      btn.style.paddingLeft = 12 + t.depth * 18 + 'px';
      btn.disabled = t.index < 0;
      btn.onclick = () => {
        panel();
        jump(() => reader.show(t.index, { hash: t.hash }));
      };
      li.append(btn);
      return li;
    }));
    showSettings();
    const saved = await notes.peek(id, b).catch(() => []), tab = settings.side ?? (saved.length ? 'notes' : '');
    if (job !== opening) return;
    side(roomy() ? tab : '', false);
    await reader.open(b, full(), rec.pos || undefined, rec.count);
    if (job !== opening) return;
    await notes.load();
    if (sideTab() === 'ask') chat.link();
    time.begin(id, rec.title || b.title);
    time.reached(reader.progress(), 0);
    focus.opened(toast);
    clock();
    if (wanted?.book === id) {
      const n = wanted.note;
      wanted = null;
      await notes.go(n);
    }
  } catch (e) {
    if (job === opening) {
      leave();
      fail(e);
    }
  }
}
function fail(e) {
  console.error(e);
  toast(e.message || 'Something went wrong with this book.');
}
function mark(pos) {
  back = pos;
  $('#undo').hidden = false;
}
function jump(go) {
  mark(reader.position());
  return go().catch(fail);
}
// The reading time since the book opened. It stops while the window is not in front, and after three minutes without activity.
let ticking;
function clock() {
  clearInterval(ticking);
  const box = $('#session'), draw = () => {
    const { on, seconds, live } = time.session(), s = Math.floor(seconds), two = n => String(n).padStart(2, '0'), today = time.all().days[day()] || 0;
    box.hidden = !on || !book;
    if (box.hidden) return;
    box.classList.toggle('on', live);
    box.children[1].textContent = `${s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}` : Math.floor(s / 60)}:${two(s % 60)}`;
    box.children[2].textContent = live ? `${span(today)} today` : 'Paused';
    box.title = live ? 'The app counts your reading time.' : 'The time stopped, because the book is not in use. Go back to the page to continue.';
  };
  draw();
  if (book) ticking = setInterval(draw, 1000);
}
const stirred = () => {
  time.stir();
  focus?.stir();
};
function leave() {
  time.end();
  clearInterval(ticking);
  $('#session').hidden = true;
  lock.unlock();
  const id = bookId;
  browsing = null;
  bubble.hidden = true;
  $('#stage').classList.remove('browsing');
  save();
  notes.close();
  chat.reset();
  const job = ++opening;
  reader.job++;
  panel();
  book?.close();
  book = bookId = null;
  reader.shown = null;
  library.address();
  const show = () => {
    if (book || opening !== job) return;
    $('#reader').hidden = true;
    $('#library').hidden = false;
    reader.clear?.();
    showSettings();
  };
  flush();
  library.refresh() .then(() => library.ready(id)) .catch(fail) .then(() => {
    if (opening === job) return swap('close', show, { from: () => $('#stage'), to: () => library.cover(id) });
  }) .then(() => { if (!book && opening === job) focus.closed(); }) .catch(fail);
}
let st;
function save() {
  clearTimeout(st);
  if (book && reader.shown === book) {
    // “Reading”, chosen by hand for a finished book, has done its work once the reader is back before the end.
    const pct = reader.progress(), clear = marked === 'reading' && pct < .995;
    if (clear) marked = null;
    return shelf.patch(bookId, { pos: reader.position(), pct, ...clear && { mark: null } });
  }
}
reader.addEventListener('loading', () => $('#stage').classList.add('busy'));
reader.addEventListener('moved', () => {
  $('#stage').classList.remove('busy');
  $('#wait').hidden = true;
  const k = reader.tocIndex();
  scale();
  time.reached(reader.progress(), (reader.last - reader.index + 1 || 2) / (+slider.max + 1));
  focus.turned();
  $('#prev').disabled = reader.atStart;
  $('#next').disabled = reader.atEnd;
  [...$('#toc').children].forEach(
    (li, i) =>
      i === k ? li.firstChild.setAttribute('aria-current', 'true') : li.firstChild.removeAttribute('aria-current')
  );
  $('#chapter').textContent = book?.toc[k]?.label || '';
  clearTimeout(st);
  st = setTimeout(save, 400);
});
reader.addEventListener('scrolled', () => {
  stirred();
  clearTimeout(st);
  st = setTimeout(save, 400);
});
reader.addEventListener('jump', e => mark(e.detail));
reader.addEventListener('middle', () => panel());
reader.addEventListener('key', e => keys(e.detail));
$('#home').onclick = () => location.hash ? location.hash = '' : leave();
$('#prev').onclick = () => reader.turn(-1);
$('#next').onclick = () => reader.turn(1);
$('#undo').onclick = () => {
  const p = back;
  back = null;
  $('#undo').hidden = true;
  if (p) reader.show(p.i, p).catch(fail);
};

/* The page slider. One step is one page; pages slide along while it moves. */
const slider = $('#scrub'), track = $('#track'), bubble = $('#peek'), KNOB = 20;
let browsing = null, sizes = [], bt;
const leaf = n =>
  `${reader.counted ? '' : 'About '}${reader.counted ? 'P' : 'p'}age${reader.name(n).includes('–') ? 's' : ''} ${reader.name(n)}`;
const along = n => +slider.max ? n / slider.max : 0;
const chapterAt = n => book.toc[reader.entryAt(reader.locate(n, sizes))]?.label || '';
function knob(n) {
  track.style.setProperty('--at', along(n));
  slider.setAttribute('aria-valuetext', [leaf(n), chapterAt(n)].filter(Boolean).join(', '));
  const total = +slider.max + 1;
  $('#pct').textContent = reader.counted
    ? `${reader.name(n)} / ${reader.whole(total)}`
    : Math.round(along(n) * 100) + '%';
}
function scale() {
  if (browsing || !book || reader.shown !== book) return;
  sizes = reader.sizes();
  const total = sizes.reduce((a, b) => a + b, 0), here = reader.here(sizes);
  slider.max = total - 1;
  slider.value = here;
  knob(here);
  // A gap in the bar where each main chapter starts, unless they would crowd together.
  const starts = [
    ...new Set(
      book.toc.map(
        (t, k) =>
          t.depth || t.index < 1 ? 0 : sizes.slice(0, t.index).reduce((a, b) => a + b, 0) + (reader.count.toc[k] || 0)
      )
    )
  ].filter(Boolean);
  $('#ticks').replaceChildren(...(starts.length > track.clientWidth / 22 ? [] : starts).map(n => {
    const i = el('i');
    i.style.setProperty('--at', along(n));
    return i;
  }));
}
// The tab before or after, in the tabs at the top of the page.
function tab(by) {
  const all = $$('#status:not([hidden]) button'), at = all.findIndex(b => b.getAttribute('aria-pressed') === 'true');
  all[(at + by + all.length) % all.length]?.click();
}
function peek(n) {
  clearTimeout(bt);
  $('#peek b').textContent = leaf(n);
  $('#peek span').textContent = chapterAt(n);
  bubble.hidden = false;
  const w = track.clientWidth,
    x = KNOB / 2 + (w - KNOB) * along(n),
    half = bubble.offsetWidth / 2,
    dock = $('#dock').clientWidth,
    off = track.offsetLeft;
  bubble.style.left = Math.max(half - off + 4, Math.min(dock - off - half - 4, x)) + 'px';
}
const unpeek = (ms = 0) => {
  clearTimeout(bt);
  bt = setTimeout(() => { bubble.hidden = true; }, ms);
};
slider.onpointerdown = e => slider.setPointerCapture(e.pointerId);
slider.oninput = () => {
  const n = +slider.value;
  if (!browsing) {
    notes.close();
    panel();
    browsing = { from: reader.position(), start: reader.here(sizes) };
    $('#stage').classList.add('browsing');
  }
  browsing.n = n;
  knob(n);
  peek(n);
  reader.browse(reader.locate(n, sizes)).catch(fail);
};
async function browsed() {
  if (!browsing) return;
  const { from, start, n } = browsing, b = book;
  browsing = null;
  unpeek(900);
  await reader.hop?.catch(() => {});
  if (browsing || !b || book !== b || reader.shown !== b) return;
  $('#stage').classList.remove('browsing');
  if (Math.abs(n - start) > 1) mark(from);
  reader.paint(false, true);
}
slider.onchange = slider.onpointerup = slider.onpointercancel = slider.onblur = browsed;
track.onpointermove = e => {
  if (e.pointerType !== 'mouse' || browsing || !book) return;
  const r = track.getBoundingClientRect();
  peek(Math.round(Math.max(0, Math.min(1, (e.clientX - r.left - KNOB / 2) / (r.width - KNOB))) * slider.max));
};
track.onpointerleave = () => { if (!browsing) unpeek(); };
reader.addEventListener('counted', e => {
  scale();
  if (book && reader.shown === book) shelf.patch(bookId, { count: e.detail });
});
addEventListener('resize', scale);
const fulls = [$('#full'), $('#note-full')];
for (const b of fulls) { b.hidden = !canFull(); b.onclick = fullscreen; }
const drawFull = () => {
  const on = isFull();
  root.classList.toggle('is-full', on);
  const name = on ? 'Leave full screen' : 'Full screen';
  for (const b of fulls) { b.title = `${name} (F)`; b.setAttribute('aria-label', name); }
};
onFull(drawFull);
drawFull();
initCorners();
/* Keyboard. The list readers see is in shortcuts.js. */
// Goes to the nearest entry in the contents that starts on a later or an earlier page.
function chapter(dir) {
  const at = reader.sizes(), here = reader.here(at);
  const starts = book.toc.map((t, k) => ({
    t,
    page: t.index < 0 ? NaN : at.slice(0, t.index).reduce((a, b) => a + b, 0) + (t.hash ? reader.count.toc[k] || 0 : 0)
  }));
  const to = dir > 0 ? starts.find(s => s.page > here) : starts.findLast(s => s.page < here);
  if (to) jump(() => reader.show(to.t.index, { hash: to.t.hash }));
}
const ends = last =>
  (last ? reader.atEnd : reader.atStart) || jump(() => reader.show(last ? book.spine.length - 1 : 0, { end: last }));
const picked = () => !$('#mark').hidden;
function highlight() {
  if ($('#colors [aria-pressed=true]')) return;
  ($(`#colors [data-color="${settings.color}"]`) || $('#colors button')).click();
}
$('#colors').addEventListener('click', e => {
  const c = e.target.closest('[data-color]')?.dataset.color;
  if (c) {
    settings.color = c;
    prefs.save('reading', settings);
  }
});

function keys(e) {
  stirred();
  if (e.defaultPrevented || e.isComposing) return;
  const key = named(e),
    at = e.target;
  const typing = /^(input|textarea|select|option)$/.test(at.localName) || at.isContentEditable, sliding = typing && at.type === 'range';
  let act, again = false; // again: holding the key down repeats it
  if (lock.on) {
    // Turning pages, and nothing else. Chez Moi's own shortcuts and the browser's for zoom and Back are kept from doing anything.
    lock.show();
    if (key === 'Enter') {
      e.preventDefault();
      if (!e.repeat) lock.press();
      return;
    }
    if (key === 'k' && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      if (!e.repeat) lock.pressK();
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) {
      if ('+=-0,/fo[]'.includes(key) || /^Arrow/.test(key)) e.preventDefault();
      return;
    }
    const go = {
      ArrowRight: () => reader.turn(1),
      ArrowLeft: () => reader.turn(-1),
      PageDown: () => reader.forth(1),
      PageUp: () => reader.forth(-1),
      ' ': () => reader.forth(e.shiftKey ? -1 : 1),
      ...reader.tall && { ArrowDown: () => reader.scroll(90), ArrowUp: () => reader.scroll(-90) }
    }[key];
    if (key !== 'Tab') e.preventDefault();
    return go?.();
  }
  if ($('dialog[open]:not(#settings)')) return;
  // The shortcuts of all pages. The rest is for an open book.
  if (common(e, { panel: setup, add: adding.open, organize: () => organize.open(), book: !!book, more: {
    ...library.place() === 'notes' ? notepage.keys : { '[': () => tab(-1), ']': () => tab(1), r: goalpage.open }
  }, go: [() => visit('../'), () => visit('../#folders'), ...['all', 'notes'].map(place => () => $(`#side-nav [data-place=${place}]`).click()), () => visit('../#recipes'), () => visit('../#career')] })) return;
  if (setup.isOpen || !book) return;
  if (mod(e)) {
    act = { '+': () => resize(1), '=': () => resize(1), '-': () => resize(-1), 0: () => resize(0) }[key];
    again = '+=-'.includes(key);
    if (!typing) {
      act ||= {
        Home: () => ends(false),
        End: () => ends(true),
        ...mac && { ArrowUp: () => ends(false), ArrowDown: () => ends(true), '[': () => $('#home').click() }
      }[key];
      // Selected words copy by themselves; a tapped sentence is not a selection, so copy it here.
      if (
        key === 'c' && picked() && !String(getSelection()) && !String(at.ownerDocument?.getSelection() || '')
      ) act = () =>
        $('#mark-copy').click();
    }
  } else if (e.altKey && !e.ctrlKey && !e.metaKey) { if (book && !mac && !typing && key === 'ArrowLeft') act = () => $('#home').click(); } else if (e.metaKey || e.ctrlKey || e.altKey || typing && !(sliding && key === 'Escape')) return;
  else {
    const turn = d => () => reader.turn(d),
      on = d => () => reader.forth(d),
      up = d => reader.tall && (() => reader.scroll(d * 90)),
      step = d => e.shiftKey ? String(at.ownerDocument?.getSelection() || '') ? null : () => chapter(d) : turn(d);
    // Inside a panel these scroll it, as they do anywhere else.
    const page = at.closest?.('#side,#contents,#type,#zooms,#focus') ? {} : {
      PageDown: on(1),
      PageUp: on(-1),
      ArrowDown: up(1),
      ArrowUp: up(-1),
      ' ': at.closest?.('button') ? null : on(e.shiftKey ? -1 : 1),
      Home: () => ends(false),
      End: () => ends(true)
    };
    act = {
      ...page,
      ArrowRight: step(1),
      ArrowLeft: step(-1),
      '+': () => resize(1),
      '=': () => resize(1),
      '-': () => resize(-1),
      p: () => $('#b-focus').click(),
      k: () => lock.lock(),
      t: () => panel('#contents'),
      m: pen,
      h: picked() ? highlight : null,
      d: picked() && !$('#mark-look').hidden ? () => $('#mark-look').click() : null,
      n: () => picked() ? $('#mark-note').click() : sideTab() === 'notes' ? side() : openSide('notes'),
      a: () => picked() ? $('#mark-ask').click() : sideTab() === 'ask' ? side() : openSide('ask'),
      Escape: () => { if (!notes.close()) panel(); }
    }[key];
    again = /^(Arrow|Page)|^[ +=-]$/.test(key) && !e.shiftKey;
  }
  if (!act) return;
  e.preventDefault();
  if (!e.repeat || again) act();
}
addEventListener('keydown', keys);
document.addEventListener('visibilitychange', () => document.hidden && save());
addEventListener('pagehide', save);
// While the page is locked, the browser's Back button does not leave the book.
const route = () => {
  const id = location.hash.slice(1);
  if (lock.on && id !== bookId) return history.pushState(null, '', '#' + bookId);
  if (id === 'notes') {
    library.go({ place: 'notes' });
    if (!$('#reader').hidden) leave();
  } else if (id) {
    if (id !== bookId) {
      save();
      openBook(id);
    }
  } else if (!$('#reader').hidden) leave();
  // An empty address after “#notes” is the Library.
  else if (started && library.place() === 'notes') library.go({ place: 'all' });
};
addEventListener('hashchange', route);

/* Highlights, notes and AI */
let chosen = null, pt, recounting = 0;
// The number of To sort. The scan of the folder and a return to this window can change it.
function recount() {
  clearTimeout(recounting);
  recounting = setTimeout(async () => {
    try {
      const root = await homeFolder();
      if (!await allowed(root) || document.hidden) return;
      const { list, newItems } = await import('../../js/waiting.js');
      waits((await newItems(root, await list(root), (await locate(root)).inbox)).waiting.length);
    } catch (e) { console.warn('To sort', e); }
  }, 400);
}
addEventListener('focus', recount);
const chapterName = () => $('#chapter').textContent;
const folder = initFolder({
  toast,
  arrived: list => arrived(list.length),
  openId: id => location.hash = id,
  listed: () => {
    setup.refresh();
    library.refresh().catch(fail);
    recount();
  },
  changed: async () => {
    await moveNotes();
    await notes.load();
    await notepage.refresh();
    if (!book) {
      await library.refresh();
      organize.changed();
      organize.again();
    }
  }
});
shelf.use(folder);
const openMark = (id, note) => {
  wanted = { book: id, note };
  location.hash = id;
};
const library = initLibrary({
  add: () => adding.open(),
  sample,
  notepage: () => notepage,
  timepage: () => goalpage,
  folder,
  toast,
  books: () => books,
  edit: f => edit.open(f).catch(e => {
    console.error(e);
    toast(e.message);
  }),
  openId: id => location.hash = id,
  savedNotes: () => notes.all(),
  openNote: openMark
});
// The person's own notes, and their connection to the open book.
const notepage = initNotePage({
  folder,
  toast,
  openBook: path => { const f = folder.info(path); if (f) folder.open(f).catch(fail); },
  steps: () => setup.open('apps'),
  marks: library.marks,
  openMark,
  refine: initRefine({ toast, model: () => chat.chosen(), lost: () => chat.lost() }),
  show: () => {
    library.go({ place: 'notes' });
    if (book) $('#home').click();
  },
});
const pathNow = async () => (await shelf.get(bookId))?.path;
async function aboutBook() {
  const path = book && await pathNow(), list = path ? notepage.book.about(path) : [];
  $('#about-list').replaceChildren(...list.length ? [el('h3', '', 'Your notes about this book')] : [], ...list.map(n => { const b = el('button', 'link', n.title); b.onclick = () => notepage.go(n.path).catch(fail); return b; }));
}
$('#book-note').onclick = async () => {
  if (!await folder.ready()) return;
  const path = await pathNow(), { title, author } = book, quote = t => JSON.stringify(t.replace(/\s+/g, ' '));
  const link = path && notepage.book.bookLink(path, title);
  await notepage.create(title, `---\n${link?.startsWith('[[') ? `book: ${quote(link)}\n` : ''}${author ? `author: ${quote(author)}\n` : ''}---\n${link && !link.startsWith('[[') ? `${link}\n` : ''}\n`).catch(fail);
};
const notes = initNotes({
  about: () => aboutBook().catch(console.warn),
  send: async a => {
    if (!await folder.ready()) return;
    const path = await pathNow(), from = [path ? notepage.book.bookLink(path, book.title) : book.title, chapterName()].filter(Boolean).join(', ');
    notepage.put([`> ${a.quote.replace(/\s+/g, ' ').trim()}`, a.note, `— ${from}`].filter(Boolean).join('\n\n'), book.title);
  },
  look: a => setup.lookup.show(a),
  folder,
  reader,
  toast,
  jump,
  sync: () => sync(),
  markers: () => settings.margin === 'on',
  reveal: () => { if (!roomy()) side(); },
  current: () => ({ id: bookId, book }),
  ask: a => {
    panel();
    chat.open(a);
  },
  picked: a => {
    chosen = a;
    if (a) {
      panel();
      toast.hide();
    }
    share();
  },
});
const chat = initChat({
  show: () => side('ask'),
  online: s => {
    $('#ai-line').hidden = !s;
    $('#ai-line span').textContent = s ? s.split(' (')[0] : '';
    $('#ai-line').title = s ? `${s} connected` : '';
  },
  addNote: (a, text) => notes.addNote(a, text),
  context: a => ({
    at: a,
    quote: a.quote,
    title: book.title,
    author: book.author,
    chapter: chapterName(),
    passage: reader.passage(a.s, a.i)
  }),
});
const goalpage = initTime({
  toast,
  openId: id => location.hash = id,
  settings: part => setup.open(part),
  face: (r, id) => library.faceOf(r, id),
  changed: () => focus?.draw(),
  now: () => book && reader.shown === book && { id: bookId, pct: reader.progress() }
});
const focus = initFocus(
  { goals: goalpage.goals, lock: () => lock, reading: () => !!book, ready: folder.loaded, close: () => panel() }
);
const setup = initSettings({
  library: { access: folder.access, name: folder.name, count: () => $('#folder-info').textContent },
  // A new home folder starts on the Home page, which creates the folders in it.
  change: async () => { await pickHome(); visit('../'); },
  before: () => panel(),
  ai: () => chat.link(),
});
let beside = '';
const lock = initLock({
  reader,
  before: () => {
    notes.close();
    panel();
    beside = roomy() ? sideTab() : '';
    side('', false);
    if (reader.marking) pen();
  },
  after: () => {
    if (beside && roomy()) side(beside, false);
    beside = '';
  }
});
reader.addEventListener('stir', () => {
  lock.show();
  stirred();
});
for (
  const t of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart']
) addEventListener(t, stirred, { passive: true, capture: true });
$$('[data-lock]').forEach(b => b.onclick = lock.lock);
const edit = initEdit({ folder, books: () => books });
// The Organize window. The part for the files comes only when a person opens it.
let files = null;
const organize = organizer({
  books: async () => books,
  files: () => files ??= Promise.all([import('../../js/organize.js'), import('../../js/home.js')]).then(([{ filePart }, home]) => filePart({
    win: organize, toast,
    async fresh() { await home.restore(); await home.scan(false); },
    before: () => notepage.flush(),
    async after() { await home.scan(false); await folder.scanAgain(); await notepage.refresh(); },
    openFile(path) {
      organize.close();
      const notes = home.home.dirs.notes;
      if (notes && path.startsWith(`${notes}/`) && /\.md$/i.test(path)) notepage.go(path.slice(notes.length + 1)).catch(fail);
      else { sessionStorage.folderGo = path; visit('../#folders'); }
    },
  })),
  models: () => chat.models(),
  chosen: () => chat.chosen(),
  start: () => library.place() === 'notes' ? 'notes' : 'library',
  opened: () => folder.ready(),
  reset() { files?.then(f => f.stale(), () => {}); },
});
const books = bookPart({
  win: organize,
  folder,
  toast,
  picture: f => library.face(f),
  openPath(f) {
    organize.close();
    folder.open(f).catch(e => {
      console.error(e);
      toast(e.name === 'NotFoundError' ? 'That file has moved. Rescan the folder.' : e.message);
    });
  }
});
function share() {
  clearTimeout(pt);
  pt = setTimeout(() => {
    if (book && reader.shown === book) sharePage({
      book_id: bookId,
      title: book.title,
      author: book.author,
      chapter: chapterName(),
      percent: Math.round(reader.progress() * 100),
      selected: chosen?.quote || null,
      page_text: reader.pageText()
    });
  }, 500);
}
initBridge({
  book: () => book && { id: bookId, title: book.title, author: book.author },
  share,
  refresh: notes.refresh,
  snapshot: notes.snapshot,
  merge: async more => {
    const ok = await notes.merge(more);
    share();
    return ok;
  }
});
document.addEventListener('visibilitychange', () => document.hidden || notes.refresh());
addEventListener('focus', () => notes.refresh());
// Notes an older version kept in the browser move to files as soon as there is a folder for them.
async function moveNotes() {
  if (await folder.access() !== 'granted') return;
  const all = await store.allNotes();
  await store.dropNotes(all.filter(n => n.deleted).map(n => n.id));
  for (const id of new Set(all.filter(n => !n.deleted).map(n => n.book))) {
    if (id === bookId) continue;
    const blob = await shelf.file(id);
    if (blob) try {
      const b = await open(blob, await shelf.get(id));
      await notes.move(id, b);
      b.close();
    } catch (e) { console.error(e); }
  }
  store.setKv('bridge');
}
reader.addEventListener('tap', e => {
  if (notes.close()) e.preventDefault();
  else if (!roomy() && sideTab()) {
    side();
    e.preventDefault();
  }
});
reader.addEventListener('moved', share);
function pen() {
  reader.marking = !reader.marking;
  $('#pen').setAttribute('aria-pressed', reader.marking);
  if (reader.marking) toast('Tap a sentence to mark it. Swipe or use the arrows to turn pages.');
  else notes.close();
}
$('#pen').onclick = pen;
/* Adding books */
// With a folder, books are copied into the Inbox of the home folder. A person can read them at once, and approves their places in the list
// To sort. Without a folder, this browser keeps them.
const arrived = n => toast(`${count(n, 'new book is', 'new books are')} in the Inbox. You can read a book before you sort it.`, { label: 'Open To sort', run: () => visit('../#sort') });
async function addFiles(files, { here, show } = {}) {
  // The Library folder is there, but the browser has not opened it yet.
  if (!here && await folder.access() === 'prompt' && !await folder.ready()) return;
  if (!here && folder.root()) {
    const got = await folder.take(files),
      fresh = got.filter(g => !g.had).map(g => g.path),
      had = got.filter(g => g.had);
    if (show && got.length === 1) return folder.open(folder.info(got[0].path));
    if (fresh.length) {
      if (!book) library.go({ place: 'all', status: 'all' });
      arrived(fresh.length);
    }
    if (had.length) toast(
      had.length === 1
        ? `You already have this book: ${had[0].path}`
        : `You already have ${had.length} of these books, so they were not copied.`
    );
    return;
  }
  let last, added = 0;
  for (const f of files) {
    try {
      const b = await open(f);
      const id = await fingerprint(f);
      if (await store.get(id)) await store.patch(id, { name: f.name });
      else await store.add({
        id,
        name: f.name,
        title: b.title,
        author: b.author,
        cover: await b.cover(),
        ...b.fixed && { type: 'pdf' },
        added: Date.now(),
        pct: 0
      }, new Blob([f], { type: b.fixed ? MIME.pdf : MIME.epub }));
      b.close();
      last = id;
      added++;
    } catch (e) {
      console.error(e);
      toast(`${f.name}: ${e.message}`);
    }
  }
  if (added) navigator.storage?.persist?.();
  if (added === 1 && files.length === 1) location.hash = last;
  else await library.refresh();
  return last;
}
// The same + dialog as on the other pages. Items that are not books go to Folders, which finds a place for them.
const away = keep => async (items, about) => {
  if (!await homeFolder()) {
    toast('Create your home folder in Chez Moi first.');
    return false;
  }
  await hand({ items, about, keep });
  visit('../#sort');
};
const adding = adder({ library: true, ready: () => !lock.on, books: items => addFiles(items.flatMap(i => i.files.map(f => f.file))), place: away(false), keep: away(true) });
$$('[data-pick]').forEach(b => b.onclick = adding.open);
async function sample() {
  try {
    const r = await fetch('books/guide.epub');
    if (!r.ok) throw 0;
    await addFiles([new File([await r.blob()], 'Library - A Short Guide.epub')], { show: true });
  } catch { toast('The guide could not be loaded. Check your connection and try again.'); }
}
/* PWA */
window.launchQueue?.setConsumer(async p => {
  if (p.files?.length) {
    await folder.loaded;
    addFiles(await Promise.all(p.files.map(h => h.getFile())), { show: true });
  }
});
let prompt;
addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  prompt = e;
  $('#install').hidden = false;
});
$('#install').onclick = () => {
  prompt?.prompt();
  $('#install').hidden = true;
};
navigator.serviceWorker?.register('../sw.js', { updateViaCache: 'none' }).catch(console.error);
// Keeps the PDF viewer for offline use, once everything else has settled.
navigator.serviceWorker?.ready.then(r => setTimeout(() => r.active?.postMessage('keep-pdf'), 4000));

startLook({ show, hint: 'L' });
library.refresh().catch(fail);
route();
started = true;
glide($('#status'), '[aria-pressed=true]');
$('#open-organize').onclick = () => organize.open();
glide($('#side-tabs>div'), '[aria-pressed=true]');
glide($('#side-nav'), '[data-place][aria-current=true]');
glide($('#folder-scroll'), '[aria-current=true]');
// A different page of Chez Moi can ask for a book, or for a part of the Library.
function wished() {
  const wish = JSON.parse(sessionStorage.libraryGo || 'null');
  delete sessionStorage.libraryGo;
  if (wish?.book) folder.loaded.then(async () => {
    // A book that is new in the folder is there only after the first scan.
    for (let n = 0; n < 60 && !folder.info(wish.book); n++) await new Promise(r => setTimeout(r, 150));
    const f = folder.info(wish.book);
    if (f) await folder.open(f);
    else toast('The Library did not find this book. Scan the folder again.');
  }).catch(fail);
  else if (wish?.edit) folder.loaded.then(async () => {
    for (let n = 0; n < 60 && !folder.info(wish.edit); n++) await new Promise(r => setTimeout(r, 150));
    const f = folder.info(wish.edit);
    if (f) await edit.open(f);
    else toast('The Library did not find this book. Scan the folder again.');
  }).catch(fail);
  else if (wish) {
    const { note, past, open, read, ...where } = wish;
    if (!open) library.go(where);
    else folder.loaded.then(async () => { await notepage.book.refresh(); await notepage.go(open, { edit: !read, read }); }).catch(fail);
    if (past) goalpage.open();
    if (note) folder.loaded.then(() => $('#note-new').click()).catch(fail);
  }
}
wished();
// Settings, Help can ask for a note of the guide on this page.
addEventListener('wish', wished);
library.search();
folder.loaded.then(homeFolder).then(checkVault).catch(console.warn);
// During full screen, Home can open above this page. After that, this page reads its folder again.
addEventListener('pageshow', e => { if (e.persisted) { wished(); if (!$('#rescan').hidden) $('#rescan').click(); } });
// Other parts of Chez Moi open the settings here with ?settings=ai.
const part = new URLSearchParams(location.search).get('settings');
if (part) {
  history.replaceState(null, '', location.pathname);
  setup.open(part);
}
