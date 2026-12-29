// Asks the AI for folders. The Settings window selects the model, and it is the same in all parts of the app.
import { complete, isLocal, label, owner } from '../core/ai.js';
import { aiPage } from '../core/aipage.js';
import { isBook } from '../core/folders.js';
import { bookName } from './bookname.js';
import { unclear } from './naming.js';
import { answer, question, schema, system } from './para.js';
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
export async function suggest(model, files, subs, { signal, linked, found }) {
  // The text of the first pages is long, so a local model gets fewer files at a time.
  const size = !isLocal(model) ? SIZE : files.some(f => f.start?.length > 400) ? 2 : SMALL;
  for (let i = 0; i < files.length; i += size) {
    const group = files.slice(i, i + size);
    const text = await complete(model, [{ role: 'system', content: system(group) }, { role: 'user', content: question(group, subs) }], { signal, schema: schema(group, subs) });
    const got = answer(text, group, subs, owner(model) ? label(model) : 'Local AI', linked);
    // A book gets the name that the Library gives. It needs a question of its own, because it has an author.
    for (const f of group) {
      const a = got.get(f.path);
      if (a?.part !== 'library' || f.folder || !isBook(f.name) || linked?.has(f.name.normalize('NFC').toLowerCase())) continue;
      try { a.name = await bookName(f, (messages, schema) => complete(model, messages, { signal, schema })); } catch (e) { if (signal.aborted) throw e; console.warn(f.name, e); }
      if (a.name === f.name && unclear(f.name) && (f.start || f.about)) a.why += ' The AI did not find the title of the book, so write its name.';
    }
    await found(got, Math.min(i + size, files.length));
  }
}
