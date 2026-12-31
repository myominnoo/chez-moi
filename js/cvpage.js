// The view CV of the page Career: one note for each section, in the sequence of the CV. The same sections are the facts for the AI.
import { toast } from '../lib/shared-ui/js/index.js';
import { dirOf, fold, join } from '../core/disk.js';
import { count, el } from '../core/dom.js';
import { button, closable, once, trouble } from '../core/ui.js';
import { FACTS } from '../core/written.js';
import { FACTS_TEXT, factsNote, filled, HEADER, isSection, makeCV, numbered, sectionOf, sections, store, TYPES, typesOf } from './career.js';
import { readCV } from './cvread.js';
import { chosen, nameOfPick, openCV } from './cv.js';
import { desk } from './desk.js';

/* The part of an application */
export const cvPart = el('section', 'desk-part');
const told = el('p'), pick = button('Select and save as PDF', 'file-text'), top = el('div', 'bar');
cvPart.id = 'job-cv';
top.append(el('h3', '', 'CV for this job'), pick);
cvPart.append(top, told);
cvPart.draw = (c, page) => {
  cvPart.hidden = !c.r.job || !sections().length;
  if (cvPart.hidden) return;
  const value = c.r.cv || 'general';
  told.textContent = `${nameOfPick(value)}: ${chosen(value).join(', ') || 'no sections'}.`;
  pick.onclick = () => openCV({ value, name: c.r.short || 'CV', keep(v) { if (page.now !== c) return; c.r.cv = v; page.facts(); page.touch(); } });
};

/* The import of a PDF */
// Shows the sections of a PDF, so that the person can examine and correct them. Gives the parts to save, or null.
let win;
function examine(parts) {
  if (!win) {
    win = el('dialog', 'dialog window');
    win.id = 'cv-read';
    win.setAttribute('aria-labelledby', 'cv-read-title');
    document.body.append(win);
  }
  const bar = el('div', 'bar'), title = el('h2', '', 'Examine the sections'), shut = button('', 'x', ''), body = el('div', 'cv-parts'), ends = el('div', 'ends'), save = button('Save the sections', 'check', 'solid');
  title.id = 'cv-read-title';
  shut.dataset.shut = '';
  shut.setAttribute('aria-label', 'Close');
  bar.append(title, shut);
  body.append(el('p', 'soft', 'The app read this text from the PDF. Some words, dates, and lists can be incorrect, so read each section and correct it. Nothing is saved now.'));
  const rows = parts.map(p => {
    const name = p.title || sectionOf({ name: HEADER }).title, own = sections().find(r => fold(sectionOf(r).title) === fold(name)), used = own && filled(own) && !/^# Your name/.test(own.body), head = el('label', 'check'), i = Object.assign(el('input'), { type: 'checkbox', checked: !used }), box = Object.assign(el('textarea'), { value: p.body, spellcheck: true });
    box.setAttribute('aria-label', name);
    head.append(i, el('b', '', name), ...used ? [el('small', '', 'You have a text. If you select this section, your text goes to the Archive.')] : []);
    body.append(head, box);
    return { title: p.title, own, used, i, box };
  });
  ends.append(save);
  win.replaceChildren(bar, body, ends);
  closable(win);
  return new Promise(done => {
    let out = null;
    win.onclose = () => done(out);
    save.onclick = () => { out = rows.filter(r => r.i.checked).map(r => ({ title: r.title, own: r.own, used: r.used, body: r.box.value.trim() })); win.close(); };
    win.showModal();
  });
}
// Asks for a PDF, and puts its sections in the notes.
export async function importCV(file) {
  const got = await examine(await readCV(file));
  if (!got?.length) return;
  const have = new Map(got.map(p => [p.title, p.body]));
  for (const p of got) if (p.own) {
    if (p.used) await store.spare(`${sectionOf(p.own).title} (before the import)`, p.own.text);
    await store.save(p.own.path, { ...p.own, body: p.body }, p.own.text);
  }
  await makeCV(have);
  toast(`${count(got.length, 'section is', 'sections are')} in your CV.`);
}
function askPDF() {
  const i = Object.assign(el('input'), { type: 'file', accept: '.pdf,application/pdf' });
  i.onchange = () => { if (i.files[0]) importCV(i.files[0]).catch(trouble); };
  i.click();
}

