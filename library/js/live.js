// The editor of a note. It shows Markdown as the reader sees it, also while a person writes. Signs show only where the cursor touches them.
// Each line is one element, and its text is always the full Markdown of that line. CSS hides the other signs.
// Thus a place in the page is always a place in the text, and the file never changes because of the view.
// The element operates like a text field: value, selectionStart, selectionEnd, setSelectionRange, and the event "input".
import { el } from '../../core/dom.js';
import { fromHtml, toHtml } from './rich.js';
import { DATA, END, START } from '../../core/daynote.js';
import { DASHES, FENCE, FRONT, HEAD, INLINE, isPicture, ITEM, plain, QUOTE, RULE, split } from './markdown.js';
const KEEP = 300, PAUSE = 1000;

/* From the text to the elements */
const sign = t => el('span', 'm', t);
// follow: the data of a link. A link without data does nothing.
function link(cls, data, ...inside) { const a = el('span', cls); Object.assign(a.dataset, data); a.append(...inside); return a; }
function inline(t, picture) {
  const out = [];
  let at = 0;
  for (const m of t.matchAll(INLINE)) {
    const g = m.groups, all = m[0], wrap = (tag, n) => { const e = el(tag); e.append(sign(all.slice(0, n)), ...inline(all.slice(n, -n), picture), sign(all.slice(-n))); return e; };
    const image = (src, name) => { const box = el('span', 'pic'); box.append(sign(all)); const i = picture(src, name); i.contentEditable = 'false'; box.append(i); return box; };
    let e;
    if (g.esc) { e = el('span'); e.append(sign('\\'), g.esc); }
    else if (g.code != null) { const n = g.tick.length; e = el('span'); e.append(sign(g.tick), el('code', '', all.slice(n, -n)), sign(g.tick)); }
    else if (g.foot) { e = el('sup'); e.append(sign('[^'), g.foot, sign(']')); }
    else if (g.wiki) {
      const { target, part, name } = split(g.wiki);
      if (g.bang && isPicture(target)) e = image(target, name);
      else { const head = g.bang.length + 2 + (name ? g.wiki.indexOf('|') + 1 : 0); e = link('go', { target, part }, sign(all.slice(0, head)), all.slice(head, -2), sign(']]')); }
    } else if (g.url != null) {
      const url = plain(g.url);
      if (g.pic && !/^https?:/i.test(url)) e = image(url, g.label);
      else { const n = g.pic.length + 1; e = link('go', { url }, sign(all.slice(0, n)), ...g.label ? inline(g.label, picture) : [], sign(all.slice(n + g.label.length))); }
    } else if (g.web) { const n = all.startsWith('<') ? 1 : 0, end = n + g.web.length; e = link('go', { url: g.web }, ...n ? [sign('<')] : [], g.web, ...all.length > end ? [sign(all.slice(end))] : []); }
    else if (g.both) { e = wrap('strong', 3); e.style.fontStyle = 'italic'; }
    else if (g.bold || g.bold2) e = wrap('strong', 2);
    else if (g.gone) e = wrap('s', 2);
    else if (g.mark) e = wrap('mark', 2);
    else e = wrap('em', 1);
    if (m.index > at) out.push(t.slice(at, m.index));
    out.push(e);
    at = m.index + all.length;
  }
  if (at < t.length) out.push(t.slice(at));
  return out;
}
const bars = t => [...t.matchAll(/(?<!\\)\|/g)].map(m => m.index);
// Gives the kind of each line. The lines of one table, one code block, or the properties have one group, and they open together.
function sort(L, text) {
  const out = L.map(t => ({ t, kind: '', group: 0, more: '' }));
  let i = 0, group = 0;
  const front = FRONT.exec(text)?.[0];
  if (front) { const n = front.replace(/\n$/, '').split('\n').length; group++; for (; i < n; i++) Object.assign(out[i], { kind: `front${i && i < n - 1 ? '' : ' edge'}`, group }); }
  while (i < L.length) {
    const t = L[i], o = out[i];
    let m;
    if ((m = FENCE.exec(t))) {
      const end = new RegExp(`^ {0,3}${m[1][0]}{${m[1].length},}\\s*$`);
      group++;
      Object.assign(o, { kind: 'code edge first', group });
      for (i++; i < L.length && !end.test(L[i]); i++) Object.assign(out[i], { kind: 'code', group });
      if (i < L.length) Object.assign(out[i++], { kind: 'code edge last', group });
      continue;
    }
    if (t.includes('|') && L[i + 1]?.includes('|') && L[i + 1].includes('-') && DASHES.test(L[i + 1])) {
      const n = L[i + 1].trim().replace(/^\||\|$/g, '').split('|').length;
      group++;
      for (const first = i; i < L.length && L[i].trim() && L[i].includes('|'); i++) Object.assign(out[i], { kind: i === first ? 'row top' : i === first + 1 ? 'row dashes' : 'row', group, more: n });
      continue;
    }
    if ((m = HEAD.exec(t))) o.kind = `h h${m[1].length}`;
    else if (RULE.test(t)) o.kind = 'rule';
    else if (QUOTE.test(t)) o.kind = 'quote';
    else if (ITEM.test(t)) o.kind = 'item';
    i++;
  }
  // The part of the app in a note of the Journal has a background. Its two marks show only when the cursor is in them.
  const a = L.findIndex(t => t.startsWith(START)), z = a < 0 ? -1 : L.indexOf(END, a);
  for (let n = a; z > 0 && n <= z; n++) out[n].own = n === a ? ' own seam from' : n === z ? ' own seam to' : L[n].startsWith(DATA) ? ' own data' : ' own';
  return out;
}
const same = (a, b) => a.t === b.t && a.kind === b.kind && a.more === b.more && a.own === b.own;
function build({ t, kind, more, own = '' }, picture) {
  const line = el('div', `line ${kind}${own}`), first = kind.split(' ')[0];
  if (!t) line.append(el('br'));
  // The two marks and the line with the exact data are closed. A line opens when the cursor is in it.
  else if (/ (data|seam)/.test(own)) line.append(sign(t));
  else if (first === 'front' || first === 'code' || first === 'rule') line.append(kind.includes('edge') || first === 'rule' ? sign(t) : t);
  else if (first === 'h') { const n = /^\s*#+\s+/.exec(t)[0].length; line.append(sign(t.slice(0, n)), ...inline(t.slice(n), picture)); }
  else if (first === 'quote') {
    const n = /^(\s{0,3}> ?)+/.exec(t)[0].length, call = /^\[!([\w-]+)\][+-]?\s*/.exec(t.slice(n)), bare = call && call[0].length === t.length - n;
    if (call) line.classList.add('call');
    line.append(sign(t.slice(0, n)), ...call ? bare ? [sign('[!'), call[1], sign(t.slice(n + 2 + call[1].length))] : [sign(call[0])] : [], ...bare ? [] : inline(t.slice(n + (call?.[0].length || 0)), picture));
  } else if (first === 'item') {
    const [, space, dot] = /^(\s*)([-*+]\s*|\d{1,9}[.)]\s*)/.exec(t), n = space.length + dot.length, task = /^\[([ xX])\](\s+|$)/.exec(t.slice(n)), number = /\d/.test(dot);
    line.style.setProperty('--deep', Math.min(8, Math.ceil(space.replace(/\t/g, '    ').length / 4)));
    line.append(...space ? [el('span', 'space', space)] : [], el('span', number ? 'number' : task ? 'm' : 'dot', dot));
    if (task) { const box = el('span', 'box', task[0]); box.dataset.on = task[1] !== ' '; line.classList.toggle('done', task[1] !== ' '); line.append(box); }
    line.append(...inline(t.slice(n + (task?.[0].length || 0)), picture));
  } else if (first === 'row') {
    if (kind.includes('dashes')) line.append(sign(t));
    else {
      let at = 0;
      line.style.setProperty('--n', more);
      for (const i of [...bars(t), t.length]) {
        const cell = t.slice(at, i);
        if (cell.trim() || at && i < t.length) { const c = el('span', 'cell'); c.append(...inline(cell, picture)); line.append(c); } else if (cell) line.append(sign(cell));
        if (i < t.length) line.append(sign('|'));
        at = i + 1;
      }
    }
  } else line.append(...inline(t, picture));
  return line;
}

