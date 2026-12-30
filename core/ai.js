// AI for all parts of the app: a local model, Claude Code or Codex through the bridge, or Claude and ChatGPT with an API key.
// The model, the address, and the keys are the same in all parts.
import { bridge } from './bridge.js';
import * as cloud from './cloud.js';
// Usual ports, tried when the bridge is not there to say what is running. 8080 is llama.cpp's own default.
const SERVERS = { 9931: 'Llama', 8080: '', 11434: 'Ollama', 1234: 'LM Studio' };
export const COMPANY = { claude: 'Anthropic', codex: 'OpenAI' };
// agents: Claude Code and Codex, or null when the bridge is too old. trouble: why an API key does not work, by service.
export const ai = { agents: [], known: {}, trouble: {} };

export const conf = { url: '', model: '', base: '' };
export const load = () => { try { Object.assign(conf, JSON.parse(localStorage.chezMoiAI || '{}')); } catch {} };
export const keep = () => { localStorage.chezMoiAI = JSON.stringify(conf); };
load();

async function models([url, port]) {
  const r = await fetch(url + '/models', { signal: AbortSignal.timeout(5000) });
  if (!r.ok) throw new Error(`Error ${r.status}`);
  const list = (await r.json()).data;
  if (!Array.isArray(list)) throw new Error('Not an AI server');
  const server = SERVERS[port] || (list.some(m => m.owned_by === 'llamacpp') ? 'Llama' : 'Local AI');
  // llama.cpp reports what is loaded and how much memory each model needs; other servers leave these out.
  return {
    server,
    list: list.filter(m => !/embed/i.test(m.id)).map(m => ({
      server,
      base: url,
      id: m.id,
      // llama.cpp also says if a model accepts photos.
      photos: !!m.architecture?.input_modalities?.includes('image'),
      ready: !m.status || m.status.value === 'loaded',
      loaded: m.status?.value === 'loaded',
      size: m.memory?.min?.devices?.reduce((n, d) => n + (d.model || 0) + (d.context || 0) + (d.compute || 0), 0)
        || Infinity
    }))
  };
}
async function addresses() {
  if (conf.url) return [[conf.url]];
  if (bridge.on) try {
    const r = await fetch(bridge.url + '/api/ai/servers', { signal: AbortSignal.timeout(5000) });
    if (r.ok) return (await r.json()).servers.map(p => [`${bridge.url}/api/ai/${p}/v1`, p]);
  } catch {}
  return Object.keys(SERVERS).map(p => [`http://localhost:${p}/v1`, p]);
}
// Claude Code and Codex, which only the bridge can see. They use the sign-in they already have.
async function helpers() {
  ai.agents = [];
  if (bridge.on) try {
    const r = await fetch(bridge.url + '/api/ai/agents', { signal: AbortSignal.timeout(20000) });
    if (r.ok) ai.agents = (await r.json()).agents;
    else if (r.status === 404) ai.agents = null;
  } catch {}
  return Promise.all((ai.agents || []).filter(a => a.state === 'ready').map(async a => {
    const base = `${bridge.url}/api/ai/${a.id}/v1`,
      server = `${a.name} (${a.plan})`,
      r = await fetch(base + '/models', { signal: AbortSignal.timeout(20000) });
    return { server, list: (await r.json()).data.map(m => ({ ...m, server, base, agent: a.name, ready: true })) };
  }));
}
// Finds all AI that is ready. Gives [{ server, list }].
export async function search(quiet) {
  const near = (await addresses()).map(models), own = helpers(), far = Object.keys(cloud.SERVICES).filter(cloud.key).map(async id => {
    if (quiet && ai.known[id]) return ai.known[id]; // Repeated checks look for local servers only.
    if (quiet && ai.trouble[id]) throw new Error(ai.trouble[id]);
    try {
      ai.known[id] = await cloud.models(id);
      ai.trouble[id] = '';
      return ai.known[id];
    } catch (e) {
      ai.known[id] = null;
      ai.trouble[id] = e.message;
      throw e;
    }
  });
  return (await Promise.allSettled([...near, own, ...far])).filter(r => r.status === 'fulfilled').flatMap(r => r.value);
}
const smallest = list => list.toSorted((a, b) => a.size === b.size ? 0 : a.size - b.size)[0] || null;
export const isLocal = m => !m.cloud && !m.agent;
// The model to use. An online model is used only when the person selected it, never as a replacement.
export const pick = (all, now) => {
  const local = all.filter(isLocal);
  return now && all.find(m => m.id === now.id && m.base === now.base)
    || all.find(m => m.id === conf.model && m.base === conf.base)
    || local.find(m => m.id === conf.model)
    || local.find(m => m.loaded)
    || smallest(local);
};
export const best = list => list.find(m => m.loaded) || smallest(list);
// The company that gets the data, or undefined for a local model.
export const owner = m => m.cloud ? cloud.SERVICES[m.cloud].company : COMPANY[Object.keys(COMPANY).find(id => m.base.includes(`/${id}/`))] || m.agent;
export const sees = m => !!(m.cloud || m.photos);
export const label = m => m.name || m.id;
export function choose(m) {
  conf.model = m.id;
  conf.base = m.base;
  keep();
}

