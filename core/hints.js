// After a person holds the Command key (Ctrl on Windows) alone for 3 seconds, each control on the page shows its shortcut.
// A control has its keys in data-keys, in the same form as the list in shortcuts.js.
import { $$, el } from './dom.js';
import { caps, mac } from './shortcuts.js';
const HOLD = 3000, KEY = mac ? 'Meta' : 'Control', layer = el('div');
let timer, on = false;
layer.id = 'key-hints';
layer.popover = 'manual';
layer.setAttribute('aria-hidden', 'true');
document.body.append(layer);
function show() {
  // Only the controls that a person can use now: an open window covers the page.
  const win = $$('dialog[open]').at(-1), all = $$('[data-keys]', win || document).filter(e => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !e.closest('[inert]')), list = [];
  for (const e of all) {
    const r = e.getBoundingClientRect(), hint = el('span'), wide = r.width > 180;
    if (!r.width || r.bottom < 0 || r.top > innerHeight) continue;
    hint.append(el('kbd', '', caps(e.dataset.keys).map(k => k.textContent).join(mac ? '' : '+')));
    // In a wide control the hint is at the right end. On a small control it is at the lower edge.
    hint.style.left = `${Math.max(24, Math.min(innerWidth - 24, wide ? r.right - 10 : r.left + r.width / 2))}px`;
    hint.style.top = `${wide ? r.top + r.height / 2 : Math.min(innerHeight - 14, r.bottom)}px`;
    hint.className = wide ? 'wide' : '';
    list.push(hint);
  }
  const more = el('p');
  for (const [way, what] of [...win ? [] : [['F', 'Full screen']], ['Mod+/', 'All shortcuts']]) { const s = el('span'); s.append(...caps(way), ` ${what}`); more.append(s); }
  layer.replaceChildren(...list, ...win && win.id !== 'settings' ? [] : [more]);
  layer.showPopover();
  on = true;
}
function hide() {
  clearTimeout(timer);
  if (on) layer.hidePopover();
  on = false;
}
addEventListener('keydown', e => {
  hide();
  if (e.key === KEY && !e.repeat && !e.shiftKey && !e.altKey && e.metaKey + e.ctrlKey < 2) timer = setTimeout(show, HOLD);
}, true);
for (const name of ['keyup', 'blur', 'pointerdown', 'wheel']) addEventListener(name, hide, { capture: true, passive: true });
