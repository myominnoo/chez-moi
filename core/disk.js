// Small helpers for files in a folder. A path starts at the top of that folder, for example "03 Resources/Maps/Town.pdf".
export const nameOf = path => path.split('/').pop();
export const dirOf = path => path.split('/').slice(0, -1).join('/');
export const join = (...parts) => parts.filter(Boolean).join('/');
// The path as the address of a Markdown link.
export const webPath = path => encodeURI(path).replace(/[#()]/g, c => `%${c.charCodeAt().toString(16)}`);
export const extOf = name => name.match(/.(\.[^.\s/]{1,12})$/)?.[1] || '';
export const stemOf = name => name.slice(0, name.length - extOf(name).length);
// Mac and Windows folders see these two names as equal.
export const fold = path => path.normalize('NFC').toLowerCase();
// A name that Mac and Windows accept. also: more signs that the name must not have.
export const safeName = (text, max, also = '') => text.replace(new RegExp(`[\\\\/:*?"<>|\\u0000-\\u001f${also}]`, 'g'), ' ').replace(/\s+/g, ' ').replace(/^[. ]+|[. ]+$/g, '').slice(0, max);
const missing = e => e.name === 'NotFoundError' || e.name === 'TypeMismatchError';

export async function dirAt(root, path, create = false) {
  let d = root;
  for (const p of path.split('/').filter(Boolean)) d = await d.getDirectoryHandle(p, { create });
  return d;
}
export const fileAt = async (root, path, create = false) => (await dirAt(root, dirOf(path), create)).getFileHandle(nameOf(path), { create });
// Gives null for an item that is not there. All other errors go on.
export const absent = e => { if (e.name === 'NotFoundError') return null; throw e; };
// The text of a file, or null when it is not there.
export const textAt = async (root, path) => { const h = await find(root, path); return h && (await h.getFile()).text(); };
export async function find(root, path) {
  try { return await fileAt(root, path); } catch (e) {
    if (missing(e)) return null;
    throw e;
  }
}
export async function taken(root, path) {
  let d;
  try { d = await dirAt(root, dirOf(path)); } catch (e) {
    if (missing(e)) return false;
    throw e;
  }
  try {
    await d.getFileHandle(nameOf(path));
    return true;
  } catch (e) {
    if (e.name === 'TypeMismatchError') return true;
    if (missing(e)) return false;
    throw e;
  }
}
// A path that no other file uses: "Map.pdf", then "Map (2).pdf". `also` contains the paths that other files will get.
export async function free(root, path, also = new Set(), folder = false) {
  const name = nameOf(path), ext = folder ? '' : extOf(name);
  let now = path;
  for (let n = 2; also.has(fold(now)) || await taken(root, now); n++) now = join(dirOf(path), `${name.slice(0, name.length - ext.length)} (${n})${ext}`);
  return now;
}
export async function write(root, path, data) {
  const old = await find(root, path), h = old || await fileAt(root, path, true);
  let w;
  try {
    w = await h.createWritable();
    await w.write(data);
    await w.close();
  } catch (e) {
    await w?.abort().catch(() => {});
    // The browser makes a new file before the data comes. After an error, this empty file must not keep the name.
    if (!old) try { if (!(await h.getFile()).size) await (await dirAt(root, dirOf(path))).removeEntry(nameOf(path)); } catch (x) { console.warn(path, x); }
    throw e;
  }
}
// Gives null when there is no file. A file that the app cannot read is an error, so the app never writes over it.
export async function readJSON(root, path) {
  const h = await find(root, path), text = h ? await (await h.getFile()).text() : '';
  return text.trim() ? JSON.parse(text) : null;
}
// Moves a file in one step. It copies nothing, deletes nothing, and never replaces a file.
export async function move(root, from, to) {
  const h = await fileAt(root, from), at = await dirAt(root, dirOf(to), true), dir = at.real || at, name = nameOf(to);
  if (!h.move) throw new Error('This browser cannot move files. Use a current version of Chrome or Edge.');
  if (await taken(root, to)) {
    // If only the capital letters change, the folder finds this same file. Thus use a temporary name first.
    let other = fold(from) !== fold(to);
    if (!other) for await (const n of dir.keys()) if (n === name) other = true;
    if (other) throw new Error(`“${name}” already exists there.`);
    const spare = `${stemOf(name)} ~${Date.now().toString(36)}${extOf(name)}`;
    await h.move(dir, spare);
    return void await (await dir.getFileHandle(spare)).move(dir, name);
  }
  await h.move(dir, name);
}
// The fingerprint that identifies a book wherever its file goes.
export async function mark(file) {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer()));
  return [...hash.slice(0, 12)].map(x => x.toString(16).padStart(2, '0')).join('');
}
