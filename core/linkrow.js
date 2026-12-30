// A short row of links, for example to the notes that link to a file. It shows the first links, and “more” shows all of them.
import { el } from './dom.js';
const FEW = 4;
let wide = '';
// key: the item that the row belongs to. words: the text at the start. list: [{ name, title, open }].
export function linkRow(box, key, words, list, focus = false) {
  const all = wide === key || list.length <= FEW + 1;
  box.classList.add('link-row');
  box.classList.toggle('all', all);
  box.hidden = !list.length;
  box.replaceChildren(el('span', '', words), ...(all ? list : list.slice(0, FEW)).map(x => { const b = el('button', '', x.name); b.type = 'button'; if (x.title) b.title = x.title; b.onclick = x.open; return b; }));
  if (list.length <= FEW + 1) return;
  const more = el('button', 'more', all ? 'Show less' : `${list.length - FEW} more`);
  more.type = 'button';
  more.setAttribute('aria-expanded', all);
  more.onclick = () => { wide = all ? '' : key; linkRow(box, key, words, list, true); };
  // In the full list, the button is at the start, so it always shows.
  if (all) box.firstChild.after(more); else box.append(more);
  if (focus) more.focus();
}