// how: { picture(target, name) gives an element, follow(data, element) opens a link, check(line) changes a task,
// scroller: the element that scrolls, if it is not the editor }.
export function liveEditor(box, how) {
  let text = '', s = 0, e = 0, back = false, lines = [], starts = [0], open = [], past = [], next = [], last = { time: 0 }, composing = false, held = false;
  const lineAt = at => { let a = 0, b = starts.length - 1; while (a < b) { const m = a + b + 1 >> 1; if (starts[m] <= at) a = m; else b = m - 1; } return a; };
  const focused = () => document.activeElement === box;

  // Makes only the lines that changed.
  function render(all = false) {
    const L = text.split('\n'), now = sort(L, text);
    let a = 0, z = 0;
    if (all) { box.replaceChildren(); lines = []; }
    while (a < now.length && a < lines.length && same(now[a], lines[a])) a++;
    while (z < now.length - a && z < lines.length - a && same(now.at(-1 - z), lines.at(-1 - z))) z++;
    const gone = lines.slice(a, lines.length - z), after = lines[lines.length - z]?.dom || null;
    gone.forEach(l => l.dom.remove());
    now.forEach((l, i) => { l.dom = i < a ? lines[i].dom : i >= now.length - z ? lines[lines.length - (now.length - i)].dom : build(l, how.picture); });
    const fresh = now.slice(a, now.length - z).map(l => l.dom);
    if (after) after.before(...fresh); else box.append(...fresh);
    lines = now;
    starts = [0];
    for (let i = 0; i < L.length - 1; i++) starts.push(starts[i] + L[i].length + 1);
    box.classList.toggle('empty', !text);
  }
  // Shows the signs that the cursor touches: of one bold word, of one link, or at the start of the line.
  // A code block, the properties, and the row of a table show all their signs. Without the focus, there are no signs.
  function mark() {
    const on = new Set(), i = lineAt(s), l = lines[i], m = lines[lineAt(e)];
    if (focused() && (l === m || l.group && l.group === m.group)) {
      if (l.group && !/^row( top)?$/.test(l.kind)) { for (const x of lines) if (x.group === l.group && !/^row( top)?$/.test(x.kind)) on.add(x.dom); }
      else if (l.group || l.kind === 'rule' || / (data|seam)/.test(l.own)) { if (l === m) on.add(l.dom); }
      else if (s === e) {
        const at = s - starts[i], r = document.createRange();
        r.setStart(l.dom, 0);
        const from = x => { r.setEndBefore(x); return r.toString().length; }, box = l.dom.querySelector(':scope>.box');
        for (const x of l.dom.querySelectorAll('.m')) {
          const part = x.parentNode === l.dom ? x : x.parentNode, a = from(part);
          if (at >= a && at <= a + part.textContent.length) on.add(part);
        }
        // A task box stays a box until the cursor is in it.
        if (box) { const a = from(box); if (at >= a && at < a + box.textContent.length) on.add(box).add(l.dom.querySelector(':scope>.m')); }
      }
    }
    for (const d of open) if (!on.has(d)) d.classList.remove('on');
    for (const d of on) d.classList.add('on');
    open = [...on];
  }

  /* The selection */
  function offsetOf(node, at) {
    if (node === box) return at >= lines.length ? text.length : starts[at];
    let line = node;
    while (line && line.parentNode !== box) line = line.parentNode;
    const i = line ? [].indexOf.call(box.children, line) : -1;
    if (i < 0) return null;
    const r = document.createRange();
    r.setStart(line, 0);
    r.setEnd(node, at);
    return Math.min(text.length, starts[i] + r.toString().length);
  }
  function pointOf(at) {
    const i = lineAt(at), line = lines[i].dom, walk = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
    let left = at - starts[i], node = null;
    while (walk.nextNode()) { node = walk.currentNode; if (left <= node.length) return [node, left]; left -= node.length; }
    return node ? [node, node.length] : [line, 0];
  }
  function read() {
    const g = getSelection();
    if (!g.rangeCount || !box.contains(g.anchorNode) || !box.contains(g.focusNode)) return false;
    const a = offsetOf(g.anchorNode, g.anchorOffset), b = offsetOf(g.focusNode, g.focusOffset);
    if (a == null || b == null) return false;
    [s, e, back] = a <= b ? [a, b, false] : [b, a, true];
    return true;
  }
  function put() {
    mark();
    if (!focused()) return;
    const a = pointOf(back ? e : s), b = pointOf(back ? s : e);
    getSelection().setBaseAndExtent(...a, ...b);
  }
  function rect() {
    const [node, at] = pointOf(back ? s : e), r = document.createRange();
    r.setStart(node, at);
    const list = r.getClientRects();
    if (list.length) return list[list.length - 1];
    const l = lines[lineAt(back ? s : e)].dom.getBoundingClientRect();
    return { left: l.left, right: l.left, top: l.top, bottom: l.bottom };
  }
  function show() {
    if (!focused()) return;
    const roll = how.scroller || box, r = rect(), b = roll.getBoundingClientRect(), gap = 24;
    if (r.top < b.top + gap) roll.scrollTop -= b.top + gap - r.top;
    else if (r.bottom > b.bottom - gap) roll.scrollTop += r.bottom - b.bottom + gap;
  }

  /* Changes */
  const tell = () => box.dispatchEvent(new Event('input', { bubbles: true }));
  // Letters that follow each other are one step of Undo.
  function remember(kind, at) {
    const now = Date.now(), same = kind && kind === last.kind && at === last.at && now - last.time < PAUSE;
    if (!same) { past.push({ text, s, e }); if (past.length > KEEP) past.shift(); }
    next = [];
    last = { kind, time: now };
  }
  function edit(from, to, words, kind = '') {
    if (from === to && !words) return;
    remember(kind, kind === 'delete' ? to : from);
    text = text.slice(0, from) + words + text.slice(to);
    s = e = from + words.length;
    last.at = s;
    render();
    put();
    show();
    tell();
  }
  function step(from, to) {
    const was = from.pop();
    if (!was) return;
    to.push({ text, s, e });
    ({ text, s, e } = was);
    last = { time: 0 };
    render();
    put();
    show();
    tell();
  }

  box.contentEditable = 'plaintext-only';
  if (box.contentEditable !== 'plaintext-only') box.contentEditable = 'true';
  box.addEventListener('beforeinput', ev => {
    const kind = ev.inputType;
    // The browser writes the text of an input method itself. The app reads it at the end.
    if (ev.isComposing || composing || /Composition/.test(kind)) return;
    ev.preventDefault();
    if (kind === 'historyUndo') return step(past, next);
    if (kind === 'historyRedo') return step(next, past);
    read();
    const range = ev.getTargetRanges()[0], alone = s === e;
    let a = s, b = e;
    if (range) { const x = offsetOf(range.startContainer, range.startOffset), y = offsetOf(range.endContainer, range.endOffset); if (x != null && y != null) [a, b] = [Math.min(x, y), Math.max(x, y)]; }
    if (kind.startsWith('insert')) {
      const words = kind === 'insertParagraph' || kind === 'insertLineBreak' ? '\n' : (ev.data ?? ev.dataTransfer?.getData('text/plain') ?? '').replace(/\r\n?/g, '\n');
      return edit(a, b, words, kind === 'insertText' && /^\S$/u.test(words) ? 'type' : '');
    }
    if (!kind.startsWith('delete')) return;
    // At the start or at the end of a line, only the line end goes. Hidden signs of the other line stay.
    if (alone) {
      const i = lineAt(s);
      if (/Backward/.test(kind)) { b = s; if (s === starts[i]) a = Math.max(0, s - 1); else a = Math.max(starts[i], a === b ? s - 1 : a); }
      else if (/Forward/.test(kind)) { const end = starts[i] + lines[i].t.length; a = s; if (s === end) b = Math.min(text.length, s + 1); else b = Math.min(end, b === a ? s + 1 : b); }
    } else [a, b] = [s, e];
    edit(a, b, '', alone ? 'delete' : '');
  });
  box.addEventListener('compositionstart', () => { read(); remember('', 0); composing = true; });
  box.addEventListener('compositionend', () => {
    composing = false;
    const g = getSelection(), at = g.rangeCount && box.contains(g.focusNode) ? (() => { const r = document.createRange(); r.setStart(box, 0); r.setEnd(g.focusNode, g.focusOffset); let line = g.focusNode; while (line && line.parentNode !== box) line = line.parentNode; return r.toString().length + (line ? [].indexOf.call(box.children, line) : 0); })() : s;
    text = [...box.childNodes].map(n => n.textContent).join('\n');
    s = e = Math.min(at, text.length);
    render(true);
    put();
    tell();
  });
  // An event of the browser itself comes only during an input method. The text is not complete then.
  box.addEventListener('input', ev => { if (ev.isTrusted) ev.stopImmediatePropagation(); });
  for (const name of ['copy', 'cut']) box.addEventListener(name, ev => {
    if (!read() || s === e) return;
    ev.preventDefault();
    // An app with formats gets the look, and a text field gets the Markdown.
    ev.clipboardData.setData('text/plain', text.slice(s, e));
    if (!code()) ev.clipboardData.setData('text/html', toHtml(text.slice(s, e)));
    if (name === 'cut') edit(s, e, '');
  });
  const code = () => /^(code|front)/.test(lines[lineAt(s)].kind);
  // Copied text from a different app keeps its headings, lists, tables, links, and bold words.
  box.addEventListener('paste', ev => {
    const html = ev.clipboardData?.getData('text/html');
    if (!html || !read() || code()) return;
    let md = '';
    try { md = fromHtml(html); } catch (e) { console.warn(e); }
    if (!md) return;
    ev.preventDefault();
    edit(s, e, md);
  });
  box.addEventListener('dragstart', ev => ev.preventDefault());
  document.addEventListener('selectionchange', () => {
    if (composing || !focused()) return;
    const was = [s, e];
    if (!read()) return;
    if (was[0] !== s || was[1] !== e) last = { time: 0 };
    // While a person drags, the lines do not change their height.
    if (!held) mark();
  });
  box.addEventListener('focus', () => { if (!held) put(); });
  box.addEventListener('blur', mark);

  /* The pointer */
  const target = ev => {
    if (ev.button) return null;
    const line = ev.target.closest?.('.line'), hit = ev.target.closest?.('.go,.box');
    return hit && line && (!hit.closest('.on') || ev.metaKey || ev.ctrlKey) ? hit : null;
  };
  let hit = null;
  box.addEventListener('mousedown', ev => { hit = target(ev); if (hit) ev.preventDefault(); });
  box.addEventListener('click', ev => {
    const h = hit;
    hit = null;
    if (!h || !h.contains(ev.target)) return;
    ev.stopPropagation();
    if (h.classList.contains('go')) how.follow(h.dataset, h);
    else how.check([].indexOf.call(box.children, h.closest('.line')));
  });
  box.addEventListener('pointerdown', () => { held = true; });
  for (const name of ['pointerup', 'pointercancel']) addEventListener(name, () => { if (!held) return; held = false; if (focused()) { read(); put(); } });

  box.addEventListener('keydown', ev => {
    if (ev.isComposing || ev.defaultPrevented) return;
    const mod = ev.metaKey || ev.ctrlKey;
    if (mod && !ev.altKey && /^[zy]$/i.test(ev.key)) { ev.preventDefault(); return ev.shiftKey || ev.key.toLowerCase() === 'y' ? step(next, past) : step(past, next); }
    if (mod && !ev.altKey && !ev.shiftKey && ev.key.toLowerCase() === 'a') { ev.preventDefault(); [s, e, back] = [0, text.length, false]; return put(); }
    // Between two lines, the arrows go to the true start or end of the text, also when signs hide there.
    if (mod || ev.shiftKey || ev.altKey || !/^Arrow(Left|Right)$/.test(ev.key) || !read() || s !== e) return;
    const i = lineAt(s), left = ev.key === 'ArrowLeft';
    if (left ? s === starts[i] && s > 0 : s === starts[i] + lines[i].t.length && s < text.length) { ev.preventDefault(); s = e = s + (left ? -1 : 1); put(); show(); }
  });

  Object.defineProperties(box, {
    // A new value is a different text, so Undo starts again.
    value: { get: () => text, set: v => { text = String(v).replace(/\r\n?/g, '\n'); s = e = text.length; past = []; next = []; last = { time: 0 }; render(); put(); } },
    selectionStart: { get: () => s },
    selectionEnd: { get: () => e },
    setSelectionRange: { value: (a, b) => { s = Math.min(a, text.length); e = Math.min(Math.max(a, b), text.length); back = false; put(); } },
    edit: { value: edit },
    undo: { value: () => step(past, next) },
    redo: { value: () => step(next, past) },
    // Changes the text, and keeps the place of the cursor and the steps of Undo.
    change: { value: now => {
      if (now === text) return;
      let a = 0, z = 0;
      while (a < now.length && a < text.length && now[a] === text[a]) a++;
      while (z < now.length - a && z < text.length - a && now.at(-1 - z) === text.at(-1 - z)) z++;
      const end = text.length - z, by = now.length - text.length, keep = p => p <= a ? p : p >= end ? p + by : a, to = [keep(s), keep(e)];
      remember('', 0);
      text = now;
      [s, e] = to;
      render();
      put();
      tell();
    } },
    caret: { value: () => { const r = rect(); return { getBoundingClientRect: () => r }; } },
  });
  render();
  return box;
}
