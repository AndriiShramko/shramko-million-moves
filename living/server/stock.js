// How much text the moves of all players are: their code and their plan, in bytes. It lies on the disk (store.js), and the code in the memory too, so
// without a ceiling one player could fill both with moves that hold nothing but words. Counted as moves come and go, never by going through all of them.
// What stands is never taken away: a ceiling only stops what is new. The bin has ceilings of its own (bin.js), the files of notes too (shelf.js).
'use strict';
const fs = require('fs');
const { L } = require('./laws.js'),
  { DATA } = require('./where.js');
const T = L.TEXT,
  AGAIN = 20000, // the disk is asked again after so many ms
  MB = (n) => `${(n / 1e6).toFixed(1)} MB`,
  SIZE = 'It is the size of the machine, not a rule of the game';

let asked = 0,
  left = Infinity;
// the bytes that are free where the game keeps its save. A system that can not say it stops nobody
function room(now = Date.now()) {
  if (now - asked < AGAIN) return left;
  asked = now;
  try {
    const s = fs.statfsSync(DATA);
    left = s.bavail * s.bsize;
  } catch (e) {
    left = Infinity;
  }
  return left;
}

class Stock {
  // free: how much of the disk is free, in bytes
  constructor(free = room) {
    this.free = free;
    this.all = 0;
    this.of = new Map(); // player -> bytes
  }
  add(m) {
    this.count(m.p, m.size || 0);
  }
  drop(m) {
    this.count(m.p, -(m.size || 0));
  }
  count(id, n) {
    const v = (this.of.get(id) || 0) + n;
    this.all += n;
    if (v > 0) this.of.set(id, v);
    else this.of.delete(id);
  }
  // why a new move of this size can not stand, or ''. old: the move whose place it takes. A version that is not longer than the old one always comes in,
  // so that whoever stands at a ceiling can still repair and shorten
  refuse(id, size, old) {
    const gone = (old && old.size) || 0,
      mine = (this.of.get(id) || 0) - gone;
    if (size <= gone) return '';
    if (mine + size > T.player)
      return `All moves of one player together may be ${MB(T.player)} of text, code and plan. Yours are ${MB(mine)}, this one is ${MB(size)}. ${SIZE}. Remove a move that is not needed any more, or write it shorter: a loop or a helper function instead of a long list, one kind with many places (at) instead of many kinds.`;
    if (this.all - gone + size > T.all)
      return `The room for the text of all players together (${MB(T.all)}) is full now. ${SIZE}. All that stands stays, and what is not longer than before can still be changed. Try again another day; a wish (wish) tells the makers that more is needed.`;
    if (this.free() < T.free)
      return `The disk of the server is nearly full, so nothing new is taken for now. All that stands stays and is safe, and what is not longer than before can still be changed. Tell the makers with broken, then tell; try again tomorrow.`;
    return '';
  }
}
module.exports = { Stock, room };
