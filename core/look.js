// The light and the look of the pages of a book. The Settings window has the controls. The Library also has some of them beside the book.
import './window.js';
import { setRange, theme } from '../lib/shared-ui/js/index.js';
import { $, $$, el } from './dom.js';
import * as prefs from './prefs.js';
const FACES = {
  book: ['As published', 'inherit'],
  serif: ['Old style', '"Iowan Old Style","Palatino Linotype",Palatino,"Book Antiqua",serif'],
  georgia: ['Georgia', 'Georgia,serif'],
  times: ['Times', '"Times New Roman",Times,serif'],
  sans: ['Sans', 'system-ui,sans-serif'],
  verdana: ['Verdana', 'Verdana,Geneva,sans-serif'],
};
// The typefaces for notes. A Mac has all of them. The numbers are the space between letters, the space between words, and the height of a line.
// The letters of American Typewriter are close together, so it gets more space.
const NOTE_FACES = {
  type: ['Typewriter', '"American Typewriter","Courier Prime","Courier New",Courier,monospace', '.03em', '.05em', 1.8],
  courier: ['Courier', '"Courier New",Courier,monospace'],
  serif: ['Old style', 'var(--serif)'],
  sans: ['Sans', 'system-ui,sans-serif'],
};
export const look = { theme: 'auto', motion: 'on', when: 'both', from: '20:00', to: '07:00', view: 'double', font: 'serif', size: 20, leading: 1.6, margin: 'on', fit: 'page', zoom: 1, turn: 'turn', scroll: 'off', edge: 'normal', noteface: 'type', write: 'on', sound: 'mode', volume: 60, paper: 'on', dim: 'on', ink: 'on', version: 3 };
// Before there was Auto, every change saved the light as well, chosen or not. One that only matched the computer becomes Auto.
const auto = v => v && !v.when && v.theme === (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light') ? { ...v, theme: 'auto' } : v;
// Each change saves all values, so an old usual value is not a choice of the person. Before version 2 the size was 19, and before version 3 the view was one page.
const older = v => { const now = auto(v), n = now?.version || 1; return now && n < 3 ? { ...now, version: 3, ...n < 2 && now.size === 19 && { size: 20 }, ...now.view === 'single' && { view: 'double' } } : now; };
Object.assign(look, older(prefs.get('reading', {})));
export const full = () => ({ ...look, theme: document.documentElement.dataset.theme, stack: (FACES[look.font] || FACES.serif)[1] });

let after = drawLook, on = false;
export function drawLook() {
  // frame.css and early.js read this.
  const root = document.documentElement;
  root.dataset.motion = look.motion;
  // The Library reads these for the notes and the typewriter.
  const [, stack, letters = 'normal', words = 'normal', lines = 1.65] = NOTE_FACES[look.noteface] || NOTE_FACES.type;
  for (const [k, v] of Object.entries({ '--note': stack, '--note-letters': letters, '--note-words': words, '--note-lines': lines })) root.style.setProperty(k, v);
  root.dataset.dim = look.dim;
  $('#type-more').hidden = look.write !== 'on';
  $('#auto-light').hidden = look.theme !== 'auto';
  $('#auto-times').hidden = look.when !== 'times';
  $$('[data-time]').forEach(i => { if (i !== document.activeElement) i.value = look[i.dataset.time]; });
  $$('[data-set] button').forEach(b => b.setAttribute('aria-pressed', String(look[b.parentElement.dataset.set]) === b.value));
  $$('[data-range]').forEach(r => setRange(r, look[r.dataset.range]));
  $$('[data-out]').forEach(o => { o.textContent = o.dataset.out === 'leading' ? look.leading.toFixed(1) : look[o.dataset.out]; });
  Object.assign($('#set-sample').style, { fontFamily: look.font === 'book' ? 'var(--serif)' : full().stack, fontSize: look.size + 'px', lineHeight: look.leading });
  document.dispatchEvent(new Event('look'));
}
export function setLook(change) {
  Object.assign(look, change);
  prefs.save('reading', look);
  after();
}
export const light = change => theme.set(change).catch(console.error);
// show() draws the page after each change. It calls drawLook().
export function startLook({ show = drawLook, hint } = {}) {
  after = show;
  on = true;
  theme.start({
    get: () => look,
    save: change => { Object.assign(look, change); prefs.save('reading', look); },
    apply: show,
    say: text => { $('#auto-say').textContent = text; },
    ...hint && { hint },
  });
}
prefs.on('reading', v => {
  Object.assign(look, older(v));
  if (on) theme.refresh();
});
for (const [set, faces] of [['font', FACES], ['noteface', NOTE_FACES]]) for (const [k, [name, stack]] of Object.entries(faces)) $$(`[data-set=${set}]`).forEach(g => {
  const b = Object.assign(el('button', '', name), { value: k });
  b.style.fontFamily = stack;
  g.append(b);
});
$$('[data-set]').forEach(group => group.onclick = e => {
  const value = e.target.closest('button')?.value, key = group.dataset.set;
  if (value === undefined) return;
  if (key === 'theme') light({ theme: value });
  else if (key === 'when') light({ theme: 'auto', when: value });
  else setLook({ [key]: key === 'zoom' ? +value : value, ...key === 'fit' && { zoom: 1 } });
});
$$('[data-range]').forEach(r => r.oninput = () => setLook({ [r.dataset.range]: +r.value }));
$$('[data-time]').forEach(i => i.onchange = () => {
  if (i.value) light({ theme: 'auto', [i.dataset.time]: i.value });
  else i.value = look[i.dataset.time];
});
