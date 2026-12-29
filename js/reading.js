// What the home page shows about the Library: the current book and the reading time. It only reads the files of the Library.
import { dirAt, nameOf, readJSON, stemOf } from '../core/disk.js';
import { day } from '../core/streak.js';
const HOME = '.chez-moi';

// Gives { book: { id, title, author, percent } or null, seconds: { '2026-12-28': 1200 } }.
export async function reading(folder) {
  const data = await readJSON(folder, `${HOME}/library.json`).catch(() => null), seconds = {};
  const [path, last] = Object.entries(data?.books || {}).filter(([p, b]) => b.id && b.opened && !p.startsWith('Archive/') && (b.pct || 0) < .995).sort((a, b) => b[1].opened - a[1].opened)[0] || [];
  let files = [];
  try { files = await Array.fromAsync((await dirAt(folder, `${HOME}/reading`)).values()); } catch (e) { if (e.name !== 'NotFoundError') console.warn(e); }
  // Each computer has its own file.
  for (const f of files) if (/^[\da-f]{8}\.json$/.test(f.name)) try {
    for (const [d, books] of Object.entries(JSON.parse(await (await f.getFile()).text()).days || {})) for (const b of Object.values(books)) seconds[d] = (seconds[d] || 0) + (b.s || 0);
  } catch (e) { console.warn(f.name, e); }
  return { book: last ? { id: last.id, title: last.title || stemOf(nameOf(path)), author: last.author || '', percent: Math.round((last.pct || 0) * 100) } : null, seconds, today: seconds[day()] || 0 };
}
