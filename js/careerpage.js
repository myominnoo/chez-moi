// The page Career (js/desk.js): the applications with their status, dates, and documents, the career facts, and the drafts from the AI.
import { toast } from '../lib/shared-ui/js/index.js';
import { label } from '../core/ai.js';
import { count, el } from '../core/dom.js';
import { day, step, wording } from '../core/streak.js';
import { button, copier, once, trouble } from '../core/ui.js';
import { render } from '../library/js/markdown.js';
import { ai } from './ai.js';
import { addDocuments, coming, DATES, documents, draft, ended, FACTS_TEXT, factsNote, JOB_TEXT, partsOf, permitCareer, placeOf, STATES, store } from './career.js';
import { desk, openFile } from './desk.js';
import { home } from './home.js';
import { FACTS } from '../core/written.js';
const short = wording({ weekday: 'short', month: 'short', day: 'numeric' });
let rescan = async () => {}, job = null, result = null;
const when = k => k === day() ? 'today' : k === step(day(), 1) ? 'tomorrow' : short(k);
const named = (e, id) => Object.assign(e, { id });

/* The status and the dates */
const status = named(el('div', 'choices'), 'job-status'), dates = named(el('div', 'job-dates'), 'job-dates');
status.setAttribute('role', 'group');
status.setAttribute('aria-label', 'Status');
status.append(...STATES.map(([id, name]) => {
  const b = button(name, '', '');
  b.dataset.status = id;
  b.onclick = () => {
    const { r } = page.now;
    r.status = id;
    if (id === 'applied') r.applied ||= day();
    page.facts();
    page.touch();
  };
  return b;
}));
const fields = DATES.map(([id, name]) => {
  const l = el('label', '', name), i = Object.assign(el('input'), { type: 'date', max: '9999-12-31' });
  i.onchange = () => { page.now.r[id] = i.value; page.touch(); };
  l.append(i);
  dates.append(l);
  return [id, i];
});

/* The documents */
const files = named(el('section', 'desk-part'), 'job-files'), filesHead = el('h3'), plus = button('Add files', 'plus'), rows = el('ul'), place = el('p', 'soft'), bar = el('div', 'bar');
bar.append(filesHead, plus);
files.append(bar, rows, place);
// Asks for files and gives them. Closing the window gives nothing.
const pick = many => new Promise(done => {
  const i = Object.assign(el('input'), { type: 'file', multiple: many });
  i.onchange = () => done([...i.files]);
  i.oncancel = () => done([]);
  i.click();
});
export const putDocuments = once(async (list, instead) => {
  const c = page.now;
  if (!list.length) return;
  // The note keeps the folder, so a new name of the application does not lose the documents.
  const dir = placeOf({ ...c.r, name: c.name });
  if (c.r.job && c.r.documents !== dir) { c.r.documents = dir; page.touch(); }
  if (!await page.flush()) return;
  const got = await addDocuments({ ...c.r, name: c.name }, list, instead).finally(rescan);
  toast(instead ? `The new version of “${instead.name}” is in its place. The old one is in the Archive.` : `${count(got.n, 'file is', 'files are')} in ${dir.split('/').join(' › ')}.`, { label: 'Undo', run: once(async () => { await got.undo(); await rescan(); toast('The change is undone. The copies are in the Inbox.'); }) });
});
plus.onclick = () => pick(true).then(l => putDocuments(l)).catch(trouble);
let seen = {};
function drawFiles(c) {
  files.hidden = !c.r.job && !isFacts(c);
  if (files.hidden) return;
  // Each key that the person presses comes here. The documents change only with a scan, a different note, or a new name.
  const key = `${c.path}|${c.name}|${c.r.documents}`;
  if (seen.files === home.files && seen.key === key) return;
  seen = { files: home.files, key };
  const r = { ...c.r, name: c.name }, list = documents(r), dir = placeOf(r);
  filesHead.textContent = c.r.job ? 'Documents' : 'CV and letters';
  place.textContent = `${list.length ? 'These files are' : 'The files go'} in ${dir.split('/').join(' › ')}.`;
  rows.replaceChildren(...list.map(d => {
    const li = el('li'), open = button(d.name, 'file-text', ''), next = button('New version', 'refresh-cw');
    open.title = 'Show in Folders';
    open.onclick = () => page.flush().then(() => openFile(d.path)).catch(trouble);
    next.setAttribute('aria-label', `New version of ${d.name}`);
    next.onclick = () => pick(false).then(l => putDocuments(l, d)).catch(trouble);
    li.append(open, next);
    if (d.old.length) {
      const more = el('details'), ul = el('ul');
      more.append(el('summary', '', count(d.old.length, 'earlier version')), ul);
      ul.append(...d.old.map(p => { const x = el('li'), b = button(p.split('/').pop(), 'archive', ''); b.onclick = () => page.flush().then(() => openFile(p)).catch(trouble); x.append(b); return x; }));
      li.append(more);
    }
    return li;
  }));
}

