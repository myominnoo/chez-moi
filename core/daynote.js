// The note of a day in the Journal. The app keeps the data of the day in this note, and nowhere else: a summary for the person,
// and one line with the exact data. Both are between two marks. All the other text in the note is from the person, and it stays.
export const START = '<!-- chez-moi:start', END = '<!-- chez-moi:end -->', DATA = '<!-- chez-moi:data ';
export const DAY = /^\d{4}-\d\d-\d\d$/;
const LINE = /^[ \t]*<!-- chez-moi:data\b[^\n]*(?:\n|$)/gm, MARK = /^chez-moi:/m, FRONT = /^\ufeff?---[ \t]*\n([\s\S]*?)(?:^|\n)---[ \t]*(?:\n|$)/;
export const unix = text => text.replace(/\r\n/g, '\n');
// The text without the line of the data, for a search, a preview, or the AI.
export const bare = text => text.includes(DATA) ? text.replace(LINE, '') : text;

/* The line of the data */
// JSON can have signs that end the comment, or that Obsidian reads as a link or a tag. As codes, they are only text.
const code = c => `\\u${c.charCodeAt().toString(16).padStart(4, '0')}`;
const encode = data => `${DATA}${JSON.stringify(data).replace(/"(?:[^"\\]|\\.)*"/g, t => t.replace(/[<>[\]#%`]|-(?=-)/g, code)).replace(/\[(?=\[)/g, '[ ')} -->`;
const isObject = x => !!x && typeof x === 'object' && !Array.isArray(x), rows = (x, ok) => x === undefined || Array.isArray(x) && x.every(ok);
const sound = d => isObject(d) && ['goals', 'sleep', 'diet', 'journal', 'sets', 'plan'].every(p => d[p] == null || isObject(d[p])) && rows(d.exercise, isObject)
  && rows(d.blocks, b => isObject(b) && typeof b.from === 'string') && rows(d.meals, m => isObject(m) && Array.isArray(m.items) && m.items.every(isObject));
// Gives { data }, { bad: true } for data that the app cannot read, or {} for a note without data.
export function decode(text) {
  const lines = [...new Set((unix(text).match(LINE) || []).map(l => l.trim()))];
  if (!lines.length) return {};
  if (lines.length > 1) return { bad: true };
  try {
    const data = JSON.parse(/^<!-- chez-moi:data (.*) -->$/.exec(lines[0])[1]);
    return sound(data) ? { data } : { bad: true };
  } catch { return { bad: true }; }
}

/* The part of the app */
const sign = t => { let h = 7; for (const c of t.trim()) h = (h * 31 + c.codePointAt(0)) >>> 0; return h.toString(36); };
// The property tells people, Obsidian, and other apps that this is a system file.
function marked(text) {
  const m = FRONT.exec(text);
  if (!m) return `---\nchez-moi: system\n---\n${text}`;
  return MARK.test(m[1]) ? text : text.replace(/^(\ufeff?---[ \t]*\n)/, '$1chez-moi: system\n');
}
// Puts the summary and the data in the text of a note. part: the summary.
export function merge(old, part, data) {
  let text = unix(old), i = text.indexOf(START);
  // If a different app removed the last mark, the part ends after the data, or after its first mark.
  if (i >= 0 && text.indexOf(END, i) < 0) {
    const at = text.indexOf(DATA, i), end = n => { const e = text.indexOf('\n', n); return e < 0 ? text.length : e; };
    text = at < 0 ? text.slice(0, i) + text.slice(Math.min(text.length, end(i) + 1)) : `${text.slice(0, end(at))}\n${END}${text.slice(end(at))}`;
  }
  text = text.replace(LINE, '');
  i = text.indexOf(START);
  const block = `${START} ${sign(part)} -->\n${part}\n\n${encode(data)}\n${END}`, j = text.indexOf(END, i);
  if (i < 0) text = text.trim() ? `${text.trimEnd()}\n\n${block}\n` : `${block}\n`;
  else {
    const close = text.indexOf('-->', i), was = text.slice(close + 3, j).trim(), after = text.slice(j + END.length);
    // If the person wrote in the part of the app, that text goes below it. Obsidian can correct a link there, and then the two are equal.
    const mine = was && was !== part && sign(was) !== text.slice(i + START.length, close).trim() ? `\n\n${was}` : '';
    text = text.slice(0, i) + block + mine + after;
  }
  text = marked(text);
  return old.includes('\r\n') ? text.replace(/\n/g, '\r\n') : text;
}
// The text without the data. The summary stays as usual text.
export const release = old => bare(unix(old)).split('\n').filter(l => !l.startsWith(START) && l !== END).join('\n').replace(/^chez-moi: system\n/m, '').replace(/^---\n---\n/, '');

// The place of the part in the text: [start, end], or null.
export function partAt(text) { const i = text.indexOf(START), j = text.indexOf(END, i); return i < 0 || j < 0 ? null : [i, j + END.length]; }
// True if a place in the text is in the part of the app.
export const inPart = (text, at) => { const p = partAt(text); return !!p && at > p[0] && at < p[1]; };
// The person writes in the note while the app writes the data. If each one changed only its own part, both changes stay.
// mine: the text of the person. base: the text that the person started from. now: the text in the file. Gives the new text, or null.
export function both(mine, base, now) {
  const [m, b, n] = [mine, base, now].map(t => { const p = partAt(t); return p && [t.slice(0, p[0]), t.slice(...p), t.slice(p[1])]; });
  return m && b && n && n[0] === b[0] && n[2] === b[2] && m[1] === b[1] ? m[0] + n[1] + m[2] : null;
}
