// The one rule for file names: "2024-03-15 Bank statement.pdf". Each AI gets the same text, and the app applies the rule again
// to each answer. Thus the names look the same with each AI. Nothing here touches the page or the files.
import { extOf, safeName } from '../core/disk.js';
import { isNote } from '../core/folders.js';

// The usual rules. The person can change them in the folder standard (js/standard.js).
export const USUAL = {
  form: '{Date} {Title}', date: 'YYYY-MM-DD', words: 8, letters: 80,
  rules: [
    'Write what the file is, in the language of the old name. Start with the subject.',
    'Use a capital letter only for the first word and for names, for example "Camera user guide".',
    'Keep the names of people and companies. Keep numbers that have a meaning, such as a year, a version, or an account.',
    'Do not copy a code that a computer made, such as "a81f3c02-en". Write what the file is.',
  ],
};
// The app can find these forms of a date in a name again.
export const DATES = ['YYYY-MM-DD', 'YYYY_MM_DD', 'YYYY.MM.DD', 'YYYYMMDD', 'YYYY-MM'];
let use = USUAL;
// Uses the rules from the file. A value that is not possible gets the usual one.
export function useNames({ form, date, words, letters, rules } = {}) {
  const parts = String(form ?? '').split(/\{(?:date|title)\}/i), one = re => (String(form ?? '').match(re) || []).length, within = (n, low, high, usual) => Number.isInteger(+n) && n >= low && n <= high ? +n : usual;
  use = {
    form: one(/\{title\}/gi) === 1 && one(/\{date\}/gi) < 2 && parts.every(p => /^[\s_.,–-]{0,3}$/.test(p)) ? form : USUAL.form,
    date: DATES.find(d => d === String(date ?? '').toUpperCase()) || USUAL.date,
    words: within(words, 3, 15, USUAL.words), letters: within(letters, 20, 85, USUAL.letters),
    rules: rules?.length ? rules.slice(0, 15).map(r => r.slice(0, 300)) : USUAL.rules,
  };
}
// The part of the instructions for the AI. The app needs the last two lines, so the file does not have them.
export const naming = () => `Rules for "title":
${[...use.rules, `Use 2 to ${use.words} words.`, 'Do not write the date, the file type, "_", or words such as "copy" and "download". The app adds the date.'].map(r => `- ${r}`).join('\n')}`;
// found: "2024-03-15", or "2024-03" without a day.
function build(found, words) {
  const [y, m, d] = found?.split('-') || [], day = !y ? '' : d ? use.date.replace('YYYY', y).replace('MM', m).replace('DD', d) : `${y}-${m}`;
  // Without a date or a title, the sign between them goes too.
  return day && words ? use.form.replace(/\{(date|title)\}/gi, (_, k) => k.toLowerCase() === 'date' ? day : words) : words || day;
}

// One part of a path. A name from AI or from a field cannot leave its folder or hide a file.
export const clean = (text, max = 100) => safeName(String(text ?? '').normalize('NFC'), max, '\\u007f\\u200b-\\u200f\\u202a-\\u202e\\u2066-\\u2069').trim();
// A path of folders. Each part gets the same rules.
export const deep = text => String(text ?? '').split('/').map(t => clean(t, 60)).filter(Boolean).slice(0, 5).join('/');
// The new name always keeps the type of the file.
export function rename(old, wanted) {
  const ext = extOf(old);
  let stem = String(wanted ?? '');
  if (ext && stem.toLowerCase().endsWith(ext.toLowerCase())) stem = stem.slice(0, -ext.length);
  stem = clean(stem);
  return stem ? stem + ext : old;
}

