// What the home page shows about the Library: the current book and the reading time. It only reads the files of the Library.
import { kv } from '../library/js/store.js';
import { dirAt, nameOf, readJSON, stemOf } from '../core/disk.js';
const HOME = '.chez-moi';

// Gives { next: the titles in the Reading List, book: { id, title, author, percent, cover } or null, seconds: { '2026-12-28': 1200 } }.
export async function reading(folder) {
  const data = await readJSON(folder, `${HOME}/library.json`).catch(() => null), seconds = {};
  const all = Object.entries(data?.books || {}).filter(([p]) => !p.startsWith('Archive/')), nameOfBook = ([p, b]) => b.title || stemOf(nameOf(p));
  const [path, last] = all.filter(([, b]) => b.id && b.opened && (b.mark ? b.mark === 'reading' : (b.pct || 0) < .995)).sort((a, b) => b[1].opened - a[1].opened)[0] || [];
  let files = [];
  try { files = await Array.fromAsync((await dirAt(folder, `${HOME}/reading`)).values()); } catch (e) { if (e.name !== 'NotFoundError') console.warn(e); }
  // Each computer has its own file.
  for (const f of files) if (/^[\da-f]{8}\.json$/.test(f.name)) try {
    for (const [d, books] of Object.entries(JSON.parse(await (await f.getFile()).text()).days || {})) for (const b of Object.values(books)) seconds[d] = (seconds[d] || 0) + (b.s || 0);
  } catch (e) { console.warn(f.name, e); }
  // The Library keeps its last minutes in the browser until it opens again.
  try {
    for (const [d, books] of Object.entries(JSON.parse(localStorage[`libraryTime-${data?.id}`] || 'null')?.days || {})) for (const b of Object.values(books)) seconds[d] = (seconds[d] || 0) + (b.s || 0);
  } catch (e) { console.warn(e); }
  // The Library keeps a small picture of each cover in this browser.
  const cover = last && (await kv('folder').catch(() => null))?.files?.find(f => f.path === path)?.cover;
  return { next: all.filter(([, b]) => b.mark === 'later').map(nameOfBook), book: last ? { id: last.id, title: last.title || stemOf(nameOf(path)), author: last.author || '', percent: Math.round((last.pct || 0) * 100), cover } : null, seconds };
}
