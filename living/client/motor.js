// How the own vehicle sounds: two voices that go up with the turns. It asks the vehicle for its tone (sound) and how hard it works (turns).
import { cfg } from './instruments.js';
import { app, seat } from './seat.js';

let voice = null;

function silence() {
  voice.g.gain.setTargetAtTime(0, voice.A.currentTime, 0.05);
  const v = voice;
  voice = null;
  setTimeout(() => {
    try {
      v.o.stop();
      v.o2.stop();
    } catch (e) {
      /* already silent */
    }
  }, 400);
}

function sing(A) {
  const g = A.createGain(),
    f = A.createBiquadFilter(),
    o = A.createOscillator(),
    o2 = A.createOscillator();
  o.type = 'sawtooth';
  o2.type = 'triangle';
  f.type = 'lowpass';
  f.frequency.value = 1500;
  g.gain.value = 0;
  o.connect(f);
  o2.connect(f);
  f.connect(g);
  g.connect(A.destination);
  o.start();
  o2.start();
  return { A, g, o, o2 };
}

// a vehicle that does not say how hard it works is heard by its speed
const turns = (ride) =>
  ride.turns === undefined ? Math.min(1, 0.15 + (Math.hypot(...ride.at.v) / ride.most) * 1.5) : ride.turns;

function hum(run) {
  const A = app.AC;
  if (!A || !run || !cfg.hum) {
    if (voice) silence();
    return;
  }
  if (!voice) voice = sing(A);
  const r = turns(seat.ride),
    base = seat.ride.sound;
  voice.o.frequency.setTargetAtTime(base * (0.35 + r * 1.9), A.currentTime, 0.03);
  voice.o2.frequency.setTargetAtTime(base * 2.02 * (0.35 + r * 1.9), A.currentTime, 0.03);
  voice.g.gain.setTargetAtTime((0.012 + r * 0.035) * cfg.hum, A.currentTime, 0.05);
}

export { hum };