// The app writes the date, and it uses only a date that the old name or the description has.
const DATE = /(?<!\d)((?:19|20)\d\d)([-_. ]?)(0[1-9]|1[0-2])\2(0[1-9]|[12]\d|3[01])(?!\d)/, MONTH = /(?<!\d)((?:19|20)\d\d)[-_.](0[1-9]|1[0-2])(?![-_.]?\d)/;
const dateIn = text => { const m = text.match(DATE) || text.match(MONTH); return m ? { text: m[0], date: [m[1], ...m.length > 3 ? [m[3], m[4]] : [m[2]]].join('-') } : null; };
const tidy = text => text.replace(/_+/g, ' ').replace(/^[\s,.–-]+|[\s,–-]+$/g, '').replace(/\s+/g, ' ');
const parts = text => text.split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean), digits = text => text.match(/\d+/g) || [];
// A code from a computer: a UUID, or 8 or more characters of a hash with letters and digits.
const CODE = /(?<![\p{L}\p{N}])(?:[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}|(?=[a-f]*\d)(?=\d*[a-f])[\da-f]{8,})(?![\p{L}\p{N}])/giu;
// Names from a camera or a scanner say nothing.
const EMPTY = /^\d{3}apple$|^(img|dsc[a-z]?|pxl|scan(ned)?|image|photo|screenshot|document|untitled|new folder|untitled folder|download)[\s_-]*[\d\s_()-]*$/i;
const LANGUAGE = /^(EN|FR|DE|ES|IT|NO|SV|DA|NL|PT)$/;
const UNKNOWN = /\b(unknown|unclear|not known|unidentified)\b/i;
// A word has 3 Latin letters at its start, or a letter of a different script.
const NOISE = /^(main|file|copy|download|image|photo|scan(ned)?|document|page|untitled|unnamed|export|attachment)\d*$/i;
const isWord = w => !NOISE.test(w) && /^(?:\p{Script=Latin}{3}|(?!\p{Script=Latin})\p{L})/u.test(w);
const says = text => !EMPTY.test(text) && parts(text.replace(CODE, ' ')).some(isWord);
// The words of an old name, without a code, the number of a copy, and the lines between the words of a web address.
function plain(text) {
  let out = tidy(text).replace(/(\s+copy(\s+\d+)?|\s*\(\d\))$/i, '');
  if (!/\s/.test(out) && /\p{L}-\p{L}.*-|-.*\p{L}-\p{L}/u.test(out) && !/\d-\d/.test(out)) out = out.replace(/-/g, ' ');
  const bare = tidy(out.replace(CODE, ' '));
  return says(bare) ? bare : out || text;
}
// AI models use capital letters in different ways. A word that the text also has in small letters is not a name, so it gets
// small letters. A word with a capital letter in the words of the person stays.
function oneCase(words, text, own) {
  const small = new Set(parts(text).filter(w => /^\p{Ll}/u.test(w))), mixed = parts(own).slice(1).some(w => /^\p{Ll}/u.test(w)), kept = new Set(mixed ? parts(own) : []);
  return words.replace(/(?<=[\s(])\p{Lu}\p{Ll}+(?![\p{L}\p{M}\p{N}])/gu, w => small.has(w.toLowerCase()) && !kept.has(w) ? w.toLowerCase() : w);
}
const short = text => text.length <= use.letters ? text : text.slice(0, use.letters + 1).replace(/\s+\S*$/, '').slice(0, use.letters);
// A small model can write a sentence. The title has its first words.
const brief = text => { const w = text.replace(/\.\s+/g, ' ').split(' '); return w.length <= use.words ? w.join(' ') : w.slice(0, use.words).join(' ').replace(/(\s+(a|an|the|of|and|or|for|in|on|to|with|by|from))+$/i, '').replace(/[,;(–-]+$/, ''); };
// True when the name of the file does not say what it is, so only the text or a description can give a title.
export const unclear = (old, folder = false) => !says(tidy(old.slice(0, old.length - (folder ? 0 : extOf(old).length)).replace(DATE, ' ')));

// title and what: the answer of the AI. about: the description. start: the text of the first pages.
export function nameFor(old, title, { folder = false, about = '', start = '', what = '' } = {}) {
  // Obsidian finds a note by its name.
  if (!folder && isNote(old)) return old;
  const ext = folder ? '' : extOf(old), stem = old.slice(0, old.length - ext.length), found = dateIn(stem) || dateIn(about), rest = plain(found ? stem.replace(found.text, ' ') : stem);
  const read = text => {
    // The words after a colon are a subtitle.
    const head = String(text ?? '').split(/:\s/)[0];
    let t = clean(head.trim().split(/\s+/).length > 2 ? head : text);
    if (ext && t.toLowerCase().endsWith(ext.toLowerCase())) t = t.slice(0, -ext.length);
    const again = dateIn(t);
    return tidy((again ? t.replace(again.text, ' ') : t).replace(CODE, ' '));
  };
  const proof = about || start, known = digits(`${rest} ${about} ${start}`).map(Number), real = n => known.includes(+n);
  let words = brief(read(title));
  if (proof && !says(rest)) {
    // The old name says nothing. Without a good title, the short description of the AI is the title.
    const good = t => says(t) && !UNKNOWN.test(t);
    if (!good(words)) words = brief(read(what).replace(/^(an?|the)\s+/i, ''));
    // A number that is not in the text is made up.
    words = good(words) ? tidy(words.split(' ').filter(w => digits(w).every(real)).join(' ')) : '';
  } else {
    // A number of the old name that the title does not have goes to its end, for example an account or a version.
    if (!says(rest) && digits(rest).length) words = '';
    else if (/\p{L}/u.test(words)) for (const w of rest.split(' ')) { const have = digits(words).map(Number); if (digits(w).some(n => !have.includes(+n))) words += ` ${w}`; }
    // A title that invents a number, or loses a word with a capital letter, is not safe. Then the old words stay.
    const kept = parts(words.toLowerCase()), have = digits(words).map(Number);
    const lost = parts(rest).slice(1).some(w => /^\p{Lu}/u.test(w) && !LANGUAGE.test(w) && !kept.includes(w.toLowerCase()));
    if (lost || !have.every(real)) words = '';
  }
  words = /\p{L}/u.test(words) ? short(oneCase(words, `${about} ${start}`, `${about} ${says(rest) ? rest : ''}`)) : rest;
  // A name such as "iPhone" keeps its small letter.
  words = words.replace(/^\p{Ll}(?!\p{Lu})/u, c => c.toUpperCase());
  const name = build(found?.date, words);
  return folder ? clean(name) || old : rename(old, name);
}
