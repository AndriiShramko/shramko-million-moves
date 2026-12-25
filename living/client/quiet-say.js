// Who speaks: the words of people, things and worlds become bubbles, and most of them stay unsaid.
import { bar } from './quiet-bar.js';
import { band } from './quiet-over.js';
import { C, LH, P, app, hero, lordAt, near, now, quiet, store, target } from './quiet-state.js';
import { life, taskOf } from './quiet-tasks.js';
import { seat } from './seat.js';
import * as X from './texts.js';
import { WORDS as S } from './words.js';

let spokeAt = -1e9,
  dugAt = -1e9;
// which of the many words may be heard
const may = X.voices();
// ---------- who speaks ----------
let nth = 0;
const speak = (a, text, kind, voice) => {
  a.say = { n: ++nth, text, kind, voice, from: voice || '', till: now() + 2600 + String(text).length * 60 };
  quiet.slowAt = 0;
};
// a thing or a person says something: my own person always, others only what is new, a guard only to the one it means
function talk(a, text) {
  const h = hero(),
    p = P.get(a.p);
  if (h && a.id === h.id) {
    spokeAt = now();
    speak(a, text, 'me');
    return;
  }
  if (a.d.kind === 'person') {
    speak(a, text, 'talk');
    return;
  }
  // what one sits in is always heard, how often it says it and wherever the map looks
  if (seat.like && seat.like.thing === a.id) {
    speak(a, text, 'answer');
    return;
  }
  const by = !!h && near(a, h, 12) && a.lv === h.lv;
  if (by && now() - spokeAt < 15000) {
    speak(a, text, 'answer');
    return;
  }
  if (band || !near(a, target, app.dist * 1.2)) return;
  const guard = !a.d.soft && !(p && p.npc);
  if (may({ id: a.id, p: a.p, text, guard, mine: by }, now())) speak(a, text, guard ? 'tome' : 'say');
}
// the program of a world says something to one person
// from is the owner of the world that speaks: the person on the screen is still on its way there, so its place would name the neighbour
const voice = (a, text, my, from) => {
  from = from || lordAt(a.x, a.z);
  const t = my && taskOf(from);
  if (t && (life().did || {})[t.id] && C.answered(t, life())) text = S.tMet;
  if (my) speak(a, text, 'tome', from);
  else if (may({ id: a.id, p: 'voice', text }, now()) && !band) speak(a, text, 'say', from);
};
function dug(e, lv, my) {
  if (!my) return;
  dugAt = now();
  store('mm-hunt', '1');
  quiet.marks = [{ n: ++nth, text: S[e.a], at: [e.x, lv * LH + 0.9, e.z], lv, till: now() + 20000 }];
  quiet.slowAt = 0;
  app.rings();
  bar();
}

export { dug, dugAt, speak, talk, voice };
