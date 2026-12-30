// The notes that the app writes or reads. A label at the top of such a note tells what an edit can change. Nothing is locked.
import { nameOf } from './disk.js';
import { el } from './dom.js';
import { GUIDE_DIR } from './guide.js';
import { button } from './ui.js';
// In a note of the Journal, the part of the app is between these two marks (js/days.js).
export const START = '<!-- chez-moi:start', END = '<!-- chez-moi:end -->';
export const DAY = /^\d{4}-\d\d-\d\d$/, JOURNAL = 'Journal', RECIPES = 'Recipes';
const TEXT = {
  day: ['Chez Moi writes a part of this note from your review of the day. Your own text outside that part stays.', 'Open the review', 'clock'],
  guide: ['This page is from Chez Moi. If you change it, it gets no more updates.'],
  recipe: ['Chez Moi reads the lines at the top of this note, for example the servings. The other text is only yours.', 'Open the recipe', 'chef-hat'],
  marks: ['Chez Moi reads all of this file for the highlights and the notes of a book. Change them in the book, because an incorrect line hides them.', 'Open the book', 'book-open'],
  standard: ['Chez Moi and its AI sort your files with this text. You can change it in any editor.'],
};
// path: a path that ends with the folder of the note and its name. Gives the kind of the note, or ''.
export function kindOf(path, text) {
  const [dir, name] = path.split('/').slice(-2);
  if (dir === JOURNAL && DAY.test(nameOf(name || '').replace(/\.md$/i, '')) && text.includes(START)) return 'day';
  if (dir === GUIDE_DIR) return 'guide';
  if (/^\ufeff?<!-- (?:library|quire)-notes \{/.test(text)) return 'marks';
  return dir === RECIPES || /^---\r?\n(?:(?!---)[^\n]*\n)*?recipe_id:/.test(text) ? 'recipe' : '';
}
// act: what the button does. Without it, there is no button.
export function label(kind, act) {
  const [text, name, sign] = TEXT[kind], box = el('div', 'written');
  box.append(el('p', '', text));
  if (name && act) { const b = button(name, sign, 'quiet'); b.onclick = act; box.append(b); }
  return box;
}
// True if a place in the text is in the part of the app.
export const inPart = (text, at) => { const i = text.indexOf(START), j = text.indexOf(END, i); return i >= 0 && at > i && at < j + END.length; };
