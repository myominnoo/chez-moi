// Suggestions below a text field while the person types. Enter without a selected row keeps its usual function.
// find(text) gives the rows, with the best one first: { name, hint, icon, run }. An empty text gives the usual rows, for the down arrow.
import { icon } from '../lib/shared-ui/js/index.js';
import { el } from '../core/dom.js';
let count = 0;
export function suggester(input, find) {
  const id = `suggest-${++count}`, box = el('ul', 'suggest');
  let rows = [], on = -1;
  Object.assign(box, { id, hidden: true });
  box.setAttribute('role', 'listbox');
  box.setAttribute('aria-label', 'Suggestions');
  for (const [k, v] of Object.entries({ role: 'combobox', 'aria-autocomplete': 'list', 'aria-controls': id, 'aria-expanded': 'false' })) input.setAttribute(k, v);
  const close = () => { rows = []; on = -1; box.hidden = true; box.replaceChildren(); input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); };
  function mark(i) {
    on = i;
    [...box.children].forEach((li, n) => { li.setAttribute('aria-selected', n === on); if (n === on) li.scrollIntoView({ block: 'nearest' }); });
    if (on < 0) input.removeAttribute('aria-activedescendant'); else input.setAttribute('aria-activedescendant', `${id}-${on}`);
  }
  function pick(row) { input.value = ''; close(); row.run(); input.focus(); }
  function show(text) {
    rows = find(text);
    if (!rows.length) return close();
    box.replaceChildren(...rows.map((r, i) => {
      const li = el('li'), say = el('span', '', r.name);
      li.id = `${id}-${i}`;
      li.setAttribute('role', 'option');
      say.append(el('small', '', r.hint));
      li.append(icon(r.icon), say);
      // The field keeps the focus during the click.
      li.onpointerdown = e => e.preventDefault();
      li.onclick = () => pick(r);
      return li;
    }));
    box.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    mark(-1);
  }
  input.addEventListener('input', () => input.value.trim() ? show(input.value) : close());
  input.addEventListener('blur', close);
  input.addEventListener('keydown', e => {
    if (e.isComposing) return;
    const down = e.key === 'ArrowDown';
    if (down || e.key === 'ArrowUp') {
      if (box.hidden && down) show(input.value);
      if (box.hidden) return;
      e.preventDefault();
      mark((on + (down ? 1 : on < 0 ? 0 : -1) + rows.length) % rows.length);
    } else if (e.key === 'Enter' && on >= 0) { e.preventDefault(); pick(rows[on]); }
    // The window behind the list stays open.
    else if (e.key === 'Escape' && !box.hidden) { e.preventDefault(); e.stopPropagation(); close(); }
  });
  return { box, close };
}
