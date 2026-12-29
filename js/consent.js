// An online AI gets data about a day only after a yes. The app asks again when the model changes.
import { ask } from '../lib/shared-ui/js/index.js';
import { label, owner } from '../core/ai.js';
import { options, saveOptions } from '../core/options.js';
const sign = m => `${m.base} ${m.id}`;
// key: the name of the agreement in core/options.js. A model on this computer needs no agreement.
export const agreed = (m, key) => !owner(m) || options[key] === sign(m);
export async function permit(m, key, what, text) {
  if (agreed(m, key)) return true;
  if (await ask({ title: `Send ${what} to ${owner(m)}?`, text: `${label(m)} gets ${text}`, yes: 'Send' }) !== true) return false;
  await saveOptions({ [key]: sign(m) });
  return true;
}
// The answer comes from an AI, so the app takes only the JSON, and examines each value after that.
export function jsonOf(said) {
  try { return JSON.parse(said.slice(said.indexOf('{'), said.lastIndexOf('}') + 1)); } catch { return null; }
}
export const short = (v, n) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '';
export const unclear = () => new Error('The app cannot read the answer of the AI. Try again, or select a different model.');
