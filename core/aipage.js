// The AI part of the Settings window: the model, the bridge, Claude Code and Codex, and the API keys.
// It also finds the AI for the page. All pages use the same model (core/ai.js).
import './window.js';
import { ask, toast } from '../lib/shared-ui/js/index.js';
import { $, $$, count, el, icon } from './dom.js';
import { bridge, connect, disconnect } from './bridge.js';
import * as cloud from './cloud.js';
import { ai, choose as remember, COMPANY, conf, isLocal, keep, load, owner, pick as best, search } from './ai.js';

// used(model or null) reports the AI in use. told(text) gets the state in words. seen() is true while the page shows its own AI panel.
// dropped() runs when the person removes the key of the model in use.
export function aiPage({ used, told = () => {}, seen = () => false, dropped = () => {} }) {
  const { trouble, known } = ai, watched = () => seen() || $('#chat-set').offsetHeight > 0;
  let choice = null, options = [], linking = null, timer;

  // Looks for running servers. Quiet checks leave the panel as it is, so they can repeat while the chat is open.
  const link = quiet => linking ??= look(quiet).finally(() => { linking = null; });
  async function look(quiet) {
    clearTimeout(timer);
    // A different page can have a new address or a new model.
    load();
    if (!choice && !quiet) say('The app looks for AI…');
    if (!bridge.on && !localStorage.chezMoiBridgeOff) await connect();
    $('#bridge-state').textContent = bridge.on
      ? `Bridge connected at ${bridge.url}. AI tools can read and add notes.`
      : bridge.blocked
      ? 'The browser is blocking the bridge. See Claude Code and Codex below.'
      : 'Bridge not running. AI tools can’t read or add notes.';
    $('#bridge-off').hidden = !bridge.on;
    const up = await search(quiet);
    agentRows();
    keyRows();
    status(up);
    const all = up.flatMap(s => s.list), pick = $('#ai-model');
    // An online model is used only when the reader picked it, never as a stand-in.
    choice = best(all, choice);
    pick.disabled = !choice;
    if (choice) {
      options = all;
      pick.replaceChildren(...up.filter(s => s.list.length).map(s => {
        const g = document.createElement('optgroup');
        g.label = s.server;
        g.append(...s.list.map(m => new Option(m.name || m.id, all.indexOf(m))));
        return g;
      }));
      pick.value = all.indexOf(choice);
      name();
      used(choice);
      agentRows();
      return true;
    }
    options = all;
    pick.disabled = !all.length;
    used(null);
    pick.replaceChildren(
      ...all.length ? [new Option('Choose a model', ''), ...all.map((m, i) => new Option(m.name || m.id, i))] : []
    );
    const found = [...new Set(all.map(m => m.agent || m.cloud && 'online models'))].filter(Boolean).join(' and ');
    say(
      found
        ? `Found ${found}. Choose a model in Settings.`
        : Object.keys(trouble).map(id => cloud.key(id) && trouble[id]).find(Boolean)
          || (
            up.length
              ? 'The AI server is running, but no model is installed.'
              : conf.url
              ? 'Nothing answers at that AI address. Clear it to search automatically.'
              : 'No AI found yet. Start Llama, Ollama or LM Studio, or see Settings for Claude and ChatGPT.'
          )
    );
    if (watched()) timer = setTimeout(() => { if (watched() && !choice) link(true); }, 5000);
    return false;
  }
  // The button says "Connected" until the person writes a different address. A click looks for the connection again.
  let connected = false;
  function button() {
    const b = $('#ai-connect'), ok = connected && $('#ai-url').value.trim().replace(/\/+$/, '') === (conf.url || '') && $('#bridge-url').value.trim().replace(/\/+$/, '') === bridge.url;
    b.innerHTML = ok ? icon('check') : '';
    b.append(ok ? 'Connected' : 'Connect');
    b.className = ok ? 'quiet on' : 'solid';
    b.title = ok ? 'Look for the connection again' : '';
  }
  // One line for each connection, so the person sees what is ready.
  function status(up) {
    const local = up.filter(s => s.list.length && isLocal(s.list[0])), rows = [
      ['Local AI', local.length > 0, local.length ? `Connected: ${local.map(s => `${s.server} (${count(s.list.length, 'model')})`).join(', ')}` : 'Not connected. Start Llama, Ollama, or LM Studio.'],
      ['Bridge', bridge.on, bridge.on ? 'Connected' : bridge.blocked ? 'The browser blocks it' : localStorage.chezMoiBridgeOff ? 'You disconnected it' : 'Not connected'],
      ...bridge.on && ai.agents || !bridge.on ? [['claude', 'Claude Code'], ['codex', 'Codex']].map(([id, name]) => {
        const a = ai.agents?.find(a => a.id === id), ok = a?.state === 'ready';
        return [name, ok, ok ? `Connected, with ${a.plan || 'your account'}` : !bridge.on ? 'Needs the bridge' : a?.state === 'signed-out' ? 'Sign in first' : 'Not found on this computer'];
      }) : [],
      ...Object.entries(cloud.SERVICES).map(([id, s]) => [`${s.name}, with an API key`, !!cloud.key(id) && !trouble[id], !cloud.key(id) ? 'No key' : trouble[id] || 'Connected']),
    ];
    $('#ai-links').replaceChildren(...rows.map(([name, ok, text]) => {
      const li = el('li', ok ? 'on' : '');
      li.innerHTML = icon(ok ? 'circle-check' : 'circle');
      li.append(el('b', '', name), el('span', '', text));
      return li;
    }));
    connected = local.length > 0;
    button();
  }
  const name = () =>
    say(
      choice.cloud
        ? `${choice.name}, online`
        : choice.agent
        ? `${choice.name}, through ${choice.agent}`
        : choice.id.split('/').pop()
    );
  function say(t) {
    $('#ai-now').textContent = t;
    $('#ai-goes').textContent = !choice ? '' : owner(choice) ? `Your questions and the data about your files go to ${owner(choice)}.` : 'This model is on your computer. Your data stays here.';
    told(t);
  }
  $('#ai-url').value = conf.url;
  $('#bridge-url').value = bridge.url;
  $('#ai-model').onchange = e => {
    if (!e.target.value) return;
    choose(options[e.target.value]);
  };
  function choose(m) {
    choice = m;
    remember(m);
    name();
    used(choice);
    agentRows();
  }

  /* Claude Code and Codex */ // While these settings are open, a bridge that has just been started is noticed.
  setInterval(async () => {
    if (
      !bridge.on
        && !linking
        && !document.hidden
        && !localStorage.chezMoiBridgeOff
        && $('#chat-set').offsetHeight
        && await connect()
    ) link(true);
  }, 4000);
  const SIGN_IN = {
      claude: 'Run claude in Terminal once and sign in.',
      codex: 'Open Codex or the ChatGPT app and sign in.'
    };
  function put(b, name, text) {
    b.innerHTML = icon(name);
    b.append(text);
  }
  const MAC = /^Mac/.test(navigator.platform) && navigator.maxTouchPoints < 2;
  // A command to paste into Terminal, with a button that copies it.
  function line(text) {
    const box = document.createElement('div'), c = document.createElement('code'), b = document.createElement('button');
    box.className = 'command';
    c.textContent = text;
    b.type = 'button';
    b.className = 'quiet';
    put(b, 'copy', 'Copy');
    b.onclick = () => navigator.clipboard.writeText(text).then(() => {
      put(b, 'check', 'Copied');
      setTimeout(() => put(b, 'copy', 'Copy'), 1600);
    }, () => toast('Copying is blocked in this browser.'));
    box.append(c, b);
    return box;
  }
  const setup = run => {
    const p = document.createElement('p');
    p.textContent = `To get a Start bridge button here, ${bridge.on ? 'run this once in Terminal, then press Look again' : 'use this command once instead'}. It adds a small app, Chez Moi Bridge, to the Applications folder in your home folder.`;
    return [p, line(run + ' --install')];
  };
  function agentRows() {
    const list = $('#agent-list'), { agents } = ai;
    if (!bridge.on || !agents) {
      const p = document.createElement('p'),
        here = Object.assign(
          document.createElement('a'),
          { href: 'http://localhost:8330/', target: '_blank', rel: 'noopener', textContent: 'localhost:8330' }
        );
      const full = localStorage.chezMoiBridgeCommand,
        run = full || 'python3 tools/bridge.py',
        where = full ? 'paste this into Terminal' : 'run this in Chez Moi’s folder';
      if (bridge.on) {
        p.append(
          `The running bridge is an older version. Stop it, update Chez Moi’s files, then ${where} to start it again:`
        );
        return list.replaceChildren(p, line(run));
      }
      if (localStorage.chezMoiBridgeOff) {
        p.append('You disconnected the bridge. Press Look again to connect it.');
        return list.replaceChildren(p);
      }
      if (bridge.blocked) {
        p.append(
          'Your browser is blocking this website from reaching your computer. Open the site settings beside the web address, allow access to apps on this device or the local network, then press Look again. Or start the bridge and use Chez Moi at ',
          here,
          `, where nothing needs allowing. To start it, ${where}:`
        );
        return list.replaceChildren(p, line(run));
      }
      const why = 'A web page cannot see other apps, so Chez Moi looks for these through its bridge, which is not running. ';
      if (MAC && localStorage.chezMoiStarter) {
        const go = Object.assign(document.createElement('button'), { type: 'button', className: 'solid start' }),
          or = document.createElement('p');
        put(go, 'play', 'Start bridge');
        go.onclick = () => {
          location.href = 'chez-moi-bridge:start';
          toast('If your browser asks, choose Open Chez Moi Bridge. Chez Moi then connects by itself.');
        };
        p.append(why, 'Start it here, and keep the Terminal window that opens.');
        or.append(`Or ${where}:`);
        return list.replaceChildren(p, go, or, line(run));
      }
      p.append(
        why,
        MAC
          ? `Double-click Start Chez Moi in Chez Moi’s folder, or ${where}. Chez Moi then connects by itself.`
          : `To start it, ${where}. Chez Moi then connects by itself.`
      );
      return list.replaceChildren(p, line(run), ...MAC ? setup(run) : []);
    }
    list.replaceChildren(...agents.map(a => {
      const row = document.createElement('div'), h = document.createElement('h4'), p = document.createElement('p');
      row.dataset.agent = a.id;
      h.textContent = a.name;
      p.textContent = {
        ready: `Signed in. Uses ${a.plan}.`,
        'signed-out': `Found, but not signed in. ${SIGN_IN[a.id]}`,
        missing: 'Not found on this computer.'
      }[a.state] || 'Found, but this version does not work with Chez Moi.';
      row.append(h, p);
      if (a.state === 'ready') {
        const b = document.createElement('button'), using = choice?.agent === a.name;
        b.type = 'button';
        b.className = using ? 'quiet' : 'solid';
        b.disabled = using;
        b.textContent = using ? 'In use' : 'Use';
        b.onclick = async () => {
          await linking;
          const m = options.find(m => m.agent === a.name);
          if (!m) return toast(`${a.name} is not answering.`);
          choose(m);
          $('#ai-model').value = options.indexOf(m);
          agentRows();
          toast(`Ask AI now uses ${a.name}. Questions go to ${COMPANY[a.id]}.`);
        };
        row.append(b);
      }
      return row;
    }), ...MAC && bridge.starter === false ? setup(localStorage.chezMoiBridgeCommand) : []);
  }
  $('#agent-find').onclick = async () => {
    const b = $('#agent-find');
    b.disabled = true;
    delete localStorage.chezMoiBridgeOff;
    await linking;
    await connect();
    await link();
    b.disabled = false;
  };

  /* Claude and ChatGPT keys */
  function keyRows() {
    for (const row of $$('[data-service]')) {
      const id = row.dataset.service, k = cloud.key(id), part = s => row.querySelector(s);
      part('label').hidden = !!k;
      part('.add').hidden = !!k;
      part('.get').hidden = !!k;
      part('.drop').hidden = !k;
      if (k || !part('.state').classList.contains('bad')) {
        part('.state').textContent = k ? trouble[id] || `Connected with the key ending in ${k.slice(-4)}.` : '';
        part('.state').classList.toggle('bad', !!(k && trouble[id]));
      }
      part('.state').hidden = !part('.state').textContent;
    }
  }
  for (const [id, s] of Object.entries(cloud.SERVICES)) {
    const row = document.createElement('div');
    row.dataset.service = id;
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', s.name);
    row.innerHTML = `<h4>${s.name}</h4><p class="state" role="status" hidden></p><label>API key <input type="password" autocomplete="off" spellcheck="false" autocapitalize="off" placeholder="${s.hint}"></label><div class="row"><button type="button" class="solid add">Connect</button><a class="get" href="${s.keys}" target="_blank" rel="noopener noreferrer">Get a key from ${s.company}</a><button type="button" class="quiet drop"><svg><use href="#i-trash-2"/></svg>Remove key</button></div>`;
    const input = row.querySelector('input'), state = row.querySelector('.state'), add = row.querySelector('.add');
    const tell = (text, bad) => {
      state.textContent = text;
      state.hidden = !text;
      state.classList.toggle('bad', !!bad);
    };
    add.onclick = async () => {
      const k = input.value.trim();
      if (!k || /[^\x21-\x7e]/.test(k)) {
        tell(k ? 'That does not look like an API key.' : 'Paste your key first.', true);
        return input.focus();
      }
      add.disabled = true;
      tell('Checking the key…');
      try {
        const { list } = await cloud.models(id, k);
        cloud.setKey(id, k, $('#key-keep').checked);
        input.value = '';
        tell('');
        trouble[id] = '';
        choose(cloud.preferred(id, list));
        await linking;
        await link();
        toast(`${s.name} connected`);
      } catch (e) { tell(e.message, true); }
      add.disabled = false;
    };
    input.onkeydown = e => {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        add.click();
      }
    };
    row.querySelector('.drop').onclick = async () => {
      if (!await ask({
        title: `Remove your ${s.name} key?`,
        text: `Chez Moi forgets the key. It still works until you delete it on ${s.company}’s website.`,
        yes: 'Remove',
        icon: 'trash-2'
      })) return;
      cloud.setKey(id, '');
      trouble[id] = '';
      known[id] = null;
      if (choice?.cloud === id) {
        dropped();
        choice = null;
      }
      if (conf.base === s.base) {
        conf.model = conf.base = '';
        keep();
      }
      keyRows();
      await linking;
      link();
    };
    $('#key-list').append(row);
  }
  $('#key-keep').checked = cloud.remembered();
  $('#key-keep').onchange = e => {
    const all = Object.keys(cloud.SERVICES).map(id => [id, cloud.key(id)]);
    for (const [id, k] of all) cloud.setKey(id, k, e.target.checked);
  };
  keyRows();
  $('#ai-url').addEventListener('input', button);
  $('#bridge-url').addEventListener('input', button);
  $('#ai-connect').onclick = async () => {
    conf.url = $('#ai-url').value.trim().replace(/\/+$/, '');
    keep();
    const b = $('#bridge-url').value.trim().replace(/\/+$/, '');
    if (b && b !== bridge.url) {
      disconnect();
      bridge.url = b;
      localStorage.chezMoiBridge = b;
    }
    delete localStorage.chezMoiBridgeOff;
    await linking;
    choice = null;
    if (await link()) toast(`${choice.server} connected`);
  };
  $('#bridge-off').onclick = () => {
    disconnect();
    localStorage.chezMoiBridgeOff = '1';
    choice = null;
    link();
  };
  // A different page or window can change the model or the address.
  const again = () => {
    if (JSON.stringify(conf) === localStorage.chezMoiAI) return;
    choice = null;
    link(true);
  };
  addEventListener('pageshow', e => { if (e.persisted) again(); });
  addEventListener('storage', e => { if (e.key === 'chezMoiAI') again(); });
  return {
    link,
    get choice() { return choice; },
    get options() { return options; },
    // The model stopped responding, so the next question looks for it again.
    lost() { choice = null; }
  };
}
