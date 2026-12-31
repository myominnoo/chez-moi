// The page Career. It has three views: the board with all applications, the list of the applications (js/desk.js), and the CV (js/cvpage.js).
import { glide, icon, toast } from '../lib/shared-ui/js/index.js';
import { label } from '../core/ai.js';
import { $, $$, count, el } from '../core/dom.js';
import { dirOf, fold } from '../core/disk.js';
import { day, wording } from '../core/streak.js';
import { button, copier, once, queued, trouble } from '../core/ui.js';
import { render } from '../library/js/markdown.js';
import { ai } from './ai.js';
import { board } from './careerboard.js';
import { addDocuments, allFacts, arrange, documents, draft, ended, factsNote, isSection, jobNotes, jobs, newJob, ordered, partsOf, permitCareer, placeJob, placeOf, reach, shortOf, STATES, store, timeline } from './career.js';
import { cvDesk, cvPart } from './cvpage.js';
import { desk, openFile } from './desk.js';
import { home } from './home.js';
const short = wording({ month: 'short', day: 'numeric' }), long = wording({ year: 'numeric', month: 'long' }), abbr = wording({ month: 'short' });
let rescan = async () => {}, job = null, result = null;
const named = (e, id) => Object.assign(e, { id }), noteOf = c => ({ ...c.r, name: c.name, path: c.path });

/* The three views */
const box = $('#career'), VIEWS = [['board', 'Board'], ['jobs', 'Applications'], ['cv', 'CV']], KEY = 'chezMoiCareerView';
const part = id => named(el('div', 'desk-view'), `career-${id}`), views = Object.fromEntries(VIEWS.map(([id]) => [id, part(id)])), tabs = named(el('div', 'tabs'), 'career-tabs'), plus = button('', 'plus', 'solid'), plusName = el('span'), top = el('div', 'top');
let now = VIEWS.some(([id]) => id === localStorage[KEY]) ? localStorage[KEY] : 'board';
tabs.setAttribute('role', 'group');
tabs.setAttribute('aria-label', 'Views');
tabs.append(...VIEWS.map(([id, name]) => { const b = button(name, '', ''); b.dataset.view = id; b.onclick = () => view(id); return b; }));
plus.id = 'career-new';
plus.dataset.keys = 'N';
plus.append(plusName);
plus.onclick = () => careerPage.create();
top.append(el('h1', '', 'Career'), tabs, plus);
box.classList.add('desk');
box.append(top, ...Object.values(views));
glide(tabs, '[aria-pressed=true]');
const shows = id => !box.hidden && now === id;
export function view(id) {
  if (id !== now) { now = localStorage[KEY] = id; if (!box.hidden) { careerPage.draw(); $('#find').value = ''; $('#find').dispatchEvent(new Event('input')); } }
  if (box.hidden) location.hash = '#career';
}

/* The status, the company, and the dates */
const status = named(el('div', 'choices'), 'job-status'), where = named(button('', 'pencil', 'quiet'), 'job-where');
status.setAttribute('role', 'group');
status.setAttribute('aria-label', 'Status');
status.append(...STATES.map(([id, name]) => {
  const b = button(name, '', '');
  b.dataset.status = id;
  b.onclick = () => { setSteps(page.now, reach(page.now.r.steps, id)); };
  return b;
}));
where.title = 'Change the company, the month, or the deadline';
where.onclick = () => details(page.now);
function setSteps(c, steps) {
  const was = c.r.steps, put = list => { c.r.steps = list; c.r.status = list.at(-1)?.state || 'to apply'; page.facts(); page.touch(); };
  put(steps);
  // A step that goes away can come back.
  if (was.some(s => !steps.includes(s)) && steps.length < was.length + 1 && was.length) toast('The history changed.', { label: 'Undo', run: () => { if (page.now === c) put(was); } });
}
// The timeline. The space above a step follows the days between the two steps.
const history = named(el('section'), 'job-history'), line = el('ol'), again = button('Add an interview', 'plus');
again.onclick = () => setSteps(page.now, ordered([...page.now.r.steps, { day: day(), state: 'interview' }]));
history.append(el('h3', '', 'History'), line, again);
function drawHistory(c) {
  history.hidden = !c.r.job;
  if (!c.r.job || line.contains(document.activeElement) && document.activeElement.matches('input')) return;
  const rows = timeline(c.r);
  again.hidden = ended(c.r) || !c.r.steps.some(s => ['applied', 'interview'].includes(s.state));
  line.replaceChildren(...rows.map((s, n) => {
    const li = el('li', s.coming ? 'coming' : ''), i = Object.assign(el('input'), { type: 'date', max: '9999-12-31', value: s.day }), x = button('', 'x', 'small'), gap = s.wait ? `${count(s.wait, 'day')} later` : '';
    li.style.setProperty('--gap', `${s.wait ? Math.min(72, 26 + s.wait * 1.4) : 10}px`);
    i.setAttribute('aria-label', `Date of ${s.name}`);
    i.onchange = () => { const steps = page.now.r.steps.map((o, k) => k === n ? { ...o, day: i.value } : o); i.blur(); setSteps(page.now, ordered(steps)); };
    x.title = 'Remove this step';
    x.setAttribute('aria-label', `Remove ${s.name}`);
    x.onclick = () => setSteps(page.now, page.now.r.steps.filter((_, k) => k !== n));
    li.append(...gap ? [el('small', '', gap)] : [], el('b', '', s.name), i, x);
    return li;
  }));
}

