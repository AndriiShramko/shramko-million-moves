// The town of the solved ones: what was solved here, by whom, how good it was, and who is good at it. One list (solved/list.js) out of what the problems, the
// tasks and the prizes know; the word of those who had the trouble (solved/grade.js); a table (solved/table.js); the town in the world (solved/town.js, solved/draw.js);
// the sentences for the AI of a player (solved/say.js). The page reads it at /api/world/solved (doors/solved.js), and so may anybody.
'use strict';
const { join } = require('./join.js'),
  { List } = require('./solved/list.js'),
  { Grade } = require('./solved/grade.js'),
  { Table } = require('./solved/table.js'),
  { Town, ID } = require('./solved/town.js'),
  { Say } = require('./solved/say.js');
const ROUND = 6e5;

class Solved {
  // o: W() the world, P() the problems, works() the tasks, TASKS, fame, near(a, b) one person or one house, placed(id) the game knows their house, limit, mark(p), q, base,
  // deed(p, by, title) something for which p can thank, offer(p) one real step that fits: { title, min, go }, now
  constructor(o) {
    this.o = Object.assign({ now: Date.now, mark: () => {}, limit: () => true, deed: () => {}, offer: () => null }, o);
    this.P = this.o.P;
    this.stale = new Set();
    this.dirty = new Set();
    this.mine = new Map();
    this.done = new Map();
    this.by = new Map();
    this.all = [];
    this.old = true;
    this.first = this.counted = false;
    this.read = this.round = 0;
    this.drawn = -Infinity;
    this.made = null;
    this.moves = {};
    this.codes = {};
    this.refs = {};
    this.turn = 0;
  }
  changed(id) {
    this.touch(id);
    this.dirty.add(id);
  }
  // solved this moment: the one who had the trouble can thank whoever helped
  ended(id) {
    const s = this.P().state(this.P().get(id));
    if (s.end && s.end.p === s.by) this.thanks(this.o.W().players.get(s.by), s);
  }
  sweep() {
    this.draw();
    if (this.o.now() - this.round < ROUND) return;
    this.round = this.o.now();
    this.passed();
  }
  static LINES(q) {
    return {
      passed: (e) =>
        `good news about somebody else: ${q(e.who)} has done something that others confirmed${e.what ? `, ${q(e.what)}` : ''}, and stands above your person in the table of this month now. Tell it as that, gladly, in half a sentence. They would like to answer it? GET solved names one real step that fits`,
    };
  }
}
join(Solved, List, Grade, Table, Town, Say);

module.exports = { Solved, ID };
