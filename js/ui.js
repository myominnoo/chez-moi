// Small parts that the pages of Chez moi share.
import { icon, toast } from '../lib/shared-ui/js/index.js';
import { el } from '../core/dom.js';
export const button = (text, sign, className = 'quiet') => {
  const b = el('button', className);
  b.type = 'button';
  b.append(...sign ? [icon(sign)] : [], text);
  return b;
};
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
