// Shows Markdown as Obsidian writes it. It makes each element itself and never parses HTML, so nothing in a note can run.
import { el } from '../../core/dom.js';
import { nameOf, webPath } from '../../core/disk.js';
const CODE = /(^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:^ {0,3}\2[`~]*[ \t]*$|$(?![\s\S]))|`+[^`\n]+`+)/m;
const WIKI = /(!?)\[\[([^[\]\n]+)\]\]/g, INLINE_LINK = /\]\((<[^>\n]+>|[^\s()<>]+(?:\([^\s()<>]*\)[^\s()<>]*)*)\)/g;
export const FRONT = /^---[ \t]*\n([\s\S]*?)(?:^|\n)---[ \t]*(?:\n|$)/;
export const ITEM = /^(\s*)([-*+]|\d{1,9}[.)])(?:\s+(.*))?$/, FENCE = /^ {0,3}(`{3,}|~{3,})\s*(.*)$/, RULE = /^ {0,3}([-*_])(\s*\1){2,}\s*$/, HEAD = /^ {0,3}(#{1,6})\s+(.*?)(?:\s+#+)?\s*$/, QUOTE = /^ {0,3}> ?/, FOOT = /^\[\^([^\]\s]+)\]:\s*(.*)$/;
export const DASHES = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;

// Changes only the text that is not code.
export function outside(text, change) {
  let out = '', rest = text, m;
  while ((m = CODE.exec(rest))) {
    out += change(rest.slice(0, m.index)) + m[0];
    rest = rest.slice(m.index + m[0].length);
  }
  return out + change(rest);
}
export const split = inner => { const [, target, part = '', name = ''] = /^([^#^|]*)([#^][^|]*)?(?:\|(.*))?$/.exec(inner) || [, inner]; return { target: target.trim(), part, name }; };
export const plain = url => { const u = url.replace(/^<|>$/g, ''); try { return decodeURIComponent(u); } catch { return u; } };
const remote = url => /^[a-z][a-z\d+.-]*:/i.test(url);
export const isPicture = name => /\.(png|jpe?g|gif|webp|avif|svg|bmp)$/i.test(name);
// The element for a picture of a note. The name can be a width, as in Obsidian.
export function image(src, name) {
  const i = el('img');
  i.alt = name && !/^\d+(x\d+)?$/.test(name) ? name : nameOf(src);
  if (/^\d+/.test(name)) i.width = parseInt(name);
  return i;
}
export const properties = text => text.match(FRONT)?.[1] ?? '';
export const content = text => text.replace(FRONT, '');

// The targets of all links in a note.
export function links(text) {
  const out = [];
  outside(text, t => {
    for (const m of t.matchAll(WIKI)) out.push(split(m[2]).target);
    for (const m of t.matchAll(INLINE_LINK)) if (!remote(plain(m[1]))) out.push(plain(m[1].replace(/^<|>$/g, '').split('#')[0]));
    return t;
  });
  return [...new Set(out.filter(Boolean))];
}
// Gives each target to change(target), which gives the new target, or nothing to keep the old one.
// A name with a sign that the short form cannot have becomes a usual Markdown link.
export const relink = (text, change) => outside(text, t => t
  .replace(WIKI, (all, bang, inner) => {
    const { target, part, name } = split(inner), now = target && change(target);
    if (!now) return all;
    return /[[\]#^|]/.test(now) ? `${bang}[${(name || nameOf(now)).replace(/[[\]]/g, '')}](${webPath(now)}${part})` : `${bang}[[${inner.replace(target, () => now)}]]`;
  })
  .replace(INLINE_LINK, (all, url) => { const bare = url.replace(/^<|>$/g, ''), [path, ...part] = bare.split('#'), target = plain(path), now = target && !remote(target) && change(target); return now ? `](${[webPath(now), ...part].join('#')})` : all; }));
// The first words, without the signs.
export const brief = text => content(text).replace(/^\s*(#{1,6}|>|[-*+]( \[.\])?|\d+[.)])\s+/gm, '').replace(/!?\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/<!--[\s\S]*?-->|%%[\s\S]*?%%|[*`]|~~|==/g, '').replace(/\s+/g, ' ').trim().slice(0, 140);

