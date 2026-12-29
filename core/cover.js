// The cover of a book: its picture, or a drawn cover. Home and the Library show the same covers.
import { el } from './dom.js';

// Drawn covers for books without a picture. The title picks the colours and shape, so a book always looks the same.
const INKS = [
  ['#b8452a', '#fff4ea', '#8f2f1a'],
  ['#24594f', '#eaf6ee', '#34715f'],
  ['#1f3f66', '#eaf2fb', '#3d6d9e'],
  ['#d8a63c', '#35230a', '#b9811d'],
  ['#4b3673', '#f3ecff', '#7a5fb0'],
  ['#262b33', '#eef2f5', '#5b8f7d'],
  ['#8b1e2d', '#ffecec', '#5f0f1c'],
  ['#e8dfcf', '#2f261b', '#c98f5b'],
  ['#5d6e38', '#fbfdef', '#4f5f2d'],
  ['#8fb0c4', '#14242f', '#5f889f'],
  ['#c98aa0', '#321320', '#a8627b']
];
const SHAPES = [
  'M0 190C50 150 90 230 200 170V300H0z',
  'M0 210L60 130L100 190L140 110L200 200V300H0z',
  'M0 180H200V200H0zM0 220H200V232H0zM0 252H200V260H0z',
  'M100 110A70 70 0 10100 250A70 70 0 10100 110zM100 135A45 45 0 11100 225A45 45 0 11100 135z',
  'M60 130H140V210H60z',
  'M0 300C20 200 60 160 100 150C140 160 180 200 200 300z',
  'M20 150H60V300H20zM70 180H120V300H70zM130 130H180V300H130z',
  'M100 300C60 240 60 180 100 110C140 180 140 240 100 300z'
];
export function drawn(title, author) {
  let h = 7;
  for (const c of title + author) h = (h * 31 + c.codePointAt(0)) >>> 0;
  const [bg, fg, art] = INKS[h % INKS.length], box = el('span', 'cover');
  box.style.cssText = `background:${bg};color:${fg}`;
  box.innerHTML = `<svg viewBox="0 0 200 300" preserveAspectRatio="none" aria-hidden="true"><path fill="${art}" d="${SHAPES[(h >>> 8) % SHAPES.length]}"/></svg>`;
  box.append(el('b', '', title), el('small', '', author));
  return box;
}

// url: the address of the picture, or nothing.
export function coverOf(title, author, url) {
  if (!url) return drawn(title, author);
  const cover = el('span', 'cover'), img = el('img');
  img.alt = '';
  img.loading = 'lazy';
  img.draggable = false;
  img.src = url;
  img.onerror = () => cover.replaceWith(drawn(title, author));
  cover.append(img);
  return cover;
}
