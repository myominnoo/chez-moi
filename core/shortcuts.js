// Names of keys on Mac and Windows, and the list of shortcuts. What each one does is in keys() in library/js/app.js, and in js/app.js.
import './window.js';
import { theme } from '../lib/shared-ui/js/index.js';
import { $ } from './dom.js';
export const mac = /mac|iphone|ipad/i.test(navigator.userAgentData?.platform || navigator.platform);
const LIST = [
  ['All pages', [['Home', '1'], ['Folders', '2'], ['Library', '3'], ['Search', 'Mod+F', '/'], ['Add files', 'Mod+O'], ['Day, Sepia, or Night', 'L'], ['Full screen', 'F'], ['Settings', 'Mod+,'], ['Show this list', 'Mod+/', '?']]],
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

export const fullscreen = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
// Does the shortcuts that are the same on all pages. Gives true if the key was one of them.
// go: Home, Folders, and Library. book: a book is open, so the keys for the places and the search are not in use.
export function common(e, { panel, add, go, book = false }) {
  if (e.defaultPrevented || e.isComposing || document.querySelector('dialog[open]:not(#settings)')) return false;
  const key = named(e), typing = /^(input|textarea|select|option)$/.test(e.target.localName || ''), free = !panel.isOpen && !book;
  const find = () => { $('#find').focus(); $('#find').select(); }, help = () => panel.toggle('help');
  const act = mod(e) ? { '/': help, ',': () => panel.toggle(), ...free && { f: find, o: add } }[key]
    : typing || e.metaKey || e.ctrlKey || e.altKey ? null
    : { '?': help, ...!panel.isOpen && { l: theme.next, f: fullscreen }, ...free && { '/': find, 1: go[0], 2: go[1], 3: go[2] } }[key];
  if (!act) return false;
  e.preventDefault();
  if (!e.repeat) act();
  return true;
}

function row([what, ...ways]) {
  const li = document.createElement('li'), span = document.createElement('span'), keys = document.createElement('span');
  span.textContent = what;
  ways.forEach((way, i) => {
    if (i) keys.append(' or ');
    for (const k of way.split(/\+(?=.)/)) {
      const cap = document.createElement('kbd');
      cap.textContent = CAPS[k] || k;
      keys.append(cap);
    }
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
