// Long work in slices of a few milliseconds, so that the step of the common land never waits for it: an inner world that wakes or falls asleep (spaces.js).
// A piece of work is a generator; between two of its yields the world may go on. Whoever can not wait runs it to its end at once (drain).
'use strict';
const SLICE = 4; // ms of work, then everybody else has their turn

function drain(it) {
  for (;;) {
    const r = it.next();
    if (r.done) return r.value;
  }
}
class Slices {
  // fault: hears of work that broke
  constructor(fault) {
    this.fault = fault;
    this.jobs = [];
    this.due = false;
  }
  // stop: says before every piece whether the work is not wanted any more; end(true) when it is done, end(false) when it was stopped or broke
  add(it, { stop = () => false, end = () => {} } = {}) {
    const job = { it, stop, end };
    this.jobs.push(job);
    return job;
  }
  // somebody needs it now
  finish(job) {
    const i = this.jobs.indexOf(job);
    if (i < 0) return;
    this.jobs.splice(i, 1);
    let well = false;
    try {
      drain(job.it);
      well = true;
    } finally {
      // without it whoever waits for this job waits for ever
      job.end(well);
    }
  }
  run() {
    const until = performance.now() + SLICE;
    while (this.jobs.length && performance.now() < until) {
      const job = this.jobs[0];
      let done = false,
        well = true;
      try {
        if (job.stop()) well = false;
        else done = job.it.next().done;
      } catch (e) {
        well = false;
        if (!this.fault) throw e;
        this.fault(e);
      } finally {
        if ((done || !well) && this.jobs[0] === job) this.jobs.shift();
      }
      if (done || !well) job.end(done);
    }
    if (!this.jobs.length || this.due) return;
    this.jobs.push(this.jobs.shift()); // the next slice belongs to somebody else
    this.due = true;
    setImmediate(() => {
      this.due = false;
      this.run();
    });
  }
}
module.exports = { Slices, drain, SLICE };
