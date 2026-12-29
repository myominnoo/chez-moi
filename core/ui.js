// Small parts that all pages share.
import { icon, toast } from '../lib/shared-ui/js/index.js';
import { el } from './dom.js';
export const button = (text, sign, className = 'quiet') => {
  const b = el('button', className);
  b.append(...sign ? [icon(sign)] : [], text);
  return b;
};
// Changes the sign and the words of a button.
export const face = (b, sign, text) => b.replaceChildren(icon(sign), text);
export function copier(text) {
  const b = button('Copy', 'copy');
  b.onclick = () => navigator.clipboard.writeText(text).then(() => {
    face(b, 'check', 'Copied');
    setTimeout(() => face(b, 'copy', 'Copy'), 1600);
  }, () => toast('Copying is blocked in this browser.'));
  return b;
}
// A number with one button for less and one for more.
export function counter(name, less, more) {
  const row = el('div', 'counter'), n = el('b'), down = button('', 'minus', ''), up = button('', 'plus', '');
  down.setAttribute('aria-label', less);
  up.setAttribute('aria-label', more);
  row.append(el('span', '', name), down, n, up);
  return { row, n, down, up };
}
export const trouble = e => {
  if (e.name === 'AbortError') return;
  console.error(e);
  toast(e.message);
};
// One change to the files at a time. A second click does nothing.
let busy = false;
export const once = fn => async (...args) => {
  if (busy) return;
  busy = true;
  try { return await fn(...args); } catch (e) { trouble(e); } finally { busy = false; }
};
export const line = (sign, text, small) => {
  const li = el('li'), s = el('span', '', text);
  s.append(el('small', '', small));
  li.append(icon(sign), s);
  return li;
};
// A large window closes with its button, and with a click outside it.
export function closable(win) {
  win.querySelector('[data-shut]').onclick = () => win.close();
  win.addEventListener('click', e => { if (e.target === win) win.close(); });
  return win;
}
