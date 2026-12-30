// Finds one place for related files. The AI gives the facts, and these rules make the path, so each AI gives almost the same folders.
// Nothing here touches the page or the files.
import { fold } from '../core/disk.js';
import { isLast, keyOf, linesFor, mentions, ownerIn, pathFor, same, textOf, words } from './standard.js';
const YEAR = /^(19|20)\d\d$/, FEW = 5;
// Words that do not make a name different: "Lisbon trip" and "Lisbon" are one trip.
const LESS = new Set('the of and for a an my trip course company inc ltd llc corp co gmbh'.split(' '));
const core = name => { const all = words(name), w = all.filter(x => !LESS.has(x)); return w.length ? w : all; };
const alike = (a, b) => { const x = core(a), y = core(b); return !!x.length && !!y.length && (x.every(w => y.includes(w)) || y.every(w => x.includes(w))); };
const phrase = (name, text) => { const w = words(name); return w.length > 1 && ` ${words(text).join(' ')} `.includes(` ${w.join(' ')} `); };

const shows = (line, file) => !!line[0]?.text && mentions(line[0].text, words(textOf(file)));

// The line that the words of the file show. "Dental" is in the text, so a visit to Birch Dental goes there and not to Doctors.
export function lineFor(line, lines, file, last) {
  if (line && !last(line) && (shows(line, file) || !line[0]?.text)) return line;
  const slot = l => l.find(p => p.slot)?.slot, fit = lines.filter(l => !last(l) && shows(l, file) && (!line || last(line) || slot(l) && slot(l) === slot(line)));
  return fit.length === 1 ? fit[0] : line;
}
// The deepest place in a path that has a name of its own, for example "Eyes/Lake Clinic" in "Eyes/Lake Clinic/2025".
// Gives { line, end, name }, with the number of the last level.
export function anchorIn(lines, path) {
  const parts = path.split('/');
  for (const line of lines) {
    let end = -1;
    const fits = parts.every((n, i) => { const p = line[i]; if (!p) return false; if (p.slot) end = i; return p.text ? same(p.text, n) : p.year ? YEAR.test(n) : p.list ? p.list.some(x => same(x, n)) : true; });
    if (fits && end >= 0) return { line, end, name: parts[end] };
  }
  return null;
}

// Gives the path of one file, and the question if a fact is missing. facts: { line, names, year, who, thing, answers }.
// here: the folders that are there, and the folders that this list of files makes.
export function settle(standard, part, sub, facts, file, here, real = here) {
  const lines = linesFor(standard, part, sub, real), last = l => isLast(standard, sub, l), line = facts.line;
  if (!line) return { sub, ...lines.length && { ask: { text: `Which folder in ${sub} is correct?`, choices: kinds() } } };
  const { path, ask } = pathFor(line, facts, file, here), full = path ? `${sub}/${path}` : sub;
  if (ask === undefined) return { sub: full };
  const p = line[ask], at = path ? `${path}/` : '';
  // The names that are there already, and the values of a list, are the usual answers.
  const now = [...new Set(here.filter(x => x.startsWith(at) && x.split('/').length === ask + 1).map(x => x.split('/')[ask]))].filter(n => !p.year || YEAR.test(n));
  const names = p.list || (p.year ? [...new Set([String(new Date(file.changed || Date.now()).getFullYear()), ...now])].sort().reverse() : now);
  return { sub: full, ask: { at: ask, text: p.year ? 'What is the year of this file?' : p.list ? 'Which one is correct?' : `What is the name for “${p.slot}”?`, choices: names.slice(0, p.list ? 8 : FEW).map(text => ({ text })), ...!p.list && { free: true } } };
  function kinds() {
    const seen = new Map();
    for (const l of [...lines].sort((a, b) => last(a) - last(b))) { const text = keyOf(l); if (!seen.has(text)) seen.set(text, { text, line: l }); }
    return [...seen.values()].slice(0, 8);
  }
}
// The person answers the question of one plan. Gives the changed parts of the plan.
export function reply(standard, plan, choice, file, here) {
  if (choice.sub) return { part: choice.part || plan.part, sub: choice.sub, ask: null, facts: choice.facts || plan.facts };
  const facts = choice.line ? { ...plan.facts, line: choice.line, answers: {} } : { ...plan.facts, answers: { ...plan.facts.answers, [plan.ask.at]: choice.text } }, subject = plan.sub.split('/')[0];
  return { ask: null, ...settle(standard, plan.part, subject, facts, file, here), facts };
}

