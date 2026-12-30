// The catalog of PARA folders. Each folder has a number, as the subjects in the Library have. An AI model selects a
// name from this list, and the app adds the number and makes the path. Thus a model cannot make up a folder. Areas are 20 to 29, and Resources are 30 to 39.
import { PARTS, plain } from './folders.js';
export const CATALOG = [
  { code: '20', part: 'areas', name: 'Journal', about: 'diary entries and daily notes', words: /\b(diary|journal)\b/i },
  { code: '21', part: 'areas', name: 'Health', about: 'your medical records, test results, exercise, diet, sleep', words: /\b(medical|prescription|vaccin\w*|dentist|doctor|hospital|blood test|workout|x-?ray)\b/i },
  { code: '22', part: 'areas', name: 'Money', about: 'bank statements, tax, bills, receipts, invoices, insurance', words: /\b(invoice|receipt|bank|tax|bill|payslip|salary|budget|insurance|mortgage)\b/i },
  { code: '23', part: 'areas', name: 'Home', about: 'rent, lease, repairs, furniture, appliances, car', words: /\b(lease|rent|rental|apartment|landlord)\b/i },
  { code: '24', part: 'areas', name: 'People', about: 'family, friends, letters, birthdays, pets', words: /\b(birthday|wedding|family)\b/i },
  { code: '25', part: 'areas', name: 'Work', about: 'employment, CV, job contract, meeting notes', words: /\b(cv|resume|cover letter|employment|job)\b/i },
  { code: '26', part: 'areas', name: 'Learning', about: 'courses, class notes, homework, exams', words: /\b(course|homework|lecture|exam|syllabus|lesson)\b/i },
  { code: '27', part: 'areas', name: 'Identity', about: 'passport, visa, driver license, health card, social insurance number, birth certificate, diploma, legal papers', words: /\b(passport|visa|diploma|birth certificate|driv(?:ing|er'?s?) licen[cs]e|health card|id card)\b/i },
  { code: '28', part: 'areas', name: 'Travel', about: 'tickets, hotel bookings, travel plans', words: /\b(boarding pass|itinerary|flight|hotel|e-?ticket)\b/i },
  { code: '29', part: 'areas', name: 'Digital', about: 'accounts, software licenses, backups, device settings', words: /\b(license key|recovery codes?|backup)\b/i },
  { code: '30', part: 'library', name: 'Library', about: 'complete books only' },
  { code: '31', part: 'resources', name: 'Articles', about: 'articles, research papers, reports, saved web pages' },
  { code: '32', part: 'resources', name: 'Guides', about: 'product manuals, instructions, how-to guides', words: /\b(manual|user guide|instructions|how to)\b/i },
  { code: '33', part: 'resources', name: 'Recipes', about: 'recipes, menus, food and drink', words: /\b(recipes?|cookbook|menu)\b/i },
  { code: '34', part: 'resources', name: 'Pictures', about: 'photos, screenshots, drawings', words: /\b(screenshot)\b/i },
  { code: '35', part: 'resources', name: 'Audio and video', about: 'music, recordings, films' },
  { code: '36', part: 'resources', name: 'Templates', about: 'blank forms, templates, logos, fonts', words: /\b(template|blank form)\b/i },
  { code: '37', part: 'resources', name: 'Software', about: 'installers, code, scripts, data files' },
  { code: '38', part: 'resources', name: 'Places', about: 'maps, city guides, places to visit', words: /\b(map|city guide)\b/i },
  { code: '39', part: 'resources', name: 'Ideas', about: 'hobbies, ideas, lists, other subjects' },
];
// The folder for a clear word in a file name. If the words show two different folders, there is no answer.
export function byWords(name, all) {
  const text = name.replace(/[_\-.]+/g, ' '), hits = all.filter(o => o.words?.test(text) && o.about);
  return hits.length === 1 ? hits[0] : null;
}
export const NONE = 'Unknown', MANY = 40;

// All folders that a file can go to. subs has the folders that exist now, by part. A folder keeps its number when the person
// changes its name, and the new name is then its meaning. Folders without a number get a temporary code.
// Each folder has a different key. The model writes the key. In tests, small models were much better with names than with numbers.
// A folder can also become a new project.
export function options(subs, folder = false) {
  const out = [], used = new Set();
  for (const c of CATALOG) {
    if (c.part === 'library') { out.push({ ...c, sub: '' }); continue; }
    const dirs = subs[c.part] || [], hit = dirs.find(d => d.startsWith(`${c.code} `)) || dirs.find(d => plain(d) === c.name.toLowerCase());
    if (hit) used.add(`${c.part}/${hit}`);
    const same = !hit || plain(hit) === c.name.toLowerCase();
    out.push({ ...c, sub: hit || `${c.code} ${c.name}`, name: same ? c.name : hit.replace(/^\d+\s+/, ''), about: same ? c.about : '' });
  }
  const own = (part, letter) => (subs[part] || []).filter(d => !used.has(`${part}/${d}`)).slice(0, MANY).map((d, i) => ({ code: `${letter}${i + 1}`, part, sub: d, name: d, about: '' }));
  const fresh = folder ? [{ code: 'P0', part: 'projects', sub: '', name: 'New project', about: 'a folder for work with a goal and an end, when no other project fits' }] : [];
  const all = [...own('projects', 'P'), ...fresh, ...out, ...own('areas', 'A'), ...own('resources', 'R')], keys = new Set([NONE.toLowerCase()]);
  return all.map(o => {
    const key = keys.has(o.name.toLowerCase()) ? `${o.name} (${o.code})` : o.name;
    keys.add(key.toLowerCase());
    return { ...o, key };
  });
}
export const names = (part, subs) => [...new Set([...options(subs).filter(o => o.part === part && o.sub).map(o => o.sub), ...subs[part] || []])];
export const partName = id => PARTS.find(p => p.id === id).name;
