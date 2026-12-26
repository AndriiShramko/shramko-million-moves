// Which of the parts of the suite runs what, so that all of them end at about the same time. run.js 2/4 asks here for every check without a server
// and for every group that needs one. The seconds stand in times.json, measured by `node living/tools/check.mjs share`; what is not in it yet goes
// round by turn, so a new check needs nothing. Every part comes to the same answer by itself: none is run twice, none is left out.
'use strict';
const path = require('path');
const TIMES = require('./times.json');
// so many groups go on at the same time in one part (groups.js). They wait far more than they reckon, but four parts run side by side and other people
// work on the same computer
const AT_ONCE = 4;

// how long a part takes: its checks without a server one after the other, then its groups side by side
const lasts = (p) => p.checks + Math.max(p.longest, p.groups / AT_ONCE);

// the heaviest first, each to the part that ends soonest with it
function deal(times, parts) {
  const load = Array.from({ length: parts }, () => ({ checks: 0, groups: 0, longest: 0 })),
    at = new Map(),
    give = (kind, list, add) => {
      for (const [name, s] of Object.entries(list).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))) {
        // where it makes no part longer, the one with the least work of this kind
        const then = load.map((p) => add(p, s)),
          p = then.reduce(
            (best, q, i) =>
              lasts(q) < lasts(then[best]) || (lasts(q) === lasts(then[best]) && q.groups < then[best].groups)
                ? i
                : best,
            0,
          );
        load[p] = then[p];
        at.set(`${kind}:${name}`, p + 1);
      }
    };
  give('group', times.groups, (p, s) => ({ ...p, groups: p.groups + s, longest: Math.max(p.longest, s) }));
  give('check', times.checks, (p, s) => ({ ...p, checks: p.checks + s }));
  return { at, load: load.map(lasts) };
}

function share(parts, times = TIMES) {
  const { at } = deal(times, parts);
  let nth = 0,
    extra = 0;
  return {
    check: (name) => at.get(`check:${name}`) || (nth++ % parts) + 1,
    // a group that nobody has measured: asked for in the same order in every part
    group(name) {
      const k = `group:${name}`;
      if (!at.has(k)) at.set(k, (extra++ % parts) + 1);
      return at.get(k);
    },
    // the longest group first, so that none begins when the others are at their end; one that nobody has measured may be the longest
    names: (list) => [...list].sort((a, b) => (times.groups[b] ?? 1e9) - (times.groups[a] ?? 1e9)),
  };
}

// the file that calls: node test/run.js tell.js runs the checks of tell.js
function caller() {
  const files = [...new Error().stack.matchAll(/[\\/]test[\\/]([\w.-]+\.js):\d+/g)].map((m) => m[1]);
  return files.find((f) => f !== path.basename(__filename) && f !== 'run.js') || 'run.js';
}

module.exports = { share, deal, caller, AT_ONCE };
