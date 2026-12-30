// The icon and the color of a folder with notes. The app selects them from the name. A person can select a different icon.
import { nameOf, dirOf } from '../../core/disk.js';
import { plain } from '../../core/folders.js';
import { HUE } from '../../core/palette.js';
const PRESETS = [
  { icon: 'notebook-pen', hue: HUE.journal, words: /\b(journal|diary|daily|day)\b/ },
  { icon: 'heart-pulse', hue: 15, words: /\b(health|medical|medicine|clinic|doctor|sleep)\b/ },
  { icon: 'dumbbell', hue: HUE.exercise, words: /\b(exercise|workouts?|fitness|gym|sports?)\b/ },
  { icon: 'utensils', hue: HUE.diet, words: /\b(food|recipes?|cooking|meals?|kitchen)\b/ },
  { icon: 'wallet', hue: 150, words: /\b(money|finances?|budget|tax(es)?|bank(ing)?|invest\w*)\b/ },
  { icon: 'house', hue: 180, words: /\b(home|house|garden|repairs?)\b/ },
  { icon: 'users', hue: 340, words: /\b(people|family|friends?|contacts?)\b/ },
  { icon: 'briefcase', hue: 250, words: /\b(work|jobs?|career|office|meetings?|clients?)\b/ },
  { icon: 'target', hue: 35, words: /\b(projects?|goals?|plans?)\b/ },
  { icon: 'graduation-cap', hue: 275, words: /\b(learn(ing)?|study|studies|courses?|class(es)?|school|exams?|research)\b/ },
  { icon: 'book-open', hue: HUE.reading, words: /\b(books?|reading|literature)\b/ },
  { icon: 'plane', hue: 220, words: /\b(travel|trips?|vacations?|holidays?)\b/ },
  { icon: 'laptop', hue: 200, words: /\b(digital|computers?|software|code|coding|tech(nology)?|ai)\b/ },
  { icon: 'lightbulb', hue: 85, words: /\b(ideas?|thoughts?|thinking|inspiration)\b/ },
  { icon: 'file-text', hue: 200, words: /\b(articles?|papers?|references?|resources?)\b/ },
  { icon: 'inbox', hue: 250, words: /\binbox\b/ },
  { icon: 'archive', hue: 300, gray: true, words: /\b(archives?|old)\b/ },
];
// The colors for all other names. The same name always gets the same color.
const HUES = [250, 150, 300, 35, 200, 340, 85, 180], other = name => HUES[[...name].reduce((n, c) => (n * 31 + c.codePointAt(0)) >>> 0, 7) % HUES.length];
const preset = path => { const name = plain(nameOf(path)).replace(/[_-]+/g, ' '); return PRESETS.find(p => p.words.test(name)); };
// A folder without a preset has the color of the folder that it is in. Gives { icon, hue, gray }.
export function usualFace(path) {
  const own = preset(path);
  if (own) return own;
  const over = dirOf(path);
  return { icon: 'folder', ...over ? { hue: usualFace(over).hue, gray: usualFace(over).gray } : { hue: other(plain(path)) } };
}
// picked: { icon, hue } from the person. A color below 0 is gray.
export function faceOf(path, picked = {}) {
  const usual = usualFace(path);
  return { icon: picked.icon || usual.icon, ...picked.hue == null ? { hue: usual.hue, gray: usual.gray } : { hue: Math.max(0, picked.hue), gray: picked.hue < 0 } };
}
