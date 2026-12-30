// A conversation with an AI: the questions, the answers, the tasks above the field, and the field for a question.
// Ask AI for a book (chat.js) and Ask AI for a note (refine.js) use it.
import { $, el, smooth } from '../../core/dom.js';
import { button, copier } from '../../core/ui.js';
import { bridge } from '../../core/bridge.js';
import { talk, visible } from '../../core/ai.js';
import * as plain from '../../core/plain.js';
import { toast } from '../../lib/shared-ui/js/index.js';
import { rich } from './text.js';

// box: the panel. send(text): the person asks. lost(to): the AI does not answer.
export function conversation(box, { send, lost }) {
  const [log, down, tasks, form, input, go] = ['log', 'down', 'tasks', 'form', 'form textarea', 'send'].map(k => $(`.talk-${k}`, box));
  let running = null, asked = null, following = false;
  // A new answer scrolls only until its question reaches the top, so a long answer is read from its beginning.
  const more = () => { down.hidden = log.scrollHeight - log.scrollTop - log.clientHeight < 24; };
  function grow() {
    if (following && asked) log.scrollTop = Math.min(log.scrollHeight, asked.offsetTop - 6);
    more();
  }
  log.onscroll = more;
  log.onwheel = log.ontouchmove = log.onkeydown = log.onpointerdown = () => { following = false; };
  down.onclick = () => { following = false; log.scrollBy({ top: log.clientHeight * .85, behavior: smooth() }); };
  addEventListener('resize', () => { if (box.offsetHeight) more(); });
  function bubble(who, text) {
    const d = el('div', who);
    d.append(el('p', '', text));
    log.append(d);
    return d;
  }
  function busy(on) {
    go.classList.toggle('busy', on);
    go.title = on ? 'Stop' : 'Ask';
    go.setAttribute('aria-label', go.title);
    tasks.inert = on;
  }
  function stop() {
    running?.abort();
    running = null;
    busy(false);
  }
  form.onsubmit = e => {
    e.preventDefault();
    running ? stop() : send(input.value.trim());
  };
  input.onkeydown = e => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      if (!running) send(input.value.trim());
    }
  };
  // Shows the answer while the AI writes it. messages() gives the full request.
  async function write(to, messages, { out, signal, set }) {
    const draw = text => {
      set(text);
      if (!visible(text)) return;
      out.classList.remove('wait');
      rich(out.firstChild, visible(text));
      grow();
    };
    const { full, ended, cut } = await talk(to, messages(), signal, draw), first = visible(full).trim();
    // An answer that breaks the chosen writing rules goes back once. The better of the two stays.
    const bad = !cut && plain.active() ? plain.faults(first) : [];
    if (bad.length) {
      const hint = el('small', '', 'Making it easier to read…');
      out.append(hint);
      out.classList.add('wait');
      grow();
      try {
        let next = '';
        const r = await talk(to, [...messages(), { role: 'assistant', content: first }, { role: 'user', content: plain.fix(bad) }], signal, t => { next = visible(t).trim(); });
        if (r.ended && !r.cut && next.length > first.length * .4 && plain.faults(next).length < bad.length) draw(next);
      } catch (e) { if (e.name !== 'AbortError') console.warn(e); } finally { hint.remove(); }
    }
    if (!first) throw new Error('The AI sent an empty answer.');
    if (cut || !ended) toast('The answer was cut short.');
  }
  // One question and its answer. work({ out, signal, set }) makes the answer, and set(text) keeps what is ready.
  // Gives { out, text }, or null without an answer.
  async function turn(text, to, work) {
    const job = running = new AbortController();
    let full = '';
    asked = bubble('me', text);
    following = true;
    input.value = '';
    busy(true);
    const out = bubble('ai', to.ready ? 'Thinking…' : 'Loading the model. The first answer can take a minute…'), p = out.firstChild;
    out.classList.add('wait');
    grow();
    try { await work({ out, signal: job.signal, set: t => { full = t; } }); } catch (e) {
      if (e.name !== 'AbortError') {
        console.error(e);
        out.classList.add('bad');
        const gone = e instanceof TypeError;
        p.textContent = !gone
          ? e.message
          : to.cloud
          ? `The connection to ${to.server} was lost. Try again.`
          : to.agent
          ? `The bridge stopped responding, so ${to.agent} could not finish.`
          : 'The local AI stopped responding. Check that it is still running.';
        if (gone && !to.cloud) {
          lost();
          if (to.agent) bridge.on = false;
        }
      } else if (!visible(full)) p.textContent = 'Stopped.';
    }
    out.classList.remove('wait');
    if (running === job) {
      running = null;
      busy(false);
    }
    grow();
    const answer = visible(full).trim();
    return answer ? { out, text: answer } : null;
  }
  // The buttons below an answer. Each has a copy button too.
  function acts({ out, text }, ...buttons) {
    const row = el('div', 'row'), copy = copier(text);
    copy.className = '';
    row.append(...buttons, copy);
    out.append(row);
    grow();
  }
  // The buttons above the field: { name, hint, run }.
  const offer = list => tasks.append(...list.map(({ name, hint = '', run }) => { const b = button(name, '', ''); b.title = hint; b.onclick = run; return b; }));
  return {
    log, input, tasks, more, grow, stop, turn, write, acts, offer,
    get busy() { return !!running; },
    clear() { stop(); asked = null; log.replaceChildren(); more(); },
  };
}
