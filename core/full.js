// Full screen, and the change from one page to a different page. A browser ends full screen when it loads a new page.
// Thus, during full screen, the new page opens in a frame that covers this page. This page is then the host, and it stays.
// The code in the frame uses the document of the host for full screen.
import { calm, GLIDE } from '../lib/shared-ui/js/index.js';
const inFrame = () => { try { return parent !== self && !!parent.chezMoiHost; } catch { return false; } };
const host = inFrame() ? parent : self, top = host.document, REST = 1500;
export const isFull = () => !!top.fullscreenElement;
export const canFull = () => !!top.fullscreenEnabled;
export const enterFull = () => top.documentElement.requestFullscreen();
export const leaveFull = () => isFull() ? top.exitFullscreen() : Promise.resolve();
export const fullscreen = () => (isFull() ? leaveFull() : canFull() ? enterFull() : Promise.resolve()).catch(console.warn);
export const keyboard = () => host.navigator.keyboard;
const end = new AbortController();
export const onFull = fn => { top.addEventListener('fullscreenchange', fn, { signal: end.signal }); };
if (host !== self) addEventListener('unload', () => end.abort());

// The page of an address, without the part after “#” and without “index.html”.
const page = url => { const u = new URL(url); return u.origin + u.pathname.replace(/index\.html$/, ''); };
let frame = null, still = [], name = '';
function close(hash) {
  const old = frame;
  frame = null;
  for (const e of still) e.inert = false;
  document.title = name;
  // The page in the frame saves its work, as it does when a browser leaves it. Then the frame goes away.
  old.contentWindow.dispatchEvent(new Event('pagehide'));
  old.inert = true;
  old.style.pointerEvents = 'none';
  old.style.opacity = 0;
  if (!calm()) old.animate({ opacity: [1, 0] }, { duration: 260, easing: GLIDE });
  setTimeout(() => old.remove(), REST);
  focus();
  if (location.hash !== hash) location.hash = hash;
  // This page reads its data again, as after the Back button.
  dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
}
function open(url) {
  for (const d of document.querySelectorAll('dialog[open]')) d.close();
  name = document.title;
  still = [...document.body.children].filter(e => !e.inert && e.localName !== 'script');
  for (const e of still) e.inert = true;
  const now = frame = document.createElement('iframe');
  now.className = 'page-frame';
  now.title = 'Chez Moi';
  now.allow = 'fullscreen';
  now.style.opacity = 0;
  now.onload = () => {
    if (now !== frame) return;
    now.style.opacity = 1;
    if (!calm()) now.animate({ opacity: [0, 1] }, { duration: 420, easing: GLIDE });
    document.title = now.title = now.contentDocument.title;
    now.contentWindow.focus();
  };
  now.src = url;
  document.body.append(now);
}
if (host === self) self.chezMoiHost = { go(url) { if (page(url) !== page(location.href)) return open(url); if (frame) close(new URL(url).hash); else location.href = url; } };
// True while a frame covers this page. The keys then go to the frame.
export const covered = () => { frame?.contentWindow.focus(); return !!frame; };
// Goes to a different page of the app.
export function visit(url) {
  const to = new URL(url, location.href).href;
  if (host !== self || isFull()) host.chezMoiHost.go(to);
  else location.href = to;
}
// All links to the other page go the same way.
document.addEventListener('click', e => {
  const a = e.target.closest?.('a[href]');
  if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target || a.origin !== location.origin || page(a.href) === page(location.href) || host === self && !isFull()) return;
  e.preventDefault();
  visit(a.href);
});
