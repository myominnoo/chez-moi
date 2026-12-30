// The card that the Library and Notes show when they cannot read the Library folder. It is the same as on the other pages.
import { button, needsHome, vacant } from '../../core/ui.js';
// text: what the page shows after that. not: what this browser cannot do.
export function needFolder(folder, state, text, not, ...more) {
  if (state === 'unsupported') return vacant('Use Chrome or Edge on a computer', not, ...more);
  if (state !== 'prompt') return needsHome(text, folder.setUp, ...more);
  const b = button('Open folder', 'folder-open', 'solid');
  b.onclick = () => folder.ready();
  return vacant('Open your home folder again', 'The browser asks for permission after you close the app.', b, ...more);
}
