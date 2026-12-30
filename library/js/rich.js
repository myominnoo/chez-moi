// Copies the text of a note with its format, and changes copied text from other apps into Markdown.
// It reads HTML without running it, and it keeps only the words and the format.
import { el } from '../../core/dom.js';
import { render } from './markdown.js';

/* From a note to other apps */
const LOOKS = {
  table: 'border-collapse:collapse', th: 'border:1px solid #bbb;padding:4px 10px;text-align:left', td: 'border:1px solid #bbb;padding:4px 10px',
  blockquote: 'margin-left:0;padding-left:12px;border-left:3px solid #bbb', pre: 'font-family:monospace;white-space:pre-wrap', code: 'font-family:monospace', mark: 'background:#ffe79a',
};
// nodes: elements that markdown.js made. The colors of the app do not go into the copy.
export function htmlOf(nodes) {
  const box = el('div');
  box.append(...nodes);
  for (const x of box.querySelectorAll('svg,.foot-back')) x.remove();
  for (const x of box.querySelectorAll('input')) x.replaceWith(x.checked ? '☑ ' : '☐ ');
  for (const x of box.querySelectorAll('img')) x.replaceWith(x.alt);
  for (const x of box.querySelectorAll('.task>div')) x.replaceWith(...x.childNodes);
  for (const x of box.querySelectorAll('button,[data-level]')) { const y = el(x.dataset.level ? `h${x.dataset.level}` : 'span'); y.append(...x.childNodes); x.replaceWith(y); }
  for (const x of box.querySelectorAll('*')) {
    for (const a of [...x.attributes]) if (!['href', 'start'].includes(a.name)) x.removeAttribute(a.name);
    if (LOOKS[x.localName]) x.setAttribute('style', LOOKS[x.localName]);
  }
  return box.childNodes.length === 1 && box.firstChild.localName === 'p' ? box.firstChild.innerHTML : box.innerHTML;
}
const words = { link: () => el('span'), picture: (src, name) => el('span', '', name || src), check() {} };
// The mark tells the app that the plain text of the same copy is Markdown.
export const toHtml = text => `<span data-chez-moi></span>${htmlOf(render(text, words))}`;

