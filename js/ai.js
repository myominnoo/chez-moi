// Asks the AI for folders. The connection, the model, and the keys are in core/ai.js and are the same in all parts of the app.
import { connect as bridge } from '../core/bridge.js';
import { complete, isLocal, label, load, owner, pick, search } from '../core/ai.js';
import { answer, question, schema, system } from './para.js';
// A small group is easier for a local model, and it fits in a context of 4096 tokens.
const SIZE = 30, SMALL = 6;
export const ai = { checked: false, groups: [], model: null };

export async function connect() {
  load();
  if (!localStorage.chezMoiBridgeOff) await bridge();
  ai.groups = (await search()).filter(g => g.list.length);
  ai.model = pick(ai.groups.flatMap(g => g.list), ai.model);
  ai.checked = true;
}
// Sends the files in small groups. found() gets the suggestions of each group as soon as they arrive.
export async function suggest(model, files, subs, { signal, linked, found }) {
  const size = isLocal(model) ? SMALL : SIZE;
  for (let i = 0; i < files.length; i += size) {
    const group = files.slice(i, i + size);
    const text = await complete(model, [{ role: 'system', content: system(group) }, { role: 'user', content: question(group, subs) }], { signal, schema: schema(group, subs) });
    await found(answer(text, group, subs, owner(model) ? label(model) : 'Local AI', linked), Math.min(i + size, files.length));
  }
}