/* The AI */
const helper = named(el('section', 'desk-part'), 'job-ai'), acts = el('div', 'desk-acts'), said = named(el('div'), 'job-draft'), note = named(el('p', 'soft'), 'job-ai-note');
note.setAttribute('role', 'status');
helper.append(el('h3', '', 'Help from AI'), acts, note, said);
const NAMES = { compare: ['Compare with my facts', 'list-checks', 'Comparison for'], letter: ['Draft a letter', 'pencil', 'Letter for'], cv: ['Draft a CV', 'file-text', 'CV for'], general: ['Draft a general CV', 'file-text', 'General CV'] };
const asks = Object.fromEntries(Object.entries(NAMES).map(([task, [name, sign]]) => { const b = button(name, sign); b.dataset.task = task; b.onclick = () => run(task).catch(trouble); acts.append(b); return [task, b]; }));
const stop = button('Stop', 'square');
stop.onclick = () => job?.abort();
acts.append(stop);
async function run(task) {
  const m = ai.model, c = page.now;
  if (!factsNote()) return void toast('Write your career facts first. The AI uses only these facts.', { label: 'Write them', run: writeFacts });
  if (!await permitCareer(m) || page.now !== c || !await page.flush()) return;
  const mine = job = new AbortController();
  result = null;
  page.facts();
  try {
    const got = await draft(m, task, { name: c.name, body: page.text() }, mine.signal);
    if (job === mine) result = { ...got, task, by: label(m), name: c.r.job ? `${NAMES[task][2]} ${c.name}` : NAMES[task][2] };
  } catch (e) { trouble(e); } finally { if (job === mine) { job = null; page.facts(); } }
}
function drawHelp(c, body) {
  const m = ai.model, facts = isFacts(c);
  helper.hidden = !c.r.job && !facts;
  if (helper.hidden) return;
  for (const [task, b] of Object.entries(asks)) { b.hidden = !!job || !m || (task === 'general') !== facts; b.disabled = !body; }
  stop.hidden = !job;
  note.textContent = job ? `${label(m)} writes…` : !m ? 'Select an AI in Settings to compare a job, or to draft a letter or a CV.' : facts ? 'The AI does not get the parts “Referees” and “Open questions”.' : result ? `${result.by} wrote this draft. Read all of it before you use it, because the AI can be wrong.` : 'Put the text of the job in “Job description” first. The AI uses only your career facts.';
  if (said.draft === result) return;
  said.draft = result;
  said.replaceChildren();
  if (!result) return;
  const { text, odd, cut, name } = result, row = el('div', 'desk-acts'), save = button('Save as a note', 'file-plus', 'solid'), shut = button('Close', 'x'), sheet = el('div', 'md');
  sheet.append(...render(text, { link: t => el('span', '', t), picture: src => el('span', '', src) }));
  save.onclick = once(async () => {
    const got = await store.add({ name, body: text, job: false });
    result = null;
    page.facts();
    toast(`“${got.name}” is in Career.`, { label: 'Open', run: () => page.open(got).catch(trouble) });
  });
  shut.onclick = () => { result = null; page.facts(); };
  row.append(save, copier(text), shut);
  said.append(...odd.length ? [el('p', 'job-check', `Examine these words. Your career facts do not have them: ${odd.slice(0, 12).join(', ')}.`)] : [], ...cut ? [el('p', 'job-check', 'The text was too long, so the AI did not get all of it.')] : [], sheet, row);
}

