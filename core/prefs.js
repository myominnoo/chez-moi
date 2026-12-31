// The preferences for reading and AI. They live in the home folder (.chez-moi/library/settings.json) so they follow it to another computer.
// This browser keeps a copy, because the page needs them before it may read the folder. API keys are never written here.
import { readJSON, write } from './disk.js';
const FILE = '.chez-moi/settings.json',
  KEY = {
    reading: 'library',
    prompts: 'libraryPrompts',
    style: 'libraryStyle',
    sort: 'librarySort',
    // The names are from the first version. A different name loses the settings of the person.
    organise: 'libraryOrganise',
    goals: 'libraryGoals',
    home: 'chezMoiHome',
    lookup: 'libraryLookup'
  },
  TIMES = 'librarySaved';
const parse = (t, no) => { try { return JSON.parse(t) ?? no; } catch { return no; } };
const times = () => parse(localStorage[TIMES], {}), hooks = {};
let timer, dir = null;
const dirty = new Set();
export const get = (name, no) => parse(localStorage[KEY[name]], no);
export const on = (name, fn) => { hooks[name] = fn; };
export function save(name, value) {
  localStorage[KEY[name]] = JSON.stringify(value);
  localStorage[TIMES] = JSON.stringify({ ...times(), [name]: Date.now() });
  dirty.add(name);
  clearTimeout(timer);
  timer = setTimeout(push, 1500);
}
export async function push() {
  if (!dir || !dirty.size) return;
  const names = [...dirty];
  dirty.clear();
  try {
    // The Library and the main page can write this file, so only one of them does it at a time.
    await navigator.locks.request('library-settings.json', async () =>
      write(dir, FILE, JSON.stringify({ ...await readJSON(dir, FILE), ...Object.fromEntries(names.map(n => [n, { at: times()[n] || 0, value: get(n) }])) }, null, 1)));
  } catch (e) {
    names.forEach(n => dirty.add(n));
    console.warn(e);
  }
}
// Called with the view of the Library folder (library/js/root.js) when it opens. The newer of the two copies wins.
export async function load(handle) {
  dir = handle;
  if (!dir) return;
  const d = await readJSON(dir, FILE).catch(e => {
    console.warn(e);
    return null;
  });
  const at = times();
  for (const n of Object.keys(KEY)) {
    const theirs = d?.[n];
    if (theirs && theirs.at > (at[n] || 0)) {
      localStorage[KEY[n]] = JSON.stringify(theirs.value);
      at[n] = theirs.at;
      hooks[n]?.(theirs.value);
    } else if (localStorage[KEY[n]] && (!theirs || (at[n] || 0) > theirs.at)) dirty.add(n);
  }
  localStorage[TIMES] = JSON.stringify(at);
  await push();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) push(); });
// A different page or window can change a preference while this page waits.
const renew = n => { const v = get(n); if (v !== undefined) hooks[n]?.(v); };
addEventListener('pageshow', e => { if (e.persisted) Object.keys(KEY).forEach(renew); });
addEventListener('storage', e => { const n = Object.keys(KEY).find(k => KEY[k] === e.key); if (n) renew(n); });
