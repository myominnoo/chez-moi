// Opens a file of the home folder in its usual Mac app, or shows it in Finder. A web page cannot do this, so the bridge does it.
// The bridge finds the folder by a secret ID that the app keeps in it.
import { bridge, call } from './bridge.js';
import { readJSON, write } from './disk.js';
const FILE = '.chez-moi/home.json';
export const canOpen = () => bridge.on && !!bridge.files;
async function idOf(handle) {
  const was = await readJSON(handle, FILE);
  if (was?.id) return was.id;
  const id = crypto.randomUUID();
  await write(handle, FILE, JSON.stringify({ ...was, id }));
  return id;
}
// what: 'open', 'show', or 'find'. Gives { found, vault }. When Spotlight does not find the folder, the Mac asks for it one time.
export async function mac(handle, what, path = '') {
  if (!canOpen()) throw new Error('Start the bridge first. Double-click “Start Chez Moi” in the folder of the app.');
  const about = { name: handle.name, id: await idOf(handle) }, ask = () => call(`/api/files/${what}`, { ...about, path });
  const got = await ask();
  if (got.found || what === 'find') return got;
  if (!(await call('/api/files/choose', about)).found) throw new Error(`The Mac did not find “${handle.name}”. Select the home folder of Chez Moi in the window of the Mac.`);
  return ask();
}
export const openObsidian = () => call('/api/files/obsidian', {});
