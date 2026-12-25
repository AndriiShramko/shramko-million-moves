// Who is in a world that runs on another server (docs/beyond.md). A seat belongs to one player in one tab: the owner may set a ceiling for a server of
// their own that holds only so many, and the same person never counts twice. It is free again when the page leaves, or when it has said nothing for SILENT. Only in memory: after a
// restart every page that is still in asks for its seat again with its next word.
'use strict';
const { randomBytes } = require('crypto');
const SILENT = 90000; // ms. A page says every 20 s that it is there; a tab in the background may speak only once a minute

class Seats {
  constructor(now = Date.now) {
    this.now = now;
    this.rooms = new Map(); // the number of the owner -> the number of the player -> { tab, t }
    this.swept = 0;
  }
  // the seats of a world that are taken now
  room(world) {
    const r = this.rooms.get(world);
    if (!r) return new Map();
    for (const [id, s] of r) if (this.now() - s.t > SILENT) r.delete(id);
    if (!r.size) this.rooms.delete(world);
    return r;
  }
  count(world) {
    return this.room(world).size;
  }
  // somebody comes in: the name of their tab, or '' when every seat is taken. most: how many there are, 0 is no limit
  come(world, id, most) {
    this.sweep();
    const tab = randomBytes(9).toString('base64url');
    return this.sit(world, id, tab, most) ? tab : '';
  }
  sit(world, id, tab, most) {
    const r = this.room(world);
    if (most && !r.has(id) && r.size >= most) return false;
    r.set(id, { tab, t: this.now() });
    this.rooms.set(world, r);
    return true;
  }
  // a tab says that it is still there. '' is yes; `other`: the same person has come in with another tab; `full`: it was silent and somebody sits there now
  stay(world, id, tab, most) {
    const s = this.room(world).get(id);
    if (s && s.tab !== tab) return 'other';
    return this.sit(world, id, tab, most) ? '' : 'full';
  }
  holds(world, id, tab) {
    const s = this.room(world).get(id);
    return !!s && s.tab === tab;
  }
  // a tab is closed. In which world it sat is not asked: the person may stand somewhere else by now
  leave(id, tab) {
    for (const [w, r] of this.rooms)
      if (r.has(id) && r.get(id).tab === tab) {
        r.delete(id);
        if (!r.size) this.rooms.delete(w);
      }
  }
  sweep() {
    if (this.now() - this.swept < SILENT) return;
    this.swept = this.now();
    for (const w of [...this.rooms.keys()]) this.room(w);
  }
}
module.exports = { Seats, SILENT };
