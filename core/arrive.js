// A page arrives in parts, one after another. The parts of a page share one clock. Home and the Library use the same motion.
import { arrival } from '../lib/shared-ui/js/index.js';

export const arrive = arrival();
export const RISE = [{ opacity: 0, transform: 'translateY(22px) scale(.985)' }, { opacity: 1, transform: 'none' }];
export const FROM_RIGHT = [{ opacity: 0, transform: 'translateX(36px)' }, { opacity: 1, transform: 'none' }];
// The days open from left to right.
export const OPEN = { clipPath: ['inset(-8px 100% -8px -8px)', 'inset(-8px)'] };
