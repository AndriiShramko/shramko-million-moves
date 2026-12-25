// Sound: the melody of the world one looks at and short sounds of things. Nothing is loaded: notes are made on the spot, and only after the
// visitor pressed the note button.
import { $, landOf, target } from './state.js';
import { toast } from './windows.js';
import { WORDS as S } from './words.js';

const NOTE = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
let AC = null,
  sndOn = false,
  tuneKey = '',
  tuneEnd = 0,
  tuneOut = null;
function notes(str, tempo, wave, t0, out, vol) {
  const beat = 60 / tempo;
  let t = t0;
  for (const tok of String(str).split(' ').slice(0, 96)) {
    const m = /^(-|[a-g])([#b]?)([1-7]?)(?::([1-8]))?$/.exec(tok);
    if (!m) continue;
    const len = (+m[4] || 1) * beat;
    if (m[1] !== '-') {
      const n = NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * ((+m[3] || 4) + 1),
        o = AC.createOscillator(),
        g = AC.createGain();
      o.type = wave;
      o.frequency.value = 440 * Math.pow(2, (n - 69) / 12);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + len * 0.95);
      o.connect(g);
      g.connect(out);
      o.start(t);
      o.stop(t + len);
    }
    t += len;
  }
  return t;
}
function music() {
  if (!sndOn || !AC) return;
  const hw = landOf(target.x, target.z),
    f = hw && hw.feel,
    k = f && f.tune ? hw.p + '|' + f.tune + '|' + f.tempo + '|' + f.wave : '';
  if (k !== tuneKey) {
    if (tuneOut) {
      const g = tuneOut;
      g.gain.setTargetAtTime(0, AC.currentTime, 0.12);
      setTimeout(() => g.disconnect(), 900);
      tuneOut = null;
    }
    tuneKey = k;
    tuneEnd = 0;
    if (k) {
      tuneOut = AC.createGain();
      tuneOut.connect(AC.destination);
    }
  }
  if (k && AC.currentTime > tuneEnd - 0.4)
    tuneEnd = notes(
      f.tune,
      f.tempo || 110,
      f.wave || 'triangle',
      Math.max(AC.currentTime + 0.05, tuneEnd),
      tuneOut,
      0.07,
    );
}
setInterval(music, 200);
$('snd').onclick = () => {
  sndOn = !sndOn;
  if (sndOn && !AC) {
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      sndOn = false;
    }
  }
  if (AC) {
    if (sndOn) AC.resume();
    else AC.suspend();
  }
  $('snd').setAttribute('aria-pressed', String(sndOn));
  if (!sndOn) return toast(S.sndOff);
  const hw = landOf(target.x, target.z);
  toast(hw && hw.feel && hw.feel.tune ? S.sndOn : S.sndStill, 4000);
};

export { AC, notes, sndOn };
