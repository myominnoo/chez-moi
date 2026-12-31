// On the web, the cache is first, so a page opens immediately and without the network. A new number in core/version.js starts an update.
// On this computer, the network is first, so each change of the code shows immediately.
importScripts('core/version.js');
const CACHE = 'chez-moi-' + self.CHEZ_MOI, UI = 'lib/shared-ui/';
const SHELL = [
  './', 'app.css', 'career.css', 'library/', 'library/app.css', 'library/books/guide.epub',
  'core/add.js', 'core/arrive.js', 'core/ai.js', 'core/aipage.js', 'core/catalog.js', 'core/changes.js', 'core/organize.js', 'core/organize.css', 'core/daynote.js', 'core/faces.js', 'core/goals.js', 'core/homeset.js', 'core/guide.js', 'core/guidebook.js', 'core/notes.js', 'core/links.js', 'core/linkrow.js', 'core/pictures.js', 'core/look.js', 'core/models.js', 'core/lookup.js', 'core/obsidian.js', 'core/options.js', 'core/plain.js', 'core/palette.js', 'core/prefs.js', 'core/prompts.js', 'core/cover.js', 'core/opening.js', 'core/reset.js', 'core/today.js', 'reset.html', 'core/settings.css', 'core/settings.js', 'core/shortcuts.js', 'core/window.js', 'core/mac.js', 'core/ui.js', 'core/bridge.js', 'core/cloud.js', 'core/db.js', 'core/disk.js', 'core/dom.js', 'core/early.js', 'core/full.js', 'core/grip.js', 'core/hints.js', 'core/search.js', 'core/side.js', 'core/frame.css', 'core/frame.js', 'core/folders.js', 'core/streak.js', 'core/version.js', 'core/consent.js', 'core/watch.js', 'core/written.js',
  'art/exercises/rows.svg', 'art/exercises/clean.svg', 'art/exercises/swings.svg', 'art/exercises/squats.svg', 'art/exercises/curls.svg', 'art/exercises/triceps.svg', 'art/exercises/pullover.svg', 'art/exercises/halos.svg', 'art/exercises/tyson.svg',
  'fonts/ubuntu-nerd-regular.woff2', 'fonts/ubuntu-nerd-italic.woff2', 'fonts/ubuntu-nerd-bold.woff2', 'fonts/ubuntu-nerd-bolditalic.woff2',
  'js/ai.js', 'js/app.js', 'js/ask.js', 'js/body.js', 'js/browse.js', 'js/burn.js', 'js/daylog.js', 'js/dirtools.js', 'js/organize.js', 'js/organizer.js', 'js/waiting.js', 'js/tidy.js', 'js/daynotes.js', 'js/desk.js', 'js/notestore.js', 'js/career.js', 'js/careerpage.js', 'js/careerboard.js', 'js/cv.js', 'js/cvpage.js', 'js/cvread.js', 'js/journal.js', 'js/guides.js', 'js/naming.js', 'js/place.js', 'js/nutrition.js', 'js/recipepage.js', 'js/recipes.js', 'js/suggest.js', 'js/panels.js', 'js/ring.js', 'js/sleep.js', 'js/standard.js', 'js/stats.js', 'js/timer.js', 'js/workout.js', 'js/days.js', 'js/daystore.js', 'js/habits.js', 'js/edit.js', 'js/exercise.js', 'js/food.js', 'js/review.js', 'js/find.js', 'js/home.js', 'js/para.js', 'js/bookname.js', 'js/doing.js', 'js/reading.js', 'js/sort.js', 'js/trackers.js',
  'library/js/annotate.js', 'library/js/app.js', 'library/js/book.js', 'library/js/card.js', 'library/js/bridge.js', 'library/js/catalog.js', 'library/js/chat.js', 'library/js/conversation.js', 'library/js/corners.js', 'library/js/dewey.js', 'library/js/edit.js', 'library/js/epub.js', 'library/js/export.js', 'library/js/focus.js', 'library/js/folder.js', 'library/js/library.js', 'library/js/lock.js', 'library/js/mover.js', 'library/js/names.js', 'library/js/notefile.js', 'library/js/organize.js', 'library/js/print.js', 'library/js/pages.js', 'library/js/pdf.js', 'library/js/picker.js', 'library/js/reader.js', 'library/js/roll.js', 'library/js/root.js', 'library/js/shelf.js', 'library/js/store.js', 'library/js/text.js', 'library/js/time.js', 'library/js/timepage.js', 'library/js/turn.js', 'library/js/markdown.js', 'library/js/live.js', 'library/js/refine.js', 'library/js/rich.js', 'library/js/notebook.js', 'library/js/notedirs.js', 'library/js/need.js', 'library/js/notepage.js', 'library/js/typewriter.js', 'library/js/vault.js', 'library/js/view.js',
  'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'
];
// The PDF viewer is large and never changes under this name, so it has a cache of its own that outlives updates.
const LIB = 'lib/pdfjs-6.5.438/', PDF = 'chez-moi-pdf-6.5.438', at = f => new URL(f, self.registration.scope).href;
self.addEventListener('message', e => { if (e.data === 'keep-pdf') e.waitUntil(keep().catch(() => {})); });
async function keep() {
  const c = await caches.open(PDF),
    base = new URL(LIB, self.registration.scope).href,
    had = new Set((await c.keys()).map(r => r.url));
  const todo = (await (await fetch(base + 'files.json')).json()).map(f => base + f).filter(u => !had.has(u));
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let u; (u = todo.shift());) {
      const r = await fetch(u);
      if (r.ok) await c.put(u, r);
    }
  }));
}
self.addEventListener('install', e => e.waitUntil((async () => {
  const shared = await (await fetch(UI + 'files.json', { cache: 'no-cache' })).json(), cache = await caches.open(CACHE);
  await cache.addAll([...SHELL, UI + 'files.json', ...shared.map(f => UI + f)].map(f => new Request(f, { cache: 'no-cache' })));
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('chez-moi-') && k !== CACHE && k !== PDF) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || /^\/(api\/|mcp$)/.test(url.pathname)) return;
  // The app writes the pictures of the guide to the home folder, so a second copy here is not necessary.
  if (url.href.startsWith(at('guide/'))) return;
  if (url.href.startsWith(at(LIB)) && !url.href.endsWith('files.json')) return e.respondWith((async () => {
    const cache = await caches.open(PDF), had = await cache.match(url.href);
    if (had) return had;
    const r = await fetch(e.request);
    if (r.status === 200) e.waitUntil(cache.put(url.href, r.clone()));
    return r;
  })());
  e.respondWith(LOCAL ? network(e) : caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(had => had || network(e)));
});
const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
function network(e) {
  const url = new URL(e.request.url);
  return fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok && !r.redirected) {
      const copy = r.clone();
      e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy)));
    }
    return r;
  }).catch(async () => await caches.match(e.request, { ignoreSearch: true })
    || (e.request.mode === 'navigate' ? caches.match(at(url.href.startsWith(at('library')) ? 'library/' : './')) : Response.error()));
}