export const visible = t => t.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').trimStart();
// Sends messages to a model and reports the answer as it grows. ended: the server told that the answer is complete. cut: the answer reached the maximum length.
export async function talk(to, messages, signal, onText, extra = {}) {
  let full = '', ended = false, cut = false;
  const r = to.cloud ? await cloud.ask(to, messages, signal) : await fetch(to.base + '/chat/completions', {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: to.id, messages, stream: true, ...extra })
  });
  if (!r.ok) {
    const e = await r.json().catch(() => ({}));
    throw Object.assign(
      new Error(e.error?.message || e.error || `The AI server answered with error ${r.status}.`),
      { status: r.status }
    );
  }
  const rd = r.body.pipeThrough(new TextDecoderStream()).getReader();
  let rest = '';
  try {
    for (;;) {
      const { value, done } = await rd.read();
      const lines = (rest + (value || '') + (done ? '\n' : '')).split('\n');
      rest = lines.pop();
      for (const [i, l] of lines.entries()) {
        if (!l.startsWith('data:')) continue;
        const said = l.slice(5).trim();
        if (said === '[DONE]') { ended = true; continue; }
        let d;
        // If the connection closes too early, the last line is not complete.
        try { d = JSON.parse(said); } catch (e) { if (done && i === lines.length - 1) continue; throw e; }
        to.ready = true;
        if (to.cloud) {
          const v = cloud.SERVICES[to.cloud].event(d);
          if (v.error) {
            onText('');
            throw new Error(v.error);
          }
          full += v.text || '';
          ended ||= !!v.end;
          cut ||= !!v.cut;
          continue;
        }
        if (d.error) throw new Error(d.error.message || d.error);
        const part = d.choices?.[0];
        full += part?.delta?.content || '';
        ended ||= !!part?.finish_reason;
        cut ||= part?.finish_reason === 'length';
      }
      onText(full);
      if (done) return { full, ended, cut };
    }
  } finally {
    // After an error, the server must not continue to write.
    rd.cancel().catch(() => {});
  }
}
// The text of an answer from talk(). An answer without its end is an error, so the app does not use a part as the full answer.
export function fullText({ full, ended, cut }) {
  if (cut) throw new Error('The answer of the AI was too long, and its end is missing. Use a shorter text, or select a different model.');
  if (!ended) throw new Error('The AI stopped before the end of its answer. Try again.');
  return visible(full);
}
// One question, with the whole answer at the end. Local servers are told the shape of the answer.
export async function complete(to, messages, { signal, schema }) {
  const shape = schema && !to.cloud && !to.agent ? {
    temperature: 0,
    response_format: { type: 'json_schema', json_schema: { name: 'answer', schema } },
    chat_template_kwargs: { enable_thinking: false }
  } : {};
  try { return fullText(await talk(to, messages, signal, () => {}, shape)); } catch (e) {
    if (e.name === 'AbortError') throw e;
    if (
      e.status === 400 && schema && !to.cloud && !to.agent
    ) return fullText(await talk(to, messages, signal, () => {}));
    if (e instanceof TypeError) throw Object.assign(new Error('The AI stopped responding.'), { stop: true });
    throw e;
  }
}
