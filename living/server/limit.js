// How often somebody may ask: counters that forget. The outer wall is deploy/nginx.conf
'use strict';
const buckets = new Map();
function limit(name, who, max, sec) {
  const k = name + '|' + who,
    now = Date.now(),
    b = buckets.get(k);
  if (!b || now > b.until) {
    if (buckets.size > 400000) buckets.clear();
    buckets.set(k, { n: 1, until: now + sec * 1000 });
    return true;
  }
  return ++b.n <= max;
}
// what one address or one player may do is told above, by its name; these are only guards of the machine, far above a wave of newcomers in an hour
const WAVE = 60000,
  GUESTS = 400;
// a counter whose time is over is thrown away; the clock of the server asks for it once a minute
const forget = (now) => {
  for (const [k, b] of buckets) if (now > b.until) buckets.delete(k);
};
module.exports = { limit, forget, WAVE, GUESTS };
