// The details of a new book: the name "Author - Title.pdf", as in the Library, and the subject. The AI reads the first pages, and the
// app uses only a title and an author that are there. Without an AI, the file and Open Library give the details.
import { extOf } from '../core/disk.js';
import { check, lookUp, match, question, SCHEMA } from '../library/js/card.js';
import { BURMESE, DIVISIONS, folderFor, isDewey } from '../library/js/dewey.js';
import { fileName, firstAuthor, guess } from '../library/js/names.js';
// The longest name that the app gives to a file.
const LONG = 100, MORE = ['year', 'lang', 'summary'];
const cut = (text, most) => text.length <= most ? text : text.slice(0, most + 1).replace(/\s+\S*$/, '').slice(0, most);

export const nameOfBook = (author, title, old) => title ? fileName(author, cut(title, LONG - (author ? author.length + 3 : 0)), extOf(old)) : old;
// The subject that a person writes: "420", "English language", or a folder of the Library. All other text stays as it is.
export function subjectOf(text, shelves) {
  const t = text.trim().toLowerCase();
  if (/^\d{3}$/.test(t)) return folderFor(t, shelves) || '';
  return !t || isDewey(text.trim()) ? text.trim() : [...shelves, ...DIVISIONS.flat()].find(d => d.slice(4).toLowerCase() === t) || text.trim();
}
export const subjects = shelves => [...new Set([...shelves, ...DIVISIONS.flat().filter(d => !shelves.some(s => s.startsWith(d.slice(0, 3))))])].sort();

// f: { name, start, about }. ask(messages, schema) gives the text of the answer. Without a title that is sure, the old name stays.
// Gives { name, title, author, set: { ddc, year, lang, summary }, sure }.
export async function bookCard(f, ask) {
  const old = guess(f.name), good = old.tidy && old.clear;
  let got = {};
  if (f.start || f.about) try {
    const messages = question(f.name, { title: '', author: '' }, f.start);
    if (f.about) messages.at(-1).content = `Description from the person: """${f.about}"""\n${messages.at(-1).content}`;
    got = check(await ask(messages, SCHEMA), [f.name, f.about, f.start].filter(Boolean).join('\n'));
  } catch (e) { if (e.name === 'AbortError') throw e; console.warn(f.name, e); }
  const title = good ? old.title : got.title || old.clear && old.title || '', author = good ? old.author : got.author || old.author;
  return { name: good ? f.name : nameOfBook(author, title, f.name), title, author, set: Object.fromEntries(['ddc', ...MORE].filter(k => got[k]).map(k => [k, got[k]])), sure: !!got.sure };
}

const known = new Map();
// Finds the details without an AI, from the name, the file, and Open Library. known: the details from an AI. online: the app can send
// the title to Open Library. Gives the same as bookCard, with `from`: the source of the subject.
export async function examine(name, file, { online = false, card = {} } = {}) {
  let inside = {};
  if (file && /\.(epub|pdf)$/i.test(name)) try {
    const { openBook } = await import('../library/js/book.js'), b = await openBook(file, { name, metaOnly: true });
    inside = { title: b.title, author: b.author };
    b.close();
  } catch (e) { console.warn(name, e); }
  const g = guess(name, inside), title = card.title || g.clear && g.title || '', set = { ...card.set };
  let author = card.author || g.author, from = set.ddc ? 'AI' : '';
  if (/[\u1000-\u109f]/.test(title)) { set.ddc = BURMESE; from = 'the title'; }
  else if (online && title && !(set.ddc && author)) try {
    const key = title.toLowerCase();
    if (!known.has(key)) known.set(key, await lookUp(title));
    const hit = match({ docs: known.get(key) }, { title, author });
    author ||= firstAuthor(hit?.author);
    if (hit?.ddc && !set.ddc) { set.ddc = hit.ddc; from = 'Open Library'; }
  } catch (e) { console.warn(e.message); }
  return { name: card.title ? card.name : g.tidy ? name : nameOfBook(author, title, name), title, author, set, from, sure: !!(title && author && set.ddc) && (from !== 'AI' || !!card.sure) };
}
