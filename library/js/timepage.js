// The reading time: the card of today above the books, the window with the history, and the line in the focus panel.
import { $, el, icon } from '../../core/dom.js';
import * as time from './time.js';
import { goals, onGoals, setGoals } from '../../core/goals.js';
import { todayCard } from '../../core/today.js';
import * as shelf from './shelf.js';
import { button, closable } from '../../core/ui.js';
import { arrive, RISE } from '../../core/arrive.js';
import { day, date, step, weekday, monday, rule, met, streak, span, about } from '../../core/streak.js';
const days = n => `${n} day${n === 1 ? '' : 's'}`;
const NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  long = k => date(k).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }),
  short = k => date(k).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
export function initTime({ toast, openId, settings, face, changed, now }) {
  const today = () => {
    const s = time.all().days[day()] || 0, r = rule(goals, day());
    return { s, goal: r.minutes * 60, run: streak(time.all().days, goals, day()) };
  };
  time.setup({
    counting: () => goals.on,
    passed: (was, is) => {
      const goal = goals.minutes * 60;
      if (!goal || was >= goal || is < goal) return;
      const n = streak({ ...time.all().days, [day()]: is }, goals, day()).now;
      toast(`You reached today’s goal of ${goals.minutes} minutes.${n > 1 ? ` ${days(n)} in a row.` : ''}`);
    }
  });

  function line() {
    const { s, goal, run } = today(), on = now(), more = on && time.left(on.id, on.pct);
    $('#focus-day').textContent = !goals.on ? 'Reading time is not being counted.' : [
      goal ? `${Math.floor(s / 60)} of ${goal / 60} minutes read today.` : `${span(s)} read today.`,
      run.now > 1 && `${days(run.now)} in a row.`,
      more && `About ${about(more)} left in this book.`
    ].filter(Boolean).join(' ');
  }
  function show() {
    line();
    changed();
    if (seen()) draw();
  }
  // Not while a book is open: the Library is drawn again on the way back to it.
  const seen = () => !$('#now-strip').hidden && !$('#library').hidden;
  onGoals(show);
  let soon;
  time.onChange(() => {
    clearTimeout(soon);
    soon = setTimeout(() => {
      line();
      if (seen()) draw();
    }, 50);
  });

  /* The card of today, above the books */
  const win = closable($('#reading')), box = $('#time-body');
  let looks = '', share0 = 0, every = false, job = 0;
  function draw() {
    const { days: read } = time.all(), look = JSON.stringify([day(), read, goals]), at = $('#read-today');
    if (win.open) past().catch(console.error);
    // Nothing is replaced while it would look the same.
    if (look !== looks || !at.firstChild) {
      looks = look;
      const { card, share, set } = todayCard(read, goals, () => settings('goals')), acts = el('div', 'side'), more = button('', 'history'), was = share0;
      share0 = share;
      for (const [b, words] of [[more, 'Reading history'], [set, 'Goals']]) { b.setAttribute('aria-label', words); b.title = words; }
      set.lastChild.remove();
      more.id = 'open-reading';
      more.dataset.keys = 'R';
      more.onclick = open;
      acts.append(more, set);
      card.append(acts);
      if (goals.on) at.replaceChildren(card);
      else {
        const off = el('div', 'today off'), b = el('button', 'quiet', 'Turn on');
        b.onclick = () => setGoals({ on: true });
        off.append(el('p', 'soft', 'Chez Moi does not count your reading time.'), b, more);
        at.replaceChildren(off);
      }
      const ring = at.querySelector('.dial circle+circle'), to = 100 - share * 100;
      if (ring && share) arrive.play(was && was !== share ? `ring ${share}` : 'ring', ring, { strokeDashoffset: [100 - was * 100, to] }, { delay: was ? 0 : 160, duration: was ? 700 : 1100 });
    }
    arrive.play('today', at, RISE, { delay: 60 });
  }

  /* The window with the history */
  const weeks = () => box.clientWidth >= 1000 ? 52 : box.clientWidth >= 640 ? 26 : 12;
  // The squares fill the width there is.
  function squares() {
    const m = box.querySelector('.heat');
    if (m) m.style.setProperty('--cell', `${Math.max(12, Math.min(26, Math.floor((m.clientWidth - 40 - m.querySelector('.names').offsetWidth - 10 + 4) / weeks()) - 4))}px`);
  }
  let shape = 0;
  new ResizeObserver(() => {
    if (!win.open || !box.clientWidth || !shape) return;
    if (weeks() !== shape) past().catch(console.error);
    else squares();
  }).observe(box);
  function open() {
    if (win.open) return;
    win.showModal();
    box.scrollTop = 0;
    past().catch(console.error);
    // A different computer can have new reading time.
    time.load().catch(console.error);
  }
  async function past() {
    const mine = ++job, { days: read, books } = time.all(), recs = await shelf.list().catch(() => []);
    if (mine !== job) return;
    const { goal } = today(), k0 = day(), parts = [];
    const known = Object.values(books).filter(b => b.s >= 30).sort((a, b) => b.last.localeCompare(a.last) || b.s - a.s),
      faces = new Map(known.map(b => [b.id, face(recs.find(r => r.id === b.id), b.id)]));
    if (!Object.keys(read).length) return box.replaceChildren(el('p', 'soft', 'Your reading time appears here after you read a book.'));

    const WEEKS = shape = weeks();
    // One square for each day. Darker means closer to that day's goal.
    const start = step(monday(k0), -7 * (WEEKS - 1)),
      all = [...Array(WEEKS * 7).keys()].map(i => step(start, i)).filter(k => k <= k0),
      level = k => {
        const v = read[k] || 0, g = rule(goals, k).minutes * 60 || 1200;
        return !v ? 0 : v >= g ? 3 : v >= g / 2 ? 2 : 1;
      };
    const tell = k =>
      `${long(k)}: ${read[k] ? span(read[k]) : 'no reading'}${met(goals, k, read[k] || 0) ? ', goal reached' : ''}`;
    const head = el('div', 'lines'), out = el('p', 'soft');
    head.append(el('h3', '', `Last ${WEEKS} weeks`), out);
    const usual = `${days(all.filter(k => read[k]).length)} with reading`;
    out.textContent = usual;
    const map = el('div', 'heat'), grid = el('div', 'cells'), side = el('div', 'names'), over = el('div', 'months');
    grid.setAttribute('role', 'img');
    grid.setAttribute('aria-label', `Reading in the last ${WEEKS} weeks. ${usual}. The list below has each day.`);
    side.append(...NAMES.map((n, i) => el('span', '', i % 2 ? '' : n)));
    side.setAttribute('aria-hidden', true);
    over.setAttribute('aria-hidden', true);
    let had = '';
    for (let i = 0; i < WEEKS; i++) {
      const k = step(start, i * 7),
        m = date(k).toLocaleDateString(undefined, { month: 'short' }),
        last = i === WEEKS - 1;
      over.append(
        el('span', '', m !== had && !last && (i || date(step(k, 7)).getMonth() === date(k).getMonth()) ? m : '')
      );
      had = m;
    }
    grid.append(...all.map(k => {
      const c = el('i', k === k0 ? 'now' : '');
      c.dataset.level = level(k);
      c.dataset.day = k;
      return c;
    }));
    grid.onpointermove = grid.onpointerdown = e => {
      const c = e.target.closest('[data-day]');
      if (c) out.textContent = tell(c.dataset.day);
    };
    grid.onpointerleave = e => { if (e.pointerType === 'mouse') out.textContent = usual; };
    const key = el('div', 'key');
    key.append('Less', ...[0, 1, 2, 3].map(n => {
      const i = el('i');
      i.dataset.level = n;
      return i;
    }), goal ? 'Goal reached' : 'More');
    key.setAttribute('aria-hidden', true);
    map.append(over, side, grid, key);
    parts.push(head, map);
    const list = all.filter(k => read[k]).reverse();
    if (list.length) {
      const d = el('details', 'by-day'), h = el('summary', '', 'Show each day'), t = el('table');
      h.insertAdjacentHTML('beforeend', icon('chevron-down'));
      t.innerHTML = '<thead><tr><th scope="col">Day</th><th scope="col">Read</th><th scope="col">Goal</th></tr></thead><tbody></tbody>';
      t.tBodies[0].append(...list.map(k => {
        const r = el('tr');
        r.append(
          el('td', '', long(k)),
          el('td', '', span(read[k])),
          el('td', '', met(goals, k, read[k]) ? 'Reached' : '')
        );
        return r;
      }));
      d.append(h, t);
      d.open = box.querySelector('.by-day')?.open || false;
      parts.push(d);
    }

    const panel = el('section', 'books');
    panel.setAttribute('aria-label', 'Time for each book');
    panel.append(el('h3', '', 'Books'));
    parts.push(panel);
    if (!known.length) panel.append(
      el(
        'p',
        'soft',
        'Books appear here once you have read them for a little while. Time counts while you turn pages, and stops after three quiet minutes.'
      )
    );
    const rows = el('ul', 'spent');
    rows.append(
      ...known.slice(0, every ? undefined : 8).map(
        b => {
          const r = recs.find(r => r.id === b.id),
            li = el('li'),
            go = el('button'),
            text = el('span', 'mid'),
            more = r && time.left(b.id, r.pct || 0),
            done = r && (r.mark === 'done' || !r.mark && r.pct >= .995),
            bar = el('i'),
            pct = done ? 1 : r?.pct || 0;
          bar.style.width = pct * 100 + '%';
          // The filled part is what has been read, and the rest is what is left. A book no longer here has no place to show.
          const track = el('span', 'length');
          track.append(bar);
          track.hidden = !r;
          text.append(el('b', '', r?.title || b.title || 'A book no longer here'), track, el('small', '', [
            `Last read ${short(b.last)}`,
            done ? 'finished' : r && `${Math.round(pct * 100)}% read`,
            !done && more ? `about ${about(more)} left` : ''
          ].filter(Boolean).join(', ')));
          go.append(faces.get(b.id), text, el('span', 'much', span(b.s)));
          go.disabled = !r;
          go.onclick = () => { win.close(); openId(b.id); };
          li.append(go);
          return li;
        }
      )
    );
    panel.append(rows);
    if (known.length > 8) {
      const b = el('button', 'link', every ? 'Show fewer' : `Show all ${known.length}`);
      b.onclick = () => {
        every = !every;
        past().catch(console.error);
      };
      panel.append(b);
    }
    box.replaceChildren(...parts);
    squares();
  }
  time.load().catch(console.error).then(line);
  return {
    goals: () => goals,
    draw,
    line,
    open
  };
}
