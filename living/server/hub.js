// Which issue on GitHub is the same as which task here, and which changes were sent for it there. The game has no way out to the internet: a small
// reader beside the site (api/github.py) writes the file, a few times an hour, numbers only. It is a help and nothing more: no file, an old
// one or a broken one, and the game goes on without it.
'use strict';
const fs = require('fs');
const { REF } = require('./jobs.js');
const OLD = 864e5,
  EVERY = 60000,
  no = (n) => Number.isInteger(n) && n > 0 && n < 1e9;
class Hub {
  constructor(file, now = Date.now) {
    this.file = file;
    this.now = now;
    this.seen = 0;
    this.m = '';
    this.at = 0;
    this.tasks = new Map();
  }
  read() {
    const t = this.now();
    if (this.seen && t - this.seen < EVERY) return;
    this.seen = t;
    let st;
    try {
      st = fs.statSync(this.file);
    } catch (e) {
      this.tasks = new Map();
      this.m = '';
      return;
    }
    const m = st.mtimeMs + ':' + st.size;
    if (m === this.m) return;
    this.m = m;
    try {
      const o = JSON.parse(fs.readFileSync(this.file, 'utf8')),
        put = new Map();
      for (const [k, v] of Object.entries(o.tasks || {}).slice(0, 2000))
        if (REF.test(k) && v)
          put.set(k, { n: no(v.n) ? v.n : 0, pr: (Array.isArray(v.pr) ? v.pr : []).filter(no).slice(0, 20) });
      this.tasks = put;
      this.at = (Number(o.at) || 0) * 1000;
    } catch (e) {
      console.log('github.json', e.message);
    }
  }
  of(ref) {
    this.read();
    return (this.now() - this.at < OLD && this.tasks.get(ref)) || null;
  }
  issue(ref) {
    const e = this.of(ref);
    return e ? e.n : 0;
  }
  // from how many people a change for this task came in over GitHub. What is in them nobody has looked at here: it is no word of a keeper
  sent(ref) {
    const e = this.of(ref);
    return e ? e.pr.length : 0;
  }
}
module.exports = { Hub };
