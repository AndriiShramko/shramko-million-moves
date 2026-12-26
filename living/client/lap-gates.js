// The gates of a lap in words: how each one is called, which comes next, where the way bends behind it, and when somebody has left the track. The
// server draws the signs (server/track.js) and judges the lap (server/fly.js) with the same functions, so what the pilot reads is what stands there.
const LEFT = 120, // metres beyond the way from the last gate to the next one: from here on it is another flight and no lap
  BEND = 50, // degrees between the way to a gate and the way to the one after it: worth a word
  ROUND = 130; // and from here on one flies back

// what stands on the sign over gate i of n; a lap ends at the gate where it began
const sign = (i, n, line) => (i % n === 0 ? 'START' : line && i === n - 1 ? 'FINISH' : String((i % n) + 1));

const way = (a, b) => (Math.atan2(b.x - a.x, a.z - b.z) * 180) / Math.PI;
// where one has to go behind gate i, coming from the gate before it: nothing (straight on, or it was the last one), left, right, or back
function bend(t, i) {
  const l = t.gates,
    n = l.length,
    [z, a, b] = [i + n - 1, i, i + 1].map((k) => l[k % n]);
  if (i >= n || (t.line && i === n - 1) || Math.hypot(b.x - a.x, b.z - a.z) < 1) return '';
  const from = Math.hypot(a.x - z.x, a.z - z.z) < 1 ? a.turn : way(z, a),
    by = ((way(a, b) - from + 900) % 360) - 180;
  return Math.abs(by) < BEND ? '' : Math.abs(by) > ROUND ? 'back' : by > 0 ? 'right' : 'left';
}

// has somebody at p left the lap whose next gate is i? Gates may stand far apart, so the way between them counts too
function left(gates, i, p) {
  const n = gates.length,
    g = gates[i % n],
    a = gates[(i + n - 1) % n];
  return Math.hypot(p[0] - g.x, p[1] - g.y, p[2] - g.z) > LEFT + Math.hypot(g.x - a.x, g.y - a.y, g.z - a.z);
}

// in the words of the page: "gate 5", and START or FINISH as on the sign
const called = (t, i, S) => {
  const s = sign(i, t.gates.length, t.line);
  return /^\d/.test(s) ? S.say('gtGate', { n: s }) : s;
};
// the line under the clock: the gate that comes next, how many there are, and the bend behind it, so that it is known before the gate is there
function ahead(t, i, S) {
  const n = t.gates.length,
    s = sign(i, n, t.line),
    to = bend(t, i),
    word = /^\d/.test(s) ? S.say('gtNext', { i: s, n }) : S.say(s === 'START' ? 'gtHome' : 'gtLast', { gate: s });
  return to ? word + ' · ' + S['gt_' + to] : word;
}

export { ahead, bend, called, left, sign };