/* The sections */
const make = button('Make the sections', 'file-plus', 'solid'), bring = button('Import a PDF', 'folder-down'), more = button('Import a PDF', 'folder-down'), full = button('Preview and PDF', 'file-text', 'solid'), up = button('', 'arrow-up'), down = button('', 'arrow-up'), kinds = el('div', 'choices');
full.id = 'cv-open';
for (const [b, text] of [[up, 'Move this section up'], [down, 'Move this section down']]) { b.title = text; b.setAttribute('aria-label', text); }
down.classList.add('flip');
kinds.id = 'cv-types';
kinds.setAttribute('role', 'group');
kinds.setAttribute('aria-label', 'This section shows in');
const isHead = r => r.name === HEADER, isFacts = r => r.path === factsNote()?.path;

// part: { shown(), reveal() } from the page Career.
export function cvDesk(part) {
  const writeFacts = once(async () => page.open(factsNote() || await store.add({ name: FACTS, body: FACTS_TEXT, job: false, cv: '' })));
  const page = desk({
    id: 'cv', page: 'career-cv', one: 'section', many: 'sections', title: 'CV', text: 'Text of the section', hint: 'Write here.', start: {}, part, folders: null,
    store: { ...store, list: () => [...sections(), ...factsNote() ? [factsNote()] : []] },
    empty: { head: 'You have no CV yet', text: 'The app makes one note for each section. Write each fact one time. Then select the sections for each application.', buttons: [make, bring] },
    acts: [full, more], facts: [kinds, up, down],
    titled: r => sectionOf(r).title,
    stem: (c, text) => c.path && isSection(c) && !isHead(c) ? numbered(sectionOf(c).n || 1, text.trim()) : c.name,
    async make() {
      if (!sections().length) await makeCV();
      return store.add({ dir: 'CV', name: numbered(Math.max(0, ...sections().map(r => sectionOf(r).n || 0)) + 1, 'New section'), body: '- ', job: false, cv: 'academic' });
    },
    groups: (hits, whole) => [['Sections', hits.filter(r => !isFacts(r))], ['Only for the AI', hits.filter(isFacts).length || !whole || !sections().length ? hits.filter(isFacts) : [{ name: FACTS, make: writeFacts }]]],
    row(r) { const { n, title } = sectionOf(r); return [...n ? [el('i', '', String(n).padStart(2, '0'))] : [], el('span', '', title)]; },
    fill(c, r) { c.r.job = false; c.r.cv = r.cv; },
    now: () => ({}),
    draw(c) {
      const section = isSection(c) && !isHead(c), list = sections().filter(r => !isHead(r)), at = list.findIndex(r => r.path === c.path), mine = typesOf(c.r);
      kinds.hidden = up.hidden = down.hidden = !section;
      up.disabled = at <= 0;
      down.disabled = at === list.length - 1;
      document.getElementById('cv-name').readOnly = !section;
      full.hidden = !sections().length;
      kinds.replaceChildren(...TYPES.map(([id, name]) => {
        const b = button(name, '', ''), on = mine.includes(id);
        b.setAttribute('aria-pressed', on);
        b.title = on ? `The ${name.toLowerCase()} CV has this section` : `The ${name.toLowerCase()} CV does not have this section`;
        b.onclick = () => { c.r.cv = TYPES.map(([t]) => t).filter(t => t === id ? !on : mine.includes(t)).join(', ') || 'none'; page.facts(); page.touch(); };
        return b;
      }));
    },
  });
  // Changes the sequence. The numbers in the names follow it.
  const shift = by => once(async () => {
    const c = page.now;
    if (!await page.flush()) return;
    const list = sections().filter(r => !isHead(r)), at = list.findIndex(r => r.path === c.path), [one] = list.splice(at, 1);
    list.splice(at + by, 0, one);
    for (const [i, r] of list.entries()) {
      const name = numbered(i + 1, sectionOf(r).title);
      if (name === r.name) continue;
      const next = await store.move(r.path, join(dirOf(r.path), `${name}.md`));
      if (r === one) await page.open(next);
    }
  });
  up.onclick = shift(-1);
  down.onclick = shift(1);
  full.onclick = () => page.flush().then(() => openCV({ value: 'academic' }));
  bring.onclick = more.onclick = askPDF;
  make.onclick = once(async () => { await makeCV(); toast('The sections are in 04 Notes › Career › CV.'); page.draw(); });
  return page;
}
