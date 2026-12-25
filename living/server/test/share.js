// Which of the parts of the suite runs what, so that all of them end at about the same time. run.js 2/4 asks here for every check without a server
// and for every group that needs one. The seconds stand in times.json, measured by `node living/tools/check.mjs share`; what is not in it yet goes
// round by turn, so a new check needs nothing. Every part comes to the same answer by itself: none is run twice, none is left out.
'use strict';
const path = require('path');
const TIMES = require('./times.json');

// the heaviest first, each to the part that has the least to do until now
function deal(times, parts) {
  const load = Array(parts).fill(0),
    at = new Map(),
    give = (kind, list) => {
      for (const [name, s] of Object.entries(list).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))) {
        const p = load.indexOf(Math.min(...load));
        load[p] += s;
        at.set(`${kind}:${name}`, p + 1);
      }
    };
  give('group', times.groups);
  give('check', times.checks);
  return { at, load };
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
  };
}

// the file that calls: node test/run.js tell.js runs the checks of tell.js
function caller() {
  const files = [...new Error().stack.matchAll(/[\\/]test[\\/]([\w.-]+\.js):\d+/g)].map((m) => m[1]);
  return files.find((f) => f !== path.basename(__filename) && f !== 'run.js') || 'run.js';
}

module.exports = { share, deal, caller };