export const INLINE = new RegExp([
  '\\\\(?<esc>[!-\\/:-@\\[-`{-~])',
  '(?<tick>`+)(?<code>[^`]|[^`][\\s\\S]*?[^`])\\k<tick>(?!`)',
  '\\[\\^(?<foot>[^\\]\\s]+)\\](?!\\()',
  '(?<bang>!?)\\[\\[(?<wiki>[^\\[\\]\\n]+)\\]\\]',
  '(?<pic>!?)\\[(?<label>(?:[^\\[\\]\\\\]|\\\\.|\\[[^\\[\\]]*\\])*)\\]\\(\\s*(?<url><[^>\\n]*>|[^\\s()]*(?:\\([^\\s()]*\\)[^\\s()]*)*)(?:\\s+"[^"]*")?\\s*\\)',
  '<?(?<web>https?:\\/\\/[^\\s<>]*[^\\s<>.,;:!?)\\]\'"*])>?',
  '\\*\\*\\*(?=\\S)(?<both>.+?)(?<=\\S)\\*\\*\\*',
  '\\*\\*(?=\\S)(?<bold>.+?)(?<=\\S)\\*\\*(?!\\*)|(?<!\\w)__(?=\\S)(?<bold2>.+?)(?<=\\S)__(?!\\w)',
  '~~(?=\\S)(?<gone>.+?)(?<=\\S)~~',
  '==(?=\\S)(?<mark>.+?)(?<=\\S)==',
  '\\*(?=[^\\s*])(?<it>.+?)(?<=[^\\s*])\\*(?!\\*)|(?<!\\w)_(?=[^\\s_])(?<it2>.+?)(?<=[^\\s_])_(?!\\w)',
].join('|'), 'gsu');

