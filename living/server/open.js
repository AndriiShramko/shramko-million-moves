// The ground of an inner world (spaces.js): all of it belongs to its owner, without plots, roads and neighbours. It answers what the ground of
// several fields answers (Soil, fields.js), so whatever builds on one builds on the other. Every position is counted from the middle of the world.
'use strict';
const { L, clamp } = require('./laws.js');
const FAR = 4000, // so many steps from the middle one can build; a pilot is led back from there too (docs/inner-worlds.md, section 7)
  ROOM = 65536, // cells of floors, walls and water that one move may lay: 256 by 256 steps
  IN = FAR - 16, // what stands outside is brought to this line, with room for its own size
  SOIL = '#a7b392'; // the colour of the ground as long as no law of the world names another; the light of the day makes it a fifth brighter

class Open {
  constructor(r) {
    this.r = r;
    this.k = { has: () => true }; // every plot is part of it
    this.on = undefined; // and so there is no list of plots to keep with a move
    this.x0 = this.z0 = -FAR;
    this.x1 = this.z1 = FAR;
    this.room = ROOM;
    this.most = L.INNER; // what one kind and one move may hold here
  }
  has(x, z) {
    return Math.abs(Math.round(x)) <= FAR && Math.abs(Math.round(z)) <= FAR;
  }
  // there is no road that has to stay open
  way() {
    return false;
  }
  near(x, z) {
    return [clamp(x, -IN, IN), clamp(z, -IN, IN)];
  }
  fits(x, z, ex, ez) {
    return Math.abs(x) + ex <= FAR && Math.abs(z) + ez <= FAR;
  }
}
module.exports = { Open, FAR, ROOM, SOIL };
