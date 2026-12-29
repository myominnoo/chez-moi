// Runs before the page is drawn. It is a classic script, because a module runs too late.
// 1. The page starts in the correct light, so a dark page does not flash white. The side menu starts in its last size.
// 2. Animations can be off in the settings. Then all code gets the same answer as with Reduce Motion of the computer.
// 3. The content of the page gets a name for the transition to a different page. The glass parts get no name, because a name
//    removes their blur. They are the same on all pages, so they look still.
(() => {
  const root = document.documentElement, KEY = 'chezMoiShown';
  try { Object.assign(root.dataset, JSON.parse(localStorage[KEY] || '{}')); root.dataset.side = localStorage.chezMoiSide || ''; } catch {}
  const ask = window.matchMedia.bind(window), off = () => root.dataset.motion === 'off';
  window.matchMedia = q => {
    const m = ask(q);
    if (/reduced-motion:\s*reduce/.test(q)) Object.defineProperty(m, 'matches', { get: () => off() || ask(q).matches });
    return m;
  };
  const keep = () => { const { theme, mode, motion } = root.dataset; if (theme) try { localStorage[KEY] = JSON.stringify({ theme, mode, motion }); } catch {} };
  addEventListener('pagehide', keep);
  document.addEventListener('visibilitychange', () => { if (document.hidden) keep(); });
  const name = e => {
    const t = e.viewTransition, page = document.querySelector('.scroll');
    if (!t || !page) return;
    keep();
    if (off()) {
      for (const p of [t.ready, t.finished]) p.catch(() => {});
      return t.skipTransition();
    }
    page.style.viewTransitionName = 'page';
    t.finished.catch(() => {}).finally(() => { page.style.viewTransitionName = ''; });
  };
  addEventListener('pageswap', name);
  addEventListener('pagereveal', name);
})();
