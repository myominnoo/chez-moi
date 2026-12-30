// Reads and writes the data of the days. Its only source is the note of each day in the Journal (core/daynote.js).
// The browser keeps a copy of the last good data. The copy makes the start fast, and it can repair a damaged note.
import { DAY, decode, merge, release } from '../core/daynote.js';
import { dirAt, find, free, join, move, readJSON, write } from '../core/disk.js';
import { get, NOTES, set } from '../core/folders.js';
import { newPlace } from '../core/notes.js';
import { home } from './home.js';
const COPY = 'days', OLD = '.chez-moi/days', OLD_PHOTOS = '.chez-moi/photos', AT_ONCE = 40;
export const journal = () => home.dirs.journal || join(NOTES.dir, 'Journal');
export const photosAt = () => join(journal(), 'Photos');
const pathOf = k => join(journal(), `${k}.md`);
// The notes of the days use the same lock as all other notes.
const lock = fn => navigator.locks.request('library-notes', fn);
const absent = e => { if (e.name === 'NotFoundError') return null; throw e; };
// copy: { day: { size, time, rec } }. rec is null for a note without data. lost: the days with a problem, { day: { why, rec } }.
let copy = {}, owner = null, days = new Map(), lost = new Map(), known = null;
export const of = k => days.get(k) || {};
export const has = k => days.has(k);
export const problems = () => lost;
// The days with a record, the first one first. The list stays until a record changes.
export const all = () => known ||= [...days.keys()].sort();
export const forget = () => { copy = {}; owner = null; days = new Map(); lost = new Map(); known = null; };
const keep = () => set(COPY, { owner, days: copy }).catch(e => console.warn('Copy of the days', e));
const textOf = async h => (await h.getFile()).text();
async function put(k, text, rec) {
  await write(home.handle, pathOf(k), text);
  const f = await (await find(home.handle, pathOf(k))).getFile();
  copy[k] = { size: f.size, time: f.lastModified, rec };
  if (rec) days.set(k, rec); else days.delete(k);
  lost.delete(k);
  known = null;
}

