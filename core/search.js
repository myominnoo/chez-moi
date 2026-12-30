// The search box. It operates the same on all pages:
// - The results show while the person writes. A line above them leads to the same search on the other page.
// - Enter opens the first result. The arrow keys move through the results, and Escape goes back to the box.
// - Escape in the box removes the words, and the page goes back to the place before the search.
import { $, el } from './dom.js';
import { visit } from './full.js';
const KEY = 'chezMoiSearch', NEXT = ['ArrowDown', 'ArrowRight'], PAST = ['ArrowUp', 'ArrowLeft'];
// set(words): shows the results. hits(): the results that a person can open. what(): the words for the results, or '' if the page itself shows them. other: the label and the address of the other page.
export function searchBox({ set, hits, what, other }) {
  const box = $('#find'), line = el('p', 'search-more'), text = el('span'), go = el('button', 'link', other[0]);
  const seen = () => hits().filter(e => e.checkVisibility());
  function draw() {
    const q = box.value.trim();
    line.hidden = !q || !what();
    text.textContent = `${what()} with “${q}”`;
  }
  const change = () => { draw(); set(box.value); };
  const take = () => { const q = sessionStorage[KEY]; delete sessionStorage[KEY]; if (q) { box.value = q; change(); } };
  go.onclick = () => { sessionStorage[KEY] = box.value.trim(); visit(other[1]); };
  line.setAttribute('role', 'status');
  line.append(text, go);
  line.hidden = true;
  $('.scroll').prepend(line);
  box.oninput = change;
  box.onkeydown = e => {
    if (e.isComposing) return;
    const first = seen()[0];
    if (e.key === 'Escape') {
      if (box.value) { box.value = ''; change(); } else box.blur();
    } else if (e.key === 'Enter' && box.value.trim()) first?.click();
    else if (e.key === 'ArrowDown' && box.value.trim()) first?.focus();
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  document.addEventListener('keydown', e => {
    if (!box.value.trim() || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    const all = seen(), i = all.indexOf(document.activeElement), by = NEXT.includes(e.key) ? 1 : PAST.includes(e.key) ? -1 : 0;
    if (i < 0 || !by && e.key !== 'Escape') return;
    e.preventDefault();
    if (!by || i + by < 0) box.focus();
    else all[Math.min(all.length - 1, i + by)].focus();
  });
  addEventListener('pageshow', e => { if (e.persisted) take(); });
  // clear(): empties the box and does not change the place. take(): the words that come from the other page.
  return { clear() { box.value = ''; draw(); }, take };
}
