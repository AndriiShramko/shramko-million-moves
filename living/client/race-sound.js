// How the own car sounds.
import { u } from './race-hands.js';
import { pl } from './race-places.js';
import { app, race } from './race-state.js';
import * as W from './ribbon.js';

let snd = null;

function hum(k) {
  const AC = k ? app.AC : null;
  if (!AC) {
    if (snd) {
      snd.g.gain.setTargetAtTime(0, snd.ac.currentTime, 0.06);
      snd.n.gain.setTargetAtTime(0, snd.ac.currentTime, 0.06);
    }
    return;
  }
  if (!snd || snd.ac !== AC) {
    const a = AC.createOscillator(),
      b = AC.createOscillator(),
      f = AC.createBiquadFilter(),
      g1 = AC.createGain(),
      n = AC.createGain(),
      buf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate),
      s = AC.createBufferSource(),
      q = AC.createBiquadFilter(),
      d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    a.type = 'sawtooth';
    b.type = 'square';
    f.type = 'lowpass';
    f.frequency.value = 500;
    g1.gain.value = n.gain.value = 0;
    s.buffer = buf;
    s.loop = true;
    q.type = 'bandpass';
    q.frequency.value = 1500;
    q.Q.value = 1.4;
    a.connect(f);
    b.connect(f);
    f.connect(g1);
    g1.connect(AC.destination);
    s.connect(q);
    q.connect(n);
    n.connect(AC.destination);
    a.start();
    b.start();
    s.start();
    snd = { ac: AC, a, b, f, g: g1, n };
  }
  const v = race.c ? W.speed(race.c) : 0,
    gear = (v % 8.5) / 8.5,
    hz =
      (52 + v * 3.1 + gear * 34 + (race.c.boost > 0 ? 30 : 0)) *
      ({ boat: 0.7, ship: 1.5, submarine: 0.45, offroad: 0.85 }[pl.d.ride] || 1),
    t = AC.currentTime;
  snd.a.frequency.setTargetAtTime(hz, t, 0.05);
  snd.b.frequency.setTargetAtTime(hz * 0.5, t, 0.05);
  snd.f.frequency.setTargetAtTime(380 + v * 38 + u.gas * 260, t, 0.06);
  snd.g.gain.setTargetAtTime(0.022 + u.gas * 0.018, t, 0.08);
  snd.n.gain.setTargetAtTime(race.c.slide && !race.c.air ? 0.03 : 0, t, 0.05);
}

export { hum };
