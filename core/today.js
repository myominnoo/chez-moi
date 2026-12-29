// The card for the reading of today: a dial, the streak, and the week. Home and the Library show the same card.
import { el, icon } from './dom.js';
import { day, monday, rule, span, streak, weekday } from './streak.js';
const days = n => `${n} day${n === 1 ? '' : 's'}`;
// read: { '2026-12-28': seconds }. Gives { card, share, set }: share is the part of the goal from 0 to 1, and set is the button for the goals.
// k: the day. The usual day is today.
export function todayCard(read, goals, openGoals, k = day()) {
  const now = k === day(), s = read[k] || 0, r = rule(goals, k), goal = r.minutes * 60, run = streak(read, goals, k), free = !r.days.includes(weekday(k)), share = goal ? Math.min(1, s / goal) : 0;
  const card = el('div', 'today'), dial = el('div', 'dial'), mid = el('p'), say = el('div'), stats = el('dl'), set = el('button', 'quiet');
  dial.innerHTML = `<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="53"/><circle cx="60" cy="60" r="53" pathLength="100" style="stroke-dashoffset:${100 - share * 100}"${share ? '' : ' hidden'}/></svg>`;
  mid.append(el('b', '', Math.floor(s / 60)), el('span', '', goal ? `of ${goal / 60} min` : 'minutes'));
  dial.append(mid);
  const [head, text] = !goal ? ['Read today', 'Set a daily goal to keep a streak.']
    : s >= goal ? ['Goal reached', now ? 'All other reading today is extra.' : 'You read for the full goal on this day.']
    : !now ? [`${Math.floor(s / 60)} min read`, free ? 'This was a day off.' : 'The goal was not reached on this day.']
    : free ? ['A day off', 'Your streak is safe. Reading today still counts.']
    : [`${Math.ceil((goal - s) / 60)} min to go today`, run.now ? `Reach the goal to make ${days(run.now + 1)} in a row.` : 'Reach the goal to start a streak.'];
  const week = Object.entries(read).filter(([d]) => d >= monday(k) && d <= k).reduce((n, [, v]) => n + v, 0);
  for (const [sign, name, v] of [...goal ? [['flame', 'Streak', days(run.now)], ['circle-check', 'Longest', days(run.best)]] : [], ['clock', 'This week', span(week)]]) {
    const d = el('div'), t = el('dt');
    t.innerHTML = icon(sign);
    t.append(name);
    d.append(t, el('dd', '', v));
    stats.append(d);
  }
  say.append(el('h3', '', head), el('p', 'soft', text), stats);
  set.innerHTML = icon('target') + 'Goals';
  set.onclick = openGoals;
  card.append(dial, say, set);
  return { card, share, set };
}
