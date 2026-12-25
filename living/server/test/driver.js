// Somebody who drives in the checks, with any vehicle on any road: looks ahead, brakes before the bends, rises and dives with the way. The hands are those of a person: what
// they do now was decided `react` steps ago (24 are 0.2 seconds), and they need a moment to turn the wheel. A person reckons with that, and so does this one
'use strict';
const W = require('../../client/ribbon.js'),
  { trial } = require('../../client/bodies.js');
const clamp = (v, a = -1, b = 1) => (v < a ? a : v > b ? b : v),
  turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// nerve: how much of the grip in the bends, brake: how much of the brakes, cut: how far over the inner side, look and far: how far ahead (metres, seconds), gain and hand: how strong
// and how quick the hands are, plank: takes the short cut
function driver(K, V = K.V, o = {}) {
  o = { nerve: 0.65, brake: 0.6, cut: 10, gain: 0.4, look: 4, far: 0.6, hand: 10, react: 24, plank: false, ...o };
  const T = trial(V, K.place),
    A = {},
    B = {},
    q = [];
  let steer = 0;
  return (c) => {
    const v = W.speed(c),
      ahead = o.react * W.STEP,
      yaw = c.yaw - c.wy * ahead,
      dir = v > 2 ? Math.atan2(c.vx, -c.vz) : c.yaw,
      px = c.x + Math.sin(dir - (c.wy * ahead) / 2) * v * ahead,
      pz = c.z - Math.cos(dir - (c.wy * ahead) / 2) * v * ahead,
      on = c.on || K.main;
    let R = on,
      s = c.s;
    if (o.plank && on === K.main && s > K.cut.from + 2 && s < K.cut.from + 30) {
      R = K.cut;
      s = R.find(c.x, c.y, c.z, -1, 0, {}).s;
    }
    s += v * ahead;
    const see = o.look + v * o.far;
    let to = s + see;
    if (R === K.cut && to > R.len) {
      to += K.cut.to - R.len;
      R = K.main;
    }
    R.at(R === on ? s + see * 0.6 : to, 0, B);
    R.at(to, clamp(B.k * o.cut) * Math.max(0, B.hw - 1.5), A);
    const gap = Math.hypot(A.x - px, A.z - pz),
      face = v > 4 ? yaw + turn(dir - c.yaw) / 2 : yaw,
      bow = (2 * Math.sin(clamp(turn(Math.atan2(A.x - px, -(A.z - pz)) - face), -1.5, 1.5))) / Math.max(2, gap);
    let max = 99;
    for (let m = 0; m <= 70; m += 3) {
      on.at(c.s + m + v * 0.1, 0, B);
      max = Math.min(
        max,
        Math.sqrt((T.grip * o.nerve) / Math.max(Math.abs(B.k), 1e-4) + 2 * T.brake * o.brake * m),
      );
    }
    if (o.plank && (on === K.cut || (c.s > K.cut.from - 8 && c.s < K.cut.from + 40))) max = Math.min(max, 15);
    q.push([bow * Math.max((v * v) / T.grip, T.tight) * o.gain, max]);
    if (q.length > o.react + 1) q.shift();
    const [want, top] = q[0];
    steer += (clamp(want) - steer) * Math.min(1, W.STEP * o.hand);
    on.at(c.s + v * 0.4, 0, B);
    return {
      gas: v < top ? 1 : 0,
      brake: v > top + 1.5 ? 1 : 0,
      steer,
      slide: 0,
      lift: V.rise ? clamp((B.y - c.y - c.vy * 0.3) * 1.5) : 0,
    };
  };
}

// the quickest hands that touch no wall with the car on the Crater Ring, found by a search over many
const GOOD = { nerve: 0.75, brake: 0.7 };
module.exports = { driver, GOOD };
