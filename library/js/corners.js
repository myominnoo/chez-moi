// Full screen gives all the space to the pages. The title bar and the page bar are then two small buttons in the corners on the right.
// A bar opens when the pointer is on its corner or at its edge of the screen, or when the corner gets the focus or a tap.
// It closes after the pointer leaves it.
import { $ } from '../../core/dom.js';
import { onFull } from '../../core/full.js';
const REST = 500, EDGE = 6;

export function initCorners() {
  const box = $('#reader'), root = document.documentElement;
  const bars = [['top', '#reader>header', '#type.on,#zooms.on,#focus.on'], ['low', '#dock', '#contents.on,#stage.browsing']].map(([name, id, panel]) => {
    const corner = $(`#corner-${name}`), bar = $(id);
    let timer;
    const used = () => [bar, corner].some(e => e.matches(':hover,:focus-visible') || e.querySelector(':focus-visible')) || !!$(panel);
    const rest = () => { clearTimeout(timer); timer = setTimeout(() => used() ? rest() : box.classList.remove(name), REST); };
    const open = () => { if (root.classList.contains('is-full')) { box.classList.add(name); rest(); } };
    corner.onpointerenter = corner.onfocus = corner.onclick = open;
    return { name, bar, open };
  });
  box.addEventListener('pointermove', e => {
    if (e.clientY < EDGE) bars[0].open();
    else if (e.clientY > innerHeight - EDGE) bars[1].open();
  }, { passive: true });
  // The button that started full screen must not keep its bar open.
  onFull(() => { for (const { name, bar } of bars) { box.classList.remove(name); if (bar.contains(document.activeElement)) document.activeElement.blur(); } });
}
