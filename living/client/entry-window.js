// The window of the entry: the small pieces it is built of, how it opens and closes, and that one thing happens at a time.
import { alarm } from './entry-bar.js';
import { $, entry, h, store } from './entry-state.js';
import { WORDS as S } from './words.js';

// ---------- small pieces of the window ----------
const el = (tag, o, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(o || {}))
    if (k === 'on') e.onclick = v;
    else if (k === 'cls') e.className = v;
    else if (v !== undefined && v !== false) e.setAttribute(k, v === true ? '' : v);
  e.append(...kids.filter((x) => x !== null && x !== undefined && x !== false));
  return e;
};
const p = (t, cls) => (t ? el('p', { cls }, t) : null),
  h3 = (t) => el('h3', {}, t),
  row = (...l) => el('div', { cls: 'row' }, ...l),
  /* buttons that stay at the lower edge of the window, however long the list over them is */ stay = (...l) =>
    el('div', { cls: 'row en-stay' }, ...l),
  btn = (t, on, cls) => el('button', { type: 'button', cls, on }, t),
  link = (t, on) => btn(t, on, 'as-link');
const copied = (t) => {
    const b = btn(S.copy, () => h.copy(t, b), 'big hot');
    return b;
  },
  quote = (t) => el('pre', {}, t);
// the window itself
let box;
const close = () => {
  if (entry.ctl) entry.ctl.abort();
  if (entry.view === 'dead') store('mm-dead', null);
  box.hidden = true;
  entry.view = '';
  box.replaceChildren();
};
function show(name, title, ...kids) {
  entry.view = name;
  h.alone('panel');
  box.replaceChildren(
    el('button', { type: 'button', cls: 'x', 'aria-label': 'Close', on: close }, '×'),
    el('h2', { id: 'en-h' }, title),
    ...kids.filter(Boolean),
  );
  box.classList.toggle('en-fix', name === 'story' || !!box.querySelector(':scope > .en-stay'));
  box.hidden = false;
  alarm();
  box.scrollTop = 0;
  box.focus({ preventScroll: true });
}
const note = (t, bad) => {
  let n = $('en-s');
  if (!n) {
    n = el('p', { id: 'en-s', role: 'status' });
    const f = box.querySelector(':scope > .en-stay');
    if (f) f.prepend(n);
    else box.append(n);
  }
  n.textContent = t || '';
  n.className = bad ? 'err' : '';
  if (t) n.scrollIntoView({ block: 'nearest' });
};
// one thing at a time, so that a second press does not ask the device or the server twice
let busy = false,
  asking = null;
const once = (f) => async () => {
  if (busy) return;
  busy = true;
  try {
    await (asking = f());
  } finally {
    busy = false;
  }
};
// a question of the device (finger, face, PIN) is open and the person presses something else instead: the question ends
const free = async () => {
  if (!entry.ctl) return;
  entry.ctl.abort();
  try {
    await asking;
  } catch (e) {
    /* it has said so already */
  }
  await null;
};

const readyWindow = () => {
  box = $('panel');
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !box.hidden) close();
  });
};

export { box, btn, close, copied, el, free, h3, link, note, once, p, quote, readyWindow, row, show, stay };
