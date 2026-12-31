// The CV as one document: the sections in their sequence on a sheet, and the window to select them and to save a PDF.
import { $, el } from '../core/dom.js';
import { button, closable, trouble } from '../core/ui.js';
import { render } from '../library/js/markdown.js';
import { paper } from '../library/js/print.js';
import { filled, HEADER, sectionOf, sections, TYPES, typesOf } from './career.js';
// “Director (May 2025 – Present)”: the part in parentheses is a date when it has a year.
const DATED = /^(.*\S)\s*\(([^()]*\b\d{4}\b[^()]*)\)\s*$/;
const all = () => sections().filter(r => r.name !== HEADER);
// value: a type, or the titles of the sections with “ | ” between them. Gives the titles.
export const chosen = (value, list = all()) => TYPES.some(([id]) => id === value) ? list.filter(r => typesOf(r).includes(value)).map(r => sectionOf(r).title) : value.split(' | ').filter(Boolean);
export const nameOfPick = value => TYPES.find(([id]) => id === value)?.[1] || (value ? `Your selection of ${value.split(' | ').length} sections` : 'General');
const words = text => render(text, { link: t => el('span', '', t), picture: () => el('span') });

// The name comes from the first line of the note “Name and contact”. The other lines are the contact details.
export function sheet(titles) {
  const page = el('article', 'cv-sheet'), lines = (sections().find(r => r.name === HEADER)?.body || '').split('\n').map(l => l.replace(/^#+\s+|^[-*+]\s+/, '').trim()).filter(Boolean), head = el('header'), info = el('p');
  head.append(el('h1', '', lines[0] || 'Your name'));
  lines.slice(1).flatMap(l => l.split(' / ')).forEach((l, n) => { const s = el('span'); s.append(...words(l).flatMap(p => [...p.childNodes])); info.append(...n ? [el('i', '', '/')] : [], s); });
  if (lines.length > 1) head.append(info);
  page.append(head);
  let n = 0;
  for (const r of all()) {
    const { title } = sectionOf(r), body = r.body.trim();
    if (!titles.includes(title) || !filled(r)) continue;
    const part = el('section'), top = el('h2', '', title);
    top.prepend(el('i', '', String(++n).padStart(2, '0')));
    part.append(top, ...words(body));
    // An entry has its role, its dates at the right, and its place below.
    for (const h of part.querySelectorAll('[data-level]')) {
      const m = DATED.exec(h.textContent);
      if (!m) continue;
      h.className = 'cv-entry';
      h.replaceChildren(el('span', '', m[1]), el('time', '', m[2]));
      if (h.nextElementSibling?.localName === 'p') h.nextElementSibling.className = 'cv-place';
    }
    page.append(part);
  }
  return page;
}

let win, now;
function build() {
  win = el('dialog', 'dialog window');
  win.id = 'cv-window';
  win.setAttribute('aria-labelledby', 'cv-window-title');
  const bar = el('div', 'bar'), title = el('h2', '', 'Your CV'), shut = button('', 'x', ''), body = el('div', 'cv-body'), side = el('div', 'cv-side'), kinds = el('div', 'choices'), list = el('div', 'cv-list'), print = button('Save as PDF', 'download', 'solid'), view = el('div', 'cv-view');
  title.id = 'cv-window-title';
  shut.dataset.shut = '';
  shut.setAttribute('aria-label', 'Close');
  view.tabIndex = 0;
  print.id = 'cv-print';
  bar.append(title, shut);
  side.append(kinds, list, el('p', 'soft', 'In the print window, select “Save as PDF”.'), print);
  body.append(side, view);
  win.append(bar, body);
  document.body.append(win);
  closable(win);
  print.onclick = () => { const name = $('h1', view).textContent; paper(sheet(now.titles), `${name} - ${now.name}`, 'cv').catch(trouble); };
}
// value: the sections that are selected at the start. name: the end of the name of the PDF. keep(value) saves a new selection.
export function openCV({ value, name = 'CV', keep = () => {} }) {
  if (!win) build();
  now = { titles: chosen(value), name };
  const kinds = $('.choices', win), list = $('.cv-list', win);
  function draw() {
    kinds.replaceChildren(...TYPES.map(([id, text]) => { const b = button(text, '', ''); b.setAttribute('aria-pressed', value === id); b.onclick = () => set(id); return b; }));
    list.replaceChildren(...all().map(r => {
      const { title } = sectionOf(r), l = el('label', 'check'), i = Object.assign(el('input'), { type: 'checkbox', checked: now.titles.includes(title) });
      i.onchange = () => { const has = new Set(now.titles); if (i.checked) has.add(title); else has.delete(title); set(all().map(x => sectionOf(x).title).filter(t => has.has(t)).join(' | ')); };
      l.append(i, title, ...!filled(r) ? [el('small', '', 'Empty')] : []);
      return l;
    }));
    $('.cv-view', win).replaceChildren(sheet(now.titles));
  }
  function set(next) {
    const at = [...list.querySelectorAll('input')].indexOf(document.activeElement);
    value = next;
    now.titles = chosen(value);
    keep(value);
    draw();
    if (at >= 0) list.querySelectorAll('input')[at]?.focus();
  }
  draw();
  if (!win.open) win.showModal();
}
