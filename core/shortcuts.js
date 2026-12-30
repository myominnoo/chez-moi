// Names of keys on Mac and Windows, and the list of shortcuts. What each one does is in keys() in library/js/app.js, and in js/app.js.
import './window.js';
import { theme } from '../lib/shared-ui/js/index.js';
import { $, el } from './dom.js';
import { covered, fullscreen, visit } from './full.js';
import * as side from './side.js';
import { GUIDE } from './guide.js';
import { homeFolder, locate } from './folders.js';
import { openGuide } from './guidebook.js';
import { button, trouble } from './ui.js';
import { render } from '../library/js/markdown.js';
import { icon } from '../lib/shared-ui/js/index.js';
export const mac = /mac|iphone|ipad/i.test(navigator.userAgentData?.platform || navigator.platform);
const LIST = [
  ['All pages', [['Home', '1'], ['Folders', '2'], ['Library', '3'], ['Notes', '4'], ['Recipes', '5'], ['Career', '6'], ['Search', 'Mod+F', '/'], ['Add files', 'Mod+O'], ['Organize', 'G'], ['Day, Sepia, or Night', 'L'], ['Full screen', 'F'], ['Menu with only icons', 'S'], ['Hide or show the menu', 'Shift+S'], ['Open Obsidian', 'O'], ['Select an AI model', 'Mod+;'], ['Settings', 'Mod+,'], ['Show this list', 'Mod+/', '?'], ['Show the shortcuts on the page: hold for 3 seconds', 'Mod']]],
  ['Folders', [['Ask AI to move files', 'A'], ['Show or hide the hidden files', '.']]],
  ['Recipes', [['New recipe', 'N']]],
  ['Career', [['New application', 'N']]],
  ['Library', [['Reading history', 'R'], ['The tab before, or the next tab', '[', ']']]],
  ['Notes', [['New note', 'N'], ['New folder', 'Shift+N'], ['Read', 'V'], ['Edit', 'E'], ['Change between Read and Edit', 'Mod+E'], ['Typewriter', 'T', 'Mod+Shift+Enter'], ['Leave the typewriter', 'Esc'], ['Ask AI, or get a clearer text', 'I', 'Mod+J'], ['Move the note to a folder', 'M'], ['Print the note, or save it as PDF', 'Mod+P'], ['Move through the list', '↓', '↑'], ['Open or close a folder', '→', '←']]],
  ['Write a note', [['Bold', 'Mod+B'], ['Italic', 'Mod+I'], ['Strikethrough', 'Mod+Shift+X'], ['Highlight', 'Mod+Shift+H'], ['Heading', 'Mod+Shift+1'], ['Numbered list', 'Mod+Shift+7'], ['List', 'Mod+Shift+8'], ['Checklist', 'Mod+Shift+9'], ['Quote', 'Mod+Shift+.'], ['Code', 'Mod+Shift+K'], ['Link to a note or a book', 'Mod+K'], ['Undo', 'Mod+Z'], ['Redo', 'Mod+Shift+Z']]],
  ['Search', [['Open the first result', 'Enter'], ['Move through the results', '↓', '↑'], ['Remove the words', 'Esc']]],
  ['Review of the day', [['Open it, on Home', 'R'], ['New note, on Home', 'N'], ['Day, Exercise, Food, Journal', '1', '2', '3', '4'], ['The day before, or the next day', '[', ']'], ['Today', 'T'], ['Add a length to the time block', 'Shift+Click'], ['Paste a photo, in Food', 'Mod+V']]],
  [
    'Reading a book',
    [
      ['Next page', '→', 'Space'],
      ['Previous page', '←', 'Shift+Space'],
      ['Next chapter', 'Shift+→'],
      ['Previous chapter', 'Shift+←'],
      ['Start of the book', mac ? 'Mod+↑' : 'Mod+Home'],
      ['End of the book', mac ? 'Mod+↓' : 'Mod+End'],
      ['Back to the library', mac ? 'Mod+[' : 'Alt+←'],
    ]
  ],
  [
    'Page',
    [
      ['Larger', 'Mod++'],
      ['Smaller', 'Mod+-'],
      ['Usual size', 'Mod+0'],
      ['Lock the screen', 'K'],
      ['Unlock: hold for 3 seconds', 'K'],
      ['Focus timer', 'P'],
    ]
  ],
  ['Panels', [['Contents', 'T'], ['Notes', 'N'], ['Ask AI', 'A'], ['Close', 'Esc']]],
  [
    'Sentences',
    [
      ['Pen on or off', 'M'],
      ['Highlight the selection', 'H'],
      ['Write a note on it', 'N'],
      ['Ask AI about it', 'A'],
      ['Look up a word', 'D'],
      ['Copy it', 'Mod+C'],
    ]
  ],
];
const CAPS = mac ? { Mod: '⌘', Shift: '⇧', '-': '−' } : { Mod: 'Ctrl', '-': '−' };

