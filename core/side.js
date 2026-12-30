// The three sizes of the side menu: full, icons only, and hidden. The size is the same on all pages, and it stays after a new load.
// core/early.js sets it before the page is drawn. A narrow window does not use it, because the menu opens above the content there.
import { calm, GLIDE, shift } from '../lib/shared-ui/js/index.js';
import { $, $$, count } from './dom.js';
const KEY = 'chezMoiSide', root = document.documentElement, roomy = matchMedia('(min-width:900px)');
const SIZES = ['off', 'icons', ''], grip = $('#side-grip'), nav = $('#side-nav');
const now = () => root.dataset.side || '';
// The last size that is not hidden.
let before = now() === 'icons' ? 'icons' : '';

function draw() {
  const icons = now() === 'icons', off = now() === 'off';
  grip.title = off ? 'Drag to the right to show the menu' : icons ? 'Drag to the left to hide the menu, or to the right to show the names (S)' : 'Drag to the left to show only icons (S)';
  grip.setAttribute('aria-valuenow', SIZES.indexOf(now()));
  grip.setAttribute('aria-valuetext', off ? 'Hidden' : icons ? 'Only icons' : 'Full');
  // Without the names, a pointer on an icon shows its name.
  for (const b of $$('#side-nav>:is(a,button)')) b.title = icons ? [...b.childNodes].filter(n => n.nodeType === 3).map(n => n.data.trim()).join(' ') : '';
  $('#b-menu').title = now() === 'off' ? 'Show the menu (Shift+S)' : 'Menu';
}
function size(to) {
  if (to === now() || !roomy.matches) return;
  if (to !== 'off') before = to;
  const inside = $('#side-nav').contains(document.activeElement), page = $('.frame>.scroll'), at = () => parseFloat(getComputedStyle(page).paddingLeft), was = at();
  shift([...$('#tools').children], () => { root.dataset.side = to; draw(); });
  localStorage[KEY] = to;
  // The content gets its new width one time. Then it moves from its old place.
  const by = was - at();
  if (!calm() && by) for (const e of page.children) if (e.offsetWidth) e.animate({ transform: [`translateX(${by}px)`, 'none'] }, { duration: 420, easing: GLIDE });
  // A hidden button cannot keep the focus.
  if (to === 'off' && inside) $('#b-menu').focus();
}
export const icons = () => size(now() === 'icons' ? '' : 'icons');
export const hide = () => size(now() === 'off' ? before : 'off');

/* The right edge of the menu: a drag, a click, or the arrow keys change the size. */
const step = by => { const to = SIZES[SIZES.indexOf(now()) + by]; if (to !== undefined) size(to); };
let drag = null;
grip.onpointerdown = e => {
  if (e.button || !e.isPrimary) return;
  e.preventDefault();
  grip.setPointerCapture(e.pointerId);
  // A short drag to the left of the full menu shows the icons. One more drag to the edge of the window hides them.
  const edge = nav.getBoundingClientRect().right;
  drag = { x: e.clientX, moved: false, names: { '': edge - 44, icons: edge + 44, off: 150 }[now()] };
  grip.classList.add('on');
};
grip.onpointermove = e => {
  if (!drag || !(drag.moved ||= Math.abs(e.clientX - drag.x) > 4)) return;
  size(e.clientX > drag.names ? '' : e.clientX > 44 ? 'icons' : 'off');
};
grip.onpointerup = () => { if (drag && !drag.moved) now() === 'off' ? hide() : icons(); };
grip.onlostpointercapture = () => { drag = null; grip.classList.remove('on'); };
grip.onkeydown = e => {
  const act = { ArrowLeft: () => step(-1), ArrowRight: () => step(1), Enter: () => now() === 'off' ? hide() : icons() }[e.key];
  if (!act || e.metaKey || e.ctrlKey || e.altKey) return;
  e.preventDefault();
  e.stopPropagation();
  act();
};
// In a large window, the menu button shows the hidden menu. In a narrow window, the page opens the menu.
$('#b-menu').addEventListener('click', e => { if (now() !== 'off' || !roomy.matches) return; e.stopImmediatePropagation(); hide(); grip.focus({ focusVisible: false }); }, true);
// The number of the items that wait in To sort. The browser keeps it, so a new page shows it immediately.
// kept: the number for the other pages. They do not have the items that the person did not copy yet.
export function waits(n, kept = n) {
  localStorage.chezMoiWaits = kept;
  const b = $('#badge');
  b.textContent = n;
  b.title = `${count(n, 'item')} without a place`;
  b.hidden = !n;
}
waits(+localStorage.chezMoiWaits || 0);
// During full screen, a different page can change the size.
addEventListener('pageshow', e => { if (e.persisted) { root.dataset.side = localStorage[KEY] || ''; draw(); waits(+localStorage.chezMoiWaits || 0); } });
draw();
