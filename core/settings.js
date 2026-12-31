// Opens the Settings window (window.js), and fills in the parts that only the window shows.
import './window.js';
import './version.js';
import { settings, toast } from '../lib/shared-ui/js/index.js';
import { CATALOG, dirName } from './catalog.js';
import { $, el } from './dom.js';
import { homeFolder } from './folders.js';
import { initLookup } from './lookup.js';
import { checkVault, onSteps } from './obsidian.js';
import { measure, options, saveOptions } from './options.js';
import './goals.js';
import './homeset.js';
import './plain.js';
import './prompts.js';
import { reset } from './reset.js';
import './shortcuts.js';
import './hints.js';
import { once, trouble } from './ui.js';
import { drawAnswers } from './consent.js';

// library: { access(), name(), count() } tells about the Library folder. change() selects a different home folder. ai() looks for AI again.
export function initSettings({ library, change, ai, before }) {
  async function folders() {
    const h = await homeFolder(), how = await library.access(), name = library.name();
    $('#set-home').textContent = h?.name || 'No folder';
    $('#change').textContent = h ? 'Change' : 'Select';
    $('#set-folder').textContent = name || 'No Library folder';
    $('#set-count').textContent = name ? library.count() : 'Create the folders on the Home page. Then your books, notes, and reading places stay together there.';
    $('#set-dir').hidden = how === 'unsupported' || !!name && how !== 'prompt';
    $('#set-dir span').textContent = how === 'prompt' ? 'Allow' : 'Set up folders';
    $('#set-saved').textContent = {
      granted: 'The app saves highlights and notes as a Markdown file beside each book. Reading places and settings are in the .chez-moi folder of your home folder.',
      prompt: 'The app saves notes beside each book. The browser asks you to allow the folder again before the app can save.',
      none: 'Create the folders to write notes. Each book gets its own Markdown file.',
      unsupported: 'This browser cannot save files in a folder. Use Chrome or Edge on a computer to keep notes.',
    }[how];
  }
  // The version comes from the app. The offline copy has its own version (sw.js), which can be newer than this page.
  async function version() {
    const now = self.CHEZ_MOI, all = await globalThis.caches?.keys().catch(() => []) || [], order = (a, b) => a.localeCompare(b, undefined, { numeric: true });
    const saved = all.map(k => /^chez-moi-(\d+(?:\.\d+)+)$/.exec(k)?.[1]).filter(Boolean).sort(order).at(-1);
    $('#set-version').textContent = `Version ${now}. ${!saved ? 'Not saved for use offline yet.' : order(saved, now) > 0 ? `Version ${saved} is ready. Reload the page to use it.` : saved === now ? 'Saved for use offline.' : 'The app saves it for use offline now.'}`;
  }
  // The person can change the catalog in the folder standard, so the list is new each time.
  // The projects of the catalog have no number, so they are not in this list.
  const numbers = () => $('#numbers').replaceChildren(...CATALOG.filter(c => /^\d/.test(dirName(c))).flatMap(c => [el('dt', '', dirName(c)), el('dd', '', c.about)]));
  const show = { ai: () => { drawAnswers($('#answers')); return ai(); }, folders: () => { numbers(); return folders(); }, about: version, apps: async () => checkVault(await homeFolder()) };
  const setup = settings($('#settings'), { before, onPart: name => Promise.resolve(show[name]?.()).catch(trouble) });
  onSteps(() => setup.open('apps'));
  setup.refresh = () => { if (setup.isOpen && setup.part === 'folders') folders().catch(trouble); };
  // The height. A number that is not possible stays in the field, and the app does not save it.
  const height = () => { $('#set-height').value = options.height || ''; };
  height();
  document.addEventListener('measures', height);
  $('#set-height').onchange = e => { if (e.target.reportValidity()) measure({ height: e.target.value ? +e.target.value : '' }); };
  document.addEventListener('set-height', () => { setup.open('goals'); $('#set-height').closest('details').open = true; $('#set-height').focus(); });
  $('#ai-reads').checked = options.contents;
  $('#ai-reads').onchange = e => saveOptions({ contents: e.target.checked }).catch(err => toast(`The settings were not saved. ${err.message}`));
  $('#change').onclick = once(async () => { await change(); setup.refresh(); });
  $('#reset').onclick = once(reset);
  setup.lookup = initLookup();
  return setup;
}
