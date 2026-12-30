// An online AI gets data only after a yes. A person can allow one request, or allow one kind of data always for one company.
import { ask } from '../lib/shared-ui/js/index.js';
import { el } from './dom.js';
import { label, owner } from './ai.js';
import { SERVICES } from './cloud.js';
import { options, saveOptions } from './options.js';
import { button, trouble } from './ui.js';
// The kinds of data. An answer for one kind is not an answer for the others.
const KINDS = { agreedAll: 'Files to sort', agreedMove: 'Ask AI in Folders', agreedFood: 'Food and recipes', agreedBody: 'Exercise', agreedJournal: 'Journal', agreedNotes: 'Notes', agreedCareer: 'Career', agreedBooks: 'Details of books', agreedChat: 'Chat about books' };
const EXTRA = { agreedAll: 'with text from the files', agreedMove: 'with text from the files', agreedFood: 'with photos' };
// The saved answers: { key: [{ to: the company, more: true when the extra data is also allowed }] }.
const saved = key => options.always[key] || [];
// An answer from version 0.30.0 or earlier is for one model only: its address and its name.
const old = (m, key, more) => !!options[key] && options[key] === `${m.base} ${m.id}${key === 'agreedAll' ? ` ${more}` : ''}`;
// A model on this computer needs no agreement.
export const agreed = (m, key, more = false) => !owner(m) || saved(key).some(a => a.to === owner(m) && (a.more || !more)) || old(m, key, more);
// Gives true for a yes, also when it is for one time only.
// key: the kind of data. what, text: the words for the person. more: the request has the extra data, so an answer without it is not sufficient. once: the words for the length of one time.
export async function permit(m, key, what, text, { more = false, once = 'this request' } = {}) {
  if (agreed(m, key, more)) return true;
  const to = owner(m), got = await ask({ title: `Send ${what} to ${to}?`, text: `${label(m)} gets ${text} “Allow one time” is only for ${once}. “Always allow” is for this kind of data and all models of ${to}. You can remove it in Settings, AI.`, yes: 'Allow one time', other: 'Always allow' });
  if (got === 'other') await saveOptions({ always: { ...options.always, [key]: [...saved(key).filter(a => a.to !== to), { to, more }] } });
  return got === true || got === 'other';
}
// The list of the saved answers in the settings.
export function drawAnswers(box) {
  const rows = [];
  const row = (key, to, note, drop) => {
    const li = el('li'), words = el('span', '', KINDS[key]), b = button('Remove', '', 'quiet');
    words.append(el('small', '', [to, note].filter(Boolean).join(', ')));
    b.setAttribute('aria-label', `Remove the answer for ${KINDS[key]}, ${to}`);
    b.onclick = () => saveOptions(drop()).then(() => { drawAnswers(box); (box.querySelector('button') || box.closest('details')?.querySelector('summary'))?.focus(); }).catch(trouble);
    li.append(words, b);
    rows.push(li);
  };
  for (const key of Object.keys(KINDS)) {
    for (const a of saved(key)) row(key, a.to, a.more && EXTRA[key], () => ({ always: { ...options.always, [key]: saved(key).filter(x => x.to !== a.to) } }));
    if (options[key]) {
      const [base, id] = options[key].split(' ');
      row(key, Object.values(SERVICES).find(s => s.base === base)?.company || owner({ base }) || 'Online AI', `only the model ${id}`, () => ({ [key]: '' }));
    }
  }
  if (rows.length) { const ul = el('ul'); ul.append(...rows); box.replaceChildren(ul); } else box.replaceChildren(el('p', 'soft', 'There are no saved answers. The app asks before each request to an online AI.'));
}
// The answer comes from an AI, so the app takes only the JSON, and examines each value after that.
export function jsonOf(said) {
  try { return JSON.parse(said.slice(said.indexOf('{'), said.lastIndexOf('}') + 1)); } catch { return null; }
}
export const short = (v, n) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '';
export const unclear = () => new Error('The app cannot read the answer of the AI. Try again, or select a different model.');
