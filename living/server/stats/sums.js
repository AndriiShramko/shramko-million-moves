// The arithmetic of the numbers (stats.js, report.js): which day it is in Warsaw, and how long the days of many people were
'use strict';
const SEC = 1000;
const EDGES = [1, 2, 3, 5, 7, 10, 15, 20, 30, 45, 60, 90, 120, 180, 300]; // minutes: a day of a person falls between two of them, and the middle of many people is found from that
const clock = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Warsaw',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const dayOf = (t) => clock.format(t),
  no = (d) => Math.round(Date.parse(d + 'T00:00:00Z') / 864e5),
  day = (n) => new Date(n * 864e5).toISOString().slice(0, 10);
const inc = (o, k, n = 1) => {
    o[k] = (o[k] || 0) + n;
  },
  cell = (sec) => {
    const m = sec / 60;
    let i = 0;
    while (i < EDGES.length && m >= EDGES[i]) i++;
    return i;
  };
const tally = (h, sec, n = 1) => {
  const i = cell(sec);
  while (h.length <= i) h.push(0);
  h[i] += n;
};
// the middle of many days of people: half of them stayed longer. In minutes, null for nobody
function middle(h) {
  const all = h.reduce((a, b) => a + b, 0);
  if (!all) return null;
  let c = 0;
  for (let i = 0; i < h.length; i++) {
    if (c + h[i] >= all / 2) {
      const a = i ? EDGES[i - 1] : 0,
        b = i < EDGES.length ? EDGES[i] : a * 1.5;
      return a + (b - a) * ((all / 2 - c) / h[i]);
    }
    c += h[i];
  }
  return null;
}
module.exports = { SEC, EDGES, dayOf, no, day, inc, tally, middle };