/* Reading */
// The days of an older version, from one file for each month. The notes get the data. The app then reads the notes again and compares.
// Only when all values are equal, the old files go to the Archive.
const blank = x => x == null || x === '' || x === 0 || typeof x === 'object' && Object.values(x).every(blank);
async function bring(summary, failed, ready) {
  const dir = await dirAt(home.handle, OLD).catch(absent);
  if (!dir) return;
  // The summary has the reading time, so the app reads the Library first.
  await ready;
  const archive = home.dirs.archive || '99 Archive', months = (await Array.fromAsync(dir.keys())).filter(n => /^\d{4}-\d\d\.json$/.test(n)).sort(), read = [];
  for (const name of months) try { read.push([name, (await readJSON(dir, name))?.days || {}]); } catch (e) { failed(new Error(`The app cannot read ${OLD}/${name}, so its days are not in the notes. The file stays. (${e.message})`)); }
  const next = Object.assign({}, ...read.map(r => r[1]));
  for (const r of Object.values(next)) {
    for (const b of r.blocks || []) if (b.note) b.note = newPlace(b.note, home.dirs);
    for (const m of r.meals || []) if (m.photos) m.photos = m.photos.map(p => p.startsWith(`${OLD_PHOTOS}/`) ? join(photosAt(), p.slice(OLD_PHOTOS.length + 1)) : p);
  }
  // The summary of a day also uses the next day.
  for (const [k, r] of Object.entries(next)) if (!days.has(k)) days.set(k, r);
  for (const [name, list] of read) {
    let good = true;
    for (const k of Object.keys(list)) {
      if (!DAY.test(k)) { good = false; continue; }
      const rest = { ...next[k], goals: null }, h = await find(home.handle, pathOf(k)), text = h ? await textOf(h) : '', was = decode(text);
      // The data in a note is newer. A day with nothing in it gets no note.
      if (was.data || !h && blank(rest)) continue;
      if (was.bad) { good = false; continue; }
      await write(home.handle, pathOf(k), merge(text, summary(k, next[k]), next[k]));
      if (JSON.stringify(decode(await textOf(await find(home.handle, pathOf(k)))).data) !== JSON.stringify(next[k])) { good = false; failed(new Error(`The data of ${k} is not correct in its note, so the old file stays in ${OLD}.`)); }
    }
    if (good) await move(home.handle, join(OLD, name), await free(home.handle, join(archive, 'Chez Moi days', name)));
  }
  const top = await dirAt(home.handle, '.chez-moi'), photos = await dirAt(home.handle, OLD_PHOTOS).catch(absent);
  if (photos) for (const name of await Array.fromAsync(photos.keys())) if (name !== '.DS_Store') await move(home.handle, join(OLD_PHOTOS, name), await free(home.handle, join(photosAt(), name)));
  // The browser refuses to remove a folder that has something in it.
  for (const name of ['photos', 'days']) await top.removeEntry(name).catch(() => {});
}
// Reads the notes of all days. It opens only the notes that changed after the last time.
export const load = (summary, failed, ready) => lock(async () => {
  await bring(summary, failed, ready);
  const kept = await get(COPY).catch(() => null), same = await kept?.owner?.isSameEntry(home.handle).catch(() => false);
  const old = same ? kept.days : {}, next = new Map(), bad = new Map(), now = {}, dir = await dirAt(home.handle, journal()).catch(absent), files = [];
  if (dir) for await (const h of dir.values()) if (h.kind === 'file' && /\.md$/.test(h.name) && DAY.test(h.name.slice(0, -3))) files.push(h);
  const one = async h => {
    const k = h.name.slice(0, -3), f = await h.getFile(), was = old[k];
    if (was && was.size === f.size && was.time === f.lastModified) { now[k] = was; if (was.rec) next.set(k, was.rec); return; }
    const got = decode(await f.text());
    if (got.data || !got.bad && !was?.rec) { now[k] = { size: f.size, time: f.lastModified, rec: got.data || null }; if (got.data) next.set(k, got.data); return; }
    bad.set(k, { why: got.bad ? 'bad' : 'cut', rec: was?.rec || null });
  };
  for (let i = 0; i < files.length; i += AT_ONCE) await Promise.all(files.slice(i, i + AT_ONCE).map(one));
  for (const [k, was] of Object.entries(old)) if (was.rec && !now[k] && !bad.has(k)) bad.set(k, { why: 'gone', rec: was.rec });
  // The copy stays until the person decides. A size of -1 is never equal, so the app reads the note again.
  for (const [k, { rec }] of bad) if (rec) { now[k] = { size: -1, time: 0, rec }; next.set(k, rec); }
  const fresh = !same || JSON.stringify(Object.keys(now).sort()) !== JSON.stringify(Object.keys(old).sort()) || Object.entries(now).some(([k, v]) => old[k] !== v);
  copy = now;
  owner = home.handle;
  days = next;
  lost = bad;
  known = null;
  if (fresh) await keep();
});

/* Writing */
// Changes one day. It reads the note first, so the text of the person and the change of a different window stay.
// fn(record) changes the record. Without fn, only the summary can change.
export const save = (k, summary, fn) => lock(async () => {
  const h = await find(home.handle, pathOf(k)), old = h ? await textOf(h) : '', got = decode(old), rec = got.data || {};
  if (got.bad || !got.data && days.has(k)) {
    lost.set(k, { why: got.bad ? 'bad' : h ? 'cut' : 'gone', rec: copy[k]?.rec || null });
    if (!fn) return false;
    throw new Error(`The note of ${k} does not have its data now, so the app did not change it. Home shows how to continue.`);
  }
  if (!fn && !got.data) return false;
  fn?.(rec);
  const next = merge(old, summary(k, rec), rec);
  if (next === old) return false;
  await put(k, next, rec);
  // The page does not wait for the copy.
  keep();
  return true;
});
// Puts the last good copy in the notes of all days with a problem. A damaged note first goes to the Archive as a copy.
const spare = async (k, text) => write(home.handle, await free(home.handle, join(home.dirs.archive || '99 Archive', 'Notes', 'Journal', `${k} (damaged).md`)), text);
export const repair = summary => lock(async () => {
  for (const [k, { why, rec }] of [...lost]) if (rec) {
    const h = await find(home.handle, pathOf(k)), old = h ? await textOf(h) : '';
    if (why === 'bad') await spare(k, old);
    await put(k, merge(old, summary(k, rec), rec), rec);
  }
  await keep();
});
// Continues without the data of these days. The other text in the notes stays.
export const accept = () => lock(async () => {
  for (const [k, { why }] of [...lost]) {
    const h = await find(home.handle, pathOf(k)), old = h && await textOf(h);
    if (why === 'bad' && old != null) { await spare(k, old); await put(k, release(old), null); continue; }
    delete copy[k];
    days.delete(k);
    lost.delete(k);
  }
  known = null;
  await keep();
});
