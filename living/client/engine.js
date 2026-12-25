// What is loaded only when somebody flies: the simulator ShramkoGSFPV (gsfpv.js), the settings of the pilot (pilot.js, kept.js) and the radio
// (radio.js).
import { on } from './cockpit.js';
import { wire } from './hands.js';
import { draw } from './hangar.js';
import { dress } from './instruments.js';
import { MMKept } from './kept.js';
import { get, post } from './net.js';
import { MMPilot } from './pilot.js';
import { app, set } from './seat.js';
import { $ } from './state.js';
import { WORDS as S } from './words.js';

const kept = MMKept({
    set,
    me: () => app.me,
    get,
    post,
    other: () => {
      if (P) P.whole();
      if (on) return;
      dress();
      if (!$('hangar').hidden && !$('fl-set') && !(R && R.busy)) draw();
    },
  }),
  keep = kept.keep;

let G = null,
  loading = null,
  R = null,
  P = null;

const load = () =>
  loading ||
  (loading = Promise.race([kept.join(), new Promise((go) => setTimeout(go, 1500))]).then(
    () =>
      new Promise((ok, no) => {
        const s = document.createElement('script');
        s.src = 'gsfpv.js';
        s.onload = async () => {
          G = window.GSFPV;
          P = MMPilot({ G, S, set, keep });
          // its files take G and P at once, so they come after them
          try {
            ({ R } = await import('./radio.js'));
          } catch (e) {
            loading = null;
            no(e);
            return;
          }
          wire();
          dress();
          ok();
        };
        s.onerror = () => {
          loading = null;
          no(new Error('gsfpv.js'));
        };
        document.head.append(s);
      }),
  ));

export { G, keep, kept, load, loading, P, R };
