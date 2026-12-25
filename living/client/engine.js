// What is loaded only when somebody flies: the simulator ShramkoGSFPV (gsfpv.js), the settings of the pilot (pilot.js, kept.js) and the radio
// (radio.js).
import { on, paused, st } from './cockpit.js';
import { low, sim } from './drone.js';
import { wire } from './hands.js';
import { X, draw, how } from './hangar.js';
import { big, cfg, dress } from './instruments.js';
import { MMKept } from './kept.js';
import { get, post } from './net.js';
import { MMPilot } from './pilot.js';
import { MMRadio } from './radio.js';
import { app, el, set } from './seat.js';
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
        s.onload = () => {
          G = window.GSFPV;
          P = MMPilot({ G, S, set, keep });
          R = MMRadio({
            S,
            G,
            P,
            el,
            set,
            keep,
            env: {
              sim: () => (st === 'fly' ? sim : null),
              paused: () => paused,
              ground: () => low(),
              lag: () => cfg.lag.control,
              send: (c) => sim.setChannels(c),
              lost: (back) => {
                if (on && set.by === 'radio') big(back ? S.rcBackOn : S.rcLost, 5000);
              },
              changed: () => {
                if (!$('hangar').hidden) {
                  how();
                  if (X && $('fl-set')) X.refresh();
                }
              },
            },
          });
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