// how: { link(target, part), picture(target), check(line) }. link gives an element, and the words go into it.
export function render(text, how) {
  const wrap = (name, inner) => { const e = el(name); e.append(...inline(inner)); return e; };
  const web = url => { const a = el('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };
  // The footnotes: the text of each one, and their order in the note.
  const feet = new Map(), order = [];
  function mark(id) {
    if (!feet.has(id)) return `[^${id}]`;
    if (!order.includes(id)) order.push(id);
    const sup = el('sup', 'foot'), b = el('button', '', order.indexOf(id) + 1), f = () => feet.get(id);
    b.setAttribute('aria-label', `Footnote ${order.indexOf(id) + 1}`);
    b.onclick = () => f().li?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    f().from ??= sup;
    sup.append(b);
    return sup;
  }
  function footnotes() {
    const ol = el('ol'), box = el('section', 'footnotes');
    for (const id of feet.keys()) if (!order.includes(id)) order.push(id);
    // The text of a footnote can lead to a different footnote.
    for (let i = 0; i < order.length; i++) {
      const f = feet.get(order[i]), back = el('button', 'foot-back', '↩');
      f.li = el('li');
      back.setAttribute('aria-label', 'Back to the text');
      back.onclick = () => f.from?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      f.li.append(...inline(f.text), ' ', ...f.from ? [back] : []);
      ol.append(f.li);
    }
    box.append(el('hr'), ol);
    return box;
  }
  function words(t) { return t.split('\n').flatMap((l, i) => i ? [el('br'), l] : [l]); }
  function picture(src, name) {
    // A picture from the internet stays a link, so the app sends nothing without a click.
    if (/^https?:/i.test(src)) { const a = web(src); a.textContent = name || src; return a; }
    return how.picture(src, name);
  }
  function inline(t) {
    const out = [];
    let at = 0;
    for (const m of t.matchAll(INLINE)) {
      const g = m.groups;
      let e;
      if (g.esc) e = g.esc;
      else if (g.foot) e = mark(g.foot);
      else if (g.code != null) e = el('code', '', g.code.replace(/^ (.*\S.*) $/s, '$1'));
      else if (g.wiki) {
        const { target, part, name } = split(g.wiki);
        if (g.bang && isPicture(target)) e = picture(target, name);
        else { e = how.link(target, part); e.append(name || [target.split('/').pop(), part.replace(/^#/, '')].filter(Boolean).join(' › ')); }
      } else if (g.url != null) {
        const url = plain(g.url);
        if (g.pic) e = picture(url, g.label);
        else {
          if (/^(https?|mailto|obsidian):/i.test(url)) e = web(url);
          else if (remote(url)) e = el('span');
          else e = how.link(url.split('#')[0], url.includes('#') ? '#' + url.split('#').slice(1).join('#') : '');
          e.append(...inline(g.label || url));
        }
      } else if (g.web) { e = web(g.web); e.textContent = g.web; }
      else if (g.both) { e = el('strong'); e.append(wrap('em', g.both)); }
      else if (g.bold || g.bold2) e = wrap('strong', g.bold || g.bold2);
      else if (g.gone) e = wrap('s', g.gone);
      else if (g.mark) e = wrap('mark', g.mark);
      else e = wrap('em', g.it || g.it2);
      out.push(...words(t.slice(at, m.index)), e);
      at = m.index + m[0].length;
    }
    return [...out, ...words(t.slice(at))].filter(x => x !== '');
  }
  const wide = t => t.match(/^\s*/)[0].replace(/\t/g, '    ').length;
  const cut = (t, n) => { const s = t.replace(/^\s*/, w => w.replace(/\t/g, '    ')); return s.slice(Math.min(n, wide(s))); };
  const table = (L, i) => L[i].t.includes('|') && L[i + 1]?.t.includes('-') && L[i + 1].t.includes('|') && DASHES.test(L[i + 1].t);
  const starts = (L, i) => { const { t } = L[i]; return !t.trim() || FENCE.test(t) || RULE.test(t) || HEAD.test(t) || QUOTE.test(t) || ITEM.test(t) || FOOT.test(t) || table(L, i); };
  const cells = t => t.trim().replace(/^\||(?<!\\)\|$/g, '').split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|'));
  function list(L, i) {
    const [, , sign] = ITEM.exec(L[i].t), base = wide(L[i].t), numbers = /\d/.test(sign), box = el(numbers ? 'ol' : 'ul');
    if (numbers) box.start = parseInt(sign);
    while (i < L.length) {
      const m = ITEM.exec(L[i].t);
      if (!m || wide(L[i].t) > base + 1 || wide(L[i].t) < base || /\d/.test(m[2]) !== numbers || RULE.test(L[i].t)) break;
      const li = el('li'), n = L[i].n, deep = base + m[2].length + 1, task = /^\[([ xX])\](?:\s+|$)/.exec(m[3] || ''), inner = [{ t: (m[3] || '').slice(task?.[0].length || 0), n }];
      for (i++; i < L.length; i++) {
        if (L[i].t.trim()) { if (wide(L[i].t) <= base) break; inner.push({ t: cut(L[i].t, deep), n: L[i].n }); }
        else { const next = L.slice(i).find(x => x.t.trim()); if (!next || wide(next.t) <= base) break; inner.push(L[i]); }
      }
      const parts = blocks(inner);
      if (parts[0]?.localName === 'p') parts.splice(0, 1, ...parts[0].childNodes);
      if (task) {
        const c = Object.assign(el('input'), { type: 'checkbox', checked: task[1] !== ' ' });
        c.setAttribute('aria-label', inner[0].t || 'Task');
        c.onchange = () => how.check(n);
        li.className = 'task';
        const body = el('div');
        body.append(...parts);
        li.append(c, body);
      } else li.append(...parts);
      box.append(li);
      const next = L.slice(i).findIndex(x => x.t.trim());
      if (next > 0 && ITEM.test(L[i + next].t) && wide(L[i + next].t) === base) i += next;
    }
    return [box, i];
  }
  function blocks(L) {
    const out = [];
    for (let i = 0; i < L.length;) {
      const { t } = L[i];
      let m;
      if (!t.trim()) i++;
      else if ((m = FENCE.exec(t))) {
        const inner = [], end = new RegExp(`^ {0,3}${m[1][0]}{${m[1].length},}\\s*$`);
        for (i++; i < L.length && !end.test(L[i].t); i++) inner.push(L[i].t);
        i++;
        const pre = el('pre');
        pre.append(el('code', '', inner.join('\n')));
        pre.tabIndex = 0;
        out.push(pre);
      } else if ((m = HEAD.exec(t))) { const h = wrap(`h${Math.min(6, m[1].length + 1)}`, m[2]); h.dataset.level = m[1].length; out.push(h); i++; }
      else if (RULE.test(t)) { out.push(el('hr')); i++; }
      else if (QUOTE.test(t)) {
        const inner = [];
        for (; i < L.length && QUOTE.test(L[i].t); i++) inner.push({ t: L[i].t.replace(QUOTE, ''), n: L[i].n });
        const call = /^\[!([\w-]+)\][+-]?\s*(.*)$/.exec(inner[0].t), q = el('blockquote', call ? 'callout' : '');
        if (call) { const kind = call[1][0].toUpperCase() + call[1].slice(1).toLowerCase(); q.append(wrap('strong', call[2] || kind)); inner.shift(); }
        q.append(...blocks(inner));
        out.push(q);
      } else if ((m = FOOT.exec(t))) {
        const inner = [m[2]];
        for (i++; i < L.length && L[i].t.trim() && !starts(L, i); i++) inner.push(L[i].t.trim());
        feet.set(m[1], { ...feet.get(m[1]), text: inner.join('\n') });
      } else if (table(L, i)) {
        const box = el('div', 'table'), tab = el('table'), head = el('tr'), body = el('tbody'), sides = cells(L[i + 1].t).map(c => /^:-+:$/.test(c) ? 'center' : /-:$/.test(c) ? 'right' : '');
        const row = (r, kind, t) => { const all = cells(t); sides.forEach((s, k) => { const c = wrap(kind, all[k] || ''); c.style.textAlign = s; r.append(c); }); return r; };
        tab.append(el('thead'), body);
        tab.firstChild.append(row(head, 'th', t));
        for (i += 2; i < L.length && L[i].t.trim() && L[i].t.includes('|'); i++) body.append(row(el('tr'), 'td', L[i].t));
        box.tabIndex = 0;
        box.append(tab);
        out.push(box);
      } else if (ITEM.test(t)) { const [box, next] = list(L, i); out.push(box); i = next; }
      else {
        const inner = [t.trim()];
        for (i++; i < L.length && !starts(L, i); i++) inner.push(L[i].t.trim());
        out.push(wrap('p', inner.join('\n')));
      }
    }
    return out;
  }
  const front = text.match(FRONT)?.[0] || '', skip = front.split('\n').length - 1, out = [];
  if (properties(text).trim()) {
    const dl = el('dl', 'props');
    let dd;
    for (const l of properties(text).split('\n')) {
      const m = /^([^\s:#-][^:]*):\s*(.*)$/.exec(l), v = (m ? m[2] : l.trim().replace(/^-\s*/, '')).replace(/^(["'])(.*)\1$/, '$2');
      if (m) dl.append(el('dt', '', m[1]), dd = el('dd'));
      if (!v || !dd) continue;
      const box = el('span');
      box.append(...inline(v));
      dd.append(box);
    }
    out.push(dl);
  }
  // A comment does not show. Its lines stay, so the number of each line is correct.
  const body = outside(text.slice(front.length), t => t.replace(/%%[\s\S]*?%%|<!--[\s\S]*?-->/g, c => c.replace(/[^\n]/g, '')));
  outside(body, t => { for (const l of t.split('\n')) { const m = /^(?:\s|>)*\[\^([^\]\s]+)\]:/.exec(l); if (m) feet.set(m[1], { text: '' }); } return t; });
  const all = blocks(body.split('\n').map((t, n) => ({ t, n: n + skip })));
  return [...out, ...all, ...feet.size ? [footnotes()] : []];
}
// Checks or clears the task in one line.
export const toggle = (text, n) => text.split('\n').map((l, i) => i === n ? l.replace(/^((?:\s|>)*(?:[-*+]|\d+[.)])\s+)\[([ xX])\]/, (_, a, v) => `${a}[${v === ' ' ? 'x' : ' '}]`) : l).join('\n');
