// What of a big place is on the graphics card, and in which order it is drawn. The card holds the splats in pages of 64; a piece of the place that
// changes its level gets new pages first and loses the old ones when nothing draws them any more, so nothing ever blinks. Splats let light through, so they
// have to be drawn from far to near, and that order is made anew whenever the eye has moved. All of it runs beside the page, in scan-sort.js.
import { choose } from './scan-levels.js';
import { WORDS } from './sog.js';

const PAGE = 64, // small, because the last page of each piece is half empty, and a place has thousands of pieces
  PUT = 90000, // splats that go to the card at once, about 3 MB
  STEPS = 1 << 17; // drawers of the sorting: 2048 for every doubling of the distance squared
const D = new Float32Array(1),
  DI = new Uint32Array(D.buffer),
  key = (v) => {
    D[0] = v;
    return DI[0] >>> 12;
  },
  LOW = key(1e-4);

class Pages {
  // L: the pieces (scan-levels.js), room: how many splats the card holds, put(pages, data): takes them there, want(files): fetches these, best first
  constructor(L, room, put, want) {
    Object.assign(this, { L, put, want });
    this.free = Array.from({ length: Math.floor(room / PAGE) }, (_, i) => i).reverse();
    this.room = this.free.length * PAGE;
    this.place = new Float32Array(this.room * 3);
    this.dist = new Float32Array(this.room);
    this.bits = new Uint32Array(this.dist.buffer);
    this.slot = new Uint32Array(this.room);
    this.count = new Uint32Array(STEPS + 1);
    this.now = L.pieces.map(() => null); // what is drawn of each piece: { l, n, pages }
    this.gone = []; // pages that the order of the last picture may still use
    this.files = new Map(); // file -> { n, data, at }
    this.bad = new Set();
    this.clock = 0;
    this.asked = '';
  }
  // a file has come, or it can not be read (data null): then its level is left out everywhere
  got(file, data) {
    if (data) this.files.set(file, { n: data.length / WORDS, data, at: ++this.clock });
    else this.bad.add(file);
  }
  has(e) {
    const f = this.files.get(e[0]);
    return !!f && e[1] + e[2] <= f.n;
  }
  // Which level each piece should have, and as much of the way there as one turn may take. True: there is still something to do that needs no new file
  plan(view, budget) {
    const { L, now } = this,
      { levels } = choose(L, view, Math.min(budget, Math.max(0, this.room - (L.pieces.length * PAGE) / 2) * 0.75)),
      wish = new Map();
    let left = PUT,
      more = false;
    const order = [...L.pieces.keys()].map((i) => {
      const p = L.pieces[i];
      return [Math.hypot(...p.mid.map((v, k) => v - view.eye[k])) - p.r, i];
    });
    order.sort((a, b) => a[0] - b[0]);
    // first what goes, so that there is room
    for (const [, i] of order)
      if (levels[i] < 0 && now[i]) {
        this.gone.push(...now[i].pages);
        now[i] = null;
      }
    order.forEach(([, i], rank) => {
      const of = L.pieces[i].of,
        to = levels[i];
      if (to < 0 || (now[i] && now[i].l === to)) return;
      let l = to;
      if (!this.has(of[l])) {
        const f = of[l][0];
        // the coarse levels first: a place that is there in rough is better than one with holes
        if (!this.bad.has(f)) wish.set(f, Math.min(wish.has(f) ? wish.get(f) : Infinity, (L.levels - l) * 1e5 + rank));
        // until it comes: the next coarser one that is here, else the next finer one that is not much bigger
        l = -1;
        for (let k = to + 1; k < of.length && l < 0; k++) if (of[k] && this.has(of[k])) l = k;
        if (l < 0 && !now[i])
          for (let k = to - 1; k >= 0 && l < 0; k--) if (of[k] && of[k][2] < of[to][2] * 3 && this.has(of[k])) l = k;
        if (l < 0 || (now[i] && now[i].l <= l)) {
          if (!now[i]) this.rough(of, wish, rank);
          return;
        }
      }
      if (left <= 0) more = true;
      else if (this.swap(i, l)) left -= of[l][2];
      else more = true;
    });
    const files = [...wish].sort((a, b) => a[1] - b[1]).map((e) => e[0]),
      asks = files.slice(0, 24).join();
    if (asks !== this.asked) {
      this.asked = asks;
      this.want(files.slice(0, 24));
    }
    this.tidy(budget);
    return more;
  }
  // a piece of which nothing is here yet: its coarsest level is the smallest file
  rough(of, wish, rank) {
    for (let k = of.length - 1; k >= 0; k--)
      if (of[k] && !this.bad.has(of[k][0])) {
        wish.set(of[k][0], Math.min(wish.has(of[k][0]) ? wish.get(of[k][0]) : Infinity, rank));
        return;
      }
  }
  swap(i, l) {
    const [file, first, n] = this.L.pieces[i].of[l],
      need = Math.ceil(n / PAGE);
    if (this.free.length < need) return false;
    const f = this.files.get(file),
      pages = this.free.splice(-need).sort((a, b) => a - b), // side by side they go to the card at once
      data = new Uint32Array(need * PAGE * WORDS);
    f.at = ++this.clock;
    data.set(f.data.subarray(first * WORDS, (first + n) * WORDS));
    const at = new Float32Array(data.buffer);
    for (let k = 0; k < n; k++) {
      const s = (pages[(k / PAGE) | 0] * PAGE + (k % PAGE)) * 3,
        o = k * WORDS;
      this.place[s] = -at[o];
      this.place[s + 1] = -at[o + 1];
      this.place[s + 2] = at[o + 2];
    }
    this.put(Uint32Array.from(pages), data);
    if (this.now[i]) this.gone.push(...this.now[i].pages);
    this.now[i] = { l, n, pages };
    return true;
  }
  // files that nobody has used for long go out of the memory when it gets too full
  tidy(budget) {
    const most = Math.max(1500000, budget * 2);
    let sum = 0;
    for (const f of this.files.values()) sum += f.n;
    if (sum <= most) return;
    for (const [k, f] of [...this.files].sort((a, b) => a[1].at - b[1].at)) {
      if (sum <= most || this.files.size < 2) return;
      this.files.delete(k);
      sum -= f.n;
    }
  }
  // The order for this eye, from far to near, into `out`. Pieces that lie wholly beside the picture are left out. Gives how many
  sort({ eye, dir, cos }, out) {
    const { L, now, place, bits, dist, slot, count } = this,
      [ex, ey, ez] = eye,
      wide = Math.acos(Math.max(-1, Math.min(1, cos))) + 0.35; // a drone turns until the next order comes
    let n = 0;
    now.forEach((e, i) => {
      if (!e) return;
      const { mid, r } = L.pieces[i],
        x = mid[0] - ex,
        y = mid[1] - ey,
        z = mid[2] - ez,
        d = Math.hypot(x, y, z);
      if (d > r * 1.05 + 1) {
        const a = Math.acos(Math.max(-1, Math.min(1, (x * dir[0] + y * dir[1] + z * dir[2]) / d)));
        if (a - Math.asin(Math.min(1, r / d)) > wide) return;
      }
      for (let k = 0; k < e.n; k++) {
        const s = e.pages[(k / PAGE) | 0] * PAGE + (k % PAGE),
          X = place[s * 3] - ex,
          Y = place[s * 3 + 1] - ey,
          Z = place[s * 3 + 2] - ez;
        dist[n] = X * X + Y * Y + Z * Z;
        slot[n++] = s;
      }
    });
    count.fill(0);
    for (let i = 0; i < n; i++) {
      const k = Math.max(0, Math.min(STEPS - 1, (bits[i] >>> 12) - LOW));
      bits[i] = k;
      count[k]++;
    }
    for (let k = STEPS - 1, sum = 0; k >= 0; k--) {
      const c = count[k];
      count[k] = sum;
      sum += c;
    }
    for (let i = 0; i < n; i++) out[count[bits[i]]++] = slot[i];
    // the pages of the picture before are free for the next one
    this.free.push(...this.gone);
    this.gone.length = 0;
    return n;
  }
}

export { Pages, PAGE };
