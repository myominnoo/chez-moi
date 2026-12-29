// Motion that all pages share. Only the opacity and the position change, so the browser does not calculate the layout again.
import { calm, GLIDE, shift, swapping } from '../lib/shared-ui/js/index.js';
// New content comes in with a short move up.
export function enter(...els) {
  if (calm() || swapping()) return;
  els.filter(e => e?.offsetParent).forEach((e, i) => e.animate({ opacity: [0, 1], transform: ['translateY(14px)', 'none'] }, { duration: 420, delay: i * 45, easing: GLIDE, fill: 'backwards' }));
}
// Runs change(). The tools that stay move to their new places, and new tools come in.
export function tools(change) {
  const all = [...document.querySelector('#tools').children], had = all.filter(e => e.offsetWidth);
  shift(all, change);
  if (!calm() && !swapping()) for (const e of all) if (e.offsetWidth && !had.includes(e)) e.animate({ opacity: [0, 1], scale: [.94, 1] }, { duration: 320, easing: GLIDE });
}