/* The page */
const isFacts = c => c.path === factsNote()?.path;
const writeFacts = once(async () => { const made = factsNote() || await store.add({ name: FACTS, body: FACTS_TEXT, job: false }); page.go(made); });
const first = button('Write your career facts', 'file-text');
first.onclick = writeFacts;
// The open applications come first, in the sequence of the work. The ended ones are together at the end.
function groups(hits, all) {
  const jobs = hits.filter(r => r.job), facts = hits.filter(r => r === factsNote()), known = STATES.map(([id]) => id);
  return [
    ['About you', facts.length || !all ? facts : [{ name: FACTS, make: writeFacts }]],
    ...STATES.filter(([, , end]) => !end).map(([id, name], n) => [name, jobs.filter(r => r.status === id || !n && !known.includes(r.status))]),
    ['Ended', jobs.filter(ended)],
    ['Other notes', hits.filter(r => !r.job && r !== factsNote())],
  ];
}
function row(r) {
  if (!r.job) return [r.name];
  const { company, role } = partsOf(r.name), next = !ended(r) && (r.status === 'to apply' ? r.deadline && `Deadline ${when(r.deadline)}` : r.interview >= day() && `Interview ${when(r.interview)}`), end = ended(r) && STATES.find(([id]) => id === r.status)[1];
  return [el('span', '', company), ...role || next || end ? [el('small', '', [role, next || end].filter(Boolean).join(' · '))] : []];
}
const page = desk({
  id: 'job', page: 'career', one: 'application', many: 'applications', title: 'Career', store,
  text: 'Text of the note', hint: 'Write here.', start: { name: 'Company - Role', body: JOB_TEXT, job: true },
  empty: { head: 'You have no applications yet', text: 'Write your career facts one time. Then make one note for each job.', buttons: [first] },
  facts: [status, dates], parts: [files, helper], groups, row,
  fill(c, r) { for (const k of ['job', 'status', 'documents', ...DATES.map(([id]) => id)]) c.r[k] = r[k]; },
  now: () => ({}),
  close() { job?.abort(); job = null; result = null; },
  draw(c, body) {
    // The app finds the facts by the name of their note.
    document.getElementById('job-name').readOnly = isFacts(c);
    status.hidden = dates.hidden = !c.r.job;
    for (const b of status.children) b.setAttribute('aria-pressed', b.dataset.status === c.r.status);
    for (const [id, i] of fields) if (i !== document.activeElement || !i.value) i.value = c.r[id] || '';
    drawFiles(c);
    drawHelp(c, body);
  },
});
export { page as careerPage };
export const openJob = page.go;
// again(): reads the home folder again after a change of the documents.
export function startCareer(again) { rescan = again; }

// The next dates on Home.
export function drawComing(box) {
  const list = store.has() ? coming(day()) : [], face = JSON.stringify([day(), list.map(x => [x.day, x.what, x.name])]);
  box.hidden = !list.length;
  if (box.dataset.face === face) return;
  box.dataset.face = face;
  box.replaceChildren(...list.map(x => {
    const b = button('', x.what === 'Interview' ? 'users' : x.what === 'Deadline' ? 'clock' : 'graduation-cap', ''), t = el('span');
    t.append(el('b', '', `${x.what} ${when(x.day)}`), el('small', '', x.name));
    b.append(t);
    b.onclick = () => page.go(x.r);
    return b;
  }));
}
