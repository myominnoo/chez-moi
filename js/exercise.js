// The exercise types, and the kettlebell exercises. The pictures are in art/exercises/, with their license.
import { el } from '../core/dom.js';
export const REPEATS = 10, SETS = 4, FIRST = 'Kettlebell';
export const KINDS = [FIRST, 'Walk', 'Run', 'Strength', 'Bicycle', 'Swim', 'Yoga', 'Other'];
export const TIMES = [10, 20, 30, 45, 60];
export const MOVES = [['rows', 'Rows'], ['clean', 'Clean'], ['swings', 'Swings'], ['squats', 'Goblet squats'], ['curls', 'Biceps curls'], ['triceps', 'Triceps extension'], ['pullover', 'Pullover'], ['halos', 'Alternating halos'], ['tyson', 'Mike Tyson push-ups']];
export const FULL = MOVES.length * SETS;
export const setsOf = r => MOVES.reduce((n, [id]) => n + (r.sets?.[id] || 0), 0);
// The picture is a mask, so it has the color of the text in each light.
export const picture = id => {
  const p = el('span', 'pose');
  p.style.setProperty('--pose', `url("${new URL(`../art/exercises/${id}.svg`, import.meta.url).href}")`);
  return p;
};