/* The window for the company, the role, and the dates */
const win = named(el('dialog', 'dialog'), 'job-form'), form = el('form'), title = el('h2'), go = button('Save', '', 'solid'), no = button('Cancel', ''), wrong = el('p');
const field = (name, id, more = {}) => { const l = el('label', 'field', name), i = Object.assign(el('input'), { id: `job-${id}`, autocomplete: 'off', ...more }); l.append(i); return [l, i]; };
const [companyRow, company] = field('Company', 'company', { maxLength: 80, required: true }), [shortRow, brief] = field('Short name for the list and the folder', 'short', { maxLength: 20 }), [roleRow, role] = field('Role', 'role', { maxLength: 80, required: true }), [monthRow, month] = field('Month', 'month', { type: 'month', required: true }), [deadRow, deadline] = field('Deadline (optional)', 'deadline', { type: 'date', max: '9999-12-31' }), knownBox = named(el('datalist'), 'job-companies');
wrong.setAttribute('role', 'alert');
win.setAttribute('aria-labelledby', named(title, 'job-form-title').id);
company.setAttribute('list', knownBox.id);
go.type = 'submit';
form.noValidate = true;
{ const pair = el('div', 'pair'), ends = el('div', 'ends'), head = el('div', 'head'); head.append(title); pair.append(monthRow, deadRow); ends.append(no, go); form.append(head, companyRow, shortRow, roleRow, pair, wrong, knownBox, ends); }
win.append(form);
document.body.append(win);
no.onclick = () => win.close();
let mine = false, answer = null;
// The app suggests the short name until the person writes one.
company.oninput = () => { if (!mine) brief.value = company.value.trim() ? shortOf(company.value) : ''; };
brief.oninput = () => { mine = !!brief.value; };
form.onsubmit = e => {
  e.preventDefault();
  const empty = [[company, 'Write the name of the company.'], [role, 'Write the role.'], [month, 'Select the month.']].find(([i]) => !i.value.trim());
  if (empty) { wrong.textContent = empty[1]; return empty[0].focus(); }
  answer = { company: company.value.trim(), short: brief.value.trim() || shortOf(company.value), role: role.value.trim(), month: month.value, deadline: deadline.value };
  win.close();
};
function fill(heading, action, now) {
  title.textContent = heading;
  go.textContent = action;
  wrong.textContent = '';
  answer = null;
  mine = !!now.short;
  company.value = now.company || '';
  brief.value = now.short || '';
  role.value = now.role || '';
  month.value = now.month || day().slice(0, 7);
  deadline.value = now.deadline || '';
  knownBox.replaceChildren(...[...new Set(jobs().map(r => r.company).filter(Boolean))].sort().map(c => Object.assign(el('option'), { value: c })));
  return new Promise(done => { win.onclose = () => done(answer); win.showModal(); (now.company ? role : company).focus(); });
}
async function details(c) {
  const p = partsOf(noteOf(c)), got = await fill('Edit the application', 'Save', { ...c.r, short: c.r.short || p.org, role: p.role, month: p.month });
  if (got) await change(c, got);
}
// Saves the data in the note, and then moves the note and its documents to the folder for this data.
const change = queued(async (c, got) => {
  Object.assign(c.r, { company: got.company, short: got.short, deadline: got.deadline });
  page.touch();
  if (!await page.flush()) return;
  const r = await placeJob(noteOf(c), got);
  await page.open(r);
  await rescan();
});

