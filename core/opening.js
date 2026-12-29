// The text at the start of a file, for the AI: the first pages of a PDF or an EPUB, or the start of a text file.
import { extOf } from './disk.js';
const TEXT = /^\.(txt|md|markdown|csv|tsv|json|rtf|html?|log|tex)$/i, BOOK = /^\.(pdf|epub)$/i;
export const readable = name => TEXT.test(extOf(name)) || BOOK.test(extOf(name));
// A PDF of scanned pages has no text. Then this gives ''.
export async function opening(file, name = file.name, most = 1200, parts = 12) {
  if (TEXT.test(extOf(name))) return (await file.slice(0, most * 4).text()).replace(/\s+/g, ' ').trim().slice(0, most);
  if (!BOOK.test(extOf(name))) return '';
  // The PDF reader is large, so the app loads it only when it is necessary.
  const { openBook } = await import('../library/js/book.js'), b = await openBook(file, { name });
  let text = '';
  try {
    for (let i = 0; i < Math.min(b.spine.length, parts) && text.length < most; i++) text += `${(await b.text(i)).replace(/\s+/g, ' ').trim()}\n`;
  } finally { b.close(); }
  return text.slice(0, most).trim();
}
