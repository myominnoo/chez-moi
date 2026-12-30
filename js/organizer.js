// The Organize window on the pages Home, Folders, and Recipes. The books need the code of the Library, so it starts only when it is necessary.
import { toast } from '../lib/shared-ui/js/index.js';
import { visit } from '../core/full.js';
import { organizer } from '../core/organize.js';
import { mini, trouble } from '../core/ui.js';
import { filePart } from './organize.js';
// ai: the AI of the settings. reopen(): asks for the permission. rescan(): reads the home folder again. showFile(path): opens Folders at a file.
export function start({ ai, reopen, rescan, showFile }) {
  let shelf = null;
  const covers = new Map();
  function cover(f) {
    const key = `${f.path}|${f.size}`;
    if (f.cover && !covers.has(key)) covers.set(key, URL.createObjectURL(f.cover));
    return mini(f.path, covers.get(key));
  }
  const win = organizer({
    files: async () => files,
    books: () => shelf ??= Promise.all([import('../library/js/folder.js'), import('../library/js/organize.js')]).then(([{ initFolder }, { bookPart }]) => {
      const folder = initFolder({ toast, bare: true });
      return bookPart({ win, folder, toast, picture: cover, moved: rescan, openPath: f => folder.identify(f).then(id => { win.close(); visit(`library/#${id}`); }).catch(trouble) });
    }),
    async models() { if (!ai.options.length) await ai.link(true); return ai.options; },
    chosen: () => ai.choice,
    start: () => '',
    opened: reopen,
    reset() { files.stale(); shelf?.then(s => s.stale(), () => {}); },
  });
  const files = filePart({ win, toast, openFile: path => { win.close(); showFile(path); }, async after() { (await shelf)?.stale(); await rescan(); } });
  return win;
}
