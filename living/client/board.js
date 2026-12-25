// The board of a competition: one row for everyone who takes part, and the rows change places the moment somebody passes somebody.
// It knows nothing about cars or drones: rows come in, in their order. race-rank.js fills it for a race, laps-rank.js for laps with a drone.
import { el, txt } from './race-state.js';

const FIRST = 3; // so many at the top always stay in sight
const BACK = 4000; // ms after somebody has scrolled: then the list goes back to the own row

class Board {
  // box: where it hangs, rows: how many fit, cols: the names of the columns behind the name, the first one is the one a phone shows
  constructor(box, { rows = 8, cols = [], cls = '' } = {}) {
    this.fit = rows;
    this.all = new Map();
    this.off = 0;
    this.hand = -1e9;
    this.list = [];
    this.el = el('div', 'bd ' + cls);
    this.head = el('div', 'bd-h');
    this.head.append(el('b'), el('span'), ...cols.map((c) => el('i', '', c)));
    this.body = el('div', 'bd-l');
    this.body.setAttribute('role', 'list');
    this.el.append(this.head, this.body);
    this.cols = cols.length;
    let y = null;
    const move = (d) => {
      this.hand = performance.now();
      this.off += d;
      this.draw();
    };
    this.el.addEventListener(
      'wheel',
      (e) => {
        if (this.list.length <= this.fit) return;
        e.preventDefault();
        e.stopPropagation();
        move(Math.sign(e.deltaY));
      },
      { passive: false },
    );
    this.el.addEventListener('pointerdown', (e) => {
      if (this.list.length <= this.fit) return;
      e.stopPropagation();
      y = e.clientY;
      this.el.setPointerCapture(e.pointerId);
    });
    this.el.addEventListener('pointermove', (e) => {
      if (y === null) return;
      const h = this.body.firstChild ? this.body.firstChild.offsetHeight || 24 : 24,
        d = Math.trunc((y - e.clientY) / h);
      if (d) {
        y -= d * h;
        move(d);
      }
    });
    for (const t of ['pointerup', 'pointercancel']) this.el.addEventListener(t, () => (y = null));
    box.append(this.el);
  }
  // what stands over the names
  title(t) {
    txt(this.head.children[1], t);
  }
  // l: [{ key, name, me, bot, off, cells: [text, ...] }] in their order. off: somebody who is not here now
  show(l) {
    this.list = l;
    this.draw();
  }
  // which rows are in sight: the first ones, and of the rest a piece with the own row in its middle, until somebody scrolls
  piece() {
    const n = this.list.length,
      room = this.fit - FIRST,
      most = Math.max(0, n - this.fit);
    if (performance.now() - this.hand > BACK) {
      const me = this.list.findIndex((r) => r.me);
      this.off = me < 0 ? 0 : me - FIRST - Math.floor(room / 2);
    }
    this.off = Math.max(0, Math.min(most, this.off));
    return this.list
      .map((r, i) => [r, i, i < FIRST ? i : i - this.off])
      .filter(([, i, at]) => i < FIRST || (at >= FIRST && at < this.fit));
  }
  draw() {
    const now = performance.now(),
      seen = new Set();
    this.el.classList.toggle('cut', this.list.length > this.fit);
    this.body.style.setProperty('--n', Math.min(this.fit, this.list.length));
    for (const [r, i, at] of this.piece()) {
      seen.add(r.key);
      let e = this.all.get(r.key);
      if (!e) {
        e = { li: el('div', 'bd-r'), at: -1, place: i, till: 0 };
        e.li.setAttribute('role', 'listitem');
        e.li.append(el('b'), el('span'), ...Array.from({ length: this.cols }, () => el('i')));
        this.all.set(r.key, e);
        this.body.append(e.li);
      }
      if (e.at !== at) {
        e.li.style.setProperty('--at', at);
        e.at = at;
      }
      // whoever has passed somebody shines for a moment, whoever was passed too, in another colour
      if (e.place !== i) {
        e.way = i < e.place ? 'up' : 'down';
        e.till = now + 1200;
        e.place = i;
      }
      const c =
        'bd-r' +
        (r.me ? ' me' : '') +
        (r.bot ? ' bot' : '') +
        (r.off ? ' off' : '') +
        (e.till > now ? ' ' + e.way : '');
      if (e.li.className !== c) e.li.className = c;
      const k = e.li.children;
      txt(k[0], String(i + 1));
      txt(k[1], r.name);
      for (let q = 0; q < this.cols; q++) txt(k[q + 2], r.cells[q] || '');
    }
    for (const [k, e] of this.all)
      if (!seen.has(k)) {
        e.li.remove();
        this.all.delete(k);
      }
  }
}

export { Board, FIRST };
