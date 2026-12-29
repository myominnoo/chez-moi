// The exercise types, and the kettlebell exercises. The pictures are in art/exercises/, with their license.
import { el } from '../core/dom.js';
export const FIRST = 'Kettlebell', PLANS = [{ reps: 10, sets: 4 }, { reps: 10, sets: 5 }, { reps: 10, sets: 6 }], MOST = { reps: 50, sets: 10 };
export const KINDS = [FIRST, 'Walk', 'Run', 'Strength', 'Bicycle', 'Swim', 'Yoga', 'Other'];
export const TIMES = [10, 20, 30, 45, 60];
export const MOVES = [['rows', 'Rows'], ['clean', 'Clean'], ['swings', 'Swings'], ['squats', 'Goblet squats'], ['curls', 'Biceps curls'], ['triceps', 'Triceps extension'], ['pullover', 'Pullover'], ['halos', 'Alternating halos'], ['tyson', 'Mike Tyson push-ups']];
// Each day keeps its own plan. Thus a new plan does not change the days before it. A day without a plan has the first one.
export const planOf = r => r.plan || PLANS[0];
export const fullOf = r => MOVES.length * planOf(r).sets;
export const doneOf = (r, id) => Math.min(r.sets?.[id] || 0, planOf(r).sets);
export const setsOf = r => MOVES.reduce((n, [id]) => n + doneOf(r, id), 0);
// The picture is a mask, so it has the color of the text in each light.
export const picture = id => {
  const p = el('span', 'pose');
  p.style.setProperty('--pose', `url("${new URL(`../art/exercises/${id}.svg`, import.meta.url).href}")`);
  return p;
};
