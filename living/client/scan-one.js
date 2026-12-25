// One real place on the page, from its number to the picture: two workers fetch, unpack and sort (scan-read.js, scan-sort.js), this file gives them the
// place of the eye and hands what they send to the graphics card, a little with every picture. It knows nothing of the game: scan.js puts it into a
// world, scan-try.js shows one alone.
import { over, rise } from './heights.js';
import { Splats } from './scan-draw.js';
import { filled, spread } from './scan-ground.js';
import { Voxels } from './voxels.js';

const UNDER = 3, // tenths of a metre: so far under the street the earth begins, for a hole in the scan
  SEND = 3e6, // bytes that go to the card with one picture
  LEAST = 150000,
  SLOW = 30, // milliseconds of a picture: fewer splats
  QUICK = 19, // and more again
  worker = (file) => new Worker(new URL(file, import.meta.url), { type: 'module' });

class One {
  // o: { gl, id, at: { x, y, z, turn (radians), scale }, most: how many splats at most, mb: how much may be loaded, told(what, why): 'open', 'shut', 'walls' }
  constructor(o) {
    Object.assign(this, { at: o.at, most: o.most, budget: o.most, told: o.told });
    this.walls = this.grid = this.low = null;
    this.mb = this.lost = 0;
    this.state = 'wait'; // open, shut
    this.todo = [];
    this.gap = 0;
    this.last = this.since = this.firm = 0;
    this.cut = null; // { gap, from }: how slow it was before there were fewer splats, and how many there were
    // a third of the room is for what comes while something else still stands (scan-pages.js)
    this.splats = new Splats(o.gl, o.most / 0.66);
    const { root } = this.splats;
    root.position.set(o.at.x, o.at.y, o.at.z);
    root.rotation.y = o.at.turn;
    root.scale.setScalar(o.at.scale);
    this.lists = [this.splats.list(), this.splats.list()];
    this.read = worker('./scan-read.js');
    this.sort = worker('./scan-sort.js');
    const { port1, port2 } = new MessageChannel();
    this.read.onmessage = ({ data }) => this.hears(data);
    this.sort.onmessage = ({ data }) => this.todo.push(data);
    this.read.onerror = this.sort.onerror = (e) => {
      if (e.preventDefault) e.preventDefault();
      this.ends('broken', e.message);
    };
    this.sort.postMessage({ t: 'open', port: port1, room: this.splats.room }, [port1]);
    this.read.postMessage({ t: 'open', id: o.id, port: port2, most: o.mb }, [port2]);
  }
  hears(m) {
    if (m.t === 'came') this.mb = m.mb;
    else if (m.t === 'lost') this.lost++;
    else if (m.t === 'shut') this.ends(m.why, m.more);
    else if (m.t === 'open') {
      this.state = 'open';
      this.told('open');
    } else if (m.t === 'walls') {
      this.walls = new Voxels(m.V, this.at);
      if (m.grid) {
        this.grid = spread(m.grid, this.at, m.begin);
        this.low = this.deep(this.grid);
      }
      this.told('walls');
    }
  }
  ends(why, more) {
    if (this.state === 'shut') return;
    this.state = 'shut';
    this.stop();
    this.told('shut', why, more);
  }
  // The earth of a drone. The street itself is hard already (walls); under it, and under every roof, lies an earth at the height of the nearest street, so
  // that nobody falls out of the world through a hole in the scan, and one can fly into a hall. Gives low(x, z)
  deep(g) {
    const h = filled(
        Float32Array.from(g.h, (v, i) => (g.open[i] === '1' ? v : NaN)),
        new Uint8Array(g.h.length),
        g.n,
      ),
      flat = { ...g, h: Array.from(h, (v) => v - UNDER), open: '1'.repeat(g.h.length) },
      least = flat.h.reduce((a, b) => Math.min(a, b), Infinity) / 10;
    return (x, z) => (over(flat, x, z) < 0 ? least : rise(flat, x, z));
  }
  // once a picture. eye: the camera, film: 0 as it is, 1 and 2 for the styles (scan-draw.js). still: the page does not measure how quick it is now
  draw(eye, now, film = 0, still = false) {
    if (this.state !== 'open') return;
    this.pace(now, still);
    this.splats.value.film.value = film;
    let sent = 0;
    while (this.todo.length && sent < SEND) {
      const m = this.todo.shift();
      if (m.t === 'put') {
        this.splats.put(m.pages, m.data);
        sent += m.data.byteLength;
      } else {
        this.splats.sorted(m.out, m.n);
        this.shown = m.n;
        this.lists.push(m.out);
      }
    }
    if (!this.lists.length) return;
    const { at } = this,
      s = Math.sin(at.turn),
      c = Math.cos(at.turn),
      e = eye.matrixWorld.elements,
      p = eye.projectionMatrix.elements,
      [X, Y, Z] = [e[12] - at.x, e[13] - at.y, e[14] - at.z],
      out = this.lists.pop();
    this.sort.postMessage(
      {
        t: 'view',
        eye: [(X * c - Z * s) / at.scale, Y / at.scale, (X * s + Z * c) / at.scale],
        dir: [-(e[8] * c - e[10] * s), -e[9], -(e[8] * s + e[10] * c)],
        cos: 1 / Math.hypot(1, 1 / p[0], 1 / p[5]),
        budget: this.budget,
        out,
      },
      [out.buffer],
    );
  }
  // pictures come too slowly: fewer splats; quick for some seconds: a few more again, never above what was asked for
  pace(now, still) {
    const ms = now - this.last;
    this.last = now;
    if (still || ms > 400) {
      this.since = now;
      this.gap = 0;
      return;
    }
    this.gap = this.gap ? this.gap * 0.96 + ms * 0.04 : ms;
    if (now - this.since < (this.gap > SLOW ? 1500 : 5000)) return;
    this.since = now;
    if (this.gap > SLOW) {
      // The last cut did not help: something else is slow, or this window shows no more than 30 pictures whatever one draws. The good picture comes back
      if (this.cut && this.gap > this.cut.gap * 0.88) {
        this.budget = this.cut.from;
        this.firm = now + 60000;
        this.cut = null;
      } else if (now > this.firm && this.budget > LEAST) {
        if (!this.cut) this.cut = { gap: this.gap, from: this.budget };
        else this.cut.gap = this.gap;
        this.budget = Math.max(LEAST, Math.round(this.budget * 0.6));
        this.gap = 0; // what was measured until now does not count any more
      }
      return;
    }
    this.cut = null;
    if (this.gap < QUICK) this.budget = Math.min(this.most, Math.round(this.budget * 1.2));
  }
  stop() {
    this.read.terminate();
    this.sort.terminate();
    this.todo.length = 0;
    this.splats.drop();
  }
}

export { One };