// The key as it is named above: letters in lower case, and by position on keyboards that type another alphabet.
export function named(e) {
  if (e.key.length > 1) return e.key;
  const plain = /^Key([A-Z])$/.exec(e.code);
  return (plain && !/[\x21-\x7e]/.test(e.key) ? plain[1] : e.key).toLowerCase();
}
// The platform's own modifier, alone: Command on a Mac, Ctrl elsewhere.
export const mod = e => (mac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey) && !e.altKey;

// Does the shortcuts that are the same on all pages. Gives true if the key was one of them.
// go: Home, Folders, Library, Notes, Recipes, and Career. more: the keys of only one page. book: a book is open, so the keys for the places and the search are not in use.
export function common(e, { panel, add, organize, go, more, book = false }) {
  if (covered()) return true;
  if (e.defaultPrevented || e.isComposing || document.querySelector('dialog[open]:not(#settings)')) return false;
  const key = named(e), typing = /^(input|textarea|select|option)$/.test(e.target.localName || '') || !!e.target.isContentEditable, free = !panel.isOpen && !book;
  const find = () => { $('#find').focus(); $('#find').select(); }, help = () => panel.toggle('help');
  // A capital letter is a different shortcut only on a page that has one.
  const big = e.shiftKey && more?.[`shift+${key}`];
  const act = mod(e) ? { '/': help, ',': () => panel.toggle(), ...free && { f: find, o: add } }[key]
    : typing || e.metaKey || e.ctrlKey || e.altKey ? null
    : { '?': help, ...!panel.isOpen && { l: theme.next, f: fullscreen }, ...free && { '/': find, s: e.shiftKey ? side.hide : side.icons, 1: go[0], 2: go[1], 3: go[2], 4: go[3], 5: go[4], 6: go[5], ...more, ...big && { [key]: big } }, g: organize, o: () => $('[data-obsidian]').click() }[key];
  if (!act) return false;
  e.preventDefault();
  if (!e.repeat) act();
  return true;
}

// The keys of one shortcut, for example Mod+F.
export const caps = way => way.split(/\+(?=.)/).map(k => el('kbd', '', CAPS[k] || k));
function row([what, ...ways]) {
  const li = el('li'), keys = el('span');
  ways.forEach((way, i) => {
    if (i) keys.append(' or ');
    keys.append(...caps(way));
  });
  li.append(el('span', '', what), keys);
  return li;
}
$('#keys-list').append(...LIST.map(([name, rows]) => {
  const part = el('section'), ul = el('ul');
  ul.append(...rows.map(row));
  part.append(el('h4', '', name), ul);
  return part;
}));
// Opens the note with the pictures. The Library page is there already, or it opens now.
async function pictures(name) {
  const root = await homeFolder(), dirs = root && await locate(root);
  if (!dirs?.library) throw new Error('Open your home folder first. The guide with pictures is in it.');
  sessionStorage.libraryGo = JSON.stringify({ open: await openGuide(root, dirs, name), read: true });
  $('#settings').close();
  if (location.pathname.endsWith('/library/')) dispatchEvent(new Event('wish'));
  else visit(new URL('../library/#notes', import.meta.url).href);
}
// The guide: one panel for each part.
$('#guide').append(...GUIDE.map(({ name, text }) => {
  const part = el('details'), head = el('summary'), body = el('div'), open = button('Open with pictures', 'notebook-pen');
  open.onclick = () => pictures(name).catch(trouble);
  part.name = 'guide';
  head.append(el('span', '', name), icon('chevron-down'));
  body.append(...render(text, {}), open);
  part.append(head, body);
  return part;
}));
// The search in the guide and in the list. All the words must be in the line, in its keys, or in the name of its group.
$('#keys-find').oninput = e => {
  const words = e.target.value.toLowerCase().split(/\s+/).filter(Boolean);
  let n = 0;
  for (const part of $('#keys-list').children) {
    const name = part.firstChild.textContent;
    for (const li of part.lastChild.children) { const text = `${name} ${li.textContent} ${[...li.querySelectorAll('kbd')].map(k => ({ '⌘': 'command cmd', '⇧': 'shift' })[k.textContent] || '').join(' ')}`.toLowerCase(); li.hidden = !words.every(w => text.includes(w)); n += !li.hidden; }
    part.hidden = [...part.lastChild.children].every(li => li.hidden);
  }
  $('#keys-title').hidden = !n;
  let parts = 0, first = null;
  for (const part of $('#guide').children) {
    const lines = [...part.querySelectorAll('li')], title = part.firstChild.textContent.toLowerCase();
    let m = 0;
    for (const li of lines) { li.hidden = !words.every(w => `${title} ${li.textContent.toLowerCase()}`.includes(w)); m += !li.hidden; }
    part.hidden = !m;
    if (m) { parts++; first ||= part; }
  }
  $('#guide-part').hidden = !parts;
  for (const part of $('#guide').children) part.open = !!words.length && part === first;
  $('#keys-none').hidden = n > 0 || parts > 0;
};
