// The rules for the review of files and notes in the Organize window. They compare each path with the folder standard and the rules for names,
// without AI. Nothing here touches the page or the files.
import { dirOf, extOf, fold, join, nameOf, stemOf } from '../core/disk.js';
import { JOURNAL } from '../core/written.js';
import { GUIDE_DIR } from '../core/guide.js';
import { clean, nameFor, unclear } from './naming.js';
import { LEVELS, linesFor, same, yearOf } from './standard.js';
const YEAR = /^(19|20)\d\d$/;
// Other programs find these files by their names.
const CODE = /\.(html?|css|m?[jt]sx?|json|xml|ya?ml|toml|ini|cfg|conf|svg|py|r|rmd|qmd|do|ado|sh|sql|ipynb|java|kt|swift|c|h|cpp|cs|go|rs|rb|php|lock|map|log|url|webloc|lnk|ics|vcf|key|pem|p12)$/i;
const fits = (p, name) => !!p && (p.text ? same(p.text, name) : p.year ? YEAR.test(name) : p.list ? p.list.some(n => same(n, name)) : true);

// The app writes these notes, so they are not in the review and not in the duplicates.
export const ofApp = (path, dirs) => !!dirs.notes && [JOURNAL, GUIDE_DIR].some(d => path.startsWith(`${dirs.notes}/${d}/`));

// files: paths in Projects, Areas, and Resources. dirs: the main folders. standard: the folder standard.
// linked: the names of the files that notes link to. They keep their names, because an AI tool outside the app does not correct links.
// Gives [{ path, folder, name, dir, why: [reasons], doubt, gap }]. gap: only AI or the person knows the place or the name.
export function tidy(files, { dirs, standard, linked = new Set() }) {
  const out = [], strange = new Map(), subjects = new Map(), taken = new Set(files.map(fold));
  const partAt = path => ['areas', 'resources', 'projects'].find(p => dirs[p] && path.startsWith(`${dirs[p]}/`));
  // The lines of the standard for a subject, or null when the standard does not have the subject.
  const linesOf = (part, subject) => {
    const key = `${part}/${subject}`, code = /^\d+(?=\s)/.exec(subject)?.[0];
    if (!subjects.has(key)) subjects.set(key, (standard.catalog || []).some(c => c.part === part && (code && c.dir.startsWith(`${code} `) || same(c.dir, subject))) ? linesFor(standard, part, subject) : null);
    return subjects.get(key);
  };
  const odd = (path, doubt, fixed) => { const key = fold(path); if (!strange.has(key)) strange.set(key, { path, folder: true, name: nameOf(path), dir: dirOf(path), why: [], doubt, fixed, n: 0 }); strange.get(key).n++; };
  for (const path of files) {
    const part = partAt(path), name = nameOf(path), ext = extOf(name);
    if (!part) continue;
    const [subject, ...rest] = path.slice(dirs[part].length + 1).split('/').slice(0, -1), row = { path, name, dir: dirOf(path), why: [], doubt: '' };
    if (!CODE.test(name)) {
      if (unclear(name)) { row.doubt = 'The name does not tell what the file is'; row.gap = true; }
      else if (!linked.has(fold(name)) && !linked.has(fold(stemOf(name)))) {
        const next = nameFor(name, '');
        // A difference in only the capital letters is not a problem.
        if (fold(next) !== fold(name) && stemOf(next) && extOf(next) === ext) { row.name = next; row.why.push('The name does not have the form of the standard.'); }
      }
    }
    if (path.split('/').length - 1 > LEVELS) row.doubt ||= `The file is in more than ${LEVELS} levels of folders`;
    if (!subject) { if (part !== 'projects') { row.doubt = `The file is directly in “${nameOf(dirs[part])}”, and not in a subject`; row.gap = true; } }
    else if (part !== 'projects') {
      const lines = linesOf(part, subject);
      if (!lines) odd(join(dirs[part], subject), 'The folder standard does not have this subject', true);
      else {
        if (lines.length && !rest.length) { row.doubt = `The file is directly in “${subject}”, and not in one of its folders`; row.gap = true; }
        else if (lines.length && !lines.some(l => fits(l[0], rest[0]))) odd(join(dirs[part], subject, rest[0]), `The folder standard does not have this folder in “${subject}”`);
        else {
          // The next level is a year, and the file name has one.
          const all = lines.filter(l => rest.every((n, i) => i >= l.length || fits(l[i], n))), next = all.length && all.every(l => l[rest.length]?.year), year = next && yearOf({ name });
          if (year) { row.dir = join(row.dir, year); row.why.push(`The standard has a folder for each year, and this file is from ${year}.`); }
        }
      }
    }
    if (row.name === name && row.dir === dirOf(path) && !row.doubt) continue;
    const to = fold(join(row.dir, row.name));
    if (to !== fold(path) && taken.has(to)) row.doubt ||= 'Another file has this name, so look in Duplicates first';
    taken.add(to);
    out.push(row);
  }
  for (const f of strange.values()) out.push({ ...f, why: [`It has ${f.n.toLocaleString('en')} ${f.n === 1 ? 'file' : 'files'}.`] });
  return out;
}

// The first words of a note, for its title.
const first = text => { const lines = text.replace(/^\ufeff?---\r?\n[\s\S]*?\r?\n---(\r?\n|$)/, '').split(/\r?\n/).map(l => l.trim()).filter(Boolean), head = lines.find(l => /^#{1,3}\s/.test(l)) || lines[0] || ''; return clean(head.replace(/^(#{1,6}|>|[-*+]( \[.\])?|\d+[.)])\s+/, '').replace(/!?\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`~=#^|[\]]+/g, ''), 60).split(/\s+/).slice(0, 8).join(' '); };
const NAMELESS = /^(untitled|new note|note|no title|page)?[\s_-]*\d*$/i, DAY = /^\d{4}-\d\d-\d\d$/;
// notes: [{ path, text, lost: [the links that lead to no file] }]. archiveFor(path) gives the place in the Archive.
export function tidyNotes(notes, { archiveFor }) {
  const out = [], taken = new Set(notes.map(n => fold(n.path)));
  for (const { path, text, lost } of notes) {
    const stem = stemOf(nameOf(path)), title = first(text), row = { path, name: nameOf(path), dir: dirOf(path), why: [], doubt: '', note: true };
    if (!text.replace(/^\ufeff?---\r?\n[\s\S]*?\r?\n---(\r?\n|$)/, '').trim()) { out.push({ ...row, dir: dirOf(archiveFor(path)), doubt: 'The note is empty. You can move it to the Archive' }); continue; }
    if (!DAY.test(stem) && (NAMELESS.test(stem) || unclear(nameOf(path)))) {
      if (title && !taken.has(fold(join(row.dir, `${title}.md`)))) out.push({ ...row, name: `${title}.md`, why: ['The new title is from the first line of the note.'] });
      else out.push({ ...row, doubt: 'The title does not tell what the note is' });
    }
    if (lost.length) out.push({ ...row, fixed: true, lost: true, doubt: `${lost.length === 1 ? 'One link leads' : `${lost.length} links lead`} to no file: ${lost.slice(0, 4).join(', ')}${lost.length > 4 ? ', and more' : ''}` });
  }
  return out;
}
