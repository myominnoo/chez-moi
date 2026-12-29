// Obsidian: is the home folder a vault, does Obsidian know this vault, and the steps to set it up.
import './window.js';
import { $, $$, el } from './dom.js';
import { toast } from '../lib/shared-ui/js/index.js';
import { readJSON } from './disk.js';
import { allowed, locate } from './folders.js';
import { canOpen, mac, openObsidian } from './mac.js';
import { options, saveOptions } from './options.js';
import { trouble } from './ui.js';
// own: the settings of Obsidian in the home folder, or null if there are none.
// known: a link opens only a vault that is in the list of Obsidian. The bridge can read this list. null means not known.
let name = '', inbox = '', own = null, known = null, steps = () => {};
export const vaultOK = () => !!options.vault || !!own && known !== false;
export const vaultName = () => options.vault || name;
export const vaultLink = () => vaultOK() ? `obsidian://open?vault=${encodeURIComponent(vaultName())}` : '';
// A note in the home folder. A different vault does not have it.
export const noteLink = path => own && known !== false ? `obsidian://open?vault=${encodeURIComponent(name)}&file=${encodeURIComponent(path)}` : '';
// fn opens the settings with the steps.
export const onSteps = fn => { steps = fn; };

// The app only reads these two settings of Obsidian. They put new notes and attachments in the Inbox.
export async function vaultState(handle, box) {
  try { await handle.getDirectoryHandle('.obsidian'); } catch { return null; }
  const conf = await readJSON(handle, '.obsidian/app.json').catch(() => null) || {}, same = p => !!box && String(p || '').replace(/^\/|\/$/g, '') === box;
  return { notes: conf.newFileLocation === 'folder' && same(conf.newFileFolderPath), attachments: same(conf.attachmentFolderPath) };
}
export async function checkVault(handle) {
  name = handle?.name || '';
  if (!await allowed(handle)) { own = known = null; return draw(); }
  inbox = (await locate(handle)).inbox || '';
  own = await vaultState(handle, inbox);
  if (!canOpen()) known = null;
  else try {
    const got = await mac(handle, 'find');
    known = got.found ? got.vault : null;
  } catch (e) { console.warn(e); }
  draw();
}
function draw() {
  const box = inbox || '00 Inbox', list = [
    [own && known !== false, `In Obsidian, select “Open folder as vault”, and select ${name ? `“${name}”` : 'your home folder'}.`],
    [own?.notes, `In Obsidian, open Settings, “Files and links”. Set “Default location for new notes” to “In the folder specified below”, and select “${box}”.`],
    [own?.attachments, `Set “Default location for new attachments” to the same choice, and select “${box}”.`],
  ], ready = list.every(([done]) => done);
  $('#vault-now').textContent = ready ? `Your home folder “${name}” is a vault. New notes go to the Inbox.` : 'Do these steps one time. Then your home folder is an Obsidian vault.';
  $('#vault-steps').replaceChildren(...list.map(([done, text]) => { const li = el('li', done ? 'done' : '', text); if (done) li.append(el('b', '', ' Complete')); return li; }));
  $('#vault-setup').hidden = ready;
  $('#vault-app').hidden = !canOpen();
  $('#mac-now').textContent = canOpen() ? 'The bridge is on. Folders can open files in their usual Mac apps, and show them in Finder.' : 'To open files in their usual Mac apps, start the bridge. Double-click “Start Chez Moi” in the folder of the app.';
  for (const a of $$('[data-obsidian]')) {
    a.href = vaultLink() || 'obsidian://open';
    a.title = vaultOK() ? `Open your vault “${vaultName()}” (O)` : 'Open Obsidian (O)';
  }
}
// The button always opens Obsidian. A link to a vault that Obsidian does not know gives an error there, so the app opens without a vault.
for (const a of $$('[data-obsidian]')) a.onclick = e => {
  if (vaultOK()) return;
  if (canOpen()) { e.preventDefault(); openObsidian().catch(trouble); }
  toast('Your home folder is not a vault in Obsidian yet.', { label: 'See the steps', run: () => steps() });
};
$('#vault').value = options.vault;
$('#vault').onchange = e => saveOptions({ vault: e.target.value.trim() }).then(draw).catch(trouble);
$('#vault-app').onclick = () => openObsidian().catch(trouble);
draw();
