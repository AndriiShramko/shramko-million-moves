// The windows of the page, one at a time: what opens closes the others, each in its own way. And one line that comes and goes.
import { $, here } from './state.js';
import { WORDS as S } from './words.js';

let toastT = 0;
function toast(t, ms) {
  $('toast').textContent = t;
  $('toast').classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(() => {
    $('toast').classList.remove('on');
    toastT = setTimeout(() => {
      $('toast').textContent = '';
    }, 600);
  }, ms || 2600);
}
for (const b of document.querySelectorAll('[data-close]'))
  b.onclick = () => {
    $(b.dataset.close).hidden = true;
    if (b.dataset.close === 'card') here.Q.close();
  };
const copy = async (t, b, was) => {
  const old = was || S.copy;
  try {
    await navigator.clipboard.writeText(t);
  } catch (e) {
    const a = document.createElement('textarea');
    a.value = t;
    document.body.append(a);
    a.select();
    document.execCommand('copy');
    a.remove();
  }
  if (!b) return;
  b.textContent = S.copied;
  setTimeout(() => {
    b.textContent = old;
  }, 1800);
};
// a window is open: the keys are for it, and the person behind it stands still. A button reached by Tab is pressed by the space bar
function windowKey(e) {
  if (e.key === 'Escape') return false;
  if (e.key === ' ' && e.target.matches && e.target.matches('button:focus-visible, summary:focus-visible')) return true;
  const w = ['panel', 'worlds', 'news', 'give', 'langs', 'hangar'].map($).find((x) => !x.hidden);
  if (!w) return false;
  const page = { PageUp: -1, PageDown: 1 }[e.key],
    y = { ArrowUp: -60, ArrowDown: 60, Home: -1e6, End: 1e6 }[e.key],
    s =
      (page || y) &&
      [w, ...w.querySelectorAll('*')].find(
        (x) => x.scrollHeight > x.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(x).overflowY),
      );
  if (s) {
    e.preventDefault();
    s.scrollTop += y || page * s.clientHeight * 0.85;
  }
  return true;
}
function alone(id) {
  if (id !== 'card') here.Q.close();
  if (id !== 'panel') here.E.close();
  for (const w of ['worlds', 'news', 'give', 'langs', 'hangar']) if (w !== id) $(w).hidden = true;
}
$('lang').addEventListener('click', () => {
  if (!$('langs').hidden) alone('langs');
});

export { alone, copy, toast, windowKey };
