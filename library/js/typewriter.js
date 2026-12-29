// The typewriter for notes: the sounds of the keys, and a full-screen page on which the paper moves and the place of the next letter stays.
// The settings are in look.js: write, sound, volume, paper, dim, and ink.
import { $, count } from '../../core/dom.js';
import { enterFull, isFull, leaveFull, onFull } from '../../core/full.js';
import { look } from '../../core/look.js';
import { calm, GLIDE } from '../../lib/shared-ui/js/index.js';
// The height of the typing line, as a part of the window. app.css has the same number (--at).
const LINE = .5, WIDE = 900, BELL = 70;

/* The sounds. The app makes them, so there are no sound files. */
let audio, out, hiss;
function ready() {
  if (!audio) {
    audio = new AudioContext();
    out = audio.createGain();
    out.connect(audio.destination);
    hiss = audio.createBuffer(1, audio.sampleRate / 2, audio.sampleRate);
    const d = hiss.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (audio.state === 'suspended') audio.resume().catch(console.warn);
  out.gain.value = (look.volume / 100) ** 2 * 1.6;
  return audio.currentTime;
}
function fade(at, loud, long) {
  const g = audio.createGain();
  g.gain.setValueAtTime(loud, at);
  g.gain.exponentialRampToValueAtTime(.0001, at + long);
  g.connect(out);
  return g;
}
// A short noise, as from metal on paper.
function tick(at, tone, loud, long, sharp = 1.2) {
  const s = audio.createBufferSource(), f = audio.createBiquadFilter();
  s.buffer = hiss;
  Object.assign(f, { type: 'bandpass' });
  f.frequency.value = tone;
  f.Q.value = sharp;
  s.connect(f).connect(fade(at, loud, long));
  s.start(at, Math.random() * .3, long);
}
function tone(at, from, to, loud, long) {
  const o = audio.createOscillator();
  o.frequency.setValueAtTime(from, at);
  o.frequency.exponentialRampToValueAtTime(to, at + long);
  o.connect(fade(at, loud, long));
  o.start(at);
  o.stop(at + long);
}
// Each key is a little different, as on a real machine.
const about = (n, part = .12) => n * (1 + (Math.random() * 2 - 1) * part);
const SOUNDS = {
  key(t) { tick(t, about(3200), about(.9), .028); tick(t + .004, about(1300), about(.5), .05); tone(t, about(190), 80, about(.4), .06); tick(t + about(.075), about(4200), .12, .02); },
  space(t) { tick(t, about(900), .45, .05); tone(t, about(130), 60, .45, .08); },
  back(t) { tick(t, about(2100), .35, .03); tick(t + .035, about(1500), .3, .03); },
  bell(t) { for (const [f, loud, long] of [[2093, .22, 1.3], [5274, .09, .7], [8372, .04, .35]]) tone(t, f, f * .999, loud, long); },
  // The paper goes back to the left with a ratchet, and it stops with a low sound.
  line(t) { for (let i = 0; i < 9; i++) tick(t + .03 + i * .032, about(2500), .16 + i * .015, .018, 2.5); tick(t + .34, 700, .8, .07); tone(t + .34, 120, 50, .6, .11); },
};
const play = name => { try { if (look.volume) SOUNDS[name](ready()); } catch (e) { console.warn(e); } };

// edit() shows the editor. can() is true while a note is open.
export function initTypewriter({ area, edit, can }) {
  const main = $('#note-main'), button = $('#note-type'), ink = $('#type-mark'), words = $('#note-words'), root = document.documentElement;
  let on = false, mine = false, wasFull = false, kind = '', last = null, still = false, line = null, x = 0;
  const loud = () => look.write === 'on' && (look.sound === 'all' || on && look.sound === 'mode');
  // On a small window, and without animations, the paper stays in its place.
  const moves = () => look.paper === 'on' && !calm() && innerWidth >= WIDE;

  // Puts the cursor on the typing line. After a new line, the paper goes back.
  function follow() {
    if (!on) return;
    const now = getSelection().focusNode, here = (now?.nodeType === 1 ? now : now?.parentNode)?.closest?.('#note-area .line');
    if (here !== line) line?.classList.remove('now');
    line = here;
    line?.classList.add('now');
    const r = area.caret().getBoundingClientRect(), box = area.getBoundingClientRect(), at = r.left - box.left, mid = (r.top + r.bottom) / 2, place = area.scrollTop + mid;
    const down = mid - innerHeight * LINE, next = last && place > last.place + 6, room = box.width - parseFloat(getComputedStyle(area).paddingRight) - at;
    if (Math.abs(down) > 1) area.scrollTo({ top: area.scrollTop + down, behavior: calm() ? 'instant' : 'smooth' });
    x = moves() ? box.width / 2 - at : 0;
    area.classList.toggle('back', !last || at < last.at - 60);
    area.style.translate = `${x}px 0`;
    main.classList.toggle('moves', moves());
    if (kind === 'key' && loud()) {
      if (next) play('line');
      else if (last && last.room > BELL && room <= BELL) play('bell');
    }
    ink.style.left = moves() ? '' : `${r.left}px`;
    if (kind === 'key' && look.ink === 'on' && !calm()) strike();
    last = { at, place, room };
  }
  // The mark becomes bright and wide, the ink glows, and the paper moves a little.
  function strike() {
    ink.animate({ opacity: [1, .45], transform: ['scaleX(1.7)', 'none'] }, { duration: 320, easing: GLIDE });
    ink.animate({ opacity: [1, 0], transform: ['scale(.7)', 'none'] }, { duration: 420, easing: GLIDE, pseudoElement: '::before' });
    area.animate({ transform: ['translateY(1.4px)', 'none'] }, { duration: 80, easing: 'ease-out' });
  }
  function number() {
    const n = area.value.trim().match(/\S+/g)?.length || 0;
    words.textContent = count(n, 'word');
  }

  async function start() {
    if (on || look.write !== 'on' || !can()) return;
    on = true;
    last = null;
    kind = '';
    edit();
    root.classList.add('typewriter');
    button.setAttribute('aria-pressed', true);
    button.title = 'Leave the typewriter';
    number();
    area.focus();
    if (!area.selectionEnd) area.setSelectionRange(area.value.length, area.value.length);
    follow();
    if (!calm()) main.animate({ opacity: [0, 1] }, { duration: 500, easing: GLIDE });
    if (loud()) play('line');
    wasFull = isFull();
    if (wasFull) return;
    try {
      await enterFull();
      // The person can leave while the browser still opens the full screen.
      if (on) mine = true; else await leaveFull();
    } catch (e) { console.warn(e); }
    follow();
  }
  function leave() {
    if (!on) return;
    on = false;
    root.classList.remove('typewriter', 'types');
    button.setAttribute('aria-pressed', false);
    button.title = 'Typewriter';
    line?.classList.remove('now');
    line = null;
    area.classList.remove('back');
    area.style.translate = '';
    if (mine && isFull()) leaveFull().catch(console.warn);
    mine = false;
    const r = area.caret().getBoundingClientRect(), box = area.getBoundingClientRect();
    area.scrollTop += r.top - box.top - box.height / 2;
    if (!calm()) main.animate({ opacity: [0, 1] }, { duration: 360, easing: GLIDE });
  }
  const turn = () => on ? leave() : start();

  // The Escape key ends the full screen of the browser, and then the typewriter ends too.
  onFull(() => { if (isFull()) return follow(); if (on && (mine || wasFull)) leave(); });
  addEventListener('resize', follow);
  main.addEventListener('keydown', e => {
    if (!on || e.key !== 'Escape' || e.defaultPrevented) return;
    e.preventDefault();
    e.stopPropagation();
    leave();
  });
  // This comes before the other listeners of the editor, because they can stop a key.
  area.addEventListener('keydown', e => {
    still = false;
    kind = '';
    if (e.metaKey || e.ctrlKey || e.altKey && e.key.length > 1) return;
    kind = e.key === ' ' ? 'space' : e.key.length === 1 || e.key === 'Tab' ? 'key' : e.key === 'Enter' ? 'line' : e.key === 'Backspace' || e.key === 'Delete' ? 'back' : '';
    if (!kind) return;
    if (loud()) play(kind);
    if (on) root.classList.add('types');
  }, true);
  area.addEventListener('input', () => { if (!on) return; number(); follow(); kind = ''; });
  // While the pointer selects text, the paper must not move.
  area.addEventListener('pointerdown', () => { still = true; });
  document.addEventListener('selectionchange', () => { if (on && !still && !kind && document.activeElement === area) follow(); });
  // The title and the buttons go away while the person writes. A movement of the pointer shows them again.
  main.addEventListener('pointermove', e => { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 2) root.classList.remove('types'); });
  main.addEventListener('click', e => { if (on && e.target === main) area.focus(); });
  button.onclick = turn;
  const sync = () => { button.hidden = look.write !== 'on'; if (button.hidden) leave(); else follow(); };
  document.addEventListener('look', sync);
  sync();
  return { turn, leave, get on() { return on; } };
}
