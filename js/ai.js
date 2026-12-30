// Asks the AI for folders. The Settings window selects the model, and it is the same in all parts of the app.
import { complete, isLocal, label, owner } from '../core/ai.js';
import { aiPage } from '../core/aipage.js';
import { isBook } from '../core/folders.js';
import { bookName } from './bookname.js';
import { unclear } from './naming.js';
import { answer, question, schema, system } from './para.js';
import { DETAIL, detail, detailSchema, linesFor, ownerIn, pathFor, readDetail, withoutOwner } from './standard.js';
// A small group is easier for a local model, and it fits in a context of 4096 tokens.
const SIZE = 30, SMALL = 6;
let page;
export const ai = { checked: false, get model() { return page?.choice || null; } };
// changed() runs after each search for AI, and after the person selects a model.
export function startAI(changed) {
  page = aiPage({ used: () => { ai.checked = true; changed(); } });
  return page;
}
// Sends the files in small groups. found() gets the suggestions of each group as soon as they arrive.
// standard: the lines of the folder standard. inside(part, sub) gives the folders that are in one subject now.
export async function suggest(model, files, subs, { signal, linked, found, standard = {}, inside = () => [] }) {
  // The text of the first pages is long, so a local model gets fewer files at a time.
  const size = !isLocal(model) ? SIZE : files.some(f => f.start?.length > 400) ? 2 : SMALL;
  for (let i = 0; i < files.length; i += size) {
    const group = files.slice(i, i + size), plain = group.map(f => f.about ? { ...f, about: withoutOwner(f.about) || f.about } : f);
    const text = await complete(model, [{ role: 'system', content: system(plain) }, { role: 'user', content: question(plain, subs) }], { signal, schema: schema(plain, subs) });
    const got = answer(text, plain, subs, owner(model) ? label(model) : 'Local AI', linked);
    // A book gets the name that the Library gives. It needs a question of its own, because it has an author.
    for (const f of group) {
      const a = got.get(f.path);
      if (a?.part !== 'library' || f.folder || !isBook(f.name) || linked?.has(f.name.normalize('NFC').toLowerCase())) continue;
      try { a.name = await bookName(f, (messages, schema) => complete(model, messages, { signal, schema })); } catch (e) { if (signal.aborted) throw e; console.warn(f.name, e); }
      if (a.name === f.name && unclear(f.name) && (f.start || f.about)) a.why += ' The AI did not find the title of the book, so write its name.';
    }
    await deeper(model, group, got, { signal, standard, inside });
    await found(got, Math.min(i + size, files.length));
  }
}
// Asks for the place in each subject, for the files that go there. If there is no good answer, the file stays at the subject.
async function deeper(model, group, got, { signal, standard, inside }) {
  const bySubject = new Map();
  for (const f of group) {
    const a = got.get(f.path);
    if (!a || a.part === 'library' || !a.sub) continue;
    const key = `${a.part}/${a.sub}`;
    if (!bySubject.has(key)) bySubject.set(key, []);
    bySubject.get(key).push(f);
  }
  for (const files of bySubject.values()) {
    const { part, sub } = got.get(files[0].path), now = inside(part, sub), lines = linesFor(standard, part, sub, now);
    let rows = new Map();
    if (lines.length) try {
      rows = readDetail(await complete(model, [{ role: 'system', content: DETAIL }, { role: 'user', content: detail(sub, lines, files, now) }], { signal, schema: detailSchema(lines, files) }), lines);
    } catch (e) { if (signal?.aborted) throw e; console.warn(sub, e); }
    files.forEach((f, i) => {
      const a = got.get(f.path), row = rows.get(i + 1), { path, fresh } = pathFor(row?.line || [], row || {}, f, now);
      if (path) a.sub = `${sub}/${path}`;
      // The person must see a folder that is new and that is not in the standard.
      const made = fresh.filter(n => !/^\d{4}$/.test(n) && !(row?.line || []).some(p => p.text === n || p.list?.includes(n)));
      if (made.length) a.why += ` New folder: ${made.join(', ')}.`;
      if (/\bowner\b/i.test(f.about || '') && !ownerIn(f.about)) { a.why += ' Write “owner:” and the name in the description to include the owner.'; a.sure = false; }
    });
  }
}