/* From other apps to a note */
const SKIP = 'script,style,head,title,meta,link,button,svg,noscript,select,textarea,template,[hidden],[aria-hidden=true]';
const BLOCK = /^(address|article|aside|blockquote|body|center|dd|details|div|dl|dt|fieldset|figcaption|figure|footer|form|h[1-6]|header|hr|li|main|nav|ol|p|pre|section|summary|table|ul)$/;
const FORMAT = 'h1,h2,h3,h4,h5,h6,strong,b,em,i,a[href],ul,ol,table,blockquote,pre,code,mark,s,del,strike,hr';
// Puts the signs beside the words, because Markdown does not permit a space there.
const around = (t, sign) => t.split('\n').map(l => { const [, a, w, z] = /^(\s*)(.*?)(\s*)$/.exec(l); return w ? a + sign + w + sign + z : l; }).join('\n');
function inline(node) {
  if (node.nodeType === 3) return node.data.replace(/[\s\u00a0]+/g, ' ');
  if (node.nodeType !== 1 || node.matches(SKIP)) return '';
  const tag = node.localName, s = node.style, code = /^(code|kbd|samp)$/.test(tag), t = code ? node.textContent : [...node.childNodes].map(inline).join('');
  if (tag === 'br') return '\n';
  if (tag === 'img') return node.alt.trim();
  if (tag === 'input') return '';
  if (code) return t.trim() ? around(t.replace(/\s+/g, ' '), t.includes('`') ? '``' : '`') : t;
  if (tag === 'a') {
    const url = node.getAttribute('href') || '';
    if (!/^(https?|mailto):/i.test(url) || !t.trim()) return t;
    return t.trim() === url ? url : `[${t.trim().replace(/\n/g, ' ')}](${url.replace(/[()\s]/g, c => `%${c.charCodeAt().toString(16)}`)})`;
  }
  // Google Docs puts all the text in a <b> with the usual weight, and it writes bold words as a style.
  const heavy = /^(bold|bolder|[6-9]00)$/.test(s.fontWeight) || /^(b|strong)$/.test(tag) && !s.fontWeight;
  let out = t;
  if (tag === 'mark') out = around(out, '==');
  if (/^(s|del|strike)$/.test(tag) || /line-through/.test(s.textDecoration)) out = around(out, '~~');
  if (/^(i|em)$/.test(tag) && s.fontStyle !== 'normal' || s.fontStyle === 'italic') out = around(out, '*');
  return heavy ? around(out, '**') : out;
}
const tidy = t => t.replace(/ *\n */g, '\n').replace(/ {2,}/g, ' ').trim();
const bare = t => tidy(t).replace(/\n+/g, ' ');
function list(node, deep) {
  let n = parseInt(node.getAttribute('start')) || 1;
  return [...node.children].flatMap(li => {
    if (/^(ul|ol)$/.test(li.localName)) return list(li, deep + 1);
    if (li.localName !== 'li') return [];
    const task = li.querySelector(':scope>input[type=checkbox],:scope>:is(label,p,div)>input[type=checkbox]'), sign = task ? `- [${task.checked ? 'x' : ' '}] ` : node.localName === 'ol' ? `${n++}. ` : '- ';
    const inner = [...li.querySelectorAll(':scope>ul,:scope>ol')], text = [...li.childNodes].filter(c => !inner.includes(c)).map(c => c.nodeType === 1 && BLOCK.test(c.localName) ? `${inline(c)}\n` : inline(c)).join('');
    return [`${'\t'.repeat(deep)}${sign}${bare(text)}`, ...inner.flatMap(l => list(l, deep + 1))];
  });
}
function table(node) {
  const rows = [...node.querySelectorAll('tr')].map(r => [...r.children].filter(c => /^t[hd]$/.test(c.localName)).map(c => bare(inline(c)).replace(/\|/g, '\\|'))).filter(r => r.length), most = Math.max(0, ...rows.map(r => r.length));
  if (most < 2) return rows.map(r => r.join(' ')).join('\n');
  const row = r => `| ${Array.from({ length: most }, (_, i) => r[i] || '').join(' | ')} |`;
  return [row(rows[0]), `|${' --- |'.repeat(most)}`, ...rows.slice(1).map(row)].join('\n');
}
// Gives the parts of an element: { t, tight }. Lines from a <div> have no empty line between them.
function blocks(node) {
  const out = [], tight = node.localName === 'div';
  let run = '';
  const flush = () => { const t = tidy(run); run = ''; if (t) out.push({ t, tight }); };
  for (const c of node.childNodes) {
    const tag = c.nodeType === 1 ? c.localName : '';
    if (tag && c.matches(SKIP)) continue;
    const holds = tag && !BLOCK.test(tag) && [...c.querySelectorAll('*')].some(x => BLOCK.test(x.localName));
    if (!tag || !BLOCK.test(tag) && !holds) { run += inline(c); continue; }
    flush();
    if (/^h[1-6]$/.test(tag)) { const t = bare(inline(c)).replace(/\*\*/g, ''); if (t) out.push({ t: `${'#'.repeat(+tag[1])} ${t}` }); }
    else if (tag === 'ul' || tag === 'ol') { const t = list(c, 0).join('\n'); if (t) out.push({ t }); }
    else if (tag === 'pre') out.push({ t: `\`\`\`\n${c.textContent.replace(/\n$/, '')}\n\`\`\`` });
    else if (tag === 'table') { const t = table(c); if (t) out.push({ t }); }
    else if (tag === 'hr') out.push({ t: '---' });
    else if (tag === 'blockquote') { const t = join(blocks(c)); if (t) out.push({ t: t.split('\n').map(l => `> ${l}`.trimEnd()).join('\n') }); }
    else out.push(...blocks(c));
  }
  flush();
  return out;
}
const join = all => all.map((b, i) => i ? (b.tight && all[i - 1].tight ? '\n' : '\n\n') + b.t : b.t).join('');
// Gives Markdown, or '' when the copied text has no format. Then the plain text is better.
export function fromHtml(html) {
  const { body } = new DOMParser().parseFromString(html, 'text/html');
  if (body.querySelector('[data-chez-moi]')) return '';
  const styled = [...body.querySelectorAll('span[style]')].some(x => /^(bold|[6-9]00)$/.test(x.style.fontWeight) || x.style.fontStyle === 'italic');
  return styled || body.querySelector(FORMAT) ? join(blocks(body)) : '';
}
