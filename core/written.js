// The notes that the app writes or reads. A label at the top of such a note tells what an edit can change. The app does not stop the edit.
import { DATA, DAY, START } from './daynote.js';
import { nameOf } from './disk.js';
import { el } from './dom.js';
import { GUIDE_DIR } from './guide.js';
import { button } from './ui.js';
export const JOURNAL = 'Journal', RECIPES = 'Recipes', CAREER = 'Career', FACTS = 'Career facts', CV = 'CV', APPLICATIONS = 'Applications';
const TEXT = {
  day: ['This is a system file. Chez Moi keeps the data of the day in the part with a background. Your own text outside that part stays.', 'Open the review', 'clock'],
  guide: ['This page is from Chez Moi. If you change it, it gets no more updates.'],
  recipe: ['Chez Moi reads the lines at the top of this note, for example the servings. The other text is only yours.', 'Open the recipe', 'chef-hat'],
  job: ['Chez Moi reads the lines at the top of this note, for example the status. The other text is only yours.', 'Open the application', 'briefcase'],
  cv: ['This note is one section of your CV. The number at the start of its name gives its place. The AI uses the section for letters and CVs.', 'Open the CV', 'briefcase'],
  career: ['The AI uses these facts for letters and CVs, together with the sections of your CV. It does not get the parts “Referees” and “Open questions”. Keep the name of this note, because the app finds it by its name.', 'Open Career', 'briefcase'],
  marks: ['Chez Moi reads all of this file for the highlights and the notes of a book. Change them in the book, because an incorrect line hides them.', 'Open the book', 'book-open'],
  standard: ['Chez Moi and its AI sort your files with this text. You can change it in any editor.'],
};
// path: a path that ends with the folder of the note and its name. Gives the kind of the note, or ''.
export function kindOf(path, text) {
  const [above, dir, name] = ['', '', ...path.split('/')].slice(-3);
  if (dir === JOURNAL && DAY.test(nameOf(name || '').replace(/\.md$/i, '')) && (text.includes(START) || text.includes(DATA))) return 'day';
  if (dir === GUIDE_DIR) return 'guide';
  if (/^\ufeff?<!-- (?:library|quire)-notes \{/.test(text)) return 'marks';
  if (dir === CAREER && name === `${FACTS}.md`) return 'career';
  if (above === CAREER && dir === CV) return 'cv';
  if (/^---\r?\n(?:(?!---)[^\n]*\n)*?job_id:/.test(text)) return 'job';
  return dir === RECIPES || /^---\r?\n(?:(?!---)[^\n]*\n)*?recipe_id:/.test(text) ? 'recipe' : '';
}
// act: what the button does. Without it, there is no button.
export function label(kind, act) {
  const [text, name, sign] = TEXT[kind], box = el('div', 'written');
  box.append(el('p', '', text));
  if (name && act) { const b = button(name, sign, 'quiet'); b.onclick = act; box.append(b); }
  return box;
}
