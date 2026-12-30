// The connection to tools/bridge.py on this computer. It gives the app access to AI.
const loopback = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
export const bridge = {
  on: false,
  blocked: false,
  url: localStorage.chezMoiBridge || (loopback ? location.origin : 'http://localhost:8330')
};
const linked = [];
// Runs each time the bridge connects.
export const onLink = fn => linked.push(fn);
// Chrome and Edge ask before a website may reach this computer. After a No, every request fails as if nothing were running.
async function refused() {
  if (loopback) return false;
  for (const name of ['loopback-network', 'local-network-access']) try {
    return (await navigator.permissions.query({ name })).state === 'denied';
  } catch {}
  return false;
}

// most: the longest time in milliseconds. Without it, a request can wait for the person, for example to select a folder.
export async function call(path, body, most) {
  const r = await fetch(
    bridge.url + path,
    { ...body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, ...most && { signal: AbortSignal.timeout(most) } }
  );
  if (!r.ok) throw new Error((await r.json().catch(() => null))?.error || `Bridge error ${r.status}`);
  return r.json();
}
export async function connect() {
  try {
    const h = await call('/api/hello', null, 8000);
    if (h.app !== 'chez-moi-bridge') throw 0;
    bridge.on = true;
    bridge.blocked = false;
    // An older bridge cannot open files.
    bridge.files = !!h.files;
    localStorage.chezMoiBridgeOn = '1';
    // Remembered for when the bridge is not running: its full command, and whether its Start button is set up.
    if (h.command) {
      localStorage.chezMoiBridgeCommand = h.command;
      bridge.starter = h.starter;
      if (h.starter) localStorage.chezMoiStarter = '1';
      else delete localStorage.chezMoiStarter;
    }
    for (const fn of linked) await fn();
  } catch {
    bridge.on = false;
    bridge.blocked = await refused();
  }
  return bridge.on;
}
export function disconnect() {
  bridge.on = false;
  delete localStorage.chezMoiBridgeOn;
}
