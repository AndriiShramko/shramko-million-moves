// The address somebody comes from, as the game counts it: one line of a house. An address of the old kind (93.184.216.34) is that line itself. Of
// the new kind a house gets a whole block, and every machine takes another number of it whenever it likes: only the first half names the line.
'use strict';
const net = require('net');

const HALF = 4; // groups of four signs, of eight

function lane(ip) {
  const s = String(ip || '')
    .trim()
    .toLowerCase()
    .replace(/%.*$/, '')
    .replace(/^::ffff:(?=\d+\.)/, '');
  if (net.isIP(s) !== 6) return s;
  const [front, back] = s.split('::');
  const a = front ? front.split(':') : [],
    b = back ? back.split(':') : [];
  const all = back === undefined ? a : [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b];
  return (
    all
      .slice(0, HALF)
      .map((g) => parseInt(g, 16).toString(16))
      .join(':') + '::'
  );
}

module.exports = { lane };