// Puts related files together. rows: [{ file, plan }], where a plan has { part, sub, who, thing, facts, ask }.
// A file goes to a related place only if its own place is general, is not complete, or is not in the standard. inside(part, sub) gives the folders.
export function gather(standard, rows, inside) {
  const linesIn = (part, subject) => linesFor(standard, part, subject, inside(part, subject)), split = sub => [sub.split('/')[0], sub.split('/').slice(1).join('/')];
  const open = ({ plan }) => { const [subject] = split(plan.sub); return !!plan.ask || !plan.facts?.line || isLast(standard, subject, plan.facts.line); };
  const places = [];
  const add = (part, sub, there) => {
    const [subject, rest] = split(sub), lines = linesIn(part, subject), hit = anchorIn(lines, rest), rank = there ? 2 : 1;
    if (hit && isLast(standard, subject, hit.line)) return;
    // A folder that the person made in a different form is also a place, if its name has two words.
    if (!hit) {
      const name = rest.split('/').at(-1);
      if (there && words(name).length > 1 && !lines.some(l => l.some(p => p.text && same(p.text, name)))) places.push({ part, dir: sub, subject, parts: rest.split('/'), line: null, name, rank, count: 0 });
      return;
    }
    const parts = rest.split('/').slice(0, hit.end + 1), dir = `${subject}/${parts.join('/')}`, was = places.find(p => p.part === part && fold(p.dir) === fold(dir));
    if (was) { if (!there) was.count++; return; }
    places.push({ part, dir, subject, parts, ...hit, rank, count: there ? 0 : 1 });
  };
  for (const d of inside('areas', '')) if (d.includes('/') && !YEAR.test(d.split('/').at(-1))) add('areas', d, true);
  for (const r of rows) if (r.plan.part && r.plan.part !== 'library' && !open(r)) add(r.plan.part, r.plan.sub, false);
  // A new folder is not necessary when the same subject has a folder for the same name.
  const second = r => {
    const [subject, rest] = split(r.plan.sub), hit = !shows(r.plan.facts.line, r.file) && anchorIn(linesIn(r.plan.part, subject), rest), mine = hit && fold(`${subject}/${rest.split('/').slice(0, hit.end + 1).join('/')}`);
    const there = hit ? places.filter(p => p.rank === 2 && p.part === r.plan.part && p.subject === subject && alike(p.name, hit.name)) : [];
    return !!there.length && !there.some(p => fold(p.dir) === mine);
  };
  const fits = (name, { file, plan }) => [plan.who, plan.thing].some(n => n && alike(n, name)) || phrase(name, textOf(file));
  for (const r of rows) {
    const { file, plan } = r;
    if (!plan.part || plan.part === 'library' || file.folder || ownerIn(file.about || '')) continue;
    // A folder that the person selected before is the best one.
    const told = standard.known?.filter(k => [plan.who, plan.thing].some(n => n && same(n, k.name)) || phrase(k.name, textOf(file))).at(-1), dirs = told?.path.split('/'), part = dirs && ['areas', 'resources', 'projects'].find(p => inside(p, '').some(d => same(d.split('/')[0], dirs[0])) || Object.keys(standard[p] || {}).some(n => same(n, dirs[0])));
    if (told && part && !(plan.facts?.line && !open(r) && fold(plan.sub).startsWith(fold(told.path)))) {
      const own = Object.keys(standard[part] || {}).find(n => same(n, dirs[0])) || dirs[0], sub = [own, ...dirs.slice(1)].join('/'), rest = dirs.slice(1).join('/'), hit = anchorIn(linesIn(part, own), rest);
      const more = hit ? fill(hit, dirs.slice(1), plan, file, part, own) : null;
      Object.assign(plan, { alone: { part: plan.part, sub: plan.sub, ask: plan.ask, facts: plan.facts }, part, sub: more?.sub || sub, ask: null, told: told.name, ...more && { facts: more.facts } });
      continue;
    }
    if (!open(r) && !second(r)) continue;
    const all = places.filter(p => fits(p.name, r)), top = Math.max(0, ...all.map(p => p.rank)), first = all.filter(p => p.rank === top), most = Math.max(0, ...first.map(p => p.count)), best = first.filter(p => p.count === most);
    if (!best.length) continue;
    const near = best.filter(p => p.subject === split(plan.sub)[0]), go = best.length === 1 ? best : near.length === 1 ? near : best;
    const made = go.map(p => ({ part: p.part, name: p.name, ...fill(p, p.parts, plan, file, p.part, p.subject) }));
    if (go.length === 1) Object.assign(plan, { alone: { part: plan.part, sub: plan.sub, ask: plan.ask, facts: plan.facts }, part: made[0].part, sub: made[0].sub, facts: made[0].facts, ask: null, joined: made[0].name });
    else plan.ask = { text: 'More than one folder has related files. Which one is correct?', choices: made.slice(0, FEW).map(m => ({ text: m.sub.split('/').join(' › '), part: m.part, sub: m.sub, facts: m.facts })) };
  }
  bunch(standard, rows, inside);
  // The levels after the name of the place come from the facts of the file itself.
  function fill(place, parts, plan, file, part, subject) {
    if (!place.line) return { sub: place.dir, facts: { ...plan.facts, line: null } };
    const answers = Object.fromEntries(parts.map((n, i) => [i, n])), facts = { line: place.line, names: [], year: plan.facts?.year || '', known: plan.facts?.known, who: plan.who, thing: plan.thing, answers };
    return { sub: `${subject}/${pathFor(place.line, facts, file, inside(part, subject)).path}`, facts };
  }
}
// Gives the files in one named folder the same group, so the person can approve them together.
export function bunch(standard, rows, inside) {
  const by = new Map();
  for (const { plan } of rows) {
    delete plan.group;
    if (!plan.part || plan.part === 'library' || plan.single) continue;
    const [subject, ...rest] = plan.sub.split('/'), hit = rest.length && anchorIn(linesFor(standard, plan.part, subject, inside(plan.part, subject)), rest.join('/'));
    if (!hit) continue;
    const key = `${plan.part}/${subject}/${rest.slice(0, hit.end + 1).join('/')}`;
    if (!by.has(key)) by.set(key, []);
    by.get(key).push(plan);
  }
  for (const [key, plans] of by) if (plans.length > 1) for (const p of plans) p.group = key;
}
// The words for a memory: the name in the file, and the folder of the person. Gives null when the folder shows the name already.
export function lesson(plan) {
  const name = plan.who || plan.thing, parts = plan.sub.split('/').filter(n => !YEAR.test(n));
  return !name || parts.length < 2 || parts.some(n => alike(n, name)) ? null : { name, path: parts.join('/') };
}
