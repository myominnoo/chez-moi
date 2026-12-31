// The board of the page Career: one column for each status, and one column for all the ends. A card is one application.
import { flip, toast } from '../lib/shared-ui/js/index.js';
import { $, $$, count, el } from '../core/dom.js';
import { fold } from '../core/disk.js';
import { day, step, wording } from '../core/streak.js';
import { button, needsHome, once, queued, vacant } from '../core/ui.js';
import { coming, days, ended, jobs, partsOf, reach, STATES, store } from './career.js';
import { home } from './home.js';
const short = wording({ month: 'short', day: 'numeric' }), COLUMNS = [...STATES.filter(s => !s[2]).map(([id, name]) => [`${id}`, `${name}`]), ['end', 'Outcome']], ENDS = STATES.filter(s => s[2]);
// The icon of a date from coming().
export const signOf = x => x.what === 'Interview' ? 'users' : x.what === 'Deadline' ? 'clock' : 'graduation-cap';
export const when = k => k === day() ? 'today' : k === step(day(), 1) ? 'tomorrow' : short(k);
const columnOf = r => ended(r) ? 'end' : r.status;
// What the person must know about an application now.
export function newsOf(r, today = day()) {
  if (ended(r)) return STATES.find(([id]) => id === r.status)[1];
  if (r.status === 'to apply') return r.deadline ? `Deadline ${when(r.deadline)}` : 'No deadline';
  const next = r.steps.find(s => s.day >= today && s.state === 'interview');
  if (next) return `Interview ${when(next.day)}`;
  const last = r.steps.findLast(s => s.day)?.day;
  return !last ? '' : last >= today ? 'Today' : `${count(days(last, today), 'day')} ago`;
}

// box: the element of the board. open(r) shows an application. put(r, steps) saves a new history, and gives a function for Undo.
export function board({ box, open, put }) {
  const dates = el('div'), years = el('div', 'choices'), columns = el('div');
  let query = '', year = '', drawn = '', held = null;
  dates.id = 'job-dates';
  years.id = 'job-years';
  columns.id = 'job-columns';
  box.append(dates, years, columns);
  years.setAttribute('role', 'group');
  years.setAttribute('aria-label', 'Year of the applications that have ended');
  const save = queued(async (r, state) => {
    const steps = reach(r.steps, state);
    if (state === r.status) return;
    const back = await put(r, steps);
    if (back) toast(`${partsOf(r).org} is in “${STATES.find(([id]) => id === state)[1]}”.`, { label: 'Undo', run: once(back) });
  });
  // The last column has more than one end, so the card asks which one.
  function which(r, column) {
    const card = el('div', 'job-card which'), b = ENDS.map(([id, name]) => { const x = button(name, '', 'quiet'); x.onclick = () => { drawn = ''; save(r, id).finally(draw); }; return x; }), no = button('Cancel', 'x', 'quiet');
    no.onclick = () => { drawn = ''; draw(); };
    card.append(el('b', '', `${partsOf(r).org}: what is the outcome?`), ...b, no);
    column.append(card);
    b[0].focus();
  }
  function move(r, to) {
    if (!r || to === columnOf(r)) return;
    if (to === 'end') which(r, $(`[data-column=end] .cards`, columns)); else save(r, to);
  }
  function card(r) {
    const { org, role } = partsOf(r), b = el('button', 'job-card'), name = el('b', '', org), news = newsOf(r);
    b.dataset.card = r.path;
    b.draggable = true;
    b.title = `${r.company || org}: ${role}. Drag the card, or press Shift and an arrow key, to change the status`;
    b.append(name, el('span', '', role), el('small', '', news));
    b.onclick = () => open(r);
    b.ondragstart = e => { held = r; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', `${org} - ${role}`); columns.classList.add('held'); };
    b.ondragend = () => { held = null; columns.classList.remove('held'); $$('.over', columns).forEach(c => c.classList.remove('over')); };
    b.onkeydown = e => {
      const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key], at = COLUMNS.findIndex(([id]) => id === columnOf(r)), to = by && COLUMNS[at + by];
      if (!e.shiftKey || !to) return;
      e.preventDefault();
      move(r, to[0]);
    };
    return b;
  }
  const lists = Object.fromEntries(COLUMNS.map(([id, name]) => {
    const part = el('section'), head = el('h2', '', name), n = el('small'), list = el('div', 'cards');
    part.dataset.column = id;
    part.setAttribute('aria-label', name);
    head.append(n);
    part.append(head, list);
    part.ondragover = e => { if (!held) return; e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = 'move'; part.classList.add('over'); };
    part.ondragleave = e => { if (!part.contains(e.relatedTarget)) part.classList.remove('over'); };
    part.ondrop = e => { if (!held) return; e.preventDefault(); e.stopPropagation(); const r = held; part.classList.remove('over'); move(r, id); };
    columns.append(part);
    return [id, { n, list }];
  }));
  function draw() {
    const all = jobs(), today = day(), over = [...new Set(all.filter(ended).map(r => partsOf(r).year))].sort().reverse(), hits = all.filter(r => query.split(/\s+/).every(w => fold(`${partsOf(r).org} ${r.company || ''} ${r.name} ${r.body}`).includes(w)));
    // The open applications of all years show. The ones that have ended show for one year.
    if (!over.includes(year)) year = over[0] || '';
    const seen = hits.filter(r => !ended(r) || query || partsOf(r).year === year), next = coming(today), face = JSON.stringify([store.has(), home.name, today, year, over, seen.map(r => [r.path, r.steps, r.deadline, r.company]), next.map(x => [x.day, x.name])]);
    if (face === drawn) return;
    drawn = face;
    const old = $(':scope>.vacant', box), empty = !store.has() ? needsHome('Your applications show here.', () => { location.hash = ''; }) : !all.length && vacant('You have no applications yet', 'Select New application. The board then shows its status, and you drag it to the next column.');
    old?.remove();
    columns.hidden = dates.hidden = !!empty;
    years.hidden = !!empty || over.length < 2;
    if (empty) return void box.append(empty);
    years.replaceChildren(...over.map(y => { const b = button(y, '', ''); b.setAttribute('aria-pressed', y === year); b.onclick = () => { year = y; draw(); }; return b; }));
    dates.hidden = !next.length || !!query;
    dates.replaceChildren(...next.map(x => {
      const b = button('', signOf(x), ''), t = el('span');
      t.append(el('b', '', `${x.what} ${when(x.day)}`), el('small', '', x.name));
      b.append(t);
      b.onclick = () => open(x.r);
      return b;
    }));
    const focus = document.activeElement?.dataset?.card;
    flip(columns, 'card', () => {
      for (const [id] of COLUMNS) {
        // The next date comes first. The last ended application comes first.
        const at = r => id === 'end' ? r.steps.findLast(s => s.day)?.day || '' : r.status === 'to apply' ? r.deadline || '9' : r.steps.find(s => s.day >= today)?.day || '9', list = seen.filter(r => columnOf(r) === id).sort((a, b) => at(a).localeCompare(at(b)));
        if (id === 'end') list.reverse();
        lists[id].n.textContent = list.length;
        lists[id].list.replaceChildren(...list.map(card));
      }
    });
    if (focus) $(`[data-card="${CSS.escape(focus)}"]`, columns)?.focus();
  }
  return { draw, find(words) { query = fold(words.trim()); if (box.offsetWidth) draw(); } };
}
