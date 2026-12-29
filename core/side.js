// The three sizes of the side menu: full, icons only, and hidden. The size is the same on all pages, and it stays after a new load.
// core/early.js sets it before the page is drawn. A narrow window does not use it, because the menu opens above the content there.
import { calm, GLIDE, shift } from '../lib/shared-ui/js/index.js';
import { $, $$ } from './dom.js';
const KEY = 'chezMoiSide', root = document.documentElement, roomy = matchMedia('(min-width:900px)');
const now = () => root.dataset.side || '';
// The last size that is not hidden.
let before = now() === 'icons' ? 'icons' : '';

function draw() {
  const icons = now() === 'icons', a = $('#side-icons');
  a.querySelector('use').setAttribute('href', icons ? '#i-chevrons-right' : '#i-chevrons-left');
  a.title = icons ? 'Show the names (S)' : 'Show only icons (S)';
  a.setAttribute('aria-label', icons ? 'Show the names in the menu' : 'Show only icons in the menu');
  a.setAttribute('aria-expanded', !icons);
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
$('#side-icons').onclick = icons;
$('#side-hide').onclick = hide;
// In a large window, the menu button shows the hidden menu. In a narrow window, the page opens the menu.
$('#b-menu').addEventListener('click', e => { if (now() !== 'off' || !roomy.matches) return; e.stopImmediatePropagation(); hide(); $(now() === 'icons' ? '#side-icons' : '#side-hide').focus(); }, true);
// During full screen, a different page can change the size.
addEventListener('pageshow', e => { if (e.persisted) { root.dataset.side = localStorage[KEY] || ''; draw(); } });
draw();
