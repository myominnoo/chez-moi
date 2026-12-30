// Sees the changes in the home folder, also the changes from Finder, Obsidian, and other apps. Chrome reports them.
// A browser without this function looks again when the person comes back to the window.
const SOON = 250, LATER = 1500, REST = 3000;
// Hidden files, and the temporary files of a download or of this app, do not count.
const skip = names => names.some(n => n.startsWith('.') || /\.(crswap|crdownload|part|tmp)$/i.test(n));
let watcher = null, job = 0;

// near(): the open columns can be different. far(): the names in the folder changed, so a full scan is necessary.
// busy(): true while the app must not change the page. Then the work waits.
// all(): true when the page also shows hidden files. Their changes never start a full scan.
// Gives a function that tells if the browser reports the changes now.
export async function watch(handle, { near, far = () => {}, busy = () => false, all = () => false }) {
  watcher?.disconnect();
  watcher = null;
  const mine = ++job, timers = {}, due = {}, live = () => mine === job && !!watcher;
  const plan = (name, fn, wait) => {
    due[name] = () => {
      if (mine !== job) return;
      // After the person comes back, back() starts the work that waits.
      if (document.hidden) return;
      if (busy()) return plan(name, fn, wait);
      delete due[name];
      fn();
    };
    clearTimeout(timers[name]);
    timers[name] = setTimeout(due[name], wait);
  };
  const look = full => { plan('near', near, SOON); if (full) plan('far', far, LATER); };
  let last = Date.now();
  const back = () => {
    if (mine !== job) { removeEventListener('focus', back); document.removeEventListener('visibilitychange', back); return; }
    if (document.hidden) return;
    Object.values(due).forEach(f => f());
    if (!watcher && Date.now() - last > REST) { last = Date.now(); look(true); }
  };
  addEventListener('focus', back);
  document.addEventListener('visibilitychange', back);
  if (!('FileSystemObserver' in self)) return live;
  try {
    const w = new FileSystemObserver(list => {
      if (mine !== job) return;
      // After an error, Chrome sends no more reports. Then the focus of the window starts the scan.
      if (list.some(r => r.type === 'errored')) { w.disconnect(); watcher = null; return look(true); }
      const real = list.filter(r => !skip(r.relativePathComponents) || r.relativePathMovedFrom && !skip(r.relativePathMovedFrom));
      if (!real.length && all() && list.some(r => !/\.crswap$/i.test(r.relativePathComponents.at(-1) || ''))) look(false);
      if (real.length) look(real.some(r => r.type !== 'modified'));
    });
    await w.observe(handle, { recursive: true });
    if (mine === job) watcher = w; else w.disconnect();
  } catch (e) { console.warn('The app cannot watch the folder.', e); }
  return live;
}
