// Reads the sections of a CV from the text of a PDF. A PDF has no headings and no lists, only pieces of text at positions. Thus the result can
// have errors, and the person examines it before the app saves it (js/cvpage.js).
import { fold } from '../core/disk.js';
import { SECTIONS } from './career.js';
const MOST = 40, YEAR = /\b(19|20)\d\d\b/, DOT = /^[•▪■●○◦‣·–—*-]\s+/, PAGE = /^(page\s+)?\d+(\s*(\/|of)\s*\d+)?$/i, INDENT = 5;
// Different names of the usual sections.
const ALSO = { 'Profile': 'summary|professional summary|about|about me|personal statement|objective', 'Work experience': 'experience|professional experience|employment|employment history|work history|professional appointments', 'Education': 'education and training|academic background', 'Research funding': 'grants|funding|grants and funding|research grants', 'Awards and scholarships': 'awards|honours|honors|honours and awards|honors and awards|awards and honours|awards and honors|scholarships', 'Peer-reviewed publications': 'publications|journal articles|selected publications', 'Books, chapters and reports': 'books|reports|book chapters', 'Data science products': 'software|projects', 'Presentations': 'conference presentations|talks|invited talks', 'Supervision, teaching and mentorship': 'teaching|teaching experience|supervision|mentorship|teaching and supervision', 'Editorial and professional service': 'service|professional service|memberships|professional memberships|volunteer experience|volunteering', 'Training and certificates': 'certificates|certifications|training|licenses and certifications|courses', 'Skills': 'technical skills|key skills|core skills|skills and tools', 'Languages': 'language skills', 'Research interests': 'interests' };
const plain = t => fold(t).replace(/&/g, 'and').replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), KNOWN = new Map(SECTIONS.flatMap(([name]) => [name, ...(ALSO[name] || '').split('|')].filter(Boolean).map(t => [plain(t), name])));
const PRIVATE = /^(referees?|references?)$/;
const capital = t => t === t.toUpperCase() && /\p{L}{3}/u.test(t) ? t.toLowerCase().replace(/(^|[\s(–-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()) : t;

// The lines of one page from the top to the bottom: { text, x, right, size, date, fresh }.
export function linesOf(items) {
  const rows = [], starts = [];
  for (const t of items) {
    if (t.str === undefined) continue;
    const size = Math.hypot(t.transform[2], t.transform[3]) || t.height, x = t.transform[4], y = t.transform[5];
    // Some programs mark the start of a paragraph with an empty piece.
    if (!t.str.trim()) { if (!t.str && t.hasEOL) starts.push({ x, y }); continue; }
    const row = rows.findLast(r => Math.abs(r.y - y) < .45 * Math.max(r.size, size));
    if (row) { row.parts.push({ x, right: x + t.width, text: t.str, size }); row.size = Math.max(row.size, size); } else rows.push({ y, size, parts: [{ x, right: x + t.width, text: t.str, size }] });
  }
  return rows.sort((a, b) => b.y - a.y).map(r => {
    const parts = r.parts.sort((a, b) => a.x - b.x), out = { text: '', date: '', x: parts[0].x, right: parts.at(-1).right, y: r.y, size: r.size, fresh: starts.some(s => Math.abs(s.y - r.y) < 1 && Math.abs(s.x - parts[0].x) < 2) };
    let far = parts.findLastIndex((p, i) => i && p.x - parts[i - 1].right > 3 * r.size);
    if (far > 0 && !YEAR.test(parts.slice(far).map(p => p.text).join(' '))) far = -1;
    // The distance tells where a word ends. The spaces in the file are not always correct.
    const join = list => list.reduce((t, p, i) => t + (i && p.x - list[i - 1].right > .14 * p.size && !/\s$/.test(t) && !/^\s/.test(p.text) ? ' ' : '') + p.text, '').replace(/ʼ/g, '’').replace(/[\ufb00-\ufb06]/g, c => c.normalize('NFKC')).replace(/\s+/g, ' ').trim();
    if (far > 0) { out.text = join(parts.slice(0, far)); out.date = capital(join(parts.slice(far))); out.right = parts[far - 1].right; } else out.text = join(parts);
    return out;
  }).filter(l => !PAGE.test(l.text));
}
// pages: the lines of each page. Gives [{ title, body }]. The part with the title '' has the name and the contact details.
export function sectionsFrom(pages) {
  const lines = pages.flat(), out = [{ title: '', body: [] }];
  if (!lines.length) return [];
  const left = Math.min(...lines.map(l => l.x)), right = Math.max(...lines.map(l => l.right));
  let before = null, off = false;
  for (const l of lines) {
    const bare = l.text.replace(/^\d{1,2}[.)]?\s+/, ''), name = KNOWN.get(plain(bare)), number = bare !== l.text && bare === bare.toUpperCase() && bare.length < 60 && !l.date;
    if (!l.date && (name || PRIVATE.test(plain(bare)) || number)) {
      // The app does not read the referees, because their details are private.
      off = PRIVATE.test(plain(bare));
      before = null;
      if (!off) out.push({ title: name || capital(bare)[0].toUpperCase() + capital(bare).slice(1).toLowerCase(), body: [] });
      continue;
    }
    if (off) continue;
    const body = out.at(-1).body, dot = DOT.test(l.text), deep = l.x > left + INDENT, words = l.text.replace(DOT, '');
    if (l.date) { body.push('', `### ${words} (${l.date})`); before = null; continue; }
    const item = dot || deep, goes = before && !dot && !l.fresh && before.right > right - .16 * (right - left) && Math.abs(l.x - before.x) < 4 * INDENT;
    if (goes) body[body.length - 1] += /\p{L}-$/u.test(before.text) ? words : ` ${words}`;
    else {
      if (item && body.length && !body.at(-1).startsWith('- ')) body.push('');
      body.push(item ? `- ${words}` : words);
    }
    before = l;
  }
  const [top, ...rest] = out;
  // Two parts with an equal title become one.
  const by = new Map();
  for (const { title, body } of rest) by.set(title, [by.get(title), body.join('\n').trim()].filter(Boolean).join('\n\n'));
  const first = top.body.filter(Boolean);
  return [{ title: '', body: first.length ? `# ${first[0].replace(/^#+\s*|^- /g, '')}\n\n${first.slice(1).map(l => l.replace(/^- /, '')).join('\n')}`.trim() : '' }, ...[...by].map(([title, body]) => ({ title, body }))].filter(p => p.body);
}
export async function readCV(file) {
  const { Pdf } = await import('../library/js/pdf.js'), book = await Pdf.open(file, file.name), pages = [];
  try {
    for (let n = 1; n <= Math.min(MOST, book.doc.numPages); n++) pages.push(linesOf((await (await book.doc.getPage(n)).getTextContent()).items));
  } finally { book.close(); }
  const parts = sectionsFrom(pages);
  if (!parts.length) throw new Error('This PDF has no text that the app can read. It is possibly a scan.');
  if (parts.length === 1 && !parts[0].title) throw new Error('The app did not find the sections of a CV in this PDF.');
  return parts;
}
