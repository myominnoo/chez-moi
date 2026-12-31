// Prints a note, or saves it as a PDF, on a page with the name and the colors of Chez Moi.
// The browser makes the PDF: in its print window, a person selects "Save as PDF". The page is always light, so it needs less ink.
import { el } from '../../core/dom.js';
const MOST = 2500;
let sheet = null, name = '';
const clear = () => { sheet?.remove(); sheet = null; document.documentElement.classList.remove('prints'); if (name) document.title = name; name = ''; };
addEventListener('afterprint', clear);

// parts: the elements of the note. place: the folder of the note. changed: a date.
export async function printNote({ title, place, changed, parts }) {
  const sheet = el('article');
  const head = el('header'), brand = el('div', 'print-brand'), logo = el('img'), word = el('span', 'mark', 'Chez '), facts = el('p'), body = el('div', 'print-body');
  logo.src = new URL('../../icons/icon.svg', import.meta.url);
  logo.alt = '';
  word.append(el('b', '', 'Moi'));
  brand.append(logo, word);
  const day = changed && new Date(changed).toLocaleDateString([], { dateStyle: 'long' });
  facts.textContent = [place.split('/').join(' › '), day].filter(Boolean).join('  ·  ');
  head.append(brand, facts);
  body.append(...parts);
  // Many notes start with their title. The page shows it only one time.
  const first = body.querySelector(':scope>:is(h1,h2,[data-level])');
  if (first && first === body.firstElementChild && first.textContent.trim().toLowerCase() === title.trim().toLowerCase()) first.remove();
  sheet.append(head, el('h1', 'print-title', title), body);
  await paper(sheet, title, 'note');
}
// Prints one element. title: the name of the PDF. kind: the class for the style.
export async function paper(page, title, kind) {
  clear();
  sheet = page;
  sheet.id = 'print';
  sheet.classList.add(`print-${kind}`);
  document.body.append(sheet);
  // A link to a web page shows its address, because nobody can click on paper. A PDF keeps the link.
  for (const a of sheet.querySelectorAll('a[href^=http]')) if (a.textContent.trim() !== a.href) a.dataset.url = a.href.replace(/^https?:\/\/(www\.)?|\/$/g, '');
  // A picture that does not load must not stop the print.
  await Promise.race([Promise.all([document.fonts.ready, ...[...sheet.querySelectorAll('img')].map(i => i.decode().catch(() => {}))]), new Promise(r => setTimeout(r, MOST))]);
  // The PDF gets the title of the note as its name.
  name = document.title;
  document.title = title;
  document.documentElement.classList.add('prints');
  print();
}
