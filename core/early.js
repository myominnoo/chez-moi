// Runs before the page is drawn. It is a classic script, because a module runs too late.
// 1. The page starts in the correct light, so a dark page does not flash white.
// 2. The content of the page gets a name for the transition to a different page. The glass parts get no name, because a name
//    removes their blur. They are the same on all pages, so they look still.
(() => {
  const root = document.documentElement, KEY = 'chezMoiShown';
  try { Object.assign(root.dataset, JSON.parse(localStorage[KEY] || '{}')); } catch {}
  const keep = () => { const { theme, mode } = root.dataset; if (theme) try { localStorage[KEY] = JSON.stringify({ theme, mode }); } catch {} };
  addEventListener('pagehide', keep);
  document.addEventListener('visibilitychange', () => { if (document.hidden) keep(); });
  const name = e => {
    const t = e.viewTransition, page = document.querySelector('.scroll');
    if (!t || !page) return;
    keep();
    page.style.viewTransitionName = 'page';
    t.finished.catch(() => {}).finally(() => { page.style.viewTransitionName = ''; });
  };
  addEventListener('pageswap', name);
  addEventListener('pagereveal', name);
})();
