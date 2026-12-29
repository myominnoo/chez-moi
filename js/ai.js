// Asks the AI for folders. The connection, the model, and the keys are in core/ai.js and are the same in all parts of the app.
import { connect as bridge } from '../core/bridge.js';
import { complete, label, load, owner, pick, search } from '../core/ai.js';
import { answer, question, SYSTEM } from './para.js';
const SIZE = 30;
export const ai = { checked: false, groups: [], model: null };

export async function connect() {
  load();
  if (!localStorage.chezMoiBridgeOff) await bridge();
  ai.groups = (await search()).filter(g => g.list.length);
  ai.model = pick(ai.groups.flatMap(g => g.list), ai.model);
  ai.checked = true;
}
// Sends the files in small groups. found() gets the suggestions of each group as soon as they arrive.
export async function suggest(model, files, subs, { signal, found }) {
  for (let i = 0; i < files.length; i += SIZE) {
    const group = files.slice(i, i + SIZE);
    const text = await complete(model, [{ role: 'system', content: SYSTEM }, { role: 'user', content: question(group, subs) }], { signal });
    await found(answer(text, group, owner(model) ? label(model) : 'Local AI'), Math.min(i + SIZE, files.length));
  }
}
