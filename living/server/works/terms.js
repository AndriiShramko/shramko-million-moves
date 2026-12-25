// The numbers around the list of tasks: how long somebody holds one, how much one may hand in, how much it counts. Nothing here does anything.
'use strict';
const DAY = 864e5,
  HOLD = 3 * DAY,
  WAIT = 14 * DAY,
  WANT = 7 * DAY,
  MANY = { day: 5, all: 200, files: 8, letters: 40000, note: 2000, kept: 30 };
const day = (t) => new Date(t).toISOString().slice(0, 10),
  q = (s) => JSON.stringify(String(s)),
  own = (o, k) => Object.prototype.hasOwnProperty.call(o || {}, k);
// how much it counts for the side "author" of Fame: easy ones 1 each and never more than 5 together, the bigger ones by their size
const units = (sizes) =>
  Math.min(5, sizes.filter((s) => !s).length) + sizes.reduce((t, s) => t + ([0, 3, 6, 12][s] || 0), 0);

module.exports = { HOLD, WAIT, WANT, MANY, day, q, own, units };
