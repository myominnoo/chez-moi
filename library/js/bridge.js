// Keeps the notes and the open page available to AI tools, through the bridge.
import * as shelf from './shelf.js';
import { bridge, call, connect, onLink } from '../../core/bridge.js';
let app, busy, again;
// The notes file is the original. The bridge gets a copy of the open book's notes for AI tools, and hands back what they changed.
export async function sync() {
  if (!bridge.on || !app) return;
  if (busy) {
    again = true;
    return busy;
  }
  busy = (async () => {
    const books = (await shelf.list()).map(({ id, title, author }) => ({ id, title, author }));
    let taken = [];
    for (let round = 0; round < 3; round++) {
      const book = app.book(), notes = book && app.snapshot();
      if (!notes) {
        await call('/api/notes', { books });
        return;
      }
      const { pending } = await call('/api/notes', { books, book: book.id, notes, taken });
      if (!pending.length || app.book()?.id !== book.id || !await app.merge(pending)) return;
      taken = pending.map(n => [n.id, n.updated]);
    }
  })();
  try { await busy; } catch (e) {
    console.warn(e);
    bridge.on = false;
  } finally {
    busy = null;
    if (again) {
      again = false;
      sync();
    }
  }
}
export const sharePage = p => bridge.on && call('/api/page', p).catch(() => {});
export function initBridge(hooks) {
  app = hooks;
  onLink(async () => {
    await sync();
    app.share();
  });
  if (localStorage.chezMoiBridgeOn) connect();
  setInterval(() => {
    if (document.hidden) return;
    if (bridge.on) app.refresh().then(sync);
    else if (localStorage.chezMoiBridgeOn) connect();
  }, 6000);
}
