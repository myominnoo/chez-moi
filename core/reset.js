// "Reset everything": removes the data of the app from this browser. Files, books in the home folder, notes, and history stay.
// This part saves the last changes and asks. reset.html removes the data, because an open page would write some of it again.
import { ask } from '../lib/shared-ui/js/index.js';
import { count } from './dom.js';
import { find, write } from './disk.js';
import { allow, homeFolder, partFolder } from './folders.js';
import * as prefs from './prefs.js';
const FILE = '.chez-moi/settings.json';

export async function reset() {
  const store = await import('../library/js/store.js');
  // Without a Library folder, books and notes are only in this browser.
  const books = (await store.list()).length, notes = (await store.allNotes()).filter(n => !n.deleted).length, home = await homeFolder();
  const lost = [books && count(books, 'book'), notes && count(notes, 'note')].filter(Boolean).join(' and ');
  if (!await ask({
    title: 'Reset everything?',
    text: `This removes all settings, goals, prompts, API keys, and the offline copy from this browser. The app also forgets your home folder. Your files, your notes, your reading time, and the history in the home folder stay.${lost ? ` ${lost} ${books + notes === 1 ? 'is' : 'are'} only in this browser, and the app deletes ${books + notes === 1 ? 'it' : 'them'}.` : ''} You cannot undo this.`,
    yes: 'Reset everything',
    icon: 'trash-2',
  })) return;
  if (home) {
    if (!await allow(home)) throw new Error('The app needs permission for the home folder to save your last changes. Nothing was removed.');
    const dir = await partFolder(home, 'library').catch(e => { if (e.name === 'NotFoundError') return null; throw e; });
    if (dir) {
      // The last reading place and the last minutes can be only in the browser.
      const [vault, time] = await Promise.all([import('../library/js/vault.js'), import('../library/js/time.js')]);
      if (!vault.vault.on) await vault.mount(dir);
      time.end();
      await vault.flush();
      // A change that waits would write the old settings again.
      await prefs.push();
      await time.load();
      await time.flush();
      if (vault.unsaved()) throw new Error('The app did not save your last reading place, so nothing was removed. Try again.');
      // Without this, the old settings come back with the folder.
      if (await find(dir, FILE)) await write(dir, FILE, '{}');
    }
  }
  sessionStorage.chezMoiReset = '1';
  location.replace(new URL('../reset.html', import.meta.url));
}
