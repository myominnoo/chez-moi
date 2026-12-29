// The few helpers that nearly every part of the page needs.
export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
export const el = (tag, className = '', text = '') =>
  Object.assign(document.createElement(tag), { className, textContent: text });
// As text, for innerHTML. The symbols are in the page and lib/shared-ui/icons.svg.
export const icon = name => `<svg aria-hidden="true"><use href="#i-${name}"/></svg>`;
export const count = (n, one, many = one + 's') => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;
