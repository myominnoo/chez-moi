// The list of AI models that a shortcut opens on all pages: write to search, use the arrows, and press Enter.
import { toast } from '../lib/shared-ui/js/index.js';
import { isLocal, label, owner } from './ai.js';
import { el, icon } from './dom.js';
import { covered } from './full.js';
import { mod } from './shortcuts.js';

// all() gives the models, now() the model in use, choose(model) selects one, and look() finds them again.
export function modelList({ all, now, choose, look }) {
  const win = el('dialog', 'dialog models picker');
  win.setAttribute('aria-label', 'AI models');
  win.innerHTML = `<label>${icon('search')}<input type="search" role="combobox" aria-expanded="true" aria-controls="models-list" aria-label="Search the AI models" placeholder="Select an AI model" autocomplete="off" spellcheck="false"></label><ul id="models-list" role="listbox" aria-label="AI models"></ul><p class="note" role="status"></p>`;
  document.body.append(win);
  const find = win.querySelector('input'), list = win.querySelector('ul'), say = win.querySelector('p'), rows = () => [...list.querySelectorAll('[role=option]')];
  let at = 0, seen = [];
  function mark(i) {
    const r = rows();
    at = r.length ? (i + r.length) % r.length : 0;
    r.forEach((li, k) => li.classList.toggle('on', k === at));
    find.setAttribute('aria-activedescendant', r[at]?.id || '');
    r[at]?.scrollIntoView({ block: 'nearest' });
  }
  function draw() {
    const words = find.value.toLowerCase().split(/\s+/).filter(Boolean), groups = new Map(), used = now();
    seen = [];
    for (const m of all()) {
      const head = isLocal(m) ? `${m.server}, on this computer` : `Online through ${owner(m)}`;
      if (!words.every(w => `${label(m)} ${m.id} ${head}`.toLowerCase().includes(w))) continue;
      if (!groups.has(head)) groups.set(head, []);
      groups.get(head).push(m);
    }
    list.replaceChildren(...[...groups].flatMap(([head, models]) => [el('li', 'sec', head), ...models.map(m => {
      const li = el('li'), i = seen.push(m) - 1, mine = m === used;
      li.id = `model-${i}`;
      li.role = 'option';
      li.setAttribute('aria-selected', mine);
      li.append(el('span', '', label(m)));
      if (mine) li.insertAdjacentHTML('beforeend', icon('check'));
      li.onpointermove = () => { if (i !== at) mark(i); };
      li.onclick = () => take(i);
      return li;
    })]));
    say.textContent = seen.length ? '' : all().length ? 'No model matches.' : 'The app found no AI. Refer to Settings, AI.';
    say.hidden = !say.textContent;
    mark(words.length ? 0 : Math.max(0, seen.indexOf(used)));
  }
  function take(i) {
    const m = seen[i];
    if (!m) return;
    win.close();
    choose(m);
    toast(`${label(m)} is the AI model now. ${isLocal(m) ? 'Your data stays on this computer.' : `Your questions go to ${owner(m)}.`}`);
  }
  find.oninput = draw;
  win.onclick = e => { if (e.target === win) win.close(); };
  win.onkeydown = e => {
    if (e.isComposing) return;
    const act = { ArrowDown: () => mark(at + 1), ArrowUp: () => mark(at - 1), Enter: () => take(at) }[e.key];
    if (act) { e.preventDefault(); act(); }
  };
  // This key operates also in a text field, in a book, and in a window.
  addEventListener('keydown', e => {
    if (!mod(e) || e.shiftKey || e.key !== ';' || e.repeat || covered()) return;
    e.preventDefault();
    if (win.open) return win.close();
    find.value = '';
    win.showModal();
    draw();
    // A model that started after the last search comes into the list.
    look().then(() => { if (win.open) draw(); }).catch(console.warn);
  });
}