/* The documents */
const files = named(el('section', 'desk-part'), 'job-files'), filesHead = el('h3'), addFiles = button('Add files', 'plus'), rows = el('ul'), place = el('p', 'soft'), bar = el('div', 'bar');
bar.append(filesHead, addFiles);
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
  const dir = placeOf(noteOf(c));
  if (c.r.job && c.r.documents !== dir) { c.r.documents = dir; page.touch(); }
  if (!await page.flush()) return;
  const got = await addDocuments(noteOf(c), list, instead).finally(rescan);
  toast(instead ? `The new version of “${instead.name}” is in its place. The old one is in the Archive.` : `${count(got.n, 'file is', 'files are')} in ${dir.split('/').join(' › ')}.`, { label: 'Undo', run: once(async () => { await got.undo(); await rescan(); toast('The change is undone. The copies are in the Inbox.'); }) });
});
addFiles.onclick = () => pick(true).then(l => putDocuments(l)).catch(trouble);
let seen = {};
function drawFiles(c) {
  files.hidden = !c.r.job;
  if (files.hidden) return;
  // Each key that the person presses comes here. The documents change only with a scan, a different note, or a new name.
  const key = `${c.path}|${c.name}|${c.r.documents}`;
  if (seen.files === home.files && seen.key === key) return;
  seen = { files: home.files, key };
  const r = noteOf(c), list = documents(r), dir = placeOf(r);
  filesHead.textContent = 'Documents';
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
const NAMES = { compare: ['Compare with my facts', 'list-checks', 'Comparison'], letter: ['Draft a letter', 'pencil', 'Letter'], cv: ['Draft a CV', 'file-text', 'CV'] };
const asks = Object.fromEntries(Object.entries(NAMES).map(([task, [name, sign]]) => { const b = button(name, sign); b.dataset.task = task; b.onclick = () => run(task).catch(trouble); acts.append(b); return [task, b]; }));
const stop = button('Stop', 'square');
stop.onclick = () => job?.abort();
acts.append(stop);
async function run(task) {
  const m = ai.model, c = page.now;
  if (!allFacts()) return void toast('Write your CV first. The AI uses only the facts in it.', { label: 'Open the CV', run: () => view('cv') });
  if (!await permitCareer(m) || page.now !== c || !await page.flush()) return;
  const mine = job = new AbortController();
  result = null;
  page.facts();
  try {
    const got = await draft(m, task, { name: `${c.r.company || c.r.short} - ${partsOf(noteOf(c)).role}`, body: page.text() }, mine.signal);
    if (job === mine) result = { ...got, task, by: label(m), name: `${c.name} - ${NAMES[task][2]}`, dir: dirOf(c.path).slice(store.folder().length + 1) };
  } catch (e) { trouble(e); } finally { if (job === mine) { job = null; page.facts(); } }
}
function drawHelp(c, body) {
  const m = ai.model;
  helper.hidden = !c.r.job;
  if (helper.hidden) return;
  for (const b of Object.values(asks)) { b.hidden = !!job || !m; b.disabled = !body; }
  stop.hidden = !job;
  note.textContent = job ? `${label(m)} writes…` : !m ? 'Select an AI in Settings to compare a job, or to draft a letter or a CV.' : result ? `${result.by} wrote this draft. Read all of it before you use it, because the AI can be wrong.` : 'Put the text of the job in “Job description” first. The AI uses only the facts in your CV.';
  if (said.draft === result) return;
  said.draft = result;
  said.replaceChildren();
  if (!result) return;
  const { text, odd, cut, name, dir } = result, row = el('div', 'desk-acts'), save = button('Save as a note', 'file-plus', 'solid'), shut = button('Close', 'x'), sheet = el('div', 'md');
  sheet.append(...render(text, { link: t => el('span', '', t), picture: src => el('span', '', src) }));
  save.onclick = once(async () => {
    const got = await store.add({ dir, name, body: text, job: false, cv: '' });
    result = null;
    page.facts();
    toast(`“${got.name}” is beside the application.`, { label: 'Open', run: () => page.open(got).catch(trouble) });
  });
  shut.onclick = () => { result = null; page.facts(); };
  row.append(save, copier(text), shut);
  said.append(...odd.length ? [el('p', 'job-check', `Examine these words. Your CV and your career facts do not have them: ${odd.slice(0, 12).join(', ')}.`)] : [], ...cut ? [el('p', 'job-check', 'The text was too long, so the AI did not get all of it.')] : [], sheet, row);
}

/* The list of the applications */
const page = desk({
  id: 'job', page: 'career-jobs', one: 'application', many: 'applications', title: 'Career', store: { ...store, list: jobNotes },
  text: 'Text of the application', hint: 'Write here.', start: {},
  part: { shown: () => shows('jobs'), reveal: () => view('jobs') },
  empty: { head: 'You have no applications yet', text: 'Make one note for each job. The app keeps its status, its history, and its documents together.' },
  facts: [where, status], parts: [files, cvPart, helper], side: [history],
  folders: r => { const { year, org } = partsOf(r); return [year, org].filter(Boolean); },
  titled: r => r.job ? partsOf(noteLike(r)).role : r.name,
  stem: (c, text) => c.r?.job ? `${partsOf(noteOf(c)).month || day().slice(0, 7)} ${text.trim()}` : text.trim(),
  async make() { const got = await fill('New application', 'Create', {}); if (!got) return null; const r = await newJob(got); view('jobs'); return r; },
  row(r) {
    if (!r.job) return [el('span', '', r.name)];
    const { role, month } = partsOf(r), dot = el('i');
    dot.dataset.status = r.status;
    return [dot, el('span', '', role), el('small', '', [month && abbr(`${month}-01`), STATES.find(([id]) => id === r.status)[1]].filter(Boolean).join(' · '))];
  },
  words: r => `${partsOf(r).org} ${r.company || ''} ${r.name} ${r.body}`,
  fill(c, r) { for (const k of ['job', 'company', 'short', 'steps', 'status', 'deadline', 'documents', 'cv']) c.r[k] = r[k]; },
  now: () => ({}),
  close() { job?.abort(); job = null; result = null; },
  draw(c, body) {
    const p = partsOf(noteOf(c)), company = c.r.company && fold(c.r.company) !== fold(p.org) ? `${c.r.company} (${p.org})` : p.org;
    where.hidden = status.hidden = !c.r.job;
    where.replaceChildren(icon('pencil'), [company, p.month && long(`${p.month}-01`), c.r.status === 'to apply' && c.r.deadline && `Deadline ${short(c.r.deadline)}`].filter(Boolean).join(' · '));
    for (const b of status.children) b.setAttribute('aria-pressed', b.dataset.status === c.r.status);
    drawHistory(c);
    drawFiles(c);
    cvPart.draw(c, page);
    drawHelp(c, body);
  },
});
// The open note has its data in c.r, and a note of the list has them directly.
const noteLike = r => r.r ? noteOf(r) : r;

const cvPage = cvDesk({ shown: () => shows('cv'), reveal: () => view('cv') });

/* The board */
const plan = board({ box: views.board, open: r => { page.go(r); }, async put(r, steps) {
  // The open note can have words that are not saved.
  if (page.now?.path === r.path) { if (!await page.flush()) return null; }
  const fresh = store.list().find(x => x.path === r.path) || r, was = fresh.steps, got = await store.save(r.path, { ...fresh, steps }, fresh.text);
  if (got.text == null) throw new Error('A different app changed this application. Open it to see the text.');
  return () => { const last = store.list().find(x => x.path === r.path); return store.save(r.path, { ...last, steps: was }, last.text); };
} });

/* The page */
const NEW = { board: 'New application', jobs: 'New application', cv: 'New section' };
export const careerPage = {
  draw() {
    for (const [id, v] of Object.entries(views)) v.hidden = id !== now;
    for (const b of $$('button', tabs)) b.setAttribute('aria-pressed', b.dataset.view === now);
    plus.hidden = tabs.hidden = !store.has();
    plusName.textContent = NEW[now];
    plus.title = `${NEW[now]} (N)`;
    plus.setAttribute('aria-label', NEW[now]);
    $('#find').placeholder = box.hidden ? $('#find').placeholder : now === 'cv' ? 'Search the CV' : 'Search applications';
    if (shows('board')) plan.draw();
    page.draw();
    cvPage.draw();
  },
  find(words) { plan.find(words); page.find(words); cvPage.find(words); },
  rows: () => now === 'board' ? $$('.job-card', views.board) : (now === 'cv' ? cvPage : page).rows(),
  async create() { if (now === 'cv') return cvPage.create(); await page.create(); },
  flush: async () => { await page.flush(); await cvPage.flush(); },
  async ready() {
    if (!store.has()) return;
    const n = await arrange();
    if (n) { toast(`Career has new folders. ${count(n, 'note is', 'notes are')} in the new places.`); setTimeout(() => rescan().catch(trouble)); }
    const wish = sessionStorage.jobGo, r = wish && store.list().find(r => r.path.endsWith(`/${wish}`)), cv = r && (isSection(r) || r === factsNote());
    if (cv) { sessionStorage.cvGo = wish; delete sessionStorage.jobGo; }
    if (r) { now = cv ? 'cv' : 'jobs'; careerPage.draw(); }
    await page.ready();
    await cvPage.ready();
  },
};
export const openJob = r => isSection(r) || r === factsNote() ? cvPage.go(r) : page.go(r);
export { page as jobPage };
// again(): reads the home folder again after a change of the documents.
export function startCareer(again) { rescan = again; }
