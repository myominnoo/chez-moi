// Small parts that all pages share.
import { icon, toast } from '../lib/shared-ui/js/index.js';
import { el } from './dom.js';
export const button = (text, sign, className = 'quiet') => {
  const b = el('button', className);
  b.append(...sign ? [icon(sign)] : [], text);
  return b;
};
// The card of a page that has nothing to show: what to do, why, and the buttons for it.
export function vacant(head, text, ...buttons) {
  const card = el('div', 'vacant'), row = el('div', 'row');
  card.append(el('h2', '', head), ...text ? [el('p', 'soft', text)] : [], ...buttons.length ? [row] : []);
  row.append(...buttons);
  return card;
}
// The same card on each page that needs the home folder. go() opens Home.
export function needsHome(text, go, ...more) {
  const b = button('Go to Home', 'house', 'solid');
  b.onclick = go;
  return vacant('Open your home folder first', text, b, ...more);
}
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
export const size = n => n < 1000 ? `${n} bytes` : n < 1e6 ? `${Math.round(n / 1000)} KB` : n < 1e9 ? `${(n / 1e6).toFixed(1)} MB` : `${(n / 1e9).toFixed(2)} GB`;
// A small picture for a row: the cover of a book, or a sign for the type of the file.
export function mini(path, url = '', folder = false) {
  const d = el('span', url || /\.(epub|mobi|azw3?|fb2|cbz|cbr|djvu)$/i.test(path) ? 'mini volume' : 'mini');
  d.append(url ? Object.assign(el('img'), { alt: '', src: url }) : icon(folder ? 'folder' : /\.(pdf|md|txt|docx?|rtf|odt|pages)$/i.test(path) ? 'file-text' : d.matches('.volume') ? 'book-text' : 'file'));
  return d;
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
// One change to the files at a time. After once(), a second click does nothing. After queued(), the change waits for its turn,
// because it is a different request, for example the move of a second file.
let busy = null;
export const once = fn => async (...args) => {
  if (busy) return;
  const { promise, resolve } = Promise.withResolvers();
  busy = promise;
  try { return await fn(...args); } catch (e) { trouble(e); } finally { busy = null; resolve(); }
};
export const queued = fn => { const run = once(fn); return async (...args) => { while (busy) await busy; return run(...args); }; };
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
