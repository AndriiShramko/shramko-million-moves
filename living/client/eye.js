// Where one looks: softly to a place, up into the sky and down under the ground (the buttons at the side, or PageUp and PageDown).
import { $, A, CH, here, M, plotOf, target } from './state.js';

// softly to a place; d: how far the eye stands, lv: the level
function look(x, z, d, lv) {
  here.following = false;
  here.focus = [x, z];
  if (d) here.aim = d;
  if (lv !== undefined) level(lv);
  else if (here.VL) level(0);
  press();
}
function press() {
  here.Q.bar();
}
const level = (n) => {
  here.VL = Math.max(-8, Math.min(8, n));
  here.manual = true;
};
$('lv-up').onclick = () => level(here.VL + 1);
$('lv-dn').onclick = () => level(here.VL - 1);
$('lv-sky').onclick = () => {
  here.skyOn = !here.skyOn;
  $('lv-sky').setAttribute('aria-pressed', String(here.skyOn));
};
// which levels the world under the middle of the screen has: the buttons glow where there is something to see
function levels() {
  const k = plotOf(target.x, target.z),
    s = new Set((CH.get(k) || { used: [] }).used);
  for (const a of A.values()) if (a.lv && plotOf(a.x, a.z) === k) s.add(a.lv);
  for (const c of M.circles) if (c.level && plotOf(c.x, c.z) === k) s.add(c.level);
  let up = false,
    dn = false;
  for (const l of s) {
    if (l > here.VL) up = true;
    if (l < here.VL) dn = true;
  }
  $('lv-up').classList.toggle('has', up && !(here.VL === 0 && here.skyOn));
  $('lv-dn').classList.toggle('has', dn);
  up = up || here.VL < 0;
  dn = dn || here.VL > 0;
  $('lv-up').hidden = !up;
  $('lv-dn').hidden = !dn;
  $('lv-n').hidden = !up && !dn;
  $('lv-sky').hidden = here.VL !== 0 || ![...s].some((l) => l > 0);
}

// somebody drives, flies or races: the map goes with them. It gives back the way out, which stands where they got out: what the page wanted to show
// meanwhile (a new thing of theirs) would pull the picture away from what they have just left there
function hold(x, z, lv = 0) {
  const was = [here.dist, here.VL, here.manual];
  level(lv);
  here.following = false;
  here.focus = null;
  here.aim = 0;
  here.dist = 120;
  target.set(x, 0, z);
  return (X, Z) => {
    [here.dist, here.VL, here.manual] = was;
    here.focus = null;
    here.aim = 0;
    target.set(X, 0, Z);
    here.fitAt = 0;
    press();
  };
}

export { hold, level, levels, look, press };
