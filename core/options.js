// Settings of the folders: may the AI read the first pages, the name of a different vault, and the agreement for an online AI.
import { get, set } from './folders.js';
import { trouble } from './ui.js';
export const options = { contents: true, hidden: false, vault: '', agreedAll: '', agreedFood: '', agreedBody: '', agreedJournal: '', agreedNotes: '', agreedMove: '', always: {}, weight: '', height: '', bell: '' };
const load = async () => Object.assign(options, await get('settings').catch(() => null));
await load();
// Reads first, so a different window does not lose its change.
export async function saveOptions(change) {
  Object.assign(options, change);
  await set('settings', { ...await get('settings'), ...change });
}
// Saves the height or the weight of the kettlebell. Each part of the page that shows it listens for "measures".
export const measure = change => saveOptions(change).then(() => document.dispatchEvent(new Event('measures'))).catch(trouble);
addEventListener('pageshow', e => { if (e.persisted) load(); });
