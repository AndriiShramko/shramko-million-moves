// The small window part with which a pilot of the simulator brings his settings along: a button, the file, what was taken, the way back
// (pilot-bring.js reads the file).
import { renew } from './cockpit.js';
import { G, P } from './engine.js';
import { dress } from './instruments.js';
import { btn, el, set } from './seat.js';
import { WORDS as S } from './words.js';

const BIG = 4e6; // bytes: nobody waits for a film that was chosen by mistake

let last = ''; // what was said, also after the window was drawn anew

function took(r) {
  const l = [S.say('fbDone', { drone: G.drones[r.drone].name.replace(/ class\b/, ''), n: r.n })];
  if (r.remotes.length) l.push(S.say('fbRemotes', { list: r.remotes.slice(0, 4).join(', ') }));
  if (r.bent.length) l.push(S.say('fbBent', { n: r.bent.length }));
  return l.join(' ');
}

// text of the file; f: what draws the window anew. Did it hold such settings?
function take(text, f) {
  const r = P.bring(text);
  last = r ? took(r) : S.fbBad;
  if (r) changed(f);
  return !!r;
}

function changed(f) {
  P.whole();
  dress();
  renew();
  f();
}

function panel(f) {
  const d = el('div', 'fl-dev fl-bring'),
    file = el('input'),
    out = el('p', 'fact', last),
    r = el('div', 'row');
  file.type = 'file';
  file.accept = 'application/json,.json';
  file.hidden = true;
  file.onchange = async () => {
    const one = file.files[0];
    file.value = '';
    if (!one) return;
    const text = one.size < BIG ? await one.text().catch(() => '') : '';
    if (!take(text, f)) out.textContent = last;
  };
  out.setAttribute('role', 'status');
  r.append(btn(S.fbFile, () => file.click()));
  if (set.brought)
    r.append(
      btn(S.fsUndo, () => {
        if (!P.unbring()) return;
        last = S.fsUndone;
        changed(f);
      }),
    );
  d.append(el('p', '', S.fbHow), r, file, out);
  d.dataset.find = S.fbHow + ' ' + S.fbFile + ' gsfpv';
  return d;
}

export { panel, take };
