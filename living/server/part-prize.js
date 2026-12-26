// The land of a task belongs to its solution, and a part of it to the parts that the solution was built on. A part is a mark of long work that somebody of
// another house got too (works/part.js). Which ones were used only a keeper can see, so they stand beside the word of the keeper in prizes.json:
//   { "p12/labs303": { "do": "pay", "parts": ["m12", "m40"] } }
// The solver has at least half of the land, the others share the rest by the parts that were used, as the helpers of a problem do (prizes.js, shares). A mark
// that came after the answer brings nothing: whoever reads a solution can not write its parts afterwards.
'use strict';
// marks: those of this task that hold, before: when the answer came, solver, near(a, b), wanted: the numbers the keeper wrote. Gives [[player, how many]]
function used(marks, before, solver, near, wanted) {
  const w = new Map();
  for (const m of marks)
    if ((wanted || []).includes(m.n) && m.at <= before && !near(m.p, solver)) {
      // two accounts of one house are one
      const id = [...w.keys()].find((p) => near(p, m.p)) || m.p;
      w.set(id, (w.get(id) || 0) + 1);
    }
  return [...w];
}
const PartPrize = {
  // the land of an answer that is paid now, n fields: what stays with the solver. The others get theirs here
  parted(p, k, e, o, n, what) {
    if (!Array.isArray(o.parts) || !this.parts || e.shared) return e.shared ? e.shared[p.id] || n : n;
    const [id] = this.split(k),
      l = used(this.parts('task/' + id), e.at, p.id, (a, b) => this.near(a, b), o.parts.map(String));
    if (!l.length) return n;
    const m = this.shares([[p.id, 0, 1], ...l], n);
    e.shared = Object.fromEntries(m);
    for (const [pid, due] of m) {
      const q = this.W().players.get(pid);
      if (q === p || !this.person(q) || !due) continue;
      const w = (this.won(q)['part_' + k] = { n: due, got: 0, at: this.W().now(), of: p.id }),
        f = this.give(q);
      this.mark(q);
      this.W().folk.inbox(q, 'partland', { what, n: due, wait: w.n - w.got || undefined, nos: f.map((x) => x.no) });
    }
    return m.get(p.id);
  },
};
module.exports = { PartPrize, used };
