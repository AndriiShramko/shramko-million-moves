// May a real place be loaded, and how much of it. A scan is large, so nothing goes to its store before the visitor has said yes; the owner of the world is
// asked too. The answer is kept in this browser for this scene, a no as well as a yes. What the question says is the most that comes: scan-store.js
// counts every byte and stops there.
import { ask, unask } from './ask.js';
import { STORE } from './scan-store.js';
import { WORDS as S } from './words.js';

const KEPT = 'mmScan',
  // Splats that are drawn at once and megabytes that may come. The first one is for a phone or a weak graphics card, the second for the others, the third for
  // whoever asks for the finer picture. Why these numbers: docs/decisions.md, "How much of a real place"
  LOOKS = [
    { most: 250000, mb: 60 },
    { most: 500000, mb: 250 },
    { most: 2000000, mb: 800 },
  ],
  WEAK = /intel|swiftshader|llvmpipe|basic render|mali|adreno|powervr/i;

let answers = null; // scene -> megabytes, 0 for a no
const spent = new Map(); // scene -> megabytes that have come since the page was opened
function known(id) {
  if (!answers) {
    answers = new Map();
    try {
      const l = JSON.parse(localStorage.getItem(KEPT) || '[]');
      for (const e of Array.isArray(l) ? l : [])
        if (Array.isArray(e) && typeof e[0] === 'string' && e[1] >= 0) answers.set(e[0], Number(e[1]));
    } catch (e) {
      /* then this visit asks again */
    }
  }
  return answers.get(id);
}
function answer(id, mb) {
  known(id);
  answers.delete(id);
  answers.set(id, mb);
  spent.delete(id);
  try {
    localStorage.setItem(KEPT, JSON.stringify([...answers].slice(-60)));
  } catch (e) {
    /* a browser that keeps nothing: it counts until the page is closed */
  }
}
// is this a phone or a weak graphics card. gl: the renderer of three.js
function weak(gl) {
  if (window.matchMedia && matchMedia('(pointer: coarse)').matches) return true;
  if (navigator.deviceMemory && navigator.deviceMemory <= 4) return true;
  const c = gl.getContext(),
    e = c.getExtension('WEBGL_debug_renderer_info');
  return WEAK.test(String(c.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : c.RENDERER)));
}
// how much is drawn and loaded: { most, mb }. fine: the visitor wants the finer picture
const size = (slow, fine) => LOOKS[(slow ? 0 : 1) + (fine ? 1 : 0)];
// 'yes', 'no', or '' when nobody has asked yet. A yes counts for as much as was said then
function may(id, mb) {
  const a = known(id);
  if (a === undefined) return '';
  return a === 0 ? 'no' : a >= mb ? 'yes' : '';
}
// how much may still come of what was allowed
const left = (id) => Math.max(0, (known(id) || 0) - (spent.get(id) || 0));
const spend = (id, mb) => spent.set(id, (spent.get(id) || 0) + mb);

// the question. done(yes) comes after the answer; keep: a no here changes nothing (it was only about the finer picture)
const question = (id, mb, done, keep = false) =>
  ask('scan', {
    title: S.scAskH,
    words: [S.say('scAsk', { mb, host: `SuperSplat, ${new URL(STORE).hostname}` }), S.scAskIp],
    yes: S.scYes,
    no: keep ? S.scStay : S.scNo,
    sure() {
      answer(id, mb);
      done(true);
    },
    never() {
      if (!keep) answer(id, 0);
      done(false);
    },
  });
const unasked = () => unask('scan');

export { left, may, question, size, spend, unasked, weak };
