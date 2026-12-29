// The exercise types, and the kettlebell exercises with their pictures.
export const REPEATS = 10, SETS = 4, FIRST = 'Kettlebell';
export const KINDS = [FIRST, 'Walk', 'Run', 'Strength', 'Bicycle', 'Swim', 'Yoga', 'Other'];
export const TIMES = [10, 20, 30, 45, 60];
const bell = (x, y) => `<path d="M${x - 1.9} ${y - 1.6}v-1.2a1.9 1.9 0 0 1 3.8 0v1.2"/><circle cx="${x}" cy="${y}" r="2.7" fill="currentColor"/>`, head = (x, y) => `<circle cx="${x}" cy="${y}" r="2.6"/>`;
const STAND = `${head(13, 6)}<path d="M13 9.5V18l-3 9.5M13 18l3 9.5"/>`;
// Each picture is a person with a kettlebell, 32 by 32.
export const MOVES = [
  ['rows', 'Rows', `${head(25, 8)}<path d="M21.5 11 10 15l3 5.5-1.5 7M10 15l-1.5 6L5 27.5M21 11.3l-4.5-2.6-.5 7"/>${bell(16, 20.5)}`],
  ['clean', 'Clean', `${STAND}<path d="m13 11 5 4.5 2.5-4.5"/>${bell(23, 10.5)}`],
  ['swings', 'Swings', `${STAND}<path d="M13 11.5h10"/>${bell(26, 13)}<path d="M20 25a13 13 0 0 0 6-6" stroke-dasharray="1.5 2.6"/>`],
  ['squats', 'Goblet squats', `${head(13, 7)}<path d="m13 10.5-3 9.5h9l-1 7.5M13.5 13l5 2.5 1-2"/>${bell(20.5, 12)}`],
  ['curls', 'Biceps curls', `${STAND}<path d="M13 11v5.5l6.5-2"/>${bell(22, 13.5)}<path d="M25 22a9 9 0 0 0 2-5.5" stroke-dasharray="1.5 2.6"/>`],
  ['triceps', 'Triceps extension', `${head(16, 10.5)}<path d="M16 14v7l-3 7M16 21l3 7M16 15.5l5-3.5-1-7.5-7 1.5"/>${bell(10, 8.5)}`],
  ['pullover', 'Pullover', `<path d="M4 24.5h24"/>${head(22.5, 18.5)}<path d="M19 20H9.5L7 14.5 4.5 20M18 19.5 24 10"/>${bell(26, 8)}`],
  ['halos', 'Alternating halos', `${head(16, 12)}<path d="M16 15.5V22l-3 6M16 22l3 6M16 17l-5.5-4 3-6M16 17l5.5-4-3-6"/>${bell(16, 6)}<path d="M6 10.5c-3-4 3-8 10-8s13 4 10 8" stroke-dasharray="1.5 2.6"/>`],
  ['tyson', 'Mike Tyson push-ups', `<path d="M4 6v22h24"/>${head(26, 15.5)}<path d="M4.5 21.5 11 16l11.5 2v9.5"/><path d="M8 11.5 5.5 14m2.5-2.5h-3m3 0v3" opacity=".7"/>`],
];
export const FULL = MOVES.length * SETS;
export const setsOf = r => MOVES.reduce((n, [id]) => n + (r.sets?.[id] || 0), 0);
export const picture = id => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 32 32');
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = MOVES.find(m => m[0] === id)[2];
  return s;
};
