// Names of keys on Mac and Windows, and the list of shortcuts. What each one does is in keys() in library/js/app.js, and in js/app.js.
import './window.js';
import { theme } from '../lib/shared-ui/js/index.js';
import { $ } from './dom.js';
import { covered, fullscreen } from './full.js';
export const mac = /mac|iphone|ipad/i.test(navigator.userAgentData?.platform || navigator.platform);
const LIST = [
  ['All pages', [['Home', '1'], ['Folders', '2'], ['Library', '3'], ['Search', 'Mod+F', '/'], ['Add files', 'Mod+O'], ['Day, Sepia, or Night', 'L'], ['Full screen', 'F'], ['Open Obsidian', 'O'], ['Settings', 'Mod+,'], ['Show this list', 'Mod+/', '?'], ['Show the shortcuts on the page', 'Hold+Mod']]],
  ['Notes in the Library', [['New note', 'N'], ['Edit or Read', 'Mod+E'], ['Bold', 'Mod+B'], ['Italic', 'Mod+I'], ['Link to a note or a book', 'Mod+K']]],
  ['Search', [['Open the first result', 'Enter'], ['Move through the results', '↓', '↑'], ['Remove the words', 'Esc']]],
  ['Review of the day', [['Open it, on Home', 'R'], ['Day, Exercise, Food, Journal', '1', '2', '3', '4'], ['The day before, or the next day', '[', ']'], ['Add a length to the time block', 'Shift+Click']]],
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
// go: Home, Folders, and Library. more: the keys of only one page. book: a book is open, so the keys for the places and the search are not in use.
export function common(e, { panel, add, go, more, book = false }) {
  if (covered()) return true;
  if (e.defaultPrevented || e.isComposing || document.querySelector('dialog[open]:not(#settings)')) return false;
  const key = named(e), typing = /^(input|textarea|select|option)$/.test(e.target.localName || ''), free = !panel.isOpen && !book;
  const find = () => { $('#find').focus(); $('#find').select(); }, help = () => panel.toggle('help');
  const act = mod(e) ? { '/': help, ',': () => panel.toggle(), ...free && { f: find, o: add } }[key]
    : typing || e.metaKey || e.ctrlKey || e.altKey ? null
    : { '?': help, ...!panel.isOpen && { l: theme.next, f: fullscreen }, ...free && { '/': find, 1: go[0], 2: go[1], 3: go[2], ...more }, o: () => $('[data-obsidian]').click() }[key];
  if (!act) return false;
  e.preventDefault();
  if (!e.repeat) act();
  return true;
}

// The keys of one shortcut, for example Mod+F.
export const caps = way => way.split(/\+(?=.)/).map(k => Object.assign(document.createElement('kbd'), { textContent: CAPS[k] || k }));
function row([what, ...ways]) {
  const li = document.createElement('li'), span = document.createElement('span'), keys = document.createElement('span');
  span.textContent = what;
  ways.forEach((way, i) => {
    if (i) keys.append(' or ');
    keys.append(...caps(way));
  });
  li.append(span, keys);
  return li;
}
$('#keys-list').append(...LIST.map(([name, rows]) => {
  const part = document.createElement('section'), h = document.createElement('h4'), ul = document.createElement('ul');
  h.textContent = name;
  ul.append(...rows.map(row));
  part.append(h, ul);
  return part;
}));
// The search in the list. All the words must be in the line, in its keys, or in the name of its group.
$('#keys-find').oninput = e => {
  const words = e.target.value.toLowerCase().split(/\s+/).filter(Boolean);
  let n = 0;
  for (const part of $('#keys-list').children) {
    const name = part.firstChild.textContent;
    for (const li of part.lastChild.children) { const text = `${name} ${li.textContent} ${[...li.querySelectorAll('kbd')].map(k => ({ '⌘': 'command cmd', '⇧': 'shift' })[k.textContent] || '').join(' ')}`.toLowerCase(); li.hidden = !words.every(w => text.includes(w)); n += !li.hidden; }
    part.hidden = [...part.lastChild.children].every(li => li.hidden);
  }
  $('#keys-none').hidden = n > 0;
};
