// The catalog of PARA folders. Each folder has a number, as the subjects in the Library have. An AI model selects a
// name from this list, and the app adds the number and makes the path. Thus a model cannot make up a folder. Areas are 21 to 29, and Resources are 30 to 39.
import { PARTS, plain } from './folders.js';
// This is the usual catalog. The person can change it in the folder standard (js/standard.js).
export const USUAL = [
  // A project has no number. These projects have their own folders in the standard.
  { code: 'Home purchase', part: 'projects', name: 'Home purchase', dir: 'Home purchase', about: 'the search for a home to buy: listings, visits, offers, inspections, mortgage application, closing' },
  { code: 'Job search', part: 'projects', name: 'Job search', dir: 'Job search', about: 'the search for a new job: job posts, applications, interviews, job offers' },
  { code: '21', part: 'areas', name: 'Health', about: 'your medical records, test results, exercise, diet, sleep', words: /\b(medical|prescription|vaccin\w*|dentist|doctor|hospital|blood test|workout|x-?ray)\b/i },
  { code: '22', part: 'areas', name: 'Money', about: 'bank statements, tax, bills, receipts, invoices, insurance', words: /\b(invoice|receipt|bank|tax|bill|payslip|salary|budget|insurance)\b/i },
  { code: '23', part: 'areas', name: 'Home', about: 'rent, lease, documents of a home that you own, repairs, furniture, appliances, car', words: /\b(lease|rent|rental|apartment|landlord|mortgage)\b/i },
  { code: '24', part: 'areas', name: 'People', about: 'family, friends, letters, birthdays, pets', words: /\b(birthday|wedding|family)\b/i },
  { code: '25', part: 'areas', name: 'Work', about: 'your present and past jobs, CV, career plan, job contract, meeting notes', words: /\b(cv|resume|cover letter|employment|job)\b/i },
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
// The catalog in use. Only Home reads the file, so the browser keeps a copy for the other pages.
const KEY = 'chezMoiCatalog', LIBRARY = USUAL.find(c => c.part === 'library');
export let CATALOG = USUAL;
// own: [{ part, dir, about }] from the file, for example { part: 'areas', dir: '22 Money', about: 'bank statements' }.
// A part without subjects gets the usual ones. The Library is always there, and each number is used one time.
function build(own) {
  const out = [], used = new Set([LIBRARY.code]), seen = new Set([LIBRARY.name.toLowerCase()]);
  for (const { part, dir, about } of own) if (part === 'projects' && !seen.has(`${part}/${dir.toLowerCase()}`)) {
    seen.add(`${part}/${dir.toLowerCase()}`);
    out.push(USUAL.find(c => c.part === part && c.dir === dir && c.about === about) || { code: dir, part, name: dir, dir, about, own: true });
  }
  for (const part of ['areas', 'resources']) {
    const mine = own.filter(o => o.part === part);
    if (part === 'resources') out.push(LIBRARY);
    if (!mine.length) { out.push(...USUAL.filter(c => c.part === part && !used.has(c.code))); continue; }
    for (const { dir, about } of mine) {
      const code = /^\d+(?=\s)/.exec(dir)?.[0] || '', name = code ? dir.slice(code.length).trim() : dir, was = USUAL.find(c => c.part === part && c.code === code && c.name.toLowerCase() === name.toLowerCase());
      if (used.has(code || dir) || seen.has(`${part}/${name.toLowerCase()}`)) { console.warn(`The folder standard has ${dir} two times.`); continue; }
      used.add(code || dir);
      seen.add(`${part}/${name.toLowerCase()}`);
      out.push(was && (!about || about === was.about) ? was : { code: code || dir, part, name, dir, about: about || '', own: true, ...was && { words: was.words } });
    }
  }
  return out;
}
export function useCatalog(own) {
  CATALOG = build(own);
  if (CATALOG.some(c => c.own) || CATALOG.length !== USUAL.length) localStorage[KEY] = JSON.stringify(own);
  else delete localStorage[KEY];
}
try { if (localStorage[KEY]) CATALOG = build(JSON.parse(localStorage[KEY])); } catch (e) { console.warn(e); }
export const dirName = c => c.dir || `${c.code} ${c.name}`;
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
    const dirs = subs[c.part] || [], hit = dirs.find(d => /^\d/.test(c.code) && d.startsWith(`${c.code} `)) || dirs.find(d => plain(d) === c.name.toLowerCase());
    if (hit) used.add(`${c.part}/${hit}`);
    const same = !hit || plain(hit) === c.name.toLowerCase();
    out.push({ ...c, sub: hit || dirName(c), name: same ? c.name : hit.replace(/^\d+\s+/, ''), about: same || c.own ? c.about : '' });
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
