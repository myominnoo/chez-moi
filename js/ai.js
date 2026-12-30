// Asks the AI for folders. The Settings window selects the model, and it is the same in all parts of the app.
import { complete, isLocal, label, owner } from '../core/ai.js';
import { aiPage } from '../core/aipage.js';
import { permit } from '../core/consent.js';
import { count } from '../core/dom.js';
import { isBook } from '../core/folders.js';
import { options } from '../core/options.js';
import { bookCard } from './bookname.js';
import { folderFor } from '../library/js/dewey.js';
import { unclear } from './naming.js';
import { answer, question, schema, system } from './para.js';
import { gather, lineFor, settle } from './place.js';
import { DETAIL, detail, detailSchema, isLast, linesFor, ownerIn, readDetail, withoutOwner, yearOf } from './standard.js';
// A small group is easier for a local model, and it fits in a context of 4096 tokens.
const SIZE = 30, SMALL = 6;
let page;
export const ai = { checked: false, get model() { return page?.choice || null; } };
// changed() runs after each search for AI, and after the person selects a model.
export function startAI(changed) {
  page = aiPage({ used: () => { ai.checked = true; changed(); } });
  return page;
}
// An online AI gets the data of files only after a yes.
export const permitFiles = (m, n) => permit(m, 'agreedAll', 'data', `the name, size, and date of ${count(n, 'item')}, your descriptions, and the names of your subfolders. For a folder, it also gets the names of some files.${options.contents ? ' It also gets text from the first pages of PDFs, EPUBs, and text files, up to 1,200 characters each.' : ' It does not get the contents.'}`, { more: options.contents });
// Sends the files in small groups. found(answers, done) gets the suggestions of each group as soon as they arrive. At the end, it gets
// all of them again, because related files can come from different groups.
// shelves: the subjects that the Library has now.
// standard: the lines of the folder standard. inside(part, sub) gives the folders that are in one subject now.
export async function suggest(model, files, subs, { signal, linked, found, standard = {}, inside = () => [], shelves = [] }) {
  // The text of the first pages is long, so a local model gets fewer files at a time.
  const size = !isLocal(model) ? SIZE : files.some(f => f.start?.length > 400) ? 2 : SMALL, weak = [...new Set((standard.sorting?.last || []).map(t => /^\d+/.exec(t)?.[0]).filter(Boolean))], all = new Map(), made = [];
  for (let i = 0; i < files.length; i += size) {
    const group = files.slice(i, i + size), plain = group.map(f => f.about ? { ...f, about: withoutOwner(f.about) || f.about } : f);
    const text = await complete(model, [{ role: 'system', content: system(plain, standard) }, { role: 'user', content: question(plain, subs) }], { signal, schema: schema(plain, subs) });
    const got = answer(text, plain, subs, owner(model) ? label(model) : 'Local AI', linked, weak);
    // A book gets the name and the subject that the Library gives. It needs a question of its own, because it has an author.
    for (const f of group) {
      const a = got.get(f.path);
      if (a?.part !== 'library' || f.folder || !isBook(f.name)) continue;
      a.held = !!linked?.has(f.name.normalize('NFC').toLowerCase());
      try { a.card = await bookCard(f, (messages, schema) => complete(model, messages, { signal, schema })); } catch (e) { if (signal.aborted) throw e; console.warn(f.name, e); continue; }
      signal.throwIfAborted();
      if (!a.held) a.name = a.card.name;
      Object.assign(a, { author: a.card.author, title: a.card.title, set: a.card.set, sub: a.card.set.ddc ? folderFor(a.card.set.ddc, shelves) || '' : '' });
      a.fits = a.sure;
      a.sure = a.sure && a.card.sure;
      if (a.name === f.name && unclear(f.name) && (f.start || f.about)) a.why += ' The AI did not find the title of the book, so write its name.';
    }
    await deeper(model, group, got, { signal, standard, inside, made });
    for (const [path, a] of got) all.set(path, a);
    await found(got, Math.min(i + size, files.length));
  }
  if (!all.size) return;
  gather(standard, files.filter(f => all.has(f.path)).map(file => ({ file, plan: all.get(file.path) })), inside);
  for (const f of files) if (all.has(f.path)) explain(all.get(f.path), inside);
  await found(all, files.length);
}
// Asks for the place in each subject, for the files that go there. If a fact is missing, the suggestion has a question for the person.
// made: the folders that this list of files makes, so the next file uses the same names.
async function deeper(model, group, got, { signal, standard, inside, made }) {
  const bySubject = new Map();
  for (const f of group) {
    const a = got.get(f.path);
    if (!a || a.part === 'library' || !a.sub) continue;
    const key = `${a.part}/${a.sub}`;
    if (!bySubject.has(key)) bySubject.set(key, []);
    bySubject.get(key).push(f);
  }
  for (const files of bySubject.values()) {
    const { part, sub } = got.get(files[0].path), now = inside(part, sub), lines = linesFor(standard, part, sub, now), last = l => isLast(standard, sub, l);
    let rows = new Map();
    if (lines.length) try {
      rows = readDetail(await complete(model, [{ role: 'system', content: DETAIL(standard) }, { role: 'user', content: detail(sub, lines, files, now, last) }], { signal, schema: detailSchema(lines, files) }), lines);
    } catch (e) { if (signal?.aborted) throw e; console.warn(sub, e); }
    files.forEach((f, i) => {
      const a = got.get(f.path), row = rows.get(i + 1) || {}, here = [...now, ...made.filter(p => p.startsWith(`${part}/${sub}/`)).map(p => p.slice(part.length + sub.length + 2))];
      const facts = { line: lineFor(row.line, lines, f, last), names: Array.isArray(row.names) ? row.names.map(String) : [], year: String(row.year ?? ''), who: a.who, thing: a.thing, known: yearOf(f, row.year) };
      // A folder that is not in the standard stays complete at its subject.
      Object.assign(a, f.folder && !facts.line ? {} : settle(standard, part, sub, facts, f, here, now), { facts });
      a.sub.split('/').forEach((_, n, all) => { if (n) made.push(`${part}/${all.slice(0, n + 1).join('/')}`); });
      if (/\bowner\b/i.test(f.about || '') && !ownerIn(f.about)) { a.why += ' Write “owner:” and the name in the description to include the owner.'; a.sure = false; }
    });
  }
}
// The person must see a new folder, and why a file goes with other files.
function explain(a, inside) {
  if (a.part === 'library' || !a.sub) return;
  const [subject, ...rest] = a.sub.split('/'), now = new Set(inside(a.part, subject).map(p => p.toLowerCase())), line = a.facts?.line || [];
  const made = rest.filter((n, i) => !now.has(rest.slice(0, i + 1).join('/').toLowerCase()) && !/^\d{4}$/.test(n) && !line.some(p => p.text === n || p.list?.includes(n)));
  if (a.told) a.why += ` You selected this folder for ${a.told} before.`;
  else if (a.joined) a.why += ` It goes with the other files for ${a.joined}.`;
  if (made.length) a.why += ` New folder: ${made.join(', ')}.`;
  // The app selects nothing that has an open question.
  if (a.ask) a.sure = false;
}
