// The prompts for questions about a book, and their boxes in the Settings window.
import './window.js';
import { ask, toast } from '../lib/shared-ui/js/index.js';
import { $, $$ } from './dom.js';
import * as prefs from './prefs.js';
export const PROMPTS = {
  General: "You help someone understand a book they are reading. Answer briefly, in the reader's language, in plain text. Say so when the passage does not settle the question.",
  Explain: 'Explain what the selected sentence means here.',
  Simplify: 'Rewrite the selected sentence in plain, simple words.',
  Context: 'Explain how the selected sentence connects to the passage around it.',
  Define: 'Define the difficult words in the selected sentence.',
};
const own = prefs.get('prompts', {});
export const prompt = k => own[k]?.trim() || PROMPTS[k];
const clear = () => { for (const k in own) delete own[k]; }, show = () => $$('[data-prompt]').forEach(t => { t.value = prompt(t.dataset.prompt); });
prefs.on('prompts', v => {
  clear();
  Object.assign(own, v);
  show();
});
for (const k of Object.keys(PROMPTS)) {
  const l = document.createElement('label'), t = document.createElement('textarea');
  t.rows = 2;
  t.placeholder = PROMPTS[k];
  t.dataset.prompt = k;
  t.oninput = () => {
    if (t.value.trim() && t.value !== PROMPTS[k]) own[k] = t.value;
    else delete own[k];
    prefs.save('prompts', own);
  };
  t.onblur = () => { if (!t.value.trim()) t.value = PROMPTS[k]; };
  l.append(k, t);
  $('#prompt-list').append(l);
}
show();
$('#prompt-reset').onclick = async () => {
  if (!Object.keys(own).length) return toast('Your prompts are the originals.');
  if (!await ask({ title: 'Restore the original prompts?', text: 'The originals replace the prompts that you changed.', yes: 'Restore', icon: 'undo-2' })) return;
  clear();
  prefs.save('prompts', own);
  show();
};
